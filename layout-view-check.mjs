// The stations the player drags about, as drawn (2 January 2027, scene/parts.mjs): in every pool, built as a shift has it,
// everything that belongs to a station goes with it, rigidly, and nothing else stirs; put back, it all stands as built; a
// rearrangement takes no more than a few milliseconds and makes nothing new in the scene.
import assert from "node:assert/strict";
import { dressedWorld, DRESSED } from "./venues-kit.mjs";
import * as THREE from "./dist/assets/three.module.js";
import { PoolWorld } from "./dist/scene.mjs";
import { VENUES } from "./dist/spatial.mjs";
import { movables, rearranged, canPlace } from "./dist/layout.mjs";
import { PoolSimulation } from "./dist/sim.mjs";

const r2 = (v) => Math.round(v * 100) / 100;
// where every object of the scene stands, and every instance of the shared things
function snapshot(w) {
  const at = new Map(),
    m = new THREE.Matrix4();
  w.scene.updateMatrixWorld(true);
  w.scene.traverse((o) => at.set(o, o.matrixWorld.elements.join()));
  for (const part of w.parts.values())
    for (const { batch, id } of part.instances)
      at.set(batch.uuid + ":" + id, batch.getMatrixAt(id, m).elements.join());
  return at;
}
const point = new THREE.Vector3(),
  m = new THREE.Matrix4();
// what a part is made of, as places on the floor
function places(w, part) {
  const out = [];
  for (const e of part.objects) {
    e.o.getWorldPosition(point);
    out.push({ x: point.x, y: point.y, z: point.z });
  }
  for (const { batch, id } of part.instances) {
    point.setFromMatrixPosition(batch.getMatrixAt(id, m));
    out.push({ x: point.x, y: point.y, z: point.z });
  }
  for (const e of part.labels) out.push({ x: e.data.x, y: 0, z: e.data.z });
  return out;
}

// What stands inside a station's home box and rightly stays when the station is dragged off: the venue's own furniture, each
// with its reason and how many triangles of it there are at most. Anything else left there is a piece of the station left behind
// (2 January 2027: the Lazy River's tube rack, the treats' cart and crates, the torches' pedestals, the ship's medicine
// cupboard).
const LANTERN = [1100, "the wall's lantern on its post, beside the torch"],
  FENCE = [140, "the rope fence, which goes on behind the board"];
const FURNITURE = {
  "resort flashlight": LANTERN,
  "lagoon flashlight": LANTERN,
  "arena flashlight": [1500, LANTERN[1]],
  "aquatic flashlight": LANTERN,
  "resort treats": [400, "the lamp hanging over the counter"],
  "lagoon treats": [340, "the lamp hanging over the bar"],
  "kids net": FENCE,
  "kids ring1": FENCE,
  "kids ring2": FENCE,
  "senior net": [60, "the end of a rail along the glass"],
  "senior ring2": [30, "the plant beside the board"],
  "river net": [240, "the vines hanging on the temple wall"],
  "wave treats": [180, "the things on the surf shack's counter"],
  "wave ring1": [300, "the lifeguard's tower the ring hangs on"],
  "beach skimmer": [140, "the boardwalk's painted edge, which runs the pool's whole length"],
  "dive relief": [40, "the rose hedge behind"],
};
// The venue's own triangles (no station's part) wholly inside the home box of `item`, between the floor and 2.4 m.
const corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
function leftStanding(w, items) {
  const own = new Set(),
    found = new Map();
  for (const part of w.parts.values()) for (const e of part.objects) e.o.traverse((o) => own.add(o));
  w.scene.updateMatrixWorld(true);
  w.scene.traverse((o) => {
    if (!o.isMesh || o.isBatchedMesh || o.isInstancedMesh || own.has(o) || !o.geometry.index) return;
    if (o.material.visible === false || o.material.transparent) return;
    // (the life rings themselves follow the simulation, not the part; what is hidden is not standing)
    for (let q = o; q; q = q.parent) if (!q.visible || q.userData.ringPart) return;
    const position = o.geometry.attributes.position,
      index = o.geometry.index.array;
    for (let t = 0; t < index.length; t += 3) {
      if (index[t] === index[t + 1] && index[t] === index[t + 2]) continue;
      for (let k = 0; k < 3; k++)
        corner[k].fromBufferAttribute(position, index[t + k]).applyMatrix4(o.matrixWorld);
      for (const item of items) {
        const x = item.x + item.dx,
          z = item.z + item.dz;
        if (
          corner.every(
            (p) => Math.abs(p.x - x) < item.hx && Math.abs(p.z - z) < item.hz && p.y > 0.15 && p.y < 2.4,
          )
        )
          found.set(item.key, (found.get(item.key) || 0) + 1);
      }
    }
  });
  return found;
}

