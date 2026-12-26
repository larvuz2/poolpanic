// For hanging-check.mjs: the pieces of a dressed venue's model that hang in the air over its stations and furniture.
import * as THREE from "./dist/assets/three.module.js";
import { shapeOf } from "./dist/scene/things.mjs";

const NEAR = 1.5, // (from a station's middle, over the floor)
  HIGH = 1.7, // (a piece wholly above this)
  TOUCH = 0.06;

// every piece (triangles that share a corner's place) of the model's shapes, in the world
export function piecesOf(root) {
  const pieces = [],
    v = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const g = o.isMesh && o.geometry;
    if (!g?.index || /^C_|lamp/.test(o.name)) return; // (the ceilings hang from nothing drawn)
    const pos = g.attributes.position,
      index = g.index.array,
      at = [],
      ids = new Map(),
      same = [];
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const key = v.x.toFixed(3) + "," + v.y.toFixed(3) + "," + v.z.toFixed(3);
      if (!ids.has(key)) {
        ids.set(key, at.length);
        at.push(v.clone().applyMatrix4(o.matrixWorld));
      }
      same.push(ids.get(key));
    }
    const up = at.map((_, i) => i),
      top = (i) => {
        while (up[i] !== i) i = up[i] = up[up[i]];
        return i;
      };
    const live = [];
    for (let t = 0; t + 2 < index.length; t += 3) {
      const [a, b, c] = [same[index[t]], same[index[t + 1]], same[index[t + 2]]];
      if (a === b || b === c || a === c) continue;
      live.push([a, b, c]);
      up[top(b)] = top(a);
      up[top(c)] = top(a);
    }
    const made = new Map();
    for (const [a, b, c] of live) {
      let piece = made.get(top(a));
      if (!piece) {
        made.set(top(a), (piece = { name: o.name, box: new THREE.Box3(), triangles: [] }));
        pieces.push(piece);
      }
      const tri = new THREE.Triangle(at[a], at[b], at[c]);
      piece.triangles.push(tri);
      piece.box.expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c);
    }
  });
  return pieces;
}

const _p = new THREE.Vector3(),
  _q = new THREE.Vector3(),
  _box = new THREE.Box3(),
  _tri = new THREE.Box3();
// does any corner or middle of a's triangles come within TOUCH of b's?
function reaches(a, b) {
  _box.copy(b.box).expandByScalar(TOUCH);
  const near = b.triangles.filter((t) => t);
  for (const t of a.triangles) {
    _tri.setFromPoints([t.a, t.b, t.c]);
    if (!_tri.intersectsBox(_box)) continue;
    const points = [t.a, t.b, t.c];
    // (a long triangle is sampled along it too: a pole through a canopy has no corner there)
    for (let i = 0; i <= 6; i++)
      for (let j = 0; i + j <= 6; j++)
        points.push(
          new THREE.Vector3()
            .addScaledVector(t.a, i / 6)
            .addScaledVector(t.b, j / 6)
            .addScaledVector(t.c, 1 - (i + j) / 6),
        );
    for (const p of points) {
      if (!_box.containsPoint(p)) continue;
      for (const s of near)
        if (s.closestPointToPoint(p, _q).distanceToSquared(_p.copy(p)) < TOUCH * TOUCH) return true;
    }
  }
  return false;
}
const touching = (a, b) =>
  _box.copy(a.box).expandByScalar(TOUCH).intersectsBox(b.box) && (reaches(a, b) || reaches(b, a));

// the places looked at: every station, fixture and piece of furniture of the plan
export function places(venue, info) {
  // (and where the model says its boards hang)
  const out = (info?.anchors?.LifeRing || []).map(([x, , z]) => ["ring", x, z]);
  for (const [name, p] of Object.entries({ ...venue.stations, ...venue.fixtures })) {
    for (const q of Array.isArray(p) ? p : [p])
      if (Number.isFinite(q?.x) && Number.isFinite(q?.z)) out.push([name, q.x, q.z]);
  }
  for (const [name, p] of Object.entries(venue.sanitation || {}))
    if (Number.isFinite(p?.x)) out.push([name, p.x, p.z]);
  for (const f of venue.furniture || [])
    if (Number.isFinite(f.x) && Number.isFinite(f.z)) out.push([f.kind, f.x, f.z]);
  return out;
}

