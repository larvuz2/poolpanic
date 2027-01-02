// The stations the player drags about (2 January 2027, dist/layout.mjs): in every pool each one can go to plenty of places and is
// refused the water, the doors, the queue, the furniture and each other; its box, its reach and its use go with it; put back, the
// plan is the drawn one; a shift with nothing moved is the very same plan; whole shifts with the stations moved into the guests'
// way every few seconds end with nobody stuck and nobody in the water; and it all plays again from a record and over co-op.
import assert from "node:assert/strict";
import { VENUES, withLanes, COACH_TUNING } from "./dist/spatial.mjs";
import { prepareRunnerLap, runnerLap } from "./dist/incidents/runner.mjs";
import { PoolSimulation, SHIFTS } from "./dist/sim.mjs";
import {
  usePlaces,
  KEYS,
  movables,
  canPlace,
  nearestPlace,
  rearranged,
  footprintOf,
  placeOf,
  slideRound,
  fitting,
} from "./dist/layout.mjs";
import { Recorder, stateHash } from "./dist/replay.mjs";
import { ClipPlayer } from "./dist/highlight.mjs";
import { CoopHost, CoopGuest, createHub } from "./dist/net.mjs";
import { freePlayShift, INCIDENT_ORDER } from "./dist/week.mjs";
import { CoachBot, CrewBot } from "./check-bot.mjs";

const PLANS = [
  ...Object.entries(VENUES),
  ["lesson1", withLanes(VENUES.club, 1)],
  ["lesson2", withLanes(VENUES.club, 2)],
];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const r2 = (v) => Math.round(v * 100) / 100;
const dice = (seed) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

// Every free place for a thing, on a quarter-metre grid.
function places(sim, key) {
  const d = sim.venue.deck,
    out = [];
  for (let x = r2(d.minX); x <= d.maxX; x += 0.25)
    for (let z = r2(d.minZ); z <= d.maxZ; z += 0.25)
      if (canPlace(sim, key, r2(x), r2(z))) out.push({ x: r2(x), z: r2(z) });
  return out;
}

// ---- every pool: plenty of places, and the ones that are not --------------------------------------------------------------
const tally = {};
for (const [id, venue] of PLANS) {
  const sim = new PoolSimulation(3, 1, { venue });
  assert.equal(sim.venue, venue, id + ": nothing moved, the very same plan");
  assert.equal(rearranged(venue, {}), venue, id + ": no places, the shared plan");
  const items = movables(venue);
  assert.ok(items.length >= 9, id + ": things to move (" + items.map((i) => i.key) + ")");
  for (const key of ["chlorine", "relief", "mop", "skimmer", "bin", "ring0", "ring1", "ring2"])
    assert.ok(
      items.some((i) => i.key === key),
      id + ": " + key + " can be moved",
    );
  const stays = venue.waves || venue.onsen || venue.dive || !venue.stations.fins;
  assert.equal(
    items.some((i) => i.key === "fins"),
    !stays,
    id + ": the fins",
  );
  for (const item of items) {
    const key = item.key,
      free = places(sim, key);
    assert.ok(free.length >= 30, id + ": " + key + " has places (" + free.length + ")");
    tally[id] = Math.min(tally[id] ?? Infinity, free.length);
    const refused = (x, z, why) =>
      assert.equal(canPlace(sim, key, r2(x), r2(z)), false, `${id}: ${key} must not stand ${why}`);
    if (!venue.river && !venue.onsen) refused(0, 0, "in the water");
    refused(venue.deck.maxX + 1, 0, "outside the deck");
    for (const side of [-1, 1]) {
      const out = venue.arrival.at(side, "outside");
      refused(out.x, out.z, "in a doorway");
      const q = venue.queuePosition(side, 1);
      refused(q.x, q.z, "where a guest waits");
    }
    refused(NaN, 2, "nowhere");
    for (const c of sim.coaches) refused(c.x, c.z, "on a coach");
    assert.ok(canPlace(sim, key, item.x, item.z), id + ": " + key + " may always go home");
  }
  // furniture, and each other
  const chlorine = items.find((i) => i.key === "chlorine");
  for (const f of venue.furniture.filter((f) => f.hx && f.kind === "bench"))
    assert.equal(canPlace(sim, "mop", f.x, f.z), false, id + ": nothing on a bench");
  assert.equal(canPlace(sim, "mop", chlorine.x, chlorine.z), false, id + ": nothing on another station");
  const to = places(sim, "chlorine").find((p) => dist(p, chlorine) > 4);
  assert.ok(sim.moveStation("chlorine", to.x, to.z), id + ": moved");
  assert.equal(canPlace(sim, "mop", to.x, to.z), false, id + ": nothing on a station that has moved");
  assert.ok(nearestPlace(sim, "mop", to.x + 1.2, to.z), id + ": let go on a station, it lands beside it");
  sim.resetStations();
}

