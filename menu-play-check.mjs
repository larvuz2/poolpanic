// The main menu's stage answers a click (2 January 2027: dist/scene/menu-play.mjs, menu-coach-play.mjs, menu-fx.mjs and
// dist/menu-tap.mjs). Without a browser: the stage is built as the game builds it, with stand-ins for the models (the coach,
// the guests, the palms and the corner's things, each where the game puts it), and it is tapped where things stand on screens
// of four shapes. Every reaction starts, ends by itself and leaves every position, turn and uniform as it was; START and a
// return to the menu clear them; nothing is tapped through a button or an open window.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// A canvas that takes any drawing and does nothing (the stage draws a few of its own textures).
const anything = () =>
  new Proxy(function () {}, {
    get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : anything()),
    apply: () => anything(),
    set: () => true,
  });
globalThis.document ??= { createElement: () => ({ getContext: () => anything() }) };

const { THREE } = await import("./dist/scene/kit.mjs");
const { MenuStage, STAGE, GUESTS } = await import("./dist/scene/menu-stage.mjs");
const { HANDS, SIGN } = await import("./dist/scene/menu-play.mjs");
const { at, FLAGS } = await import("./dist/scene/menu-hall.mjs");
const { FLY, SWAT, FLIGHT } = await import("./dist/scene/menu-coach-play.mjs");
const { installMenuTap } = await import("./dist/menu-tap.mjs");
const { PoolWorld } = await import("./dist/scene.mjs");

// ---- the stand-ins --------------------------------------------------------------------------------------------------
function coachTemplate(withSwat) {
  const scene = new THREE.Group(),
    bone = (name, y, parent) => {
      const b = new THREE.Bone();
      b.name = name;
      b.position.y = y;
      parent.add(b);
      return b;
    };
  const spine = bone("Spine02", 0.9, scene),
    neck = bone("neck", 0.2, spine),
    head = bone("Head", 0.1, neck);
  bone("head_end", 0.42, head);
  const clip = (name, length) => new THREE.AnimationClip(name, length, []);
  const clips = {};
  for (const [name, length] of [
    ["IdleScan", 4],
    ["IdleScratch", 2.5],
    ["Walk", 1],
    ["Run", 0.7],
    ["Startle", 1.2],
    ...(withSwat ? [["SwatFly", 3.6]] : []),
  ])
    clips[name] = clip(name, length);
  return { scene, clips, clone: (s) => s.clone(true) };
}
const guestTemplate = () => {
  const scene = new THREE.Group();
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.4, 0.3), new THREE.MeshBasicMaterial()));
  const clips = {};
  for (const name of ["IdleScan", "IdleScratch", "Walk", "WaitWatch", "WaitWarmUp"])
    clips[name] = new THREE.AnimationClip(name, 2, []);
  return { scene, clips, clone: (s) => s.clone(true) };
};
function build({ swat = true } = {}) {
  const stage = new MenuStage();
  const texture = () => new THREE.Texture();
  stage.surfaces = Object.fromEntries(
    ["travertine", "coping", "brick_navy", "brick_green", "brick_cream"].map((n) => [
      n,
      { map: texture(), normal: texture() },
    ]),
  );
  stage.build(texture());
  stage.addCoach(coachTemplate(swat));
  // the palms and the corner's things, where menu-things.mjs puts them
  const thing = (w, h, d, x, y, z) => {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()));
    group.userData.span = new THREE.Vector3(w, h, d);
    group.position.set(x, y, z);
    stage.scene.add(group);
    return group;
  };
  for (const [px, turn] of [
    [582, 0.25],
    [1472, -0.5],
  ])
    stage.palms.push({
      x: at(px, 1080, 0.32)[0],
      z: 0.32,
      turn,
      uniforms: { uPush: { value: new THREE.Vector2() }, uAge: { value: 0 }, uAmp: { value: 0 } },
    });
  stage.ring = thing(0.14, 0.8, 0.8, -5.44, 2.72, 1.35);
  stage.bucket = thing(0.55, 0.5, 0.42, -4.98, 0.25, 0.55);
  stage.mop = thing(0.5, 1.55, 0.5, -4.62, 0.755, 0.36);
  stage.mop.rotation.set(-0.16, 0, 0.1);
  stage.towels = [
    [0.82, 1.92],
    [0.95, 2.45],
    [0.74, 2.98],
  ].map(([length, z]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, length, 0.34), new THREE.MeshBasicMaterial());
    m.position.set(-5.46, 2.1 - length / 2, z);
    stage.scene.add(m);
    return m;
  });
  return stage;
}
const { MenuPlay } = await import("./dist/scene/menu-play.mjs");
async function ready(options) {
  const stage = build(options);
  stage.ready = true;
  stage.toys = new MenuPlay(stage, { HALL: STAGE.HALL });
  const template = guestTemplate();
  for (const spec of GUESTS) stage.addGuest(spec, template);
  return stage;
}
// (nobody moves of their own accord while we look)
function still(stage) {
  for (const g of stage.guests) g.wait = 1e9;
  const c = stage.coach;
  c.plan = [];
  c.step = { kind: "stand", time: 1e9 };
  c.wait = 1e9;
}
function standAt(stage, x) {
  const c = stage.coach;
  c.x = x;
  c.z = STAGE.PACE.z;
  c.root.position.set(x, 0, c.z);
}
function screen(stage, width, height) {
  stage.slide = width > 900 && width / height > 1.25 ? 0.13 : 0;
  stage.frame(width, height);
}
const project = (stage, p) => new THREE.Vector3(...p).project(stage.camera);
const run = (stage, seconds, dt = 1 / 60) => {
  for (let t = 0; t < seconds; t += dt) stage.update(dt);
};
const settle = (stage) => {
  let t = 0;
  while (stage.toys.busy && t < 30) {
    stage.update(1 / 60);
    t += 1 / 60;
  }
  assert.ok(!stage.toys.busy, "every reaction ends by itself");
  return t;
};
// Everything a reaction may touch, as numbers.
function snapshot(stage) {
  const out = [];
  stage.scene.traverse((o) => {
    // (the coach paces; the clock's hands tick on; the rest must stand where it stood)
    for (let p = o; p; p = p.parent) if (p === stage.coach.root) return;
    if (Object.values(stage.hands).includes(o)) return;
    out.push(o.visible, ...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray());
  });
  const s = stage.shared,
    w = stage.waterMaterial.uniforms;
  out.push(...s.uWave.value.toArray(), s.uSignGone.value, w.uRips.value);
  for (const p of stage.palms) out.push(p.uniforms.uAge.value, p.uniforms.uAmp.value);
  return out.map((v) => (typeof v === "number" ? Math.round(v * 1e6) / 1e6 + 0 : v));
}

