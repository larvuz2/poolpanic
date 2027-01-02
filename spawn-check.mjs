// Nothing arrives by being built (24 December 2026, the creator: "in the snowy level with the hot tubs and the monkeys I see a lag
// sometimes where we spawn some of the incidents. This lag should never happen"). README "The warm-up" and "Performance".
//
// Plays a shift in every pool, each with its incidents forced, on a headless world with stand-in models (a skeleton with the
// real bone names and real tracks, so a clip binds as it does in the game), and counts what is MADE after the shift's first
// frame: objects added to the scene that bring a mesh, a sprite or a skeleton with them, models cloned, skeletons made, clips
// bound to a mixer for the first time, pictures (canvases) drawn, and the geometries, materials and pictures that appear in the
// scene which were not in it before. A pool of ready things (monkeys, guests, splashes) makes none of them; building one when it
// is wanted makes some, and the frame that does it is the lag. What it cannot see is the graphics card itself (a program
// compiled, a picture sent): `tools/perf/` measures those in a browser; this is the cheap guard that keeps the cause out.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import * as THREE from "./dist/assets/three.module.js";
import { clone } from "./dist/assets/SkeletonUtils.js";
import { PoolWorld } from "./dist/scene.mjs";
import { character, fillClassic } from "./dist/scene/actors.mjs";
import { PoolSimulation } from "./dist/sim.mjs";
import { VENUES } from "./dist/spatial.mjs";
import { POOL_IDS, freePlayShift } from "./dist/week.mjs";
import { forceStep, forceBlocker, FORCE_PATIENCE } from "./dist/dev-menu.mjs";
import { CoachBot } from "./check-bot.mjs";
import {
  CLIPS,
  FIGURES,
  SWIMMERS,
  useFigureTemplates,
  useSwimmerTemplates,
} from "./dist/scene/swimmer-models.mjs";
import { DOG_CLIPS, useDogTemplate } from "./dist/scene/dog-model.mjs";
import { useMonkeyTemplate } from "./dist/scene/onsen-view.mjs";

const runtime = process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const { createCanvas } = runtime
  ? await import(pathToFileURL(runtime + "/@napi-rs/canvas/index.js"))
  : await import("@napi-rs/canvas");