// ---- a plant room's door (the leak, 2 January 2027: at three pools): nothing is set down on it or on where the coach comes up,
// and a saved arrangement that would gives way
for (const id of ["aquatic", "disco", "senior"]) {
  const venue = VENUES[id],
    door = venue.leak.door,
    up = { x: r2(door.x - door.nx * 0.75), z: r2(door.z - door.nz * 0.75) },
    sim = new PoolSimulation(3, 1, { venue });
  for (const key of ["chlorine", "mop", "skimmer", "bin"]) {
    assert.equal(canPlace(sim, key, up.x, up.z), false, `${id}: ${key} not on the plant room's door`);
    assert.deepEqual(fitting(venue, { [key]: up }), {}, `${id}: a saved ${key} there stays at home`);
  }
}

// ---- the box, the reach and the use go with it -------------------------------------------------------------------------------
for (const [id, venue] of PLANS) {
  const sim = new PoolSimulation(3, 2, { venue });
  sim.start({ countdown: false });
  const random = dice(7);
  for (const item of movables(venue)) {
    const key = item.key,
      free = places(sim, key).filter((p) => dist(p, item) > 5),
      to = (free.length ? free : places(sim, key))[Math.floor(random() * (free.length || 1))];
    const was = footprintOf(venue, key, item.x, item.z);
    assert.ok(sim.moveStation(key, to.x, to.z), `${id}: ${key} to ${to.x},${to.z}`);
    const now = sim.venue,
      at = placeOf(now, key);
    assert.deepEqual([at.x, at.z], [to.x, to.z], `${id}: ${key} is there`);
    assert.equal(now.base, venue);
    const b = footprintOf(venue, key, to.x, to.z);
    assert.equal(now.isDeck(b.x, b.z, 3, 0.2), false, `${id}: ${key} is in the way where it stands`);
    // (where it stood there is floor again, unless a wall or the building holds it)
    if (!item.board && venue.isDeck(was.x, was.z, 3, 0) === false && key !== "treats")
      assert.equal(
        now.obstacles.some(
          (o) => Math.abs(o.x - was.x) < 0.01 && Math.abs(o.z - was.z) < 0.01 && o.kind !== "pool",
        ),
        false,
        `${id}: ${key}'s old box has gone`,
      );
    if (key.startsWith("ring")) {
      const ring = sim.lifeRings[+key.slice(4)];
      assert.deepEqual([ring.x, ring.z, ring.mount], [to.x, to.z, at], `${id}: the ring hangs on its board`);
    }
    if (["fins", "chlorine", "relief", "skimmer"].includes(key)) {
      const c = sim.coach,
        near = (p) => {
          // (beside it, on the floor)
          for (let r = 0.9; r <= 1.7; r += 0.2)
            for (let a = 0; a < 6.28; a += 0.4) {
              const x = p.x + Math.cos(a) * r,
                z = p.z + Math.sin(a) * r;
              if (sim.venue.isDeck(x, z, 3)) return { x, z };
            }
          return p;
        };
      const old = near({ x: item.x, z: item.z });
      if (dist(old, to) > 3) {
        Object.assign(c, old, { carry: null });
        sim.fetch(key);
        assert.notEqual(c.carry, key, `${id}: nothing to take where the ${key} was`);
      }
      Object.assign(c, near(to), { carry: null });
      sim.fetch(key);
      assert.equal(c.carry, key, `${id}: the ${key} is taken where it stands now`);
      c.carry = null;
      if (key === "fins") sim.finsAvailable++;
      Object.assign(c, { x: venue.coachStart.x, z: venue.coachStart.z });
    }
  }
  // all of them moved at once, then put back: the drawn plan
  assert.ok(Object.keys(sim.venue.places).length >= 5);
  sim.resetStations();
  assert.equal(sim.venue, venue, id + ": put back, the drawn plan");
  for (const ring of sim.lifeRings)
    assert.deepEqual([ring.x, ring.z], [venue.ringMounts[ring.id].x, venue.ringMounts[ring.id].z]);
  // home by hand is put back too
  const first = movables(venue)[1],
    p = places(sim, first.key).find((q) => dist(q, first) > 4);
  sim.moveStation(first.key, p.x, p.z);
  assert.ok(sim.moveStation(first.key, first.x, first.z));
  assert.equal(sim.venue, venue, id + ": dragged home, the drawn plan");
}

