// 🧹 Drop it, throw it, grab the next thing (2 January 2027, the creator: "I need to be able to drop it anywhere. Same for all of
// the articles and things… people are getting mad that they have to go all the way back and put the broom in the same place. They
// should just be able to throw it and grab the next thing… It's chaos. And of course, if a swimmer walks over any item, they fall and
// we have minus points for that").
//
// Whatever the coach holds goes down at his feet (`putDown`) or flies to a point on the deck (`throwItem`), at once. It lies where it
// fell, anyone picks it up again, and a guest who walks over it falls. A thing thrown to a guest who wants just that, or to a coach
// with free hands, is caught. E with full hands does the next job, the drop coming first (`fullHands`).
//
// All of it is the simulation's: the same shift with the same inputs lands everything in the same places. It is switched on by the
// shift's config (`FUN.drop`, week.mjs, read as `sim.fun.drop`): a shift without it (an old recording, a bare check) plays as before.
// The coach's classes only call in here (coach.mjs); what is drawn is scene/hands-view.mjs's.
//
// A thing lying about is an entry of `sim.clutter` (a life ring stays a life ring, in `sim.lifeRings`, state "deck"); one in the air
// is an entry of `sim.flying`. `put` says a coach left it there: the coaches never fall over those.
import { drinkGiven } from "./rooftop.mjs";
import { COACH_TUNING } from "./spatial.mjs";
import { addWetSpot } from "./incidents/wet.mjs";

export const HANDS = {
  behind: 0.5, // put down this far behind him
  reach: 5, // the longest throw, metres
  ahead: 3, // a throw with no point: this far ahead
  flight: [0.25, 0.5], // seconds in the air, from the shortest throw to the longest
  catch: 1.2, // a guest (or a coach) this close to where it comes down catches it
  pick: 1.45, // how close to pick a thing up (as a dropped pair of fins always was)
  again: 2, // E leaves what this coach let go of alone for this long
  endless: 10, // chlorine, eye drops, treats and trays lying about at most
  trip: 0.5, // a guest this close to a small thing falls over it
  pole: 0.35, // and this close to a long one, anywhere along it
  penalty: 25, // what the fall costs (as a wet spot)
  mood: 12, // and the happiness of whoever falls
  skid: 0.7, // the thing goes this far out of their way
  clear: 0.2, // a thing lies this clear of furniture and walls
};
// The long things, tip to tip in metres as they lie (measured off the carried models, scene/prop-models.mjs): tripped over along
// their whole length.
export const LONG = { mop: 1.5, skimmer: 2.5, fishnet: 2.5 };
// What there is no end of: only `HANDS.endless` of them lie about, the oldest going first.
const ENDLESS = ["chlorine", "relief", "treats", "tray"];
export const THING_NAMES = {
  fins: "fins",
  tube: "tube",
  goggles: "goggles",
  chlorine: "chlorine",
  relief: "eye drops",
  skimmer: "pool skimmer",
  lifering: "life ring",
  mop: "mop",
  fishnet: "fish net",
  treats: "dog treats",
  flashlight: "torch",
  medkit: "medical kit",
  tray: "tray",
};

export const dropOn = (sim) => !!sim.fun?.drop;
export const thingName = (sim, type) => THING_NAMES[type === "fins" && sim.tubes() ? "tube" : type] || type;

// ---- where things are -------------------------------------------------------------------------------------------------------