let canvases = 0;
globalThis.document = {
  createElement() {
    canvases++;
    if (counting && process.argv.includes("--stacks")) {
      const where = new Error().stack
        .split("\n")
        .slice(2, 5)
        .map((l) => l.trim().replace(/^at |file:\/\/.*\/dist\//g, ""))
        .join(" < ");
      console.log("canvas:", where);
    }
    return createCanvas(256, 128);
  },
};
globalThis.window = { matchMedia: () => ({ matches: false }) };
const quiet = console.warn;
console.warn = () => {};
const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const WORKER = process.argv.includes("--worker"); // (a child that plays some of the pools for the one that checks)
const SERIAL = process.argv.includes("--serial");
const LONG = process.argv.includes("--long"); // (the whole 240 s of play, for GitHub's machines; the suite plays 50 s with the incidents on top of each other)
const STEP = LONG ? 1 : 2; // ticks a drawn frame
const report = process.argv.includes("--report");
const detail = process.argv.includes("--detail") ? new Map() : null;

// ---- the stand-in models: the real bone names, real tracks ------------------------------------------------------------------
function skeleton(height, names = null) {
  const scene = new THREE.Group(),
    armature = new THREE.Group();
  armature.name = "Armature";
  scene.add(armature);
  const bones = [];
  const bone = (name, parent, x, y, z) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    parent.add(b);
    bones.push(b);
    return b;
  };
  const hips = bone("Hips", armature, 0, height * 0.5, 0),
    s2 = bone("Spine02", hips, 0, height * 0.06, 0),
    s1 = bone("Spine01", s2, 0, height * 0.06, 0),
    sp = bone("Spine", s1, 0, height * 0.06, 0),
    neck = bone("neck", sp, 0, height * 0.08, 0),
    head = bone("Head", neck, 0, height * 0.04, 0);
  bone("head_end", head, 0, height * 0.2, 0);
  for (const [side, sign] of [
    ["Left", 1],
    ["Right", -1],
  ]) {
    const shoulder = bone(side + "Shoulder", sp, sign * 0.04, height * 0.05, 0),
      arm = bone(side + "Arm", shoulder, 0, 0.1, 0),
      fore = bone(side + "ForeArm", arm, 0, 0.3, 0);
    bone(side + "Hand", fore, 0, 0.25, 0);
    const up = bone(side + "UpLeg", hips, sign * 0.08, -0.04, 0),
      leg = bone(side + "Leg", up, 0, 0.4, 0),
      foot = bone(side + "Foot", leg, 0, 0.4, 0);
    bone(side + "ToeBase", foot, 0, 0.1, 0.1);
  }
  const mesh = new THREE.SkinnedMesh(
    new THREE.BoxGeometry(0.4, height, 0.3, 1, 8, 1),
    new THREE.MeshStandardMaterial({ color: 0xcccccc }),
  );
  const g = mesh.geometry,
    n = g.attributes.position.count;
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4));
  g.setAttribute(
    "skinWeight",
    new THREE.Float32BufferAttribute(
      Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)),
      4,
    ),
  );
  armature.add(mesh);
  mesh.bind(new THREE.Skeleton(bones));
  return { scene, bones };
}
const clipOf = (name, bones) =>
  new THREE.AnimationClip(
    name,
    1,
    bones.map(
      (b) =>
        new THREE.QuaternionKeyframeTrack(b.name + ".quaternion", [0, 1], [0, 0, 0, 1, 0, 0.1, 0, 0.995]),
    ),
  );
function model(height, clipNames) {
  const { scene, bones } = skeleton(height);
  const clips = Object.fromEntries(clipNames.map((n) => [n, clipOf(n, bones)]));
  return { scene, clips, clone };
}
const everyClip = (look) => [...new Set([...Object.values(CLIPS), ...Object.values(look.alias || {})])];
useSwimmerTemplates(
  Object.fromEntries(SWIMMERS.map((look, i) => [look.id, model(1.55 + i * 0.07, everyClip(look))])),
);
useFigureTemplates(Object.fromEntries(FIGURES.map((f) => [f.id, model(1.8, everyClip(f))])));
{
  const { scene, bones } = skeleton(0.6);
  const clips = Object.fromEntries(
    ["MonkeyWalk", "MonkeyRun", "MonkeyIdle", "MonkeySoak", "MonkeyHop"].map((n) => [n, clipOf(n, bones)]),
  );
  useMonkeyTemplate(scene, clips, clone);
}
{
  const { scene, bones } = skeleton(0.6);
  useDogTemplate(scene, Object.fromEntries(DOG_CLIPS.map((n) => [n, clipOf(n, bones)])), clone);
}