// ---- a walker slides round a moved thing, never into the water or into it ------------------------------------------------------
for (const [id, venue] of PLANS) {
  const sim = new PoolSimulation(3, 4, { venue }),
    random = dice(17),
    into = { x: 0, z: 0 },
    wet = (p) =>
      !venue.river && !venue.onsen && Math.abs(p.x) < venue.pool.solidX && Math.abs(p.z) < venue.pool.solidZ;
  for (const item of movables(venue)) {
    const free = places(sim, item.key);
    sim.moveStation(item.key, ...Object.values(free[Math.floor(random() * free.length)]));
  }
  for (const b of sim.venue.boxes)
    for (let k = 0; k < 24; k++) {
      // (walking straight across it, from one side to the other)
      const a = (k / 24) * Math.PI * 2,
        far = 2.6,
        from = { x: b.x + Math.cos(a) * far, z: b.z + Math.sin(a) * far },
        to = { x: b.x - Math.cos(a) * far, z: b.z - Math.sin(a) * far };
      if (!sim.venue.isDeck(from.x, from.z, 3, 0.25) || !sim.venue.isDeck(to.x, to.z, 3, 0.25)) continue;
      const p = { ...from };
      let n = 0;
      for (; n < 600 && dist(p, to) > 0.06; n++) {
        const d = dist(p, to),
          step = Math.min(0.05, d),
          x = p.x + ((to.x - p.x) / d) * step,
          z = p.z + ((to.z - p.z) / d) * step;
        slideRound(sim.venue, p.x, p.z, x, z, step, to.x, to.z, into);
        assert.ok(!wet(into) || wet({ x, z }), `${id}: not pushed into the water at ${into.x},${into.z}`);
        p.x = into.x;
        p.z = into.z;
      }
      assert.ok(
        n < 600,
        `${id}: walks round a thing at ${b.x},${b.z} from ${from.x.toFixed(1)},${from.z.toFixed(1)}`,
      );
    }
}

