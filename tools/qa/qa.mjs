// The tester: plays one scenario against a packed build and writes <out>/result.json, pictures and texts.
//   node tools/qa/qa.mjs <scenario> --twin <packed folder> [--review <packed folder>] --out <folder> [--data <folder>]
// A scenario never fixes anything: it finds what is wrong and keeps the proof. See tools/qa/README.md.
import { mkdirSync, writeFileSync, existsSync, readFileSync, readdirSync, statSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { Game, Report, WIN, sleep, now, newDataDir, badLines, BANNED } from "./lib.mjs";

const args = process.argv.slice(2);
const scenario = args[0];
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
    if (await g.visible("#hud-clock")) return true;
    if (await g.visible("#intro-cine")) {
      r.data.sawCinematic = true;
      await sleep(1500);
      await g.key("SPACE");
    }
    const t = await g.texts().catch(() => null);
    const pick = t?.buttons.find((b) =>
      /^(next|let'?s go|start the shift|continue|ok|got it)/i.test(b.label),
    );
    if (pick) await g.clickAt(pick.x + pick.w / 2, pick.y + pick.h / 2, { after: 600 });
    else if (t?.buttons.some((b) => b.id === "wk-go") && now() - lastStart > 30000) {
      lastStart = now();
      await g.click("#wk-go");
    }
    await sleep(800);
  }
  return false;
}

