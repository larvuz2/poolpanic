// 🏃 The runner (25 December 2026, the creator: "there's always something to do, like you're never finished until the time runs
// out"; the game is called No Running!). A kid comes out of a door and tears round the pool. The warning is the kid at the door and
// the sticker; the prevention window is the run itself (9 s, 7 later on), in which a coach only has to get near (about 3 m) and
// press E: the whistle, NO RUNNING!, the kid skids to a stop and walks out, sheepish. The comic failure is the kid flying on the
// wet tiles: a few points, the moods of whoever stood by and the streak. The recovery is physical: the wet spot left behind, to mop
// (wet.mjs). From level 8, or with a crew, sometimes two of them playing tag: one whistle stops both if both are near.
//
// A small job, not one of the big incidents: `isActive` stays false, so it never counts towards how many may run at once
// (`runnerActive` says whether one is still to be dealt with). The flow director starts them when the deck is quiet (`filler`);
// `triggerChaos("runner")` and a plan entry start one too. Its numbers come from a random stream of its own, and the visitor it
// spawns leaves the incidents' stream as it found it, so nothing else in the shift moves.
//
// The kid runs a lap on a way worked out once a venue, when the shift is made (never in the frame the kid arrives): a grid of the
// deck a coach can walk (`venue.isDeck`), so it never crosses water, a wall or a counter, in any of the pools.
import { addWetSpot } from "./wet.mjs";
import { slideRound } from "../layout.mjs";

export const RUNNER = {
  perShift: 2, // the director's limit for one coach…
  perShiftCrew: 3, // …and for a crew
  rest: 0.25, // the share of shifts with none at all: a shift must not have everything every time
  gap: 20, // s between two of them, at the least
  fuse: 9, // s of running before the fall…
  fuseLate: 7, // …from level `late`
  late: 8,
  speed: 3.4, // m/s (a coach does 7.6)
  speedLate: 4,
  door: 2, // m/s out of the door
  ready: 0.5, // s on their marks, just outside it
  reach: 3, // m: near enough for the whistle
  pairFrom: 8, // the first level with two playing tag (a crew has them at any level)
  pairChance: 0.4,
  pairLag: 0.55, // s the second is behind the first
  tagTogether: 3.5, // m: this near each other, one tag for the two
  points: 60, // for the first one stopped by a whistle
  second: 30, // and for the other, on the same whistle or a later one
  penalty: 30, // points lost when one goes flying
  mood: 8, // happiness lost by whoever stands within `moodReach` of the fall
  moodReach: 3,
  skid: 0.6, // s
  sheepish: 0.9, // s of head-scratching before walking out
  walk: 2.2, // and out, past the pool
  fly: 0.6,
  down: 1.3,
};
const T = RUNNER;
export const RUNNER_NAMES = ["Timmy", "Benji", "Arlo", "Ollie", "Max", "Leo"];
// The stages in which a runner can still be whistled, and those in which they are not dealt with yet.
const RUNNING = new Set(["entering", "ready", "running"]);
const PENDING = new Set(["entering", "ready", "running", "skid", "flying", "down"]);

function runnerRandom(sim) {
  if (!sim.runnerSeed) sim.runnerSeed = (sim.seed ^ 0x6c8e9cf5) >>> 0 || 11;
  sim.runnerSeed = (Math.imul(sim.runnerSeed, 1664525) + 1013904223) >>> 0;
  return sim.runnerSeed / 4294967296;
}

// Still to be dealt with: somebody running, skidding or flying.
export const runnerActive = (sim) => !!sim.runners?.some((r) => PENDING.has(r.stage));
// How many still need a whistle (counted with no list made: asked often).
export function runnersLoose(sim) {
  let n = 0;
  for (const r of sim.runners || []) if (RUNNING.has(r.stage)) n++;
  return n;
}
export const runnerFuse = (level) => (level >= T.late ? T.fuseLate : T.fuse);
export const runnerSpeed = (level) => (level >= T.late ? T.speedLate : T.speed);

// ------------------------------------------------------------------------------------------------------------------------------
// The way round, once a venue.
const CELL = 0.35,
  CLEAR = 0.3;
