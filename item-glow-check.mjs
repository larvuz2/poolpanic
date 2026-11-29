// The glow on what a coach carries (29 November 2026, item-glow.mjs): made on the item's solid parts, marked so the overhead fit
// leaves it out, pulsing, made again on a model that arrives late, and gone with nothing left behind. (No page here: the halo and
// the sparkles, which are pictures, are left out; the rim and the outline are what is checked.)
import assert from "node:assert/strict";
import * as THREE from "./dist/assets/three.module.js";
import { itemGlow, GLOW, HALO_SHAPES } from "./dist/scene/item-glow.mjs";
import { propModel, useProp } from "./dist/scene/prop-models.mjs";

const item = () => {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.2), new THREE.MeshStandardMaterial()));
  return g;
};

// The look: every layer a switch, numbers in the bench's ranges.
for (const k of ["halo", "rim", "outline", "sparkles"])
  assert.equal(typeof GLOW[k], "boolean", k + ": on or off");
assert.ok(HALO_SHAPES.includes(GLOW.haloShape), "a halo shape the bench offers");
assert.match(GLOW.color, /^#[0-9a-f]{6}$/, "a colour");
assert.ok(
  GLOW.strength >= 0 && GLOW.strength <= 2 && GLOW.size >= 0.5 && GLOW.size <= 5,
  "strength and size in range",
);
assert.ok(GLOW.pulse >= 0 && GLOW.pulse <= 1, "a pulse between steady and full");

// The rim on the item's mesh, marked as glow (coach-model.mjs fitOverhead leaves it out).
const a = item(),
  mesh = a.children[0];
const glow = itemGlow(THREE, a, { ...GLOW, rim: true, outline: false });
assert.ok(glow, "a glow");
assert.equal(mesh.children.length, 1, "the rim drawn over the mesh");
assert.ok(mesh.children[0].userData.glow && glow.group.userData.glow, "marked as glow");
assert.equal(mesh.children[0].material.depthWrite, false, "the rim adds light, writes no depth");
// The outline too: a hull a little bigger than the mesh, from the inside.
const b = item();
const lined = itemGlow(THREE, b, { ...GLOW, rim: true, outline: true, outlineWidth: 0.05 });
assert.equal(b.children[0].children.length, 2, "rim and outline");
const hull = b.children[0].children.find((o) => o.material.side === THREE.BackSide);
assert.ok(hull?.userData.glow, "the outline's hull, marked as glow");
assert.ok(hull.material.uniforms.width.value > 0, "a width");

// It pulses: the rim's strength follows the beat, and the update makes nothing new.
const look = { ...GLOW, rim: true, pulse: 1, speed: 1, strength: 1 };
const c = item();
const pulsing = itemGlow(THREE, c, look);
pulsing.update(0);
const full = pulsing.rim.uniforms.strength.value;
pulsing.update(0.5);
const low = pulsing.rim.uniforms.strength.value;
assert.ok(full > 1 && low < 0.01, `a full pulse from bright (${full}) to nothing (${low})`);
const before = c.children[0].children.length;
for (let t = 0; t < 2; t += 0.1) pulsing.update(t);
assert.equal(c.children[0].children.length, before, "nothing added as it pulses");

// Gone with nothing left behind.
glow.dispose();
assert.equal(mesh.children.length, 0, "the rim taken off");
assert.equal(glow.group.parent, null, "the glow's group gone");
lined.dispose();
assert.equal(b.children[0].children.length, 0, "rim and outline taken off");

// Nothing solid: no glow.
assert.equal(itemGlow(THREE, new THREE.Group(), GLOW), null, "nothing to glow round");

// A model that arrives after the glow (prop-models.mjs): the glow made again on it.
const late = propModel("glow-check", { size: 0.4 }, (st) =>
  st.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.2), new THREE.MeshBasicMaterial())),
);
const holder = new THREE.Group();
holder.add(late);
const lateGlow = itemGlow(THREE, holder, { ...GLOW, rim: true, outline: false });
assert.equal(lateGlow.waiting.length, 1, "waiting on the model");
const model = new THREE.Group();
model.add(new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.MeshBasicMaterial()));
useProp("glow-check", model);
lateGlow.update(0);
const dressed = late.getObjectByName("prop-model");
let onModel = 0;
dressed.traverse((o) => {
  if (o.userData.glow) onModel++;
});
assert.equal(onModel, 1, "the rim on the model once it is in");
assert.equal(lateGlow.waiting.length, 0, "no longer waiting");

console.log(
  "Item glow checks passed: the look's layers and ranges, the rim and the outline on the item's own meshes and marked as glow, a pulse that makes nothing new, made again on a model that arrives late, and taken off with nothing left behind.",
);