// The tool's own hook, station or holder. (Read from the venue each time: a station may be moved during a shift.)
export function homeOf(sim, kind, from = sim.coach) {
  const v = sim.venue,
    f = v.fixtures;
  switch (kind) {
    case "mop":
      return f.mop;
    case "fishnet":
      return f.fishNet;
    case "flashlight":
      return f.flashlight;
    case "medkit":
      return f.medkit;
    case "treats":
      return f.treats;
    case "skimmer":
      return v.sanitation.rack;
    case "tray":
      return v.stations.bar;
    case "lifering":
      return nearestOf(v.ringMounts, from);
    default:
      return v.stations[kind === "goggles" ? "relief" : kind];
  }
}
const nearestOf = (list, from) => {
  let best = list[0],
    d = Infinity;
  for (const p of list) {
    const q = Math.hypot(p.x - from.x, p.z - from.z);
    if (q < d) ((best = p), (d = q));
  }
  return best;
};
// The nearest one lying (or in the air) of a kind, or null. (A life ring on its wall hook counts too: it is where the ring is.)
export function lyingOne(sim, kind, from = sim.coach) {
  let best = null,
    d = Infinity;
  const look = (t) => {
    const q = Math.hypot(t.x - from.x, t.z - from.z);
    if (q < d) ((best = t), (d = q));
  };
  if (kind === "lifering") {
    for (const r of sim.lifeRings) if (r.state === "deck" || r.state === "wall") look(r);
  } else for (const f of sim.clutter) if (f.type === kind) look(f);
  if (!best) for (const f of sim.flying) if (f.type === kind) look(f);
  return best;
}
// Where to point a coach for a thing: the nearest one lying, else its home.
export const whereIs = (sim, kind, from = sim.coach) => lyingOne(sim, kind, from) || homeOf(sim, kind, from);
// Whether the only one of a tool is somewhere else than its home: in someone's hands, in the air or lying.
export function away(sim, kind) {
  for (const c of sim.coaches) if (c.carry === kind) return true;
  for (const f of sim.clutter) if (f.type === kind) return true;
  if (sim.flying) for (const f of sim.flying) if (f.type === kind) return true;
  return false;
}

// Where a coach can walk to in this pool: a grid flooded from where he starts, made once at the shift's start, from the pool's own
// plan (`venue.base` once a station has been moved: never again in the middle of a shift). A thing only lies within reach of one
// of its cells, so it can be picked up; the exact place is asked of the plan as it is now.
const CELL = 0.2,
  REACH = 4; // (cells: 0.8 m, inside `HANDS.pick`)
const maps = new WeakMap();
function walkMap(sim) {
  const v = sim.venue.base || sim.venue;
  let sum = sim.level;
  for (const b of v.obstacles) sum = (sum * 31 + b.x * 7 + b.z * 13 + b.hx + b.hz) % 1000003;
  let m = maps.get(v);
  if (m && m.sum === sum) return m;
  const d = v.deck,
    nx = Math.ceil((d.maxX - d.minX) / CELL) + 1,
    nz = Math.ceil((d.maxZ - d.minZ) / CELL) + 1,
    cells = new Uint8Array(nx * nz),
    start = Math.round((v.coachStart.x - d.minX) / CELL) * nz + Math.round((v.coachStart.z - d.minZ) / CELL),
    open = [start];
  cells[start] = 1;
  while (open.length) {
    const u = open.pop(),
      i = Math.floor(u / nz),
      j = u % nz;
    for (let k = 0; k < 4; k++) {
      const a = i + (k === 0 ? 1 : k === 1 ? -1 : 0),
        b = j + (k === 2 ? 1 : k === 3 ? -1 : 0);
      if (a < 0 || b < 0 || a >= nx || b >= nz || cells[a * nz + b]) continue;
      const x = d.minX + a * CELL,
        z = d.minZ + b * CELL;
      // (the Rooftop Pool's water is walked through too: coach.mjs `wadeable`)
      if (!v.isDeck(x, z, sim.level, COACH_TUNING.radius) && !sim.wadeable?.(x, z)) continue;
      cells[a * nz + b] = 1;
      open.push(a * nz + b);
    }
  }
  // (only where there is room to stand: a cell with the eight round it open too, so nothing lies at the end of a crack he can
  // barely walk into)
  const roomy = new Uint8Array(cells.length);
  for (let i = 1; i < nx - 1; i++)
    for (let j = 1; j < nz - 1; j++) {
      let all = cells[i * nz + j];
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) all &= cells[(i + a) * nz + j + b];
      roomy[i * nz + j] = all;
    }
  m = { sum, cells: roomy, nx, nz, x: d.minX, z: d.minZ };
  maps.set(v, m);
  return m;
}
// A thing may lie here: on the deck, clear of furniture, never in the water or over a river, and within a coach's reach.
export function landable(sim, x, z, m = walkMap(sim)) {
  const v = sim.venue;
  if (!v.isDeck(x, z, sim.level, HANDS.clear) || v.river?.overWater(x, z)) return false;
  const i = Math.round((x - m.x) / CELL),
    j = Math.round((z - m.z) / CELL);
  for (let a = Math.max(0, i - REACH); a <= Math.min(m.nx - 1, i + REACH); a++)
    for (let b = Math.max(0, j - REACH); b <= Math.min(m.nz - 1, j + REACH); b++)
      if (m.cells[a * m.nz + b] && (a - i) * (a - i) + (b - j) * (b - j) <= REACH * REACH) return true;
  return false;
}
// A long thing lies the way it was thrown, turned until it is clear of furniture and water all along (eight tries).
function layDown(sim, t, heading) {
  t.angle = heading;
  const half = (LONG[t.type] || 0) / 2;
  if (!half) return;
  for (let k = 0; k < 8; k++) {
    // (turned a little one way, then the other, further each time)
    const a = heading + ((k % 2 ? -1 : 1) * Math.ceil(k / 2) * Math.PI) / 8,
      dx = Math.sin(a) * half,
      dz = Math.cos(a) * half;
    let clear = true;
    for (let s = -1; s <= 1 && clear; s += 0.25) clear = onDeck(sim, t.x + dx * s, t.z + dz * s);
    if (clear) {
      t.angle = a;
      return;
    }
  }
}
const onDeck = (sim, x, z, clear = 0) =>
  sim.venue.isDeck(x, z, sim.level, clear) && !sim.venue.river?.overWater(x, z);