// What hangs: pieces wholly above HIGH near a place, whose whole cluster of touching pieces never comes below it.
// (the shared things as they stand in the pool: what rests on one of ours does not hang)
function ours(world) {
  const group = new THREE.Group(),
    batch = world.things;
  if (!batch) return group;
  const names = new Map([...batch.userData.ids].map(([name, id]) => [id, name]));
  for (let i = 0; i < batch.instanceCount; i++) {
    const mesh = new THREE.Mesh(shapeOf(names.get(batch.getGeometryIdAt(i))));
    batch.getMatrixAt(i, mesh.matrix);
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  return group;
}

export function hanging({ world, venue, root, info }) {
  const support = piecesOf(ours(world)),
    pieces = piecesOf(root).concat(support),
    spots = places(venue, info),
    seen = new Set(),
    out = [];
  const nearTo = (piece) =>
    spots.find(
      ([, x, z]) =>
        Math.hypot(
          Math.max(piece.box.min.x - x, 0, x - piece.box.max.x),
          Math.max(piece.box.min.z - z, 0, z - piece.box.max.z),
        ) < NEAR,
    );
  for (const piece of pieces) {
    if (seen.has(piece) || support.includes(piece) || piece.box.min.y <= HIGH || !nearTo(piece)) continue;
    const cluster = [piece];
    seen.add(piece);
    let grounded = false;
    for (let i = 0; i < cluster.length && !grounded; i++)
      for (const other of pieces) {
        if (cluster.includes(other) || !touching(cluster[i], other)) continue;
        if (other.box.min.y <= HIGH || support.includes(other)) {
          grounded = true;
          break;
        }
        seen.add(other);
        cluster.push(other);
      }
    if (grounded) continue;
    const box = new THREE.Box3();
    let triangles = 0;
    for (const c of cluster) {
      box.union(c.box);
      triangles += c.triangles.length;
    }
    if (box.getSize(new THREE.Vector3()).length() < 0.15) continue; // (a sliver nobody can see)
    const f = (p) => [p.x, p.y, p.z].map((n) => n.toFixed(2)).join(",");
    out.push(`${nearTo(piece)[0]}: ${piece.name} ${triangles} tris ${f(box.min)} .. ${f(box.max)}`);
  }
  return out;
}

// Old boards left standing behind ours (the Kids Pool's, 26 December 2026: a panel, its posts and its header, all of them on the
// ground or on something that is, so none of them "hangs"): a piece of the model that fits inside the space of one of our boards,
// a hand or two round it, and rises above a fence.
export function behind({ world, root }) {
  const pieces = piecesOf(root),
    out = [];
  for (const b of world.boards || []) {
    const nx = Math.sin(b.angle),
      nz = Math.cos(b.angle),
      across = Math.abs(nx) > 0.5,
      own = shapeOf(b.name).boundingBox,
      half = own.max.x + 0.3;
    const box = new THREE.Box3();
    for (const [along, depth] of [
      [-half, -0.65],
      [half, 0.45],
    ])
      box.expandByPoint(
        new THREE.Vector3(b.x + (across ? nx * depth : along), 0, b.z + (across ? along : nz * depth)),
      );
    box.min.y = -0.1;
    box.max.y = 3.6;
    for (const p of pieces) {
      if (p.box.max.y < 1.15 || !box.containsBox(p.box)) continue;
      const f = (v) => [v.x, v.y, v.z].map((n) => n.toFixed(2)).join(",");
      out.push(`${b.kind}: ${p.name} ${p.triangles.length} tris ${f(p.box.min)} .. ${f(p.box.max)}`);
    }
  }
  return out;
}
