// The plant rooms under the pools with a leak (the first, the Aquatic Centre's: 5 December 2026, the creator's: "the pool is leaking… a new door… down stairs, in
// 3D… a plant room… big tanks, heaters, pumps, pipes… a 3D platformer… the coach must not get his shoes wet… a horizontal pole…
// the hammer… the leaking tank"). Its geometry as plain data, read by the simulation (incidents/leak.mjs: the coach's steps,
// jumps, falls and swing, all seeded and replayable), the coach bots (check-bot.mjs) and the view (scene/leak-view.mjs).
//
// The room sits in the simulation's world far from every deck (`LEAK_BASE`, metres added to the plan's own numbers), so nothing
// on the deck ever meets a coach who is down here. Its own axes are the deck camera's: +x away from the camera (up the screen),
// +z to the right. The plan's numbers are in the room's own frame, x from 0 (the near side, open to the camera like a doll's
// house) to 17 (the far wall), z from -8 (the left wall) to 8 (the right wall), heights from its floor.
//
// Since 2 January 2027 there are several plant rooms (the Aquatic Centre's, the Aqua Disco's, Senior Aqua Fit's): what every room
// shares is here (the coach, the swing, the stairs and the door, the room's size and shell, the camera, the pure sums), and each
// room's own arrangement is plain data (leak-rooms/<id>.mjs) made into a plan by `makePlan`; `leakPlan(venue)` gives a venue's
// (`leak.room` in spatial.mjs). In every room a coach meets, in order: the door from the deck at the top of a flight of stairs
// against the left wall; the dry floor at their foot; then the way across the flood, each step a hop or a swing on an overhead
// pipe (`way`, `poles`): a pipe always before the workbench with the hammer, and platforms on from there to the leaking tank on
// its plinth at the far end. (The Mountain Hot Springs' is a furnace room, the same game with another job, incidents/leak.mjs JOBS:
// the workbench is a woodpile, the hammer an armful of wood, and the tank the big furnace.) Every number a jump depends on is checked against the coach's real jump by leak-check.mjs (the hops'
// gaps 50 to 72% of a running jump; no two spots that are not next on the way within a jump of each other).
import AQUATIC from "./leak-rooms/aquatic.mjs";
import DISCO from "./leak-rooms/disco.mjs";
import SENIOR from "./leak-rooms/senior.mjs";
import ONSEN from "./leak-rooms/onsen.mjs";

export const LEAK_BASE = { x: 0, z: 160 };
export const ROOM = { minX: 0, maxX: 17, minZ: -8, maxZ: 8, wall: 6.4 };
// The coach down here (a platformer's feel: slower than on the deck, so a jump is a choice, with a run-up for the long ones).
export const BELOW = {
  speed: 4.5, // m/s on foot (7.6 on the deck)
  accel: 30, // m/s² pushing on the ground
  brake: 36, // m/s² letting go on the ground
  airAccel: 11, // m/s² steering in the air
  airBrake: 1.5, // m/s² in the air without pushing (a jump keeps its run-up)
  jump: 7.4, // m/s up (the deck's)
  gravity: 23, // m/s² (the deck's)
  step: 0.32, // m: the highest step walked up without a jump (a stair is 0.2, the plinth and the island 0.3)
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
  grab: 0.75,
  reach: 0.12, // his hands reach the pipe from this far under it (and up to `over` above)
  over: 0.9,
  carry: 0.5, // the share of his run-up the swing keeps when he grabs
  regrab: 0.45,
  max: 1.35,
};

// The stairs: the landing at the door from the deck, and twelve steps down along +x to the floor.
export const LANDING = { minX: 0.25, maxX: 2.0, minZ: -7.9, maxZ: -5.9, top: 2.6, kind: "landing" };
export const STEPS = Array.from({ length: 12 }, (_, i) => ({
  minX: +(2.0 + 0.3 * i).toFixed(2),
  maxX: +(2.3 + 0.3 * i).toFixed(2),
  minZ: -7.9,
  maxZ: -5.9,
  top: +(2.4 - 0.2 * i).toFixed(2),
  kind: "step",
}));
// The door from the deck, in the left wall at the landing (where a coach comes in, and goes back up by walking into it).
export const UPPER_DOOR = { x: 1.15, z: -8, half: 0.55 };
export const SPAWN = { x: 1.15, z: -7.25, angle: 0 };

// A room's plan from its data (leak-rooms/): the data, and `platforms`: everything a coach can stand on, or walk into, as boxes
// from the floor up to `top` (the stairs, the spots on the way, the workbench, the tank).
export function makePlan(room) {
  return { ...room, platforms: [LANDING, ...STEPS, ...room.way, room.bench, room.tank] };
}
export const PLANS = {
  aquatic: makePlan(AQUATIC),
  disco: makePlan(DISCO),
  senior: makePlan(SENIOR),
  onsen: makePlan(ONSEN),
};
// The plant room under a venue (a venue rearranged by layout.mjs keeps its own in `base`), or null.
export function leakPlan(venue) {
  const leak = (venue.base || venue).leak;
  return leak ? PLANS[leak.room] : null;
}

// The room as drawn (the view's, and the camera's sweep in leak-camera-check.mjs): walls round a band of machinery beyond the plan's
// walls, the stairs' wall at `ROOM.minZ` as far as `stairX` and set back to `leftZ` past it, a back wall `nearX` behind the camera's
// farthest place (so the open side of the doll's house is never seen from inside), the walls `ROOM.wall` high and dark above that
// up to `tall` (the camera stands above the wall's top on the landing, and looks over it: what it sees there is dark wall).
export const SHELL = { nearX: -9, farX: 19.6, leftZ: -10.6, rightZ: 10.6, stairX: 6, tall: 12 };

