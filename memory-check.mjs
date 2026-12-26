// Nothing of a pool stays when the next one is built (24 December 2026). README "Performance", "What a pool leaves behind".
//
// An hour of play on Windows, shift after shift in one pool after another, grew by about 31 MB a shift: the page's own memory from 116 to
// 365 MB, the shapes on the graphics card from 331 to 1,811. Nothing was late yet, and nothing would have been until the computer ran out.
// Four things kept old pools: a list of the things waiting for a model that had not come (and, through `parent`, their whole scene), the
// handlers of a picture made inside a builder (they keep everything that builder's function can see), shapes shared out by the kit or made for
// the warm-up's cast that were not in the scene when it was taken down, and the last rope of the last pool that had ropes. And a fifth, found by the
// next hour: the page was flat then, and the graphics process still grew by 22 MB a shift: every pool's sun left its shadow map on the card.
//
// One headless world goes through every pool the way an evening's play does: built, warmed up, a few seconds of a busy shift with its
// incidents, then the next. When a pool is gone, its scene can be collected (a weak reference to it is empty after a collection), and every
// shape, picture and shadow map that was drawn in it has been let go of. The pictures are "in" as they are in a browser, and kept by this check as the
// caches of the game keep them; no model comes at all (each stays on its waiting list), the worst case.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import v8 from "node:v8";
import vm from "node:vm";
import * as THREE from "./dist/assets/three.module.js";

v8.setFlagsFromString("--expose-gc");
const collect = vm.runInNewContext("gc");
// (a weak reference holds what it was asked for until the task that asked is over)
const settle = async () => {
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => setTimeout(r, 0));
    collect();
  }
};

// (a load still on its way holds who asked until it is over: on a slow machine it is given a few seconds)
const isGone = async (ref) => {
  for (let i = 0; i < 60; i++) {
    await settle();
    if (!ref.deref()) return true;
    await new Promise((r) => setTimeout(r, 50));
  }
  return false;
};

const runtime = process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const { createCanvas } = runtime
  ? await import(pathToFileURL(runtime + "/@napi-rs/canvas/index.js"))
  : await import("@napi-rs/canvas");
globalThis.document = { createElement: () => createCanvas(64, 32) };
globalThis.window = { matchMedia: () => ({ matches: false }) };
const pictures = []; // every picture asked for, kept
globalThis.Image = class {
  constructor() {
    pictures.push(this);
    this.width = this.height = 4;
    setTimeout(() => this.onload?.(), 0);
  }
};
const quiet = console.warn;
console.warn = () => {};

const { PoolWorld } = await import("./dist/scene.mjs");
const { Waiting } = await import("./dist/scene/waiting.mjs");
const { fetchPicture } = await import("./dist/scene/kit.mjs");
const { VENUES } = await import("./dist/spatial.mjs");
const { POOL_IDS, freePlayShift } = await import("./dist/week.mjs");
const { forceStep, forceBlocker } = await import("./dist/dev-menu.mjs");
const { CoachBot } = await import("./check-bot.mjs");

// ---- what waits for a model is remembered, not kept -------------------------------------------------------------------------
{
  const waiting = new Waiting();
  const here = { name: "still on the scene" };
  waiting.add(here);
  (() => {
    for (let i = 0; i < 40; i++) waiting.add({ old: new Array(1000).fill(i) });
  })();
  await settle();
  assert.equal(waiting.size, 41, "all of them asked for the model");
  const there = waiting.take();
  assert.equal(there.length, 1, "only what is still there is dressed when the model comes");
  assert.equal(there[0], here);
  assert.equal(waiting.size, 0, "and once");
  for (let round = 0; round < 6; round++) {
    (() => {
      for (let i = 0; i < 40; i++) waiting.add({ round, i });
    })();
    await settle();
  }
  assert.ok(waiting.size <= 88, "a model that never comes: the list forgets the ones gone, " + waiting.size);
}

