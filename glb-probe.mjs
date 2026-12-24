import { readFileSync } from "node:fs";
import * as THREE from "./dist/assets/three.module.js";
import { GLTFLoader } from "./dist/assets/GLTFLoader.js";
import { clone } from "./dist/assets/SkeletonUtils.js";
globalThis.self = globalThis;
globalThis.document = { createElementNS: () => ({ addEventListener(t, f) { if (t === "load") setTimeout(f, 0); }, removeEventListener() {}, set src(v) {}, width: 4, height: 4 }) };
const file = process.argv[2];
const buf = readFileSync(file);
const gltf = await new Promise((res, rej) => new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej));
let bones = 0, tracks = 0;
gltf.scene.traverse((o) => o.isBone && bones++);
for (const c of gltf.animations) tracks += c.tracks.length;
console.log(file, "bones", bones, "clips", gltf.animations.length, "tracks", tracks);
for (let round = 0; round < 3; round++) {
  const t0 = performance.now();
  const m = clone(gltf.scene);
  const t1 = performance.now();
  const mixer = new THREE.AnimationMixer(m);
  const acts = gltf.animations.map((c) => mixer.clipAction(c));
  const t2 = performance.now();
  for (const a of acts.slice(0, 3)) a.play();
  mixer.update(0.016);
  const t3 = performance.now();
  console.log("clone", (t1 - t0).toFixed(2), "ms; mixer+actions", (t2 - t1).toFixed(2), "ms; play 3 + update", (t3 - t2).toFixed(2));
}