// ---- what is counted ----------------------------------------------------------------------------------------------------
const made = { objects: 0, clones: 0, skeletons: 0, binds: 0, canvases: 0, mixers: 0 };
let counting = false;
const seenRoots = new WeakSet(); // (a thing put on the scene again, from a pool, is not new)
const bump = (k, n = 1) => counting && (made[k] += n);
{
  const add = THREE.Object3D.prototype.add;
  THREE.Object3D.prototype.add = function (...children) {
    if (counting)
      for (const c of children) {
        // (a guest's or a visitor's classic body goes on whole, the particles come from the pool: what is counted is what else
        // is made new and put on the scene, once)
        if (c.userData?.root || seenRoots.has(c)) continue;
        seenRoots.add(c);
        let meshes = 0;
        c.traverse?.((o) => (o.isMesh || o.isSprite || o.isPoints || o.isLine) && meshes++);
        if (!meshes) continue;
        made.objects++;
        if (detail) {
          const key =
            (this.isScene ? "scene" : this.name || this.type) +
            " <- " +
            (c.name || c.type) +
            " (" +
            (c.geometry?.type || "group") +
            (c.geometry?.parameters?.radius ? " r" + c.geometry.parameters.radius : "") +
            (c.material?.color ? " #" + c.material.color.getHexString() : "") +
            ", " +
            meshes +
            ")";
          detail.set(key, (detail.get(key) || 0) + 1);
        }
      }
    return add.apply(this, children);
  };
  const copy = THREE.Object3D.prototype.copy;
  THREE.Object3D.prototype.copy = function (...a) {
    if (this.isSkinnedMesh) bump("clones");
    return copy.apply(this, a);
  };
  const bind = THREE.AnimationMixer.prototype._bindAction;
  THREE.AnimationMixer.prototype._bindAction = function (...a) {
    bump("binds");
    return bind.apply(this, a);
  };
  const skel = THREE.Skeleton.prototype.init;
  THREE.Skeleton.prototype.init = function (...a) {
    bump("skeletons");
    return skel.apply(this, a);
  };
  const clipAction = THREE.AnimationMixer.prototype.clipAction;
  THREE.AnimationMixer.prototype.clipAction = function (...a) {
    bump("mixers");
    return clipAction.apply(this, a);
  };
}
// the geometries, materials and pictures reachable from the scene
function census(scene) {
  const set = new Set();
  scene.traverse((o) => {
    if (o.geometry) set.add(o.geometry);
    for (const m of [].concat(o.material || []))
      if (m) {
        set.add(m);
        for (const k in m) if (m[k]?.isTexture) set.add(m[k]);
      }
  });
  return set;
}