const laps = new WeakMap();
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function* deckGrid(venue) {
  const d = venue.deck,
    nx = Math.floor((d.maxX - d.minX) / CELL) + 1,
    nz = Math.floor((d.maxZ - d.minZ) / CELL) + 1,
    open = new Uint8Array(nx * nz),
    grid = {
      nx,
      nz,
      open,
      at: (k) => ({ x: d.minX + (k % nx) * CELL, z: d.minZ + Math.floor(k / nx) * CELL }),
    };
  for (let k = 0; k < open.length; k++) {
    const p = grid.at(k);
    open[k] = venue.isDeck(p.x, p.z, 3, CLEAR) ? 1 : 0;
    if (k % 150 === 149) yield;
  }
  return grid;
}
// The cells a walker can reach from `start` (a list of flags).
function component(grid, start) {
  const seen = new Uint8Array(grid.open.length),
    todo = [start];
  seen[start] = 1;
  while (todo.length) {
    const k = todo.pop();
    for (const n of neighbours(grid, k))
      if (!seen[n]) {
        seen[n] = 1;
        todo.push(n);
      }
  }
  return seen;
}
function neighbours(grid, k) {
  const { nx, nz, open } = grid,
    x = k % nx,
    z = Math.floor(k / nx),
    out = [];
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++) {
      if ((!dx && !dz) || x + dx < 0 || x + dx >= nx || z + dz < 0 || z + dz >= nz) continue;
      const n = k + dx + dz * nx;
      // (no corner cut)
      if (!open[n] || (dx && dz && (!open[k + dx] || !open[k + dz * nx]))) continue;
      out.push(n);
    }
  return out;
}
function nearestCell(grid, p, among = grid.open) {
  let best = -1,
    far = Infinity;
  for (let k = 0; k < among.length; k++) {
    if (!among[k]) continue;
    const d = gap(grid.at(k), p);
    if (d < far) ((far = d), (best = k));
  }
  return { k: best, d: far };
}
// A* over the grid, then pulled straight wherever the straight line stays on the deck.
function* walkWay(venue, grid, from, to) {
  const cost = new Float32Array(grid.open.length).fill(Infinity),
    prev = new Int32Array(grid.open.length).fill(-1),
    goal = grid.at(to),
    heap = [[gap(grid.at(from), goal), from]];
  cost[from] = 0;
  const push = (item) => {
      heap.push(item);
      for (let i = heap.length - 1; i > 0;) {
        const up = (i - 1) >> 1;
        if (heap[up][0] <= heap[i][0]) break;
        [heap[up], heap[i]] = [heap[i], heap[up]];
        i = up;
      }
    },
    pop = () => {
      const top = heap[0],
        last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) {
          let low = i;
          for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[low][0]) low = c;
          if (low === i) break;
          [heap[low], heap[i]] = [heap[i], heap[low]];
          i = low;
        }
      }
      return top;
    };
  for (let popped = 1; heap.length; popped++) {
    if (popped % 60 === 0) yield;
    const k = pop()[1];
    if (k === to) break;
    const a = grid.at(k);
    for (const n of neighbours(grid, k)) {
      const b = grid.at(n),
        c = cost[k] + gap(a, b);
      if (c >= cost[n] - 1e-4) continue;
      cost[n] = c;
      prev[n] = k;
      push([c + gap(b, goal), n]);
    }
  }
  if (from !== to && prev[to] < 0) return null;
  const cells = [];
  for (let k = to; k >= 0; k = k === from ? -1 : prev[k]) cells.unshift(grid.at(k));
  const out = [cells[0]];
  for (let i = 0; i < cells.length - 1;) {
    let j = cells.length - 1;
    for (; j > i + 1 && !straight(venue, cells[i], cells[j]); j--) if (j % 2 === 0) yield;
    out.push(cells[j]);
    i = j;
  }
  return out;
}
function straight(venue, a, b) {
  const n = Math.ceil(gap(a, b) / 0.12);
  for (let i = 1; i < n; i++)
    if (!venue.isDeck(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, 3, 0.26)) return false;
  return true;
}
// Where a lap passes: round the basin; along both banks of the Lazy River; a ring of the hot springs' snow.
function anchors(venue) {
  const river = venue.river;
  if (river) {
    const out = [],
      steps = 3;
    for (const side of [-1, 1])
      for (let i = 0; i <= steps; i++) {
        const t = side < 0 ? i / steps : 1 - i / steps;
        out.push(river.point(river.start + 5 + t * (river.end - river.start - 10), side * (river.w + 1.2)));
      }
    return out;
  }
  if (venue.onsen) {
    const d = venue.deck,
      cx = (d.minX + d.maxX) / 2,
      cz = (d.minZ + d.maxZ) / 2;
    return Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return {
        x: cx + Math.sin(a) * (d.maxX - d.minX) * 0.3,
        z: cz + Math.cos(a) * (d.maxZ - d.minZ) * 0.34,
      };
    });
  }
  const P = venue.pool,
    x = P.solidX + 1.1,
    z = P.solidZ + 1.3;
  return [
    { x: -x, z: -z },
    { x: -x, z: 0 },
    { x: -x, z },
    { x: 0, z },
    { x, z },
    { x, z: 0 },
    { x, z: -z },
    { x: 0, z: -z },
  ];
}
// A polyline with the metres along it to each point.
function measured(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + gap(pts[i - 1], pts[i]));
  return { pts, cum, length: cum.at(-1) };
}
// The runner's ways for a venue: {loop, routes: {"side,dir"}}, each route from just outside a door once round and a half.
export function runnerLap(venue) {
  let lap = laps.get(venue);
  if (lap) return lap;
  const steps = laying.get(venue) || lay(venue);
  for (;;) {
    const step = steps.next();
    if (step.done) return laps.get(venue);
  }
}
// The same a few milliseconds at a time (2 January 2027): a station moved makes a new plan, and the whole lap worked out in the
// frame the next runner arrived in took 60 ms. The page calls this from its idle time until it says true; a runner who comes
// first finishes it.
const laying = new WeakMap();
export function prepareRunnerLap(venue, budget = 3) {
  if (laps.has(venue)) return true;
  let steps = laying.get(venue);
  if (!steps) laying.set(venue, (steps = lay(venue)));
  const from = performance.now();
  do if (steps.next().done) return true;
  while (performance.now() - from < budget);
  return false;
}
function* lay(venue) {
  const grid = yield* deckGrid(venue),
    door = venue.arrival,
    starts = [-1, 1].map((side) => nearestCell(grid, door.at(side, "outside")).k),
    reach = component(grid, starts[0]),
    cells = [];
  yield;
  for (const a of anchors(venue)) {
    const near = nearestCell(grid, a, reach);
    yield;
    if (near.k >= 0 && near.d < 3.6 && near.k !== cells.at(-1)) cells.push(near.k);
  }
  const loop = [];
  for (let i = 0; i < cells.length; i++) {
    yield;
    const way = yield* walkWay(venue, grid, cells[i], cells[(i + 1) % cells.length]);
    if (way) loop.push(...way.slice(loop.length ? 1 : 0));
  }
  if (loop.length > 1 && gap(loop[0], loop.at(-1)) < 0.05) loop.pop();
  const routes = {};
  for (const [s, side] of [-1, 1].entries())
    for (const dir of [-1, 1]) {
      yield;
      const out = door.at(side, "outside");
      const own = component(grid, starts[s]);
      yield;
      let start = nearestCell(grid, out, own).k,
        join = 0;
      for (let i = 1; i < loop.length; i++) if (gap(loop[i], out) < gap(loop[join], out)) join = i;
      const lead = (yield* walkWay(venue, grid, start, nearestCell(grid, loop[join], reach).k)) || [
          loop[join],
        ],
        pts = [{ x: out.x, z: out.z }, ...lead];
      for (let n = 1; n < loop.length * 2; n++) {
        const p = loop[(((join + dir * n) % loop.length) + loop.length) % loop.length];
        if (gap(p, pts.at(-1)) > 0.05) pts.push(p);
      }
      routes[side + "," + dir] = measured(pts);
    }
  laps.set(venue, { loop, routes });
}
// The point `s` metres along a route, into `v` (its angle the way it goes), with nothing made: `r.seg` remembers where it was.
function place(v, r, s) {
  const { pts, cum } = r.route;
  let i = r.seg;
  while (i < pts.length - 2 && cum[i + 1] <= s) i++;
  r.seg = i;
  const a = pts[i],
    b = pts[i + 1],
    len = cum[i + 1] - cum[i] || 1,
    k = Math.max(0, Math.min(1, (s - cum[i]) / len));
  v.x = a.x + (b.x - a.x) * k;
  v.z = a.z + (b.z - a.z) * k;
  v.angle = Math.atan2(b.x - a.x, b.z - a.z);
}

