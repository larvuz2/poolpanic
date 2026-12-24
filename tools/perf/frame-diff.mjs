// The same frozen frame from two trees (24 December 2026): plays the shift's first seconds with a fixed clock and a fixed Math.random, in the page's own frame
// function, and saves the picture. Run it on each tree and compare the two files (tools/perf/png-diff.py).
//
//   NODE_PATH=$(npm root -g) node tools/perf/frame-diff.mjs --pool onsen --dist /path/to/dist --at 24 --out a.png [--query "&nothin"]
//
// `--at` is seconds of play drawn frame by frame (the shift's clock, countdown included); `--ff` seconds before it are only simulated.
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve, extname, join } from "node:path";
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const require = createRequire(import.meta.url);
const { chromium } = (() => {
  for (const p of ["playwright", "/opt/node22/lib/node_modules/playwright", "playwright-core"]) {
    try {
      return require(p);
    } catch {}
  }
  throw new Error("no playwright");
})();
const A = process.argv.slice(2);
const val = (n, d) => (A.indexOf("--" + n) >= 0 ? A[A.indexOf("--" + n) + 1] : d);
const pool = val("pool", "club"),
  dist = resolve(val("dist", join(ROOT, "dist"))),
  at = Number(val("at", 24)),
  frames = Number(val("frames", 40)),
  out = val("out", "frame.png"),
  query = val("query", ""),
  level = val("level", "expert"),
  port = Number(val("port", 9100 + Math.floor(Math.random() * 400)));
const MIME = {
  ".html": "text/html",
  ".mjs": "text/javascript",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".ktx2": "image/ktx2",
  ".bin": "application/octet-stream",
};
const srv = createServer((req, res) => {
  let u = decodeURIComponent(req.url.split("?")[0]);
  if (u.endsWith("/")) u += "index.html";
  const f = join(dist, u);
  if (!existsSync(f) || statSync(f).isDirectory()) {
    res.writeHead(404);
    return res.end("nf");
  }
  res.writeHead(200, {
    "content-type": MIME[extname(f)] || "application/octet-stream",
    "cache-control": "no-store",
  });
  res.end(readFileSync(f));
});
await new Promise((ok) => srv.listen(port, "127.0.0.1", ok));
const b = await chromium.launch({
  headless: true,
  args: [
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
    "--autoplay-policy=no-user-gesture-required",
    "--hide-scrollbars",
  ],
});
try {
  const p = await b.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 });
  p.on("pageerror", (e) => console.error("pageerror", e.message));
  await p.addInitScript(() => {
    const realNow = Date.now.bind(Date);
    window.__fixedNow = null;
    Date.now = () => (window.__fixedNow !== null ? window.__fixedNow : realNow());
  });
  await p.addInitScript({ path: join(HERE, "probe.js") });
  await p.addInitScript(() => (window.__perf.hold = true));
  await p.goto(`http://127.0.0.1:${port}/?debug&dev=1&nocine&nosound${query}`);
  await p.evaluate(() => (window.__perf.hold = false));
  await p.waitForFunction(() => document.getElementById("loading")?.hidden && window.__pool, null, {
    timeout: 240000,
  });
  await p.waitForFunction(() => !document.getElementById("wk-go")?.classList.contains("loading"), null, {
    timeout: 180000,
    polling: 500,
  });
  await p.waitForTimeout(1500);
  await p.evaluate(
    ([pl, lv]) => {
      window.__perf.hold = true;
      window.__fixedNow = 7;
      const rnd = Math.random;
      Math.random = () => 0;
      try {
        window.__pool.startFree(pl, lv);
      } finally {
        Math.random = rnd;
      }
    },
    [pool, level],
  );
  for (let i = 0; i < 60 && (await p.evaluate(() => window.__pool.mode)) !== "countdown"; i++)
    await p.waitForTimeout(1000);
  await p.waitForTimeout(6000); // (the models and the venue arriving)
  const info = await p.evaluate(
    async ([at, frames]) => {
      const P = window.__pool,
        X = window.__perf;
      window.__fixedNow = null;
      // (the game's own clock has run since the page loaded, as many frames as the loading took: the scene is shown a clock of ours, the same in every run;
      // nothing of the page moves on its own either: the film grain and the HUD's pulses are CSS animations)
      const style = document.createElement("style");
      style.textContent = "*{animation:none!important;transition:none!important}";
      document.head.appendChild(style);
      let k = 0;
      const sync = P.world.sync.bind(P.world);
      // (the camera's look at a new incident, `moment`, is set from the game's real clock and the loading's timing: left out, so the camera is the coach's alone)
      P.world.sync = (sim, t, dt, real) => {
        P.world.moment = null;
        return sync(sim, 500 + k++ / 60, dt, real);
      };
      let seed = 12345;
      Math.random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
      // the simulation alone up to `at` minus the drawn frames, then the frame function with a clock of its own
      const draw = frames / 60;
      while (P.sim.time < at - draw) P.step(0.5);
      let clock = 1000;
      let guests = 0;
      for (let i = 0; i < frames; i++) {
        clock += 1000 / 60;
        X.step(clock);
      }
      for (const p of P.sim.people) if (p.status !== "gone") guests++;
      const w = P.world;
      // (the 3D picture alone, taken in the same task as it is drawn: the page's own screenshot waits for the compositor, which software drawing
      // does not give in a heavy venue, and would put the HUD's real-time animations in the picture)
      P.world.render();
      const shot = w.renderer.domElement.toDataURL("image/png");
      return {
        shot,
        simTime: P.sim.time,
        clock: +w.clock.toFixed(4),
        guests,
        camera: w.camera.position.toArray().map((x) => +x.toFixed(4)),
        calls: w.renderer.info.render.calls,
        tris: w.renderer.info.render.triangles,
      };
    },
    [at, frames],
  );
  const { shot, ...rest } = info;
  console.error(JSON.stringify(rest));
  writeFileSync(out, Buffer.from(shot.split(",")[1], "base64"));
} finally {
  await b.close().catch(() => {});
  srv.close();
}