// The point of a thing nearest to somewhere, its distance: a long one is a line, turned `angle`.
const near = { x: 0, z: 0, d: 0 };
export function nearestPoint(t, x, z) {
  const half = (LONG[t.type] || 0) / 2;
  let px = t.x,
    pz = t.z;
  if (half) {
    const sx = Math.sin(t.angle || 0),
      sz = Math.cos(t.angle || 0),
      along = Math.max(-half, Math.min(half, (x - t.x) * sx + (z - t.z) * sz));
    px += sx * along;
    pz += sz * along;
  }
  near.x = px;
  near.z = pz;
  near.d = Math.hypot(x - px, z - pz);
  return near;
}

// ---- in the hands, and out of them ------------------------------------------------------------------------------------------

// The state the one-of-a-kind tools keep about themselves (the views read it: the hook is empty while they are about).
function toolState(sim, kind, where) {
  if (kind === "mop") sim.mopState.state = where === "coach" ? "coach" : where;
  else if (kind === "fishnet") sim.fishNet.state = where;
  else if (kind === "flashlight") sim.flashlight.state = where;
  else if (kind === "medkit") sim.medkit.state = where;
}
// What the coach holds, as a thing of its own: his hands are empty after.
function takeOut(sim, c) {
  const t = { type: c.carry };
  if (c.carry === "goggles") t.owner = c.carryOwner;
  else if (c.carry === "lifering") t.ring = c.carryOwner;
  else if (c.carry === "skimmer") {
    t.load = !!c.skimmerLoaded;
    c.skimmerLoaded = false;
    c.scoopTimer = 0;
  } else if (c.carry === "fishnet") {
    t.load = !!c.netLoaded;
    c.netLoaded = false;
  } else if (c.carry === "tray") {
    t.glasses = c.tray || 0;
    c.tray = 0;
  }
  c.carry = null;
  c.carryOwner = null;
  c.goal = null;
  c.slipCooldown = Math.max(c.slipCooldown, 1);
  return t;
}
// A thing into a coach's (empty) hands: a loaded net keeps its load, a tray its glasses.
export function intoHands(sim, c, t) {
  c.carry = t.type;
  c.carryOwner = t.type === "lifering" ? t.ring : (t.owner ?? null);
  if (t.type === "skimmer") c.skimmerLoaded = !!t.load;
  else if (t.type === "fishnet") {
    c.netLoaded = !!t.load;
    c.rescueEntryArmed = true;
  } else if (t.type === "tray") c.tray = t.glasses || 0;
  else if (t.type === "lifering") {
    c.rescueEntryArmed = true;
    Object.assign(sim.lifeRings[t.ring], { state: "coach", owner: null, put: false });
  }
  toolState(sim, t.type, "coach");
}
// A thing comes to rest on the deck.
function rest(sim, t, x, z, heading, by) {
  if (t.type === "lifering") {
    const r = sim.lifeRings[t.ring];
    Object.assign(r, {
      state: "deck",
      owner: null,
      x,
      z,
      angle: heading,
      put: true,
      by,
      at: sim.arrivalTime,
    });
    r.fell = null;
    return r;
  }
  const f = {
    id: ++sim.uid,
    type: t.type,
    x,
    z,
    angle: heading,
    put: true,
    by,
    at: sim.arrivalTime,
    owner: t.owner,
    load: t.load,
    glasses: t.glasses,
    fell: null,
  };
  layDown(sim, f, heading);
  sim.clutter.push(f);
  toolState(sim, t.type, "deck");
  if (ENDLESS.includes(f.type)) {
    let n = 0,
      oldest = -1;
    for (let i = 0; i < sim.clutter.length; i++)
      if (ENDLESS.includes(sim.clutter[i].type)) {
        n++;
        if (oldest < 0) oldest = i;
      }
    if (n > HANDS.endless) sim.clutter.splice(oldest, 1);
  }
  return f;
}

