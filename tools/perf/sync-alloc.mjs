// What the scene's sync makes in a frame (24 December 2026): plays a pool, then calls the scene's `sync` for N frames with the heap's sampling
// profiler at 512 bytes, and says how many bytes a frame made and who made them (the nearest game function; three's own are named too).
// The simulation steps beside it (its own bytes show under its names). No drawing: this is the game's script alone.
//
//   NODE_PATH=$(npm root -g) node tools/perf/sync-alloc.mjs --pool club [--dist DIR] [--frames 900] [--warm 1500] [--out FILE.json]
// (`--warm` frames of the same go first, so the functions the engine makes faster after a few thousand calls have been: a frame's own garbage in a long shift)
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
  frames = Number(val("frames", 900)),
  level = val("level", "expert"),
  port = Number(val("port", 9600 + Math.floor(Math.random() * 300)));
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
    "--js-flags=--expose-gc",
  ],
});
try {
  const p = await b.newPage({ viewport: { width: 320, height: 180 } });
  p.on("pageerror", (e) => console.error("pageerror", e.message));
  const cdp = await p.context().newCDPSession(p);
  await p.addInitScript({ path: join(HERE, "probe.js") });
  await p.addInitScript(() => {
    const realNow = Date.now.bind(Date);
    window.__fixedNow = null;
    Date.now = () => (window.__fixedNow !== null ? window.__fixedNow : realNow());
  });
  await p.addInitScript(() => (window.__perf.hold = true));
  await p.goto(`http://127.0.0.1:${port}/?debug&dev=1&nocine&nosound`);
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
  await p.waitForTimeout(6000);
  // the shift, 25 seconds in: the guests have come
  await p.evaluate(
    (warm) => {
      window.__fixedNow = null;
      const P = window.__pool;
      while (P.sim.time < 25) P.step(0.5);
      // (a few frames' worth of sync so every path has run once)
      let t = 500;
      for (let i = 0; i < warm; i++) {
        P.step(1 / 60);
        P.world.sync(P.sim, (t += 1 / 60), 1 / 60, 1 / 60);
      }
    },
    Number(val("warm", 1500)),
  );
  const run = async (what, body) => {
    await cdp.send("HeapProfiler.enable");
    await p.evaluate(() => gc());
    await cdp.send("HeapProfiler.startSampling", {
      samplingInterval: 512,
      includeObjectsCollectedByMajorGC: true,
      includeObjectsCollectedByMinorGC: true,
    });
    const ms = await p.evaluate(body, frames);
    const hp = (await cdp.send("HeapProfiler.stopSampling")).profile;
    const owners = new Map();
    let total = 0;
    const walk = (n, game, lib) => {
      const cf = n.callFrame,
        url = cf.url || "";
      const isG =
        /^https?:\/\/127\.0\.0\.1/.test(url) &&
        !/\/assets\/(three|GLTF|Skeleton|BufferGeo|Rounded)|probe\.js/.test(url);
      const isLib = /\/assets\/(three|SkeletonUtils)/.test(url);
      const g = isG ? `${cf.functionName || "(anonymous)"} ${url.replace(/^https?:\/\/[^/]+\//, "")}` : game;
      const l = isLib ? cf.functionName || "(anonymous)" : isG ? null : lib;
      total += n.selfSize;
      if (n.selfSize) {
        const k = (g || "(browser)") + (l ? "  [three " + l + "]" : "");
        owners.set(k, (owners.get(k) || 0) + n.selfSize);
      }
      for (const c of n.children) walk(c, g, l);
    };
    walk(hp.head, null, null);
    return {
      what,
      bytesPerFrame: Math.round(total / frames),
      msPerFrame: +(ms / frames).toFixed(3),
      top: [...owners.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 22)
        .map(([k, v]) => [k, Math.round(v / frames)]),
    };
  };
  const both = await run("sim + sync", (n) => {
    const P = window.__pool;
    let t = 700;
    const a = performance.now();
    for (let i = 0; i < n; i++) {
      P.step(1 / 60);
      P.world.sync(P.sim, (t += 1 / 60), 1 / 60, 1 / 60);
    }
    return performance.now() - a;
  });
  const simOnly = await run("sim alone", (n) => {
    const P = window.__pool;
    const a = performance.now();
    for (let i = 0; i < n; i++) P.step(1 / 60);
    return performance.now() - a;
  });
  const info = await p.evaluate(() => ({
    guests: window.__pool.sim.people.filter((q) => q.status !== "gone").length,
    nodes: (() => {
      let n = 0;
      window.__pool.world.scene.traverse(() => n++);
      return n;
    })(),
  }));
  const out = {
    pool,
    frames,
    ...info,
    both,
    simOnly,
    syncBytesPerFrame: both.bytesPerFrame - simOnly.bytesPerFrame,
    syncMsPerFrame: +(both.msPerFrame - simOnly.msPerFrame).toFixed(3),
  };
  if (val("out")) writeFileSync(val("out"), JSON.stringify(out, null, 1));
  console.log(
    `${pool}: ${info.guests} guests, ${info.nodes} nodes; sim+sync ${both.bytesPerFrame} B and ${both.msPerFrame} ms a frame; sim alone ${simOnly.bytesPerFrame} B and ${simOnly.msPerFrame} ms; sync's own ${out.syncBytesPerFrame} B, ${out.syncMsPerFrame} ms`,
  );
  for (const [k, v] of both.top.slice(0, 14)) console.log(String(v).padStart(7), "B/frame", k.slice(0, 120));
} finally {
  await b.close().catch(() => {});
  srv.close();
}