// ---- one shift --------------------------------------------------------------------------------------------------------------
const FORCES = [
  "dog",
  "runner",
  "fish",
  "carl",
  "outage",
  "karen",
  "massage",
  "influencer",
  "shark",
  "leak",
  "cramp",
];
// (a pool with a plant room plays its leak first, and longer: in the suite's 36 s its turn never came, 2 January 2027)
function play(id, seconds = LONG ? 240 : VENUES[id].leak ? 66 : 36) {
  const shift = freePlayShift(id, "hard", 11),
    world = new PoolWorld({ clientWidth: 1440, clientHeight: 900 }, () => {}, {
      headless: true,
      venue: VENUES[id],
    });
  // The coach bot plays the shift (it answers the incidents as a coach would), the world draws every tick.
  const bot = new CoachBot(13, 11, {
      config: { ...shift.config, duration: 900, maxChaos: 8 },
      proactive: true,
    }),
    sim = bot.s;
  world.resetActors();
  // (what is made ahead, a frame at a time, is the point: it is not counted, only what an arrival makes in its own frame)
  const ahead = world.makeAhead.bind(world);
  world.makeAhead = (dt) => {
    const was = counting;
    counting = false;
    try {
      ahead(dt);
    } finally {
      counting = was;
    }
  };
  const play = bot.run$();
  bot.cap = Math.ceil(seconds * 60) + 400;
  // (one incident at a time, each as the one before has been dealt with: they would only wait for each other)
  const order = VENUES[id].leak ? ["leak", ...FORCES.filter((kind) => kind !== "leak")] : FORCES,
    forces = order.map((kind) => ({ kind, at: Infinity }));
  let turn = 0;
  const seen = new Set();
  let time = 0,
    ticks = 0,
    peak = 0;
  const frame = () => {
    while (
      forces[turn] &&
      (forces[turn].done || forceBlocker(sim, forces[turn].kind) === "no such incident here")
    )
      turn++;
    if (forces[turn] && forces[turn].at === Infinity) forces[turn].at = sim.time + (LONG ? 1 : 0.3);
    if (forces[turn]) forceStep(sim, forces[turn]);
    for (const v of sim.visitors || []) seen.add(v.kind);
    play.next();
    bot.tickFrame();
    time += 1 / 60;
    if (++ticks % STEP) return; // (a drawn frame every STEP ticks)
    world.sync(sim, time, STEP / 60);
    for (const u of world.updaters) u(time, STEP / 60, world, sim);
    if (counting) {
      assert.equal(world.warmPending, false, id + ": a second warm-up asked for in play");
      if (ticks % 30 === 0) {
        let n = 0;
        world.scene.traverse(() => n++);
        peak = Math.max(peak, n);
      }
    }
  };
  // The shift's first frame draws everything once, unseen (scene.mjs warmShaders, with a stand-in renderer here); then its first
  // seconds, in which the guests arrive and the first incident starts.
  const drawnInWarmUp = new Set();
  world.renderer = {
    info: { programs: [] },
    shadowMap: {},
    render(scene) {
      for (const o of census(scene)) drawnInWarmUp.add(o);
    },
  };
  world.warmShaders();
  // (the carried things are in the real warm-up, which a headless world skips for their models: made here so they are not new)
  for (const kind of [
    "fins",
    "lifering",
    "skimmer",
    "chlorine",
    "relief",
    "goggles",
    "tray",
    "mop",
    "fishnet",
    "treats",
    "hammer",
    "medkit",
    "flashlight",
  ])
    world.incidentView.carryModel(kind) || world.carryObject(kind);
  world.warmPending = false;
  delete world.renderer;
  // (the intro and the countdown, 8 s of the shift's own time before anything plays: the stock is made then, a rig a frame)
  for (let i = 0; i < 60; i++) world.makeAhead(1 / 60);
  for (let i = 0; i < 60; i++) frame();
  const before = new Set([...census(world.scene), ...drawnInWarmUp, ...world.geometries.values()]);
  // (what was made ahead is not new when it is put on the scene)
  for (const sprite of world.incidentView.scribbles.spare) seenRoots.add(sprite);
  // (a picture that is there and is drawn again goes to the graphics card again whole, with its smaller copies: a sign's numbers are panes,
  // scene/readout.mjs)
  const versions = new Map();
  for (const o of before) if (o.isTexture) versions.set(o, o.version);
  canvases = 0;
  for (const k in made) made[k] = 0;
  counting = true;
  const frames = seconds * 60;
  let arrivals = 0;
  for (let i = 0; i < frames && sim.status !== "ended"; i++) {
    const was = Object.values(made).reduce((n, x) => n + x, 0) + canvases;
    frame();
    made.canvases = canvases;
    if (Object.values(made).reduce((n, x) => n + x, 0) > was - 0) arrivals++;
  }
  counting = false;
  if (process.argv.includes("--why"))
    console.log(
      id,
      forces
        .map(
          (f) => f.kind + ":" + (f.done ? (f.ok ? "ok" : "gaveup") : forceBlocker(sim, f.kind) || "waiting"),
        )
        .join(" "),
      "t=" + sim.time.toFixed(0),
    );
  made.canvases = canvases;
  let resent = 0;
  for (const [picture, version] of versions) resent += picture.version - version;
  let fresh = 0;
  const owner = new Map();
  if (detail)
    world.scene.traverse((m) => {
      for (const x of [m.geometry, ...[].concat(m.material || [])]) if (x && !owner.has(x)) owner.set(x, m);
    });
  for (const o of census(world.scene))
    if (!before.has(o) && (o.isBufferGeometry || o.isTexture)) {
      if (detail) {
        let m = owner.get(o),
          path = [];
        for (let n = m; n && n.parent; n = n.parent)
          path.push(
            n.name ||
              n.type + (n.userData?.kind ? "/" + n.userData.kind : "") + (n.userData?.hit ? "/guest" : ""),
          );
        console.log(
          "   owner:",
          path.slice(0, 6).join(" < "),
          m?.material?.color ? "#" + m.material.color.getHexString() : "",
          m ? [m.position.x, m.position.y, m.position.z].map((x) => x.toFixed(2)).join(",") : "",
          (() => {
            for (let n = m; n; n = n.parent)
              if (n.userData?.hit) return "p:" + (n.userData.hit.userData.kind || "");
            return "";
          })(),
          (() => {
            for (let n = m; n; n = n.parent) if (n.userData?.look) return n.userData.look.id;
            return "";
          })(),
        );
      }
      fresh++;
      if (detail)
        console.log(
          "fresh:",
          o.type,
          o.name || "",
          o.color?.getHexString?.() || "",
          o.parameters ? JSON.stringify(o.parameters).slice(0, 200) : "",
        );
    }
  return {
    ...made,
    fresh,
    resent,
    peak,
    arrivals,
    incidents: forces
      .filter((f) => f.ok)
      .map((f) => f.kind)
      .join(" "),
    visitors: [...seen].join(" "),
  };
}

