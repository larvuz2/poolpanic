// The stations the player drags about (2 January 2027, the creator: "If I want to bring the broom closer, I can just grab it and
// bring it closer. And same for every station… Same as Overcooked"): what can be moved, where it may stand, and a venue plan with
// things standing elsewhere. Pure: no DOM, no 3D, no clock, no dice; the simulation, the view and the checks all ask here.

import { refurnished, COACH_TUNING } from "./spatial.mjs";
import { onsenWalkable } from "./onsen-plan.mjs";
import { diveWalkable, BOARDS, LADDERS } from "./dive-plan.mjs";
import { CRUISE, LOUNGERS, loungerSpot } from "./cruise-plan.mjs";
import { ROOF_BEDS } from "./roof-plan.mjs";
import { SPOTS, TABLE, tablePoint } from "./incidents/massage.mjs";

// Every thing that can be moved, the ones that matter most first (the order they are applied and hashed in).
export const KEYS = [
  "fins",
  "chlorine",
  "relief",
  "mop",
  "skimmer",
  "bin",
  "ring0",
  "ring1",
  "ring2",
  "net",
  "treats",
  "flashlight",
  "medkit",
];
export const NAMES = {
  fins: "Fin station",
  chlorine: "Chlorine",
  relief: "Eye care",
  mop: "Mop",
  skimmer: "Skimmer",
  bin: "Waste bin",
  ring0: "Life ring",
  ring1: "Life ring",
  ring2: "Life ring",
  net: "Net",
  treats: "Treats",
  flashlight: "Torch",
  medkit: "Medical kit",
};

// Which of a plan's furniture is a station's own (it goes where the station goes).
const FURNITURE = {
  fins: ["rack", "tube-rack", "tube-hut", "towel-rack"],
  chlorine: ["station"],
  relief: ["station"],
  treats: ["treat-table", "trolley"],
  medkit: ["medkit-cabinet"],
};
// A station that is part of the building stays where it is: the surf park's tube hut (a thatched cabana), and the racks of towels
// where nobody needs fins (the Mountain Hot Springs, the Jumping Pool).
const STAYS = (venue, key) => key === "fins" && !!(venue.waves || venue.onsen || venue.dive);

const HALF_PI = Math.PI / 2;
const round = (v) => Math.round(v * 100) / 100;

// Where a plan has the thing: the point the coach walks to, and the way it faces (boards and hooks).
function pointOf(venue, key) {
  if (key === "fins" || key === "chlorine" || key === "relief") return venue.stations?.[key] || null;
  if (key === "skimmer") return venue.sanitation.rack;
  if (key === "bin") return venue.sanitation.bin;
  if (key.startsWith("ring")) return venue.ringMounts[+key.slice(4)] || null;
  const fixture = key === "net" ? "fishNet" : key;
  return venue.fixtures?.[fixture] || null;
}

// A moved board faces the camera (which looks along +x), so its face is seen and its hooks are in front of it.
const FACING = -HALF_PI;
const board = (key) => key === "skimmer" || key === "net" || key.startsWith("ring");
// The thin box a board on its feet takes, wherever it faces (across its face, along its width).
const BOARD_SIZE = { skimmer: [0.25, 1.95], net: [0.22, 0.65], ring0: [0.18, 0.8] };

