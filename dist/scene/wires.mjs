// Thin wires kept whole (26 December 2026). A string light's cable is 8 to 16 mm thick: from the deck that is half a pixel, and
// without multisampling (Standard's FXAA) it breaks into dashes. The venue models hold their wires merged with everything else of
// their material, so at load each long thread-thin tube is found by its shape and drawn a little fatter, about a pixel at the
// distance it is seen from. No new draw call and nothing per frame; a shape is done once (a venue played again shares it).
const RADIUS = 0.013; // (what a thinner wire is widened to, m)
const THIN = 0.026; // (no triangle of a wire is wider than this)
const LONG = 0.6; // (and a wire runs at least this far)

export function thickenWires(geometry) {
  const pos = geometry?.attributes?.position,
    nrm = geometry?.attributes?.normal,
    index = geometry?.index?.array;
  if (!pos || !nrm || !index || geometry.userData.wires !== undefined) return geometry?.userData?.wires || 0;
  const P = pos.array,
    parent = new Int32Array(pos.count);
  if (pos.isInterleavedBufferAttribute || !(P instanceof Float32Array)) return (geometry.userData.wires = 0);
  for (let i = 0; i < pos.count; i++) parent[i] = i;
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  for (let t = 0; t < index.length; t += 3) {
    const a = find(index[t]);
    parent[find(index[t + 1])] = a;
    parent[find(index[t + 2])] = a;
  }
  // per piece: its widest triangle (the height on its longest side) and its box
  const wide = new Float32Array(pos.count),
    lo = new Float32Array(pos.count * 3).fill(Infinity),
    hi = new Float32Array(pos.count * 3).fill(-Infinity);
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t] * 3,
      b = index[t + 1] * 3,
      c = index[t + 2] * 3,
      ux = P[b] - P[a],
      uy = P[b + 1] - P[a + 1],
      uz = P[b + 2] - P[a + 2],
      vx = P[c] - P[a],
      vy = P[c + 1] - P[a + 1],
      vz = P[c + 2] - P[a + 2],
      area2 = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx),
      long = Math.sqrt(
        Math.max(
          ux * ux + uy * uy + uz * uz,
          vx * vx + vy * vy + vz * vz,
          (vx - ux) ** 2 + (vy - uy) ** 2 + (vz - uz) ** 2,
        ),
      ),
      r = find(index[t]),
      h = long > 0 ? area2 / long : 0;
    if (h > wide[r]) wide[r] = h;
  }
  for (let i = 0; i < pos.count; i++) {
    const r = find(i) * 3;
    for (let k = 0; k < 3; k++) {
      lo[r + k] = Math.min(lo[r + k], P[i * 3 + k]);
      hi[r + k] = Math.max(hi[r + k], P[i * 3 + k]);
    }
  }
  let done = 0;
  const n = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < pos.count; i++) {
    const r = find(i),
      radius = wide[r] / Math.SQRT2; // (a four-sided tube's side is its radius times the root of two)
    if (!(wide[r] > 0) || wide[r] > THIN || radius >= RADIUS) continue;
    if (Math.max(hi[r * 3] - lo[r * 3], hi[r * 3 + 1] - lo[r * 3 + 1], hi[r * 3 + 2] - lo[r * 3 + 2]) < LONG)
      continue;
    n.x = nrm.getX(i);
    n.y = nrm.getY(i);
    n.z = nrm.getZ(i);
    const k = RADIUS - radius;
    P[i * 3] += n.x * k;
    P[i * 3 + 1] += n.y * k;
    P[i * 3 + 2] += n.z * k;
    done++;
  }
  if (done) {
    pos.needsUpdate = true;
    geometry.computeBoundingSphere();
  }
  return (geometry.userData.wires = done);
}