// Round a station the player has set down in the way (2 January 2027: a kid already running went straight through it). The
// way round the pool stays as it was (`r.s` runs on along it); while its point is inside a moved thing's box, or the kid is off
// it, the kid's body makes for the next clear point of it, stepping round the box, a little faster than running, and is on the
// route again once it has caught up. With nothing moved, the kid is the route's own point, to the last bit.
const ROOM = 0.26, // (a walker's half width, as layout.mjs slides them round)
  CHASE = 1.35;
const at = { x: 0, z: 0, angle: 0 },
  slid = { x: 0, z: 0 };
function blocked(venue, x, z) {
  const boxes = venue.boxes;
  for (let i = 0; i < boxes.length; i++)
    if (Math.abs(x - boxes[i].x) < boxes[i].hx + ROOM && Math.abs(z - boxes[i].z) < boxes[i].hz + ROOM)
      return true;
  return false;
}
function run(sim, r, v, dt) {
  const venue = sim.venue;
  if (!venue.places) {
    r.off = false;
    return place(v, r, r.s);
  }
  place(at, r, r.s);
  const inside = blocked(venue, at.x, at.z);
  if (!inside && !r.off) return place(v, r, r.s);
  // The next point of the way that is clear (looked for ahead without losing the kid's place on it).
  const seg = r.seg;
  for (let ahead = 0.25; ahead <= 6 && blocked(venue, at.x, at.z); ahead += 0.25) place(at, r, r.s + ahead);
  r.seg = seg;
  const dx = at.x - v.x,
    dz = at.z - v.z,
    d = Math.hypot(dx, dz),
    move = runnerSpeed(sim.level) * CHASE * dt;
  if (d <= move && !inside) {
    r.off = false;
    return place(v, r, r.s);
  }
  r.off = true;
  if (d < 1e-6) return;
  const k = Math.min(1, move / d);
  slideRound(venue, v.x, v.z, v.x + dx * k, v.z + dz * k, move, at.x, at.z, slid);
  if (slid.x !== v.x || slid.z !== v.z) v.angle = Math.atan2(slid.x - v.x, slid.z - v.z);
  v.x = slid.x;
  v.z = slid.z;
}

