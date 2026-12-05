// The plant room under the Aquatic Centre (5 December 2026, the creator's: "the pool is leaking… a new door… down stairs, in
// 3D… a plant room… big tanks, heaters, pumps, pipes… a 3D platformer… the coach must not get his shoes wet… a horizontal pole…
// the hammer… the leaking tank"). Its geometry as plain data, read by the simulation (incidents/leak.mjs: the coach's steps,
// jumps, falls and swing, all seeded and replayable), the coach bots (check-bot.mjs) and the view (scene/leak-view.mjs).
//
// The room sits in the simulation's world far from every deck (`LEAK_BASE`, metres added to the plan's own numbers), so nothing
// on the deck ever meets a coach who is down here. Its own axes are the deck camera's: +x away from the camera (up the screen),
// +z to the right. The plan's numbers are in the room's own frame, x from 0 (the near side, open to the camera like a doll's
// house) to 12 (the far wall), z from -7 (the left wall) to 7 (the right wall), heights from its floor.
//
// What is in it, in the order a coach meets it: the door from the deck at the top of a flight of stairs against the left wall;
// the dry floor at their foot, with the boiler, the pumps and a spare tank; the first stream across the left half (a pallet and a
// crate to hop across); the workbench with the hammer beyond it; the widest stream, from the leaking tank down the middle, with
// the overhead pipe across it (jump to it, swing, let go); the tank's concrete plinth, an island in the flood, and the leaking
// tank on it. Every number a jump depends on is checked against the coach's real jump by leak-check.mjs.

export const LEAK_BASE = { x: 0, z: 160 };
export const ROOM = { minX: 0, maxX: 12, minZ: -7, maxZ: 7, wall: 6.4 };
// The coach down here (a platformer's feel: slower than on the deck, so a jump is a choice, with a run-up for the long ones).
export const BELOW = {
  speed: 4.5, // m/s on foot (7.6 on the deck)
  accel: 30, // m/s² pushing on the ground
  brake: 36, // m/s² letting go on the ground
  airAccel: 9, // m/s² steering in the air
  airBrake: 1.5, // m/s² in the air without pushing (a jump keeps its run-up)
  jump: 7.4, // m/s up (the deck's)
  gravity: 23, // m/s² (the deck's)
  step: 0.32, // m: the highest step walked up without a jump (a stair is 0.2, the tank's plinth 0.3)
  edge: 0.16, // m: how far past an edge the feet still stand on it
  radius: 0.28, // m: the coach's body against walls and the sides of things
  slip: 1.3, // s down in the water (the wet spot's slip, incidents/wet.mjs)
  scramble: 0.55, // s scrambling back to the last dry spot
};
// The overhead pipe and the swing on it: a pendulum about the pipe, hands on it, feet `hang` below; `arm` the length of the
// pendulum (to his middle), `pump` how hard leaning into the swing (left or right, with it) pushes it, in rad/s²; `fling` how far out
// a let-go throws him (the length his speed is taken at), `hop` the little push up he lets go with; `grab` how far from the pipe
// (across it) his hands reach for it, `regrab` seconds before he can grab it again after letting go, `max` the widest swing.
export const SWING = {
  hang: 1.8, // (Coach Waters' grip in his PoleHang clip is 1.73 m over his soles, his toes a little lower)
  arm: 1.2,
  pump: 3,
  fling: 1.45,
  hop: 1.2,
  grab: 0.6,
  reach: 0.12, // his hands reach the pipe from this far under it (and up to `over` above)
  over: 0.9,
  carry: 0.5, // the share of his run-up the swing keeps when he grabs
  regrab: 0.45,
  max: 1.35,
};

// The stairs: the landing at the door from the deck, and twelve steps down along +x to the floor.
export const LANDING = { minX: 0.25, maxX: 2.0, minZ: -6.9, maxZ: -4.9, top: 2.6, kind: "landing" };
export const STEPS = Array.from({ length: 12 }, (_, i) => ({
  minX: +(2.0 + 0.3 * i).toFixed(2),
  maxX: +(2.3 + 0.3 * i).toFixed(2),
  minZ: -6.9,
  maxZ: -4.9,
  top: +(2.4 - 0.2 * i).toFixed(2),
  kind: "step",
}));
// The door from the deck, in the left wall at the landing (where a coach comes in, and goes back up by walking into it).
export const UPPER_DOOR = { x: 1.15, z: -7, half: 0.55 };
export const SPAWN = { x: 1.15, z: -6.25, angle: 0 };

