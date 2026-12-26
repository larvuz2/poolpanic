// The Coach Cam's arms (the art pass, 25 December 2026; the creator: "it's supposed to be just like the character… very
// relatable to each coach"): each coach's arms as their character has them, smooth and chunky, with their own polo sleeve in
// the corner (dist/assets/arms/arm-<coach>.glb and skin-<coach>.webp, made by tools/art/arms/), one skinned, finger-jointed
// mesh an arm, the right one the left mirrored, lit by the characters' own skin (skin.mjs). Only the coach in play loads.
// This file is the arm itself: loading it and how it is posed (a wrist's place and the way the hand faces, the forearm solved
// behind it, the fingers on springs toward a named pose). What the hands do is coach-cam.mjs's.
// Pure view code. Nothing here makes a new object in a frame.
import { THREE } from "./kit.mjs";
import { dressMaterial } from "./skin.mjs";

const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Each coach's arms. The build is in their own files; `skin` is what the stand-in and the whistle's hand fall back on.
export const ARM_LOOKS = {
  waters: { skin: 0xd58e4d },
  brooks: { skin: 0xe8a46c },
  rivers: { skin: 0xb4713c },
  storm: { skin: 0xc89059 },
  fontaine: { skin: 0x9d6238 },
  marsh: { skin: 0xdf9150 },
};

export const FINGERS = ["index", "middle", "ring", "pinky"];
// Finger poses, degrees. A finger: [knuckle, middle joint, tip joint, spread (away from the middle finger)]; the thumb:
// [across (under the palm), down (below it), middle joint, tip joint].
const hand = (i, m, r, p, t) => [...i, ...m, ...r, ...p, ...t];
const curl = (a, b, c, s = 0) => [a, b, c, s];
export const POSES = {
  // (somebody standing easy: each finger seen on its own, fanned a little and curled more the further from the thumb, the
  // thumb out to the side; the two hands differ)
  relaxed: hand(
    curl(6, 16, 10, 3),
    curl(14, 22, 14, 0),
    curl(21, 28, 16, 3),
    curl(29, 34, 18, 6),
    [-4, 4, 10, 14],
  ),
  relaxed2: hand(
    curl(2, 10, 8, 4),
    curl(8, 16, 10, 0),
    curl(14, 22, 12, 4),
    curl(20, 28, 14, 8),
    [-8, 0, 6, 10],
  ),
  open: hand(curl(8, 12, 6, 6), curl(10, 14, 8, 1), curl(14, 18, 10, 5), curl(18, 22, 12, 11), [-6, 0, 6, 8]),
  // (a loose cartoon fist, the thumb laid along the first finger)
  run: hand(
    curl(52, 66, 36, 0),
    curl(60, 76, 40, 0),
    curl(66, 80, 42, 0),
    curl(70, 82, 44, 1),
    [30, -8, 4, 6],
  ),
  // (a flat, slightly cupped paddle, the fingers together)
  paddle: hand(
    curl(12, 14, 10, -3),
    curl(14, 16, 11, 0),
    curl(16, 18, 12, -3),
    curl(18, 20, 13, -5),
    [22, 2, 8, 10],
  ),
  flat: hand(curl(-4, 4, 2, 3), curl(-4, 4, 2, 0), curl(-3, 5, 3, 2), curl(-2, 6, 3, 6), [-4, -6, 0, 4]),
  fist: hand(curl(74, 92, 55), curl(80, 98, 60), curl(82, 98, 60), curl(82, 96, 58), [26, 28, 40, 55]),
  grab: hand(
    curl(38, 46, 26, 1),
    curl(46, 54, 30, 0),
    curl(52, 60, 32, 1),
    curl(56, 62, 34, 2),
    [20, 22, 24, 30],
  ),
  point: hand(curl(2, 4, 2, 0), curl(76, 92, 55), curl(80, 95, 58), curl(80, 92, 55), [24, 24, 34, 45]),
  whistle: hand(curl(38, 58, 28, 0), curl(70, 90, 50), curl(76, 92, 55), curl(78, 90, 52), [24, 20, 22, 26]),
  press: hand(
    curl(12, 22, 16, 4),
    curl(14, 24, 18, 1),
    curl(16, 26, 18, 4),
    curl(18, 28, 20, 9),
    [-8, 2, 4, 6],
  ),
  soft: hand(curl(6, 12, 8, 3), curl(8, 14, 10, 0), curl(10, 16, 11, 2), curl(12, 18, 12, 6), [-2, 2, 6, 10]),
  high5: hand(curl(-6, 0, 0, 9), curl(-6, 0, 0, 1), curl(-5, 0, 0, 7), curl(-4, 0, 0, 15), [-14, -10, -4, 0]),
  swim: hand(
    curl(12, 16, 10, -2),
    curl(14, 18, 11, 0),
    curl(16, 20, 12, -2),
    curl(18, 22, 13, -3),
    [10, 0, 10, 12],
  ),
  spread: hand(
    curl(4, 14, 10, 12),
    curl(2, 12, 9, 1),
    curl(6, 16, 11, 10),
    curl(10, 20, 13, 20),
    [-20, -4, 8, 10],
  ),
  stiff: hand(
    curl(30, 20, 8, -1),
    curl(34, 24, 10, 0),
    curl(38, 28, 12, -1),
    curl(44, 30, 14, -2),
    [18, 16, 20, 24],
  ),
  // (a round handle: the pose a grip solver starts from)
  handle: hand(
    curl(52, 70, 38, -1),
    curl(60, 76, 42, 0),
    curl(64, 80, 44, -1),
    curl(66, 80, 44, -2),
    [30, 26, 18, 30],
  ),
  cradle: hand(
    curl(16, 30, 20, 3),
    curl(20, 34, 22, 0),
    curl(24, 38, 24, 3),
    curl(28, 40, 26, 7),
    [-10, 0, 10, 14],
  ),
  // (a flat hand under a tray)
  platter: hand(
    curl(-6, 8, 6, 8),
    curl(-6, 8, 6, 1),
    curl(-4, 10, 8, 6),
    curl(-2, 12, 8, 14),
    [-16, -12, 0, 6],
  ),
  pinch: hand(
    curl(36, 44, 26, 0),
    curl(46, 58, 32, 0),
    curl(56, 68, 36, 0),
    curl(62, 72, 40, 0),
    [26, 18, 16, 20],
  ),
};
export const POSE_SIZE = POSES.relaxed.length;