// ------------------------------------------------------------------------------------------------------------------------------
// Whether the director may send one now (its limits); a trigger, a plan entry or a lesson asks only `canStart`.
function allowed(sim) {
  const limit = sim.coaches.length > 1 ? T.perShiftCrew : T.perShift;
  return (
    !sim.config.tutorial &&
    (sim.runnerCount || 0) < limit &&
    sim.arrivalTime - (sim.runnerAt ?? -Infinity) >= T.gap &&
    sim.config.duration - sim.time > runnerFuse(sim.level) + 2 &&
    !["announce", "live"].includes(sim.big?.stage)
  );
}
// (one on their way out, after a whistle or a fall, is no reason to wait)
const clear = (sim) =>
  sim.status === "playing" && !runnerActive(sim) && !sim.rescue && !sim.cleanup && !sim.closed;

function spawn(sim, side, dir, lag, name, pair) {
  const route = runnerLap(sim.venue).routes[side + "," + dir],
    seed = sim.chaosSeed;
  const v = sim.spawnVisitor("runner", {
    side,
    systemKey: "runner",
    name,
    skin: 0,
    phase: lag,
    hold: lag,
    pair,
  });
  sim.chaosSeed = seed; // (the incidents' stream is left as it was)
  v.path = [];
  sim.runners.push({ id: v.id, route, seg: 0, s: 0, stage: "entering", t: 0, lag, off: false });
}

// The whistle: every runner near enough to this coach skids to a stop.
export function whistle(sim) {
  if (!sim.canInteract()) return false;
  const c = sim.coach;
  let stopped = 0;
  for (const r of sim.runners) {
    const v = sim.visitor(r.id);
    if (!v || !RUNNING.has(r.stage) || v.hold > 0 || gap(c, v) > T.reach) continue;
    const value = sim.runnerStopped ? T.second : T.points;
    sim.runnerStopped = true;
    r.stage = v.status = "skid";
    r.t = 0;
    stopped++;
    sim.score += value;
    // (a small job: never one of the troubles prevented, which a wish, a challenge and a perk count)
    sim.stats.runnersStopped = (sim.stats.runnersStopped || 0) + 1;
    sim.emit("points", { x: v.x, z: v.z, value });
    // (the words over the coach; one more for the streak)
    sim.save("runner", c, value, { name: v.name });
  }
  if (!stopped) return false;
  c.angle = c.lookAngle == null ? c.angle : c.lookAngle;
  sim.feedback("whistle", { runner: true });
  return true;
}