// ---- a picture that is in holds nothing of who asked for it -------------------------------------------------------------------
{
  let ref;
  await (async () => {
    const pool = { scene: new Array(1000).fill(1) };
    ref = new WeakRef(pool);
    await fetchPicture("a.webp").then(() => pool.scene.length);
  })();
  assert.ok(await isGone(ref), "whoever asked is let go of when the picture is in");
  const image = pictures.at(-1);
  assert.ok(image.onload === null && image.onerror === null, "and so are its handlers");
}
// (and no builder makes its own: a handler written inside one keeps the pool)
for (const dir of ["dist", "dist/scene", "dist/incidents"])
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".mjs"))) {
    if (dir === "dist") continue; // (the page's own pictures: no pool is in sight there)
    const code = readFileSync(dir + "/" + file, "utf8").replace(/\/\/.*$/gm, "");
    if (file === "kit.mjs") continue;
    assert.ok(
      !/new Image\(/.test(code),
      dir + "/" + file + " fetches a picture with fetchPicture (scene/kit.mjs)",
    );
  }

// ---- pool after pool ----------------------------------------------------------------------------------------------------------
// What was drawn and has not been let go of yet: shapes and pictures, each with where it was seen.
const held = new Map();
for (const kind of [THREE.BufferGeometry, THREE.Texture]) {
  const dispose = kind.prototype.dispose;
  kind.prototype.dispose = function () {
    held.delete(this);
    return dispose.call(this);
  };
}
const nameOf = (o) => {
  const path = [];
  for (let n = o; n && n.parent && path.length < 5; n = n.parent)
    path.push(n.name || n.userData?.kind || n.type);
  return path.join(" < ");
};
// (and a light's shadow map, which three.js makes the first time it draws the light's shadows: the biggest thing a pool has on the card)
{
  const dispose = THREE.WebGLRenderTarget.prototype.dispose;
  THREE.WebGLRenderTarget.prototype.dispose = function () {
    held.delete(this);
    return dispose.call(this);
  };
}
let where = "",
  suns = 0;
const draw = (scene) =>
  scene.traverse((o) => {
    if (o.isLight && o.castShadow && !o.shadow.map) {
      o.shadow.map = new THREE.WebGLRenderTarget(4, 4);
      held.set(o.shadow.map, where + ": the shadow map of a " + o.type);
      suns++;
    }
    if (o.geometry && !held.has(o.geometry)) held.set(o.geometry, where + ": " + nameOf(o));
    for (const m of [].concat(o.material || []))
      for (const k in m)
        if (m[k]?.isTexture && !m[k].isRenderTargetTexture && !held.has(m[k]))
          held.set(m[k], where + ": " + nameOf(o) + " (" + k + ")");
  });

// What is joined with the furniture as a pool is built (`batchStatic`) is furniture: it showed then, and nothing of the game moves or hides it
// afterwards, for its picture would stay behind. (26 December 2026: the spare snow monkeys' stand-ins, parked out of sight, stood in the
// middle of the Hot Springs in every shift; the Arena's trophy turned and left its handles where they were.) What moves goes in the world's
// `liveProps`, or is marked `userData.prop`.
const joined = [],
  shows = (o) => o.visible || o.userData.batchOwner,
  // (where it is in the scene's own frame: the ship's whole scene rolls)
  inScene = (scene, o, parent = o.parent) =>
    scene.matrixWorld.clone().invert().multiply(parent.matrixWorld).multiply(o.matrix);
{
  const join = PoolWorld.prototype.batchStatic;
  PoolWorld.prototype.batchStatic = function () {
    this.scene.updateMatrixWorld(true);
    const all = [];
    this.scene.traverse((o) => {
      if (!o.isMesh) return;
      const over = [];
      for (let p = o.parent; p && p !== this.scene; p = p.parent) over.push(p);
      all.push({ o, over, parent: o.parent, at: inScene(this.scene, o), name: nameOf(o), shown: o.visible });
    });
    for (const e of all) e.shown &&= e.over.every(shows);
    join.apply(this, arguments);
    joined.push(...all.filter((e) => !e.o.parent));
  };
}
function furnitureStays(id) {
  for (const e of joined) {
    assert.ok(
      e.shown && e.over.every(shows),
      `${id}: ${e.name} is hidden, yet it was joined with the furniture: it shows for good`,
    );
    e.parent.updateWorldMatrix(true, false);
    const now = inScene(world.scene, e.o, e.parent),
      off = Math.max(...now.elements.map((v, i) => Math.abs(v - e.at.elements[i])));
    assert.ok(
      off < 0.01,
      `${id}: ${e.name} moves, yet it was joined with the furniture: its picture stays behind`,
    );
  }
  const n = joined.length;
  joined.length = 0;
  return n;
}
let furniture = 0;

const world = new PoolWorld({ clientWidth: 1440, clientHeight: 900 }, () => {}, { headless: true });
const FORCES = ["fish", "karen", "carl", "dog", "massage", "influencer", "shark", "leak"];
const SECONDS = 9;
async function shift(id, taken) {
  where = id;
  joined.length = 0;
  world.build(VENUES[id]);
  taken();
  world.resetActors();
  world.renderer = { info: { programs: [] }, shadowMap: {}, render: draw };
  world.warmShaders();
  world.warmPending = false;
  delete world.renderer;
  const bot = new CoachBot(13, 11, {
    config: { ...freePlayShift(id, "hard", 11).config, duration: 900, maxChaos: 8 },
    proactive: true,
  });
  const play = bot.run$(),
    sim = bot.s;
  bot.cap = SECONDS * 60 + 60;
  const forces = FORCES.map((kind) => ({ kind, at: 0.2 }));
  for (let tick = 0; tick < SECONDS * 60; tick++) {
    const next = forces.find((f) => !f.done && forceBlocker(sim, f.kind) !== "no such incident here");
    if (next) forceStep(sim, next);
    play.next();
    bot.tickFrame();
    if (tick % 3) continue;
    world.sync(sim, tick / 60, 1 / 20);
    for (const u of world.updaters) u(tick / 60, 1 / 20, world, sim);
    if (tick % 15 === 0) draw(world.scene);
  }
  draw(world.scene);
  furniture += furnitureStays(id);
  return new WeakRef(world.scene);
}
// (`--report` says every pool's fate instead of stopping at the first; `--snapshot=DIR` writes what is in memory after each, and
// `node tools/perf/retain.mjs FILE Scene` says who keeps an old one)
const report = process.argv.includes("--report");
const snapshots = process.argv.find((a) => a.startsWith("--snapshot="))?.slice(11);
const shared = new Set(); // what outlives a pool on purpose: the pictures the game draws once and uses in every pool
let before = null;
for (const id of [...POOL_IDS, POOL_IDS[0]]) {
  const scene = await shift(id, () => {
    // (the pool before has just been taken down: what was drawn in it is off the graphics card)
    for (const [o, name] of held) {
      if (o.isTexture) shared.add(o);
      else if (report) console.log("left on the card:", name);
      else assert.fail("left on the card: " + name);
    }
    held.clear();
  });
  if (snapshots) await settle();
  if (before) {
    if (snapshots) v8.writeHeapSnapshot(snapshots + "/" + before.id + ".heapsnapshot");
    const gone = await isGone(before.scene);
    if (report) console.log(before.id.padEnd(8), gone ? "gone" : "KEPT", "shared pictures", shared.size);
    else
      assert.ok(
        gone,
        before.id +
          ": its scene is kept after the next pool is built (who keeps it: --report --snapshot=DIR)",
      );
  }
  before = { id, scene };
}
assert.ok(suns >= POOL_IDS.length, "every pool's sun drew its shadows: " + suns);
assert.ok(
  shared.size <= 14,
  "the same few pictures stay from pool to pool, not more with each: " + shared.size,
);

console.warn = quiet;
console.log(
  `${POOL_IDS.length} pools one after another: every scene gone, every shape and shadow map let go of, ${shared.size} shared pictures kept; ${furniture} pieces of furniture joined, none of them ever moved or hidden`,
);
