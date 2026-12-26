// The Coach Cam's arms (scene/arms.mjs, the art pass): the model's joints, weight and size, every carried item has a grip, the
// poses are whole, every coach has their own look, and a posed arm puts its wrist where it is told, never broken, with fingers
// that bend.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { pathToFileURL } from "node:url";
import * as THREE from "./dist/assets/three.module.js";

const runtime = process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const { createCanvas } = runtime
  ? await import(pathToFileURL(runtime + "/@napi-rs/canvas/index.js"))
  : await import("@napi-rs/canvas");
globalThis.document = { createElement: () => createCanvas(256, 128) };
globalThis.self = globalThis;
globalThis.window = { matchMedia: () => ({ matches: false }) };
const { GLTFLoader } = await import("./dist/assets/GLTFLoader.js");
const { clone } = await import("./dist/assets/SkeletonUtils.js");
const { ARM_LOOKS, ArmView, POSES, POSE_SIZE, WRIST_LIMIT, useArms } = await import("./dist/scene/arms.mjs");
const { HOLDS, HAND_POSES } = await import("./dist/scene/coach-cam.mjs");
const { CARRY_ITEMS } = await import("./dist/scene/prop-models.mjs");
const { COACHES } = await import("./dist/crew.mjs");

// The files: one model and one picture a coach, small, so that only the coach in play is fetched.
const dir = "dist/assets/arms/",
  files = COACHES.flatMap((c) => [`arm-${c.id}.glb`, `skin-${c.id}.webp`]).concat("toon-orm.webp");
const bytes = files.reduce((sum, f) => sum + statSync(dir + f).size, 0);
assert.ok(bytes < 2e6, "The six coaches' arms stay under 2 MB (" + bytes + ")");

const load = async (id) => {
  const file = readFileSync(dir + `arm-${id}.glb`);
  const buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.length);
  return (await new GLTFLoader().parseAsync(buffer, "")).scene;
};
const models = new Map();
for (const coach of COACHES) models.set(coach.id, await load(coach.id));
const joints = ["upper", "forearm", "twist", "hand"].concat(
  ["thumb", "index", "middle", "ring", "pinky"].flatMap((f) => [1, 2, 3].map((k) => f + k)),
);
// No two coaches share arms: each their own shape and their own picture.
const shapes = [...models.values()].map((scene) => {
  let at = null;
  scene.traverse((o) => o.isSkinnedMesh && (at = o.geometry.attributes.position.array));
  return at;
});
const pictures = COACHES.map((c) => readFileSync(dir + `skin-${c.id}.webp`));
for (let i = 0; i < COACHES.length; i++)
  for (let j = i + 1; j < COACHES.length; j++) {
    const pair = COACHES[i].name + " and " + COACHES[j].name;
    assert.ok(
      shapes[i].some((v, k) => Math.abs(v - shapes[j][k]) > 0.002),
      pair + " share a shape",
    );
    assert.ok(!pictures[i].equals(pictures[j]), pair + " share a picture");
  }

let triangles = 0;
for (const [id, scene] of models) {
  const meshes = [],
    bones = [];
  scene.traverse((o) => {
    if (o.isSkinnedMesh) meshes.push(o);
    if (o.isBone) bones.push(o.name);
  });
  assert.deepEqual(bones.sort(), [...joints].sort(), id + "'s joints");
  assert.equal(meshes.length, 1, id + "'s arm is one mesh, one draw");
  triangles = meshes[0].geometry.index.count / 3;
  assert.ok(triangles > 3000 && triangles <= 5200, id + ": triangles an arm with its sleeve " + triangles);
}

// Every item a coach carries has its place in the hands.
for (const item of CARRY_ITEMS) assert.ok(HOLDS[item], "A grip for the " + item);
for (const [name, hold] of Object.entries(HOLDS)) {
  if (hold.pole) {
    assert.ok(hold.from && hold.aim, name + " is a pole: from the right hand, away forward");
    if (!hold.mop) assert.ok(hold.tail && hold.head, name + "'s ends");
  } else if (hold.ring) assert.ok(hold.ring.radius > 0, name + " is held round its tube");
  else {
    assert.ok(POSES[hold.hand.pose], name + "'s pose");
    assert.equal(hold.grip.length, 3, name + "'s handle");
  }
}
for (const [name, pose] of Object.entries(POSES)) assert.equal(pose.length, POSE_SIZE, "The pose " + name);
for (const [name, p] of Object.entries(HAND_POSES)) assert.ok(POSES[p.pose], name + "'s fingers");
for (const coach of COACHES) assert.ok(ARM_LOOKS[coach.id], "Arms for " + coach.name);

// Posed: the wrist where it is put, the forearm behind it within a wrist's bend, the fingers curling toward the palm.
for (const [id, scene] of models) useArms(id, scene, clone);
const at = (view, name) => view.bones[name].getWorldPosition(new THREE.Vector3());
for (const side of [-1, 1])
  for (const coach of COACHES) {
    const view = new ArmView(side, coach.id);
    for (const [name, p] of Object.entries(HAND_POSES)) {
      const s = side < 0 ? 1 : -1;
      const wrist = new THREE.Vector3(p.p[0] * s, p.p[1], p.p[2]),
        f = new THREE.Vector3(p.f[0] * s, p.f[1], p.f[2]).normalize(),
        b = new THREE.Vector3(p.b[0] * s, p.b[1], p.b[2]);
      view.place(wrist, f, b, new THREE.Vector3(side * 0.43, -0.68, -0.12));
      view.snap(POSES[p.pose]);
      view.group.updateMatrixWorld(true);
      const at = view.bones.hand.getWorldPosition(new THREE.Vector3());
      assert.ok(
        at.distanceTo(wrist) < 0.006,
        `${coach.id} ${name}: the wrist is where it was put (${at.distanceTo(wrist)})`,
      );
      const elbow = view.bones.forearm.getWorldPosition(new THREE.Vector3());
      const bent = at.clone().sub(elbow).angleTo(f);
      assert.ok(
        bent < WRIST_LIMIT + 0.12, // (a stout arm's elbow sits a few degrees off the line)

        `${coach.id} ${name}: the wrist is not broken (${bent.toFixed(2)})`,
      );
    }
    view.place(
      new THREE.Vector3(0, -0.2, -0.5),
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, -0.3, 0),
    );
    view.snap(POSES.flat);
    view.group.updateMatrixWorld(true);
    const open = [at(view, "index2"), at(view, "index3")];
    view.snap(POSES.fist);
    view.group.updateMatrixWorld(true);
    assert.ok(at(view, "index2").y < open[0].y - 0.01, "Fingers curl toward the palm");
    assert.ok(at(view, "index3").z > open[1].z + 0.025, "…and back into a fist");
    const thumb = view.bones.thumb1.getWorldPosition(new THREE.Vector3()),
      little = view.bones.pinky1.getWorldPosition(new THREE.Vector3());
    assert.ok((thumb.x - little.x) * -side > 0.02, "The thumbs are on the inner side");
  }
console.log(
  `Arms checks passed: six coaches' own arms (${(bytes / 1e6).toFixed(2)} MB, ${triangles} triangles an arm), a grip for every item, ${Object.keys(POSES).length} poses, wrists where put and unbroken, fingers that curl.`,
);