// What only ever is in a coach's hands down in a room under a pool (incidents/leak.mjs JOBS: the plant rooms' hammer, the furnace's
// wood): never put down, thrown or carried upstairs.
export const isRoomTool = (item) => item === "hammer" || item === "wood";
// Whether this coach can let go of what he holds now: not the plant room's hammer (nor the furnace's wood), and not while swimming,
// wading, sliding, slipping, in the middle of a job or down below.
export function canLet(sim) {
  const c = sim.coach;
  return (
    dropOn(sim) &&
    !!c.carry &&
    !isRoomTool(c.carry) &&
    sim.canInteract() &&
    !c.wading &&
    !c.sliding &&
    !c.below &&
    !c.calming &&
    !c.massaging
  );
}
// At his feet, half a metre behind him.
function atFeet(sim) {
  const c = sim.coach,
    x = c.x - Math.sin(c.angle) * HANDS.behind,
    z = c.z - Math.cos(c.angle) * HANDS.behind;
  return landable(sim, x, z) ? { x, z } : nearestFree(sim, c);
}
// Where he stands, or the nearest place to it where a thing may lie (he may be on a stepping stone, or a bridge over the river).
function nearestFree(sim, from) {
  // (where a coach stands is within a coach's reach, whatever the grid says)
  if (onDeck(sim, from.x, from.z, HANDS.clear) || landable(sim, from.x, from.z))
    return { x: from.x, z: from.z };
  for (let r = 0.3; r <= 14; r += 0.3)
    for (let k = 0; k < 16; k++) {
      const x = from.x + Math.sin((k * Math.PI) / 8) * r,
        z = from.z + Math.cos((k * Math.PI) / 8) * r;
      if (landable(sim, x, z)) return { x, z };
    }
  return { x: from.x, z: from.z };
}
// The plan has changed (a station dragged somewhere else, or all put back): `sim.venue` is a new one and `was` the one before.
// What lies where something now stands, and stood nowhere before, is moved to the nearest place it may lie. With nothing in the
// way, nothing changes. Call it after each change of plan.
export function makeRoom(sim, was) {
  const v = sim.venue;
  if (!dropOn(sim)) return 0;
  const moved = v.obstacles.filter(
    (o) =>
      sim.level >= (o.minLevel || 0) &&
      !was.obstacles.some((b) => b.x === o.x && b.z === o.z && b.hx === o.hx && b.hz === o.hz),
  );
  if (!moved.length) return 0;
  const under = (x, z) =>
    moved.some((o) => Math.abs(x - o.x) < o.hx + HANDS.clear && Math.abs(z - o.z) < o.hz + HANDS.clear);
  // (a long one by its whole length)
  const blocked = (t) => {
    const half = (LONG[t.type] || 0) / 2,
      sx = Math.sin(t.angle || 0),
      sz = Math.cos(t.angle || 0);
    for (let s = -1; s <= 1; s += 0.25) if (under(t.x + sx * half * s, t.z + sz * half * s)) return true;
    return false;
  };
  let n = 0;
  const shift = (t, type) => {
    const at = { type, x: t.x, z: t.z, angle: t.angle || 0 };
    if (!blocked(at)) return;
    // (nearest first, ring by ring)
    search: for (let r = 0.3; r <= 14; r += 0.3)
      for (let k = 0; k < 16; k++) {
        at.x = t.x + Math.sin((k * Math.PI) / 8) * r;
        at.z = t.z + Math.cos((k * Math.PI) / 8) * r;
        if (!landable(sim, at.x, at.z)) continue;
        layDown(sim, at, t.angle || 0);
        if (!blocked(at)) break search;
      }
    t.x = at.x;
    t.z = at.z;
    if (t.angle !== undefined) t.angle = at.angle;
    n++;
  };
  for (const f of sim.clutter) shift(f, f.type);
  for (const r of sim.lifeRings) if (r.state === "deck") shift(r, "lifering");
  for (const f of sim.flying || []) shift(f, f.type);
  return n;
}
export function putDown(sim) {
  if (!canLet(sim)) return false;
  const c = sim.coach,
    at = atFeet(sim),
    t = takeOut(sim, c);
  rest(sim, t, at.x, at.z, c.angle, sim.actor || 0);
  sim.emit("thing-down", { x: at.x, z: at.z, item: t.type, coach: sim.actor || 0 });
  return true;
}
// Where a thing falls when it is let go of from wherever the coach is (he left the crew, or walked into the plant room): at his feet,
// or the nearest place it can lie.
export function letFall(sim, from = sim.coach) {
  const c = sim.coach;
  if (!c.carry) return false;
  const { x, z } = nearestFree(sim, from),
    t = takeOut(sim, c);
  rest(sim, t, x, z, c.angle, sim.actor || 0);
  return true;
}