// ---- whole shifts with the stations dragged into everybody's way ------------------------------------------------------------
// Every few seconds a station goes where somebody is walking to, or anywhere near. Nobody stands still longer for it, nobody
// ends in the water, and the coach can always get where he is going.
function watch(bot, mover) {
  const s = bot.s,
    seen = new Map(),
    out = { still: 0, wet: 0, moves: 0 };
  const tick = bot.tickFrame.bind(bot);
  bot.tickFrame = () => {
    mover?.(bot.frames, out);
    tick();
    if (bot.frames % 60) return;
    const P = s.venue.pool;
    for (const p of s.people) {
      if (!p.path?.length || p.status === "swim") {
        seen.delete(p.id);
        continue;
      }
      const last = seen.get(p.id);
      if (last && Math.hypot(p.x - last.x, p.z - last.z) < 0.15) out.still = Math.max(out.still, ++last.n);
      else seen.set(p.id, { x: p.x, z: p.z, n: 0 });
      if (
        !s.venue.river &&
        !s.venue.onsen &&
        // (the ship's own routes cut across the free water from a few spots, with or without a station moved: cruise-plan.mjs)
        !s.venue.cruise &&
        (p.status === "queue" || p.status === "enter") &&
        Math.abs(p.x) < P.halfX - 0.3 &&
        Math.abs(p.z) < P.halfZ - 0.3
      )
        out.wet++;
    }
  };
  return out;
}
function shuffler(s, seed) {
  const random = dice(seed);
  return (frame, out) => {
    if (frame % 240 !== 100) return;
    const items = movables(s.venue),
      item = items[Math.floor(random() * items.length)],
      walkers = s.people.filter((p) => p.path?.length && p.status !== "swim"),
      who = walkers[Math.floor(random() * walkers.length)],
      d = s.venue.deck;
    for (let n = 0; n < 40; n++) {
      // (on the way of somebody walking, else anywhere)
      const way = who && n < 20 ? who.path[0] : null,
        t = 0.3 + random() * 0.6,
        x = way
          ? who.x + (way.x - who.x) * t + (random() - 0.5) * n * 0.2
          : d.minX + random() * (d.maxX - d.minX),
        z = way
          ? who.z + (way.z - who.z) * t + (random() - 0.5) * n * 0.2
          : d.minZ + random() * (d.maxZ - d.minZ);
      if (s.moveStation(item.key, x, z)) {
        out.moves++;
        return;
      }
    }
  };
}
// ---- nobody is left inside a station: a shift that starts with one on the coach's spot, and "put the stations back" --------------
{
  const shift = (venue, extra) => {
    const s = new PoolSimulation(12, 5, {
      venue,
      config: { ...SHIFTS[11], fun: { stepOut: true }, ...extra },
    });
    s.schedule = [];
    s.chaosPlan = [];
    s.start();
    while (s.status === "countdown") s.tick(1 / 60);
    return s;
  };
  const walk = (s, i = 0) => {
    const c = s.coaches[i];
    let moved = 0;
    for (const [x, z] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const from = { x: c.x, z: c.z };
      s.actor = i;
      s.coach = c;
      s.setMovement(x, z);
      for (let n = 0; n < 60; n++) s.tick(1 / 60);
      moved += dist(c, from);
      s.setMovement(0, 0);
    }
    return moved;
  };
  for (const [id, venue] of Object.entries(VENUES)) {
    const at = venue.coachStart,
      probe = new PoolSimulation(12, 5, { venue });
    probe.coach.x = 999;
    const item = movables(venue).find((i) => canPlace(probe, i.key, at.x, at.z));
    if (!item) continue;
    const s = shift(venue, { layout: { [item.key]: { x: at.x, z: at.z } } });
    assert.ok(s.venue.places?.[item.key], id + ": the station starts on the coach's spot");
    assert.ok(s.isDeck(s.coach.x, s.coach.z), id + ": the coach starts clear of it");
    assert.ok(walk(s) > 2, id + ": and can walk");
    // put back onto the coach, and onto a guest
    const home = movables(venue).find((i) => i.key === item.key),
      spot = { x: home.x + home.dx, z: home.z + home.dz };
    Object.assign(s.coach, spot, { vx: 0, vz: 0, goal: null });
    assert.ok(s.isDeck(spot.x, spot.z), id + ": free while the station is away");
    const guest = { id: 999, status: "queue", x: spot.x, z: spot.z };
    s.people.push(guest);
    s.resetStations();
    s.people.splice(s.people.indexOf(guest), 1);
    assert.ok(s.isDeck(s.coach.x, s.coach.z), id + ": the coach steps out of the station put back");
    assert.ok(s.isDeck(guest.x, guest.z), id + ": and so does a guest");
    // the safety net: somehow inside a station, a coach walks out of it
    Object.assign(s.coach, spot, { vx: 0, vz: 0 });
    assert.ok(!s.isDeck(spot.x, spot.z), id + ": inside");
    assert.ok(walk(s) > 1, id + ": walks out");
  }
  // a crew: each coach is set clear
  const s = shift("club", { layout: { fins: { x: VENUES.club.coachStart.x, z: VENUES.club.coachStart.z } } });
  const crew = new PoolSimulation(12, 5, {
    venue: "club",
    crew: ["waters", "senior"],
    config: { ...SHIFTS[11], layout: { fins: { x: s.venue.places.fins.x, z: s.venue.places.fins.z } } },
  });
  for (const c of crew.coaches) assert.ok(crew.isDeck(c.x, c.z), "every coach of a crew starts clear");
}

// ---- the fixed places somebody must stand at or walk through keep a free spot, wherever a station is set down ----------------------
for (const [id, venue] of PLANS) {
  const sim = new PoolSimulation(3, 1, { venue }),
    R = COACH_TUNING.radius,
    box = { x: 0, z: 0, hx: 0, hz: 0 };
  sim.coach.x = sim.coach.z = 999;
  for (const u of usePlaces(venue)) {
    const spots = [];
    for (let dx = -u.reach; dx <= u.reach + 1e-9; dx += 0.04)
      for (let dz = -u.reach; dz <= u.reach + 1e-9; dz += 0.04)
        if (Math.hypot(dx, dz) <= u.reach && venue.isDeck(u.x + dx, u.z + dz, 3, R))
          spots.push({ x: u.x + dx, z: u.z + dz });
    if (venue.isDeck(u.x, u.z, 3, R)) spots.push({ x: u.x, z: u.z });
    assert.ok(spots.length, `${id}: ${u.name} can be stood at`);
    for (const item of movables(venue))
      for (let x = r2(u.x - 2); x <= u.x + 2; x += 0.25)
        for (let z = r2(u.z - 2); z <= u.z + 2; z += 0.25) {
          if (Math.hypot(x - u.x, z - u.z) > 2 || !canPlace(sim, item.key, r2(x), r2(z))) continue;
          footprintOf(venue, item.key, r2(x), r2(z), box);
          assert.ok(
            spots.some(
              (p) => Math.abs(p.x - box.x) >= box.hx + R - 1e-6 || Math.abs(p.z - box.z) >= box.hz + R - 1e-6,
            ),
            `${id}: ${item.key} at ${r2(x)},${r2(z)} leaves ${u.name} at ${r2(u.x)},${r2(u.z)}`,
          );
        }
  }
}