// The plant room's camera (scene.mjs `followBelow`): a platformer's, `back` behind and `up` above the coach, looking `ahead` down
// the room at a point just above his feet, never turned: screen up is +x, right is +z, whatever he does, so the controls mean the
// same everywhere. Near the left wall (the stairs, the door, the dry floor) it stands to his right (`side`, a smooth sidestep
// along z, no turn) so he is in the left third of the picture and the room ahead of him fills the rest. `h` the height it follows
// (his floor, eased), (ax, az) the eased look-ahead the way he goes. A room's plan may have `leans`: smooth bumps {x, z, rx, rz,
// dz} that add `dz` to the sidestep near (x, z), fading to nothing `rx`, `rz` away, so that the next landing is well inside the
// picture from where a player takes off. Pure: returns the position and the look-at in world metres.
export const BELOW_CAM = {
  back: 4.3,
  up: 4.1,
  aimUp: 0.8,
  aimAhead: 0.9,
  side: 1.6,
  sideFrom: -1.5,
  sideSpan: 4.5,
  fov: 50,
};
export function belowAhead(vx, vz, pole) {
  const run = pole ? 0 : 1,
    cl = (v) => Math.max(-1, Math.min(1, v));
  return { ax: cl((vx || 0) / 4.5) * 1.3 * run, az: cl((vz || 0) / 4.5) * 1.6 * run };
}
// The leans' sum for a coach at (x, z) of the room.
export function leanAt(leans, x, z) {
  let dz = 0;
  for (let i = 0; i < leans.length; i++) {
    const l = leans[i],
      d = Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz);
    if (d < 1) dz += l.dz * (1 - d * d * (3 - 2 * d));
  }
  return dz;
}
export function belowRig(h, cx, cz, ax, az, out = {}, plan = null) {
  const B = BELOW_CAM,
    rz = cz + az - LEAK_BASE.z,
    u = Math.max(0, Math.min(1, (B.sideFrom - rz) / B.sideSpan)),
    lean = plan ? leanAt(plan.leans, cx - LEAK_BASE.x, cz - LEAK_BASE.z) : 0,
    q = rz + B.side * u * u * (3 - 2 * u) + lean,
    z = Math.max(ROOM.minZ + 1.2, Math.min(ROOM.maxZ - 1.2, q)),
    x = Math.min(cx + ax, LEAK_BASE.x + ROOM.maxX - 1.5);
  out.lx = x + B.aimAhead;
  out.ly = h + B.aimUp;
  out.lz = LEAK_BASE.z + z + (q - z) * 0.6;
  out.px = x - B.back;
  out.py = h + B.up;
  out.pz = LEAK_BASE.z + z;
  return out;
}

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
export function groundAt(plan, x, z, under, edge = BELOW.edge) {
  const boxes = plan.platforms;
  let best = 0;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.top > under || b.top <= best) continue;
    if (x >= b.minX - edge && x <= b.maxX + edge && z >= b.minZ - edge && z <= b.maxZ + edge) best = b.top;
  }
  return best;
}
// Whether a body of `radius` at (x, z) with its feet at `feet` runs into something: a wall of the room, or a box whose top is more
// than `step` over its feet.
export function blockedAt(plan, x, z, feet, step = BELOW.step, radius = BELOW.radius) {
  if (x < ROOM.minX + radius || x > ROOM.maxX - radius || z < ROOM.minZ + radius || z > ROOM.maxZ - radius)
    return true;
  const boxes = plan.platforms;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.top <= feet + step) continue;
    const dx = Math.max(b.minX - x, 0, x - b.maxX),
      dz = Math.max(b.minZ - z, 0, z - b.maxZ);
    if (dx * dx + dz * dz < radius * radius) return true;
  }
  return false;
}
// Whether the floor at a point is under water (`flood` 0 to 1: the water drains away once the tank is fixed).
export function wetAt(plan, x, z, flood = 1) {
  if (flood < 0.2) return false;
  const water = plan.water;
  for (let i = 0; i < water.length; i++) {
    const w = water[i];
    if (x >= w.minX && x <= w.maxX && z >= w.minZ && z <= w.maxZ) return true;
  }
  return false;
}
// Feet on the floor in the water: the floor (no box under them) and a stream there.
export const inWaterAt = (plan, x, z, ground, flood = 1) => ground <= 0.001 && wetAt(plan, x, z, flood);
// The kind of dry spot (or "floor", "water") under a point at a height (for the view's splashes and the bot's plan).
export function surfaceAt(plan, x, z, feet, flood = 1) {
  const g = groundAt(plan, x, z, feet + 0.01);
  if (g > 0.001) {
    for (const b of plan.platforms)
      if (b.top === g && x >= b.minX - BELOW.edge && x <= b.maxX + BELOW.edge && z >= b.minZ - BELOW.edge)
        if (z <= b.maxZ + BELOW.edge) return b.kind;
  }
  return wetAt(plan, x, z, flood) ? "water" : "floor";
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
// Where his feet are on the swing under `pole` (the room's frame: z across the pipe, the height), and how fast he flies off if he
// lets go now.
export function swingFeet(s, pole) {
  return { z: pole.z + SWING.hang * Math.sin(s.a), y: pole.y - SWING.hang * Math.cos(s.a) };
}
export function swingRelease(s) {
  const v = SWING.fling * s.w;
  return { vz: v * Math.cos(s.a), vy: v * Math.sin(s.a) + SWING.hop };
}
