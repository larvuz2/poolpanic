// Coach Cam: a physical first-person view. The camera sits at the coach's eyes and the coach's own body is
// hidden. The coach's two arms (scene/arms.mjs: modelled, skinned, finger-jointed, since the art pass of 25
// December 2026; simple shapes stand in until they have loaded, and with ?nomodels) and whatever the coach is
// carrying are drawn in a second pass with their own,
// narrower field of view, so the hands read clearly without stretching the pool. The hands hang off springs
// behind the camera: they trail turns, bounce with each step, drop on jumps, squash on landings, reach for
// whatever the coach grabs and flail on a slip, while the camera itself only bobs gently.
// Pure view code: it reads simulation state and never changes it (the app mirrors `yaw` into the coach).
import { THREE } from "./kit.mjs";
import { fishObject } from "./props.mjs";
import { carriedModel } from "./prop-models.mjs";
import { ArmView, POSES, loadArms, whenArms } from "./arms.mjs";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DEG = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);

export const COACH_CAM = {
  hfov: 92, // horizontal field of view in degrees at 16:9; the wheel adjusts it within `hfovRange`
  hfovRange: [80, 105],
  vfov: [50, 78], // vertical limits so phones and ultrawide screens stay comfortable
  viewmodelFov: 56, // the hands' own vertical field of view
  eye: 1.52, // eye height above the coach's feet
  swimEye: 0.4, // above the swimming coach's origin (just clear of the water)
  kneel: 0.62, // how far the eyes drop while bandaging someone on the deck
  pitch: [-80 * DEG, 80 * DEG],
  startPitch: -9 * DEG,
  sensitivity: 0.0023, // radians per mouse pixel
  touchSensitivity: 0.0045,
  keyTurn: 2.4, // radians per second with ← / →
  bob: 0.016, // walking head bob in metres; hands move 2–4× more
  runBob: 0.03,
  landing: 0.9, // downward velocity kick on landing (≈ 3 cm dip)
};

// Where the hands are, in view space (camera at the origin looking down −Z): `p` the wrist, `f` the way the fingers point, `b`
// the way the back of the hand faces, all written for the left hand (the right is its mirror), `pose` the fingers (arms.mjs
// POSES), `e` where the elbow lies from the wrist. At rest the arms come in from the lower corners with the sleeves showing, the
// hands easy and not alike, the middle of the screen left clear.
const at = (p, f, b, pose, e) => ({ p, f, b, pose, e });
export const HAND_POSES = {
  rest: at([-0.335, -0.204, -0.62], [0.2, 0.36, -0.91], [0.2, 0.58, 0.79], "relaxed"),
  restOther: at([-0.34, -0.204, -0.61], [0.12, 0.33, -0.94], [0.1, 0.64, 0.76], "relaxed2"),
  run: at([-0.265, -0.205, -0.55], [0.16, 0.4, -0.9], [-0.96, 0.26, 0.1], "run"),
  air: at([-0.29, -0.18, -0.57], [0.1, 0.42, -0.9], [-0.55, 0.8, 0.22], "open"),
  calm: at([-0.19, -0.13, -0.6], [0.12, 0.9, -0.42], [0, 0.42, 0.9], "soft", [-0.1, -0.3, 0.2]),
  heal: at([-0.14, -0.175, -0.52], [0.45, -0.1, -0.88], [-0.25, 0.95, -0.15], "pinch"),
  press: at([-0.15, -0.155, -0.54], [0.22, -0.05, -0.97], [-0.1, 1, -0.05], "press"),
  lever: at([-0.14, -0.1, -0.6], [0.1, 0.7, -0.7], [-0.6, 0.45, 0.65], "grab"),
  high5: at([-0.23, -0.09, -0.58], [-0.08, 1, -0.2], [0, 0.18, 1], "high5", [-0.12, -0.3, 0.22]),
  dive: at([-0.07, -0.13, -0.62], [0.05, 0.05, -1], [-0.3, 0.95, 0], "flat"),
  climb: at([-0.28, -0.24, -0.5], [0.18, 0.12, -0.98], [-0.05, 1, 0.1], "flat"),
  flail: at([-0.32, -0.08, -0.55], [-0.28, 0.95, -0.12], [0.1, 0.2, 1], "spread", [-0.05, -0.3, 0.22]),
  ice: at([-0.36, -0.14, -0.57], [-0.3, 0.45, -0.84], [-0.3, 0.9, 0.35], "spread"),
  haul: at([-0.15, -0.22, -0.58], [0.15, -0.3, -0.94], [-0.85, 0.5, 0], "grab"),
  shoo: at([-0.22, -0.13, -0.57], [0.05, 0.75, -0.66], [0, 0.5, 0.87], "open", [-0.1, -0.3, 0.2]),
  point: at([-0.17, -0.16, -0.57], [0.25, 0.3, -0.92], [-0.75, 0.65, 0], "point"),
  whistle: at([-0.1, -0.15, -0.38], [0.72, 0.52, -0.45], [-0.3, 0.3, 0.9], "whistle", [-0.2, -0.25, 0.15]),
  card: at([-0.21, -0.1, -0.58], [0.12, 1, -0.18], [0.1, -0.05, 1], "pinch", [-0.1, -0.3, 0.2]),
  wrist: at([-0.28, -0.26, -0.54], [0.2, 0.3, -0.93], [-0.7, 0.7, 0.1], "relaxed2"), // (the free hand while the other carries)
};
// (from the wrist to the elbow, for the left: back toward the player, a little down and out)
const ELBOW = [0.006, -0.04, 0.277];
// The crawl, for the left hand, round one stroke (u from 0 to 1): the reach, the catch, the pull with the palm facing back, the
// hand out low beside the hip, and the way back over the water.
const STROKE = [
  [0.0, [-0.15, -0.12, -0.7], [0.15, 0.02, -1], [0, 1, 0.12]],
  [0.2, [-0.18, -0.19, -0.64], [0.1, -0.48, -0.87], [0, 0.87, -0.48]],
  [0.45, [-0.26, -0.27, -0.51], [0.05, -0.85, -0.52], [-0.15, 0.5, -0.85]],
  [0.62, [-0.39, -0.3, -0.44], [-0.1, -0.5, -0.86], [-0.7, 0.62, -0.3]],
  [0.82, [-0.38, -0.13, -0.55], [0.22, -0.2, -0.95], [-0.5, 0.84, 0.2]],
];
export const STROKE_SECONDS = 1.35;
// A Catmull-Rom place on a closed run of keys.
function spline(out, u, k) {
  const n = STROKE.length;
  let i = n - 1;
  while (i > 0 && STROKE[i][0] > u) i--;
  const t0 = STROKE[i][0],
    t1 = i + 1 < n ? STROKE[i + 1][0] : 1,
    t = (u - t0) / (t1 - t0),
    a = STROKE[(i + n - 1) % n][k],
    b = STROKE[i][k],
    c = STROKE[(i + 1) % n][k],
    d = STROKE[(i + 2) % n][k];
  for (let j = 0; j < 3; j++)
    out.setComponent(
      j,
      0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t),
    );
  return out;
}
// The two hands on a pole: the way the fingers point, the back of the hand, the elbow from the wrist.
const GRIP_RIGHT = { f: [-0.55, -0.1, -0.83], b: [0.7, 0.66, -0.26], e: [0.11, -0.13, 0.24] },
  GRIP_LEFT = { f: [0.72, -0.02, -0.69], b: [-0.3, 0.92, -0.25], e: [-0.17, -0.14, 0.19] };
// Where a handle or a box sits in a hand (toward the thumb, out of the back of the hand, toward the elbow).
const PALM = [0, -0.038, -0.078];