// ---- the runner's lap of an arrangement is made ready a few milliseconds at a time --------------------------------------------
{
  const a = new PoolSimulation(3, 1, { venue: "club" }),
    b = new PoolSimulation(3, 1, { venue: "club" });
  for (const s of [a, b]) assert.ok(s.moveStation("mop", -8, 3));
  let slices = 1;
  while (!prepareRunnerLap(a.venue, 1)) slices++;
  assert.ok(slices > 3, "in slices (" + slices + ")");
  assert.deepEqual(runnerLap(a.venue), runnerLap(b.venue), "the same lap as worked out at once");
}

const results = [];
const POOLS = Object.keys(VENUES);
for (const pool of POOLS) {
  const week = freePlayShift(pool, "medium", 11, INCIDENT_ORDER),
    play = (moving) => {
      const bot = new CoachBot(week.tier, 11, { config: week.config, perks: week.perks });
      const out = watch(bot, moving ? shuffler(bot.s, 3) : null);
      bot.drive(bot.run$());
      return { bot, out };
    };
  const still = play(false),
    moved = play(true);
  results.push({ pool, still, moved });
  assert.equal(moved.bot.s.status, "ended", pool + ": the shift ends");
  assert.ok(moved.out.moves >= 10, pool + ": stations were moved (" + moved.out.moves + ")");
  assert.ok(
    moved.out.still <= still.out.still + 6,
    `${pool}: nobody stands for the furniture (${moved.out.still} s against ${still.out.still} s)`,
  );
  assert.ok(
    moved.out.wet <= still.out.wet,
    `${pool}: nobody in the water (${moved.out.wet} against ${still.out.wet})`,
  );
  assert.ok(
    moved.bot.s.stats.served >= still.bot.s.stats.served * 0.6,
    `${pool}: guests are served (${moved.bot.s.stats.served} against ${still.bot.s.stats.served})`,
  );
}

// ---- the same inputs, the same shift; a record plays again, a saved arrangement too -----------------------------------------
{
  const week = freePlayShift("resort", "hard", 5, INCIDENT_ORDER),
    sim = new PoolSimulation(week.tier, 5, { config: week.config }),
    layout = {};
  for (const key of ["fins", "chlorine", "mop", "bin"]) {
    const item = movables(sim.venue).find((i) => i.key === key),
      to = places(sim, key).find((p) => dist(p, item) > 4 && Math.abs(p.x) < 12);
    sim.moveStation(key, to.x, to.z);
    layout[key] = to;
  }
  const config = { ...week.config, layout: { ...layout, ring0: { x: 0, z: 0 }, net: { x: "no", z: 2 } } };
  const run = () => {
    const s = new PoolSimulation(week.tier, 5, { config }),
      recorder = new Recorder(
        s,
        { level: week.tier, seed: 5, week: { config, perks: {} } },
        { inputs: 24000 },
      );
    s.start({ countdown: true });
    const move = shuffler(s, 9),
      out = { moves: 0 };
    for (let i = 0; i < 60 * 60; i++) {
      if (i % 50 === 0) s.setMovement(Math.sin(i), Math.cos(i * 1.3));
      move(i, out);
      if (i === 2000) s.resetStations();
      s.tick(1 / 60);
      s.events.length = 0;
    }
    return { s, record: recorder.record, moves: out.moves };
  };
  const started = new PoolSimulation(week.tier, 5, { config });
  assert.deepEqual(
    Object.keys(started.venue.places).sort(),
    ["bin", "chlorine", "fins", "mop"],
    "what cannot stays home",
  );
  const a = run(),
    b = run();
  assert.ok(a.moves >= 5);
  assert.equal(stateHash(a.s), stateHash(b.s), "the same inputs twice");
  assert.deepEqual(a.s.venue.places, b.s.venue.places);
  const clip = new ClipPlayer(JSON.parse(JSON.stringify(a.record)), {
    tick: a.record.ticks,
    weight: 9,
    title: "",
  });
  while (clip.step()) clip.sim.events.length = 0;
  assert.equal(clip.drift ?? null, null, "the record plays again to the same shift");
  assert.equal(stateHash(clip.sim), stateHash(a.s));
  const other = new PoolSimulation(week.tier, 5, { config: week.config });
  assert.equal(other.venue.places, undefined, "without a layout the shared plan");
}