// ---- where things are ------------------------------------------------------------------------------------------------
const flag = FLAGS[3];
const PLACES = (stage) => {
  const [palm, palm2] = stage.palms,
    bead = stage.ropeBeads.find((b) => b.z > 4.6 && b.x === 0);
  return [
    ["palm", [palm.x, 1.5, palm.z]],
    ["palm", [palm2.x, 1.5, palm2.z]],
    ["water", [1, STAGE.HALL.water, 5]],
    ["rope", [bead.x, STAGE.HALL.water + 0.07, bead.z]],
    ["mop", [stage.mop.position.x, stage.mop.position.y, stage.mop.position.z]],
    ["bucket", stage.bucket.position.toArray()],
    ["ring", stage.ring.position.toArray()],
    ["towel", stage.towels[1].position.toArray()],
    ["clock", at(1448, 545, 0.1)],
    ["bunting", at((flag[0] + flag[2] + flag[4]) / 3, (flag[1] + flag[3] + flag[5]) / 3, 0.15)],
    ["sign", at((SIGN.x0 + SIGN.x1) / 2, (SIGN.y0 + SIGN.y1) / 2, 0.07)],
    ["doors", at(900, 700, 0.04)],
    ["window", at(290, 450, 0)],
    ["window", at(1780, 450, 0)],
    ["window", at(960, 250, 0)],
    ["deck", [1.4, 0, 2.2]],
    ["tile", at(620, 300, 0)],
    ["tile", [-STAGE.HALL.half, 2.4, 3.6]],
  ];
};
const SCREENS = [
  [1280, 720],
  [1920, 1080],
  [2560, 1080],
  [390, 844],
];

const stage = await ready();