let worst = 0;
for (const id of Object.keys(VENUES)) {
  const w = DRESSED[id]
    ? (await dressedWorld(id)).world
    : new PoolWorld({ clientWidth: 1440, clientHeight: 900 }, () => {}, {
        headless: true,
        venue: VENUES[id],
      });
  const venue = VENUES[id],
    sim = new PoolSimulation(3, 1, { venue }),
    items = movables(venue);
  assert.ok(w.parts, id + ": parts");
  w.rearrange(venue);
  for (const item of items) {
    const part = w.parts.get(item.key);
    assert.ok(
      part && part.objects.length + part.instances.length,
      `${id}: something on screen for ${item.key}`,
    );
  }
  for (const [key, n] of leftStanding(w, items)) {
    const [most, why] = FURNITURE[id + " " + key] || [20, "nothing of the venue's is known there"];
    assert.ok(n <= most, `${id}: ${key} leaves ${n} triangles standing (${why})`);
  }
  const start = snapshot(w),
    children = w.scene.children.length;
  for (const item of items) {
    const free = [];
    for (let x = venue.deck.minX; x < venue.deck.maxX; x += 0.5)
      for (let z = venue.deck.minZ; z < venue.deck.maxZ; z += 0.5)
        if (canPlace(sim, item.key, r2(x), r2(z)) && Math.hypot(x - item.x, z - item.z) > 3)
          free.push({ x: r2(x), z: r2(z) });
    const to = free[Math.floor(free.length * 0.37)],
      part = w.parts.get(item.key),
      was = places(w, part);
    const began = performance.now();
    const plan = rearranged(venue, { [item.key]: to });
    w.rearrange(plan);
    worst = Math.max(worst, performance.now() - began);
    const now = places(w, part),
      stood = part.stand?.item;
    // rigid: every pair keeps its distance (but what is set on a stand of its own once moved)
    const skip = stood ? part.objects.findIndex((e) => e.o === stood) : -1;
    for (let i = 0; i < was.length; i++)
      for (let j = i + 1; j < was.length; j++) {
        if (i === skip || j === skip) continue;
        const a = Math.hypot(was[i].x - was[j].x, was[i].y - was[j].y, was[i].z - was[j].z),
          b = Math.hypot(now[i].x - now[j].x, now[i].y - now[j].y, now[i].z - now[j].z);
        assert.ok(
          Math.abs(a - b) < 0.01,
          `${id}: ${item.key} moves in one piece (${a.toFixed(2)} ${b.toFixed(2)})`,
        );
      }
    // it is where it was put
    const nearest = Math.min(...now.map((p) => Math.hypot(p.x - to.x, p.z - to.z)));
    assert.ok(nearest < 1.2, `${id}: ${item.key} stands where it was put (${nearest.toFixed(2)} m)`);
    // and nothing else has stirred (loose things step aside: scene/loose.mjs)
    const own = new Set();
    for (const e of part.objects) e.o.traverse((o) => own.add(o));
    for (const { batch, id: n } of part.instances) own.add(batch.uuid + ":" + n);
    const after = snapshot(w);
    for (const [key, m0] of start) {
      if (own.has(key) || after.get(key) === m0) continue;
      let loose = false;
      for (let o = key; o?.isObject3D; o = o.parent) loose ||= /^Loose/.test(o.name || "");
      assert.ok(loose, `${id}: ${item.key} moved something else (${key.name || key.type || key})`);
    }
    w.rearrange(venue);
    const back = places(w, part);
    back.forEach((p, i) =>
      assert.ok(
        Math.hypot(p.x - was[i].x, p.y - was[i].y, p.z - was[i].z) < 0.005,
        `${id}: ${item.key} goes home`,
      ),
    );
  }
  assert.equal(w.scene.children.length, children, id + ": nothing new in the scene");
  assert.equal(w.setVenue(rearranged(venue, {}), w.lightingName), false, id + ": never built again");
}
assert.ok(worst < 60, "a rearrangement is quick (" + worst.toFixed(1) + " ms at most, software)");
console.log(
  "layout-view-check passed: every station of 15 pools goes with its boards, signs, labels and clicks; " +
    worst.toFixed(1) +
    " ms at most",
);
