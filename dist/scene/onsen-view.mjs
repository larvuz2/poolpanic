// The Mountain Hot Springs' cast on screen (18 October 2026): the guests in the springs and the snow monkeys.
//
// A guest getting in steps down into the water by the spring's steps and wades to a seat; seated, only the head and shoulders are
// out of the milky water; one a monkey has frightened stands up out of it and panics (the Panic clip), splashing. Anyone else in a
// spring (getting out, cleared out of it) wades, the water as deep as they are far in from the edge.
//
// A snow monkey (snow-monkey.glb: MonkeyWalk on all fours, MonkeyRun, MonkeyIdle sitting and looking about, MonkeySoak, MonkeyHop)
// comes out of the forest, stops to look about, hops in and sits in the water with only its face above it, very chill, until it is
// shooed out and scampers off. Until the model is here (or if it does not load) a simple monkey of balls stands in. Only the picture
// moves here.
import { dressSkin } from "./skin.mjs";
import { THREE } from "./kit.mjs";
import { SPRINGS, BOULDERS, ONSEN, springLocal, onsenRoute, springSteps } from "../onsen-plan.mjs";
import { MONKEY } from "../onsen.mjs";

const WATER = -0.15,
  WADE = -0.85, // standing on the basin's floor, waist-deep
  SHOULDERS = 1.38, // how far the shoulders are above the feet, for a guest 1.75 m tall
  MONKEY_SCALE = 1.15,
  CHIN = 0.229; // the monkey's chin above its floor in MonkeySoak (unscaled)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const MONKEY_FILE = "models/snow-monkey.glb";
// The model's ground speed at rate 1 (from the clips), to keep the feet from sliding.
const MONKEY_WALK = 0.86,
  MONKEY_RUN = 2.27;

// ---- the guests ------------------------------------------------------------------------------------------------------------

// How deep a guest is in a spring at (x, z): 0 on the rim, wading depth a step in. Null on the terrace.
function depthAt(x, z) {
  for (const s of SPRINGS) {
    const inside = springLocal(s, x, z).inside;
    if (inside > -0.05) return clamp(inside / 0.55, 0, 1);
  }
  return null;
}
// The hot springs' part of a guest's frame. True when it has posed them (the rest of the world sync is skipped).
export function onsenPose(w, sim, p, g, time, dt) {
  if (["gone", "queue", "arriving", "injured", "lounge"].includes(p.status)) return false;
  const k = depthAt(p.x, p.z);
  if (k === null) return false;
  const u = g.userData,
    motion = w.reducedMotion?.matches ? 0 : 1;
  u.root.position.set(0, 0, 0);
  u.root.rotation.set(0, 0, 0);
  u.root.scale.setScalar(u.baseScale || 1);
  u.legs.forEach((l) => (l.rotation.x = 0));
  u.puppet.arms = u.puppet.legs = false;
  u.soreEyes.visible = p.problem === "eyes";
  u.f.visible = false;
  u.shadow.visible = false;
  const fit = u.fit || 1;
  // How fast they are moving (for the walk), from where they were last frame.
  const at = u.onsenAt;
  u.onsenAt = { x: p.x, z: p.z };
  const speed = at && dt > 0 ? Math.hypot(p.x - at.x, p.z - at.z) / dt : 0;
  const seated = p.status === "swim" && !p.monkeyScare && speed < 0.2 && !(sim.crowdPanic?.() || sim.rescue);
  let y = WADE * k,
    rig = { speed: Math.min(speed, 1.6), puppet: u.puppet, classic: u };
  if (seated) {
    // Sitting in the water to the shoulders, settling down into it as they arrive at the seat.
    u.sink = Math.min(1, (u.sink || 0) + dt * 1.6);
    y = WADE + (WATER - SHOULDERS * fit - WADE) * u.sink;
    y += Math.sin(time * 1.1 + (u.phase || 0)) * 0.015 * motion;
    rig = { speed: 0, puppet: u.puppet, classic: u };
  } else {
    u.sink = Math.max(0, (u.sink || 0) - dt * 2.5);
    y = WADE * k + (WATER - SHOULDERS * fit - WADE) * u.sink * k;
  }
  if ((p.monkeyScare && p.status === "swim") || (p.status === "panic" && k > 0.5)) {
    // A monkey in the spring: up out of the water, hands up, hopping, splashing.
    y = WADE + Math.abs(Math.sin(time * 7 + (u.phase || 0))) * 0.14 * motion;
    rig = { speed: 0, panic: true, puppet: u.puppet, classic: u };
    if (motion && Math.random() < dt * 4) w.splash(p.x, WATER, p.z, 3, true, 0xe8ffff);
  }
  g.position.set(p.x, y, p.z);
  g.rotation.set(0, p.angle ?? 0, 0);
  u.hit.position.y = Math.max(0.5, -y + 0.6);
  // Ripples round anyone wading.
  if (!seated && speed > 0.3 && motion && Math.random() < dt * 3)
    w.splash(p.x, WATER, p.z, 1, true, 0xe8ffff);
  try {
    u.rig?.update(dt, rig);
  } catch (error) {
    console.error(error);
  }
  return true;
}

