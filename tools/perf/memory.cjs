// What a shift leaves behind, counted in a real browser: pool after pool in one page, as an evening's play does.
//
//   NODE_PATH=$(npm root -g) node tools/perf/memory.cjs [--dist dist] [--pools club,onsen,roof] [--rounds 3] [--quality ultra] [--snapshot FILE.heapsnapshot]
//
// After each shift (started from FREE PLAY, 25 s of it played at once, everything that can be collected collected) one line: the game's objects
// alive (scenes, characters, shapes, pictures), what three.js has on the graphics card (`shapes`, `pictures`, `shaders`), what the page has asked the card
// to hold in all (`cardMB`, counted at the WebGL calls: glbytes.js), the page's memory in MB, its elements and its listeners. The quality is the
// player's (Standard): Low has no shadows, and its numbers had hidden that every pool left a shadow map of 32 MB on the card. After the first round nothing should grow: a pool that comes back finds the numbers it left. `--snapshot` writes the
// memory at the end for `retain.mjs`, which says who keeps something. The drawing itself is left out (no graphics card here), so a shift takes seconds.
// `memory-check.mjs` guards the same without a browser on every test run; this one sees the dressed venues, the models and the page too.
const { chromium } = require("playwright"),
  http = require("http"),
  fs = require("fs"),
  path = require("path");

const arg = (name, otherwise) => {
  const i = process.argv.indexOf("--" + name);
  return i < 0 ? otherwise : process.argv[i + 1];
};
const root = path.resolve(arg("dist", path.join(__dirname, "../../dist"))),
  rounds = +arg("rounds", 2),
  pools = arg(
    "pools",
    "club,resort,kids,lagoon,disco,aquatic,onsen,wave,senior,river,cruise,roof,dive,beach,arena",
  ).split(","),
  quality = arg("quality", "auto"),
  snapshot = arg("snapshot");
const TYPES = {
  ".html": "text/html",
  ".mjs": "text/javascript",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
};
const server = http.createServer((ask, answer) => {
  const file = path.join(root, decodeURIComponent(ask.url.split("?")[0]).replace(/\/$/, "/index.html"));
  if (!file.startsWith(root) || !fs.existsSync(file)) return answer.writeHead(404).end();
  answer.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(answer);
});

(async () => {
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--js-flags=--expose-gc",
      "--enable-precise-memory-info",
    ],
  });
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
  await page.addInitScript({ path: path.join(__dirname, "glbytes.js") });
  await page.addInitScript(
    (quality) => localStorage.setItem("pool-panic.settings.v1", JSON.stringify({ intros: false, quality })),
    quality,
  );
  await page.goto(`http://localhost:${server.address().port}/?debug`);
  await page.waitForFunction(() => window.__pool && document.getElementById("loading").hidden, null, {
    timeout: 240000,
  });
  await page.evaluate(async () => (window.__three = await import("./assets/three.module.js")));
  const prototypes = {};
  for (const kind of [
    "Scene",
    "Object3D",
    "SkinnedMesh",
    "Skeleton",
    "AnimationAction",
    "BufferGeometry",
    "Material",
    "Texture",
  ])
    prototypes[kind] = (
      await cdp.send("Runtime.evaluate", { expression: `__three.${kind}.prototype` })
    ).result.objectId;

  const count = async () => {
    const row = {};
    await page.evaluate(() => (gc(), gc(), gc()));
    for (const [kind, prototypeObjectId] of Object.entries(prototypes)) {
      const { objects } = await cdp.send("Runtime.queryObjects", { prototypeObjectId, objectGroup: "count" });
      row[kind] = (
        await cdp.send("Runtime.callFunctionOn", {
          objectId: objects.objectId,
          functionDeclaration: "function () { return this.length }",
          returnByValue: true,
        })
      ).result.value;
    }
    await cdp.send("Runtime.releaseObjectGroup", { objectGroup: "count" });
    Object.assign(
      row,
      await page.evaluate(() => {
        const { memory, programs } = __pool.world.renderer.info;
        return {
          shapes: memory.geometries,
          pictures: memory.textures,
          shaders: programs.length,
          cardMB: __card.megabytes(),
        };
      }),
    );
    const { metrics } = await cdp.send("Performance.getMetrics");
    const metric = (name) => metrics.find((m) => m.name === name)?.value;
    return Object.assign(row, {
      MB: Math.round(metric("JSHeapUsedSize") / 1048576),
      elements: metric("Nodes"),
      listeners: metric("JSEventListeners"),
    });
  };
  let columns = null;
  for (let round = 1; round <= rounds; round++)
    for (const pool of pools) {
      await page.evaluate(
        ([pool, tag]) => ((__card.tag = tag), __pool.startFree(pool, "hard")),
        [pool, round + ":" + pool],
      );
      await page.waitForFunction(
        (pool) =>
          ["playing", "countdown"].includes(__pool.mode) && (__pool.sim.config.venue || "club") === pool,
        pool,
        { timeout: 240000 },
      );
      await page.waitForTimeout(4500); // (the countdown, and what is made ahead a frame at a time)
      await page.evaluate(() => {
        const sim = __pool.sim;
        for (let i = 0; i < 60 * 25 && sim.status === "playing"; i++) sim.tick(1 / 60);
        sim.events.length = 0;
      });
      await page.waitForTimeout(1500);
      const row = await count();
      if (!columns)
        console.log(
          "round pool    " + (columns = Object.keys(row)).map((k) => k.padStart(k.length + 2)).join(""),
        );
      console.log(
        String(round).padEnd(6) +
          pool.padEnd(8) +
          columns.map((k) => String(row[k]).padStart(k.length + 2)).join(""),
      );
    }
  console.log("\nStill on the card from the pools before (shared models and pictures are meant to be):");
  console.log((await page.evaluate(() => __card.old())).join("\n"));
  if (snapshot) {
    const out = fs.createWriteStream(snapshot);
    cdp.on("HeapProfiler.addHeapSnapshotChunk", ({ chunk }) => out.write(chunk));
    await cdp.send("HeapProfiler.takeHeapSnapshot", { reportProgress: false });
    await new Promise((r) => out.end(r));
  }
  await browser.close();
  server.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