const seen = new Map();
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
    const log0 = g.readLog();
    r.data.firstLog = log0.split("\n").slice(0, 12);
    await g.click("#wk-go");
    r.check("START clicked with the real mouse", true);
    let lastTutor = "",
      shiftsSeen = 0,
      resultsAt = null,
      swimmersSent = 0,
      spot = 0;
    const end = now() + (Number(opt("--minutes")) || 9) * 60000;
    const tips = [];
    while (now() < end && g.alive()) {
      const t = await snapshot(g, r, "play");
      if (!t) {
        await sleep(1000);
        continue;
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
        const W = t.w,
          H = t.h;
        const grid = [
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
          await g.clickAt(W * p[0], H * p[1], { after: 600 });
          if (!(await g.visible("#queue-panel"))) {
            swimmersSent++;
            break;
          }
        }
        continue;
      }
      // day screens, results, picks: the first big primary button that is no way out
      const pick = t.buttons.find(
        (b) =>
          b.id !== "settings" &&
          b.id !== "pause-btn" &&
          !/quit|exit|settings|credits|free play|locker|friends|skip tips|send home|dev|menu/i.test(
            b.label + b.id,
          ) &&
          PRIMARY.test(b.label),
      );
      if (
        pick &&
        !(await g.visible("#hud-clock")) &&
        (!/^START/i.test(pick.label) || now() - lastStart > 30000)
      ) {
        if (/^START/i.test(pick.label)) lastStart = now();
        r.data.clicked = (r.data.clicked || []).concat(pick.label);
        await g.clickAt(pick.x + pick.w / 2, pick.y + pick.h / 2, { after: 800 });
        continue;
      }
      if (
        /\bstars?\b|results?|shift (over|complete)|passed|score/i.test(t.text) &&
        !(await g.visible("#hud-clock")) &&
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
    r.data.saves = g.readSaves() ? Object.keys(g.readSaves().keys || g.readSaves()).slice(0, 40) : null;
    r.check("a save file was written", !!g.readSaves(), g.dataDir);
    writeFileSync(join(OUT, "texts.json"), JSON.stringify(r.data.texts, null, 1));
    writeFileSync(join(OUT, "main.log"), log);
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
    // full screen toggles (read from the window itself)
    for (const k of ["F11", "alt+ENTER"]) {
      const before = (await g.windowState()).windowState;
      await g.key(k);
      await sleep(1500);
      const during = await g.windowState();
      await g.shot("fullscreen-" + k.replace("+", "-"), { screen: true });
      await g.key(k);
      await sleep(1500);
      const after = (await g.windowState()).windowState;
      r.check(
        `${k} toggles full screen and back`,
        during.windowState === "fullscreen" && after === before && before !== "fullscreen",
        `before ${before} during ${JSON.stringify(during)} after ${after}`,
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
        exited = await g.quit("none", 20000);
      } else if (how === "pause-quit") {
        const ok = await enterShift(g, r);
        r.check("a shift started to quit from", ok);
        await sleep(3000);
        await g.key("ESC");
        await sleep(1200);
        await g.shot("pause");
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
        exited = await g.quit("none", 25000);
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
  const saves = join(data, "saves", "progress.json");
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
  "pool-panic.week.v1": JSON.stringify({ seen: ["club","resort","lagoon","aquatic","disco","kids","senior","river","wave","beach","roof","cruise","onsen","dive","arena"], unlocked: 20, bestWeek: 5, finale: true, stars: 60 }),
};
async function s03(slice, variant) {
  const r = new Report(`03${{ "0_5": "a", "5_10": "b", "10_15": "c" }[slice]}-${variant}`, `Free Play: pools ${slice} in the ${variant === "review" ? "reviewers' variant (DEV menu)" : "release twin (FREE PLAY, a save that opened every pool)"}`);
  const dir = variant === "review" ? REVIEW : TWIN;
  const data = newDataDir("free");
  if (variant !== "review") {
    const { createRequire } = await import("node:module");
    const lib = createRequire(import.meta.url)(resolve(dir, "resources/app/lib.cjs"));
    mkdirSync(join(data, "saves"), { recursive: true });
    writeFileSync(join(data, "saves", "progress.json"), lib.buildSaveFile(ALL_UNLOCKED));
  }
  const g = new Game({ dir, out: OUT, data });
  try {
    await g.start(); await waitMenu(g); await sleep(3000);
    const hasDev = await g.visible("#ts-dev");
    r.check(variant === "review" ? "the reviewers' variant shows the DEV item" : "the release twin shows no DEV item", variant === "review" ? hasDev : !hasDev);
    const ids = ["club","resort","lagoon","aquatic","disco","kids","senior","river","wave","beach","roof","cruise","onsen","dive","arena"];
    const [from, to] = slice.split("_").map(Number);
    for (const id of ids.slice(from, to)) {
      const t0 = now();
      try {
        if (variant === "review") { await g.click("#ts-dev"); await g.waitFor(`#dev-dialog [data-pool="${id}"]`, 20000); await g.click(`#dev-dialog [data-pool="${id}"]`); }
        else {
          await g.click("#wk-free"); await sleep(1200);
          const open = await g.visible(`[data-pool="${id}"]:not([disabled])`);
          r.check(`${id}: open in FREE PLAY`, open);
          if (!open) { await g.shot(`${id}-locked`); await g.key("ESC"); continue; }
          await g.click(`[data-pool="${id}"]:not([disabled])`); await sleep(500);
          const go = (await g.texts()).buttons.find((b) => /^(start|play|go)/i.test(b.label) && b.id !== "wk-go");
          if (go) await g.clickAt(go.x + go.w / 2, go.y + go.h / 2);
        }
        const started = await (async () => { const end = now() + 240000; while (now() < end) { if (!g.alive()) return false; if (await g.visible("#hud-clock")) return true; if (await g.visible("#intro-cine")) await g.key("SPACE"); await sleep(700); } return false; })();
        r.check(`${id}: the shift started`, started, `${Math.round((now() - t0) / 1000)} s`);
        if (!started) { await g.shot(`${id}-notstarted`); break; }
        await sleep(8000); await g.shot(`${id}-a`);
        const keys = ["W", "A", "S", "D"];
        for (let i = 0; i < 12; i++) { await g.key(keys[i % 4], 500); await sleep(1500); }
        await g.shot(`${id}-b`);
        const t = await g.texts(); const clock = await g.eval(`document.getElementById("clock")?.textContent`).catch(() => "");
        if (t.outside.length) r.find("fix", `${id}: a button is outside the window in the shift`, JSON.stringify(t.outside).slice(0, 200));
        // end the shift: wait for the results (up to 4 minutes), then back to the menu
        const end = now() + 270000; let back = false;
        while (now() < end && g.alive()) { if (await g.visible("#back-menu")) { back = true; break; } await sleep(2000); }
        r.check(`${id}: the shift ended with a results card`, back, `clock at 20 s ${clock}`);
        if (back) { await sleep(1500); await g.shot(`${id}-results`); await g.click("#back-menu"); await waitMenu(g, 60000).catch(() => {}); }
        else { await g.shot(`${id}-no-end`); break; }
        r.check(`${id}: back on the menu`, await g.visible(MENU));
      } catch (e) { r.check(`${id} ran`, false, e.message); await g.shot(`${id}-error`).catch(() => {}); if (!g.alive()) break; }
      const bad = g.cdp?.events?.filter((x) => /EXCEPTION|CRASHED|console\.error|log\.error/.test(x)) || [];
      if (bad.length) r.find("fix", `${id}: errors in the page`, bad.slice(-3).join(" | "));
      g.cdp.events.length = 0;
    }
    const bad = badLines(g.readLog());
    r.check("the app's log has no error", bad.length === 0, bad.slice(0, 5).join(" || "));
  } catch (e) { r.check("the scenario ran to its end", false, e.stack || e.message); }
  r.done(g); await g.finish(); return r;
}

const SCENARIOS = { "01": s01, "05": s05, "06": s06 };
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
