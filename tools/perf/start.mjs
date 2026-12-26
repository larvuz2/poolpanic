// How long the way into the game takes on a computer that has never run it (26 December 2026): from opening the page to the main menu standing, and from
// START to each pool's countdown. Every round is a new browser with nothing kept, so every shader is compiled and every picture sent again.
//
//   NODE_PATH=$(npm root -g) node tools/perf/start.mjs --pool club[,cruise] --out PREFIX [--real] [--size 1600x900] [--quality standard] [--rounds 2]
//
// Writes PREFIX.summary.json: for each round the seconds, the longest the page stood still, and the launch's own lines from the player's log.
// --real as in run.mjs: the machine's own card. Without it the times are the software drawing's: only good to compare two builds side by side.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "./run.mjs";
const HERE = dirname(fileURLToPath(import.meta.url)),
  ROOT = resolve(HERE, "../..");
const A = process.argv.slice(2),
  flag = (n) => A.includes("--" + n),
  val = (n, d) => (A.indexOf("--" + n) >= 0 ? A[A.indexOf("--" + n) + 1] : d);
const require = createRequire(import.meta.url);
const { chromium } = (() => {
  for (const p of ["playwright", join(process.env.NODE_PATH || "", "playwright")])
    try {
      return require(p);
    } catch {}
  return require(join(execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim(), "playwright"));
})();
const [W, H] = val("size", "1600x900").split("x").map(Number),
  POOLS = val("pool", "club").split(","),
  ROUNDS = Number(val("rounds", 1)),
  OUT = resolve(val("out", "start")),
  real = flag("real") && !flag("soft");
const port = 8200 + Math.floor(Math.random() * 700),
  server = await serve(resolve(val("dist", join(ROOT, "dist"))), port);
const result = {
  kind: "start",
  meta: { size: [W, H], quality: val("quality", "auto"), pools: POOLS },
  rounds: [],
};
try {
  for (let k = 0; k < ROUNDS; k++) {
    const browser = await chromium.launch({
      headless: !real,
      args: real
        ? [
            "--use-angle=metal",
            "--enable-gpu",
            "--ignore-gpu-blocklist",
            "--mute-audio",
            "--disable-gpu-shader-disk-cache",
            "--disable-renderer-backgrounding",
            "--disable-background-timer-throttling",
          ]
        : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
    });
    try {
      const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.addInitScript(
        (q) => {
          window.__long = [];
          try {
            new PerformanceObserver((l) => {
              for (const e of l.getEntries()) window.__long.push([e.startTime, e.duration]);
            }).observe({ type: "longtask", buffered: true });
            if (q) localStorage.setItem("pool-panic.settings.v1", JSON.stringify({ quality: q }));
          } catch {}
        },
        val("quality", ""),
      );
      await p.goto(`http://127.0.0.1:${port}/?debug&dev=1&nocine&nosound`, { waitUntil: "commit" });
      const until = (test) => p.waitForFunction(test, null, { timeout: 400000, polling: 50 });
      await until(() => document.getElementById("loading")?.hidden && window.__pool);
      const seen = () =>
        p.evaluate(() => {
          const r = window.__pool.world.renderer,
            at = performance.now();
          return {
            at,
            programs: r.info.programs?.length,
            pictures: r.info.memory.textures,
            hold: Math.round(Math.max(0, ...window.__long.splice(0).map((x) => x[1]))),
          };
        });
      const menu = await seen();
      const round = {
        menu: +(menu.at / 1000).toFixed(2),
        hold: menu.hold,
        programs: menu.programs,
        pictures: menu.pictures,
        pools: [],
        errors,
      };
      round.log = await p.evaluate(() =>
        (window.__pool.crashlog?.session?.crumbs || [])
          .map((c) => [c.k || c.kind || c[1] || "", c.m || c.msg || c.text || c[2] || ""].join(" "))
          .filter((l) => /launch|gfx|boot/.test(l))
          .slice(0, 24)
          .map((l) => l.slice(0, 200)),
      );
      await until(() => !document.getElementById("wk-go")?.classList.contains("loading"));
      for (const pool of POOLS) {
        await p.waitForTimeout(1500);
        const from = await p.evaluate((id) => {
          window.__long.length = 0;
          const t = performance.now();
          window.__pool.startFree(id, "hard");
          return t;
        }, pool);
        await until(() => ["countdown", "playing"].includes(window.__pool.mode));
        const s = await seen();
        round.pools.push({
          pool,
          seconds: +((s.at - from) / 1000).toFixed(2),
          hold: s.hold,
          programs: s.programs,
        });
      }
      result.rounds.push(round);
      console.error(
        `round ${k + 1}: the menu in ${round.menu} s (stood still ${round.hold} ms, ${round.programs} programs)` +
          round.pools
            .map((x) => ` · ${x.pool} in ${x.seconds} s (${x.hold} ms, ${x.programs} programs)`)
            .join(""),
      );
    } finally {
      await browser.close();
    }
  }
} finally {
  server.close();
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT + ".summary.json", JSON.stringify(result, null, 1));
}