// The box a thing stands in at home: {dx, dz} from its point, {hx, hz} half its size, and {sx, sz} where the painted shade
// that moves with it (floor-shade.mjs) is narrower than that box and a margin: a rock's shade lies against the river's crates.
function boxOf(base, key) {
  const p = pointOf(base, key);
  if (board(key)) {
    const [across, along] = BOARD_SIZE[key] || BOARD_SIZE.ring0,
      turned = Math.abs(Math.sin(p.angle ?? HALF_PI)) > 0.5;
    return { dx: 0, dz: 0, hx: turned ? across : along, hz: turned ? along : across };
  }
  if (key === "mop") return { dx: 0, dz: 0, hx: 0.34, hz: 0.34 };
  if (key === "bin") return { dx: 0, dz: 0, hx: 0.62, hz: 0.62 };
  if (key === "flashlight") return { dx: 0, dz: 0, hx: 0.25, hz: 0.25 };
  const own = ownFurniture(base, key);
  if (own) return { dx: own.x - p.x, dz: own.z - p.z, hx: own.hx, hz: own.hz };
  if (key === "medkit") return { dx: -0.45, dz: 0, hx: 0.3, hz: 0.7 };
  // (the Kids Pool's treats are its ice-cream cart, the Lazy River's a pile of crates, which move with them)
  if (key === "treats" && base.id === "kids") return { dx: 0.24, dz: 0, hx: 0.6, hz: 0.4 };
  if (key === "treats" && base.id === "river")
    return { dx: 0.1, dz: 0, hx: 0.65, hz: 0.42, sx: 0.66, sz: 0.3 };
  // (treats on a kiosk's counter at home: a table of their own once moved)
  if (key === "treats") return { dx: 0, dz: 0, hx: 0.36, hz: 0.36 };
  if (key === "fins") return { dx: 0, dz: 0, hx: 0.48, hz: 1.03 };
  return { dx: 0, dz: 0, hx: 0.6, hz: 0.9 };
}
function ownFurniture(base, key) {
  const kinds = FURNITURE[key],
    p = pointOf(base, key);
  if (!kinds || !p) return null;
  return (
    base.furniture.find((f) => f.hx && kinds.includes(f.kind) && Math.hypot(f.x - p.x, f.z - p.z) < 1.2) ||
    null
  );
}

// What never changes about a plan: the movable things and the places nothing may be set down on.
const cache = new WeakMap();
export function layoutOf(venue) {
  const base = venue.base || venue;
  let l = cache.get(base);
  if (!l) cache.set(base, (l = survey(base)));
  return l;
}

function survey(base) {
  const items = [];
  for (const key of KEYS) {
    const p = pointOf(base, key);
    if (!p || STAYS(base, key)) continue;
    const box = boxOf(base, key);
    items.push({ key, name: NAMES[key], board: board(key), x: p.x, z: p.z, angle: p.angle ?? 0, ...box });
  }
  const byKey = Object.fromEntries(items.map((i) => [i.key, i]));
  // The furniture and blocks that stay put (the movable things' own are left out).
  const own = new Set(items.map((i) => ownFurniture(base, i.key)).filter(Boolean)),
    walls = [];
  const rect = (x, z, hx, hz, gap) => walls.push({ x, z, hx: hx + gap, hz: hz + gap });
  const round_ = (p, r) => p && rect(p.x, p.z, 0, 0, r);
  // (0.7 m between two things, so nobody is ever shut in: the coach is 0.64 m wide)
  const GAP = 0.7;
  for (const f of base.furniture)
    if (f.hx && !own.has(f) && f.block !== false) rect(f.x, f.z, f.hx, f.hz, GAP);
  for (const f of base.furniture) if (f.block === false) rect(f.x, f.z, f.hx, f.hz, 0.1);
  for (const o of base.obstacles)
    if (o.kind === "pool" || o.kind === "block") rect(o.x, o.z, o.hx, o.hz, GAP);
  for (const t of [base.fixtures.massage, ...(base.fixtures.massageMore || [])])
    if (t) {
      const alongX = Math.abs(Math.sin(t.angle || 0)) > 0.5;
      rect(t.x, t.z, alongX ? 1.15 : 0.5, alongX ? 0.5 : 1.15, GAP);
    }
  // The doors: their way out and in.
  for (const side of [-1, 1]) {
    round_(base.arrival.at(side, "door"), 1.2);
    round_(base.arrival.at(side, "outside"), 1.2);
  }
  // Every place a guest waits in, all rows.
  const perRow = base.queue?.perRow ?? 4;
  for (const side of [-1, 1])
    for (let slot = 0; slot < perRow * 3; slot++) round_(base.queuePosition(side, slot), 0.45);
  for (const p of base.evacSpots || []) round_(p, 0.4);
  // Where swimmers step in and climb out: the lanes' ends, the Jumping Pool's ladders and the springs' rims.
  if (!base.river && !base.onsen && !base.dive && !base.waves)
    for (const x of base.lanes)
      for (const end of [-1, 1]) rect(x, end * (base.pool.solidZ + 0.75), 1.1, 0.75, 0);
  if (base.dive) {
    for (const l of LADDERS) round_(l.deck, 0.75);
    for (const b of BOARDS) for (const p of b.line) round_(p, 0.6);
  }
  if (base.cruise) for (const r of CRUISE.rows) rect(r.x, (r.z0 + r.z1) / 2, 1.25, (r.z1 - r.z0) / 2, 0.3);
  if (base.river) {
    const r = base.river;
    for (const d of Object.values(r.docks || {})) round_(d, 1.3);
    for (const s of r.stones || []) round_(s, 1.2);
    // (the bridge's two ends; the bridge itself is no floor, onFloor)
    for (const e of r.bridge.ends) round_(e, 1.3);
  }
  // The fixed things a coach uses.
  round_(base.fixtures.fuseBox, 1.0);
  round_(base.fixtures.bell, 1.0);
  round_(base.stations.bar, 1.6);
  // Where somebody must stand or walk through that nothing standing there holds free (usePlaces, below).
  for (const u of usePlaces(base)) if (u.keep) round_(u, u.keep);
  return { base, items, byKey, walls };
}