// 1) Every name is hit where it stands, on every shape of screen (a narrow one does not show the hall's far corners).
for (const [width, height] of SCREENS) {
  screen(stage, width, height);
  still(stage);
  standAt(stage, 3.6);
  const seen = new Set(),
    off = [];
  for (const [name, place] of PLACES(stage)) {
    const p = project(stage, place);
    if (Math.abs(p.x) > 0.99 || Math.abs(p.y) > 0.99) {
      off.push(name);
      continue;
    }
    assert.equal(stage.hover(p.x, p.y), name, `${name} at ${width}×${height}`);
    seen.add(name);
  }
  standAt(stage, -0.8);
  stage.coach.root.updateMatrixWorld(true);
  const p = project(stage, [-0.8, 1.0, STAGE.PACE.z]);
  assert.equal(stage.hover(p.x, p.y), "coach", `the coach at ${width}×${height}`);
  if (width > height) assert.deepEqual(off, [], `nothing off a ${width}×${height} screen`);
  else
    for (const name of ["palm", "water", "clock", "doors", "sign", "deck"]) assert.ok(seen.has(name), name);
}
assert.equal(stage.hover(0, 5), null, "nothing off the screen");
for (const name of ["coach", "palm", "water", "mop", "clock", "doors"]) assert.ok(HANDS.has(name));
assert.ok(!HANDS.has("deck") && !HANDS.has("tile"), "no hand over what is nearly the whole picture");

// 2) Every reaction starts, ends by itself, and leaves the stage exactly as it was.
screen(stage, 1920, 1080);
still(stage);
standAt(stage, 3.6);
const sounds = [];
const options = { sound: (name) => sounds.push(name) };
const tap = (name, place, more = {}) => {
  const p = project(stage, place);
  assert.equal(stage.tap(p.x, p.y, { ...options, ...more }), name, "tapped " + name);
};
run(stage, 0.5);
for (const calm of [false, true])
  for (const [name, place] of PLACES(stage)) {
    still(stage);
    standAt(stage, 3.6);
    const before = snapshot(stage);
    tap(name, place, { calm });
    assert.ok(stage.toys.busy, name + " starts something");
    let moved = false;
    for (let i = 0; i < 40; i++) {
      stage.update(1 / 60);
      const now = snapshot(stage);
      moved ||= now.length !== before.length || now.some((v, k) => v !== before[k]);
    }
    // (the rope's floats are instances, the clock's hands and a stroll are the stage's own: not in the numbers)
    if (!["rope", "clock", "deck"].includes(name)) assert.ok(moved, name + " moves something");
    assert.ok(settle(stage) < 16, name + " is over in good time");
    assert.deepEqual(snapshot(stage), before, name + " leaves everything as it was");
  }
assert.equal(stage.toys.spin, null, "the clock's hands are back on the time");
for (const name of [
  "cloth",
  "plop",
  "mop",
  "slide",
  "bucket",
  "clock",
  "ding",
  "knock",
  "birds",
  "tile",
  "rustle",
])
  assert.ok(sounds.includes(name), "a sound for " + name);

// 3) The coach: the fly, the start, the look, and the fly again; one at a time; the deck does not drag him off meanwhile.
for (const withSwat of [true, false]) {
  const s = withSwat ? stage : await ready({ swat: false });
  screen(s, 1920, 1080);
  still(s);
  standAt(s, -0.8);
  s.coach.root.updateMatrixWorld(true);
  const head = s.coach.root.getObjectByName("Head"),
    rest = head.quaternion.toArray(),
    me = () => {
      s.coach.root.updateMatrixWorld(true);
      const p = project(s, [s.coach.x, 1.0, s.coach.z]);
      return s.tap(p.x, p.y, options);
    };
  s.toys.coach.next = 0;
  for (const kind of ["fly", "startle", "wry", "fly"]) {
    assert.equal(me(), "coach");
    assert.equal(s.toys.coach.act?.kind, kind);
    run(s, 0.4);
    me();
    assert.equal(s.toys.coach.act.kind, kind, "a click during one does no harm");
    const deck = project(s, [1.4, 0, 2.2]);
    s.tap(deck.x, deck.y, options);
    assert.equal(s.coach.act, s.toys.coach, "the deck does not drag him off");
    let turned = false,
      flew = false;
    let t = 0;
    while (s.toys.coach.act && t < 12) {
      s.update(1 / 60);
      turned ||= head.quaternion.toArray().some((v, i) => Math.abs(v - rest[i]) > 0.02);
      flew ||= s.toys.coach.fly.group.visible;
      t += 1 / 60;
    }
    assert.ok(!s.toys.coach.act && s.coach.act === null, kind + " ends by itself");
    assert.equal(flew, kind === "fly");
    if (kind !== "startle") assert.ok(turned, kind + " moves his head");
    assert.deepEqual(head.quaternion.toArray(), rest, kind + " leaves his head as the clip has it");
    assert.ok(!s.toys.coach.fly.group.visible && !s.toys.coach.fly.dashes.visible);
    settle(s);
  }
}
assert.ok(sounds.includes("fly") && sounds.includes("clap") && sounds.includes("startle"));
// the fly is gone from each hand a tenth of a second before it gets there, and ends on his cap
for (const hand of SWAT.hands)
  assert.ok(
    FLIGHT.some(([t]) => Math.abs(t - (hand - 0.1)) < 1e-9),
    "past the hand at " + hand,
  );