// ---- loading --------------------------------------------------------------------------------------------------------

const templates = new Map(),
  loading = new Map(),
  listeners = new Map();
let parts = null; // (the loader and the cloner, and the picture of what each part is made of, shared by every coach)
export const armsReady = (look = "waters") => templates.has(look);
// The arms of one coach, when they come: the Coach Cam that stands (a new one is made with each pool) dresses in them.
export function whenArms(look, fn) {
  if (templates.has(look)) return fn();
  if (!listeners.has(look)) listeners.set(look, new Set());
  listeners.get(look).add(new WeakRef(fn));
}
const assets = () => new URL("../assets/arms/", import.meta.url).href;
export function loadArms(look = "waters", base = assets()) {
  const id = ARM_LOOKS[look] ? look : "waters";
  if (templates.has(id)) return Promise.resolve(templates.get(id));
  if (!loading.has(id))
    loading.set(
      id,
      (async () => {
        const textures = new THREE.TextureLoader();
        const picture = async (name, colour) => {
          const t = await textures.loadAsync(base + name);
          t.flipY = false;
          t.anisotropy = 4;
          if (colour) t.colorSpace = THREE.SRGBColorSpace;
          return t;
        };
        parts ||= Promise.all([
          import("../assets/GLTFLoader.js"),
          import("../assets/SkeletonUtils.js"),
          picture("toon-orm.webp"),
        ]);
        const [[{ GLTFLoader }, { clone }, orm], map] = await Promise.all([
          parts,
          picture(`skin-${id}.webp`, true),
        ]);
        const gltf = await new GLTFLoader().loadAsync(base + `arm-${id}.glb`);
        return useArms(id, gltf.scene, clone, { map, orm });
      })().catch((error) => {
        console.warn("The arms did not load; the simple hands stay.", error);
        loading.delete(id);
        parts = null;
        return null;
      }),
    );
  return loading.get(id);
}
// A coach's model, its cloner and its pictures (none in a check).
export function useArms(look, scene, clone, pictures = {}) {
  const template = { scene, clone, ...pictures };
  templates.set(look, template);
  for (const ref of listeners.get(look) || []) ref.deref()?.();
  listeners.delete(look);
  return template;
}

// The characters' own surface: matte, warm past the terminator, a rim of the sky, drops when wet.
function skinMaterial(t, look) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  if (t.map) {
    m.map = t.map;
    m.roughnessMap = t.orm;
  } else {
    m.color.setHex(ARM_LOOKS[look].skin);
    m.roughness = 0.6;
  }
  m.userData.skin = true;
  return dressMaterial(m);
}

// ---- one arm --------------------------------------------------------------------------------------------------------