// The movable things of a venue: {key, name, board, x, z (home), angle, dx, dz, hx, hz (the footprint, from the point)}.
export const movables = (venue) => layoutOf(venue).items;

// Where a thing is now in a plan: its point and angle.
export function placeOf(venue, key) {
  return pointOf(venue, key);
}

// The footprint of `key` set down with its point at (x, z): a moved board faces the camera.
const probe = { x: 0, z: 0, hx: 0, hz: 0 };
function footprint(item, x, z, into) {
  const home = Math.abs(x - item.x) < 0.005 && Math.abs(z - item.z) < 0.005;
  if (item.board && !home) {
    const [across, along] = BOARD_SIZE[item.key] || BOARD_SIZE.ring0;
    into.hx = across;
    into.hz = along;
  } else {
    into.hx = item.hx;
    into.hz = item.hz;
  }
  into.x = x + item.dx;
  into.z = z + item.dz;
  return into;
}
// The footprint of `key` with its point at (x, z): {x, z, hx, hz} (the view draws it under a thing in hand).
export function footprintOf(venue, key, x, z, into = { x: 0, z: 0, hx: 0, hz: 0 }) {
  const item = layoutOf(venue).byKey[key];
  return item ? footprint(item, x, z, into) : null;
}

// Is there floor under the whole footprint (deck, not water, not a wall)?
function onFloor(base, b) {
  const d = base.deck;
  if (b.x - b.hx < d.minX || b.x + b.hx > d.maxX || b.z - b.hz < d.minZ || b.z + b.hz > d.maxZ) return false;
  if (!base.river && !base.onsen && !base.dive) return true;
  const nx = Math.max(1, Math.ceil((b.hx * 2) / 0.35)),
    nz = Math.max(1, Math.ceil((b.hz * 2) / 0.35));
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= nz; j++) {
      const x = b.x - b.hx + (2 * b.hx * i) / nx,
        z = b.z - b.hz + (2 * b.hz * j) / nz;
      if (base.river && !base.river.walkable(x, z, 0.35)) return false;
      if (base.river && base.river.onBridge?.(x, z)) return false;
      if (base.onsen && !onsenWalkable(x, z, 0.6)) return false;
      if (base.dive && !diveWalkable(x, z, 0.6)) return false;
    }
  return true;
}

// Does a footprint fit among what stands there, with the things of `places` where it says (`skip`: things not standing anywhere
// just now)?
const other = { x: 0, z: 0, hx: 0, hz: 0 };
function clear(l, item, b, places, skip) {
  for (const w of l.walls)
    if (Math.abs(b.x - w.x) < b.hx + w.hx && Math.abs(b.z - w.z) < b.hz + w.hz) return false;
  for (const o of l.items) {
    if (o === item || skip?.has(o.key)) continue;
    const at = places?.[o.key];
    footprint(o, at ? at.x : o.x, at ? at.z : o.z, other);
    if (Math.abs(b.x - other.x) < b.hx + other.hx + 0.7 && Math.abs(b.z - other.z) < b.hz + other.hz + 0.7)
      return false;
  }
  return true;
}
function fits(l, key, x, z, places, skip) {
  const item = l.byKey[key];
  if (!item) return false;
  // (home is where the venue's plan drew it: always a fine place, unless something has been put there since)
  const home = Math.abs(x - item.x) < 0.005 && Math.abs(z - item.z) < 0.005;
  footprint(item, x, z, probe);
  if (!home) return clear(l, item, probe, places, skip) && onFloor(l.base, probe);
  for (const o of l.items) {
    if (o === item || skip?.has(o.key)) continue;
    const at = places?.[o.key];
    if (!at) continue;
    footprint(o, at.x, at.z, other);
    if (
      Math.abs(probe.x - other.x) < probe.hx + other.hx &&
      Math.abs(probe.z - other.z) < probe.hz + other.hz
    )
      return false;
  }
  return true;
}

