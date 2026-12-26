// What a frame costs the graphics card, in milliseconds, and which part of the picture costs it (26 December 2026, the art pass: the new look ran at 30
// frames a second on a weak card, and frames a second, which jump from 60 to 30, could not say which part to make cheaper).
//
//   NODE_PATH=$(npm root -g) node tools/perf/gpu-cost.mjs --pool club[,wave] --size 1600x900 --out PREFIX [--real] [--quality standard] [--at 14]
//                                                        [--queries "&noaa|&noglow|&rt=r11"] [--parts]
//
// The game's page is played for `at` seconds, then held still; the same frame is drawn `frames` times (30) and the card is waited for (a pixel read back),
// so a number is the card's own time a frame (or the script's, when that is longer), not the screen's rate. Three rounds, the best kept (a shared
// machine only ever adds time). `--queries`: the page again with each of these added to its address. `--parts`: the first page also without its water,
// without shadows, with everything one flat colour, and with the picture pipeline's parts out one at a time.
// `--menu`: first the main menu with Graphics on Auto, as a new player's computer meets it: what it measured and which level it chose.
// --real as in run.mjs: the machine's own card (void on software drawing). Without it the times are the software drawing's and mean nothing.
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
  QUERIES = ["", ...(val("queries", "") || "").split("|").filter(Boolean)],
  AT = Number(val("at", 14)),
  FRAMES = Number(val("frames", 30)),
  ROUNDS = Number(val("rounds", 3)),
  OUT = resolve(val("out", "gpu-cost")),
  real = flag("real") && !flag("soft");

// In the page: draw the held frame again and again, one way after another.
async function measure({ parts, frames, rounds }) {
  const P = window.__pool,
    w = P.world,
    r = w.renderer,
    gl = r.getContext(),
    px = new Uint8Array(4),
    pic = w.picture;
  const wait = () => {
    r.setRenderTarget(null);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  };
  const time = (n) => {
    const t = performance.now();
    for (let i = 0; i < n; i++) w.render();
    const script = performance.now() - t;
    wait();
    return [(performance.now() - t) / n, script / n];
  };
  const rows = [];
  const plan = pic && pic.post;
  const ways = [["whole", () => () => {}]];
  if (parts) {
    const post = (off) => () => {
      pic.post = () => ({ ...plan(), ...off });
      return () => (pic.post = plan);
    };
    if (pic) {
      ways.push(["no contact shadows", post({ ao: 0 })]);
      ways.push(["no glow", post({ glow: 0 })]);
      ways.push(["no scene copy", post({ copy: false })]);
      ways.push(["2 samples", post({ samples: 2 })]);
      ways.push(["1 sample", post({ samples: 0 })]);
      ways.push(["1 sample, no copy", post({ samples: 0, copy: false })]);
      ways.push([
        "1 sample, no copy, no glow, no contact shadows",
        post({ samples: 0, copy: false, glow: 0, ao: 0 }),
      ]);
    }
    const hide = (test) => () => {
      const gone = [];
      w.scene.traverse((o) => {
        if (o.isMesh && o.visible && test(o)) gone.push(o);
      });
      for (const o of gone) o.visible = false;
      return () => {
        for (const o of gone) o.visible = true;
      };
    };
    const named = (o, re) =>
      re.test(o.name || "") ||
      []
        .concat(o.material)
        .some((m) => re.test(m?.name || "") || (re.source === "water" && m?.uniforms?.uCaustics));
    ways.push(["no water", hide((o) => named(o, /water/i))]);
    ways.push(["nothing see-through", hide((o) => [].concat(o.material).some((m) => m?.transparent))]);
    ways.push([
      "no sun shadows",
      () => {
        const suns = [];
        w.scene.traverse((o) => o.isLight && o.castShadow && suns.push(o));
        for (const s of suns) s.castShadow = false;
        return () => {
          for (const s of suns) s.castShadow = true;
        };
      },
    ]);
    ways.push([
      "every surface one flat colour",
      () => {
        const THREE_ = w.scene.constructor; // (a scene of the game's own three)
        const any = [];
        w.scene.traverse((o) => o.isMesh && o.material?.isMeshBasicMaterial && any.push(o.material));
        const m = any.find((x) => !x.transparent && !x.map) || any[0];
        void THREE_;
        if (!m) return () => {};
        w.scene.overrideMaterial = m;
        return () => (w.scene.overrideMaterial = null);
      },
    ]);
    ways.push([
      "an empty scene (the pipeline alone)",
      () => {
        const kept = w.scene.children.filter((c) => c.visible && !c.isLight);
        for (const c of kept) c.visible = false;
        return () => {
          for (const c of kept) c.visible = true;
        };
      },
    ]);
  }
  const best = new Map();
  for (let k = 0; k < rounds; k++)
    for (const [name, set] of ways) {
      const back = set();
      time(3); // (its own targets and programs made first)
      const [ms, script] = time(frames);
      const b = best.get(name);
      if (!b || ms < b.ms) best.set(name, { ms, script });
      back();
      await new Promise((ok) => setTimeout(ok, 0));
    }
  for (const [name, b] of best) rows.push({ way: name, ms: +b.ms.toFixed(2), script: +b.script.toFixed(2) });
  r.info.autoReset = true;
  return {
    rows,
    size: [r.domElement.width, r.domElement.height],
    calls: r.info.render.calls,
    level: window.__poolGfx?.plan?.level,
    people: P.sim?.patrons?.length,
  };
}

