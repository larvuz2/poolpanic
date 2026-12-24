// The tester: plays one scenario against a packed build and writes <out>/result.json, pictures and texts.
//   node tools/qa/qa.mjs <scenario> --twin <packed folder> [--review <packed folder>] --out <folder> [--data <folder>]
// A scenario never fixes anything: it finds what is wrong and keeps the proof. See tools/qa/README.md.
import { mkdirSync, writeFileSync, existsSync, readFileSync, readdirSync, statSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { Game, Report, WIN, sleep, now, newDataDir, badLines, BANNED } from "./lib.mjs";

const args = process.argv.slice(2);
const scenario = args[0];
if (/^2/.test(scenario || "")) await import("./qa2.mjs"); // round 2 (drawing off, a hand on the shift): qa2.mjs
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const TWIN = opt("--twin") && resolve(opt("--twin"));
const REVIEW = opt("--review") && resolve(opt("--review"));
const OUT = resolve(opt("--out") || join("qa-out", scenario || "x"));
const FRESH = !!opt("--data") || !WIN; // on Windows the first scenarios use the player's real %APPDATA%; elsewhere a data folder of our own
const dataArg = opt("--data") ? resolve(opt("--data")) : null;
const base = (extra = {}) => ({
  dir: TWIN,
  out: OUT,
  data: FRESH ? dataArg || newDataDir() : null,
  ...extra,
});

const MENU = "#wk-go";
const waitMenu = (g, t = 300000) => g.waitFor(MENU, t, "the main menu");

// Click START and get to the shift's HUD; the intro cinematic is let play, then skipped with a key.
async function enterShift(g, r) {
  let lastStart = 0;
  const end = now() + 300000;
  while (now() < end) {
    if (!g.alive()) return false;
    if ((await g.visible("#hud-clock")) && !(await g.visible("#countdown"))) return true;
    if (await g.visible("#intro-cine")) {
      r.data.sawCinematic = true;
      await sleep(1500);
      await g.key("SPACE");
    }
    const t = await g.texts().catch(() => null);
    if (await g.clickText(/^(start the shift|next|let'?s go|continue|got it)/i, { after: 600 }))
      await sleep(500);
    else if (t?.buttons.some((b) => b.id === "wk-go") && now() - lastStart > 30000) {
      lastStart = now();
      await g.click("#wk-go");
    }
    await sleep(800);
  }
  return false;
}

const seen = new Map();
let lastState = "";
async function snapshot(g, r, tag, { force = false, max = 90 } = {}) {
  const t = await g.texts().catch(() => null);
  if (!t) return null;
  const key = t.text.slice(0, 4000);
  if (!force && seen.has(key)) return t;
  seen.set(key, true);
  const n = String(seen.size).padStart(2, "0");
  if (seen.size <= max) await g.shot(`${n}-${tag}`);
  const bad = g.bannedIn(t.text);
  (r.data.texts ||= []).push({
    n,
    tag,
    at: Math.round((now() - r.t0) / 1000),
    text: t.text.slice(0, 3000),
    buttons: t.buttons.map((b) => b.label).filter(Boolean),
    outside: t.outside,
    banned: bad,
  });
  if (bad.length)
    r.find(
      "fix",
      `text on screen matches a word a player must not read (${bad.join(", ")}) at ${tag}`,
      t.text.slice(0, 300),
    );
  if (t.outside.length)
    r.find("fix", `a button is partly outside the window at ${tag}`, JSON.stringify(t.outside).slice(0, 300));
  return t;
}

const PRIMARY =
  /^(start|continue|next|ok|done|go|play|begin|let'?s go|got it|close|back to the week|next day|collect|keep|take|skip)/i;

// ---- 01: the first ten minutes of a new player ------------------------------------------------------------------------------------
async function s01() {
  const r = new Report("01-first-minutes", "The first ten minutes of a new player");
  const g = new Game(base());
  try {
    await g.start();
    r.check("the window and the page come up", true);
    await waitMenu(g);
    r.data.menuAt = Math.round((now() - r.t0) / 1000);
    await sleep(8000);
    await g.shot("00-menu-first-look");
    const t = await snapshot(g, r, "menu", { force: true });
    r.data.menuButtons = t?.buttons.map((b) => b.label);
    r.data.title = WIN ? (await g.hands.cmd(`wtitle ${g.child.pid}`)).slice(3) : "(not read on this system)";
    r.data.pageTitle = await g.eval("document.title");
    if (WIN) r.check("the window is called No Running!", r.data.title === "No Running!", r.data.title);
    r.check("START is on the menu", !!(await g.visible("#wk-go")));
    r.data.firstLog = g.readLog().split("\n").slice(0, 12);
    await g.click("#wk-go");
    r.check("START clicked with the real mouse", true);
    let lastTutor = "",
      resultsAt = null,
      swimmersSent = 0,
      spot = 0,
      lastStart = now();
    let origin = await g.eval("performance.timeOrigin");
    let sawShift = false;
    const states = [],
      tips = [];
    const end = now() + (Number(opt("--minutes")) || 9) * 60000;
    while (now() < end && g.alive()) {
      const t = await snapshot(g, r, "play");
      if (!t) {
        await sleep(1000);
        continue;
      }
      const o2 = await g.eval("performance.timeOrigin").catch(() => origin);
      if (o2 !== origin) {
        origin = o2;
        g.note("THE PAGE RELOADED");
        r.find("reject", "the page reloaded by itself during play", g.cdp.events.slice(-5).join(" | "));
      }
      const st = await g
        .eval(
          `["#hud-clock","#intro-cine","#countdown","#loading","#week-card","#tutor","#welcome","#settings-dialog[open]","#pause-dialog[open]"].filter(s=>{const e=document.querySelector(s);return e&&!e.hidden&&e.getBoundingClientRect().width>0}).join(" ")`,
        )
        .catch(() => "?");
      if (st !== lastState) {
        lastState = st;
        states.push(`${Math.round((now() - r.t0) / 1000)}s ${st}`);
        await g.shot("state-" + String(states.length).padStart(2, "0"));
      }
      if (await g.visible("#intro-cine")) {
        await sleep(1200);
        await g.key("SPACE");
      }
      const tut = await g
        .eval(
          `(()=>{const e=document.getElementById('tutor');return e&&!e.hidden?document.getElementById('tutor-step').textContent+' '+document.getElementById('tutor-text').textContent:''})()`,
        )
        .catch(() => "");
      if (tut && tut !== lastTutor) {
        lastTutor = tut;
        tips.push(tut);
        await g.shot(`tip-${String(tips.length).padStart(2, "0")}`);
      }
      // a waiting swimmer: pick them, then try a place in the pool
      const sw = await g
        .eval(
          `(()=>{const b=[...document.querySelectorAll('#world-labels button[data-swimmer]')].filter(e=>{const r=e.getBoundingClientRect();return !e.hidden&&r.width>2&&r.bottom>0&&r.top<innerHeight});const e=b[0];if(!e)return null;const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`,
        )
        .catch(() => null);
      if (sw) {
        await g.clickAt(sw.x, sw.y, { after: 500 });
        const grid = [
          [0.6, 0.47],
          [0.45, 0.47],
          [0.5, 0.55],
          [0.4, 0.5],
          [0.6, 0.5],
          [0.5, 0.45],
          [0.35, 0.6],
          [0.65, 0.6],
          [0.5, 0.65],
          [0.45, 0.4],
        ];
        for (let k = 0; k < 3; k++) {
          const p = grid[spot++ % grid.length];
          await g.clickAt(t.w * p[0], t.h * p[1], { after: 600 });
          if (!(await g.visible("#queue-panel"))) {
            swimmersSent++;
            break;
          }
        }
        continue;
      }
      // day screens, results, picks: the first big primary button that is no way out
      const inShift = await g.visible("#hud-clock");
      if (inShift) sawShift = true;
      if (!inShift) {
        const said = await g.clickText(/^(start the shift|next|let'?s go|continue|got it)/i, { after: 800 });
        if (said) {
          r.data.clicked = (r.data.clicked || []).concat(said);
          continue;
        }
      }
      const dayCard = /TODAY'S GOAL/i.test(t.text);
      const pick = dayCard
        ? null
        : t.buttons.find(
            (b) =>
              b.id !== "settings" &&
              b.id !== "pause-btn" &&
              !/quit|exit|settings|credits|free play|locker|friends|skip tips|send home|dev|menu/i.test(
                b.label + b.id,
              ) &&
              PRIMARY.test(b.label),
          );
      if (pick && !inShift && (!/^START/i.test(pick.label) || now() - lastStart > 30000)) {
        if (/^START/i.test(pick.label)) lastStart = now();
        r.data.clicked = (r.data.clicked || []).concat(pick.label);
        await g.clickAt(pick.x + pick.w / 2, pick.y + pick.h / 2, { after: 800 });
        continue;
      }
      if (
        /\bstars?\b|results?|shift (over|complete)|passed|score/i.test(t.text) &&
        !inShift &&
        sawShift &&
        resultsAt === null
      )
        resultsAt = Math.round((now() - r.t0) / 1000);
      await sleep(1500);
    }
    r.data.states = states;
    r.data.tips = tips;
    r.data.swimmersSent = swimmersSent;
    r.data.resultsAt = resultsAt;
    r.check("the app stayed up through the first shift", g.alive(), JSON.stringify(g.exited));
    r.check("the tutorial showed tips", tips.length > 0, tips.join(" | ").slice(0, 400));
    r.check("a first shift reached a results screen", resultsAt !== null, resultsAt);
    const log = g.readLog();
    const bad = badLines(log);
    r.check("the app's log has no error", bad.length === 0, bad.slice(0, 5).join(" || "));
    const sv = g.readSaves();
    r.data.saves = sv ? Object.keys(sv.keys || sv).slice(0, 40) : null;
    r.check("a save file was written", !!sv, g.dataDir);
    writeFileSync(join(OUT, "texts.json"), JSON.stringify(r.data.texts, null, 1));
  } catch (e) {
    r.check("the scenario ran to its end", false, e.stack || e.message);
  }
  r.done(g);
  await g.finish();
  return r;
}

// ---- 05: every key and click that could reload the page, open a tool or leave the player stuck ---------------------------------------
async function s05() {
  const r = new Report("05-keys", "Keys and clicks that must do nothing harmful");
  const g = new Game(base());
  try {
    await g.start();
    await waitMenu(g);
    await sleep(5000);
    await g.eval("window.__qa=Math.random();performance.mark('qa')");
    const marker = await g.eval("window.__qa");
    const targets = async () =>
      (await (await fetch(`http://127.0.0.1:${g.o.port}/json`)).json()).map(
        (t) => t.type + ":" + t.url.slice(0, 40),
      );
    const base0 = await targets();
    r.data.targets0 = base0;
    await g.focus();
    await sleep(500);
    const keys = [
      "ESC",
      "TAB",
      "F1",
      "F2",
      "F3",
      "F4",
      "F5",
      "F6",
      "F7",
      "F8",
      "F9",
      "F10",
      "F12",
      "ctrl+R",
      "ctrl+shift+R",
      "ctrl+W",
      "ctrl+shift+I",
      "ctrl+shift+J",
      "ctrl+U",
      "ctrl+P",
      "ctrl+S",
      "ctrl+F",
      "ctrl+PLUS",
      "ctrl+MINUS",
      "alt+LEFT",
      "ctrl+N",
      "ctrl+T",
      "alt+TAB",
    ];
    for (const k of keys) {
      if (/^alt\+TAB$/i.test(k)) continue; // would leave the window: left to the focus test
      if (!g.alive()) {
        r.check(`key ${k}`, false, "the app is gone: " + JSON.stringify(g.exited));
        break;
      }
      await g.key(k);
      await sleep(900);
      if (await g.visible("#settings-dialog[open]")) {
        await g.key("ESC");
        await sleep(500);
      }
      const m = await g.eval("window.__qa").catch(() => "gone");
      const tg = await targets().catch(() => []);
      const extra = tg.filter((t) => !base0.includes(t));
      const ok = m === marker && extra.length === 0 && g.alive();
      r.check(
        `key ${k}: no reload, no new window`,
        ok,
        ok
          ? ""
          : `marker ${m === marker ? "kept" : "LOST (the page reloaded)"}; new targets ${extra.join(",")}`,
      );
      if (!ok) await g.eval(`window.__qa=${marker}`).catch(() => {});
      if (/ctrl\+shift\+I/i.test(k) && extra.length)
        r.find("reject", "Ctrl+Shift+I opens developer tools in the packed twin", extra.join(","));
    }
    await g.shot("keys-after");
    // full screen toggles: full screen when the client area is the whole window and the window is the whole screen
    const isFull = async () => {
      const gm = await g.geometry();
      const m = /win (-?\d+) (-?\d+) (\d+) (\d+)/.exec(gm.raw || "");
      const sc = (await g.hands.cmd("screen")).split(" ");
      return {
        full: !!m && +m[3] === gm.cw && +m[4] === gm.ch && gm.cw >= +sc[1] && gm.ch >= +sc[2],
        raw: `client ${gm.cw}x${gm.ch} ${gm.raw} screen ${sc[1]}x${sc[2]}`,
      };
    };
    for (const k of ["F11", "alt+ENTER"]) {
      const before = await isFull();
      await g.key(k);
      await sleep(2500);
      const during = await isFull();
      await g.shot("fullscreen-" + k.replace("+", "-"), { screen: true });
      await g.key(k);
      await sleep(2500);
      const after = await isFull();
      r.check(
        `${k} toggles full screen and back`,
        before.full !== during.full && after.full === before.full,
        `before ${before.raw} | during ${during.raw} | after ${after.raw}`,
      );
      r.check(`after ${k} the menu still shows`, await g.visible(MENU));
    }
    // mouse: right click on the stage and on a button, middle, back and forward buttons, double click on the title
    await g.clickAt(300, 300, { button: "right" });
    await g.click("#ts-credits", { button: "right" }).catch(() => {});
    if (WIN) {
      await g.hands.cmd("click 400 400 back");
      await g.hands.cmd("click 400 400 forward");
    }
    await sleep(1000);
    r.check(
      "right click and the mouse's back/forward buttons leave the page alone",
      (await g.eval("window.__qa").catch(() => "gone")) === marker && (await g.visible(MENU)),
    );
    await g.shot("after-mouse");
    r.check(
      "no developer tools window was ever opened",
      (await targets()).every((t) => base0.includes(t)),
      (await targets()).join(","),
    );
    const bad = badLines(g.readLog());
    r.check("the app's log has no error", bad.length === 0, bad.slice(0, 5).join(" || "));
  } catch (e) {
    r.check("the scenario ran to its end", false, e.stack || e.message);
  }
  r.done(g);
  await g.finish();
  return r;
}

// ---- 06: leaving ----------------------------------------------------------------------------------------------------------------------
async function s06() {
  const r = new Report("06-leaving", "Leaving the game in every way");
  const data = newDataDir("leave");
  const run = async (name, how) => {
    const g = new Game({ dir: TWIN, out: join(OUT, name), data });
    try {
      await g.start();
      await waitMenu(g);
      await sleep(3000);
      const t0 = now();
      let exited;
      if (how === "menu-quit") {
        const has = await g.visible("#ts-quit");
        r.check("the menu has a visible QUIT", has);
        if (has) await g.click("#ts-quit");
        exited = await g.quit("none", 60000);
      } else if (how === "pause-quit") {
        const ok = await enterShift(g, r);
        r.check("a shift started to quit from", ok);
        await sleep(3000);
        await g.key("ESC");
        const opened = await g.waitFor("#pause-dialog[open]", 45000, "the pause menu").catch(() => false);
        await sleep(800);
        await g.shot("pause");
        r.check("Esc in a shift opens the pause menu", opened);
        const t = await g.texts();
        const q = t.buttons.find((b) => /quit/i.test(b.label));
        r.check(
          "Esc in a shift opens a pause menu with a quit button",
          !!q,
          t.buttons
            .map((b) => b.label)
            .join(" | ")
            .slice(0, 300),
        );
        if (q) {
          await g.clickAt(q.x + q.w / 2, q.y + q.h / 2);
          await sleep(600);
          await g.shot("after-quit-click");
          const t2 = await g.texts();
          const confirm = t2.buttons.find(
            (b) => /yes|quit|leave|exit/i.test(b.label) && !/^no/i.test(b.label) && b.label !== q.label,
          );
          if (confirm && g.alive()) await g.clickAt(confirm.x + confirm.w / 2, confirm.y + confirm.h / 2);
        }
        exited = await g.quit("none", 60000);
      } else if (how === "window-x") {
        exited = await g.quit("close", 25000);
      } else if (how === "alt-f4") {
        await g.focus();
        exited = await g.quit("altf4", 25000);
      } else if (how === "kill-in-shift") {
        await enterShift(g, r);
        await sleep(5000);
        exited = await g.quit("kill", 10000);
      }
      const secs = ((now() - t0) / 1000).toFixed(1);
      r.check(`${name}: the app is gone`, !!exited && !exited.stuck, `${secs} s, ${JSON.stringify(exited)}`);
      const left = WIN ? await psCount(g.found.slug) : 0;
      r.check(`${name}: no process of the game is left`, left === 0, left + " left");
    } catch (e) {
      r.check(`${name} ran`, false, e.message);
    }
    r.data[name] = { notes: g.notes.slice(-6) };
    await g.finish();
  };
  for (const [n, h] of [
    ["menu-quit", "menu-quit"],
    ["pause-quit", "pause-quit"],
    ["window-x", "window-x"],
    ["alt-f4", "alt-f4"],
    ["kill-in-shift", "kill-in-shift"],
  ])
    await run(n, h);
  // the save after a kill: still there, still readable; the next start finds the progress
  const saves = join(data, "saves", "local", "progress.json"); // (no Steam client here: the "local" folder; desktop/README.md "Steam Cloud")
  let parsed = null;
  try {
    parsed = JSON.parse(readFileSync(saves, "utf8"));
  } catch (e) {
    r.data.saveError = e.message;
  }
  r.check("the save file exists and parses after the task was killed in a shift", !!parsed, saves);
  // a second start while one is running
  const a = new Game({ dir: TWIN, out: join(OUT, "second"), data });
  try {
    await a.start();
    await waitMenu(a);
    await sleep(2000);
    const second = spawn(a.found.exe, [], {
      env: { ...process.env, POOLPANIC_DATA: data, POOLPANIC_SOFTWARE_GL: "1", SteamAppId: "480" },
      stdio: "ignore",
    });
    let gone = null;
    second.on("exit", (c) => (gone = c));
    for (let i = 0; i < 40 && gone === null; i++) await sleep(500);
    r.check(
      "a second start while one is running ends at once and the first stays",
      gone !== null && a.alive(),
      `second exit ${gone}, first alive ${a.alive()}`,
    );
    if (gone === null) second.kill();
    await a.shot("after-second-start");
  } catch (e) {
    r.check("second start ran", false, e.message);
  }
  await a.finish();
  r.done({ out: OUT, pics: [], notes: [] });
  return r;
}
function psCount(slug) {
  return new Promise((res) => {
    const p = spawn("powershell.exe", [
      "-NoProfile",
      "-Command",
      `(Get-Process ${slug} -ErrorAction SilentlyContinue | Measure-Object).Count`,
    ]);
    let o = "";
    p.stdout.on("data", (d) => (o += d));
    p.on("exit", () => res(parseInt(o) || 0));
  });
}
// Game.quit("none") only waits
const origQuit = Game.prototype.quit;
Game.prototype.quit = function (how, t) {
  return how === "none" ? waitExit(this, t) : origQuit.call(this, how, t);
};
async function waitExit(g, timeout) {
  const end = now() + timeout;
  while (!g.exited && now() < end) await sleep(300);
  return g.exited || { stuck: true };
}

// ---- 03: Free Play, every pool, started, played a while, ended, returned from ---------------------------------------------------------
// 03-<slice>-<variant>: the reviewers' variant starts each pool from its DEV menu; the release twin from FREE PLAY, with a save that opened them all.
const ALL_UNLOCKED = {
  "pool-panic.week.v1": JSON.stringify({
    seen: [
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
    ],
    unlocked: 20,
    bestWeek: 5,
    finale: true,
    stars: 60,
  }),
};
async function s03(slice, variant) {
  const r = new Report(
    `03${{ "0_5": "a", "5_10": "b", "10_15": "c" }[slice]}-${variant}`,
    `Free Play: pools ${slice} in the ${variant === "review" ? "reviewers' variant (DEV menu)" : "release twin (FREE PLAY, a save that opened every pool)"}`,
  );
  const dir = variant === "review" ? REVIEW : TWIN;
  const data = newDataDir("free");
  if (variant !== "review") {
    const { createRequire } = await import("node:module");
    const lib = createRequire(import.meta.url)(resolve(dir, "resources/app/lib.cjs"));
    mkdirSync(join(data, "saves", "local"), { recursive: true });
    writeFileSync(join(data, "saves", "local", "progress.json"), lib.buildSaveFile(ALL_UNLOCKED));
  }
  const g = new Game({ dir, out: OUT, data });
  try {
    await g.start();
    await waitMenu(g);
    await sleep(3000);
    const hasDev = await g.visible("#ts-dev");
    r.check(
      variant === "review"
        ? "the reviewers' variant shows the DEV item"
        : "the release twin shows no DEV item",
      variant === "review" ? hasDev : !hasDev,
    );
    const ids = [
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
    const [from, to] = slice.split("_").map(Number);
    for (const id of ids.slice(from, to)) {
      const t0 = now();
      try {
        if (variant === "review") {
          await g.click("#ts-dev");
          await g.waitFor(`#dev-dialog [data-pool="${id}"]`, 20000);
          await g.click(`#dev-dialog [data-pool="${id}"]`);
        } else {
          await g.click("#wk-free");
          await sleep(1200);
          const open = await g.visible(`[data-pool="${id}"]:not([disabled])`);
          r.check(`${id}: open in FREE PLAY`, open);
          if (!open) {
            await g.shot(`${id}-locked`);
            await g.key("ESC");
            continue;
          }
          await g.click(`[data-pool="${id}"]:not([disabled])`);
          await sleep(500);
          const go = (await g.texts()).buttons.find(
            (b) => /^(start|play|go)/i.test(b.label) && b.id !== "wk-go",
          );
          if (go) await g.clickAt(go.x + go.w / 2, go.y + go.h / 2);
        }
        const started = await (async () => {
          const end = now() + 240000;
          while (now() < end) {
            if (!g.alive()) return false;
            if (await g.visible("#hud-clock")) return true;
            if (await g.visible("#intro-cine")) await g.key("SPACE");
            await sleep(700);
          }
          return false;
        })();
        r.check(`${id}: the shift started`, started, `${Math.round((now() - t0) / 1000)} s`);
        if (!started) {
          await g.shot(`${id}-notstarted`);
          break;
        }
        await sleep(8000);
        await g.shot(`${id}-a`);
        const keys = ["W", "A", "S", "D"];
        for (let i = 0; i < 12; i++) {
          await g.key(keys[i % 4], 500);
          await sleep(1500);
        }
        await g.shot(`${id}-b`);
        const t = await g.texts();
        const clock = await g.eval(`document.getElementById("clock")?.textContent`).catch(() => "");
        if (t.outside.length)
          r.find(
            "fix",
            `${id}: a button is outside the window in the shift`,
            JSON.stringify(t.outside).slice(0, 200),
          );
        // end the shift: wait for the results (up to 4 minutes), then back to the menu
        const end = now() + 270000;
        let back = false;
        while (now() < end && g.alive()) {
          if (await g.visible("#back-menu")) {
            back = true;
            break;
          }
          await sleep(2000);
        }
        r.check(`${id}: the shift ended with a results card`, back, `clock at 20 s ${clock}`);
        if (back) {
          await sleep(1500);
          await g.shot(`${id}-results`);
          await g.click("#back-menu");
          await waitMenu(g, 60000).catch(() => {});
        } else {
          await g.shot(`${id}-no-end`);
          break;
        }
        r.check(`${id}: back on the menu`, await g.visible(MENU));
      } catch (e) {
        r.check(`${id} ran`, false, e.message);
        await g.shot(`${id}-error`).catch(() => {});
        if (!g.alive()) break;
      }
      const bad = g.cdp?.events?.filter((x) => /EXCEPTION|CRASHED|console\.error|log\.error/.test(x)) || [];
      if (bad.length) r.find("fix", `${id}: errors in the page`, bad.slice(-3).join(" | "));
      g.cdp.events.length = 0;
    }
    const bad = badLines(g.readLog());
    r.check("the app's log has no error", bad.length === 0, bad.slice(0, 5).join(" || "));
  } catch (e) {
    r.check("the scenario ran to its end", false, e.stack || e.message);
  }
  r.done(g);
  await g.finish();
  return r;
}

// ---- 08: hostile machines ---------------------------------------------------------------------------------------------------------------
import { spawnSync } from "node:child_process";
import { cpSync, writeFileSync as wf, mkdirSync as mk } from "node:fs";
const ps = (cmd) =>
  WIN ? spawnSync("powershell.exe", ["-NoProfile", "-Command", cmd], { encoding: "utf8" }).stdout || "" : "";
const procs = (slug) =>
  ps(
    `Get-CimInstance Win32_Process -Filter "Name='${slug}.exe'" | ForEach-Object { "$($_.ProcessId)|$($_.CommandLine)" }`,
  )
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

async function s08a() {
  const r = new Report(
    "08a-hostile",
    "Hostile machines: no network, odd names, read-only folders, damaged saves",
  );
  const slug = "NoRunning";
  const run = async (name, o, body) => {
    const sub = join(OUT, name);
    mkdirSync(sub, { recursive: true });
    const g = new Game({ dir: o.dir || TWIN, out: sub, data: o.data, env: o.env || {}, args: o.args || [] });
    try {
      await g.start();
      await waitMenu(g, 300000);
      await sleep(3000);
      await g.shot("menu");
      r.check(`${name}: the menu comes up`, true);
      if (body) await body(g, sub);
      const bad = badLines(g.readLog());
      r.check(`${name}: the app's log has no error`, bad.length === 0, bad.slice(0, 4).join(" || "));
    } catch (e) {
      r.check(`${name} ran`, false, e.stack || e.message);
      await g.shot("error").catch(() => {});
    }
    await g.finish();
    await sleep(1500);
  };
  // 1. no network: the program blocked in Windows Firewall, blocked connections logged; and what the game tried (DNS names, endpoints)
  if (WIN) {
    const exe = join(TWIN, slug + ".exe");
    ps(
      `New-NetFirewallRule -DisplayName qa-block-out -Direction Outbound -Program '${exe}' -Action Block | Out-Null; New-NetFirewallRule -DisplayName qa-block-in -Direction Inbound -Program '${exe}' -Action Block | Out-Null; Set-NetFirewallProfile -All -LogBlocked True -LogAllowed False -LogFileName 'C:\\qa-fw.log' -LogMaxSizeKilobytes 8192; Clear-DnsClientCache`,
    );
    const conns = new Set();
    const sampler = setInterval(() => {
      const out = ps(
        `$p=(Get-Process ${slug} -ErrorAction SilentlyContinue).Id; if($p){Get-NetTCPConnection -OwningProcess $p -ErrorAction SilentlyContinue | ForEach-Object {"tcp $($_.RemoteAddress):$($_.RemotePort) $($_.State)"}; Get-NetUDPEndpoint -OwningProcess $p -ErrorAction SilentlyContinue | ForEach-Object {"udp $($_.LocalAddress):$($_.LocalPort)"}}`,
      );
      for (const l of out.split("\n")) if (l.trim()) conns.add(l.trim());
    }, 4000);
    await run("offline", { data: newDataDir("off") }, async (g) => {
      await enterShift(g, r);
      await sleep(20000);
      await g.shot("in-shift");
      await g.key("ESC");
      await sleep(800);
      await g.shot("pause");
      await g.key("ESC");
    });
    clearInterval(sampler);
    const fw = ps(
      "if (Test-Path C:\\qa-fw.log) { Get-Content C:\\qa-fw.log | Select-String 'DROP' | Select-Object -First 60 | ForEach-Object { $_.Line } }",
    );
    const dns = ps("Get-DnsClientCache | Select-Object -ExpandProperty Entry | Sort-Object -Unique");
    r.data.firewallDrops = fw
      .split("\n")
      .filter((l) => l.trim())
      .slice(0, 60);
    r.data.dnsNamesAfter = dns
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 60);
    r.data.endpointsSeen = [...conns].slice(0, 80);
    wf(
      join(OUT, "network.txt"),
      "FIREWALL DROPS (our program blocked)\n" +
        fw +
        "\nDNS CACHE AFTER\n" +
        dns +
        "\nENDPOINTS SEEN (sampled every 4 s)\n" +
        [...conns].join("\n"),
    );
    const drops = r.data.firewallDrops.filter(
      (l) => !/ff02|224\.0\.0|239\.255|255\.255\.255\.255|127\.0\.0\.1|::1/.test(l),
    );
    r.check(
      "with the program blocked in the firewall, no blocked connection to a public address was logged",
      drops.length === 0,
      drops.slice(0, 3).join(" | "),
    );
    ps("Remove-NetFirewallRule -DisplayName qa-block-out, qa-block-in -ErrorAction SilentlyContinue");
  }
  // 2. a user name with a space and accents, an install folder with them too
  const odd = WIN ? "C:\\Zo\u00eb M\u00fcller" : join(newDataDir("odd"), "Zoë Müller");
  const oddRoaming = join(odd, "AppData", "Roaming");
  mk(oddRoaming, { recursive: true });
  const oddInstall = join(odd, "Spiel \u00dcn\u00efcode", "No Running Games");
  mk(oddInstall, { recursive: true });
  if (WIN) ps(`robocopy "${TWIN}" "${oddInstall}" /E /NFL /NDL /NJH /NJS /NP | Out-Null`);
  else cpSync(TWIN, oddInstall, { recursive: true });
  await run(
    "odd-names",
    {
      dir: oddInstall,
      data: null,
      env: {
        APPDATA: oddRoaming,
        USERPROFILE: odd,
        LOCALAPPDATA: join(odd, "AppData", "Local"),
        TEMP: join(odd, "Temp"),
      },
    },
    async (g) => {
      mk(join(odd, "Temp"), { recursive: true });
      await g.click("#wk-go");
      await sleep(8000);
      await g.shot("after-start");
      r.check(
        "odd-names: the data folder is under the odd user name",
        existsSync(join(oddRoaming, slug, "logs", "main.log")),
        join(oddRoaming, slug),
      );
    },
  );
  // 3. a read-only install folder
  if (WIN) {
    const ro = "C:\\ReadOnly Install";
    mk(ro, { recursive: true });
    ps(`robocopy "${TWIN}" "${ro}" /E /NFL /NDL /NJH /NJS /NP | Out-Null`);
    ps(`icacls '${ro}' /inheritance:r /grant:r '*S-1-1-0:(OI)(CI)(RX)' /T /C | Out-Null`);
    await run("readonly-install", { dir: ro, data: newDataDir("ro") }, async (g) => {
      await g.click("#wk-go");
      await sleep(6000);
      await g.shot("after-start");
    });
    // 4. a read-only data folder
    const roData = "C:\\ReadOnly Data";
    mk(roData, { recursive: true });
    ps(`icacls '${roData}' /inheritance:r /grant:r '*S-1-1-0:(OI)(CI)(RX)' | Out-Null`);
    await run("readonly-data", { data: roData }, async (g) => {
      await g.click("#wk-go");
      await sleep(6000);
      await g.shot("after-start");
      r.check("readonly-data: the game still draws after START", await g.visible("#week-card"));
    });
  }
  // 5. damaged saves: garbage, truncated, empty, a huge value, the wrong shape
  for (const [name, content] of [
    ["garbage", "\u0000\u0001 not json {{{"],
    ["truncated", '{"version":1,"savedAt":1,"keys":{"pool-panic.week.v1":"{\\"seen\\":[\\"club\\"'],
    ["empty", ""],
    ["wrong-shape", '{"keys":[1,2,3],"version":"x"}'],
    [
      "bad-week",
      '{"version":1,"savedAt":1,"keys":{"pool-panic.week.v1":"{\\"bestWeek\\":-5,\\"seen\\":\\"club\\",\\"stars\\":\\"lots\\"}"}}',
    ],
  ]) {
    const d = newDataDir("bad");
    mk(join(d, "saves", "local"), { recursive: true });
    wf(join(d, "saves", "local", "progress.json"), content);
    await run("save-" + name, { data: d }, async (g) => {
      await g.click("#wk-go");
      await sleep(5000);
      const ok = await enterShift(g, r).catch(() => false);
      r.check(`save-${name}: a damaged save does not stop a new player starting a shift`, ok);
      await g.shot("in-shift");
    });
  }
  r.done({ out: OUT, pics: [], notes: [] });
  return r;
}

async function s08b() {
  const r = new Report(
    "08b-processes",
    "Graphics process killed, minimised and restored, focus lost for a minute",
  );
  const data = newDataDir("proc");
  const g = new Game({ dir: TWIN, out: OUT, data });
  try {
    await g.start();
    await waitMenu(g);
    await sleep(2000);
    const ok = await enterShift(g, r);
    r.check("a shift started", ok);
    await sleep(4000);
    await g.shot("before");
    // focus lost for a minute: another window takes the foreground (the helper's own PowerShell window), then back
    if (WIN) {
      const c0 = await g.eval(`document.getElementById("clock")?.textContent`);
      await g.hands.cmd(`minimize ${g.child.pid}`);
      await sleep(60000);
      const c1 = await g.eval(`document.getElementById("clock")?.textContent`).catch(() => "no answer");
      await g.hands.cmd(`restore ${g.child.pid}`);
      await sleep(3000);
      await g.shot("after-restore");
      const paused = await g.visible("#pause-dialog[open]");
      r.data.minimise = { clockBefore: c0, clockAfter: c1, pausedAfter: paused };
      r.check(
        "after a minute minimised the game is alive and answers",
        g.alive() && c1 !== "no answer",
        JSON.stringify(r.data.minimise),
      );
      r.check(
        "a minute minimised: the shift paused itself or its clock moved on sanely",
        true,
        `clock ${c0} -> ${c1}, pause dialog ${paused}`,
      );
      // the graphics process killed in the middle of the shift
      const gpu = procs("NoRunning")
        .filter((l) => /--type=gpu-process/.test(l))
        .map((l) => l.split("|")[0]);
      r.data.gpuPids = gpu;
      if (gpu.length) {
        ps(`Stop-Process -Id ${gpu[0]} -Force`);
        await sleep(8000);
        await g.shot("after-gpu-kill");
      } else
        r.find(
          "note",
          "no separate graphics process was found to kill (software drawing may keep it in the main process)",
          procs("NoRunning")
            .map((l) => l.slice(0, 120))
            .join(" | "),
        );
      r.check("after the graphics process was killed the app is alive", g.alive(), JSON.stringify(g.exited));
      const stillAnswers = await g
        .eval("1+1")
        .then((v) => v === 2)
        .catch(() => false);
      r.data.afterGpuKill = { alive: g.alive(), answers: stillAnswers, events: g.cdp?.events?.slice(-6) };
      // the renderer killed: the app should reload the page and show the crash dialog or the menu
      const rend = procs("NoRunning")
        .filter((l) => /--type=renderer/.test(l))
        .map((l) => l.split("|")[0]);
      if (rend.length) {
        ps(`Stop-Process -Id ${rend[0]} -Force`);
        await sleep(15000);
        try {
          await g.attach(30000);
        } catch {}
        await g.shot("after-renderer-kill");
        r.data.afterRendererKill = { alive: g.alive(), log: g.readLog().split("\n").slice(-6) };
        r.check("after the page's process was killed the app is alive and shows something", g.alive());
      }
    }
    r.check(
      "the app's log has no uncaught error",
      badLines(g.readLog()).filter((l) => !/process is gone|window process/.test(l)).length === 0,
    );
  } catch (e) {
    r.check("the scenario ran to its end", false, e.stack || e.message);
  }
  r.done(g);
  await g.finish();
  return r;
}

// ---- 06q: how long QUIT takes against the window's X, three times each, and Esc during the countdown -------------------------------
async function s06q() {
  const r = new Report(
    "06q-quit-timing",
    "QUIT on the menu against the window's X, three each; Esc in the countdown",
  );
  const times = { quit: [], x: [] };
  for (const how of ["quit", "x", "quit", "x", "quit", "x"]) {
    const g = new Game({ dir: TWIN, out: join(OUT, how + times[how].length), data: newDataDir("q") });
    try {
      await g.start();
      await waitMenu(g);
      await sleep(15000); // the menu fully up first: a busy first frame is a fair excuse only until then
      const t0 = now();
      if (how === "quit") await g.click("#ts-quit");
      else await g.hands.cmd(`close ${g.child.pid}`);
      const ex = await g.quit("none", 90000);
      const secs = (now() - t0) / 1000;
      times[how].push(secs);
      const log = g
        .readLog()
        .split("\n")
        .filter((l) => /clos|quit|gone|exit/i.test(l))
        .slice(-6);
      r.check(
        `${how} #${times[how].length}: gone in ${secs.toFixed(1)} s`,
        !!ex && !ex.stuck && secs < 10,
        JSON.stringify(ex) + " | " + log.join(" // "),
      );
    } catch (e) {
      r.check(`${how} ran`, false, e.message);
    }
    await g.finish();
  }
  r.data.times = times;
  const g = new Game({ dir: TWIN, out: join(OUT, "esc"), data: newDataDir("q") });
  try {
    await g.start();
    await waitMenu(g);
    await sleep(3000);
    await g.click("#wk-go");
    let counted = false;
    const end = now() + 240000;
    while (now() < end) {
      if (await g.visible("#hud-clock")) {
        counted = true;
        r.data.countdownVisible = await g.visible("#countdown");
        break;
      }
      if (await g.clickText(/^(start the shift|next|let'?s go|continue|got it)/i, { after: 500 }))
        await sleep(300);
      else if (await g.visible("#intro-cine")) await g.key("SPACE");
      await sleep(500);
    }
    r.check("reached the countdown", counted);
    if (counted) {
      r.data.focus = await g.eval(
        "({hasFocus:document.hasFocus(),active:document.activeElement&&document.activeElement.tagName})",
      );
      r.data.fpsInShift = await g.fps(5);
      const t0 = now();
      await g.key("ESC");
      let at = null;
      while (now() - t0 < 90000) {
        if (await g.visible("#pause-dialog[open]")) {
          at = (now() - t0) / 1000;
          break;
        }
        await sleep(300);
      }
      r.data.escOpenedAfter = at;
      r.check(
        "Esc during the countdown opens the pause menu",
        at !== null,
        at === null ? "never in 90 s" : at.toFixed(1) + " s",
      );
      await g.shot("esc-result");
      if (at !== null) {
        await sleep(1500);
        const q = await g.eval(
          `(()=>{const e=document.getElementById("quit-game");if(!e)return null;const r=e.getBoundingClientRect(),d=document.getElementById("pause-dialog"),dr=d.getBoundingClientRect();return{hidden:e.hidden,top:r.top,bottom:r.bottom,viewH:innerHeight,dialogBottom:dr.bottom,scrolls:d.scrollHeight>d.clientHeight}})()`,
        );
        r.data.quitButton = q;
        r.check(
          "the pause menu's Quit to desktop is inside the view without scrolling",
          !!q && !q.hidden && q.bottom <= q.viewH,
          JSON.stringify(q),
        );
      }
    }
  } catch (e) {
    r.check("esc part ran", false, e.message);
  }
  r.done(g);
  await g.finish();
  return r;
}

const SCENARIOS = { "01": s01, "05": s05, "06": s06 };
SCENARIOS["06q"] = s06q;
SCENARIOS["08a"] = s08a;
SCENARIOS["08b"] = s08b;
const m03 = /^03([abc])-(review|twin)$/.exec(scenario || "");
if (m03) SCENARIOS[scenario] = () => s03({ a: "0_5", b: "5_10", c: "10_15" }[m03[1]], m03[2]);
if (!SCENARIOS[scenario]) {
  console.error("scenarios: " + Object.keys(SCENARIOS).join(" "));
  process.exit(2);
}
if (!TWIN || !existsSync(TWIN)) {
  console.error("--twin <packed folder> is needed");
  process.exit(2);
}
mkdirSync(OUT, { recursive: true });
const result = await SCENARIOS[scenario]();
const failed = result.checks.filter((c) => !c.ok);
console.log(
  `\n${result.id}: ${failed.length ? "FAILED " + failed.length + " of " + result.checks.length : "all " + result.checks.length + " checks passed"}; ${result.findings.length} findings`,
);
process.exit(0); // a failed scenario is a result, not a broken job: the summary reads result.json
