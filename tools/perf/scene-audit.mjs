// What a frame walks (24 December 2026): the scene's objects, which of them ever move in a shift, and what is hidden. Plays a pool for a while
// (the simulation idle, or `--incidents`: every incident of the pool forced one after another), calls the scene's `sync` every frame without
// drawing, and writes for each object whether its position, rotation or scale ever changed, with the path of the first object of each
// moving group. Counts are exact anywhere.
//
//   NODE_PATH=$(npm root -g) node tools/perf/scene-audit.mjs --pool onsen [--frames 600] [--out FILE.json]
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
  frames = Number(val("frames", 600)),
  level = val("level", "expert"),
  port = Number(val("port", 8900 + Math.floor(Math.random() * 90)));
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
  const f = join(ROOT, "dist", u);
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
  ],
});
try {
  const p = await b.newPage({ viewport: { width: 320, height: 180 } });
  p.on("pageerror", (e) => console.error("pageerror", e.message));
  await p.goto(`http://127.0.0.1:${port}/?debug&dev=1&nocine`);
  await p.waitForFunction(() => document.getElementById("loading")?.hidden && window.__pool, null, {
    timeout: 240000,
  });
  await p.waitForFunction(() => !document.getElementById("wk-go")?.classList.contains("loading"), null, {
    timeout: 180000,
    polling: 500,
  });
  await p.waitForTimeout(1500);
  await p.evaluate(([pl, lv]) => window.__pool.startFree(pl, lv), [pool, level]);
  for (let i = 0; i < 60 && (await p.evaluate(() => window.__pool.mode)) !== "countdown"; i++)
    await p.waitForTimeout(1000);
  await p.waitForTimeout(4000);
  const out = await p.evaluate(async (frames) => {
    const P = window.__pool,
      w = P.world,
      sim = P.sim;
    // play 20 s of the shift in the simulation and draw one frame (the warm-up)
    P.step(20);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const all = [];
    w.scene.traverse((o) => all.push(o));
    const prev = new Map();
    const moved = new Map();
    const snap = (o) => [
      o.position.x,
      o.position.y,
      o.position.z,
      o.quaternion.x,
      o.quaternion.y,
      o.quaternion.z,
      o.quaternion.w,
      o.scale.x,
      o.scale.y,
      o.scale.z,
      o.visible ? 1 : 0,
    ];
    let time = P.world.clock || 30;
    const names = (o) => {
      const path = [];
      for (let q = o; q && q !== w.scene; q = q.parent) path.push(q.name || q.type);
      return path.reverse().join("/");
    };
    const track = () => {
      all.length = 0;
      w.scene.traverse((o) => all.push(o));
      for (const o of all) {
        const s = snap(o),
          before = prev.get(o);
        if (before) {
          let d = false;
          for (let i = 0; i < 10; i++) if (Math.abs(s[i] - before[i]) > 1e-9) d = true;
          if (d) moved.set(o, (moved.get(o) || 0) + 1);
        }
        prev.set(o, s);
      }
    };
    track();
    for (let f = 0; f < frames; f++) {
      P.step(1 / 60);
      time += 1 / 60;
      w.sync(sim, time, 1 / 60, 1 / 60);
      if (f % 2 === 0) track();
    }
    const count = (pred) => all.reduce((n, o) => n + (pred(o) ? 1 : 0), 0);
    const movers = [...moved.keys()];
    // a node is "free" when it or an ancestor moved; the rest are frozen candidates
    const isMoving = new Map();
    const free = (o) => {
      if (isMoving.has(o)) return isMoving.get(o);
      const v = moved.has(o) || (o.parent ? free(o.parent) : false);
      isMoving.set(o, v);
      return v;
    };
    // static roots: highest ancestors that have nothing moving beneath (own or descendants)
    const subMoves = new Map();
    const hasMover = (o) => {
      if (subMoves.has(o)) return subMoves.get(o);
      let v = moved.has(o);
      for (const c of o.children) if (hasMover(c)) v = true;
      subMoves.set(o, v);
      return v;
    };
    hasMover(w.scene);
    const staticRoots = [];
    const find = (o) => {
      if (!hasMover(o)) return void staticRoots.push(o);
      for (const c of o.children) find(c);
    };
    find(w.scene);
    const size = (o) => {
      let n = 0;
      o.traverse(() => n++);
      return n;
    };
    const statN = staticRoots.reduce((n, o) => n + size(o), 0);
    // what the matrices of the whole scene cost in a frame, as it is, with the static roots' flags off, and with their walk cut off altogether
    const timeIt = (n) => {
      w.scene.updateMatrixWorld();
      const a = performance.now();
      for (let i = 0; i < n; i++) w.scene.updateMatrixWorld();
      return ((performance.now() - a) / n) * 1000;
    };
    const walkAs = timeIt(200);
    // (only for the ones with a parent chain that stays: a root under a mover is not static for the world)
    const roots = staticRoots.filter((o) => !free(o));
    const rootN = roots.reduce((n, o) => n + size(o), 0);
    for (const r of roots)
      r.traverse((o) => ((o.matrixAutoUpdate = false), (o.matrixWorldAutoUpdate = false)));
    const flagsAs = timeIt(200);
    for (const r of roots) r.updateMatrixWorld = () => {};
    const cutAs = timeIt(200);
    // what is drawn for nothing: visible meshes (all their parents visible too) that show nothing
    const shown = (o) => {
      for (let q = o; q; q = q.parent) if (!q.visible) return false;
      return true;
    };
    const vis = all.filter(
      (o) => (o.isMesh || o.isPoints || o.isLine || o.isSprite) && shown(o) && (o.material?.visible ?? true),
    );
    const mats = (o) => (Array.isArray(o.material) ? o.material : [o.material]);
    const nothing = vis.filter((o) => mats(o).every((m) => m && m.transparent && m.opacity === 0));
    const zeroScale = vis.filter((o) => {
      o.updateWorldMatrix(true, false);
      return Math.abs(o.matrixWorld.determinant()) < 1e-12;
    });
    // (where it is and what holds it, since most are unnamed)
    const describe = (o) => {
      o.updateWorldMatrix(true, false);
      const at = o.matrixWorld.elements,
        chain = [];
      for (let q = o; q && q !== w.scene && chain.length < 6; q = q.parent)
        chain.push(q.name || q.type + (q.userData?.kind ? ":" + q.userData.kind : ""));
      const scales = [];
      for (let q = o, n = 0; q && q !== w.scene && n < 5; q = q.parent, n++)
        scales.push(
          q.scale
            .toArray()
            .map((v) => +v.toPrecision(2))
            .join("/"),
        );
      return `${chain.join("<")} scale ${scales.join(" < ")} @${at[12].toFixed(1)},${at[13].toFixed(1)},${at[14].toFixed(1)} ${o.geometry?.type || ""} ${mats(o)[0]?.name || mats(o)[0]?.type || ""} color ${mats(o)[0]?.color?.getHexString?.() || "-"} order ${o.renderOrder} map ${mats(o)[0]?.map ? mats(o)[0].map.name || mats(o)[0].map.image?.width || "yes" : "no"} fn ${[...Object.keys(o.userData || {})].join(",")}`;
    };
    const wasted = {
      drawn: vis.length,
      transparent: vis.filter((o) => mats(o).some((m) => m && m.transparent)).length,
      castShadow: vis.filter((o) => o.castShadow).length,
      opacityZero: nothing.length,
      opacityZeroNames: nothing.slice(0, 12).map((o) => describe(o)),
      scaleZero: zeroScale.length,
      scaleZeroNames: zeroScale.slice(0, 12).map((o) => describe(o)),
    };
    const rigThin = {};
    for (const [, g] of w.people) {
      const t = g.userData.rig ? g.userData.rig.thin : "none";
      rigThin[t] = (rigThin[t] || 0) + 1;
    }
    const skinned = all.filter((o) => o.isSkinnedMesh);
    const bonesN = skinned.reduce((n, o) => n + (o.skeleton?.bones.length || 0), 0);
    return {
      total: all.length,
      meshes: count((o) => o.isMesh),
      instanced: count((o) => o.isInstancedMesh),
      skinned: skinned.length,
      skinnedVisible: skinned.filter((o) => {
        let v = true;
        for (let q = o; q; q = q.parent) if (!q.visible) v = false;
        return v;
      }).length,
      bones: bonesN,
      invisible: count((o) => {
        for (let q = o; q; q = q.parent) if (!q.visible) return true;
        return false;
      }),
      frustumOff: count((o) => o.isMesh && o.frustumCulled === false),
      lights: count((o) => o.isLight),
      autoOff: count((o) => o.matrixAutoUpdate === false),
      moved: movers.length,
      staticNodes: statN,
      staticRoots: staticRoots.length,
      worldFree: all.filter((o) => free(o)).length,
      movers: movers
        .map((o) => [names(o), moved.get(o), o.type])
        .sort((a, b) => b[1] - a[1])
        .slice(0, 400),
      topStatic: staticRoots
        .map((o) => [names(o), size(o)])
        .sort((a, b) => b[1] - a[1])
        .slice(0, 25),
      wasted,
      rigThin,
      matrixUs: {
        asIs: +walkAs.toFixed(1),
        flagsOff: +flagsAs.toFixed(1),
        walkCut: +cutAs.toFixed(1),
        staticRootNodes: rootN,
        roots: roots.length,
      },
      stage: { ...P.stageMs },
    };
  }, frames);
  const file = val("out", join(HERE, "out", `audit-${pool}.json`));
  writeFileSync(file, JSON.stringify(out, null, 1));
  const { movers, topStatic, ...head } = out;
  console.log(pool, JSON.stringify(head));
  console.log("top static:", JSON.stringify(topStatic.slice(0, 8)));
  console.log("movers (first 25):", JSON.stringify(movers.slice(0, 25)));
} finally {
  await b.close().catch(() => {});
  srv.close();
}
