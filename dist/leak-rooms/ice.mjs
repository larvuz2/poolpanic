// The furnace room's ice (2 January 2027, the creator's: "add some icicles bottom up so the character of course can't touch the icicles
// and has to go to the poles and everything… when we place the wood in the furnace and we have more fire, the icicles melt and you can
// exit the room more quickly"): where the plant rooms have their flood (a plan's `water`), this room's floor bristles with spikes growing
// up out of it. What they do is the simulation's (incidents/leak.mjs: a touch freezes the coach stiff for a moment, then back to the
// last dry spot; gone the moment the furnace is lit); where each one stands is here, as plain numbers, for the view that draws them and
// the check that holds them (leak-check.mjs). Pure: the same spikes every time, nothing here is asked in a shift.
//
// Dense enough that no gap between them looks like somewhere to stand; clear of every platform's edge and of the dry floor's; low
// where a coach flies over them (under the poles his feet come down to 1.0 m: pole 2.8 less his 1.8; over the gaps of the hops) and on
// the near side of a platform, so they never hide where he lands; tall only away from the way and along the walls.
import { ROOM } from "../leak-plan.mjs";

export const ICE = {
  cell: 0.5, // metres between spikes, more or less
  clear: 0.24, // from a platform's side, or the dry floor's edge, to the foot of a spike
  under: 0.7, // the tallest under a pole
  hop: 0.55, // and under a hop
  near: 0.4, // and in front of a platform, as the camera sees it
  free: 1.15, // anywhere else
  wall: 1.7, // along the walls
};

// Whole numbers in, 0 to 1 out (no Math.random: the same ice every time).
const hash = (a, b, c) => {
  let h = (Math.imul(a + 101, 374761393) + Math.imul(b + 57, 668265263) + Math.imul(c + 7, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const gap = (b, x, z) => Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));
const apart = (a, b) =>
  Math.hypot(Math.max(0, b.minX - a.maxX, a.minX - b.maxX), Math.max(0, b.minZ - a.maxZ, a.minZ - b.maxZ));

// How tall a spike may be at a place of the room's floor.
export function iceCeiling(plan, x, z) {
  let top = ICE.free;
  const wall = Math.min(x - ROOM.minX, ROOM.maxX - x, z - ROOM.minZ, ROOM.maxZ - z);
  if (wall < 0.7 && x > 7) top = ICE.wall;
  for (const p of plan.poles)
    if (x > p.minX - 0.5 && x < p.maxX + 0.5 && Math.abs(z - p.z) < 2.4) top = Math.min(top, ICE.under);
  plan.way.forEach((b, i) => {
    // (anywhere a hop may fly: between the two, all along the sides that face each other)
    const a = plan.way[i - 1];
    if (b.via === "hop" && gap(a, x, z) + gap(b, x, z) < apart(a, b) + 0.75) top = Math.min(top, ICE.hop);
    if (x < b.minX && x > b.minX - 1.3 && z > b.minZ - 0.6 && z < b.maxZ + 0.6) top = Math.min(top, ICE.near);
    if (gap(b, x, z) < 0.55) top = Math.min(top, ICE.near);
  });
  if (gap(plan.dry, x, z) < 0.8) top = Math.min(top, ICE.near);
  return top;
}

// Every spike: {x, z (the room's frame), h: its height, r: its foot's radius, lean: how far from upright (radians), turn: which way}.
export function iceSpikes(plan) {
  const out = [],
    solid = plan.platforms.filter((b) => b.kind !== "landing" && b.kind !== "step" && b.kind !== "bench"),
    n = Math.round((ROOM.maxX - ROOM.minX) / ICE.cell),
    m = Math.round((ROOM.maxZ - ROOM.minZ) / ICE.cell);
  for (let i = 0; i < n; i++)
    for (let k = 0; k < m; k++) {
      // (every other row half a cell along, each a little off its place)
      const x = ROOM.minX + (i + 0.5 + (hash(i, k, 1) - 0.5) * 0.5) * ICE.cell,
        z = ROOM.minZ + (k + 0.5 + (i % 2 ? 0.25 : -0.25) + (hash(i, k, 2) - 0.5) * 0.5) * ICE.cell;
      if (!plan.water.some((w) => x >= w.minX && x <= w.maxX && z >= w.minZ && z <= w.maxZ)) continue;
      const big = hash(i, k, 3) < 0.34,
        top = iceCeiling(plan, x, z),
        h = top * (big ? 0.78 + 0.22 * hash(i, k, 4) : 0.34 + 0.26 * hash(i, k, 4)),
        r = (big ? 0.13 : 0.085) + 0.05 * h;
      if (gap(plan.dry, x, z) < ICE.clear + r || solid.some((b) => gap(b, x, z) < ICE.clear + r)) continue;
      if (x < ROOM.minX + r || x > ROOM.maxX - r || z < ROOM.minZ + r || z > ROOM.maxZ - r) continue;
      out.push({ x, z, h, r, lean: 0.26 * hash(i, k, 5), turn: Math.PI * 2 * hash(i, k, 6) });
    }
  return out;
}