// ---- the throw ---------------------------------------------------------------------------------------------------------------

// Whether this guest wants exactly this thing.
export function wants(sim, p, type, owner, glasses) {
  if (type === "tray") return glasses > 0 && p.problem === "drink";
  if (!["queue", "enter", "swim"].includes(p.status) || (sim.venue.river && p.away)) return false;
  if (type === "fins") return !!p.needsFins && !p.hasFins;
  if (type === "relief") return p.problem === "eyes";
  if (type === "goggles") return p.id === owner && p.problem === "goggles";
  return false;
}
function catcherNear(sim, t, x, z) {
  let best = null,
    d = HANDS.catch;
  for (const p of sim.people) {
    const q = Math.hypot(p.x - x, p.z - z);
    if (q <= d && wants(sim, p, t.type, t.owner, t.glasses)) ((best = p), (d = q));
  }
  return best;
}
// Where a throw at (x, z) would come down, and who would catch it there (the page draws this while the player aims): the farthest
// free place on the line from the coach to the point, which is never past `HANDS.reach`; his feet if there is none.
const held = { type: null, owner: null, glasses: 0 };
export function aimThrow(sim, x, z, out = {}) {
  const c = sim.coach;
  let dx, dz;
  if (Number.isFinite(x) && Number.isFinite(z)) {
    dx = x - c.x;
    dz = z - c.z;
  } else {
    const a = c.lookAngle ?? c.angle;
    dx = Math.sin(a) * HANDS.ahead;
    dz = Math.cos(a) * HANDS.ahead;
  }
  const length = Math.hypot(dx, dz),
    ux = length ? dx / length : Math.sin(c.angle),
    uz = length ? dz / length : Math.cos(c.angle),
    far = Math.min(HANDS.reach, length);
  const t = held;
  t.type = c.carry;
  t.owner = c.carryOwner;
  t.glasses = c.tray;
  // (aimed at a guest who wants it, on the deck or in the water: it goes to them)
  let guest = catcherNear(sim, t, c.x + ux * far, c.z + uz * far);
  let lx = c.x,
    lz = c.z,
    found = false;
  if (guest) {
    lx = guest.x;
    lz = guest.z;
  } else {
    for (let d = far; d > 0.05; d -= 0.1)
      if (landable(sim, c.x + ux * d, c.z + uz * d)) {
        lx = c.x + ux * d;
        lz = c.z + uz * d;
        found = true;
        break;
      }
    if (!found) ({ x: lx, z: lz } = atFeet(sim));
    guest = catcherNear(sim, t, lx, lz);
    if (guest) {
      lx = guest.x;
      lz = guest.z;
    }
  }
  out.x = lx;
  out.z = lz;
  out.heading = length ? Math.atan2(ux, uz) : c.angle;
  out.guest = guest?.id ?? null;
  return out;
}
export function throwItem(sim, x, z) {
  if (!canLet(sim)) return false;
  const c = sim.coach,
    aim = aimThrow(sim, x, z),
    t = takeOut(sim, c),
    d = Math.hypot(aim.x - c.x, aim.z - c.z),
    [short, long] = HANDS.flight;
  c.angle = aim.heading;
  const f = {
    ...t,
    id: ++sim.uid,
    fromX: c.x,
    fromZ: c.z,
    x: aim.x,
    z: aim.z,
    angle: aim.heading,
    t: 0,
    duration: short + (long - short) * Math.min(1, d / HANDS.reach),
    by: sim.actor || 0,
    guest: aim.guest,
  };
  sim.flying.push(f);
  toolState(sim, t.type, "air");
  if (t.type === "lifering") Object.assign(sim.lifeRings[t.ring], { state: "air", owner: null });
  sim.emit("thing-throw", { x: c.x, z: c.z, item: t.type, thing: f.id, coach: f.by });
  return true;
}
// A thing comes down: into a guest's or a coach's hands, or onto the deck (a tray of margaritas spills).
function land(sim, f) {
  let guest = f.guest != null ? sim.get(f.guest) : null;
  if (!guest || !wants(sim, guest, f.type, f.owner, f.glasses)) {
    // (they have moved on, or been served by someone else: then it comes down on the deck, never in the water)
    if (!landable(sim, f.x, f.z)) {
      const dx = f.x - f.fromX,
        dz = f.z - f.fromZ,
        d = Math.hypot(dx, dz) || 1;
      let { x, z } = nearestFree(sim, { x: f.fromX, z: f.fromZ });
      for (let s = d; s > 0.05; s -= 0.1)
        if (landable(sim, f.fromX + (dx / d) * s, f.fromZ + (dz / d) * s)) {
          x = f.fromX + (dx / d) * s;
          z = f.fromZ + (dz / d) * s;
          break;
        }
      f.x = x;
      f.z = z;
    }
    guest = catcherNear(sim, f, f.x, f.z);
  }
  if (guest) {
    const to = { x: guest.x, z: guest.z };
    sim.emit("thing-land", { x: to.x, z: to.z, item: f.type, thing: f.id, caught: true });
    // (one margarita is caught; the rest of a thrown tray is gone, the bar has more)
    if (f.type === "tray") drinkGiven(sim, guest);
    else {
      sim.handOver(guest, f.type);
      sim.emit("handoff", { x: to.x, z: to.z, id: guest.id, item: f.type, to, thrown: true, coach: f.by });
    }
    return;
  }
  const catcher = sim.coaches.findIndex(
    (c, i) =>
      i !== f.by &&
      !c.carry &&
      !c.swimming &&
      !c.waterTransition &&
      !c.below &&
      !c.busy &&
      !c.calming &&
      !c.massaging &&
      !(c.slipTime > 0) &&
      Math.hypot(c.x - f.x, c.z - f.z) <= HANDS.catch,
  );
  if (catcher >= 0) {
    const c = sim.coaches[catcher];
    intoHands(sim, c, f);
    c.feedback = 0.25;
    sim.emit("thing-land", { x: c.x, z: c.z, item: f.type, thing: f.id, caught: true, coach: catcher });
    sim.emit("pickup", { x: c.x, z: c.z, coach: catcher });
    return;
  }
  if (f.type === "tray") {
    sim.emit("thing-land", { x: f.x, z: f.z, item: "tray", thing: f.id, spilt: true });
    sim.emit("tray-spill", { x: f.x, z: f.z });
    addWetSpot(sim, f.x, f.z, "Margaritas all over the deck! Someone will slip.");
    return;
  }
  rest(sim, f, f.x, f.z, f.angle, f.by);
  sim.emit("thing-land", { x: f.x, z: f.z, item: f.type, thing: f.id });
}