if (!WORKER) {
  // ---- what is kept and given back -----------------------------------------------------------------------------------------------
  // 1) The warm-up waits for what the shift fetches, 2.5 s at most.
  {
    const world = new PoolWorld({ clientWidth: 1440, clientHeight: 900 }, () => {}, { headless: true });
    world.resetActors();
    let done;
    world.holdWarmUp([new Promise((r) => (done = r)), null]);
    assert.equal(world.warmHeld(), true, "held while a model is on its way");
    done();
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(world.warmHeld(), false, "and let go once it is in");
    world.holdWarmUp([new Promise(() => {})]);
    world.warmAsked -= 2600;
    assert.equal(world.warmHeld(), false, "a model that never comes holds nothing for long");
  }
  const still = new PoolSimulation(1, 70);
  still.schedule = [];
  still.start();
  // 1b) A model that comes after the warm-up, 1, 4 or 20 s late (a slow disk, a first launch): the warm-up goes ahead without it after
  // 2.5 s, and when it comes it is prepared by itself; never a second warm-up of everything.
  for (const late of [1, 4, 20]) {
    const world = new PoolWorld({ clientWidth: 1440, clientHeight: 900 }, () => {}, { headless: true });
    world.resetActors();
    let arrive;
    world.holdWarmUp([new Promise((r) => (arrive = r))]);
    world.warmAsked -= late * 1000; // (the shift began `late` seconds before the model arrives)
    assert.equal(world.warmHeld(), late < 2.5, `${late} s: the warm-up waits only so long`);
    world.warmPending = false; // (the warm-up has been drawn, with or without it)
    arrive();
    let made = 0;
    await world.admitLate(() => {
      made++;
      return new THREE.Group();
    });
    assert.equal(made, 1, `${late} s late: its copy is prepared`);
    assert.equal(world.warmPending, false, `${late} s late: no second warm-up`);
  }
  {
    const { readdirSync, readFileSync } = await import("node:fs");
    const hits = [];
    for (const dir of ["dist", "dist/scene", "dist/incidents"])
      for (const f of readdirSync(dir).filter((f) => f.endsWith(".mjs")))
        readFileSync(dir + "/" + f, "utf8")
          .split("\n")
          .forEach(
            (l, i) =>
              /warmPending\s*=\s*true/.test(l) && !l.trim().startsWith("//") && hits.push(f + ":" + (i + 1)),
          );
    assert.deepEqual(
      hits,
      ["scene.mjs:" + hits[0]?.split(":")[1]],
      "only a new shift asks for the warm-up: " + hits,
    );
  }
  // 1c) The warm-up and the pools leave no click target behind (a guest of the cast, invisible, in the middle of the view, took the clicks
  // of the lanes behind it), ten shifts in a row at one pool and at five others; and a body built bare whose model breaks gets a real one.
  {
    const stand = { info: { programs: [] }, shadowMap: {}, render() {}, compile() {} };
    for (const [pool, shifts] of [
      ["club", 10],
      ["resort", 3],
      ["onsen", 3],
      ["senior", 3],
      ["wave", 3],
      ["roof", 3],
    ]) {
      const world = new PoolWorld({ clientWidth: 1440, clientHeight: 900 }, () => {}, {
        headless: true,
        venue: VENUES[pool],
      });
      for (let i = 0; i < shifts; i++) {
        world.resetActors();
        const held = world.clickables.length,
          parts = world.particles.length,
          cheer = world.cheer;
        world.renderer = stand;
        world.warmShaders();
        delete world.renderer;
        world.warmPending = false;
        assert.equal(
          world.clickables.length,
          held,
          `${pool}: the warm-up leaves the click targets as they were (shift ${i})`,
        );
        assert.equal(world.cheer, cheer, `${pool}: the warm-up makes nobody cheer`);
        assert.equal(world.particles.length, parts, `${pool}: nor leaves a particle`);
        for (let k = 0; k < 30; k++) world.makeAhead(1 / 60);
        assert.equal(world.clickables.length, held, `${pool}: nor the pools`);
        await world.admitLate(() => character(world, { type: "beginner", skin: 1, id: -1 }));
        assert.equal(world.clickables.length, held, `${pool}: nor a late model`);
      }
      for (const c of world.clickables) {
        let up = c;
        while (up.parent) up = up.parent;
        assert.equal(up, world.scene, `${pool}: every click target is on the scene`);
      }
    }
    const world = new PoolWorld({ clientWidth: 1440, clientHeight: 900 }, () => {}, { headless: true });
    const p = { type: "beginner", skin: 1, id: 7 };
    const g = character(world, p, { bare: true });
    const count = (o) => {
      let n = 0;
      o.traverse(() => n++);
      return n;
    };
    const bare = count(g);
    fillClassic(world, g, p);
    assert.ok(g.userData.bare === false || !g.userData.bare, "no longer bare");
    assert.ok(count(g) > bare + 10, "a body with its balls and boxes");
    assert.ok(world.clickables.filter((c) => c.userData.id === 7).length === 1, "one click target, no more");
  }
  // 1d) Nothing is late: what a shift can show is asked for when the shift is chosen (START), the doors wait for it (10 s at most), and the
  // warm-up's hold and `admitLate` are only the net. The wiring, read from the page's source; and the walk planner's budget.
  {
    const { readFileSync } = await import("node:fs");
    const app = readFileSync("dist/app.mjs", "utf8");
    const loads = app.slice(
      app.indexOf("function shiftLoads(s) {"),
      app.indexOf("function shiftToBe(week) {"),
    );
    for (const name of [
      "loadCannonballMan",
      "loadFishKid",
      "loadStar",
      "loadProp",
      "loadKaren",
      "loadDog",
      "loadFinStation",
      "CARRY_PROPS",
    ])
      assert.ok(loads.includes(name), `a shift asks for ${name} when it is chosen`);
    assert.match(
      app,
      /shiftLoads\(shiftToBe\(week\)\)/,
      "START asks for the shift's models before the doors open",
    );
    assert.match(app, /setTimeout\(r, 10000\)/, "and waits for them 10 s at most");
    assert.match(app, /world\.holdWarmUp\(shiftLoads\(sim\)\)/, "the warm-up still holds for them, the net");
    const { onsenRoute, ONSEN, SPRINGS, springSteps } = await import("./dist/onsen-plan.mjs");
    // (this process's own time, the best of three rounds: a busy machine, a build's, must not fail it)
    const spent = () => {
      const { user, system } = process.cpuUsage();
      return (user + system) / 1000;
    };
    let best = Infinity;
    for (let round = 0; round < 3; round++) {
      const t0 = spent();
      let n = 0;
      for (const f of ONSEN.forest)
        for (const sp of SPRINGS)
          for (let k = 0; k < 8; k++, n++)
            onsenRoute(
              {
                x: f.from.x + (f.to.x - f.from.x) * (k / 8),
                z: f.from.z + (f.to.z - f.from.z) * (k / 8),
              },
              springSteps(sp).deck,
            );
      best = Math.min(best, (spent() - t0) / n);
    }
    assert.ok(best < 1, `a monkey's walk is planned in under a millisecond (${best.toFixed(2)} ms)`);
  }
  // 2) Particles are made once: they are records from a fixed pool (scene/effects.mjs, 26 December 2026: painted sprites in two
  // instanced meshes), so a second burst, a splash and a firework take the faded ones and add nothing to the scene.
  {
    const world = new PoolWorld({ clientWidth: 1440, clientHeight: 900 }, () => {}, { headless: true });
    const everMade = new Set();
    const tally = () => world.particles.forEach((p) => everMade.add(p));
    const pooled = world.particleSpare.length,
      meshes = world.scene.children.length;
    world.burst(0, 0);
    world.splash(0, 0, 0, 9);
    world.bigSplash(0, 0, 1);
    tally();
    const first = everMade.size;
    assert.ok(first > 80, "a burst, a splash and a big splash: " + first + " particles");
    for (let i = 0; i < 400; i++) world.sync(still, i / 60, 1 / 60);
    assert.equal(world.particles.length, 0, "all faded");
    assert.equal(world.particleSpare.length, pooled, "all kept for the next");
    const after = world.scene.children.length;
    world.burst(0, 0);
    world.splash(0, 0, 0, 9);
    tally();
    assert.equal(
      world.particles.length + world.particleSpare.length,
      pooled,
      "the next ones are from the same pool, none made",
    );
    world.sync(still, 0, 1 / 60);
    assert.equal(world.scene.children.length, after, "and nothing is put on the scene for them");
    assert.ok(after >= meshes);
    // and a particle that comes back is as new: the colour, the shape and the life it is asked for, nothing left of the last
    for (let i = 0; i < 400; i++) world.sync(still, i / 60, 1 / 60);
    world.burst(0, 0, false);
    const p = world.particles[0];
    assert.deepEqual([p.delay, p.glow, p.stretch], [0, false, 0]);
    assert.equal(p.life, p.max);
  }
  // 3) The snow monkeys: four made with the venue, dressed with the model, every clip bound, hidden; one that comes takes one, one that
  // goes back as it was (stopped, bones at rest, hidden); nothing is made when it comes, whichever number come.
  {
    const world = new PoolWorld({ clientWidth: 1440, clientHeight: 900 }, () => {}, {
        headless: true,
        venue: VENUES.onsen,
      }),
      sim = new PoolSimulation(13, 5, {
        config: { ...freePlayShift("onsen", "hard", 5).config, duration: 900 },
      });
    sim.start();
    sim.schedule = [];
    const pool = world.scene.children.filter((o) => o.userData?.stand && o.userData.model);
    assert.ok(pool.length >= 4, "the monkeys are made with the venue (" + pool.length + ")");
    assert.ok(
      pool.every((g) => !g.visible && g.userData.mixer && Object.keys(g.userData.actions).length === 5),
      "hidden, each with its mixer and its five clips",
    );
    const rest = (g) => {
      const q = [];
      g.userData.model.traverse((o) => o.isBone && q.push(o.quaternion.toArray().join()));
      return q.join("|");
    };
    const fresh = rest(pool[0]);
    counting = true;
    for (const k in made) made[k] = 0;
    const seen = new Set();
    for (let wave = 0; wave < 3; wave++) {
      sim.onsen.nextMonkey = 0;
      for (let i = 0; i < 600 && sim.onsen.monkeys.filter((m) => m.stage !== "gone").length < 3; i++) {
        sim.tick(1 / 60);
        sim.onsen.nextMonkey = i % 30 === 0 ? 0 : sim.onsen.nextMonkey;
        world.sync(sim, i / 60, 1 / 60);
      }
      for (let i = 0; i < 90; i++) world.sync(sim, i / 60, 1 / 60);
      const live = world.scene.children.filter((o) => o.userData?.stand && o.visible && o.userData.mixer);
      assert.ok(live.length >= 1, "monkeys on screen");
      live.forEach((g) => seen.add(g));
      assert.ok(
        live.every((g) => g.userData.current),
        "each playing a clip",
      );
      for (const m of sim.onsen.monkeys) m.stage = "gone";
      world.sync(sim, 0, 1 / 60);
      for (const g of pool)
        assert.ok(!g.visible && g.userData.current === null && rest(g) === fresh, "back as it was");
    }
    counting = false;
    assert.ok(
      [...seen].every((g) => pool.includes(g)),
      "only monkeys of the pool were shown",
    );
    assert.equal(
      made.clones + made.skeletons + made.binds + made.mixers,
      0,
      "no monkey is made when it comes",
    );
    assert.equal(
      world.scene.children.filter((o) => o.userData?.stand && o.userData.model).length,
      pool.length,
    );
  }
}

