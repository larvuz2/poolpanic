// The carried items' models (29 November 2026, the creator: "generated from Meshy or one of those. Very well optimized. I don't
// want heavy assets"): each of the thirteen is there and light, and `carriedModel` puts it where the code-built item was, at its
// size, the code-built item standing in until it is in (and for good when nothing asked for it: ?nomodels, the checks).
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import * as THREE from "./dist/assets/three.module.js";
import {
  CARRY_ITEMS,
  CARRY_PROPS,
  PROP_FILES,
  carriedModel,
  expectProps,
  useProp,
} from "./dist/scene/prop-models.mjs";

// ---- the files: a model for each item, light ---------------------------------------------------------------------------------
assert.equal(CARRY_ITEMS.length, 14, "fourteen things a coach carries (the plant room's hammer the last)");
function glbJson(path) {
  const b = readFileSync(path);
  assert.equal(b.toString("ascii", 0, 4), "glTF", path + ": a GLB");
  const length = b.readUInt32LE(12);
  return JSON.parse(b.toString("utf8", 20, 20 + length));
}
for (const name of [...CARRY_PROPS, ...CARRY_PROPS.map((n) => n + "-hd")]) {
  assert.ok(PROP_FILES[name], name + ": in PROP_FILES");
  const path = new URL("./dist/assets/" + PROP_FILES[name], import.meta.url);
  const kb = statSync(path).size / 1024;
  assert.ok(kb < 600, `${name}: light (${Math.round(kb)} KB, under 600)`);
  const json = glbJson(path);
  const tris = json.meshes
    .flatMap((m) => m.primitives)
    .reduce((n, p) => n + (p.indices != null ? json.accessors[p.indices].count / 3 : 0), 0);
  assert.ok(tris > 500 && tris <= 4000, `${name}: about 3,000 triangles (${tris})`);
  assert.ok(
    (json.images || []).length === 3 && json.images.every((i) => i.mimeType === "image/webp"),
    name + ": colour, normal and roughness pictures, WebP (tools/art/things/retexture.py, 25 December 2026)",
  );
  assert.ok((json.extensionsUsed || []).includes("KHR_mesh_quantization"), name + ": quantized (gltfpack)");
}

// ---- the fit -----------------------------------------------------------------------------------------------------------------
const visibleBox = (root) => {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverseVisible((o) => {
    if (o.isMesh) box.expandByObject(o);
  });
  return box;
};
const codeBuilt = () => {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, 0.1), new THREE.MeshBasicMaterial());
  body.position.set(0.1, 0.2, 0.3);
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 3),
    new THREE.MeshBasicMaterial({ depthWrite: false }),
  );
  const fish = new THREE.Mesh(new THREE.SphereGeometry(0.1), new THREE.MeshBasicMaterial());
  fish.name = "net-fish";
  fish.visible = false;
  g.add(body, glow, fish);
  return g;
};

// Nothing asked for the model: the code-built item itself.
const plain = codeBuilt();
assert.equal(carriedModel("carry-fins", plain), plain, "not asked for: the code-built item, as before");

// The model in (a stand-in model here: 2 m tall, off its own origin): the code-built item's middle and longest side.
const fake = new THREE.Group();
const fakeMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 0.5), new THREE.MeshBasicMaterial());
fakeMesh.position.set(3, 5, -2);
fake.add(fakeMesh);
useProp("carry-fins", fake);
const old = codeBuilt();
const fish = old.getObjectByName("net-fish");
const item = carriedModel("carry-fins", old, [fish]);
assert.notEqual(item, old, "asked for and in: the model");
assert.equal(item.getObjectByName("stand-in").visible, false, "the code-built item hidden behind it");
assert.equal(fish.parent, item, "what the game shows or hides on the item kept outside the stand-in");
const box = visibleBox(item),
  size = box.getSize(new THREE.Vector3()),
  middle = box.getCenter(new THREE.Vector3());
assert.ok(
  middle.distanceTo(new THREE.Vector3(0.1, 0.2, 0.3)) < 1e-6,
  "its middle where the item's was (the glow not counted)",
);
assert.ok(Math.abs(Math.max(size.x, size.y, size.z) - 0.6) < 1e-6, "its longest side as long as the item's");
// Promised before it is fetched (the launch's first pool, built behind the menu): the code-built item stands in, and the model
// takes its place when it comes, the same shift.
{
  expectProps(["carry-mop"]);
  const early = carriedModel("carry-mop", codeBuilt());
  assert.equal(early.getObjectByName("stand-in").visible, true, "the stand-in shows until it is in");
  assert.ok(!early.getObjectByName("prop-model"), "and nothing else");
  const mop = new THREE.Group();
  mop.add(new THREE.Mesh(new THREE.BoxGeometry(1, 2, 0.5), new THREE.MeshBasicMaterial()));
  useProp("carry-mop", mop);
  assert.ok(early.getObjectByName("prop-model"), "the model once it is in");
  assert.equal(early.getObjectByName("stand-in").visible, false, "in the stand-in's place");
  const app = readFileSync(new URL("./dist/app.mjs", import.meta.url), "utf8");
  assert.ok(
    app.includes("expectProps(CARRY_PROPS)"),
    "the game promises them before its first pool is built",
  );
}

// Turned (the Coach Cam's net): about the same middle.
const turned = carriedModel("carry-fins", codeBuilt(), [], Math.PI / 2);
const tm = visibleBox(turned).getCenter(new THREE.Vector3());
assert.ok(tm.distanceTo(new THREE.Vector3(0.1, 0.2, 0.3)) < 1e-6, "turned about its own middle");

console.log(
  `Carried-model checks passed: ${CARRY_PROPS.length} Meshy models, each under 600 KB and 4,000 triangles, quantized, its colour, normal and roughness pictures WebP; each in the place and at the size of the code-built item it replaces, which stands in (and plays alone when nothing asked for the model).`,
);