// ---- picking up, and E with full hands ----------------------------------------------------------------------------------------

// A lying thing into the coach's hands, what he held going down first. (The caller has seen that he is in reach.)
export function takeUp(sim, f) {
  const c = sim.coach;
  if (c.carry && !putDown(sim)) return false;
  sim.clutter = sim.clutter.filter((a) => a !== f);
  intoHands(sim, c, f);
  return true;
}

// E with full hands, best first: use it and put it back (the options as they are), do a job that wants empty hands, take another thing
// from the station or hook beside him, take a lying thing, choose a waiting guest, put it down. For the jobs and the takes what he
// held drops at his feet first. Each group is ranked a hundred above the last.
const TAKES = ["fetch", "skimmer", "fishnet", "flashlight", "treats", "medkit", "mop", "lifering"];
export function fullHands(sim, options) {
  const c = sim.coach;
  for (let i = options.length - 1; i >= 0; i--) if (options[i].kind === "drop-fins") options.splice(i, 1);
  if (!canLet(sim)) return;
  const held = c.carry,
    empty = [];
  // (what would be on offer with empty hands: asked, and his hands as they were straight after)
  c.carry = null;
  sim.collectInteractions(empty);
  c.carry = held;
  // (a hint and no job, the dark fuse box: never at the price of what he holds. Under putting it down, so E does not take it;
  // a click on the box still guides)
  for (const o of options) if (o.kind === "dark-fusebox") o.rank = 1001;
  const offered = options.length;
  for (const o of empty) {
    let group;
    if (o.kind === "select") group = 400;
    else if (o.kind === "pickup") {
      const f = sim.clutter.find((a) => a.id === o.id);
      if (!f || (f.type === held && held !== "goggles") || justLet(sim, f)) continue;
      group = 300;
    } else if (TAKES.includes(o.kind)) {
      const item = o.kind === "fetch" ? o.item : o.kind;
      if (item === held || (item === "fins" && !sim.finsAvailable)) continue;
      if (item === "lifering" && justLet(sim, sim.lifeRings[o.ringId])) continue;
      group = 200;
    } else group = 100;
    let twice = false;
    for (let i = 0; i < offered && !twice; i++)
      twice = options[i].kind === o.kind && options[i].id === o.id && options[i].label === o.label;
    if (twice) continue;
    const run = o.run;
    options.push({
      ...o,
      rank: group + o.rank / 1000,
      drops: group < 400,
      run: group < 400 ? () => putDown(sim) && run() : run,
    });
  }
  options.push({
    kind: "put-down",
    label: "Put down the " + thingName(sim, held),
    x: c.x,
    z: c.z,
    rank: 1000,
    run: () => putDown(sim),
  });
}
const justLet = (sim, t) => !!t && t.by === (sim.actor || 0) && sim.arrivalTime - t.at < HANDS.again;

