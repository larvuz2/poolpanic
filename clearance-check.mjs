// What a dressed venue's model gives up when a shared thing takes its place (scene/dressed.mjs `cutBaked`, 26 December 2026): by the
// triangle inside a station's box, or by the whole piece (`whole`), so nothing is left hanging in the air: a parasol wider than its
// place left its rim, a rope fence its cut ends. And the great flat grounds that were modelled facing down (`faceUp`), whose trees
// stood on the sky.
import assert from "node:assert/strict";
import * as THREE from "./dist/assets/three.module.js";
import { cutBaked, faceUp } from "./dist/scene/dressed.mjs";

const merged = (...shapes) => {
  const positions = [],
    normals = [],
    index = [];
  for (const g of shapes) {
    const at = positions.length / 3;
    positions.push(...g.attributes.position.array);
    normals.push(...g.attributes.normal.array);
    index.push(...[...g.index.array].map((i) => i + at));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  g.setIndex(index);
  return g;
};
const root = (g) => {
  const r = new THREE.Group();
  r.position.set(3, 0, -2); // (a model may stand in a frame of its own: the ship's)
  r.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ name: "H_satin" })));
  return r;
};
// how many triangles of a shape still show between two heights
const showing = (g, from, to) => {
  const i = g.index.array,
    y = (k) => g.attributes.position.getY(k);
  let n = 0;
  for (let t = 0; t < i.length; t += 3) {
    if (i[t] === i[t + 1]) continue;
    const mid = (y(i[t]) + y(i[t + 1]) + y(i[t + 2])) / 3;
    if (mid > from && mid < to) n++;
  }
  return n;
};
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// ---- a parasol (its canopy wider than its place), the drinks beside it, a rope that runs through ----------------------------------
const scene = () =>
  merged(
    box(0.08, 2.1, 0.08, 0, 1.05, 0), // the pole
    new THREE.ConeGeometry(1.7, 0.6, 16, 3).translate(0, 2.6, 0), // the canopy
    box(0.4, 0.5, 0.4, 0, 0.25, 1.2), // the drinks' stool
    box(6, 0.06, 0.06, 1.4, 0.8, 0.3), // a rope along it, its middle inside
  );
{
  const g = scene(),
    r = root(g),
    canopy = showing(g, 2.2, 3);
  const seen = cutBaked(r, { x: 0, z: 0, hx: 0.35, hz: 0.35 }, { minY: 1.6, probe: true });
  assert.ok(seen > 0, "the probe sees the canopy's middle");
  assert.equal(showing(g, 2.2, 3), canopy, "and takes nothing");
  let gone = cutBaked(r, { x: 0, z: 0, hx: 0.52, hz: 0.52 }, { whole: 0.35, maxY: 3.6 });
  assert.equal(gone, 12, "the pole, and only the pole");
  gone += cutBaked(r, { x: 0, z: 0, hx: 1.52, hz: 1.52 }, { whole: 0.35, minY: 1.5, maxY: 3.6 });
  assert.equal(gone, 12 + canopy, "the canopy altogether");
  assert.equal(showing(g, 1.5, 4), 0, "no rim left in the air");
  assert.equal(showing(g, -1, 0.6), 12, "the drinks beside it stay");
  assert.equal(showing(g, 0.7, 0.9), 12, "the rope goes on through");
  // (a venue played again is a clone that shares the shape: found done, the same count)
  assert.equal(
    cutBaked(r.clone(), { x: 0, z: 0, hx: 0.52, hz: 0.52 }, { whole: 0.35, maxY: 3.6 }),
    12,
    "played again",
  );
}
{
  // (by the triangle, as a station's box: the canopy loses its middle only)
  const g = scene(),
    r = root(g),
    canopy = showing(g, 2.2, 3);
  cutBaked(r, { x: 0, z: 0, hx: 1.52, hz: 1.52 });
  const left = showing(g, 2.2, 3);
  assert.ok(left > 0 && left < canopy, `by the triangle: ${left} of ${canopy} left`);
}

// ---- a ground that faces down ----------------------------------------------------------------------------------------------------
{
  const ground = new THREE.PlaneGeometry(280, 280, 2, 2).rotateX(Math.PI / 2),
    up = (g) => {
      const p = g.attributes.position,
        i = g.index.array,
        [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i[k]));
      return b.sub(a).cross(c.sub(a)).y > 0 && g.attributes.normal.getY(0) > 0.9;
    };
  assert.equal(up(ground), false);
  assert.equal(faceUp(ground), true, "turned over");
  assert.equal(up(ground), true, "seen from above");
  assert.equal(faceUp(ground), false, "once");
  assert.equal(
    faceUp(new THREE.PlaneGeometry(4, 4).rotateX(Math.PI / 2)),
    false,
    "a small thing's underside stays",
  );
  assert.equal(faceUp(new THREE.BoxGeometry(100, 3, 100)), false, "a box is no ground");
}
console.log("what a venue's model gives up: whole pieces, no rims in the air; the grounds face up");