// Where the floor is under water while the tank leaks: the first stream (across the left half, in front of the workbench) and the
// widest one (from the tank down the middle, round the tank's plinth, out to the near side). The flood drains away once the tank
// is fixed (incidents/leak.mjs `flood`).
export const WATER = [
  { minX: 6.6, maxX: 9.6, minZ: -7, maxZ: -1.2, name: "first" },
  { minX: 6.0, maxX: 12, minZ: -1.2, maxZ: 7, name: "wide" },
];
// Everything a coach can stand on, or walk into: boxes from the floor up to `top`. Dry spots in the flood (the pallet, the crate,
// the pipe cover), the workbench, the crate under the pipe, the plinth; and the room's machines (too tall to climb: walls).
export const PLATFORMS = [
  LANDING,
  ...STEPS,
  { minX: 7.2, maxX: 7.95, minZ: -5.65, maxZ: -4.8, top: 0.15, kind: "pallet" },
  { minX: 8.3, maxX: 9.0, minZ: -4.25, maxZ: -3.45, top: 0.6, kind: "crate" },
  { minX: 11.2, maxX: 11.95, minZ: -6.2, maxZ: -4.4, top: 0.92, kind: "bench" },
  { minX: 10.0, maxX: 10.9, minZ: -2.3, maxZ: -1.4, top: 0.6, kind: "crate" },
  { minX: 9.4, maxX: 12, minZ: 3.3, maxZ: 7, top: 0.3, kind: "plinth" },
  // (the leaking tank: the room's hero, towering over the coach, against the far wall)
  { minX: 10.2, maxX: 12, minZ: 4.25, maxZ: 6.55, top: 4.2, kind: "tank" },
  // the machines on the dry floor (the boiler, the pumps, the spare tank, the barrels)
  { minX: 3.1, maxX: 4.5, minZ: 1.4, maxZ: 3.2, top: 2.4, kind: "boiler" },
  { minX: 4.1, maxX: 4.9, minZ: -2.7, maxZ: -1.8, top: 1.05, kind: "pump" },
  { minX: 1.0, maxX: 2.6, minZ: 4.6, maxZ: 6.4, top: 2.8, kind: "spare" },
  { minX: 5.2, maxX: 5.8, minZ: 5.6, maxZ: 6.4, top: 0.95, kind: "barrel" },
  { minX: 0.4, maxX: 1.0, minZ: 0.2, maxZ: 0.8, top: 0.95, kind: "barrel" },
];
// The overhead pipe across the widest stream (along x), and the plinth beyond it.
export const POLE = { minX: 9.5, maxX: 11.9, y: 3.1, z: 0.9 };
// The hammer on the workbench (`at`, its head's place on the bench; a coach picks it up from the floor within `reach`), the leaking
// tank's crack (on its near face) and the places coaches hammer from (one each, the first in front).
export const HAMMER = { x: 11.5, z: -5.3, y: 0.92, reach: 1.15 };
export const CRACK = { x: 10.2, z: 5.4, y: 1.55, reach: 1.0 };
export const WORK = [
  { x: 9.8, z: 5.4 },
  { x: 9.8, z: 4.55 },
  { x: 9.8, z: 6.25 },
];
// Where the spray from the crack lands (the view's): out over the plinth's edge into the widest stream.
export const SPRAY = { x: 8.3, z: 4.4 };

// ---- the plan's own sums (pure: the simulation, the bots and the checks all ask here) ----------------------------------------

// The room's frame from the simulation's world, and back.
export const toRoom = (p) => ({ x: p.x - LEAK_BASE.x, z: p.z - LEAK_BASE.z });
export const toWorld = (p) => ({ x: p.x + LEAK_BASE.x, z: p.z + LEAK_BASE.z });
// Whether a world point is in the plant room (a coach down here: incidents/leak.mjs keeps `below` too).
export const inRoom = (x, z) =>
  x >= LEAK_BASE.x + ROOM.minX - 1 &&
  x <= LEAK_BASE.x + ROOM.maxX + 1 &&
  z >= LEAK_BASE.z + ROOM.minZ - 1 &&
  z <= LEAK_BASE.z + ROOM.maxZ + 1;