const port = 8200 + Math.floor(Math.random() * 700),
  server = await serve(join(ROOT, "dist"), port),
  browser = await chromium.launch({
    headless: !real,
    args: real
      ? [
          "--use-angle=metal",
          "--enable-gpu",
          "--ignore-gpu-blocklist",
          "--mute-audio",
          "--disable-renderer-backgrounding",
          "--disable-background-timer-throttling",
        ]
      : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
const result = {
  kind: "gpu",
  meta: { size: [W, H], at: AT, frames: FRAMES, quality: val("quality", "auto") },
  runs: [],
};
try {
  if (flag("menu")) {
    const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    await p.goto(`http://127.0.0.1:${port}/?debug&dev=1&nosound`);
    const auto = await p
      .waitForFunction(() => JSON.parse(localStorage.getItem("pool-panic.gfxauto.v1") || "null"), null, {
        timeout: 240000,
        polling: 500,
      })
      .then((h) => h.jsonValue())
      .catch((e) => ({ error: String(e.message).slice(0, 200) }));
    result.auto = auto;
    console.error("the menu, Graphics on Auto:", JSON.stringify(auto));
    await p.close();
  }
  for (const pool of POOLS)
    for (const [k, query] of QUERIES.entries()) {
      const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on(
        "console",
        (m) => m.type() === "error" && errors.length < 6 && errors.push(m.text().slice(0, 300)),
      );
      await p.addInitScript(
        (q) => {
          const raf = window.requestAnimationFrame.bind(window);
          window.requestAnimationFrame = (f) => (window.__hold ? ((window.__held = f), 0) : raf(f));
          try {
            if (q) localStorage.setItem("pool-panic.settings.v1", JSON.stringify({ quality: q }));
          } catch {}
        },
        val("quality", ""),
      );
      await p.goto(`http://127.0.0.1:${port}/?debug&dev=1&nocine&nosound${query}`);
      const gpu = await p.evaluate(() => {
        const g = document.createElement("canvas").getContext("webgl2"),
          e = g?.getExtension("WEBGL_debug_renderer_info");
        return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "none";
      });
      result.gpu = gpu;
      if (real && /swiftshader|software|llvmpipe|none/i.test(gpu)) throw new Error("VOID: " + gpu);
      await p.waitForFunction(() => document.getElementById("loading")?.hidden && window.__pool, null, {
        timeout: 240000,
      });
      await p.waitForFunction(() => !document.getElementById("wk-go")?.classList.contains("loading"), null, {
        timeout: 180000,
        polling: 500,
      });
      await p.evaluate((id) => window.__pool.startFree(id, "hard"), pool);
      await p.waitForFunction((s) => window.__pool.mode === "playing" && window.__pool.sim.time >= s, AT, {
        timeout: 400000,
        polling: 250,
      });
      await p.evaluate(() => (window.__hold = true));
      await p.waitForTimeout(400);
      const m = await p.evaluate(
        `(${measure})(${JSON.stringify({ parts: flag("parts") && k === 0, frames: FRAMES, rounds: ROUNDS })})`,
      );
      // "script" above is the clock around the draws, which a busy card holds up too: `cpu` is the main thread's own time for them.
      const cdp = await p.context().newCDPSession(p);
      await cdp.send("Performance.enable");
      const threadTime = async () =>
        (await cdp.send("Performance.getMetrics")).metrics.find((x) => x.name === "ThreadTime").value * 1000;
      let cpu = Infinity;
      for (let k = 0; k < ROUNDS; k++) {
        const from = await threadTime();
        await p.evaluate((n) => {
          const w = window.__pool.world;
          for (let i = 0; i < n; i++) w.render();
          w.renderer.getContext().finish();
        }, FRAMES);
        cpu = Math.min(cpu, ((await threadTime()) - from) / FRAMES);
      }
      m.rows[0].cpu = +cpu.toFixed(2);
      result.runs.push({ pool, query, ...m, errors });
      for (const row of m.rows)
        console.error(
          `${pool.padEnd(8)} ${(query || "as it is").padEnd(18)} ${row.way.padEnd(48)} ${row.ms.toFixed(2).padStart(7)} ms  (script ${row.script.toFixed(2)}${row.cpu ? ", cpu " + row.cpu.toFixed(2) : ""})`,
        );
      if (errors.length) console.error("  errors:", errors.slice(0, 3).join(" | "));
      await p.close();
    }
} finally {
  await browser.close();
  server.close();
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT + ".summary.json", JSON.stringify(result, null, 1));
}