assert.ok(
  FLY.swat + SWAT.length < FLY.land && FLY.land < FLY.leave && FLY.leave < FLY.shake && FLY.shake < FLY.end,
);

// 4) START in the middle of anything: the doors play as ever, and coming back everything is as it was.
for (const [name, place] of [...PLACES(stage), ["coach", null]]) {
  still(stage);
  standAt(stage, place ? 3.6 : -0.8);
  stage.coach.root.updateMatrixWorld(true);
  const before = snapshot(stage);
  tap(name, place || [-0.8, 1.0, STAGE.PACE.z]);
  run(stage, 0.5);
  let began = false;
  assert.ok(stage.openDoors({ then: () => (began = true) }), "the doors open during " + name);
  assert.equal(stage.coach.act ?? null, null, "he lets go of what he was at");
  assert.ok(!stage.toys.coach.fly.group.visible, "no fly at the doors");
  run(stage, 9);
  assert.ok(began, "the shift begins after " + name);
  const p = project(stage, [1, STAGE.HALL.water, 5]);
  stage.tap(p.x, p.y, options);
  assert.ok(
    !stage.toys.running("doors") && stage.toys.ripples === 0,
    "nothing answers while the doors are open",
  );
  stage.reset();
  assert.ok(!stage.toys.busy);
  for (const g of stage.guests) g.wait = 1e9;
  stage.update(1 / 60);
  assert.deepEqual(snapshot(stage), before, "a reset after START during " + name);
  screen(stage, 1920, 1080);
}

// 5) Ten taps in a row anywhere, and everything at once.
still(stage);
standAt(stage, -0.8);
for (let i = 0; i < 300; i++) {
  stage.tap(Math.random() * 2 - 1, Math.random() * 2 - 1, { ...options, calm: i % 7 === 0 });
  if (i % 10 === 9) run(stage, 0.3);
}
for (const [, place] of PLACES(stage)) {
  const p = project(stage, place);
  stage.tap(p.x, p.y, options);
}
run(stage, 1);
settle(stage);
// (the mop, clicked again as it lies, hops back up sooner than it would by itself)
still(stage);
standAt(stage, 3.6);
const mop = PLACES(stage).find(([n]) => n === "mop")[1],
  upright = stage.mop.quaternion.toArray();
tap("mop", mop);
run(stage, 2);
assert.ok(
  stage.mop.quaternion.toArray().some((v, i) => Math.abs(v - upright[i]) > 0.2),
  "the mop lies down",
);
const lying = new THREE.Vector3(0, 0.75, 0).applyQuaternion(stage.mop.quaternion);
assert.ok(Math.abs(lying.y) < 0.12, "flat on the deck");
tap("mop", stage.mop.position.toArray());
assert.ok(settle(stage) < 1, "up again at once");
assert.deepEqual(stage.mop.quaternion.toArray(), upright);