// The highest top under a point of the room (its own frame) no higher than `under` (feet that high can stand on it), or the floor
// (0). `edge` widens each box: the feet stand on a little past its rim.
export function groundAt(x, z, under, edge = BELOW.edge) {
  let best = 0;
  for (let i = 0; i < PLATFORMS.length; i++) {
    const b = PLATFORMS[i];
    if (b.top > under || b.top <= best) continue;
    if (x >= b.minX - edge && x <= b.maxX + edge && z >= b.minZ - edge && z <= b.maxZ + edge) best = b.top;
  }
  return best;
}
// Whether a body of `radius` at (x, z) with its feet at `feet` runs into something: a wall of the room, or a box whose top is more
// than `step` over its feet.
export function blockedAt(x, z, feet, step = BELOW.step, radius = BELOW.radius) {
  if (x < ROOM.minX + radius || x > ROOM.maxX - radius || z < ROOM.minZ + radius || z > ROOM.maxZ - radius)
    return true;
  for (let i = 0; i < PLATFORMS.length; i++) {
    const b = PLATFORMS[i];
    if (b.top <= feet + step) continue;
    const dx = Math.max(b.minX - x, 0, x - b.maxX),
      dz = Math.max(b.minZ - z, 0, z - b.maxZ);
    if (dx * dx + dz * dz < radius * radius) return true;
  }
  return false;
}
// Whether the floor at a point is under water (`flood` 0 to 1: the water drains away once the tank is fixed).
export function wetAt(x, z, flood = 1) {
  if (flood < 0.2) return false;
  for (let i = 0; i < WATER.length; i++) {
    const w = WATER[i];
    if (x >= w.minX && x <= w.maxX && z >= w.minZ && z <= w.maxZ) return true;
  }
  return false;
}
// Feet on the floor in the water: the floor (no box under them) and a stream there.
export const inWaterAt = (x, z, ground, flood = 1) => ground <= 0.001 && wetAt(x, z, flood);
// The kind of dry spot (or "floor", "water") under a point at a height (for the view's splashes and the bot's plan).
export function surfaceAt(x, z, feet, flood = 1) {
  const g = groundAt(x, z, feet + 0.01);
  if (g > 0.001) {
    for (const b of PLATFORMS)
      if (b.top === g && x >= b.minX - BELOW.edge && x <= b.maxX + BELOW.edge && z >= b.minZ - BELOW.edge)
        if (z <= b.maxZ + BELOW.edge) return b.kind;
  }
  return wetAt(x, z, flood) ? "water" : "floor";
}

// The pendulum's one step (semi-implicit, so its energy neither grows nor dies away by itself): `s` {a: angle, w: rad/s} from
// hanging straight down, + toward +z; `push` from -1 to 1 along +z (the player leaning into the swing).
export function swingStep(s, push, dt, g = BELOW.gravity) {
  const k = g / SWING.arm;
  s.w += (-k * Math.sin(s.a) + SWING.pump * push) * dt;
  s.a += s.w * dt;
  if (s.a > SWING.max) {
    s.a = SWING.max;
    s.w = Math.min(0, s.w);
  } else if (s.a < -SWING.max) {
    s.a = -SWING.max;
    s.w = Math.max(0, s.w);
  }
  return s;
}
// The swing's energy per unit (the checks': it stays put without pushing, and grows when the push is with the swing).
export const swingEnergy = (s, g = BELOW.gravity) => 0.5 * s.w * s.w + (g / SWING.arm) * (1 - Math.cos(s.a));
// How wide a swing with that energy goes (radians).
export const swingAmplitude = (s, g = BELOW.gravity) =>
  Math.acos(Math.max(-1, 1 - swingEnergy(s, g) / (g / SWING.arm)));
// Where his feet are on the swing (the room's frame: z across the pipe, the height), and how fast he flies off if he lets go now.
export function swingFeet(s) {
  return { z: POLE.z + SWING.hang * Math.sin(s.a), y: POLE.y - SWING.hang * Math.cos(s.a) };
}
export function swingRelease(s) {
  const v = SWING.fling * s.w;
  return { vz: v * Math.cos(s.a), vy: v * Math.sin(s.a) + SWING.hop };
}