// ---- the snow monkeys ------------------------------------------------------------------------------------------------------

let template = null,
  loading = null;
// Fetch the monkey once (the scene asks as the hot springs are built). A monkey that does not load keeps its stand-in.
export function loadMonkey(base = new URL("../assets/", import.meta.url).href) {
  if (template || loading) return loading || Promise.resolve(template);
  if (typeof Image !== "function") return Promise.resolve(null); // (no browser: the stand-in)
  loading = (async () => {
    const [{ GLTFLoader }, { clone }] = await Promise.all([
      import("../assets/GLTFLoader.js"),
      import("../assets/SkeletonUtils.js"),
    ]);
    const gltf = await new GLTFLoader().loadAsync(base + MONKEY_FILE);
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.frustumCulled = false;
    });
    dressSkin(gltf.scene); // (its fur's soft sheen and the light on its face: skin.mjs)
    const clips = {};
    for (const c of gltf.animations) clips[c.name] = c;
    template = { scene: gltf.scene, clips, clone };
    return template;
  })().catch((error) => {
    console.warn("The snow monkey did not load; the stand-in plays.", error);
    loading = null;
    return null;
  });
  return loading;
}
// Used by a check: a template from a scene and its clips, without fetching.
export function useMonkeyTemplate(scene, clips, clone) {
  template = { scene, clips, clone };
}

// A monkey made of balls: grey-brown fur, a red face and hands, for while the model is not here.
function standInMonkey() {
  const g = new THREE.Group(),
    fur = new THREE.MeshStandardMaterial({ color: 0x8a7d70, roughness: 0.95 }),
    face = new THREE.MeshStandardMaterial({ color: 0xe0605a, roughness: 0.6 }),
    eye = new THREE.MeshBasicMaterial({ color: 0x1a1a1a });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), fur);
  body.scale.set(1, 0.9, 1.25);
  body.position.y = 0.3;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), fur);
  head.position.set(0, 0.5, 0.2);
  const mask = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), face);
  mask.scale.set(1, 1, 0.5);
  mask.position.set(0, 0.5, 0.31);
  g.add(body, head, mask);
  for (const x of [-0.04, 0.04]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), eye);
    e.position.set(x, 0.52, 0.355);
    g.add(e);
  }
  for (const [x, z] of [
    [-0.12, 0.18],
    [0.12, 0.18],
    [-0.12, -0.18],
    [0.12, -0.18],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.24, 8), fur);
    leg.position.set(x, 0.12, z);
    g.add(leg);
  }
  g.userData.parts = { head, body };
  return g;
}
function makeMonkey(w) {
  const g = new THREE.Group();
  g.scale.setScalar(MONKEY_SCALE);
  const stand = standInMonkey();
  g.add(stand);
  g.userData = { stand, model: null, mixer: null, actions: null, current: null };
  w.scene.add(g);
  return g;
}
// Put the model on a monkey once it is here. Everything a monkey can need is made now, while the venue is being built: the
// model's clone, its mixer, its five actions, and each action's bindings (the first play of a clip binds every track of every
// bone; done here it is not done in the frame a monkey comes out of the forest, 24 December 2026, the creator: "I see a lag
// sometimes where we spawn some of the incidents"). The monkey is left stopped, as a new one is.
function dressMonkey(g, w = null) {
  const u = g.userData;
  if (u.model || !template) return;
  const model = template.clone(template.scene);
  g.add(model);
  u.model = model;
  u.ready = !w; // (a model that comes late is shown only when its shaders and pictures are ready: `w.prepare`)
  u.stand.visible = !u.ready;
  if (w) {
    model.visible = false;
    w.prepare(model).then(() => {
      model.visible = true;
      u.stand.visible = false;
      u.ready = true;
    });
  }
  u.mixer = new THREE.AnimationMixer(model);
  u.actions = {};
  for (const [key, name] of Object.entries({
    walk: "MonkeyWalk",
    run: "MonkeyRun",
    idle: "MonkeyIdle",
    soak: "MonkeySoak",
    hop: "MonkeyHop",
  })) {
    const clip = template.clips[name];
    if (!clip) continue;
    const a = u.mixer.clipAction(clip);
    if (key === "hop") {
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
    }
    u.actions[key] = a;
    a.play(); // (binds the clip's tracks: three keeps the bindings after the action stops)
  }
  u.mixer.stopAllAction(); // (and puts every bone back as it was)
  u.current = null;
}
// A monkey taken from the pool is as new as one just made: no clip playing, the stand-in sitting as it did.
function wakeMonkey(g) {
  const u = g.userData;
  u.current = null;
  u.stand.position.y = 0;
  u.stand.rotation.x = 0;
  g.visible = true;
}
// A monkey that leaves goes back to the pool: its clips stopped (the bones as they were), hidden. Nothing is freed or made.
function parkMonkey(g) {
  const u = g.userData;
  u.mixer?.stopAllAction();
  u.current = null;
  g.visible = false;
}
function play(u, name, rate = 1) {
  const a = u.actions?.[name] || u.actions?.idle;
  if (!a) return null;
  if (u.current !== name) {
    a.reset();
    a.play();
    const prev = u.actions[u.current];
    if (prev) a.crossFadeFrom(prev, 0.2, false);
    u.current = name;
  }
  a.setEffectiveTimeScale(name === "hop" ? 0 : rate);
  return a;
}