// How each item sits in the hands. `hand`: the holding (right) hand, written as the left (mirrored).
// `grip`: the item's handle, in its own frame (tools/art/arms/bench.mjs `items` draws each on a grid), which is put in the palm
// (`depth` metres further in, the half thickness of what the fingers wrap round); `rot`, `scale`; `hang` lets it swing from the
// handle; a `ring` is held in both hands round its tube. A `pole` is held in both hands a forearm apart and runs from the right
// hand, near the chest (`from`), away forward toward `aim`; `tail` and `head` are its ends in its own frame, `back` how much of
// it sticks out behind the right hand.
export const HOLDS = {
  fins: {
    hand: at([-0.23, -0.18, -0.56], [0.45, 0.3, -0.84], [-0.9, 0.42, 0.1], "handle"),
    grip: [0.095, 0.17, 0.02],
    depth: 0.012,
    rot: [0.2, 0.5, 0.15],
    scale: 0.55,
    hang: 0.6,
  },
  tube: {
    hand: at([-0.26, -0.19, -0.58], [0.35, 0.35, -0.87], [-0.95, 0.3, 0.1], "handle"),
    grip: [-0.02, 0.2, 0.25],
    depth: 0.02,
    rot: [0.1, 0.45, 0.25],
    scale: 0.42,
    hang: 0.25,
  },
  chlorine: {
    hand: at([-0.27, -0.13, -0.6], [0.45, 0.1, -0.89], [-0.55, 0.83, 0], "handle"),
    grip: [0.13, 0.27, 0.05],
    rot: [0.08, 0.3, 0],
    scale: 0.42,
    hang: 0.7,
    heavy: true,
  },
  relief: {
    hand: at([-0.23, -0.18, -0.54], [0.3, 0.3, -0.9], [-0.99, 0.1, 0.05], "handle"),
    grip: [0, -0.03, 0],
    depth: 0.024,
    rot: [0.12, 0, -0.1],
    scale: 0.34,
  },
  goggles: {
    hand: at([-0.22, -0.16, -0.54], [0.4, 0.35, -0.85], [-0.6, 0.75, 0.25], "pinch"),
    grip: [0.03, 0.02, 0.19],
    rot: [0.55, 0.3, -0.25],
    scale: 0.42,
    hang: 0.9,
  },
  treats: {
    hand: at([-0.25, -0.19, -0.54], [0.35, 0.3, -0.89], [-0.99, 0.12, 0.05], "cradle"),
    grip: [0.11, -0.02, 0],
    depth: 0.024,
    rot: [0.05, -0.3, 0],
    scale: 0.32,
  },
  medkit: {
    hand: at([-0.26, -0.15, -0.58], [0.45, 0.05, -0.89], [-0.6, 0.8, 0], "handle"),
    grip: [0, 0.27, 0],
    rot: [0.05, -0.45, 0],
    scale: 0.36,
    hang: 0.6,
    heavy: true,
  },
  flashlight: {
    hand: at([-0.22, -0.17, -0.54], [0.3, 0.2, -0.93], [-0.92, 0.4, 0], "handle"),
    grip: [0, 0, -0.02],
    depth: 0.008,
    rot: [0.08, Math.PI, 0],
    scale: 0.5,
  },
  hammer: {
    hand: at([-0.24, -0.18, -0.54], [0.3, 0.1, -0.95], [-0.97, 0.25, 0], "handle"),
    grip: [0, 0.08, 0],
    rot: [-0.45, 0.25, -0.12],
    scale: 0.55,
  },
  tray: {
    hand: at([-0.27, -0.22, -0.52], [0.12, 0.06, -0.99], [0.05, -1, 0], "platter"),
    grip: [0.04, -0.015, 0.04],
    depth: 0.012,
    rot: [0.14, 0, 0],
    scale: 0.55,
  },
  lifering: {
    ring: { centre: [0, -0.168, -0.65], radius: 0.154, tube: 0.044, tip: -0.5, angle: 197 },
    rot: [-0.55, 0, 0],
    scale: 0.335,
  },
  skimmer: {
    pole: true,
    from: [0.2, -0.2, -0.5],
    aim: [-0.2, -0.3, -1.4],
    tail: [0, 0.18, 0.05],
    head: [0, 0.17, 2.7],
    back: 0.04,
    scale: 0.4,
  },
  mop: { pole: true, mop: true, from: [0.2, -0.17, -0.5], aim: [-0.24, -0.5, -1.16], scale: 0.42 },
  fishnet: {
    pole: true,
    from: [0.2, -0.2, -0.5],
    aim: [-0.2, -0.31, -1.4],
    tail: [0, 0.12, 0.38],
    head: [0, 0.11, -1.9],
    back: 0.05,
    scale: 0.42,
    // With the fish in the net, the hoop comes right up to the coach's face.
    loaded: { aim: [-0.05, -0.16, -1.0], back: 0.5 },
  },
};

// The stand-in's colours, until the arms have loaded and with ?nomodels.
const STAND_IN = {
  waters: { skin: 0xd58e4d, sleeve: 0xf4f1ea, band: 0xd7352c, k: 1 },
  brooks: { skin: 0xe8a46c, sleeve: 0x1c2c5a, band: 0xf1efe8, k: 1.12 },
  rivers: { skin: 0xb4713c, sleeve: 0xf3d23a, band: 0x14a7ad, k: 0.9 },
  storm: { skin: 0xc89059, sleeve: 0x1b1d1f, band: 0x9be33a, k: 1.1 },
  fontaine: { skin: 0x9d6238, sleeve: 0x6a3fbf, band: 0x7fe3c3, k: 0.95 },
  marsh: { skin: 0xdf9150, sleeve: 0x2f6a45, band: 0xf0832e, k: 1.15 },
};

// The coach's whistle (seen only between his fingers, as he blows it): the classic pea whistle's side, rounded, in chrome, on
// a loop of red cord.
function whistleObject() {
  const g = new THREE.Group(),
    side = new THREE.Shape();
  side.moveTo(-0.03, 0.011);
  side.lineTo(0.004, 0.0165);
  side.absarc(0.012, 0, 0.0185, Math.PI * 0.65, -Math.PI * 0.82, true);
  side.lineTo(-0.03, 0);
  side.closePath();
  const body = new THREE.ExtrudeGeometry(side, {
    depth: 0.016,
    bevelEnabled: true,
    bevelSize: 0.0028,
    bevelThickness: 0.0028,
    bevelSegments: 3,
    curveSegments: 18,
  });
  body.translate(0, 0, -0.008);
  const chrome = new THREE.MeshStandardMaterial({ color: 0xdfe4e8, metalness: 0.92, roughness: 0.22 });
  const cord = new THREE.MeshStandardMaterial({ color: 0xc52b25, roughness: 0.8 });
  g.add(new THREE.Mesh(body, chrome));
  const eye = new THREE.Mesh(new THREE.TorusGeometry(0.006, 0.0018, 8, 16), chrome);
  eye.position.set(0.032, 0.008, 0);
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0022, 8, 40), cord);
  loop.position.set(0.05, -0.016, 0);
  loop.rotation.set(0.5, 0, -0.5);
  g.add(eye, loop);
  g.visible = false;
  return g;
}

// One mesh of the mop cut in two, in the mop's own frame: the head (its foot at the origin) and the handle (from the joint at
// the origin straight up +y).
const JOINT = 0.36,
  mopCuts = new WeakMap();
function cutMop(mesh) {
  let cut = mopCuts.get(mesh.geometry);
  if (cut) return cut;
  const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  source.applyMatrix4(mesh.matrixWorld);
  const at = source.attributes.position,
    heads = [],
    handles = [],
    tip = new THREE.Vector3(0, JOINT, 0);
  for (let i = 0; i < at.count; i += 3) {
    const y = (at.getY(i) + at.getY(i + 1) + at.getY(i + 2)) / 3;
    (y < JOINT ? heads : handles).push(i, i + 1, i + 2);
    for (let k = i; k < i + 3; k++) if (at.getY(k) > tip.y) tip.fromBufferAttribute(at, k);
  }
  const take = (list) => {
    if (!list.length) return null;
    const g = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(source.attributes)) {
      const size = attribute.itemSize,
        data = new Float32Array(list.length * size);
      list.forEach((from, to) => {
        for (let c = 0; c < size; c++) data[to * size + c] = attribute.getComponent(from, c);
      });
      g.setAttribute(name, new THREE.BufferAttribute(data, size));
    }
    return g;
  };
  const head = take(heads),
    handle = take(handles),
    // (the handle leans in the model: set upright from the joint)
    axis = tip.clone().setY(tip.y - JOINT),
    length = axis.length();
  if (handle) {
    handle.translate(0, -JOINT, 0);
    handle.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(axis.normalize(), UP));
  }
  source.dispose();
  cut = { head, handle, length };
  mopCuts.set(mesh.geometry, cut);
  return cut;
}

