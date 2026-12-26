// The venue models' ladders, round (26 December 2026): their rails were eight-sided tubes with a few steps in each bend, cut
// stone beside a close camera. Each rail is found in the model as it loads (a thin piece reaching from under the water to above
// the deck), taken out, and bent again from the box it filled, in the same paint; the rungs and feet stay the model's.
import { mergeGeometries } from "../assets/BufferGeometryUtils.js";
import { THREE } from "./kit.mjs";

const SIDES = 14,
  BEND = 0.22,
  STEPS = 12; // (of each bend)

// A rail from its box: up from the water, over the coping and down to the deck, as the venues' scripts bend them.
function path(box) {
  const r = (box.max.z - box.min.z) / 2,
    side = box.max.x + box.min.x > 0 ? 1 : -1,
    near = side > 0 ? box.min.x + r : box.max.x - r,
    far = side > 0 ? box.max.x - r : box.min.x + r,
    top = box.max.y - r,
    z = (box.min.z + box.max.z) / 2;
  const corners = [
    [near, box.min.y],
    [near, top - 0.5],
    [near + (far - near) * 0.42, top],
    [far, top - 0.28],
    [far, 0.03],
  ].map(([x, y]) => new THREE.Vector3(x, y, z));
  const points = [corners[0]];
  for (let i = 1; i < corners.length - 1; i++) {
    const [a, b, c] = corners.slice(i - 1, i + 2),
      k = Math.min(BEND, a.distanceTo(b) * 0.45, c.distanceTo(b) * 0.45),
      from = b.clone().lerp(a, k / a.distanceTo(b)),
      to = b.clone().lerp(c, k / c.distanceTo(b)),
      bend = new THREE.QuadraticBezierCurve3(from, b, to);
    points.push(...bend.getPoints(STEPS));
  }
  points.push(corners.at(-1));
  return { points, r };
}

export function railGeometry(box) {
  const { points, r } = path(box);
  // (a ring at every point given, the straights' two and the bends' steps: not evenly along its length)
  class Bent extends THREE.Curve {
    getPoint(t, target = new THREE.Vector3()) {
      const at = Math.min(points.length - 1.000001, Math.max(0, t) * (points.length - 1)),
        i = Math.floor(at);
      return target.copy(points[i]).lerp(points[i + 1], at - i);
    }
    getUtoTmapping(u) {
      return u;
    }
  }
  return new THREE.TubeGeometry(new Bent(), points.length - 1, r, SIDES, false);
}

const RAIL = (b) =>
  b.max.y - b.min.y > 1.7 &&
  b.min.y < -0.9 &&
  b.max.y > 0.75 &&
  b.max.y < 1.2 &&
  b.max.z - b.min.z < 0.09 &&
  b.max.x - b.min.x > 0.4 &&
  b.max.x - b.min.x < 0.9 &&
  Math.abs(b.max.x + b.min.x) > 2.4;

// `root`: a dressed model whose meshes have their materials; `pieces`: dressed.mjs's (the triangles' pieces and their boxes).
export function roundLadders(root, pieces) {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert(),
    m = new THREE.Matrix4(),
    box = new THREE.Box3(),
    made = new Map(); // the model's material: its rails
  root.traverse((o) => {
    const g = o.isMesh && o.geometry;
    if (!g?.index || !g.attributes.position) return;
    m.multiplyMatrices(toRoot, o.matrixWorld);
    // (remembered with the shape, which a venue played again shares: its rails are gone from it by then)
    let rails = g.userData.rails;
    if (!rails) {
      rails = g.userData.rails = [];
      const { of, boxes } = pieces(g),
        index = g.index.array,
        found = new Map();
      for (const [k, b] of boxes) if (RAIL(box.copy(b).applyMatrix4(m))) found.set(k, box.clone());
      if (found.size) {
        const colour = g.attributes.color;
        for (let t = 0; t < of.length; t++) {
          const i = t * 3;
          if (!found.has(of[t])) continue;
          if (colour && !found.get(of[t]).tone)
            found.get(of[t]).tone = [0, 1, 2].map((c) => colour.getComponent(index[i], c));
          index[i + 1] = index[i + 2] = index[i];
        }
        g.index.needsUpdate = true;
        rails.push(...found.values());
      }
    }
    for (const rail of rails) {
      const tube = railGeometry(rail),
        colour = o.geometry.attributes.color;
      if (colour) {
        const n = tube.attributes.position.count,
          all = new Float32Array(n * colour.itemSize).fill(1);
        for (let i = 0; i < n; i++) all.set(rail.tone, i * colour.itemSize);
        tube.setAttribute("color", new THREE.BufferAttribute(all, colour.itemSize));
      }
      if (!made.has(o.material)) made.set(o.material, []);
      made.get(o.material).push(tube);
    }
  });
  for (const [material, tubes] of made) {
    const mesh = new THREE.Mesh(mergeGeometries(tubes), material);
    mesh.name = "ladder-rails";
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
  }
  return [...made.values()].reduce((n, tubes) => n + tubes.length, 0);
}