// May `key` be set down with its point at (x, z), in this shift, now?
export function canPlace(sim, key, x, z) {
  const venue = sim.venue;
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  const l = layoutOf(venue);
  if (!fits(l, key, x, z, venue.places, null)) return false;
  // (never on a coach: he would be inside it)
  const b = footprint(l.byKey[key], x, z, probe);
  for (const c of sim.coaches)
    if (Math.abs(c.x - b.x) < b.hx + 0.4 && Math.abs(c.z - b.z) < b.hz + 0.4) return false;
  return true;
}

// The pointed place if it will do, else the nearest that will within 3 m, else null: a fixed grid of tries, 0.25 m apart out to
// 1.5 m and 0.5 m apart beyond, nearest first.
const TRIES = [];
for (let i = -12; i <= 12; i++)
  for (let j = -12; j <= 12; j++) {
    const d = i * i + j * j; // (in quarter metres, squared)
    if (d <= 36 || (d <= 144 && i % 2 === 0 && j % 2 === 0))
      TRIES.push([i * 0.25, j * 0.25, d * 1000 + (i + 12) * 25 + (j + 12)]);
  }
TRIES.sort((a, b) => a[2] - b[2]);
export function nearestPlace(sim, key, x, z, into = { x: 0, z: 0 }) {
  for (let n = 0; n < TRIES.length; n++) {
    const px = round(x + TRIES[n][0]),
      pz = round(z + TRIES[n][1]);
    if (canPlace(sim, key, px, pz)) {
      into.x = px;
      into.z = pz;
      return into;
    }
  }
  return null;
}

// Where somebody steps to when a station has been set down on them (2 January 2027: a shift began with the coach inside the fin
// station, and could not move): the nearest free deck, the same fixed order of tries, never across water.
export function freeSpot(venue, level, x, z, into = { x: 0, z: 0 }) {
  for (let n = 0; n < TRIES.length; n++) {
    const px = round(x + TRIES[n][0]),
      pz = round(z + TRIES[n][1]);
    if (!venue.isDeck(px, pz, level)) continue;
    const steps = Math.ceil(Math.hypot(px - x, pz - z) / 0.2);
    let across = false;
    for (let i = 1; i < steps && !across; i++)
      across = !dry(venue, x + ((px - x) * i) / steps, z + ((pz - z) * i) / steps);
    if (across) continue;
    into.x = px;
    into.z = pz;
    return into;
  }
  return null;
}
// Is a body at (x, z) within a station's box?
const box = { x: 0, z: 0, hx: 0, hz: 0 };
export function inStation(venue, x, z, radius = COACH_TUNING.radius) {
  const items = layoutOf(venue).items;
  for (let i = 0; i < items.length; i++) {
    const at = pointOf(venue, items[i].key);
    footprint(items[i], at.x, at.z, box);
    if (Math.abs(x - box.x) < box.hx + radius && Math.abs(z - box.z) < box.hz + radius) return true;
  }
  return false;
}

// The places of an arrangement that fit, out of the ones asked for (a shift starting arranged: a saved layout). What no longer
// fits stays at home.
export function fitting(venue, wanted) {
  const l = layoutOf(venue),
    keys = l.items.map((i) => i.key).filter((k) => wanted?.[k]),
    lifted = new Set(keys);
  for (;;) {
    const places = {},
      skip = new Set(lifted);
    let refused = null;
    for (const key of keys) {
      if (!lifted.has(key)) continue;
      const p = wanted[key],
        item = l.byKey[key],
        x = round(+p.x),
        z = round(+p.z);
      skip.delete(key);
      if (Math.abs(x - item.x) < 0.005 && Math.abs(z - item.z) < 0.005) continue;
      if (Number.isFinite(x) && Number.isFinite(z) && fits(l, key, x, z, places, skip))
        places[key] = { x, z };
      else {
        refused = key;
        break;
      }
    }
    if (!refused) return places;
    lifted.delete(refused);
  }
}