function springVector(state, target, k, damping, dt) {
  // Semi-implicit Euler in small steps: stable at any frame rate.
  const steps = Math.max(1, Math.ceil(dt / (1 / 120))),
    h = dt / steps;
  for (let i = 0; i < steps; i++) {
    state.v.x += ((target.x - state.p.x) * k - state.v.x * damping) * h;
    state.v.y += ((target.y - state.p.y) * k - state.v.y * damping) * h;
    state.v.z += ((target.z - state.p.z) * k - state.v.z * damping) * h;
    state.p.addScaledVector(state.v, h);
  }
}
function springNumber(state, target, k, damping, dt) {
  const steps = Math.max(1, Math.ceil(dt / (1 / 120))),
    h = dt / steps;
  for (let i = 0; i < steps; i++) {
    state.v += ((target - state.x) * k - state.v * damping) * h;
    state.x += state.v * h;
  }
}

export class CoachCam {
  constructor(w) {
    this.w = w;
    this.yaw = Math.PI / 2;
    this.pitch = COACH_CAM.startPitch;
    this.hfov = COACH_CAM.hfov;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(COACH_CAM.viewmodelFov, 1, 0.01, 12);
    this.hemi = new THREE.HemisphereLight(0xfff4e6, 0x7a6450, 1.25);
    this.key = new THREE.DirectionalLight(0xfff0d8, 1.9);
    this.key.position.set(0.9, 1.5, 0.35);
    this.torch = new THREE.PointLight(0xfff1c8, 0, 1.6, 1.5);
    this.scene.add(this.hemi, this.key, this.torch);
    this.arms = [this.buildArm(-1), this.buildArm(1)];
    this.views = null; // the modelled arms (arms.mjs), when they have come
    this.dress("waters");
    this.item = new THREE.Group();
    this.scene.add(this.item);
    this.pea = whistleObject();
    this.scene.add(this.pea);
    this.card = w.box(0.085, 0.12, 0.006, 0xe23b2e, 0, 0, 0, 0.008, this.scene);
    this.card.visible = false;
    const state = () => ({ p: new THREE.Vector3(), v: new THREE.Vector3() });
    this.hands = [state(), state()];
    this.aim = [0, 1].map(() => ({ f: state(), b: state() }));
    // what each hand is asked to do this frame (kept, never made anew)
    this.goals = [0, 1].map(() => ({
      p: new THREE.Vector3(),
      f: new THREE.Vector3(),
      b: new THREE.Vector3(),
      e: new THREE.Vector3(),
      pose: "relaxed",
    }));
    this.bend = [state(), state()]; // where each elbow lies from its wrist
    this.along = new THREE.Vector3();
    this.tailAt = new THREE.Vector3();
    this.lineAt = new THREE.Vector3();
    this.upAt = new THREE.Vector3();
    this.fromQ = new THREE.Quaternion();
    this.restHands();
    this.elbow = new THREE.Vector3();
    this.forward = new THREE.Vector3();
    this.back = new THREE.Vector3();
    this.standQ = new THREE.Quaternion();
    this.standM = new THREE.Matrix4();
    this.spot = new THREE.Vector3();
    this.spot2 = new THREE.Vector3();
    this.spot3 = new THREE.Vector3();
    this.whistleT = 0;
    this.wetness = 0;
    this.swing = { p: new THREE.Vector3(), v: new THREE.Vector3() }; // held item pendulum
    this.palmAt = new THREE.Vector3();
    this.itemEuler = new THREE.Euler();
    this.loadedNet = { ...HOLDS.fishnet, ...HOLDS.fishnet.loaded };
    this.sway = { p: new THREE.Vector3(), v: new THREE.Vector3() }; // turn/jump lag of both hands
    this.bob = { phase: 0, amount: { x: 0, v: 0 } };
    this.land = { x: 0, v: 0 };
    this.tilt = { x: 0, v: 0 }; // pitch kick (slips)
    this.roll = { x: 0, v: 0 };
    this.crouch = { x: 0, v: 0 };
    this.fovKick = { x: 0, v: 0 };
    this.reachT = 1;
    this.reachTo = new THREE.Vector3(0.1, -0.16, -0.95);
    this.cardT = 0;
    this.flail = 0;
    this.lastYaw = this.yaw;
    this.lastPitch = this.pitch;
    this.lastLanding = 0;
    this.lastSlip = 0;
    this.itemKind = undefined;
    this.shake = new THREE.Vector3();
    // Ways of drawing the hands that the crash hunt compares (tuning.mjs): how they crashed an iPad's Safari is
    // still being narrowed down.
    this.tune = w.tune;
    this.inline = null;
    this.order = 0;
    if (this.tune?.has("handsnotorch")) this.torch.removeFromParent();
    if (this.tune?.has("handsbasic")) this.plain(this.scene);
    if (this.tune?.has("handsnodepth")) this.unsorted(this.scene);
    if (this.tune?.has("handsinline")) this.attachInline();
    else if (!this.tune?.has("handsbasic") && !this.tune?.has("handsnodepth")) {
      this.takeArms = () => this.useArmModels();
      whenArms(this.armLook, this.takeArms);
    }
  }
  // The arms of the coach this machine's player plays, fetched as soon as the shift shows who that is (not when they are
  // first looked through), so that nobody ever sees another coach's arms.
  want(look) {
    if (look === this.wanted || this.tune?.has("nomodels")) return;
    this.wanted = look;
    if (look !== "waters") loadArms(look); // (Coach Waters' load behind the menu, app.mjs)
  }
  dropViews() {
    for (const [i, view] of this.views.entries()) {
      view.group.removeFromParent();
      view.skin.dispose();
      for (const m of Object.values(this.arms[i])) if (m.isObject3D) m.visible = true;
    }
    this.views = null;
  }
  // The coach's modelled arms in the stand-ins' place (or in another coach's, when the coach changes).
  useArmModels() {
    const look = this.armLook;
    if (this.views?.[0].look === look) return;
    if (this.views) this.dropViews();
    this.views = [new ArmView(-1, look), new ArmView(1, look)];
    for (const [i, view] of this.views.entries()) {
      this.scene.add(view.group);
      for (const m of Object.values(this.arms[i])) if (m.isObject3D) m.visible = false;
    }
  }
  restHands() {
    for (const [i, h] of this.hands.entries()) {
      const s = i ? -1 : 1,
        r = i ? HAND_POSES.restOther : HAND_POSES.rest;
      this.bend[i].p.set(ELBOW[0] * s, ELBOW[1], ELBOW[2]);
      this.bend[i].v.set(0, 0, 0);
      h.p.set(r.p[0] * s, r.p[1], r.p[2]);
      h.v.set(0, 0, 0);
      this.aim[i].f.p.set(r.f[0] * s, r.f[1], r.f[2]);
      this.aim[i].b.p.set(r.b[0] * s, r.b[1], r.b[2]);
      this.aim[i].f.v.set(0, 0, 0);
      this.aim[i].b.v.set(0, 0, 0);
    }
  }
  // ?handsbasic: flat unlit colours instead of lit materials.
  plain(root) {
    root.traverse((o) => {
      if (!o.isMesh || o.material.isMeshBasicMaterial) return;
      o.material = new THREE.MeshBasicMaterial({
        color: o.material.color?.clone() ?? 0xffffff,
        wireframe: !!o.material.wireframe,
        transparent: !!o.material.transparent,
        opacity: o.material.opacity ?? 1,
      });
    });
  }
  // ?handsnodepth: no depth clear before the hands, so they cannot depth-test against the room (a different
  // projection). They get materials of their own that ignore depth, drawn in a fixed order instead.
  unsorted(root) {
    root.traverse((o) => {
      if (!o.isMesh || o.userData.unsorted) return;
      o.userData.unsorted = true;
      o.material = o.material.clone();
      o.material.depthTest = false;
      o.material.depthWrite = false;
      o.renderOrder = 1000 + this.order++;
    });
  }
  // ?handsinline: the hands become children of the room's own camera and are drawn in the room's own pass: the
  // same picture as the second pass (see fitInline), but no second render, no depth clear and no lights of their own.
  attachInline() {
    const w = this.w;
    this.inline = new THREE.Group();
    this.inline.name = "hands-inline";
    for (const child of [...this.scene.children]) if (!child.isLight) this.inline.add(child);
    this.inline.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = false;
        o.frustumCulled = false;
      }
    });
    for (const old of [...w.camera.children]) if (old.name === "hands-inline") w.camera.remove(old);
    w.camera.add(this.inline);
    if (w.camera.parent !== w.scene) w.scene.add(w.camera);
  }
  // The room's camera has its own field of view and the hands a narrower one of their own. Scaling the hands by s
  // about the camera keeps the picture and pulls them 1/s nearer, so nothing in the room can poke through them; the
  // extra factor on x and y turns the room camera's field of view into the hands' own.
  fitInline() {
    const main = Math.tan((this.w.camera.fov * DEG) / 2),
      own = Math.tan((this.camera.fov * DEG) / 2),
      s = 0.4,
      k = main / own;
    this.inline.scale.set(s * k, s * k, s);
  }

  // ------------------------------------------------------------------------------------------------------
  // Look controls.
  reset(sim) {
    const c = sim.coach;
    // Face the middle of the pool from wherever the coach starts.
    this.yaw = Math.atan2(-c.x, -c.z * 0.25);
    this.pitch = COACH_CAM.startPitch;
    this.lastYaw = this.yaw;
    this.lastPitch = this.pitch;
    this.restHands();
    this.wetness = 0;
  }
  // Settings' mouse sensitivity (`lookScale`, 1 = as made) and Invert Y apply to every look.
  look(dx, dy, sensitivity = COACH_CAM.sensitivity) {
    const k = sensitivity * (this.lookScale ?? 1);
    this.yaw -= dx * k;
    this.pitch = clamp(this.pitch - dy * k * (this.invertY ? -1 : 1), COACH_CAM.pitch[0], COACH_CAM.pitch[1]);
  }
  turn(axis, dt) {
    if (axis) this.yaw -= axis * COACH_CAM.keyTurn * dt;
  }
  adjustFov(delta) {
    this.hfov = clamp(this.hfov + delta, COACH_CAM.hfovRange[0], COACH_CAM.hfovRange[1]);
  }
  // Movement input (x = strafe right, z = back) turned into world X/Z for the current view.
  movement(x, z) {
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    return { x: s * -z - c * x, z: c * -z + s * x };
  }
  verticalFov(aspect) {
    const v = 2 * Math.atan(Math.tan((this.hfov * DEG) / 2) / aspect);
    return clamp(v / DEG, COACH_CAM.vfov[0], COACH_CAM.vfov[1]);
  }

  // ------------------------------------------------------------------------------------------------------
  // Model: the coach's own arm: a bare forearm in his skin, a towelling sweatband at the wrist in his shirt's trim, a short sleeve
  // at the elbow's end (what shows at the screen's edge), and a chunky hand. Its three materials are the camera's own (`dress`
  // sets them for the coach who looks through it), so nothing is shared with the world's cached ones.
  buildArm(side) {
    const mats = (this.armMats ||= {
        skin: new THREE.MeshStandardMaterial({ color: STAND_IN.waters.skin, roughness: 0.62 }),
        sleeve: new THREE.MeshStandardMaterial({ color: STAND_IN.waters.sleeve, roughness: 0.7 }),
        band: new THREE.MeshStandardMaterial({ color: STAND_IN.waters.band, roughness: 0.95 }),
      }),
      { skin, sleeve, band } = mats;
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.046, 1, 14).rotateX(Math.PI / 2), skin);
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.06, 14).rotateX(Math.PI / 2),
      band,
    );
    // (the short sleeve's cylinder, and its edge: the band's own geometry, flattened and wider)
    const wrist = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.084, 0.12, 14).rotateX(Math.PI / 2),
      sleeve,
    );
    const edge = new THREE.Mesh(cuff.geometry, band);
    edge.scale.set(1.55, 1.55, 0.4);
    // A chunky cartoon hand: rounded palm, four curled fingers and a thumb. Local −Z points along the
    // fingers, +Y is the back of the hand.
    const hand = new THREE.Group();
    const palm = this.w.box(0.1, 0.042, 0.104, skin, 0, 0, 0, 0.02, hand);
    const fingers = [-0.034, -0.0115, 0.0115, 0.034].map((x, i) => {
      const f = this.w.box(
        0.021,
        0.028,
        0.07,
        skin,
        x,
        -0.006,
        -0.078 + Math.abs(i - 1.5) * 0.006,
        0.0105,
        hand,
      );
      f.rotation.x = -0.42;
      return f;
    });
    const thumb = this.w.box(0.026, 0.028, 0.058, skin, -side * 0.058, -0.01, -0.018, 0.012, hand);
    thumb.rotation.set(-0.2, side * 0.62, -side * 0.25);
    this.scene.add(fore, cuff, wrist, edge, hand);
    for (const m of [fore, cuff, wrist, edge, palm, thumb, ...fingers]) {
      m.frustumCulled = false;
      m.castShadow = false;
    }
    return { side, fore, cuff, wrist, edge, hand };
  }
  // The arms of the coach who plays (ARM_LOOKS, by his id): his skin, his shirt, the trim of its sleeves, and how stout his arms
  // are. Set when the coach changes (never in a frame otherwise), colours only: no new material, no new geometry.
  dress(look) {
    const k = STAND_IN[look] || STAND_IN.waters;
    this.armLook = look;
    const m = this.armMats;
    m.skin.color.setHex(k.skin);
    m.sleeve.color.setHex(k.sleeve);
    m.band.color.setHex(k.band);
    this.armK = k.k;
    // Another coach than the one the arms were made for: the simple hands, in their colours, until their own have come.
    if (this.views && this.views[0].look !== look) this.dropViews();
    if (this.takeArms) {
      this.want(look);
      whenArms(look, this.takeArms);
    }
  }
  // Place a forearm between its (off-screen) elbow and the hand.
  placeArm(arm, elbow, handPos, handTurn) {
    const dir = new THREE.Vector3().subVectors(handPos, elbow),
      length = dir.length();
    dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir),
      k = this.armK || 1;
    // The bare forearm from the elbow to the hand, the sweatband just behind the wrist, the short sleeve at the elbow's end.
    arm.fore.position.copy(elbow).addScaledVector(dir, (length - 0.01) / 2);
    arm.fore.quaternion.copy(q);
    arm.fore.scale.set(k, k, Math.max(0.05, length - 0.01));
    arm.cuff.position.copy(handPos).addScaledVector(dir, -0.075);
    arm.cuff.quaternion.copy(q);
    arm.cuff.scale.set(k, k, 1);
    arm.wrist.position.copy(elbow).addScaledVector(dir, 0.06);
    arm.wrist.quaternion.copy(q);
    arm.wrist.scale.set(k, k, 1);
    arm.edge.position.copy(elbow).addScaledVector(dir, 0.125);
    arm.edge.quaternion.copy(q);
    arm.edge.scale.set(1.55 * k, 1.55 * k, 0.4);
    arm.hand.position.copy(handPos);
    arm.hand.quaternion.copy(handTurn);
  }

  // ------------------------------------------------------------------------------------------------------
  // Events from the game: reaches, red cards, landings and slips.
  react(type, data = {}) {
    if (["pickup", "handoff", "helped", "healed", "scooped", "waste-bin", "prevented"].includes(type)) {
      this.reachT = 0;
      this.reachTo.copy(this.toView(data.to || data, 0.6) || new THREE.Vector3(0.08, -0.14, -0.92));
    } else if (type === "whistle") this.whistleT = 0.8;
    else if (type === "red-card") {
      this.cardT = 0.9;
      this.reachT = 0.35;
    } else if (type === "jump") this.sway.v.y -= 0.9;
    else if (type === "coach-slip") this.flail = 0.75;
  }
  // A world point as a clamped reach target in view space, or null when it is behind the coach.
  toView(point, height) {
    const cam = this.w.camera;
    if (!point || !Number.isFinite(point.x) || !cam) return null;
    const local = new THREE.Vector3(point.x, height, point.z).applyMatrix4(cam.matrixWorldInverse);
    if (local.z > -0.2) return null;
    local.normalize().multiplyScalar(0.92);
    local.x = clamp(local.x, -0.2, 0.34);
    local.y = clamp(local.y, -0.3, 0.05);
    return local;
  }

  // ------------------------------------------------------------------------------------------------------
  // Per-frame: move the world camera to the coach's eyes and pose the hands.
  update(sim, time, dt) {
    const w = this.w,
      c = sim.coach,
      cam = w.camera,
      reduced = w.reducedMotion.matches,
      motion = reduced ? 0 : 1;
    dt = Math.min(dt, 0.1);
    if ((c.look || "waters") !== this.armLook) this.dress(c.look || "waters");
    const speed = c.swimming ? 0 : Math.hypot(c.vx || 0, c.vz || 0),
      dash = c.dashTime > 0,
      air = (c.y || 0) > 0.03 && !c.swimming && !c.waterTransition;
    // Head bob follows the footsteps; calmer than the hands.
    this.bob.phase += speed * dt * 2.6;
    springNumber(this.bob.amount, air ? 0 : clamp(speed / 5, 0, 1), 40, 12, dt);
    const amp = (dash ? COACH_CAM.runBob : COACH_CAM.bob) * this.bob.amount.x * motion;
    const bobY = Math.abs(Math.sin(this.bob.phase)) * amp,
      bobX = Math.sin(this.bob.phase) * amp * 0.55;
    if (c.landing > this.lastLanding + 0.05 && !c.swimming) {
      this.land.v -= COACH_CAM.landing * motion;
      this.sway.v.y -= 1.4 * motion;
    }
    this.lastLanding = c.landing;
    springNumber(this.land, 0, 150, 15, dt);
    // Slips tip the view back toward the sky for a moment.
    if (c.slipTime > 0 && this.lastSlip === 0) this.react("coach-slip");
    this.lastSlip = c.slipTime;
    springNumber(this.tilt, c.slipTime > 0 ? 0.42 * motion : 0, 60, 11, dt);
    springNumber(this.roll, c.slipTime > 0 ? 0.12 * motion : 0, 60, 11, dt);
    const healing = c.busy?.kind === "heal";
    springNumber(this.crouch, healing ? COACH_CAM.kneel : 0, 50, 13, dt);
    springNumber(this.fovKick, dash ? 5 * motion : 0, 60, 12, dt);
    // Eye position: standing, swimming, or somewhere along a dive / climb.
    const q = c.waterTransition,
      prone = c.swimming ? 1 : q ? (q.kind === "dive" ? Math.min(1, q.t * 1.6) : 1 - q.t) : 0;
    const eye = COACH_CAM.eye + (COACH_CAM.swimEye - COACH_CAM.eye) * prone;
    const waterBob = c.swimming ? Math.sin(time * 2.4) * 0.025 * motion : 0;
    const fx = Math.sin(this.yaw),
      fz = Math.cos(this.yaw);
    w.shake = w.shake || 0;
    const shake = w.shake > 0 && !reduced ? w.shake * 0.12 : 0;
    this.shake.set(
      Math.sin(time * 61) * shake,
      Math.sin(time * 47) * shake * 0.6,
      Math.cos(time * 53) * shake,
    );
    cam.position.set(
      c.x + fx * 0.12 - fz * bobX + this.shake.x,
      (c.below ? c.ground || 0 : 0) +
        (c.y || 0) +
        eye +
        bobY +
        this.land.x -
        this.crouch.x +
        waterBob +
        this.shake.y,
      c.z + fz * 0.12 + fx * bobX + this.shake.z,
    );
    cam.rotation.set(this.pitch + this.tilt.x, this.yaw + Math.PI, this.roll.x, "YXZ");
    // (On the rolling cruise ship the coach's eyes roll with the deck: scene/cruise.mjs turns the scene, and the horizon tips.)
    if (w.scene.rotation.x) {
      cam.position.applyMatrix4(w.scene.matrix);
      cam.quaternion.premultiply(w.scene.quaternion);
    }
    const fov = this.verticalFov(cam.aspect) + this.fovKick.x;
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld(true);
    this.poseHands(sim, time, dt, { speed, dash, air, motion, healing });
    this.lighting(sim, time);
  }

  // A hand's goal from a HAND_POSES entry (mirrored for the right), moved by (dx, dy, dz) as the left would be.
  goal(i, entry, dx = 0, dy = 0, dz = 0) {
    const g = this.goals[i],
      s = i ? -1 : 1;
    g.p.set((entry.p[0] + dx) * s, entry.p[1] + dy, entry.p[2] + dz);
    g.f.set(entry.f[0] * s, entry.f[1], entry.f[2]);
    g.b.set(entry.b[0] * s, entry.b[1], entry.b[2]);
    g.pose = entry.pose;
    const e = entry.e || ELBOW;
    g.e.set(e[0] * s, e[1], e[2]);
    return g;
  }
  holdFor(kind) {
    // (a tube is what "fins" are on the river and at the waves)
    return HOLDS[kind === "fins" && (this.w.venue?.river || this.w.venue?.waves) ? "tube" : kind];
  }
  // A hand round a bar: its palm at `palm`, its thumb along `along`, its back toward (bx, by, bz).
  round(i, palm, along, bx, by, bz, depth = 0) {
    const g = this.goals[i];
    g.b.set(bx, by, bz);
    g.b.addScaledVector(along, -g.b.dot(along)).normalize();
    if (i) g.f.crossVectors(along, g.b);
    else g.f.crossVectors(g.b, along);
    g.p
      .copy(palm)
      .addScaledVector(g.f, -0.078)
      .addScaledVector(g.b, 0.038 + depth);
    g.pose = "handle";
    g.e.set(i ? 0.14 : -0.14, -0.16, 0.26);
  }
  // Both hands on a long handle, a forearm apart, the pole running from the right away forward: each palm on it, the arms
  // coming up from below as a mop is really held.
  holdPole(place, time, motion, mopping) {
    const sweep = mopping ? Math.sin(time * 7) * motion : 0;
    const from = this.spot.fromArray(place.from);
    from.x += sweep * 0.035;
    const along = this.along.fromArray(place.aim);
    along.x += sweep * 0.2;
    along.sub(from).normalize();
    for (let i = 1; i >= 0; i--) {
      const g = this.goals[i],
        grip = i ? GRIP_RIGHT : GRIP_LEFT,
        palm = i ? from : this.spot2.copy(from).addScaledVector(along, 0.22);
      g.f.fromArray(grip.f).normalize();
      g.b.fromArray(grip.b);
      g.b.addScaledVector(g.f, -g.b.dot(g.f)).normalize();
      g.p.copy(palm).addScaledVector(g.f, -0.062).addScaledVector(g.b, 0.032);
      g.pose = "handle";
      g.e.fromArray(grip.e);
    }
  }
  // Both hands round a ring's tube, at about eight and four o'clock.
  holdRing(ring, forward) {
    const tip = this.itemEuler.set(ring.tip, 0, 0);
    for (let i = 0; i < 2; i++) {
      const angle = (i ? 540 - ring.angle : ring.angle) * DEG,
        out = this.spot2.set(Math.cos(angle), Math.sin(angle), 0).applyEuler(tip),
        palm = this.spot.fromArray(ring.centre).addScaledVector(out, ring.radius);
      palm.z -= forward;
      // the hand on the near side of the tube, from below, its fingers up over it
      const g = this.goals[i],
        side = i ? 1 : -1;
      g.f.set(-side * 0.25, 0.86, -0.45).normalize();
      g.b.set(side * 0.62, -0.05, 0.78);
      g.b.addScaledVector(g.f, -g.b.dot(g.f)).normalize();
      palm.z += ring.tube * 0.9;
      g.p.copy(palm).addScaledVector(g.f, -0.062).addScaledVector(g.b, 0.024);
      g.pose = "handle";
      g.e.set(side * 0.13, -0.17, 0.24);
    }
  }
  poseHands(sim, time, dt, { speed, dash, air, motion, healing }) {
    const c = sim.coach,
      hold = this.holdFor(c.carry),
      H = HAND_POSES;
    // Turning and looking leave the hands behind for a beat.
    const dyaw = Math.atan2(Math.sin(this.yaw - this.lastYaw), Math.cos(this.yaw - this.lastYaw)),
      dpitch = this.pitch - this.lastPitch;
    this.lastYaw = this.yaw;
    this.lastPitch = this.pitch;
    // The camera turns at once; the hands keep part of their place in the world and spring after it.
    const lag = 0.4 * motion;
    for (const h of this.hands) {
      h.p.x += clamp(dyaw, -0.5, 0.5) * Math.abs(h.p.z) * lag;
      h.p.y -= clamp(dpitch, -0.5, 0.5) * Math.abs(h.p.z) * lag;
    }
    const vy = c.vy || 0;
    const airOffset = air ? (vy > 0 ? -0.07 : 0.055) : 0;
    springVector(this.sway, this.spot.set(0, airOffset * motion, 0), 70, 8, dt);
    this.sway.p.clampLength(0, 0.2);

    const walk = clamp(speed / 5, 0, 1.3) * motion,
      step = this.bob.phase,
      running = dash || walk > 0.62;
    // At ease (each hand breathing and drifting on its own), walking (a small swing), or running (loose fists, the forearms
    // coming up from the corners in turn).
    for (let i = 0; i < 2; i++) {
      const swing = Math.sin(step + (i ? 0 : Math.PI)) * walk,
        breathe = Math.sin(time * 1.5 + i * 1.9) * motion,
        drift = Math.sin(time * 0.53 + i * 2.7) * motion;
      if (running) {
        const k = dash ? 1.35 : 1,
          lift = Math.max(0, swing) * 0.075 * k + Math.min(0, swing) * 0.02,
          g = this.goal(i, H.run, -swing * 0.03 * k, lift, -swing * 0.085 * k);
        // (the wrist loose: the hand trails the forearm)
        g.f.y -= Math.cos(step + (i ? 0 : Math.PI)) * 0.28 * walk;
      } else {
        const g = this.goal(
          i,
          air ? H.air : i ? H.restOther : H.rest,
          drift * 0.004 - walk * 0.006,
          breathe * 0.0045 + Math.abs(Math.sin(step)) * 0.02 * walk + swing * 0.016,
          Math.sin(time * 0.9 + i) * 0.004 * motion + swing * 0.045,
        );
        g.b.x += drift * 0.07 * (i ? -1 : 1);
      }
    }
    // Carried items: one hand holds it, or both for rings and poles.
    if (hold) {
      const bounce = Math.abs(Math.sin(step)) * 0.016 * walk - (hold.heavy ? 0.012 : 0);
      if (hold.pole) {
        const place = c.carry === "fishnet" && c.netLoaded ? this.loadedNet : hold;
        this.holdPole(place, time, motion, c.busy?.kind === "mop");
      } else if (hold.ring) this.holdRing(hold.ring, c.swimming ? 0.09 : 0);
      else {
        this.goal(1, hold.hand, 0, bounce, 0);
        const free = Math.abs(Math.sin(step)) * 0.03 * walk;
        this.goal(0, H.wrist, 0, Math.sin(time * 1.5) * 0.004 + free, Math.sin(step) * 0.03 * walk);
      }
      if (hold.pole || hold.ring) for (let i = 0; i < 2; i++) this.goals[i].p.y += bounce;
    }
    // Contextual poses.
    const busy = c.busy?.kind;
    if (healing) {
      // Kneeling and bandaging: both hands low and busy, winding round.
      const t = time * 7;
      this.goal(0, H.heal, Math.sin(t) * 0.035, Math.cos(t) * 0.012, 0);
      this.goal(1, H.heal, Math.cos(t) * 0.05, Math.sin(t) * 0.035, Math.cos(t * 0.5) * 0.02);
    } else if (c.massaging) {
      // The massage: the hands pressing in turn.
      for (let i = 0; i < 2; i++) {
        const press = Math.max(0, Math.sin(time * 8 + i * Math.PI));
        this.goal(i, H.press, 0, -press * 0.055 * motion, -press * 0.02);
      }
    } else if (busy === "breaker") {
      this.goal(1, H.lever, 0, Math.sin(time * 11) * 0.05, 0);
    } else if (busy === "haul" || busy === "help-out") {
      const t = Math.sin(time * 6) * motion;
      for (let i = 0; i < 2; i++) this.goal(i, H.haul, 0, t * 0.035, t * 0.05);
    } else if (busy === "shoo") {
      for (let i = 0; i < 2; i++) this.goal(i, H.shoo, Math.sin(time * 13 + i) * 0.05 * motion, 0, 0);
    } else if (busy === "coach") {
      this.goal(1, H.point, Math.sin(time * 4) * 0.015, Math.sin(time * 6) * 0.025 * motion, 0);
    } else if (busy === "tidy" || busy === "straighten" || busy === "check") {
      const t = time * 6;
      for (let i = 0; i < 2; i++)
        this.goal(i, H.haul, Math.sin(t + i * 2) * 0.03, Math.cos(t + i) * 0.03, 0.03);
    } else if (c.hammering) {
      const t = Math.pow(Math.max(0, Math.sin(time * 9)), 3) * motion;
      this.goals[1].p.y += t * 0.07;
      this.goals[1].f.y += t * 0.7;
    } else if (c.calming) {
      // Calming Karen down: both palms out in front, patting the air up and down.
      const pat = Math.sin(time * 5.5) * motion;
      for (let i = 0; i < 2; i++) this.goal(i, H.calm, 0, pat * 0.06, pat * 0.015);
    }
    if (c.highTen > 0)
      for (let i = 0; i < 2; i++) this.goal(i, H.high5, 0, Math.sin(time * 9 + i * 0.7) * 0.012 * motion, 0);
    if (c.onIce && c.sliding && !hold)
      for (let i = 0; i < 2; i++) this.goal(i, H.ice, 0, Math.sin(time * 7 + i * 2) * 0.035 * motion, 0);
    if (c.swimming && !hold?.ring) {
      // The crawl, or one-armed while the other hand holds what is carried.
      for (let i = 0; i < 2; i++) {
        if (hold && i) continue;
        const u = (time / STROKE_SECONDS + i * 0.5) % 1,
          s = i ? -1 : 1,
          g = this.goals[i];
        spline(g.p, u, 1);
        spline(g.f, u, 2);
        spline(g.b, u, 3);
        g.p.x *= s;
        g.f.x *= s;
        g.b.x *= s;
        g.pose = "paddle";
        g.e.set(-0.12 * s, -0.08, 0.3);
      }
      if (hold) this.goals[1].p.y -= 0.04;
    } else if (!c.swimming && c.waterTransition?.kind === "dive") {
      for (let i = 0; i < 2; i++) this.goal(i, H.dive);
    } else if (!c.swimming && c.waterTransition) {
      for (let i = 0; i < 2; i++) this.goal(i, H.climb);
    }
    // The whistle to the lips.
    if (this.whistleT > 0) {
      this.whistleT = Math.max(0, this.whistleT - dt);
      this.goal(1, H.whistle, 0, Math.sin(time * 40) * 0.003 * motion, 0);
    }
    // Reaching for something just grabbed or handed over: the hand opens on the way out and closes there.
    if (this.reachT < 1) {
      this.reachT = Math.min(1, this.reachT + dt / 0.42);
      const k = Math.sin(this.reachT * Math.PI);
      const g = this.goals[1];
      this.spot.copy(this.reachTo);
      this.spot.z += 0.12; // (the wrist stops short of what the fingers reach)
      g.p.lerp(this.spot, k * (hold ? 0.45 : 0.85));
      if (!hold) g.pose = this.reachT < 0.45 ? "open" : "grab";
    }
    if (this.cardT > 0) {
      this.cardT = Math.max(0, this.cardT - dt);
      this.goal(1, H.card);
    }
    // Slips: both hands fly up into view, fingers spread.
    if (this.flail > 0) {
      this.flail = Math.max(0, this.flail - dt);
      const f = Math.min(1, this.flail * 3) * motion;
      for (let i = 0; i < 2; i++) {
        const g = this.goals[i],
          s = i ? -1 : 1,
          r = H.flail,
          x = r.p[0] * s + Math.sin(time * 21 + i * 2) * 0.05,
          y = r.p[1] + Math.cos(time * 17 + i * 2) * 0.04;
        g.p.lerp(this.spot.set(x, y, r.p[2]), f);
        g.f.lerp(this.spot.set(r.f[0] * s, r.f[1], r.f[2]), f);
        g.b.lerp(this.spot.set(r.b[0] * s, r.b[1], r.b[2]), f);
        g.e.lerp(this.spot.set(r.e[0] * s, r.e[1], r.e[2]), f);
        if (f > 0.3) g.pose = "spread";
      }
    }
    // Springs with a little overshoot: the hands settle a beat after the camera, and bounce as a cartoon's do.
    const fast = c.swimming || running,
      stiffness = hold?.heavy ? 90 : fast ? 230 : 160,
      damping = hold?.heavy ? 12 : fast ? 22 : 14.5;
    // (wet from a swim, and drying)
    this.wetness = c.swimming || c.waterTransition ? 1 : Math.max(0, this.wetness - dt / 14);
    for (let i = 0; i < 2; i++) {
      const g = this.goals[i],
        h = this.hands[i],
        aim = this.aim[i];
      springVector(h, g.p.add(this.sway.p), stiffness, damping, dt);
      springVector(aim.f, g.f.normalize(), 140, 17, dt);
      springVector(aim.b, g.b.normalize(), 140, 17, dt);
      springVector(this.bend[i], g.e, 80, 16, dt);
      this.forward.copy(aim.f.p).normalize();
      this.back.copy(aim.b.p).normalize();
      this.elbow.copy(h.p).add(this.bend[i].p);
      if (this.views) {
        const view = this.views[i];
        // (a hand thrown forward stretches a little, one pulled up short squashes)
        const push = h.v.dot(this.forward) * 0.11 + (air ? vy * 0.012 : 0);
        view.place(h.p, this.forward, this.back, this.elbow, hold ? 0 : clamp(push, -0.09, 0.14) * motion);
        this.fingersFor(view, i, g.pose, time, motion);
        view.step(dt, g.pose === "handle" ? 420 : 240, this.flail > 0 ? 9 * motion : 0, time);
        view.wet(this.wetness);
      } else {
        this.standBasis(this.forward, this.back);
        this.spot.copy(h.p).addScaledVector(this.forward, 0.07);
        this.placeArm(this.arms[i], this.elbow, this.spot, this.standQ);
      }
    }
    this.pea.visible = this.whistleT > 0 && !!this.views;
    if (this.pea.visible) {
      // (between the tips of the thumb and the first finger)
      const { thumb3, index3 } = this.views[1].bones;
      thumb3.getWorldPosition(this.pea.position).add(index3.getWorldPosition(this.spot)).multiplyScalar(0.5);
      this.pea.position.x -= 0.016;
      this.pea.position.y += 0.012;
      this.pea.position.z += 0.028; // (on the near side of the fingers, where it is seen)
      this.pea.rotation.set(0.1, -1.15, 0.12);
    }
    this.card.visible = this.cardT > 0;
    if (this.card.visible) {
      this.palm(1, this.card.position).add(this.spot.set(0, 0.085, -0.02));
      this.card.rotation.set(0, -0.2, 0.08);
    }
    this.poseItem(sim, time, dt, hold, motion);
  }
  // What the fingers are asked to do: the pose, and at ease their own small life (one finger moving now and then, a slow curl
  // and release every few seconds, the two hands never together).
  fingersFor(view, i, name, time, motion) {
    const pose = (typeof name === "string" ? POSES[name] : name) || POSES.relaxed,
      to = view.target,
      easy = (name === "relaxed" || name === "relaxed2") && motion;
    let wave = 0,
      finger = -1,
      flick = 0;
    if (easy) {
      const t = time + i * 2.9;
      wave = Math.pow(Math.max(0, Math.sin((t * Math.PI * 2) / 6.5)), 6) * 16;
      const beat = Math.floor(t / 2.1);
      finger = (beat * 7 + i * 3) % 5;
      const bump = Math.sin(clamp((t / 2.1 - beat) * 2.6, 0, 1) * Math.PI);
      flick = bump * bump * ((beat * 13) % 3 ? 13 : 0);
    }
    for (let k = 0; k < to.length; k++) {
      const at = k >> 2,
        joint = k & 3;
      let a = pose[k];
      if (easy && joint < 3 && !(at === 4 && joint < 2)) {
        // (the curl runs from the little finger to the first, a beat apart)
        a += wave * (at === 4 ? 0.4 : 0.55 + at * 0.15) + Math.sin(time * 1.5 + at * 0.8 + i * 2) * 1.6;
        if (at === finger) a += flick;
      }
      to[k] = a;
    }
  }
  // The turn of a hand whose fingers point along f with its back toward b, into standQ.
  standBasis(f, b) {
    const z = this.spot.copy(f).negate(),
      y = this.spot2.copy(b).addScaledVector(z, -b.dot(z)).normalize(),
      x = this.spot3.crossVectors(y, z);
    this.standQ.setFromRotationMatrix(this.standM.makeBasis(x, y, z));
  }
  // The middle of a hand's palm in view space, where a handle lies.
  palm(i, out, depth = 0) {
    if (this.views) return this.views[i].point(this.palmAt.set(PALM[0], PALM[1] - depth, PALM[2]), out);
    return out.copy(this.aim[i].f.p).normalize().multiplyScalar(0.075).add(this.hands[i].p);
  }

  poseItem(sim, time, dt, hold, motion) {
    const c = sim.coach,
      kind = c.carry;
    if (kind !== this.itemKind) {
      this.item.clear();
      this.itemKind = kind;
      let model = null;
      if (kind === "fishnet") model = this.fishNetView();
      else if (kind === "mop") model = this.mopView();
      else if (kind) model = this.w.carryObject(kind, true);
      if (model) {
        model.traverse((m) => {
          if (m.isMesh) {
            m.castShadow = false;
            m.frustumCulled = false;
          }
        });
        if (this.tune?.has("handsbasic")) this.plain(model);
        if (this.tune?.has("handsnodepth")) this.unsorted(model);
        if (this.inline)
          model.traverse((m) => {
            if (m.isMesh) m.receiveShadow = false;
          });
        this.item.add(model);
      }
    }
    this.item.visible = !!hold && this.item.children.length > 0;
    if (!this.item.visible) return;
    const net = this.item.getObjectByName("net-fish");
    if (net) {
      net.visible = !!c.netLoaded;
      if (c.netLoaded) net.rotation.z = Math.sin(time * 13) * 0.5 * motion;
    }
    const waste = this.item.getObjectByName("caught-waste");
    if (waste) waste.visible = !!c.skimmerLoaded;
    const place = kind === "fishnet" && c.netLoaded ? this.loadedNet : hold;
    const bounce = 1 + (c.feedback || 0) * 0.25;
    if (hold.pole) return this.layPole(place, bounce);
    // A pendulum swing for dangling things, driven by the hands' own motion.
    const handV = this.hands[1].v;
    const swingTarget = this.spot2
      .set(-handV.z * 0.25, 0, handV.x * 0.9)
      .multiplyScalar((hold.hang || 0.25) * motion);
    springVector(this.swing, swingTarget, 45, 6, dt);
    this.swing.p.clampLength(0, 0.6);
    const scale = place.scale * bounce;
    this.item.position.set(0, 0, 0);
    this.item.rotation.set(place.rot[0] + this.swing.p.x, place.rot[1], place.rot[2] + this.swing.p.z);
    this.item.scale.setScalar(scale);
    // The item's handle in the holding palm (a ring's middle between both), turned and swung about it.
    const grip = this.palm(1, this.spot, place.depth);
    if (hold.ring) {
      grip.add(this.palm(0, this.spot2, place.depth)).multiplyScalar(0.5);
      this.spot2
        .set(0, Math.sin(place.ring.angle * DEG) * place.ring.radius, 0)
        .applyEuler(this.item.rotation);
    } else this.spot2.fromArray(place.grip).multiplyScalar(scale).applyEuler(this.item.rotation);
    this.item.position.copy(grip).sub(this.spot2);
  }
  // A long handle laid through both palms, running forward.
  layPole(place, bounce) {
    const right = this.palm(1, this.spot),
      along = this.along.copy(this.palm(0, this.spot2)).sub(right).normalize();
    const mop = place.mop && this.item.children[0]?.userData.mop;
    if (mop) {
      // The head on the floor ahead, flat; the handle from it up through both hands.
      const reach = this.spot2.fromArray(place.aim).sub(right).length();
      this.item.position.set(0, 0, 0);
      this.item.quaternion.identity();
      this.item.scale.setScalar(1);
      mop.head.position.copy(right).addScaledVector(along, reach);
      mop.head.scale.setScalar(place.scale * bounce);
      mop.head.rotation.set(clamp(-this.pitch, -0.5, 0.9), 0, 0);
      mop.handle.position.copy(mop.head.position);
      mop.handle.quaternion.setFromUnitVectors(UP, this.spot3.copy(along).negate());
      mop.handle.scale.set(place.scale * 1.6, (reach + 0.09) / mop.length, place.scale * 1.6);
      return;
    }
    // (the item's own length, from its tail to its head, turned to lie along the hands, its top up)
    const tail = this.tailAt.fromArray(place.tail),
      line = this.lineAt.fromArray(place.head).sub(tail);
    const length = line.length();
    line.divideScalar(length);
    const scale = place.scale * bounce;
    this.item.scale.setScalar(scale);
    this.basisQ(this.fromQ, line);
    this.basisQ(this.item.quaternion, along);
    this.item.quaternion.multiply(this.fromQ.invert());
    tail.addScaledVector(line, Math.min(place.back / scale, length * 0.8));
    this.item.position.copy(right).sub(tail.multiplyScalar(scale).applyQuaternion(this.item.quaternion));
  }
  // The turn that lays +z along `dir` with +y as near up as it may.
  basisQ(out, dir) {
    const x = this.spot3.crossVectors(UP, dir).normalize(),
      y = this.upAt.crossVectors(dir, x);
    return out.setFromRotationMatrix(this.standM.makeBasis(x, y, dir));
  }
  // The mop in two pieces (its head stays flat on the floor while the handle leans to the hands): the carried model cut where
  // the handle joins the head. The pieces' shapes are kept, made once.
  mopView() {
    const whole = this.w.carryObject("mop", true),
      g = new THREE.Group();
    whole.updateMatrixWorld(true);
    const head = new THREE.Group(),
      handle = new THREE.Group();
    let top = 1.1;
    whole.traverseVisible((m) => {
      if (!m.isMesh) return;
      const cut = cutMop(m);
      if (cut.head) head.add(new THREE.Mesh(cut.head, m.material));
      if (cut.handle) handle.add(new THREE.Mesh(cut.handle, m.material));
      top = Math.max(top, cut.length);
    });
    g.add(head, handle);
    g.userData.mop = { head, handle, length: top };
    return g;
  }
  // The net as seen from behind it: pole running away from the coach, hoop flat, bag hanging below.
  fishNetView() {
    const w = this.w,
      g = new THREE.Group();
    w.rod([0, 0, 0.4], [0, 0, -1.55], 0.032, 0x8b6b45, g);
    w.rod([0, 0, 0.4], [0, 0, 0.05], 0.047, 0x2f7b86, g);
    const hoop = w.torus(0.36, 0.032, 0x2f9a63, g, Math.PI * 2, 7, 24);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.set(0, 0, -1.92);
    const bag = new THREE.Mesh(
      new THREE.ConeGeometry(0.34, 0.62, 10, 3, true),
      new THREE.MeshBasicMaterial({ color: 0xc9eadb, wireframe: true, transparent: true, opacity: 0.75 }),
    );
    bag.rotation.x = Math.PI;
    bag.position.set(0, -0.31, -1.92);
    g.add(bag);
    const fish = fishObject(w, 0.95);
    fish.name = "net-fish";
    fish.position.set(0, -0.12, -1.92);
    fish.rotation.y = Math.PI / 2;
    fish.visible = false;
    g.add(fish);
    // (the net's model in its place, turned to reach away: prop-models.mjs `carriedModel`)
    return carriedModel("carry-fishnet", g, [fish], Math.PI);
  }

  // The hands share the pool's light: dim in a blackout, lit by the flashlight they hold.
  lighting(sim, time) {
    const w = this.w,
      k = clamp(w.incidentView?.light ?? 1, 0.08, 1.2),
      look = w.look;
    this.hemi.color.set(look.hemi[0]);
    this.hemi.groundColor.set(look.hemi[1]);
    // (the arms take the pool's share of its lights too, half as hard: they are close and must read, scene/grades.mjs)
    const share = w.share,
      some = (v) => (share ? (1 + v) / 2 : 1);
    this.hemi.intensity = (0.45 + look.hemi[2] * 0.55 * k) * some(share?.hemi);
    this.key.color.set(look.sun[0]);
    this.key.intensity = look.sun[1] * 0.75 * k * some(share?.sun);
    if (this.tune?.has("handsnoenv")) this.scene.environment = null;
    else {
      this.scene.environment = w.scene.environment;
      this.scene.environmentIntensity = look.env * 0.6 * k * some(share?.env);
    }
    if (this.inline) this.fitInline();
    const torch = sim.coach.carry === "flashlight";
    this.torch.intensity = torch ? 2.2 : 0;
    if (torch) this.torch.position.copy(this.hands[1].p).add(new THREE.Vector3(0, 0.08, -0.12));
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }
  // The arms made ready in a shift's warm-up, so that switching to the Coach Cam compiles and uploads nothing big. With the
  // picture pipeline the warm-up has compiled this scene already, and only the pictures are sent (no hands' target is made for
  // somebody who stays in the overview); without it the hands are drawn once.
  warm(renderer) {
    if (!this.views || this.inline) return;
    if (!this.w.picture) return this.render(renderer);
    const { map, roughnessMap } = this.views[0].skin;
    for (const t of [map, roughnessMap]) if (t) renderer.initTexture(t);
  }
  render(renderer) {
    if (this.inline) return; // drawn with the room
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    if (!this.tune?.has("handsnodepth")) renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = auto;
  }
  // What the crosshair is on: the first clickable along the view centre, at any distance (like a click in the
  // overview), so the queue and far gear can be picked from anywhere on deck.
  centerTarget(raycaster, clickables) {
    raycaster.setFromCamera(new THREE.Vector2(0, 0), this.w.camera);
    const hit = raycaster.intersectObjects(clickables, false)[0];
    return hit ? hit.object.userData : null;
  }
}