const rows = [];
const pools = POOL_IDS.filter((id) => !only.length || only.includes(id));
const show = (id, r) =>
  console.log(
    id.padEnd(8),
    `objects ${r.objects} clones ${r.clones} skeletons ${r.skeletons} binds ${r.binds} actions ${r.mixers} canvases ${r.canvases} fresh ${r.fresh} resent ${r.resent} nodes ${r.peak}  arrivals ${r.arrivals} · incidents ${r.incidents} · visitors ${r.visitors}`,
  );
if (!WORKER && !SERIAL && !only.length) {
  // The 15 pools are played four at a time, by four children (the machine has the cores; one alone took four times as long).
  const { spawn } = await import("node:child_process");
  const parts = [0, 1, 2, 3].map((k) => pools.filter((_, i) => i % 4 === k));
  const results = await Promise.all(
    parts.map(
      (list) =>
        new Promise((resolve, reject) => {
          const child = spawn(
            process.execPath,
            [process.argv[1], "--worker", ...process.argv.slice(2), ...list],
            {
              stdio: ["ignore", "pipe", "pipe"],
            },
          );
          let out = "",
            err = "";
          child.stdout.on("data", (d) => (out += d));
          child.stderr.on("data", (d) => (err += d));
          child.on("close", (code) =>
            code
              ? reject(new Error(err || out))
              : resolve(out.split("\n").filter((l) => l.startsWith("ROW "))),
          );
        }),
    ),
  );
  for (const line of results.flat()) {
    const [id, json] = [line.slice(4, line.indexOf(" ", 4)), line.slice(line.indexOf(" ", 4) + 1)];
    rows.push([id, JSON.parse(json)]);
  }
} else
  for (const id of pools) {
    const r = play(id);
    rows.push([id, r]);
    if (WORKER) console.log("ROW " + id + " " + JSON.stringify(r));
    else if (report) show(id, r);
  }
if (!WORKER && report && rows.length && !only.length && !SERIAL) for (const [id, r] of rows) show(id, r);
console.warn = quiet;
if (detail)
  for (const [k, n] of [...detail].sort((a, b) => b[1] - a[1]).slice(0, 25))
    console.log(String(n).padStart(6), k);
if (!report && !WORKER) {
  for (const [id, r] of rows)
    for (const k of ["clones", "skeletons", "binds", "canvases", "fresh"])
      assert.equal(r[k], 0, `${id}: ${r[k]} ${k} made after the shift's first frame`);
  // (only the wave machine's words are a picture drawn again, when they change: a second's countdown at most, never a colour)
  for (const [id, r] of rows)
    assert.ok(r.resent <= (id === "wave" ? 60 : 0), `${id}: a picture sent again ${r.resent} times in play`);
  console.log(
    `Spawn checks passed: ${rows.length} pools played with their incidents, nothing cloned, bound, drawn or made after the shift's first frames.`,
  );
}
