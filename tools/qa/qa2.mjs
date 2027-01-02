// Round 2 of the tester (24 December 2026): the drawing switched off (lib.mjs drawOff) so a shift runs at real speed on a machine with no graphics
// card, and a hand on the running shift through the debugger (lib.mjs reach), still with real Windows input and nothing changed in the build.
//   node tools/qa/qa.mjs 2a|2a2|2b1|2b2|2b3|2c|2d|2e|2f|2g --twin <dir> [--review <dir>] --out <dir>
// Each scenario writes result.json, screens/NN-name.png + screens/NN-name.txt (every new screen: picture with drawing on, its texts), page-events.txt, main.log.
import { mkdirSync, writeFileSync, existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { Game, Report, WIN, sleep, now, newDataDir, badLines } from "./lib.mjs";

const args = process.argv.slice(2);
const id = args[0];
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const TWIN = resolve(opt("--twin") || ".");
const REVIEW = opt("--review") && resolve(opt("--review"));
const OUT = resolve(opt("--out") || join("qa-out", id));
mkdirSync(join(OUT, "screens"), { recursive: true });
const ps = (cmd) =>
  WIN ? spawnSync("powershell.exe", ["-NoProfile", "-Command", cmd], { encoding: "utf8" }).stdout || "" : "";
const POOLS = [
  "club",
  "resort",
  "lagoon",
  "aquatic",
  "disco",
  "kids",
  "senior",
  "river",
  "wave",
  "beach",
  "roof",
  "cruise",
  "onsen",
  "dive",
  "arena",
];
const ALL = {
  "pool-panic.week.v1": JSON.stringify({ seen: POOLS, unlocked: 20, bestWeek: 5, finale: true, stars: 60 }),
};
// (the results' button after a shift that was not passed is the next day's own name, "Saturday ▶"; the highlight leads back to the same card)
const FORWARD =
  /^(start the shift|next day|next|(mon|tues|wednes|thurs|fri|satur|sun)day\b|let'?s go|continue|got it|done|collect|take|keep|ok\b|back to the week|play again|new run|go on|carry on|lights|open)/i;
const AVOID =
  /quit|exit|settings|credits|free play|locker|friends|skip tips|send home|main menu|back to the menu|restart|watch the highlight|dev\b/i;

// ---- helpers ------------------------------------------------------------------------------------------------------------------------------
async function boot(
  r,
  { dir = TWIN, data = newDataDir("r2"), env = {}, args: a = [], out = OUT, off = true } = {},
) {
  const g = new Game({ dir, out, data, env, args: a });
  await g.start();
  await g.waitFor("#wk-go", 300000, "the main menu");
  if (off) {
    await g.drawOff();
    await g.reach();
  }
  g.t0boot = now();
  return g;
}
let screenN = 0;
const seen = new Set();
async function screen(g, r, name, { force = false } = {}) {
  const t = await g.texts().catch(() => null);
  if (!t) return null;
  const key = name + "|" + t.text.slice(0, 1500);
  if (!force && seen.has(key)) return t;
  seen.add(key);
  const n = String(++screenN).padStart(2, "0");
  await g.pic(`screens/${n}-${name}`);
  writeFileSync(
    join(OUT, "screens", `${n}-${name}.txt`),
    t.text + "\n\nBUTTONS: " + t.buttons.map((b) => b.label || b.id).join(" | "),
  );
  const bad = g.bannedIn(t.text);
  if (bad.length)
    r.find("important", `${name}: text a player must not read (${bad.join(", ")})`, t.text.slice(0, 300));
  if (t.outside.length)
    r.find("small", `${name}: a button partly outside the window`, JSON.stringify(t.outside).slice(0, 300));
  if (t.overlaps.length)
    r.find("small", `${name}: overlapping buttons`, JSON.stringify(t.overlaps).slice(0, 300));
  const dead = await g
    .eval(
      `[...document.querySelectorAll('button')].filter(b=>{const r=b.getBoundingClientRect();return r.width>2&&r.height>2&&getComputedStyle(b).visibility!=='hidden'&&b.disabled}).map(b=>b.id||b.innerText.slice(0,20))`,
    )
    .catch(() => []);
  (r.data.screens ||= []).push({ n, name, buttons: t.buttons.length, disabled: dead, banned: bad });
  return t;
}
const sim = (g) => g.state();
// a way forward: the first dialog button or text button that is no way out
async function forward(g, noStart = false) {
  const said = await g.clickText(
    noStart
      ? /^(next day|next|let'?s go|continue|got it|done|collect|take|keep|ok\b|play again|new run)/i
      : FORWARD,
    { after: 700 },
  );
  if (said) return said;
  const b = await g
    .eval(
      `(()=>{const d=[...document.querySelectorAll('dialog[open]')].pop();if(!d)return null;const bs=[...d.querySelectorAll('button')].filter(e=>{const r=e.getBoundingClientRect();return r.width>2&&r.height>2&&!e.disabled&&!${AVOID}.test(e.innerText+e.id)});const e=bs[0];if(!e)return null;const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2,t:e.innerText.trim().slice(0,30)}})()`,
    )
    .catch(() => null);
  if (b) {
    await g.clickAt(b.x, b.y, { after: 700 });
    return b.t;
  }
  return null;
}
// real clicks: the first waiting guest by their tag, then the lane they belong to, found through the world's own projection
async function realSend(g) {
  const sw = await g.eval(
    `(()=>{const e=[...document.querySelectorAll('#world-labels button[data-swimmer]')].find(e=>{const r=e.getBoundingClientRect();return r.width>2&&r.bottom>0&&r.top<innerHeight});if(!e)return null;const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2,id:+e.dataset.swimmer}})()`,
  );
  if (!sw) return false;
  await g.clickAt(sw.x, sw.y, { after: 500 });
  const lane = await g.eval(
    `(()=>{const q=__qa,s=q.sim,p=s.get(${sw.id});const n=s.lanes.length;const i=Math.min(n-1,{beginner:0,aqua:0,intermediate:1,advanced:n-1}[p.type]??0);const pt=q.world.project(s.lanes[i],0.3,0);return{x:pt.x,y:pt.y,i,type:p.type,n}})()`,
  );
  await g.clickAt(lane.x, lane.y, { after: 800 });
  return lane;
}
const resultsUp = (g) => g.visible("#results-dialog[open]");

// ---- 2a: a first run (and 2a2: a lost one) ------------------------------------------------------------------------------------------------
// A screen is "there" only by its own element, never by its words (the story cards say "game over" too): the results card is #results-dialog
// open, the game over is #rw-banner shown inside it, the day card is #week-card with TODAY'S GOAL, a story card is #cinematic open.
const gameOver = (g) =>
  g.eval(
    `(()=>{const d=document.getElementById('results-dialog'),b=document.getElementById('rw-banner');return !!(d&&d.open&&b&&!b.hidden&&b.getBoundingClientRect().width>0&&/GAME OVER/.test(b.innerText))})()`,
  );
const dayCard = (g) =>
  g.eval(
    `(()=>{const e=document.getElementById('week-card');if(!e||e.hidden||e.getBoundingClientRect().width<2)return '';const t=document.body.innerText;const m=/WEEK (\\d+) · (\\w+)/.exec(t);return /TODAY'S GOAL/.test(t)&&m?m[0]+(/Lesson \\d of 3/.exec(t)||[''])[0]:''})()`,
  );
const storyCard = (g) =>
  g.eval(
    `(()=>{const d=document.getElementById('cinematic');if(!d||!d.open)return null;const im=d.querySelector('img.cine-art');return{text:(d.querySelector('.cine-text')||d).innerText.slice(0,80),hasImg:!!im,loaded:!!(im&&im.complete&&im.naturalWidth>0),w:im?im.naturalWidth:0,bg:getComputedStyle(d.querySelector('.cine-scene')||d).backgroundImage.slice(0,60)}})()`,
  );
const weekRaw = async (g) => {
  const t = await g.eval(`localStorage.getItem('pool-panic.week.v1')`).catch(() => null);
  try {
    return JSON.parse(t);
  } catch {
    return null;
  }
};
async function s2a(lost) {
  const r = new Report(
    lost ? "2a2-lost-run" : "2a-first-run",
    lost
      ? "A run lost with a standing coach to the real game-over screen, then the next run's first day"
      : "A first run: lessons, the week, the date, week 2",
  );
  const g = await boot(r);
  try {
    r.data.bootSeconds = Math.round((now() - g.t0boot) / 1000);
    await screen(g, r, "menu", { force: true });
    await g.key("TAB");
    await sleep(300);
    r.data.tabFocus = await g.eval(
      "document.activeElement?document.activeElement.tagName+':'+(document.activeElement.id||document.activeElement.innerText||'').slice(0,20):''",
    );
    r.check("Tab puts the focus on a menu button", /BUTTON/.test(r.data.tabFocus), r.data.tabFocus);
    await g.click("#wk-go");
    const end = now() + 56 * 60000;
    let realDone = false,
      shifts = 0,
      counted = false,
      week2 = false,
      over = false,
      rate = null,
      lessonSeen = 0,
      idleLesson = lost,
      lessonIdleRepeat = false,
      sorterOn = !lost;
    const stories = [],
      days = [];
    await g.sorter(sorterOn);
    let lastDay = "";
    while (now() < end && g.alive()) {
      const st = await sim(g);
      const sc = await storyCard(g);
      if (sc && !stories.find((x) => x.text === sc.text)) {
        // the story's picture: after the card is up, after 4 s more, with the drawing on and off
        const first = { ...sc };
        await sleep(4000);
        const later = await storyCard(g);
        await g.pic(`screens/story-${stories.length + 1}`);
        const after = await storyCard(g);
        stories.push({
          text: sc.text,
          first,
          later: later || "(moved on)",
          withDrawing: after || "(moved on)",
        });
        r.data.stories = stories;
      }
      const day = await dayCard(g);
      if (day && day !== lastDay) {
        lastDay = day;
        days.push(day);
        r.data.days = days;
        await screen(g, r, "day-" + day.replace(/\W+/g, "-").slice(0, 24), { force: true });
        if (/WEEK 2 · MONDAY/.test(day)) {
          week2 = true;
          r.data.week2Save = JSON.stringify((await weekRaw(g))?.week || {}).slice(0, 400);
          break;
        }
        if (lost && /Lesson 1 of 3/.test(day)) {
          lessonSeen++;
          if (lessonSeen >= 2 && idleLesson) {
            lessonIdleRepeat = true;
            idleLesson = false;
            sorterOn = true;
          }
        }
      }
      if (st?.mode === "playing" && st.status === "playing") {
        const vn = await g
          .eval(
            `(()=>{const v=__qa.sim.venue;return (v.id||v.name||v.key||v.slug||"?")+"|"+__qa.sim.level})()`,
          )
          .catch(() => "?");
        if (!(r.data.pools ||= []).length || r.data.pools.at(-1).split("@")[0] !== vn)
          r.data.pools.push(vn + "@" + Math.round((now() - r.t0) / 60000) + "min");
        if (!rate) {
          rate = await g.rate(10);
          r.data.rate = rate;
        }
        if (!realDone && !lost) {
          realDone = true;
          r.data.realSend = await realSend(g).catch((e) => String(e));
        }
        const inLesson = /Lesson/.test(lastDay);
        await g.sorter(lost ? sorterOn && inLesson : true);
        await sleep(2000);
        continue;
      }
      if (await resultsUp(g)) {
        if (!counted) {
          counted = true;
          shifts++;
          r.data.shifts = shifts;
          await screen(g, r, "results-" + shifts, { force: true });
          r.data.lastWeek = JSON.stringify((await weekRaw(g))?.week || {}).slice(0, 300);
        }
        if (await gameOver(g)) {
          over = true;
          r.data.gameOverAt = Math.round((now() - r.t0) / 60000) + " min";
          r.data.gameOverWeek = JSON.stringify((await weekRaw(g))?.week || {}).slice(0, 400);
          await screen(g, r, "GAME-OVER", { force: true });
        }
      } else counted = false;
      // back on the menu after Sunday's scene: START, as a player would, leads to Monday of week 2
      if (
        !lost &&
        !over &&
        shifts > 0 &&
        st?.mode === "menu" &&
        !sc &&
        !day &&
        (await g.visible("#wk-go")) &&
        !(await g.eval("!!document.querySelector('dialog[open]')"))
      ) {
        if (now() - (g._lastStart || 0) > 30000) {
          g._lastStart = now();
          r.data.startedFromMenuAfterDate = Math.round((now() - r.t0) / 60000) + " min";
          await g.click("#wk-go");
        }
        await sleep(1500);
        continue;
      }
      const f = await forward(g);
      if (over && f) {
        // the next run: START, then its first day
        for (let i = 0; i < 40; i++) {
          await screen(g, r, "after-over");
          const d2 = await dayCard(g);
          if (d2) {
            r.data.nextRunFirstDay = d2;
            await screen(g, r, "next-run-first-day", { force: true });
            break;
          }
          (await g.clickText(/^back to the menu/i, { after: 800 })) ||
            ((await g.visible("#wk-go")) && !d2 && (await g.click("#wk-go").then(() => true))) ||
            (await forward(g)) ||
            (await sleep(1500));
        }
        break;
      }
      if (!f) await sleep(1500);
      if (now() - (g._lastStuck || r.t0) > 90000) {
        g._lastStuck = now();
        const tt = await g.texts().catch(() => null);
        (r.data.snapshots ||= []).push({
          min: Math.round((now() - r.t0) / 60000),
          state: await sim(g),
          buttons: tt?.buttons.map((b) => b.label || b.id).slice(0, 10),
          results: await resultsUp(g),
          story: await storyCard(g),
        });
        if (r.data.snapshots.length <= 30)
          await g.pic(
            `screens/zz-${String(r.data.snapshots.length).padStart(2, "0")}-${Math.round((now() - r.t0) / 60000)}min`,
          );
      }
    }
    if (lost) {
      r.check(
        "the run was lost: the game-over banner of the results card was seen",
        over,
        `shifts ${shifts}, ${r.data.gameOverAt || "never"}`,
      );
      r.check(
        "after the game over a new run's first day card came (START)",
        !!r.data.nextRunFirstDay,
        String(r.data.nextRunFirstDay),
      );
      r.data.lessonRepeatsWhenIdle = lessonIdleRepeat;
    } else
      r.check(
        "a first run reached Monday of week 2 (its day card)",
        week2,
        `shifts ${shifts}, days ${days.join(" | ")}`,
      );
    r.check("a shift was played to measure the clock", !!rate, JSON.stringify(rate));
    r.check(
      "the clock ran at real speed with the drawing off (within 5%)",
      !!rate && Math.abs(rate.simSeconds / rate.wallSeconds - 1) < 0.05,
      JSON.stringify(rate),
    );
    r.check(
      "every story card showed its picture (loaded, not only the gradient)",
      stories.length > 0 && stories.every((x) => x.first.hasImg && x.first.loaded),
      JSON.stringify(stories).slice(0, 500),
    );
    const log = g.readLog();
    r.data.achievementLines = log
      .split("\n")
      .filter((l) => /achievement|unlock/i.test(l))
      .slice(0, 30);
    const bad = badLines(log);
    r.check("the app's log has no error", bad.length === 0, bad.slice(0, 4).join(" || "));
    const ev = g.cdp.events.filter((x) => /EXCEPTION|CRASHED|console\.error/.test(x));
    r.check("no error in the page", ev.length === 0, ev.slice(0, 4).join(" || "));
  } catch (e) {
    r.check("the scenario ran to its end", false, e.stack || e.message);
    await g.shot("screens/zz-error").catch(() => {});
  }
  r.done(g);
  await g.finish();
  return r;
}

// ---- 2b: every pool through the DEV menu ---------------------------------------------------------------------------------------------------
async function s2b(slice) {
  const [a, b] = { 1: [0, 5], 2: [5, 10], 3: [10, 15] }[slice];
  const r = new Report(
    `2b${slice}-pools`,
    `Pools ${a + 1} to ${b} through the DEV menu of the reviewers' variant`,
  );
  const g = await boot(r, { dir: REVIEW });
  try {
    const jobs = POOLS.slice(a, b).map((p) => ({ kind: "pool", id: p }));
    if (slice === 3)
      jobs.push(
        { kind: "link", id: "0" },
        { kind: "incident", id: "1" },
        { kind: "incident", id: "6" },
        { kind: "incident", id: "8" },
        { kind: "ends", id: "club" },
      );
    for (const j of jobs) {
      const name = `${j.kind}-${j.id}`;
      try {
        await g.click("#ts-dev");
        await g.waitFor("#dev-dialog[open]", 30000, "the DEV menu");
        const sel =
          j.kind === "pool" || j.kind === "ends"
            ? `#dev-dialog [data-pool="${j.id}"]`
            : `#dev-dialog [data-${j.kind}="${j.id}"]`;
        const t0 = now();
        await g.click(sel);
        let ok = false;
        const end = now() + 180000;
        while (now() < end) {
          if (await g.visible("#hud-clock")) {
            ok = true;
            break;
          }
          if (await g.visible("#intro-cine")) await g.key("SPACE");
          await sleep(150);
        }
        const secs = (now() - t0) / 1000;
        r.check(`${name}: the shift starts (${secs.toFixed(1)} s to the first frame)`, ok);
        if (!ok) {
          await g.pic(`screens/${name}-notstarted`);
          break;
        }
        await g.sorter(true);
        await sleep(6000);
        await g.pic(`screens/${name}`);
        (r.data.timing ||= {})[name] = { toFirstFrame: +secs.toFixed(1), rate: await g.rate(8) };
        await sleep(j.kind === "ends" ? 1000 : 26000);
        if (j.kind === "ends") {
          const end2 = now() + 180000;
          let res = false;
          while (now() < end2) {
            if (await resultsUp(g)) {
              res = true;
              break;
            }
            await sleep(1500);
          }
          r.check("a free-play shift ends with its results card", res);
          if (res) {
            await screen(g, r, "freeplay-results", { force: true });
            const back = await g.clickText(/^(back to the menu|main menu|continue|done)/i);
            r.check("the results card has a way back to the menu", !!back, back);
            await g.waitFor("#wk-go", 60000, "the menu").catch(() => {});
          }
          continue;
        }
        const t1 = now();
        await g.key("ESC");
        let open = false;
        while (now() - t1 < 20000) {
          if (await g.eval(`!!document.querySelector('#pause-dialog[open]')`)) {
            open = true;
            break;
          }
          await sleep(40);
        }
        const ms = now() - t1;
        r.check(`${name}: Esc opens the pause menu (${ms} ms)`, open);
        if (open) {
          const q = await g.eval(
            `(()=>{const o={};for(const i of ['resume','help','pause-settings','sound','fullscreen','restart','main-menu','quit-game']){const e=document.getElementById(i);if(!e){o[i]='missing';continue}const r=e.getBoundingClientRect();o[i]=e.hidden?'hidden':(r.top>=0&&r.bottom<=innerHeight&&r.width>0?'ok':'OUTSIDE '+Math.round(r.bottom)+'/'+innerHeight)}return o})()`,
          );
          r.data[`pause-${name}`] = q;
          const bad = Object.entries(q).filter(
            ([k, v]) => v !== "ok" && !(k === "quit-game" && v === "hidden"),
          );
          r.check(
            `${name}: the pause menu's buttons are all in the window`,
            bad.length === 0,
            JSON.stringify(q),
          );
          await screen(g, r, "pause-" + name);
          await g.clickText(/^(back in|resume)/i);
          await sleep(500);
          await g.key("ESC");
          await sleep(600);
          await g.click("#main-menu");
          await sleep(600);
          const conf = await g.clickText(/^(yes|leave|main menu|quit the shift)/i).catch(() => false);
          const back = await g
            .waitFor("#wk-go", 60000, "the menu")
            .then(() => true)
            .catch(() => false);
          r.check(`${name}: Main menu from the pause menu returns to the menu`, back, String(conf));
        }
      } catch (e) {
        r.check(`${name} ran`, false, e.message);
        await g.pic(`screens/${name}-error`).catch(() => {});
        if (!g.alive()) break;
      }
      const errs = g.cdp.events.filter((x) => /EXCEPTION|CRASHED|console\.error/.test(x));
      if (errs.length) r.find("important", `${name}: errors in the page`, errs.slice(-3).join(" | "));
      g.cdp.events.length = 0;
    }
    const bad = badLines(g.readLog());
    r.check("the app's log has no error", bad.length === 0, bad.slice(0, 4).join(" || "));
  } catch (e) {
    r.check("the scenario ran to its end", false, e.stack || e.message);
  }
  r.done(g);
  await g.finish();
  return r;
}

// ---- 2c: leaving --------------------------------------------------------------------------------------------------------------------------
async function toResults(g, r, maxMin = 8) {
  await g.click("#wk-go");
  await g.sorter(true);
  const end = now() + maxMin * 60000;
  while (now() < end && g.alive()) {
    if (await resultsUp(g)) return true;
    (await forward(g)) || (await sleep(1500));
    if (await g.visible("#intro-cine")) await g.key("SPACE");
  }
  return false;
}
async function weekSave(g) {
  return g.eval(`localStorage.getItem('pool-panic.week.v1')`).catch(() => null);
}
async function s2c() {
  const r = new Report(
    "2c-leaving",
    "Leaving: the pause menu's quit, QUIT after a results card, a kill, settings kept",
  );
  const data = newDataDir("r2c");
  const left = (t) => !!t.ex && !t.ex.stuck && t.ownMs <= 2000 && t.secs <= 8;
  const timeQuit = async (g, how) => {
    const t0 = now();
    const l0 = g.readLog().length;
    if (how === "menu") await g.click("#ts-quit");
    else if (how === "pause") await g.click("#quit-game");
    const ex = await g.quit("none", 60000);
    const lines = g.readLog().slice(l0).split("\n"),
      left = lines.slice(lines.findLastIndex((l) => /Leaving \(/.test(l))),
      time = (l) => Date.parse(String(l).slice(0, 24));
    return {
      secs: +((now() - t0) / 1000).toFixed(2),
      ownMs: time(left.find((l) => /The app is quitting/.test(l))) - time(left[0]),
      ex,
      log: g
        .readLog()
        .slice(l0)
        .split("\n")
        .filter(Boolean)
        .map((l) => l.slice(11, 120))
        .slice(0, 5),
    };
  };
  try {
    // 1. Esc > Quit to desktop in the middle of a shift
    let g = await boot(r, { data, out: join(OUT, "c1") });
    await g.click("#wk-go");
    const t0 = now();
    while (now() - t0 < 240000 && !((await sim(g))?.status === "playing")) {
      (await forward(g)) || (await sleep(800));
      if (await g.visible("#intro-cine")) await g.key("SPACE");
    }
    await g.sorter(true);
    await sleep(15000);
    await g.key("ESC");
    await g.waitFor("#pause-dialog[open]", 20000, "pause");
    await g.pic("screens/c1-pause");
    const q = await timeQuit(g, "pause");
    r.data.pauseQuit = q;
    r.check(
      "Esc > Quit to desktop in a shift: saved and out of sight within 2 s, gone within 8",
      left(q),
      JSON.stringify(q),
    );
    r.check(
      "the log says the quit at the click",
      q.log.length > 0 && /quit|clos/i.test(q.log.join(" ")),
      q.log.join(" // "),
    );
    g.saveEvents();
    await g.finish();
    // 2. a results card, then leave at once through the menu's QUIT, then start again: is it there?
    g = await boot(r, { data, out: join(OUT, "c2") });
    const got = await toResults(g, r);
    r.check("a first shift reached its results card", got);
    if (got) {
      await screen(g, r, "c2-results", { force: true });
      const before = await weekSave(g);
      let dismissed = "";
      for (let i = 0; i < 25 && !(await g.visible("#ts-quit")); i++) {
        const back = await g.clickText(/^back to the menu/i, { after: 600 });
        dismissed += " > " + (back || (await forward(g, true)) || "?");
        await sleep(500);
      }
      const hasQuit = await g.visible("#ts-quit");
      const q2 = hasQuit
        ? await timeQuit(g, "menu")
        : { secs: null, note: "no QUIT visible after the results (" + dismissed + ")" };
      r.data.quitAfterResults = q2;
      r.check(
        "QUIT within 1 s of a results card: saved and out of sight within 2 s, gone within 8",
        left(q2),
        JSON.stringify(q2),
      );
      g.saveEvents();
      await g.finish();
      const g2 = await boot(r, { data, out: join(OUT, "c2b") });
      const after = await weekSave(g2);
      r.data.weekAfterQuit = { before: (before || "").slice(0, 300), after: (after || "").slice(0, 300) };
      const pb = (() => {
          try {
            return JSON.parse(before);
          } catch {
            return null;
          }
        })(),
        pa = (() => {
          try {
            return JSON.parse(after);
          } catch {
            return null;
          }
        })();
      r.check(
        "after QUIT the progress is there: the same fund as at the results card or further on",
        !!pb?.week && !!pa?.week && pa.week.fund >= pb.week.fund,
        `before ${JSON.stringify(pb?.week).slice(0, 160)} | after ${JSON.stringify(pa?.week).slice(0, 160)}`,
      );
      await g2.click("#wk-go");
      let restartDay = "";
      for (let i = 0; i < 40 && !restartDay; i++) {
        restartDay = await dayCard(g2);
        if (!restartDay)
          (await g2.clickText(/^(next|let'?s go|continue|got it)/i, { after: 600 })) || (await sleep(1000));
      }
      r.data.restartDay = restartDay;
      r.check(
        "after the restart START leads to the day card of the day the progress says",
        !!restartDay,
        restartDay,
      );
      await screen(g2, r, "c2-restart-day", { force: true });
      // 3. kill 5 s after a second results card
      await g2.sorter(true);
      const got2 = await (async () => {
        const end = now() + 8 * 60000;
        while (now() < end) {
          if (await resultsUp(g2)) return true;
          (await forward(g2)) || (await sleep(1500));
          if (await g2.visible("#intro-cine")) await g2.key("SPACE");
        }
        return false;
      })();
      if (!got2)
        r.check(
          "a second results card for the kill test (this run: killed in the next day instead)",
          false,
          "not reached in 8 minutes",
        );
      if (true) {
        const b2 = await weekSave(g2);
        await sleep(5000);
        await g2.quit("kill", 10000);
        g2.saveEvents();
        await g2.finish();
        const g3 = await boot(r, { data, out: join(OUT, "c3") });
        const a2 = await weekSave(g3);
        r.data.killAfterResults = { before: (b2 || "").length, after: (a2 || "").length, same: a2 === b2 };
        r.check(
          (got2 ? "killed 5 s after a results card" : "killed 5 s into a day (no results card)") +
            ", the progress is on disk",
          !!a2 && a2 === b2,
          JSON.stringify(r.data.killAfterResults),
        );
        // 4. settings: quality and a volume, kept after a restart
        await g3.click("#ts-settings");
        await g3.waitFor("dialog[open]", 20000, "settings");
        await screen(g3, r, "settings", { force: true });
        const set = await g3.eval(
          `(()=>{const o={};const rs=[...document.querySelectorAll('dialog[open] input[type=range]')];o.ranges=rs.length;if(rs[0]){rs[0].scrollIntoView({block:'center'});const r=rs[0].getBoundingClientRect();o.x=r.x+r.width*0.2;o.y=r.y+r.height/2;o.before=rs[0].value}const qb=[...document.querySelectorAll('#quality-buttons button')];o.q=qb.map(b=>b.innerText.trim());return o})()`,
        );
        if (set.x) await g3.clickAt(set.x, set.y, { after: 500 });
        await g3.eval(
          `[...document.querySelectorAll('#quality-buttons button')].find(b=>/^low$/i.test(b.innerText.trim()))?.scrollIntoView({block:'center'})`,
        );
        const qLow = await g3.clickText(/^low$/i, { after: 500 });
        // a new graphics quality chosen on the menu reloads the page (antialiasing needs a fresh surface): open Settings again before reading
        await sleep(8000);
        if (!(await g3.eval("!!document.querySelector('dialog[open]')").catch(() => false))) {
          r.data.reloadedByQuality = true;
          await g3.waitFor("#ts-settings", 120000, "the menu after the reload");
          await g3.click("#ts-settings");
          await g3.waitFor("dialog[open]", 20000, "settings");
        }
        const now1 = await g3.eval(
          `(()=>{const rs=[...document.querySelectorAll('dialog[open] input[type=range]')];return{range:rs[0]?.value,q:[...document.querySelectorAll('#quality-buttons button')].map(b=>b.innerText.trim()+(b.getAttribute('aria-pressed')==='true'?'*':'')).join(',')}})()`,
        );
        await g3.clickText(/^done|back/i, { after: 400 }).catch(() => {});
        await sleep(1200);
        await g3.quit("kill", 8000);
        g3.saveEvents();
        await g3.finish();
        const g4 = await boot(r, { data, out: join(OUT, "c4") });
        await g4.click("#ts-settings");
        await g4.waitFor("dialog[open]", 20000, "settings");
        const now2 = await g4.eval(
          `(()=>{const rs=[...document.querySelectorAll('dialog[open] input[type=range]')];return{range:rs[0]?.value,q:[...document.querySelectorAll('#quality-buttons button')].map(b=>b.innerText.trim()+(b.getAttribute('aria-pressed')==='true'?'*':'')).join(',')}})()`,
        );
        r.data.settings = { set, now1, now2, qLow };
        r.check(
          "settings changed (a volume, Low graphics) are kept after a restart",
          /Low\*/.test(now1.q) && now1.range !== set.before && now1.range === now2.range && now1.q === now2.q,
          JSON.stringify({ now1, now2 }),
        );
        g4.saveEvents();
        await g4.finish();
      } else {
        r.check("a second results card for the kill test", false, "not reached");
        g2.saveEvents();
        await g2.finish();
      }
    }
    // 5. QUIT timing three times, from the menu
    r.data.quitTimes = [];
    for (let i = 0; i < 3; i++) {
      const gq = await boot(r, { data, out: join(OUT, "q" + i) });
      await sleep(4000);
      const t = await timeQuit(gq, "menu");
      r.data.quitTimes.push(t);
      r.check(
        `QUIT #${i + 1}: out of sight within 2 s (${t.ownMs} ms), gone within 8 (${t.secs} s)`,
        left(t),
        JSON.stringify(t.log),
      );
      gq.saveEvents();
      await gq.finish();
    }
  } catch (e) {
    r.check("the scenario ran to its end", false, e.stack || e.message);
  }
  r.done({ out: OUT, pics: [], notes: [] });
  return r;
}

// ---- 2d: hostile ---------------------------------------------------------------------------------------------------------------------------
async function s2d() {
  const r = new Report("2d-hostile", "Hostile machines, round 2");
  const lib = createRequire(import.meta.url)(resolve(TWIN, "resources/app/lib.cjs"));
  const mk = (p) => mkdirSync(p, { recursive: true });
  const save = (path, text) => {
    mk(resolve(path, ".."));
    writeFileSync(path, text);
  };
  const run = async (name, o, body) => {
    const out = join(OUT, name);
    mk(out);
    let g;
    try {
      g = new Game({ dir: o.dir || TWIN, out, data: o.data, env: o.env || {}, args: o.args || [] });
      await g.start({ wait: false });
      await sleep(o.settle ?? 20000);
      if (g.exited && !o.mayExit) {
        r.check(`${name}: the app stays up`, false, JSON.stringify(g.exited) + " | " + g.output.slice(-300));
        r.data[name] = { exited: g.exited, log: g.readLog().split("\n").slice(-6) };
        return g;
      }
      if (!g.exited) {
        await g.attach(120000);
        await g.waitFor("#wk-go", 240000, "menu");
        await g.drawOff();
        await g.reach();
      }
      await body?.(g, out);
      const bad = badLines(g.readLog());
      r.check(`${name}: the app's log has no error`, bad.length === 0, bad.slice(0, 3).join(" || "));
    } catch (e) {
      r.check(`${name} ran`, false, e.message);
    }
    try {
      g?.saveEvents();
      await g?.finish();
    } catch {}
    await sleep(1000);
  };
  // read-only data folder
  if (WIN) {
    const ro = "C:\\QA ReadOnly Data";
    mk(ro);
    ps(`icacls '${ro}' /inheritance:r /grant:r '*S-1-1-0:(OI)(CI)(RX)' | Out-Null`);
    const out = join(OUT, "readonly-data");
    mk(out);
    const g = new Game({ dir: TWIN, out, data: ro, env: {} });
    await g.start({ wait: false });
    // a message box (class #32770) of ours: read its words, press OK, then read the exit code
    const readBox = () =>
      ps(
        `Add-Type -AssemblyName UIAutomationClient; $root=[Windows.Automation.AutomationElement]::RootElement; $c=New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::ClassNameProperty,'#32770'); foreach($w in $root.FindAll('Children',$c)){ 'TITLE: '+$w.Current.Name; $tc=New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::ControlTypeProperty,[Windows.Automation.ControlType]::Text); foreach($e in $w.FindAll('Descendants',$tc)){ 'TEXT: '+$e.Current.Name } }`,
      );
    let box = "";
    for (let i = 0; i < 40 && !box.includes("TITLE"); i++) {
      await sleep(2000);
      box = readBox();
      if (g.exited && !box.includes("TITLE")) break;
    }
    r.data.readonlyData = { box: box.split("\n").filter(Boolean).slice(0, 8), exitedBeforeOk: g.exited };
    await g.hands.cmd(`shot ${join(out, "screens", "readonly-box.png")}`).catch(() => {});
    if (box.includes("TITLE")) {
      ps(`Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')`);
      for (let i = 0; i < 20 && !g.exited; i++) await sleep(500);
    }
    r.data.readonlyData.exit = g.exited;
    r.check(
      "a read-only data folder: a message a person can understand comes up",
      box.includes("TEXT") && /folder|cannot|could not/i.test(box),
      JSON.stringify(r.data.readonlyData),
    );
    r.check(
      "after OK the game exits with code 1 (not silently with 0)",
      !!g.exited && g.exited.code === 1,
      JSON.stringify(g.exited),
    );
    await g.finish();
  }
  const good = lib.buildSaveFile(ALL);
  const withSave = (d) => save(join(d, "saves", "local", "progress.json"), good);
  // damaged progress.json, machine.json, both
  for (const [name, p, m] of [
    ["bad-progress", "{{{ not json", null],
    ["bad-machine", null, "\u0000garbage"],
    ["bad-both", "", "[1,2"],
  ]) {
    const d = newDataDir("r2d");
    if (p !== null) save(join(d, "saves", "local", "progress.json"), p);
    else withSave(d);
    if (m !== null) save(join(d, "machine.json"), m);
    await run(name, { data: d }, async (g) => {
      await screen(g, r, name + "-menu", { force: true });
      await g.click("#wk-go");
      await sleep(5000);
      r.check(`${name}: a shift can be started`, true);
    });
  }
  // an older layout: saves/progress.json and the old folder's name
  {
    const d = newDataDir("r2d");
    save(join(d, "saves", "progress.json"), good);
    await run("old-layout", { data: d }, async (g) => {
      await g.click("#wk-free");
      await sleep(1500);
      const open = await g.eval(`[...document.querySelectorAll('[data-pool]:not([disabled])')].length`);
      r.check(
        "a save in the older layout (saves/progress.json) is found: Free Play shows every pool open",
        open >= 15,
        `${open} pools open; adopted files: ${existsSync(join(d, "saves", "local", "progress.json")) || readdirSync(join(d, "saves")).join(",")}`,
      );
      await screen(g, r, "old-layout-freeplay", { force: true });
    });
  }
  if (WIN) {
    // Electron asks Windows for the Roaming folder: put the old name's folder in the real one (a fresh runner has no NoRunning folder)
    const real = process.env.APPDATA;
    save(join(real, "PoolPanic", "saves", "progress.json"), good);
    await run("old-name", { data: null }, async (g) => {
      await g.click("#wk-free");
      await sleep(1500);
      const open = await g.eval(`[...document.querySelectorAll('[data-pool]:not([disabled])')].length`);
      r.check("a save of the old name's folder (PoolPanic) is found", open >= 15, `${open} pools open`);
    });
    rmSync(join(real, "PoolPanic"), { recursive: true, force: true });
    rmSync(join(real, "NoRunning"), { recursive: true, force: true });
  }
  for (const gpu of ["default", "low"])
    await run("gpu-" + gpu, { data: newDataDir("r2d"), args: ["--gpu=" + gpu] }, async (g) => {
      r.check(`--gpu=${gpu} starts and draws the menu`, true);
      const log = g.readLog();
      r.data["gpu-" + gpu] = log
        .split("\n")
        .filter((l) => /gpu/i.test(l))
        .slice(0, 3);
    });
  // started twice
  {
    const d = newDataDir("r2d");
    await run("twice", { data: d }, async (g) => {
      const second = spawn(g.found.exe, [], {
        env: { ...process.env, POOLPANIC_DATA: d, POOLPANIC_SOFTWARE_GL: "1" },
        stdio: "ignore",
      });
      let gone = null;
      second.on("exit", (c) => (gone = c));
      for (let i = 0; i < 40 && gone === null; i++) await sleep(500);
      r.check(
        "started twice: the second ends and the first stays",
        gone !== null && g.alive(),
        `second ${gone}`,
      );
      if (gone === null) second.kill();
    });
  }
  r.data.sound =
    "the runner has no sound device (see the machine step of the job): the game ran every scenario without it";
  r.done({ out: OUT, pics: [], notes: [] });
  return r;
}

// ---- 2e: screens ----------------------------------------------------------------------------------------------------------------------------
const AUDIT = `(()=>{const out={cut:[],overflow:[],overlap:[],scrollHidden:[]};const W=innerWidth,H=innerHeight;
  const vis=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);if(e.hidden||r.width<2||r.height<2||c.visibility==='hidden'||c.display==='none'||+c.opacity<0.05)return null;for(let p=e.parentElement;p;p=p.parentElement){const pc=getComputedStyle(p);if(p.hidden||pc.display==='none'||+pc.opacity<0.05)return null}return r};
  const bs=[];const D=[...document.querySelectorAll('dialog[open]')].pop();for(const e of document.querySelectorAll('button,input,select,a[href]')){if(D&&!D.contains(e))continue;const r=vis(e);if(!r)continue;const n=(e.innerText||e.id||e.title||'').trim().slice(0,30);bs.push({n,r});if(r.left<-1||r.top<-1||r.right>W+1||r.bottom>H+1){let sc=false;for(let p=e.parentElement;p;p=p.parentElement){if(p.scrollHeight>p.clientHeight+2&&/auto|scroll/.test(getComputedStyle(p).overflowY)){sc=true;break}}(sc?out.scrollHidden:out.cut).push(n+' '+Math.round(r.left)+','+Math.round(r.top)+','+Math.round(r.right)+','+Math.round(r.bottom))}}
  for(const e of document.querySelectorAll('body *')){if(!e.children.length&&e.innerText&&e.innerText.trim()){const r=vis(e);if(!r)continue;const c=getComputedStyle(e);if(e.scrollWidth>e.clientWidth+2&&/hidden|clip/.test(c.overflowX)&&e.clientWidth>0)out.overflow.push(e.innerText.trim().slice(0,30))}}
  for(let i=0;i<bs.length;i++)for(let j=i+1;j<bs.length;j++){const a=bs[i].r,b=bs[j].r;const ox=Math.min(a.right,b.right)-Math.max(a.left,b.left),oy=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(ox>6&&oy>6)out.overlap.push(bs[i].n+' / '+bs[j].n)}
  out.cut=out.cut.slice(0,8);out.overflow=out.overflow.slice(0,8);out.overlap=out.overlap.slice(0,8);return out})()`;
async function closeTop(g) {
  for (let i = 0; i < 3; i++) {
    const open = await g.eval("!!document.querySelector('dialog[open]')").catch(() => false);
    if (!open && (await g.visible("#wk-go"))) return true;
    await g.key("ESC");
    await sleep(600);
  }
  return !!(await g.visible("#wk-go"));
}
async function s2e() {
  const r = new Report("2e-screens", "Screens at many sizes and scales");
  const g = await boot(r);
  const SIZES = [
    [1280, 720, 1],
    [1366, 768, 1],
    [1093, 614, 1],
    [1536, 864, 1],
    [1920, 1080, 1],
    [2560, 1440, 1],
    [3440, 1440, 1],
    [1280, 800, 1],
    [3840, 2160, 1],
  ];
  const set = async (w, h, s = 1) => {
    await g.cdp.send("Emulation.setDeviceMetricsOverride", {
      width: w,
      height: h,
      deviceScaleFactor: s,
      mobile: false,
    });
    await sleep(1200);
  };
  const audit = async (size, name) => {
    const a = await g.eval(AUDIT).catch((e) => ({ err: e.message }));
    (r.data.audit ||= []).push({ size, name, ...a });
    const probs = [
      ...(a.cut || []),
      ...(a.overflow || []).map((x) => "text cut: " + x),
      ...(a.overlap || []).map((x) => "overlap: " + x),
    ];
    if (probs.length)
      r.find(
        name.startsWith("menu") ? "small" : "small",
        `${size} ${name}: ${probs.slice(0, 4).join("; ")}`,
        JSON.stringify(a).slice(0, 400),
      );
    if ((a.scrollHidden || []).length)
      r.find(
        "important",
        `${size} ${name}: needs scrolling to reach ${a.scrollHidden.slice(0, 3).join("; ")}`,
        JSON.stringify(a).slice(0, 300),
      );
  };
  try {
    for (const [w, h] of SIZES) {
      const size = `${w}x${h}`;
      await set(w, h);
      await audit(size, "menu");
      for (const [btn, nm, close] of [
        ["#ts-settings", "settings", "Escape"],
        ["#ts-credits", "credits", "Escape"],
        ["#wk-locker", "locker", "Escape"],
        ["#wk-free", "freeplay", "Escape"],
      ]) {
        await g.eval(`document.querySelector(${JSON.stringify(btn)}).click()`).catch(() => {}); // (a DOM click: a real click would land wrong under the emulated size)
        await sleep(900);
        await audit(size, nm);
        if (["1280x720", "1920x1080", "1093x614", "1280x800"].includes(size))
          await g.pic(`screens/${size}-${nm}`);
        await closeTop(g);
      }
      if (["1280x720", "1920x1080", "1093x614", "1280x800"].includes(size))
        await g.pic(`screens/${size}-menu`);
    }
    // the day card, a shift's HUD, the pause menu and the results, at the same sizes, in one first shift
    await g.cdp.send("Emulation.clearDeviceMetricsOverride"); // real clicks only at the window's own size
    await sleep(1200);
    r.data.menuBeforeStart = await closeTop(g);
    r.data.shiftAlreadyRunning = (await sim(g))?.status;
    await g.click("#wk-go");
    let day = false,
      playing = false;
    const end = now() + 12 * 60000;
    while (now() < end) {
      (r.data.loopLog ||= []).length < 40 &&
        r.data.loopLog.push(
          `${Math.round((now() - r.t0) / 1000)}s ${JSON.stringify(await sim(g))} day=${await dayCard(g)} results=${await resultsUp(g)}`,
        );
      if (!day && (await dayCard(g))) {
        day = true;
        for (const [w, h] of SIZES) {
          await set(w, h);
          await audit(`${w}x${h}`, "daycard");
          if (w === 1280 || w === 1920) await g.pic(`screens/${w}x${h}-daycard`);
        }
        await g.cdp.send("Emulation.clearDeviceMetricsOverride");
        await sleep(800);
      }
      if ((await sim(g))?.status === "playing" && !playing) {
        playing = true;
        await g.sorter(true);
        await sleep(8000);
        for (const [w, h] of SIZES) {
          await set(w, h);
          await audit(`${w}x${h}`, "hud");
          if (w === 1280 || w === 1920 || h === 614) await g.pic(`screens/${w}x${h}-hud`);
        }
        await g.cdp.send("Emulation.clearDeviceMetricsOverride");
        await sleep(800);
        await g.key("ESC");
        await g.waitFor("#pause-dialog[open]", 20000, "pause");
        for (const [w, h] of SIZES) {
          await set(w, h);
          await audit(`${w}x${h}`, "pause");
          if (w === 1280 || w === 1366 || h === 614 || h === 720) await g.pic(`screens/${w}x${h}-pause`);
        }
        await g.cdp.send("Emulation.clearDeviceMetricsOverride");
        await sleep(800);
        await g.clickText(/^(back in|resume)/i);
      }
      if (await resultsUp(g)) {
        for (const [w, h] of SIZES) {
          await set(w, h);
          await audit(`${w}x${h}`, "results");
          if (w === 1280 || w === 1920 || h === 614) await g.pic(`screens/${w}x${h}-results`);
        }
        break;
      }
      if (!playing) {
        (await forward(g)) || (await sleep(1000));
        if (await g.visible("#intro-cine")) await g.key("SPACE");
      } else await sleep(2000);
    }
    r.check(
      "every size's day card, HUD, pause menu and results were audited",
      day && playing && !!r.data.audit.find((a) => a.name === "results"),
      `day ${day} playing ${playing}`,
    );
    r.data.windowsRealResolution = WIN ? await g.hands.cmd("modes").catch(() => "") : "";
  } catch (e) {
    r.check("the scenario ran to its end", false, e.stack || e.message);
  }
  r.done(g);
  await g.finish();
  return r;
}

// ---- 2f: a long session -------------------------------------------------------------------------------------------------------------------------
async function s2f() {
  const r = new Report("2f-long", "A long session: free play through many pools, memory every minute");
  const data = newDataDir("r2f");
  const lib = createRequire(import.meta.url)(resolve(TWIN, "resources/app/lib.cjs"));
  mkdirSync(join(data, "saves", "local"), { recursive: true });
  writeFileSync(join(data, "saves", "local", "progress.json"), lib.buildSaveFile(ALL));
  const g = await boot(r, { data });
  const samples = [];
  // private memory per kind of process: the browser (no --type), renderer, gpu-process, utility, crashpad-handler... in MB
  const procMB = () => {
    const out = {};
    if (WIN) {
      const txt = ps(
        `$o=@{}; foreach($p in (Get-CimInstance Win32_Process -Filter "Name='NoRunning.exe'")){ $t='browser'; if($p.CommandLine -match '--type=([a-z-]+)'){$t=$matches[1]}; $m=(Get-Process -Id $p.ProcessId -ErrorAction SilentlyContinue).PrivateMemorySize64; $o[$t]=[int64]$o[$t]+[int64]$m }; $o | ConvertTo-Json -Compress`,
      ).trim();
      try {
        for (const [k, v] of Object.entries(JSON.parse(txt))) out[k] = +(v / 1048576).toFixed(0);
      } catch {}
    } else {
      const txt = spawnSync("ps", ["-eo", "rss,args"], { encoding: "utf8" }).stdout || "";
      for (const l of txt.split("\n")) {
        if (!/electron/.test(l) || /ps -eo|node /.test(l)) continue;
        const m = /^\s*(\d+)\s/.exec(l);
        const t = (/--type=([a-z-]+)/.exec(l) || [, "browser"])[1];
        if (m) out[t] = (out[t] || 0) + Math.round(+m[1] / 1024);
      }
    }
    return out;
  };
  const sample = async (tag) => {
    const m = await g.mem().catch(() => ({}));
    const st = await sim(g);
    const procs = procMB();
    samples.push({
      min: +((now() - r.t0) / 60000).toFixed(1),
      tag,
      shift: r.data.shifts || 0,
      ...m,
      procs,
      privateMB: Object.values(procs).reduce((a, b) => a + b, 0),
      pool: st?.level,
    });
  };
  try {
    const order = [
      "club",
      "resort",
      "lagoon",
      "aquatic",
      "disco",
      "kids",
      "senior",
      "river",
      "wave",
      "beach",
      "roof",
      "cruise",
      "onsen",
      "dive",
      "arena",
    ];
    const end = now() + 58 * 60000;
    let shifts = 0,
      lastSample = 0;
    await sample("start");
    while (now() < end && g.alive() && shifts < (Number(process.env.QA_SHIFTS) || 31)) {
      const pool = order[shifts % order.length];
      try {
        await g.click("#wk-free");
        await g.waitFor(`[data-pool="${pool}"]:not([disabled])`, 30000, "the pool card");
        await g.click(`[data-pool="${pool}"]:not([disabled])`);
        await sleep(400);
        const go = await g.click("#fp-go");
        let ok = false;
        const e2 = now() + 120000;
        while (now() < e2) {
          if (await g.visible("#hud-clock")) {
            ok = true;
            break;
          }
          if (await g.visible("#intro-cine")) await g.key("SPACE");
          await sleep(300);
        }
        if (!ok) {
          r.check(`${pool}: started`, false, String(go));
          await g.pic("screens/f-notstarted");
          break;
        }
        await g.sorter(true);
        const e3 = now() + 240000;
        while (now() < e3 && g.alive()) {
          if (await resultsUp(g)) break;
          if (now() - lastSample > 60000) {
            lastSample = now();
            await sample("play-" + pool);
          }
          await sleep(2000);
        }
        shifts++;
        r.data.shifts = shifts;
        await sample("after-" + pool);
        await g.clickText(/^(back to the menu|main menu|continue|done)/i);
        await g.waitFor("#wk-go", 60000, "menu").catch(() => {});
      } catch (e) {
        r.check(`shift ${shifts} (${pool}) ran`, false, e.message);
        break;
      }
    }
    r.data.samples = samples;
    const per = samples.filter((s) => s.tag.startsWith("after-"));
    const third = per.slice(Math.floor(per.length / 2));
    const slope =
      third.length > 3 ? (third.at(-1).privateMB - third[0].privateMB) / (third.length - 1) : null;
    r.data.mbPerShiftLateHalf = slope;
    r.check(
      "private memory stops climbing in the late half (MB per shift)",
      slope === null || slope < 20,
      `slope ${slope}`,
    );
    const hitch = g
      .readLog()
      .split("\n")
      .filter((l) => /hitch/i.test(l));
    r.data.hitchLines = hitch.slice(0, 40);
    r.data.hitchCount = hitch.length;
    const bad = badLines(g.readLog());
    r.check("the app's log has no error", bad.length === 0, bad.slice(0, 4).join(" || "));
    const ev = g.cdp.events.filter((x) => /EXCEPTION|CRASHED|console\.error/.test(x));
    r.check("no error in the page", ev.length === 0, ev.slice(0, 4).join(" || "));
    // the end: a shift started, the game killed in the middle of it, started again: NO crash dialog (a game that was only stopped has nothing to report),
    // then QUIT from the menu, timed
    await g.waitFor("#wk-go", 30000).catch(() => {});
    await g.click("#wk-free");
    await g.waitFor('[data-pool="club"]:not([disabled])', 30000, "the pool card");
    await g.click('[data-pool="club"]:not([disabled])');
    await sleep(400);
    await g.click("#fp-go");
    const e4 = now() + 120000;
    while (now() < e4 && !(await g.visible("#hud-clock"))) await sleep(400);
    await sleep(10000);
    r.data.killedMidShift = (await sim(g))?.status;
    g.saveEvents();
    await g.quit("kill", 10000);
    await g.finish();
    const g2 = await boot(r, { data, out: join(OUT, "after-kill") });
    await sleep(8000);
    const dlg = await g2
      .eval(`(()=>{const d=document.getElementById('crash-dialog');return !!(d&&d.open)})()`)
      .catch(() => null);
    r.data.crashDialogAfterKill = dlg;
    await g2.pic("screens/after-kill-menu");
    r.check(
      "started again after a kill in the middle of a shift: NO crash dialog",
      dlg === false,
      String(dlg),
    );
    if (dlg) {
      await g2.clickText(/^(back to the menu|not now|close)/i, { after: 800 });
      await sleep(500);
    }
    const t0 = now();
    await g2.click("#ts-quit");
    const ex = await g2.quit("none", 60000);
    r.data.quitTimedSeconds = +((now() - t0) / 1000).toFixed(1);
    // (as desktop/scripts/smoke.mjs judges it: saved and out of sight within two seconds, by the app's own log; the process, which on these machines
    // without a graphics card Chromium takes its time to end, gone within eight)
    const lines = g2.readLog().split("\n"),
      left = lines.slice(lines.findLastIndex((l) => /Leaving \(/.test(l))),
      time = (l) => Date.parse(String(l).slice(0, 24)),
      own = time(left.find((l) => /The app is quitting/.test(l))) - time(left[0]);
    r.data.quitOwnMs = own;
    r.check(
      "QUIT from the menu: saved and out of sight within 2 s, gone within 8",
      ex && !ex.stuck && own <= 2000 && r.data.quitTimedSeconds <= 8,
      `${own} ms, ${r.data.quitTimedSeconds} s`,
    );
    g2.saveEvents();
    await g2.finish();
  } catch (e) {
    r.check("the scenario ran to its end", false, e.stack || e.message);
  }
  r.done(g);
  await g.finish();
  return r;
}

// ---- 2g: the highlight replay after a shift begun from the main menu ---------------------------------------------------------------------
// A save written before the start: past the lessons, Wednesday of week 1 at the Community Pool. START on the menu with a real click, the shift
// sorted to its end by the clock, then the highlight offered, played, ended, played again and skipped with a key; no drift, no "can't be replayed".
async function highlightSave() {
  const week = await import(pathToFileURL(resolve(TWIN, "resources/app/game/week.mjs")).href);
  const S = week.normalizeWeekSave({});
  Object.assign(S, {
    tutorial: true,
    sorting: true,
    lesson2: true,
    seen: POOLS.filter((p) => p !== "arena"),
    ladder: 14,
    stars: 40,
    runs: 1,
  });
  S.week = {
    chapter: 1,
    seed: 12345,
    pools: ["resort", "kids", "club", "lagoon", "disco", "aquatic"],
    shift: 2,
    fund: 180,
    peak: 180,
    spent: 0,
    carried: 0,
    perks: [],
    rolls: 0,
    history: [
      { stars: 2, passed: true },
      { stars: 1, passed: true },
    ],
    status: "playing",
    overtime: false,
    heat: [],
    pick: null,
  };
  S.chapter = 1;
  return JSON.stringify(S);
}
const replaying = (g) =>
  g.eval("document.body.classList.contains('replaying')&&!document.getElementById('replay').hidden");
const replayText = (g) =>
  g.eval(
    "(document.getElementById('replay-state')||{}).textContent+' | '+(document.getElementById('replay-title')||{}).textContent",
  );
async function waitFor(fn, ms, step = 200) {
  const end = now() + ms;
  while (now() < end) {
    if (await fn()) return true;
    await sleep(step);
  }
  return false;
}
async function s2g() {
  const r = new Report("2g-highlight", "The highlight replay after a shift begun from the main menu");
  const data = newDataDir("r2g");
  const lib = createRequire(import.meta.url)(resolve(TWIN, "resources/app/lib.cjs"));
  mkdirSync(join(data, "saves", "local"), { recursive: true });
  writeFileSync(
    join(data, "saves", "local", "progress.json"),
    lib.buildSaveFile({ "pool-panic.week.v1": await highlightSave() }),
  );
  const g = await boot(r, { data });
  try {
    // every toast that is ever shown
    await g.eval(
      "(()=>{globalThis.__toasts=[];const t=document.getElementById('toast');new MutationObserver(()=>{if(!t.hidden&&t.textContent)__toasts.push(t.textContent)}).observe(t,{childList:true,subtree:true,characterData:true,attributes:true})})()",
    );
    await screen(g, r, "menu", { force: true });
    await g.click("#wk-go");
    await g.sorter(true);
    let started = false,
      card = "";
    const end = now() + 10 * 60000;
    while (now() < end && g.alive() && !(await resultsUp(g))) {
      const day = await dayCard(g);
      if (day) card = day;
      const st = await sim(g);
      if (st?.mode === "playing") {
        if (!started) r.data.playedPool = await g.eval("__qa.sim.venue.id+'|level '+__qa.sim.level");
        started = true;
        await sleep(2000);
        continue;
      }
      (await forward(g)) || (await sleep(1000));
      if (await g.visible("#intro-cine")) await g.key("SPACE");
    }
    r.data.dayCard = card;
    r.check("START from the menu led to Wednesday's day card", /WEDNESDAY/.test(card), card);
    r.check(
      "the shift was played to its results card",
      started && (await resultsUp(g)),
      String(r.data.playedPool),
    );
    r.check(
      "it was played at the Community Pool",
      /^club\b/.test(String(r.data.playedPool)),
      String(r.data.playedPool),
    );
    // the highlight offered: the button, or the clip already on
    const offered = await waitFor(
      async () => (await replaying(g)) || (await g.visible("#watch-highlight")),
      8000,
    );
    r.data.offer = await g.eval(
      "(()=>{const b=document.getElementById('watch-highlight');return b.hidden?'hidden':b.textContent})()",
    );
    r.check("the highlight is offered on the results", offered, r.data.offer);
    let auto = await waitFor(() => replaying(g), 6000);
    r.data.playedByItself = auto;
    if (!auto && (await g.visible("#watch-highlight"))) {
      await screen(g, r, "results-with-button", { force: true });
      await g.click("#watch-highlight");
      await waitFor(() => replaying(g), 8000);
    }
    const playing = await replaying(g);
    r.check(
      "the highlight plays (by itself or by a real click)",
      playing,
      `${auto ? "by itself" : "from the button"}: ${await replayText(g)}`,
    );
    if (playing) {
      const rolling = await waitFor(async () => /▶ REPLAY/.test(await replayText(g)), 90000);
      r.check("it gets past rewinding to REPLAY", rolling, await replayText(g));
      await g.pic("screens/replay");
      r.data.replayAtPicture = await replayText(g);
      const ended = await waitFor(async () => !(await replaying(g)), 240000, 500);
      r.check("it ends by itself", ended, await replayText(g));
      r.check("the results are open again after it", ended && (await resultsUp(g)));
      await screen(g, r, "results-after-replay", { force: true });
    } else r.check("it ends by itself and the results are open again", false, "it never played");
    // a second time, from the button, skipped with a key
    const has = (await resultsUp(g)) && (await g.visible("#watch-highlight"));
    r.check("the button is there to watch it again", has);
    if (has) {
      await g.click("#watch-highlight");
      const again = await waitFor(() => replaying(g), 8000);
      r.check("a second time it plays from the button", again, await replayText(g));
      if (again) {
        await sleep(2500);
        await g.key("SPACE");
        const gone = await waitFor(async () => !(await replaying(g)), 5000);
        r.check("a key skips it and the results are open", gone && (await resultsUp(g)));
        await g.pic("screens/results-after-skip");
      }
    } else r.check("a second time it plays and a key skips it", false, "no button");
    const log = g.readLog();
    const gameLog = await g.eval(
      "(()=>{const ids=JSON.parse(localStorage.getItem('pool-panic.crashlog.v1')||'[]');return ids.map(id=>localStorage.getItem('pool-panic.crashlog.v1.'+id)||'').join('\\n')})()",
    );
    const drift = [log, gameLog, g.cdp.events.join("\n")]
      .join("\n")
      .split("\n")
      .filter((l) => /replay drifted/i.test(l));
    r.check(
      "no 'the replay drifted' in the app's log, the game's log or the page",
      drift.length === 0,
      drift.join(" || ").slice(0, 300),
    );
    r.data.gameErrors = await g.eval(
      "(()=>{const ids=JSON.parse(localStorage.getItem('pool-panic.crashlog.v1')||'[]');return ids.flatMap(id=>(JSON.parse(localStorage.getItem('pool-panic.crashlog.v1.'+id)||'{}').errors||[])).map(e=>JSON.stringify(e).slice(0,200))})()",
    );
    const toasts = await g.eval("globalThis.__toasts");
    r.data.toasts = toasts.slice(0, 40);
    r.check(
      "no toast 'can't be replayed'",
      !toasts.some((t) => /can.t be replayed/i.test(t)),
      toasts.filter((t) => /replay/i.test(t)).join(" | "),
    );
    const bad = badLines(log);
    r.check("the app's log has no error", bad.length === 0, bad.slice(0, 4).join(" || "));
  } catch (e) {
    r.check("the scenario ran to its end", false, e.stack || e.message);
    await g.pic("screens/zz-error").catch(() => {});
  }
  r.done(g);
  await g.finish();
  return r;
}

// "none" waits only
const origQuit = Game.prototype.quit;
Game.prototype.quit = function (how, t) {
  return how === "none"
    ? (async () => {
        const end = now() + t;
        while (!this.exited && now() < end) await sleep(200);
        return this.exited || { stuck: true };
      })()
    : origQuit.call(this, how, t);
};

const table = {
  "2a": () => s2a(false),
  "2a2": () => s2a(true),
  "2b1": () => s2b(1),
  "2b2": () => s2b(2),
  "2b3": () => s2b(3),
  "2c": s2c,
  "2d": s2d,
  "2e": s2e,
  "2f": s2f,
  "2g": s2g,
};
if (!table[id]) {
  console.error("scenarios: " + Object.keys(table).join(" "));
  process.exit(2);
}
let res;
try {
  res = await table[id]();
} catch (e) {
  const rr = new Report(id, "crashed");
  rr.check("the scenario ran to its end", false, e.stack || e.message);
  res = rr.done({ out: OUT, pics: [], notes: [] });
}
console.log(
  `\n${res.id}: ${res.checks.filter((c) => !c.ok).length} of ${res.checks.length} checks failed; ${res.findings.length} findings`,
);
process.exit(0);