function fall(sim, r, v) {
  r.stage = v.status = "down";
  r.t = 0;
  sim.score -= T.penalty;
  sim.stats.runnersFell = (sim.stats.runnersFell || 0) + 1;
  sim.breakStreak("runner", v);
  for (const p of sim.people) {
    if (p.status === "gone" || p.status === "swim" || gap(p, v) > T.moodReach) continue;
    p.h = Math.max(0, p.h - T.mood);
    p.deckPenalty = (p.deckPenalty || 0) + T.mood;
  }
  addWetSpot(sim, v.x, v.z, v.name + " went flying and left a wet spot. Someone will slip! Grab the mop.");
  sim.emit("points", { x: v.x, z: v.z, value: -T.penalty });
  sim.emit("slip", { id: v.id, x: v.x, z: v.z, runner: true });
  sim.emit("runner-fall", { x: v.x, z: v.z });
}

function step(sim, r, v, dt) {
  switch (r.stage) {
    case "entering":
      // (out of the door)
      if (v.hold > 0) {
        v.hold = Math.max(0, v.hold - dt);
        if (v.z !== undefined) sim.keepDoorOpen(v.side);
        return;
      }
      {
        const out = r.route.pts[0],
          d = gap(v, out),
          move = T.door * dt;
        sim.keepDoorOpen(v.side);
        if (d <= move) {
          v.x = out.x;
          v.z = out.z;
          r.stage = v.status = "ready";
          r.t = 0;
        } else {
          v.angle = Math.atan2(out.x - v.x, out.z - v.z);
          v.x += ((out.x - v.x) / d) * move;
          v.z += ((out.z - v.z) / d) * move;
        }
      }
      return;
    case "ready":
      if ((r.t += dt) >= T.ready) {
        r.stage = v.status = "running";
        r.t = 0;
      }
      return;
    case "running":
      r.t += dt;
      r.s += runnerSpeed(sim.level) * dt;
      run(sim, r, v, dt);
      if (r.t >= runnerFuse(sim.level)) {
        r.stage = v.status = "flying";
        r.t = 0;
        sim.emit("runner-slip", { x: v.x, z: v.z });
      }
      return;
    case "flying":
      r.t += dt;
      r.s += runnerSpeed(sim.level) * 0.8 * dt;
      run(sim, r, v, dt);
      if (r.t >= T.fly) fall(sim, r, v);
      return;
    case "skid":
      r.t += dt;
      r.s += runnerSpeed(sim.level) * Math.max(0, 1 - r.t / T.skid) * dt;
      run(sim, r, v, dt);
      if (r.t >= T.skid) {
        r.stage = v.status = "sheepish";
        r.t = 0;
      }
      return;
    case "sheepish":
    case "down":
      if ((r.t += dt) >= (r.stage === "down" ? T.down : T.sheepish)) {
        sim.sendVisitorHome(v, "sulking");
        r.stage = "leaving";
      }
      return;
    case "leaving":
      sim.walkVisitor(v, dt, T.walk);
  }
}

// A click on the kid walks the coach over, or whistles (chaos.mjs approachVisitor).
export function approachRunner(sim, v) {
  const option = sim.interactionNear(v, 0.6, (o) => o.kind === "whistle");
  if (option) return option.run();
  return sim.guideTo(v, "Get close to " + v.name + " and blow the whistle!");
}