const _v = new THREE.Vector3(),
  _w = new THREE.Vector3(),
  _x = new THREE.Vector3(),
  _y = new THREE.Vector3(),
  _z = new THREE.Vector3(),
  _d = new THREE.Vector3(),
  _f = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _r = new THREE.Quaternion(),
  _swing = new THREE.Quaternion(),
  _handQ = new THREE.Quaternion(),
  _base = new THREE.Quaternion(),
  Z = new THREE.Vector3(0, 0, 1),
  DOWN = new THREE.Vector3(0, -1, 0),
  UP = new THREE.Vector3(0, 1, 0);
export const WRIST_LIMIT = 52 * DEG;

// One arm on the screen. `side` -1 is the left, +1 the right (the left's mirror image).
export class ArmView {
  constructor(side, look = "waters") {
    const t = templates.get(look);
    this.side = side;
    this.look = look;
    this.group = new THREE.Group();
    this.group.scale.x = side < 0 ? 1 : -1;
    this.rig = t.clone(t.scene);
    this.skin = skinMaterial(t, look);
    this.wetness = this.skin.userData.wet;
    this.meshes = [];
    this.bones = {};
    this.rig.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
      if (!o.isSkinnedMesh) return;
      o.material = this.skin;
      o.frustumCulled = false;
      o.castShadow = o.receiveShadow = false;
      this.meshes.push(o);
    });
    // For each bone its rest rotation and place in the arm's own frame.
    this.rig.updateMatrixWorld(true);
    this.rest = {};
    for (const [name, bone] of Object.entries(this.bones))
      this.rest[name] = {
        local: bone.quaternion.clone(),
        q: bone.getWorldQuaternion(new THREE.Quaternion()),
        p: bone.getWorldPosition(new THREE.Vector3()),
      };
    this.group.add(this.rig); // (after the rest is read: the right arm's group is a mirror)
    const elbow = this.rest.forearm.p;
    this.forearm = elbow.length();
    this.axis = elbow.clone().normalize(); // wrist → elbow at rest
    this.joints = this.fingerJoints();
    this.angle = Float32Array.from(POSES.relaxed);
    this.speed = new Float32Array(POSE_SIZE);
    this.target = Float32Array.from(POSES.relaxed);
    this.handMatrix = new THREE.Matrix4();
  }
  // For every joint of every finger: the axis it bends about (and, at the knuckle, spreads about), in its parent's frame.
  fingerJoints() {
    const list = [];
    const inParent = (axis, bone) =>
      axis.applyQuaternion(_q.copy(this.rest[this.bones[bone].parent.name].q).invert()).normalize();
    const along = (name, next) =>
      next
        ? _d.copy(this.rest[next].p).sub(this.rest[name].p).normalize()
        : _d
            .copy(this.rest[name].p)
            .sub(this.rest[name.slice(0, -1) + "2"].p)
            .normalize();
    FINGERS.forEach((f, i) => {
      for (let j = 0; j < 3; j++) {
        const name = f + (j + 1),
          dir = along(name, j < 2 ? f + (j + 2) : null),
          flex = new THREE.Vector3().crossVectors(dir, DOWN).normalize();
        const entry = {
          bone: this.bones[name],
          rest: this.rest[name].local,
          flex: inParent(flex, name),
          at: i * 4 + j,
        };
        if (j === 0) {
          // away from the middle finger: index toward the thumb (+x), ring and little away (−x)
          entry.spread = inParent(UP.clone(), name);
          entry.sign = [-1, 0.001, 1, 1][i];
          entry.spreadAt = i * 4 + 3;
        }
        list.push(entry);
      }
    });
    // the thumb: its root both ways (across under the palm, and down), then two hinges
    const d1 = along("thumb1", "thumb2").clone(),
      pad = new THREE.Vector3(-0.75, -0.66, 0),
      hinge = new THREE.Vector3().crossVectors(d1, pad).normalize();
    list.push({
      bone: this.bones.thumb1,
      rest: this.rest.thumb1.local,
      flex: inParent(new THREE.Vector3().crossVectors(d1, DOWN).normalize(), "thumb1"),
      at: 17,
      spread: inParent(UP.clone(), "thumb1"),
      sign: 1,
      spreadAt: 16,
    });
    for (let j = 2; j <= 3; j++)
      list.push({
        bone: this.bones["thumb" + j],
        rest: this.rest["thumb" + j].local,
        flex: inParent(hinge.clone(), "thumb" + j),
        at: 16 + j,
      });
    return list;
  }
  // The fingers toward `this.target`, on springs: the index first, the little finger a beat after.
  step(dt, stiffness = 260, tremble = 0, time = 0) {
    const steps = Math.max(1, Math.ceil(dt / (1 / 120))),
      h = dt / steps;
    for (let i = 0; i < POSE_SIZE; i++) {
      const finger = i >> 2,
        k = stiffness * [1, 0.86, 0.72, 0.6, 0.9][finger],
        damping = 2 * Math.sqrt(k) * 0.78,
        to = this.target[i] + (tremble ? tremble * Math.sin(time * 31 + i * 2.4) : 0);
      let a = this.angle[i],
        v = this.speed[i];
      for (let s = 0; s < steps; s++) {
        v += ((to - a) * k - v * damping) * h;
        a += v * h;
      }
      this.angle[i] = a;
      this.speed[i] = v;
    }
    this.fingers();
  }
  snap(pose) {
    this.target.set(pose);
    this.angle.set(pose);
    this.speed.fill(0);
    this.fingers();
  }
  fingers() {
    for (const j of this.joints) {
      _q.setFromAxisAngle(j.flex, this.angle[j.at] * DEG);
      if (j.spread) _q.multiply(_r.setFromAxisAngle(j.spread, this.angle[j.spreadAt] * j.sign * DEG));
      j.bone.quaternion.copy(_q).multiply(j.rest);
    }
  }
  // Put the wrist at `wrist` (view space), the fingers pointing along `forward` with the back of the hand toward `back`, and
  // the forearm behind them toward `elbow`, never bent at the wrist further than a wrist goes, its turning shared along it.
  place(wrist, forward, back, elbow, stretch = 0) {
    const s = this.side < 0 ? 1 : -1; // (the right arm is solved as the left, in a mirror)
    _w.set(wrist.x * s, wrist.y, wrist.z);
    _f.set(forward.x * s, forward.y, forward.z).normalize();
    _b.set(back.x * s, back.y, back.z);
    _z.copy(_f).negate();
    _b.addScaledVector(_z, -_b.dot(_z)).normalize();
    _x.crossVectors(_b, _z);
    _handQ.setFromRotationMatrix(_m.makeBasis(_x, _b, _z));
    // the forearm's way, from the wrist to the elbow
    _d.set(elbow.x * s, elbow.y, elbow.z)
      .sub(_w)
      .normalize();
    const bent = _d.angleTo(_z);
    if (bent > WRIST_LIMIT) {
      _v.crossVectors(_z, _d);
      if (_v.lengthSq() > 1e-8) _d.copy(_z).applyAxisAngle(_v.normalize(), WRIST_LIMIT);
    }
    _swing.setFromUnitVectors(this.axis, _d);
    // how far round the forearm the hand has turned
    _v.copy(UP).applyQuaternion(_swing);
    _v.addScaledVector(_d, -_v.dot(_d)).normalize();
    _y.copy(_b).addScaledVector(_d, -_b.dot(_d)).normalize();
    let twist = Math.atan2(_x.crossVectors(_v, _y).dot(_d), _v.dot(_y));
    twist = clamp(twist, -2.3, 2.3);
    this.group.position.set(0, 0, 0);
    this.rig.position.set(_w.x, _w.y, _w.z);
    this.rig.quaternion.setFromAxisAngle(_d, twist * 0.22).multiply(_swing);
    const { forearm, twist: mid, hand } = this.bones;
    // (squash and stretch: the hand longer along its own way and thinner, or the other way round)
    hand.scale.set(1 - stretch * 0.45, 1 + stretch, 1 - stretch * 0.45);
    // half the turn at the twist bone, the hand the rest (its own frame given whole)
    _base.copy(this.rig.quaternion);
    const rest = this.rest;
    _q.copy(_base).multiply(rest.forearm.q); // the forearm's posed rotation
    _r.setFromAxisAngle(_d, twist * 0.6).multiply(_q.copy(_base).multiply(rest.twist.q));
    mid.quaternion.copy(_q.copy(_base).multiply(rest.forearm.q).invert().multiply(_r));
    hand.quaternion.copy(_r.invert().multiply(_q.copy(_handQ).multiply(rest.hand.q)));
    // (for whatever the hand holds)
    _x.set(1, 0, 0).applyQuaternion(_handQ);
    _y.set(0, 1, 0).applyQuaternion(_handQ);
    _z.set(0, 0, 1).applyQuaternion(_handQ);
    _x.x *= s;
    _y.x *= s;
    _z.x *= s;
    this.handMatrix.makeBasis(_x, _y, _z).setPosition(wrist.x, wrist.y, wrist.z);
  }
  // A place in the hand (metres: toward the thumb, out of the back of the hand, toward the elbow) as a place in view space.
  point(at, out) {
    return out.copy(at).applyMatrix4(this.handMatrix);
  }
  wet(amount) {
    this.wetness.value = amount;
  }
}
