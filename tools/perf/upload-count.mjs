// Pictures over 128 px and geometry bytes sent to the card per second of play (24 December 2026): the game's own frame function with a fixed clock,
// the WebGL upload calls counted. `node tools/perf/upload-count.mjs --pool disco [--dist DIR] [--seconds 8] [--at 24]`
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFileSync, existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve, extname, join } from "node:path";
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const A = process.argv.slice(2);
const val = (n, d) => (A.indexOf("--" + n) >= 0 ? A[A.indexOf("--" + n) + 1] : d);
const pool = val("pool", "club"),
  dist = resolve(val("dist", join(ROOT, "dist"))),
  seconds = Number(val("seconds", 8)),
  at = Number(val("at", 24));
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
const port = 9300 + Math.floor(Math.random() * 500);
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
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
try {
  const p = await b.newPage({ viewport: { width: 320, height: 180 } });
  await p.addInitScript(() => {
    const realNow = Date.now.bind(Date);
    window.__fixedNow = null;
    Date.now = () => (window.__fixedNow !== null ? window.__fixedNow : realNow());
    window.__up = { pics: 0, picBytes: 0, geoBytes: 0, geoFrames: 0 };
    const hook = (proto) => {
      const size = (a) => {
        for (const x of a) if (x && x.width && x.height) return [x.width, x.height];
        return null;
      };
      for (const name of ["texImage2D", "texSubImage2D"]) {
        const o = proto[name];
        proto[name] = function (...a) {
          let w = 0,
            h = 0;
          if (name === "texImage2D") {
            if (typeof a[3] === "number") {
              w = a[3];
              h = a[4];
            } else {
              const s = size(a);
              if (s) [w, h] = s;
            }
          } else if (typeof a[4] === "number" && typeof a[5] === "number") {
            w = a[4];
            h = a[5];
          } else {
            const s = size(a);
            if (s) [w, h] = s;
          }
          if (w * h > 128 * 128) {
            window.__up.pics++;
            window.__up.picBytes += w * h * 4;
          }
          return o.apply(this, a);
        };
      }
      for (const name of ["bufferData", "bufferSubData"]) {
        const o = proto[name];
        proto[name] = function (...a) {
          const d = name === "bufferData" ? a[1] : a[2];
          if (d && d.byteLength) window.__up.geoBytes += d.byteLength;
          return o.apply(this, a);
        };
      }
    };
    hook(WebGL2RenderingContext.prototype);
  });
  await p.addInitScript({ path: join(HERE, "probe.js") });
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
    ([pl]) => {
      window.__perf.hold = true;
      window.__fixedNow = 7;
      const r = Math.random;
      Math.random = () => 0;
      try {
        window.__pool.startFree(pl, "expert");
      } finally {
        Math.random = r;
      }
    },
    [pool],
  );
  for (let i = 0; i < 60 && (await p.evaluate(() => window.__pool.mode)) !== "countdown"; i++)
    await p.waitForTimeout(1000);
  await p.waitForTimeout(6000);
  const r = await p.evaluate(
    async ([at, seconds]) => {
      const P = window.__pool,
        X = window.__perf;
      window.__fixedNow = null;
      while (P.sim.time < at) P.step(0.5);
      let clock = 1000;
      for (let i = 0; i < 90; i++) X.step((clock += 1000 / 60)); // (the warm-up and first uses)
      const before = JSON.parse(JSON.stringify(window.__up));
      // geometry per frame: bytes sent in each frame over 64 KB
      let over = 0;
      const n = Math.round(seconds * 60);
      for (let i = 0; i < n; i++) {
        const g0 = window.__up.geoBytes;
        X.step((clock += 1000 / 60));
        if (window.__up.geoBytes - g0 > 65536) over++;
      }
      const u = window.__up;
      return {
        frames: n,
        picsPerSec: +((u.pics - before.pics) / seconds).toFixed(1),
        picKBPerSec: Math.round((u.picBytes - before.picBytes) / 1024 / seconds),
        geoKBPerSec: Math.round((u.geoBytes - before.geoBytes) / 1024 / seconds),
        framesOver64KB: over,
      };
    },
    [at, seconds],
  );
  console.log(pool, JSON.stringify(r));
} finally {
  await b.close().catch(() => {});
  srv.close();
}
