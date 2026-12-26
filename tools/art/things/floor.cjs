// Where the shared things stand in every dressed pool, and which places of its model were cleared for them, asked of the game itself:
// what floor_shade.py needs to take the old furniture's baked shade off the floors and lay the new things' down.
//
//   NODE_PATH=$(npm root -g) node tools/art/things/floor.cjs OUT.json [club,resort,…]
const http = require("http"),
  fs = require("fs"),
  path = require("path");
const { chromium } = require("playwright");
const [out, only] = process.argv.slice(2),
  DIST = path.resolve(__dirname, "../../../dist"),
  POOLS = (
    only || "club,resort,lagoon,aquatic,disco,kids,senior,river,wave,roof,cruise,onsen,dive,arena"
  ).split(","),
  TYPES = {
    ".html": "text/html",
    ".mjs": "text/javascript",
    ".js": "text/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".glb": "model/gltf-binary",
    ".wasm": "application/wasm",
  };
const server = http.createServer((q, r) => {
  const f = path.join(DIST, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end();
  r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
});
(async () => {
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const browser = await chromium.launch({
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
  await page.addInitScript(() => {
    // (nothing is drawn: only the places are wanted)
    const G = WebGL2RenderingContext.prototype;
    for (const n of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"])
      G[n] = () => {};
    localStorage.setItem("pool-panic.settings.v1", JSON.stringify({ intros: false, quality: "low" }));
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/?debug&dev=1&nocine`);
  await page.waitForFunction(() => window.__pool && document.getElementById("loading").hidden, null, {
    timeout: 4e5,
  });
  const all = {};
  for (const pool of POOLS) {
    await page.evaluate((p) => window.__pool.startFree(p, "expert"), pool);
    await page.waitForFunction(() => ["countdown", "playing"].includes(window.__pool.mode), null, {
      timeout: 4e5,
    });
    await page.waitForTimeout(1500);
    all[pool] = await page.evaluate(async () => {
      const w = window.__pool.world,
        { shapeOf } = await import("/scene/things.mjs"),
        cleared = new Map();
      w.scene.traverse((o) => {
        for (const [key, n] of o.geometry?.userData?.cutBaked || []) {
          const [x, z, hx, hz, r, minY, , classes, , probe] = JSON.parse(key);
          if (n && !probe && !classes && minY <= 0.8)
            cleared.set(key, { x, z, hx: hx ?? r, hz: hz ?? r, n: n + (cleared.get(key)?.n || 0) });
        }
      });
      const things = [];
      if (w.things) {
        const m = w.camera.matrixWorld.clone(),
          v = w.camera.position.clone(),
          names = new Map([...w.things.userData.ids].map(([name, id]) => [id, name]));
        w.things._instanceInfo.forEach((info, i) => {
          if (!info.active) return;
          const name = names.get(info.geometryIndex),
            g = shapeOf(name),
            p = g.attributes.position,
            at = [];
          w.things.getMatrixAt(i, m);
          for (let k = 0; k < p.count; k++) {
            v.fromBufferAttribute(p, k).applyMatrix4(m);
            at.push([v.x, v.y, v.z]);
          }
          const low = [];
          for (let t = 0; t < g.index.count; t += 3) {
            const c = [0, 1, 2].map((k) => at[g.index.getX(t + k)]);
            if (Math.min(...c.map((q) => q[1])) < 0.6)
              low.push(c.flatMap((q) => q.map((e) => +e.toFixed(3))));
          }
          things.push({ name, low });
        });
      }
      return { cleared: [...cleared.values()], things };
    });
    console.log(pool, all[pool].cleared.length, "cleared,", all[pool].things.length, "things");
    await page.evaluate(() => window.__pool.returnMenu());
    await page.waitForTimeout(300);
  }
  fs.writeFileSync(out, JSON.stringify(all));
  await browser.close();
  server.close();
})();