// 6) The page: a click or a tap on the stage, never through a button or an open window; the hand over what answers.
{
  const listeners = {},
    classes = new Set(),
    taps = [];
  let dialog = null,
    up = true;
  const page = {
    addEventListener: (type, fn) => (listeners[type] = fn),
    querySelector: () => dialog,
    body: { classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) } },
  };
  const fake = { tap: (x, y) => taps.push([x, y]), hover: (x) => (x < 0 ? "coach" : "deck") };
  const frames = [];
  installMenuTap({
    stage: () => fake,
    canvas: () => ({ getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 100 }) }),
    active: () => up,
    calm: () => false,
    audio: {},
    page,
    frame: (f) => frames.push(f),
  });
  const on = (x, y, button = false) => ({
    clientX: x,
    clientY: y,
    button: 0,
    pointerType: "mouse",
    target: { closest: () => (button ? {} : null) },
  });
  listeners.pointerdown(on(50, 25));
  assert.deepEqual(taps, [[-0.5, 0.5]], "the place as the camera has it");
  listeners.pointerdown(on(50, 25, true));
  dialog = {};
  listeners.pointerdown(on(50, 25));
  dialog = null;
  up = false;
  listeners.pointerdown(on(50, 25));
  up = true;
  listeners.pointerdown({ ...on(50, 25), button: 2 });
  assert.equal(
    taps.length,
    1,
    "not through a button or a window, nor when the menu is not up, nor a right click",
  );
  listeners.pointermove(on(40, 25));
  listeners.pointermove(on(30, 25));
  assert.equal(frames.length, 1, "one hover a frame");
  frames.pop()();
  assert.ok(classes.has("menu-hand"));
  listeners.pointermove(on(160, 25));
  frames.pop()();
  assert.ok(!classes.has("menu-hand"), "an arrow over the deck");
  listeners.pointermove(on(30, 25, true));
  assert.equal(frames.length, 0);
  // (the canvas's own cursor is the hidden pool's, scene.mjs bindInput: the menu's has to win over it)
  const css = readFileSync("dist/style.css", "utf8");
  assert.match(css, /body\.menu\.stage #world canvas \{\s*cursor: inherit !important;/);
}

// 6b) The pool that stands unseen behind the stage takes no mouse: a click on the menu once also clicked whatever of that pool was
// under it, and a message about it covered the logo.
{
  const on = {},
    seen = [];
  const had = globalThis.window;
  globalThis.window = { addEventListener() {} };
  const canvas = {
    style: {},
    addEventListener: (type, fn) => (on[type] ||= []).push(fn),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 100 }),
  };
  const pool = {
    renderer: { domElement: canvas },
    viewMode: "overview",
    clickables: [],
    raycaster: { setFromCamera() {}, intersectObjects: () => (seen.push("ray"), []) },
    pointer: { set() {} },
    hand: {
      down: () => void seen.push("down"),
      move: () => void seen.push("move"),
      up: () => void seen.push("up"),
      pick: () => null,
      cancel() {},
    },
    pickAt: () => seen.push("pick"),
    zoomBy: () => seen.push("zoom"),
  };
  PoolWorld.prototype.bindInput.call(pool);
  if (had) globalThis.window = had;
  else delete globalThis.window;
  const e = { clientX: 50, clientY: 25, button: 0, pointerType: "mouse", deltaY: 1, preventDefault() {} },
    mouse = () => {
      for (const type of ["pointermove", "pointerdown", "pointerup", "wheel"])
        for (const fn of on[type]) fn(e);
      return seen.splice(0);
    };
  pool.unseen = () => true;
  assert.deepEqual(mouse(), [], "behind the menu's stage the pool hears nothing");
  pool.unseen = () => false;
  assert.deepEqual(mouse(), ["move", "ray", "down", "up", "pick", "zoom"], "and in a shift it does");
  assert.match(readFileSync("dist/app.mjs", "utf8"), /world\.unseen = \(\) => mode === "menu" && menuDrawn;/);
}

// 7) At rest it does nothing, and nothing is left of it once the stage goes.
assert.ok(!stage.toys.busy);
for (const m of [
  stage.toys.birds,
  stage.toys.dropMesh,
  stage.toys.ringMesh,
  stage.toys.leaf,
  stage.toys.glint.group,
])
  assert.equal(m.visible, false, "nothing of the play is drawn at rest");
stage.dispose();
assert.equal(stage.toys, null);
assert.equal(stage.disposables.length, 0);
assert.equal(stage.tap(0, 0), null);

console.log(
  "Menu play checks passed: everything on the stage is hit where it stands on four screens, each reaction (the fly, the mop, " +
    "the sign and the rest) ends by itself and leaves the stage as it was, START clears them, nothing is tapped through a window, and the pool behind the stage hears no mouse.",
);