export const Runner = {
  key: "runner",
  init(sim) {
    sim.runners = [];
    sim.runnerSeed = 0;
    runnerLap(sim.venue);
  },
  // Never one of the incidents a shift may run at once (see `runnerActive`).
  isActive: () => false,
  open: (sim) => (runnersLoose(sim) ? 1 : 0),
  canStart: (sim) => !runnerActive(sim) && !sim.rescue && !sim.cleanup && !sim.closed,
  filler: {
    weight: 1,
    quick: true,
    can(sim) {
      sim.runnerRest ??= runnerRandom(sim) < T.rest;
      return !sim.runnerRest && clear(sim) && allowed(sim);
    },
    start: (sim) => Runner.filler.can(sim) && Runner.start(sim),
  },
  describe(sim) {
    if (!sim.runners.length) return "";
    return sim.runners.map((r) => r.stage).join(" · ");
  },
  detail(sim) {
    return (
      sim.runners.length && {
        kids: sim.runners.map((r) => ({ at: sim.visitor(r.id), t: r.t, s: r.s })),
      }
    );
  },
  start(sim) {
    if (!clear(sim)) return false;
    const side = runnerRandom(sim) < 0.5 ? -1 : 1,
      dir = runnerRandom(sim) < 0.5 ? -1 : 1,
      first = Math.floor(runnerRandom(sim) * RUNNER_NAMES.length),
      tag = runnerRandom(sim) < T.pairChance,
      pair = tag && (sim.level >= T.pairFrom || sim.coaches.length > 1) && !sim.config.tutorial;
    sim.runnerCount = (sim.runnerCount || 0) + 1;
    sim.runnerAt = sim.arrivalTime;
    sim.runnerStopped = false;
    spawn(sim, side, dir, 0.3, sim.visitorName(RUNNER_NAMES, first), 0);
    if (pair) spawn(sim, side, dir, 0.3 + T.pairLag, sim.visitorName(RUNNER_NAMES, first + 1), 1);
    const v = sim.visitor(sim.runners.find((r) => r.stage === "entering").id);
    sim.emit("chaos", { kind: "runner" });
    // (they come several times a shift: only the first says so in words; after that the sticker, the kid's tag and the giggle are enough)
    if (sim.runnerCount === 1) sim.incident("runner", v, { id: v.id, name: v.name });
    return true;
  },
  // (With a crew: the coach nearest the first one still running.)
  focus(sim) {
    const r = sim.runners.find((q) => RUNNING.has(q.stage)) || sim.runners[0];
    return { near: r && sim.visitor(r.id) };
  },
  update(sim, dt) {
    const list = sim.runners;
    if (!list.length) return;
    let gone = false;
    for (let i = 0; i < list.length; i++) {
      const v = sim.visitor(list[i].id);
      if (v) step(sim, list[i], v, dt);
      if (!v || !sim.visitor(list[i].id)) gone = true;
    }
    if (gone) sim.runners = list.filter((r) => sim.visitor(r.id));
  },
  interactions(sim, options) {
    const c = sim.coach;
    let near = null,
      d = T.reach;
    for (const r of sim.runners) {
      const v = sim.visitor(r.id);
      if (!v || !RUNNING.has(r.stage) || v.hold > 0 || gap(c, v) > d) continue;
      near = v;
      d = gap(c, v);
    }
    if (near)
      options.push({
        kind: "whistle",
        id: near.id,
        label: "No running!",
        x: near.x,
        z: near.z,
        rank: -250 + d,
        run: () => whistle(sim),
      });
  },
  alert(sim, alerts) {
    for (const r of sim.runners) {
      if (!RUNNING.has(r.stage)) continue;
      const v = sim.visitor(r.id);
      if (v)
        alerts.push({
          kind: "runner",
          icon: "🏃",
          label: v.name,
          x: v.x,
          z: v.z,
          y: 1.7,
          urgency: 66,
          id: v.id,
          away: true, // (only while the kid is out of view: a red tag over the head says the rest)
        });
      return;
    }
  },
  hint: (sim) => (runnersLoose(sim) ? "🏃 Get close and blow the whistle" : ""),
  panel(sim) {
    const n = runnersLoose(sim);
    if (!n) return null;
    let left = 1;
    for (const r of sim.runners)
      if (RUNNING.has(r.stage))
        left = Math.min(left, r.stage === "running" ? 1 - r.t / runnerFuse(sim.level) : 1);
    return {
      icon: "🏃",
      title: n > 1 ? "RUNNERS!" : "RUNNER!",
      task: Runner.hint(sim),
      timer: Math.max(0, left),
    };
  },
  tag(sim, v) {
    const r = sim.runners.find((q) => q.id === v.id);
    if (!r) return null;
    if (RUNNING.has(r.stage)) {
      // (two playing tag, one behind the other: one tag for both, or theirs would sit on each other. It says what is wanted of
      // the coach, not who they are, 2 January 2027: the well-done tip and the prompt under the coach's feet name the kid.)
      const mate = sim.runners.find((q) => q !== r && RUNNING.has(q.stage)),
        m = mate && sim.visitor(mate.id),
        close = m && gap(m, v) < T.tagTogether;
      if (close && v.pair) return null;
      return {
        icon: "🏃",
        label: "Running!",
        meter: r.stage === "running" ? Math.min(1, r.t / runnerFuse(sim.level)) : 0,
        urgent: true,
      };
    }
    if (r.stage === "flying" || r.stage === "down") return { icon: "🤕", label: v.name };
    return { icon: "😅", label: v.name };
  },
};