// ---- crews ---------------------------------------------------------------------------------------------------------------------
for (const [pool, crew] of [
  ["club", ["waters", "brooks"]],
  ["lagoon", ["waters", "brooks", "rivers"]],
]) {
  const week = freePlayShift(pool, "hard", 4, INCIDENT_ORDER),
    bot = new CrewBot(week.tier, 4, { crew, config: week.config }),
    out = watch(bot.lead, shuffler(bot.s, 21));
  bot.run();
  assert.equal(bot.s.status, "ended", pool + ": a crew's shift ends");
  assert.ok(out.moves >= 10);
}
{
  const hub = createHub({ latency: 5, jitter: 4, seed: 3 }),
    host = new CoopHost(hub.connect("H"), {}),
    guest = new CoopGuest(hub.connect("A"), "H", {}),
    week = freePlayShift("club", "hard", 5, INCIDENT_ORDER);
  hub.pump(true);
  hub.pump(true);
  const make = (shift) =>
    new PoolSimulation(week.tier, 5, { config: { ...week.config }, crew: shift.options.crew });
  let gs;
  guest.on("start", (shift) => {
    gs = make(shift);
    guest.attach(gs);
    gs.start({ countdown: true });
  });
  const hs = make(host.start({ seed: 5, options: {} }));
  host.attach(hs);
  hs.start({ countdown: true });
  hub.pump(true);
  let asked = 0;
  const random = dice(31),
    mine = shuffler(hs, 13),
    out = { moves: 0 };
  for (let i = 0; i < 60 * 40; i++) {
    mine(i, out);
    // (the guest drags one too, from their own screen)
    if (i % 300 === 200) {
      const free = places(gs, "mop");
      const p = free[Math.floor(random() * free.length)];
      gs.moveStation("mop", p.x, p.z);
      asked++;
    }
    hub.pump();
    hs.tick(1 / 60);
    hub.pump();
    guest.advance(1 / 60);
    hs.events.length = gs.events.length = 0;
  }
  for (let i = 0; i < 400; i++) {
    hub.pump();
    guest.advance(1 / 60);
  }
  assert.ok(asked >= 5 && out.moves >= 5);
  assert.equal(guest.ticks, host.ticks);
  assert.equal(guest.stats.desyncs, 0, "never out of step");
  assert.equal(stateHash(gs), stateHash(hs), "the guest's shift is the host's");
  assert.deepEqual(gs.venue.places, hs.venue.places);
}
assert.equal(new Set(KEYS).size, KEYS.length);

if (process.argv.includes("--numbers"))
  for (const { pool, still, moved } of results)
    console.log(
      pool,
      moved.out.moves,
      "moves; still",
      still.out.still,
      moved.out.still,
      "served",
      still.bot.s.stats.served,
      moved.bot.s.stats.served,
    );
console.log(
  "layout-check passed: " +
    PLANS.length +
    " plans, at least " +
    Math.min(...Object.values(tally)) +
    " places each",
);

// ---- the save (week.mjs): the arrangement of each pool survives a round trip, and a spoiled one arranges nothing -----------------
{
  const { normalizeWeekSave, freePlayShift } = await import("./dist/week.mjs");
  const saved = {
    layouts: { club: { mop: { x: 3.25, z: -4 } }, resort: { fins: { x: 1, z: 2 } } },
    dragTip: true,
  };
  const back = normalizeWeekSave(JSON.parse(JSON.stringify(normalizeWeekSave(saved))));
  assert.deepEqual(back.layouts, saved.layouts);
  assert.equal(back.dragTip, true);
  for (const spoiled of [
    null,
    7,
    "x",
    [],
    { nowhere: { mop: { x: 1, z: 1 } } },
    { club: 4 },
    { club: { mop: { x: "1", z: 2 } } },
    { club: { mop: { x: 1e9, z: 0 }, sofa: { x: 1, z: 1 } } },
    { __proto__: { mop: {} }, constructor: { mop: { x: 1, z: 1 } } },
  ])
    assert.deepEqual(normalizeWeekSave({ layouts: spoiled }).layouts, {}, JSON.stringify(spoiled));
  assert.deepEqual(normalizeWeekSave({}).layouts, {});
  // a shift built with the saved arrangement starts arranged; a place that no longer fits stays as drawn
  const shift = freePlayShift("club", "easy", 5);
  const plain = new PoolSimulation(shift.tier, 5, { config: shift.config, perks: shift.perks });
  const items = (await import("./dist/layout.mjs")).movables(plain.venue);
  const mop = items.find((i) => i.key === "mop");
  let to = null;
  for (let x = plain.venue.deck.minX; x < plain.venue.deck.maxX && !to; x += 0.25)
    for (let z = plain.venue.deck.minZ; z < plain.venue.deck.maxZ && !to; z += 0.25)
      if (Math.hypot(x - mop.x, z - mop.z) > 3 && plain.moveStation("mop", x, z)) to = plain.venue.places.mop;
  const arranged = new PoolSimulation(shift.tier, 5, {
    config: { ...shift.config, layout: { mop: to, bin: { x: 0, z: 0 } } },
    perks: shift.perks,
  });
  assert.deepEqual(arranged.venue.places, { mop: to });
  console.log("layout-check: the arrangement is kept in the save");
}

