// The Mountain Hot Springs' trees (art pass, 26 December 2026), from the plant library in place of the model's paper-cut cedars:
// cedars heavy with snow where each of them stood (the nearest full, the forest behind lighter), one small red maple and bamboo
// under snow by the bathhouse.
import { planter, outside, plantsReady, uproot } from "./planting.mjs";

export function plantOnsen(w, root, venue) {
  if (!plantsReady()) return;
  const room = venue.room,
    spots = cedarSpots(root, room),
    // (the bathhouse and the snow on its roof stay)
    house = (x, y, z) => x > -16 && x < 11 && z < room.minZ && z > -21 && y < 6,
    // (the model's firs: three cones and a white tip each, in a ring 30 m out and further)
    ring = (x, z) => Math.hypot((x - 4) / 1.2, z) > 26;
  uproot(root, (cls, colour, x, y, z) => {
    const base = cls.replace(/_n$/, "");
    if (!outside(room, x, z, 0.3)) return false;
    if (base === "tile_cedar") return true;
    if (base === "tile_bark") return y > -0.1 && !house(x, y, z);
    if (base !== "tile_snow" || house(x, y, z)) return false;
    return (ring(x, z) && y > 0.8) || (y > 0.45 && spots.some((s) => Math.hypot(x - s.x, z - s.z) < 3));
  });
  const P = planter(w, root, 131),
    { r, put } = P;
  // one of four shapes, each leaning its own little way
  const shaped = () => ({
    shape: Math.floor(r() * 4),
    lean: Math.round(r() * 3) * 0.035,
    scale: 0.85 + r() * 0.3,
    variant: Math.floor(r() * 2),
  });
  // the cedars, where the model's near ones stood
  for (const s of spots) {
    if (ring(s.x, s.z)) continue;
    put("snowyCedar", s.x, s.z, { y: -0.1, height: Math.max(4, Math.min(8, Math.round(s.h))), ...shaped() });
  }
  // the dark forest further out (not behind the player's camera)
  for (let i = 0; i < 62; i++) {
    const a = (i / 62) * Math.PI * 2 + r() * 0.05,
      d = 27 + (i % 3) * 7 + r() * 6,
      x = Math.cos(a) * d * 1.2 + 4,
      z = Math.sin(a) * d;
    if (x < -24 && Math.abs(z) < 30) continue;
    put("snowyCedar", x, z, {
      y: -0.1,
      height: 6 + Math.round(r() * 3) * 2,
      far: true,
      ...shaped(),
      scale: 0.85 + r() * 0.35,
    });
  }
  // three nearer ones at the picture's edges, and bamboo at their feet
  for (const [x, z, height, shape] of [
    [room.maxX + 1.5, room.maxZ - 1.5, 6, 1],
    [room.maxX + 1.3, room.minZ + 6.5, 5, 0],
    [room.minX + 6, room.maxZ + 1.7, 5, 2],
  ]) {
    put("snowyCedar", x, z, { y: -0.1, height, shape, lean: 0.035 });
    put("bamboo", x + 0.4, z + 1.5, { y: -0.1, scale: 0.6, snow: true });
  }
  put("redMaple", room.maxX - 0.55, room.minZ + 2.2, { scale: 1.15 });
  for (const [x, z] of [
    [room.maxX + 1.5, room.minZ - 1],
    [room.maxX + 1.6, 3],
    [room.maxX + 1.4, 11],
    [2, room.maxZ + 1.6],
    [-8, room.maxZ + 1.6],
  ])
    put("bamboo", x, z, { y: -0.1, scale: 0.75 + r() * 0.2, snow: true });
  P.done();
}

// Where the model's cedars stand: their needles gathered by place (middle, height, reach).
function cedarSpots(root, room) {
  const cells = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || !/tile_cedar/.test(o.material?.name || "")) return;
    const g = o.geometry,
      p = g.attributes.position,
      index = g.index.array,
      v = p.array.constructor === Float32Array ? p : null;
    for (let t = 0; t + 2 < index.length; t += 3) {
      let x = 0,
        y = 0,
        z = 0;
      for (let q = 0; q < 3; q++) {
        x += (v || p).getX(index[t + q]) / 3;
        y += p.getY(index[t + q]) / 3;
        z += p.getZ(index[t + q]) / 3;
      }
      if (!outside(room, x, z, 0.3)) continue;
      let c = cells.find((c) => Math.hypot(c.x / c.n - x, c.z / c.n - z) < 1.7);
      if (!c) cells.push((c = { x: 0, z: 0, n: 0, h: 0 }));
      c.x += x;
      c.z += z;
      c.n++;
      c.h = Math.max(c.h, y);
    }
  });
  return cells.filter((c) => c.n > 20).map((c) => ({ x: c.x / c.n, z: c.z / c.n, h: c.h, r: 2.1 }));
}