// ---- guests fall over what lies about ------------------------------------------------------------------------------------------

// What this walking guest would fall over here, or null. (Every tick for every walker: it makes nothing.)
export function tripThing(sim, p) {
  for (const f of sim.clutter) {
    // (tubes that riders and surfers leave trip nobody, as before: a tube a coach put down does)
    if (f.type === "fins" && !f.put && sim.tubes()) continue;
    if (f.fell && f.fell.includes(p.id)) continue;
    if (nearestPoint(f, p.x, p.z).d < (LONG[f.type] ? HANDS.pole : HANDS.trip)) return f;
  }
  for (const r of sim.lifeRings)
    if (r.state === "deck" && r.put && !(r.fell && r.fell.includes(p.id))) {
      if (Math.hypot(p.x - r.x, p.z - r.z) < HANDS.trip) return r;
    }
  return null;
}
// They fall (the slip itself is sim.mjs tickDeckTrip's): it costs what a wet spot does, and the thing skids out of their way.
export function trippedOver(sim, p, t) {
  const type = t.type || "lifering";
  (t.fell ||= []).push(p.id);
  p.h = Math.max(0, p.h - (HANDS.mood - 6));
  p.deckPenalty = (p.deckPenalty || 0) + (HANDS.mood - 6);
  sim.score -= HANDS.penalty;
  sim.stats.trips = (sim.stats.trips || 0) + 1;
  sim.breakStreak("slip", p);
  // sideways from the way they walk, to the side it is already on if that is deck
  const sx = Math.cos(p.angle || 0),
    sz = -Math.sin(p.angle || 0),
    side = (t.x - p.x) * sx + (t.z - p.z) * sz < 0 ? -1 : 1,
    from = { x: t.x, z: t.z };
  for (const way of [side, -side]) {
    const x = t.x + sx * way * HANDS.skid,
      z = t.z + sz * way * HANDS.skid;
    if (!landable(sim, x, z)) continue;
    t.x = x;
    t.z = z;
    if (LONG[type]) layDown(sim, t, t.angle || 0);
    break;
  }
  sim.emit("points", { x: p.x, z: p.z, value: -HANDS.penalty });
  sim.emit("trip", { id: p.id, item: type, thing: t.id, x: t.x, z: t.z, from });
  if (sim.stats.trips <= 2 || sim.time - (sim.tripToast ?? -99) > 15) {
    sim.tripToast = sim.time;
    sim.emit("toast", {
      text: p.name + " tripped over the " + thingName(sim, type) + "! −" + HANDS.penalty,
      warning: true,
    });
  }
}

// On the cruise ship what lies about slides with the swell as the people do, and stays on deck (ship.mjs driftDeck).
export function slideThings(sim, dz) {
  for (const f of sim.clutter) if (landable(sim, f.x, f.z + dz)) f.z += dz;
  for (const r of sim.lifeRings) if (r.state === "deck" && landable(sim, r.x, r.z + dz)) r.z += dz;
}

// ---- in the shift's systems (chaos.mjs SYSTEMS): the flights ------------------------------------------------------------------

export const Hands = {
  key: "hands",
  init(sim) {
    sim.flying = [];
  },
  // No incident: never counted, never planned.
  isActive: () => false,
  finCount: (sim) => sim.flying.filter((f) => f.type === "fins").length,
  update(sim, dt) {
    // (made in the shift's first tick, not in the frame of the first throw)
    if (!sim.walkMade && dropOn(sim)) sim.walkMade = !!walkMap(sim);
    for (let i = 0; i < sim.flying.length; i++) {
      const f = sim.flying[i];
      f.t += dt;
      if (f.t < f.duration) continue;
      sim.flying.splice(i--, 1);
      land(sim, f);
    }
  },
};