// How many monkeys are made ahead: the most that can be in the forest and the springs at once (`MONKEY.most`, 3 at the top
// level) and one to spare. A shift never makes one: should every one be out, a fourth is made then (it never happens in play).
const POOL = 4;
export function buildOnsenCast(w, ctx) {
  ctx.monkeys = new Map();
  ctx.monkeyPool = [];
  for (let i = 0; i < POOL; i++) {
    const g = makeMonkey(w);
    g.visible = false;
    ctx.monkeyPool.push(g);
  }
  // (the model is fetched with the venue, `loadOnsenClub`; so it is here already. Should it come later, the pool is dressed
  // one monkey a frame, each only while it is parked and out of sight.)
  for (const g of ctx.monkeyPool) dressMonkey(g);
  if (!template)
    loadMonkey()?.then?.(() => {
      ctx.dressing = true;
    });
  // (the walk a monkey is given on its first tick is planned here once for each way in, so the planner's code is warm and the places the
  // monkeys head for are remembered: nothing is worked out cold in a monkey's frame, 24 December 2026)
  for (const f of ONSEN.forest) for (const s of SPRINGS) onsenRoute(f.from, springSteps(s).deck);
  w.updaters.push((time, dt, world, sim) => syncMonkeys(w, sim, time, dt, ctx));
  cineMonkey(w);
}
// The intro cinematic's snow monkey (scene/intro-cinematic.mjs, the creator: "a close-up of the monkey, like behind a rock"): one
// that comes out from behind the boulder at the far side, by the forest, sits and looks about, the camera low by the rock. Only
// while its shot runs, and only the picture.
function cineMonkey(w) {
  if (!w.cineSpots) return;
  const rock = BOULDERS.filter((b) => b.spring === null).sort(
    (a, b) => Math.hypot(a.x - 13.4, a.z - 2.6) - Math.hypot(b.x - 13.4, b.z - 2.6),
  )[0];
  if (!rock) return;
  // hidden behind the rock (from the camera), then out at its edge
  const hide = { x: rock.x + 0.35, z: rock.z - (rock.r - 0.5) },
    peek = { x: rock.x + 0.3, z: rock.z - (rock.r + 0.2) },
    from = { x: peek.x - 1.8, y: 0.62, z: peek.z + 0.5 },
    to = { x: peek.x - 1.45, y: 0.52, z: peek.z + 0.38 },
    out = Math.atan2(peek.x - hide.x, peek.z - hide.z),
    look = Math.atan2(to.x - peek.x, to.z - peek.z);
  w.cineSpots.monkey = {
    x: peek.x,
    z: peek.z,
    cam: {
      from,
      to,
      lookFrom: { x: peek.x, y: 0.3, z: peek.z + 0.25 },
      lookTo: { x: peek.x, y: 0.4, z: peek.z },
    },
  };
  const g = makeMonkey(w);
  g.visible = false;
  dressMonkey(g);
  if (!template) loadMonkey()?.then?.(() => dressMonkey(g, w));
  w.updaters.push((time, dt) => {
    const k = w.cinematic,
      on = k?.kind === "monkey";
    g.visible = on;
    if (!on) return;
    const s = Math.min(1, (k.inShot || 0) / 0.55),
      e = s * s * (3 - 2 * s);
    g.position.set(hide.x + (peek.x - hide.x) * e, 0, hide.z + (peek.z - hide.z) * e);
    let turn = look - out;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    g.rotation.y = out + turn * e;
    const u = g.userData;
    play(u, s < 1 ? "walk" : "idle", s < 1 ? 1.2 : 1);
    u.mixer?.update(dt);
    if (!u.ready) u.stand.position.y = s < 1 ? Math.abs(Math.sin(time * 9)) * 0.04 : 0;
  });
}
function syncMonkeys(w, sim, time, dt, ctx) {
  const list = sim?.onsen?.monkeys || [],
    seen = new Set(),
    motion = w.reducedMotion?.matches ? 0 : 1;
  for (const m of list) {
    if (m.stage === "gone") continue;
    seen.add(m.id);
    let g = ctx.monkeys.get(m.id);
    if (!g) {
      g = ctx.monkeyPool.pop();
      if (!g) {
        g = makeMonkey(w);
        ctx.dressing = true; // (one more than were made ahead: dressed like the others, below)
      }
      wakeMonkey(g);
      ctx.monkeys.set(m.id, g);
    }
    const u = g.userData;
    let y = 0,
      clip = "idle",
      rate = 1;
    if (m.stage === "approach") {
      clip = "walk";
      rate = MONKEY.walk / MONKEY_WALK;
    } else if (m.stage === "flee") {
      clip = "run";
      rate = MONKEY.run / MONKEY_RUN;
    } else if (m.stage === "hop") {
      clip = "hop";
      y = -Math.sin(Math.min(1, m.hopT) * Math.PI * 0.5) * 0.4;
    } else if (m.stage === "soak") {
      clip = "soak";
      // Up to its chin in the hot water, bobbing a little.
      y = WATER - 0.01 - CHIN * MONKEY_SCALE + Math.sin(time * 1.3 + m.id) * 0.012 * motion;
    }
    g.position.set(m.x, y, m.z);
    g.rotation.y = m.angle || 0;
    const a = play(u, clip, rate);
    if (a && clip === "hop") a.time = Math.min(1, m.hopT || 0) * a.getClip().duration;
    u.mixer?.update(dt);
    // The stand-in: a trot on all fours, sitting down low in the water.
    if (!u.ready) {
      const s = u.stand;
      s.position.y =
        m.stage === "soak" ? -0.22 : Math.abs(Math.sin(time * (clip === "run" ? 16 : 8))) * 0.04 * motion;
      s.rotation.x = m.stage === "soak" ? -0.6 : 0;
    }
    // A wake of steam and ripples round one in the water.
    if (m.stage === "soak" && motion && Math.random() < dt * 0.8)
      w.splash(m.x, WATER, m.z, 1, true, 0xe8ffff);
  }
  for (const [id, g] of ctx.monkeys)
    if (!seen.has(id)) {
      parkMonkey(g);
      ctx.monkeyPool.push(g);
      ctx.monkeys.delete(id);
    }
  // A model that came after the venue was built: one monkey a frame takes it, the ones already out first (26 December 2026: one that
  // came out of the forest before its model stayed a figure of balls until it left), each shown when it is ready (`w.prepare`).
  if (ctx.dressing && template) {
    let g = null;
    for (const out of ctx.monkeys.values())
      if (!out.userData.model) {
        g = out;
        break;
      }
    g ||= ctx.monkeyPool.find((x) => !x.userData.model);
    if (g) dressMonkey(g, w);
    else ctx.dressing = false;
  }
}