// The plan with the things of `places` ({key: {x, z}}) standing there: stations, boards, hooks, their furniture and boxes. `.base`
// is the venue's shared plan, `.places` what moved. With nothing moved it is the shared plan itself.
export function rearranged(venue, places) {
  const l = layoutOf(venue),
    base = l.base,
    moved = {};
  for (const item of l.items) {
    const p = places?.[item.key];
    if (p && (Math.abs(p.x - item.x) >= 0.005 || Math.abs(p.z - item.z) >= 0.005))
      moved[item.key] = { x: round(p.x), z: round(p.z) };
  }
  if (!Object.keys(moved).length) return base;
  const stations = { ...base.stations },
    sanitation = { ...base.sanitation },
    ringMounts = base.ringMounts.slice(),
    fixtures = { ...base.fixtures },
    gone = new Set(),
    added = [],
    boxes = [];
  for (const key in moved) {
    const item = l.byKey[key],
      to = moved[key],
      was = pointOf(base, key),
      point = { ...was, x: to.x, z: to.z };
    if (item.board) point.angle = FACING;
    if (key === "fins" || key === "chlorine" || key === "relief") stations[key] = point;
    else if (key === "skimmer") sanitation.rack = point;
    else if (key === "bin") sanitation.bin = point;
    else if (key.startsWith("ring")) ringMounts[+key.slice(4)] = point;
    else fixtures[key === "net" ? "fishNet" : key] = point;
    const own = ownFurniture(base, key),
      b = footprint(item, to.x, to.z, { x: 0, z: 0, hx: 0, hz: 0 });
    boxes.push(b);
    if (own) gone.add(own);
    if (key !== "bin" && key !== "mop")
      added.push({ ...(own || {}), kind: own?.kind || "moved-" + key, x: b.x, z: b.z, hx: b.hx, hz: b.hz });
  }
  const furniture = [...base.furniture.filter((f) => !gone.has(f)), ...added],
    obstacles = base.obstacles.filter(
      (o) =>
        !(o.kind === "waste-bin" && moved.bin) &&
        !(o.kind === "mop-bucket" && moved.mop) &&
        ![...gone].some((f) => f.kind === o.kind && f.x === o.x && f.z === o.z),
    );
  for (const f of added) obstacles.push({ x: f.x, z: f.z, hx: f.hx, hz: f.hz, kind: f.kind });
  if (moved.bin) obstacles.push({ ...moved.bin, hx: 0.62, hz: 0.62, kind: "waste-bin", minLevel: 3 });
  if (moved.mop) obstacles.push({ ...moved.mop, hx: 0.34, hz: 0.34, kind: "mop-bucket" });
  const plan = refurnished(base, furniture, obstacles);
  plan.stations = stations;
  plan.sanitation = sanitation;
  plan.ringMounts = ringMounts;
  plan.fixtures = fixtures;
  plan.base = base;
  plan.places = moved;
  plan.boxes = boxes;
  return plan;
}