// ---- the pointed place on a rolling ship (scene.mjs floorUnder, aimAt; 2 January 2027) ---------------------------------------------------
// The cruise ship's roll is the scene's own turn: a place on the deck, seen where it is drawn, is the place a throw and the station
// hand are told, at any lean, from above and from the Coach Cam's eye.
{
  const { PoolWorld } = await import("./dist/scene.mjs"),
    THREE = await import("./dist/assets/three.module.js"),
    { StationHand, HAND } = await import("./dist/scene/station-drag.mjs");
  const world = Object.assign(Object.create(PoolWorld.prototype), {
    scene: new THREE.Scene(),
    raycaster: new THREE.Raycaster(),
    pointer: new THREE.Vector2(),
    floorRay: new THREE.Ray(),
    unturn: new THREE.Matrix4(),
    clickables: [],
  });
  const hand = new StationHand(world);
  const eyes = [
    // (the player's camera, and the Coach Cam's at a standing coach's eyes looking down the deck)
    {
      view: "overview",
      fov: 42,
      from: [-22, 26, 0],
      to: [0, 0, 0],
      places: [
        [0, 12],
        [0, -12],
        [-8, 13],
        [-12, 0],
        [6, 13],
      ],
    },
    {
      view: "coach",
      fov: 60,
      from: [-9, 1.52, 6],
      to: [-3, 0, 8],
      places: [
        [-3, 8],
        [-5, 7],
        [-4, 9.5],
        [-6, 6],
      ],
    },
  ];
  for (const eye of eyes) {
    world.viewMode = eye.view;
    world.camera = new THREE.PerspectiveCamera(eye.fov, 16 / 9, 0.06, 180);
    world.camera.position.set(...eye.from);
    world.camera.lookAt(...eye.to);
    world.camera.updateMatrixWorld();
    const reach = eye.view === "coach" ? HAND.reach : Infinity;
    for (const deg of [0, 6, -6, 13]) {
      world.scene.rotation.x = (deg * Math.PI) / 180;
      world.scene.updateMatrixWorld();
      const where = `${eye.view}, rolled ${deg}`;
      for (const [x, z] of eye.places) {
        const seen = new THREE.Vector3(x, 0, z).applyMatrix4(world.scene.matrixWorld).project(world.camera);
        for (const at of [hand.floorAt(seen.x, seen.y, reach), world.aimAt(seen.x, seen.y)])
          assert.ok(
            Math.hypot(at.x - x, at.z - z) < 0.05,
            `${where}: (${x}, ${z}) read as (${at.x}, ${at.z})`,
          );
      }
      // (a guest under the mouse: their own place on the deck, not where the lean has carried it)
      const [x, z] = eye.places[0],
        guest = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1, 0.6));
      guest.position.set(x, 0.5, z);
      guest.userData.kind = "swimmer";
      world.scene.add(guest);
      world.scene.updateMatrixWorld();
      world.clickables = [guest];
      const seen = guest.getWorldPosition(new THREE.Vector3()).project(world.camera),
        at = world.aimAt(seen.x, seen.y);
      assert.ok(Math.hypot(at.x - x, at.z - z) < 0.05, `${where}: the guest read at (${at.x}, ${at.z})`);
      world.scene.remove(guest);
      world.clickables = [];
    }
  }
  console.log("layout-check: the pointed place on a rolling deck is the place under the pointer");
}