// A walker (a guest, a visitor) who would step into a moved thing slides round it: `x, z` is the step they would take, `into` the
// step they take instead. The shared plans know nothing of it: routes are drawn round the pool only. If where they are going is
// inside it, or they are, or there is no room beside it, they walk through, so nobody ever gets stuck. Nothing is made here.
const R = 0.26;
export function slideRound(venue, fx, fz, x, z, speed, tx, tz, into) {
  into.x = x;
  into.z = z;
  const boxes = venue.boxes;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i],
      hx = b.hx + R,
      hz = b.hz + R;
    if (Math.abs(x - b.x) >= hx || Math.abs(z - b.z) >= hz) continue;
    if (Math.abs(fx - b.x) < hx && Math.abs(fz - b.z) < hz) continue;
    if (Math.abs(tx - b.x) < hx && Math.abs(tz - b.z) < hz) continue;
    // Along the face they stand against, toward where they are going (past it), else round the nearer end, and on round the
    // end they have started for; an end with no room beside it (the water, a wall) is never chosen.
    const alongZ = Math.abs(fx - b.x) >= hx,
      at = alongZ ? fz : fx,
      to = alongZ ? tz : tx,
      mid = alongZ ? b.z : b.x,
      half = alongZ ? hz : hx;
    let way =
      Math.abs(to - mid) >= half
        ? Math.sign(to - at) || 1
        : Math.abs(at - mid) > 0.02
          ? Math.sign(at - mid)
          : to >= mid
            ? 1
            : -1;
    if (!passable(venue, alongZ, fx, fz, mid + way * (half + 0.02))) {
      if (!passable(venue, alongZ, fx, fz, mid - way * (half + 0.02))) return into;
      way = -way;
    }
    const sx = alongZ ? fx : fx + way * speed,
      sz = alongZ ? fz + way * speed : fz;
    if (open(venue, sx, sz)) {
      into.x = sx;
      into.z = sz;
    }
    return into;
  }
  return into;
}
// Is there room at that end of a face (`end` along it)?
const passable = (venue, alongZ, fx, fz, end) => (alongZ ? open(venue, fx, end) : open(venue, end, fz));
// Room to step into: on the deck, out of the water and of every moved thing.
function open(venue, x, z) {
  const boxes = venue.boxes;
  for (let i = 0; i < boxes.length; i++)
    if (
      Math.abs(x - boxes[i].x) < boxes[i].hx + R - 0.001 &&
      Math.abs(z - boxes[i].z) < boxes[i].hz + R - 0.001
    )
      return false;
  return dry(venue, x, z);
}
// On the deck's ground: inside its edges and out of the water (whatever stands there).
export function dry(venue, x, z) {
  const d = venue.deck;
  if (x < d.minX + 0.15 || x > d.maxX - 0.15 || z < d.minZ + 0.15 || z > d.maxZ - 0.15) return false;
  if (venue.river) return venue.river.walkable(x, z, 0.1);
  if (venue.onsen) return onsenWalkable(x, z, 0.1);
  if (venue.dive) return diveWalkable(x, z, 0.1);
  return Math.abs(x) >= venue.pool.solidX || Math.abs(z) >= venue.pool.solidZ;
}

// The fixed places somebody must stand at or walk through (2 January 2027: a station could be set on the spot where the coach
// comes up from the plant room). Each {name, x, z, reach (a free spot within this of it must be left), keep (how far from it a
// station's footprint is held off; 0 where what stands there already holds it off)}.
export function usePlaces(venue) {
  const base = venue.base || venue,
    out = [];
  const add = (name, p, reach, keep = 0) => p && out.push({ name, x: p.x, z: p.z, reach, keep });
  const door = base.leak?.door;
  if (door) {
    // (the door itself, and where he comes up: incidents/leak.mjs)
    add("plant door", { x: door.x - door.nx * 0.2, z: door.z - door.nz * 0.2 }, 0.75, 1.0);
    add("plant stairs", { x: door.x - door.nx * 0.75, z: door.z - door.nz * 0.75 }, 0.05, 0.85);
  }
  for (const t of [base.fixtures.massage, ...(base.fixtures.massageMore || [])])
    if (t) for (const s of SPOTS) add("massage", tablePoint(t, s.along, s.side * TABLE.stand), 0.1);
  for (const p of base.selfieSpots || []) add("selfie", p, 0.9, 0.8);
  if (base.trampoline) add("trampoline", { x: base.trampoline.stairBottomX, z: base.trampoline.landZ }, 0.9);
  for (const p of Object.values(base.river?.docks || {})) add("river dock", p.stand || p, 1.0);
  add("bar", base.stations.bar, 1.3);
  add("fuse box", base.fixtures.fuseBox, 1.5);
  add("bell", base.fixtures.bell, 1.5);
  add("rescue bench", base.rescue?.approach, 0.6, base.waves ? 0.6 : 0);
  if (base.roof) for (const b of ROOF_BEDS) add("sunbed", b.foot, 0.9);
  if (base.cruise) for (const l of LOUNGERS) add("lounger", loungerSpot({}, l.id).foot, 0.9);
  if (base.dive) {
    for (const l of LADDERS) add("ladder", l.deck, 0.75);
    for (const b of BOARDS) for (const p of b.line) add("board line", p, 0.6);
  }
  for (const p of base.edgeSpots()) add("water's edge", p, 0.9, base.river ? 0.55 : 0);
  return out;
}