// ---- the hand (scene/station-drag.mjs): the spot it is taken by, and letting go over a bad place ------------------------------------------
{
  const { StationHand } = await import("./dist/scene/station-drag.mjs");
  const sim = new PoolSimulation(3, 2, { venue: PLANS.find(([id]) => id === "club")[1] });
  sim.start({ countdown: false });
  const mop = movables(sim.venue).find((i) => i.key === "mop");
  // (a floor that is the screen ten times over, the mop under the pointer)
  const hand = new StationHand({
    viewMode: "overview",
    drag: { sim: () => sim, allowed: () => true, sound() {} },
  });
  hand.pick = () => "mop";
  hand.floorAt = (nx, ny) => ({ x: nx * 10, z: ny * 10 });
  const press = { x: mop.x + 0.4, z: mop.z - 0.3 };
  hand.down(press.x / 10, press.z / 10, 100, 100);
  hand.move((press.x - 6) / 10, press.z / 10, 160, 100); // (a quick flick: far past the press when it lifts)
  assert.equal(hand.held, "mop", "lifted");
  assert.ok(
    Math.abs(hand.offset.x + 0.4) < 1e-9 && Math.abs(hand.offset.z - 0.3) < 1e-9,
    "held by the spot pressed",
  );

  // down, move, move far, up with no frame between: it is set down where the pointer was let go, not where the last frame had it
  const far = places(sim, "mop").find((p) => dist(p, mop) > 4 && Math.abs(p.x - mop.x) > 2),
    asked = [];
  const quick = new StationHand({
    viewMode: "overview",
    drag: { sim: () => sim, allowed: () => true, sound() {}, move: (key, x, z) => asked.push({ x, z }) },
  });
  quick.pick = () => "mop";
  quick.floorAt = (nx, ny) => ({ x: nx * 10, z: ny * 10 });
  quick.mark = { visible: false, position: { set() {} }, children: [] };
  quick.frame = () => {};
  quick.fill = quick.line = { color: { setHex() {} } };
  quick.down(mop.x / 10, mop.z / 10, 100, 100);
  quick.move((mop.x + 0.5) / 10, mop.z / 10, 140, 100);
  quick.move(far.x / 10, far.z / 10, 500, 300);
  assert.equal(quick.up(far.x / 10, far.z / 10), true);
  assert.ok(asked.length === 1 && dist(asked[0], far) < 0.08, "set down where it was let go");

  // a station that is part of the building is drawn, but the hand leaves it alone
  for (const [id, venue] of PLANS.filter(([, v]) => v.waves || v.onsen || v.dive)) {
    const s = new PoolSimulation(3, 2, { venue }),
      stays = new StationHand({
        viewMode: "overview",
        parts: new Map([["fins", {}]]),
        clickables: [],
        drag: { sim: () => s, allowed: () => true },
        raycaster: { intersectObjects: () => [{ object: { userData: { part: "fins" } }, distance: 1 }] },
      });
    stays.floorAt = () => ({ x: 0, z: 0 });
    assert.equal(stays.pick(0, 0), null, id + ": what stays cannot be picked up");
  }

  // behind a place's box (a board, a lane) a station is still taken by the mouse; behind a guest it is not
  const hit = (userData, distance) => ({ object: { userData }, distance }),
    board = hit({ kind: "lane", lane: 2 }, 5),
    behind = hit({ kind: "sanitation", part: "mop" }, 6),
    guest = hit({ kind: "swimmer", id: 1 }, 5.5);
  for (const [hits, want] of [
    [[board, behind], "mop"],
    [[board, board, behind], "mop"],
    [[board, guest, behind], null],
    [[guest, behind], null],
    [[board], null],
  ]) {
    const through = new StationHand({
      viewMode: "overview",
      parts: new Map([["mop", {}]]),
      clickables: [],
      drag: { sim: () => sim, allowed: () => true },
      raycaster: { intersectObjects: () => hits },
    });
    through.floorAt = () => ({ x: mop.x, z: mop.z });
    assert.equal(through.pick(0, 0), want, hits.map((h) => h.object.userData.kind).join(" then "));
  }

  // from the deck out over the water: the last place that will do, then 2.5 m further still lands on the deck, 4 m does not
  const water = sim.venue.obstacles.find((o) => o.kind === "pool"),
    side = water.x - water.hx;
  let edge = r2(side - 3);
  for (let x = edge; x < side; x = r2(x + 0.05)) if (canPlace(sim, "mop", x, water.z)) edge = x;
  assert.ok(nearestPlace(sim, "mop", edge + 2.5, water.z), "let go 2.5 m out, it snaps to the deck");
  assert.equal(nearestPlace(sim, "mop", edge + 4, water.z), null, "let go 4 m out, it goes home");
  console.log("layout-check: taken by the spot pressed, and set down from up to 3 m out");
}
