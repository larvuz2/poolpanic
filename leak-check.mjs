// The leak (5 December 2026, incidents/leak.mjs, leak-plan.mjs, leak-rooms/, scene/leak-view.mjs; README "The leak"): a pool
// with a plant room under it (the Aquatic Centre; since 2 January 2027 the Aqua Disco and Senior Aqua Fit too, each with its own
// arrangement; and the Mountain Hot Springs' furnace room, the same game with another job, JOBS: wood for the big furnace instead of a
// hammer for the tank, spikes of ice instead of water; every section below is run for all four)
// leaks, the coach goes down to the plant room, jumps for the overhead pipe and swings over the first stream onto the workbench's
// island, takes the hammer, hops a chain of big pallets across the flood and hammers the leaking tank (reordered and made bigger
// on 11 December 2026, the creator: the pipe first, then the hammer, bigger platforms).
//  1) the plan: a bigger room; every hop of the way an easy jump (about 60% of the coach's real running jump down there), no hop
//     skipped, every landing big; the island (and the hammer) only over the pipe; the door at the deck's edge, the deck as it was;
//  2) the pendulum: its energy stays put without pushing, grows when the push goes with the swing, dies when against it; let go
//     at once he lands in the water, pumped up he lands on the island, let go on the back swing he lands where he started;
//  3) water underfoot is the slip and a scramble back to the last dry spot, the hammer still in hand;
//  4) a scripted run (the coach bot, real input only) takes the pipe before the hammer, fixes the leak before the pool is dry, is
//     paid, and climbs back up; a clumsy one (two short jumps, a swing let go of at once) still fixes it in time;
//  5) a run that does nothing: the pool runs dry, it costs the points, the swimmers stand still and get cross; fixed late, the water
//     comes back and they swim on;
//  6) a recorded run replays to the same hash, the director draws it at the three pools only (and the furnace at the hot springs
//     only), a crew hammers faster;
//  7) the words, the sticker, the sting, the save, the sounds and the dev trigger are wired;
//  8) the furnace room's ice: spikes wherever it is not dry, close together, clear of the platforms and under every jump and swing; a
//     touch freezes the coach; they shrink as the fire grows and are gone once it is lit: a straight run back to the stairs, quicker
//     than from any plant room.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PoolSimulation } from "./dist/sim.mjs";
import { VENUES } from "./dist/spatial.mjs";
import {
  Leak,
  Furnace,
  JOBS,
  LEAK_TUNING,
  furnaceFire,
  iceLeft,
  leakWorld,
  polesUp,
  roomJob,
  roomJobOn,
  springHeat,
  underfoot,
  waterDrop,
} from "./dist/incidents/leak.mjs";
import { ICE, iceSpikes } from "./dist/leak-rooms/ice.mjs";
import {
  LEAK_BASE,
  BELOW,
  SWING,
  ROOM,
  SPAWN,
  PLANS,
  leakPlan,
  groundAt,
  blockedAt,
  wetAt,
  swingStep,
  swingEnergy,
  swingAmplitude,
} from "./dist/leak-plan.mjs";
import { CoachBot } from "./check-bot.mjs";
import { Recorder, stateHash } from "./dist/replay.mjs";
import { replay } from "./tools/replay.mjs";
import { VENUE_INCIDENTS, INCIDENT_ORDER } from "./dist/week.mjs";
import { incidentCards, STICKERS, stingSticker, stingLine } from "./dist/incident-cards.mjs";
import { STINGS, SAVES } from "./dist/moments.mjs";
import { SFX } from "./dist/audio-files.mjs";
import { CARRY_ITEMS } from "./dist/scene/prop-models.mjs";
import { addWetSpot } from "./dist/incidents/wet.mjs";

const T = LEAK_TUNING;
const ROOMS = ["aquatic", "disco", "senior", "onsen"],
  LEAKS = ["aquatic", "disco", "senior"];
let venue = "aquatic",
  plan = PLANS.aquatic;
const config = (extra = {}) => ({
  name: "Leak test",
  venue,
  duration: 150,
  total: 8,
  thresholds: [1, 2, 3],
  ...extra,
});
// This room's job ("leak", "furnace"), what it is called there, and its trouble started.
const job = () => roomJob(VENUES[venue]),
  J = () => JOBS[job()];
const fresh = (seed = 11, extra = {}) => new PoolSimulation(8, seed, { config: config(extra) });
const step = (s, seconds, drive = null) => {
  for (let t = 0; t < seconds * 60 - 1e-6; t++) {
    drive?.(s);
    s.tick(1 / 60);
    s.events.length = 0;
  }
};
// A coach put straight into the plant room (the checks' shortcut: the game's way in is the door, checked below).
function below(s, x, z, ground) {
  const c = s.coach;
  Object.assign(c, {
    below: true,
    x: LEAK_BASE.x + x,
    z: LEAK_BASE.z + z,
    ground,
    y: 0,
    vx: 0,
    vz: 0,
    vy: 0,
  });
  Object.assign(c, { pole: null, scramble: null, slipTime: 0, lastDry: { x, z, ground } });
  return c;
}
const within = (b, p) => p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ;
const room = (c) => ({ x: c.x - LEAK_BASE.x, z: c.z - LEAK_BASE.z });

// ---- 1) the plans ----------------------------------------------------------------------------------------------------------------
// The coach's longest jump on the flat down there, at full speed (measured with the simulation's own steps, along the dry floor).
const s0 = fresh();
s0.start();
s0.triggerChaos("leak");
let reach;
{
  const c = below(s0, 0.6, -5.2, 0); // (along the Aquatic Centre's dry floor)
  step(s0, 0.6, (s) => s.setMovement(1, 0));
  const from = room(c).x;
  s0.jump();
  step(s0, 0.1, (s) => s.setMovement(1, 0));
  for (let f = 0; f < 120 && c.y > 0; f++) step(s0, 1 / 60, (s) => s.setMovement(1, 0));
  reach = room(c).x - from;
  assert.ok(
    reach > 2.6 && reach < 3.4,
    `a running jump down there is about three metres (${reach.toFixed(2)})`,
  );
}
const gap = (a, b) =>
  Math.hypot(Math.max(0, b.minX - a.maxX, a.minX - b.maxX), Math.max(0, b.minZ - a.maxZ, a.minZ - b.maxZ));
const overlaps = (a, b) => a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ;
assert.deepEqual(Object.keys(PLANS), ROOMS, "four rooms");
// the room: about half as big again as the first one (17 by 16 m against 14 by 12)
assert.ok((ROOM.maxX - ROOM.minX) * (ROOM.maxZ - ROOM.minZ) >= 168 * 1.4, "a bigger room");
const hopsOf = {};
for (const id of ROOMS) {
  plan = PLANS[id];
  const { way, dry, hammer, crack, tank } = plan,
    say = (m) => `${id}: ${m}`,
    hops = (hopsOf[id] = []),
    steps = [{ ...dry, top: 0 }, ...way],
    bench = plan.platforms.find((b) => b.kind === "bench"),
    island = way.findIndex((b) => within(b, hammer)),
    plinth = way[way.length - 1];
  // the way, in order: the dry floor, then hops and pipes to the tank's plinth; the pipe always before the hammer
  assert.equal(plinth.kind, "plinth", say("the way ends on the tank's plinth"));
  assert.ok(
    island >= 0 && way.slice(0, island + 1).some((b) => b.via === "pole"),
    say("a pipe before the hammer"),
  );
  assert.ok(
    way.slice(island + 1).every((b) => b.via === "hop"),
    say("only platforms after the hammer"),
  );
  for (let i = 1; i < steps.length; i++) {
    const a = steps[i - 1],
      b = steps[i],
      d = gap(a, b);
    if (b.via === "pole") {
      const pole = plan.poles[b.pole];
      assert.ok(
        d > reach + 0.4,
        say(`the stream under pipe ${b.pole} is too wide to jump (${d.toFixed(2)} m)`),
      );
      assert.ok(
        (pole.z - a.maxZ) * (pole.z - b.minZ) < 0 || (pole.z - a.minZ) * (pole.z - b.maxZ) < 0,
        say("the pipe over that stream"),
      );
      assert.ok(
        pole.minX >= b.minX && pole.maxX <= b.maxX && pole.maxX > a.minX && pole.minX < a.maxX,
        say("and along the island it lands on"),
      );
      assert.ok(Math.min(b.maxX - b.minX, b.maxZ - b.minZ) >= 2.5, say("a deep island to land on"));
      assert.ok(SWING.hang + 1.19 + a.top > pole.y - SWING.reach, say("the pipe within a jump"));
    } else {
      hops.push(d);
      assert.ok(
        d > reach * 0.5 && d < reach * 0.72,
        say(
          `an easy jump to the ${b.kind} (${d.toFixed(2)} m, ${Math.round((d / reach) * 100)}% of the running jump)`,
        ),
      );
    }
    assert.ok(Math.min(b.maxX - b.minX, b.maxZ - b.minZ) >= 1.99, say(`${b.kind}: a big landing`));
    assert.ok(b.top - a.top < 0.5, say("every step a jump up or down from the last"));
  }
  for (let i = 0; i < steps.length; i++)
    for (let j = i + 2; j < steps.length; j++)
      assert.ok(gap(steps[i], steps[j]) > reach, say(`no skipping from step ${i} to step ${j}`));
  for (let i = 0; i < way.length; i++)
    for (let j = i + 1; j < way.length; j++) assert.ok(!overlaps(way[i], way[j]), say("no step in another"));
  // the water: every step is in it (but the dry floor), and the dry floor is not
  for (const b of way)
    assert.ok(
      plan.water.some((w) => overlaps(w, b)),
      say(`the ${b.kind} stands in the flood`),
    );
  for (const w of plan.water) assert.ok(!overlaps(w, dry), say("the dry floor is dry"));
  assert.equal(groundAt(plan, hammer.x, hammer.z, 9), bench.top, say("the hammer on the workbench"));
  if (hammer.from)
    assert.ok(
      within(way[island], hammer.from) &&
        Math.hypot(hammer.from.x - hammer.x, hammer.from.z - hammer.z) < hammer.reach &&
        !blockedAt(plan, hammer.from.x, hammer.from.z, way[island].top),
      say("where it is taken from: on the island, within reach"),
    );
  assert.ok(
    hammer.from ||
      within(way[island], { x: hammer.x - hammer.reach * 0.8, z: hammer.z }) ||
      within(way[island], { x: hammer.x + hammer.reach * 0.8, z: hammer.z }),
    say("the workbench on an island, taken from the island"),
  );
  // the stairs: walked up and down (each rise under the step), the landing at the door
  const stairs = plan.platforms.filter((b) => b.kind === "step"),
    landing = plan.platforms.find((b) => b.kind === "landing");
  for (let i = 1; i < stairs.length; i++)
    assert.ok(stairs[i - 1].top - stairs[i].top <= BELOW.step, say("every stair is a step, not a jump"));
  assert.ok(stairs[stairs.length - 1].top <= BELOW.step, say("the last stair is a step from the floor"));
  assert.equal(groundAt(plan, SPAWN.x, SPAWN.z, 9), landing.top, say("he comes in on the landing"));
  assert.ok(
    !wetAt(plan, SPAWN.x, SPAWN.z) && !blockedAt(plan, SPAWN.x, SPAWN.z, landing.top),
    say("a dry place to come in"),
  );
  for (const w of plan.work)
    assert.ok(groundAt(plan, w.x, w.z, 1) === plinth.top, say("the places to hammer from are on the plinth"));
  assert.ok(groundAt(plan, crack.x - 0.5, crack.z, 1) > 0.2, say("up on the dry plinth"));
  assert.ok(tank.maxX <= ROOM.maxX && crack.x === tank.minX, say("the crack on the tank's face"));
  // the deck's door: past the deck's edge, so the deck is as it was
  const V = VENUES[id],
    door = V.leak.door;
  assert.equal(leakPlan(V), plan, say("the venue names its room"));
  assert.ok(V.isDeck(door.x - door.nx * 0.45, door.z - door.nz * 0.45, 8), say("the door is walked up to"));
  assert.ok(!V.isDeck(door.x + door.nx * 0.6, door.z + door.nz * 0.6, 8), say("and is in the wall"));
}
// the room far from every deck
for (const v of Object.values(VENUES))
  for (const [x, z] of [
    [ROOM.minX, ROOM.minZ],
    [ROOM.maxX, ROOM.maxZ],
    [ROOM.minX, ROOM.maxZ],
    [ROOM.maxX, ROOM.minZ],
  ])
    assert.ok(!v.isDeck(LEAK_BASE.x + x, LEAK_BASE.z + z, 8), v.id + ": far away");
assert.deepEqual(
  Object.entries(VENUES)
    .filter(([, v]) => v.leak)
    .map(([k]) => k)
    .sort(),
  [...ROOMS].sort(),
  "the Aquatic Centre, the Aqua Disco and Senior Aqua Fit have a plant room, the Mountain Hot Springs a furnace room",
);

// ---- 2) the pendulum ------------------------------------------------------------------------------------------------------------
{
  const dt = 1 / 240;
  const s = { a: 0.5, w: 0 },
    e0 = swingEnergy(s);
  let worst = 0;
  for (let i = 0; i < 240 * 20; i++) {
    swingStep(s, 0, dt);
    worst = Math.max(worst, Math.abs(swingEnergy(s) - e0) / e0);
  }
  assert.ok(
    worst < 0.01,
    `no push: the swing keeps its energy (${(worst * 100).toFixed(2)}% at worst over 20 s)`,
  );
  const pumped = { a: 0.2, w: 0 };
  for (let i = 0; i < 240 * 3; i++) swingStep(pumped, Math.sign(pumped.w) || 1, dt);
  assert.ok(
    swingAmplitude(pumped) > 1.0,
    `pushed with the swing it grows (${swingAmplitude(pumped).toFixed(2)} rad)`,
  );
  const against = { a: 0.9, w: 0 };
  for (let i = 0; i < 240 * 2; i++) swingStep(against, -Math.sign(against.w) || 0, dt);
  assert.ok(swingAmplitude(against) < 0.5, "pushed against the swing it dies");
  const held = { a: 0.2, w: 0 };
  for (let i = 0; i < 240 * 3; i++) swingStep(held, 1, dt);
  assert.ok(swingAmplitude(held) < 0.6, "pushed one way all the time it does not build up");
  for (let i = 0; i < 240 * 20; i++) swingStep(pumped, Math.sign(pumped.w) || 1, dt);
  assert.ok(Math.abs(pumped.a) <= SWING.max + 1e-9, "never over the top");
}
// A run-up and a jump for each pipe from the step before it; let go at once: into the water; pumped up and let go on the way
// over: onto the island; on the way back: onto the step he came from. Both ways a pipe swings (toward +z and -z).
function poleRun(i, release) {
  const s = fresh(21),
    next = plan.way[i],
    prev = i ? plan.way[i - 1] : { ...plan.dry, top: 0 },
    pole = plan.poles[next.pole],
    dir = Math.sign(next.minZ + next.maxZ - pole.z * 2),
    edge = dir > 0 ? prev.maxZ : prev.minZ;
  s.start();
  s.triggerChaos(job());
  const x = Math.max(
      Math.max(pole.minX, prev.minX) + 0.4,
      Math.min(Math.min(pole.maxX, prev.maxX) - 0.4, (pole.minX + pole.maxX) / 2),
    ),
    c = below(s, x, edge - dir * 1.6, prev.top);
  for (let f = 0; f < 60 && (room(c).z - (edge - dir * 0.3)) * dir < 0; f++)
    step(s, 1 / 60, (q) => q.setMovement(0, dir));
  s.jump();
  for (let f = 0; f < 90 && !c.pole; f++) step(s, 1 / 60, (q) => q.setMovement(0, dir));
  assert.ok(c.pole && c.pole.at === next.pole, `${venue}: a running jump catches pipe ${next.pole}`);
  if (release) {
    const way = release === "over" ? dir : -dir;
    for (let f = 0; f < 60 * 8; f++) {
      const sw = c.pole;
      if (swingAmplitude(sw) >= 1.08 && sw.w * way > 0 && sw.a * way >= 0.62) break;
      step(s, 1 / 60, (q) => q.setMovement(0, Math.abs(sw.w) < 0.15 ? dir : Math.sign(sw.w)));
    }
  } else s.clearInput();
  s.jump();
  step(s, 1 / 60);
  assert.ok(!c.pole, "a jump lets go");
  // (in the air the stick held the way he flies, as a player does; let go at once, nothing held)
  const air = release === "over" ? dir : release === "back" ? -dir : 0;
  for (let f = 0; f < 120 && (c.y > 0 || c.vy > 0) && !c.slipTime; f++)
    step(s, 1 / 60, (q) => (air ? q.setMovement(0, air) : q.clearInput()));
  return { s, c, at: room(c), next, prev };
}
for (venue of ROOMS) {
  plan = PLANS[venue];
  plan.way.forEach((b, i) => {
    if (b.via !== "pole") return;
    const over = poleRun(i, "over");
    assert.ok(
      over.c.ground === over.next.top && within(over.next, over.at),
      `${venue}: pumped up: onto the island`,
    );
    assert.equal(over.c.slipTime, 0, "dry shoes");
    const back = poleRun(i, "back");
    assert.ok(
      back.c.ground === back.prev.top && within(back.prev, back.at) && !back.c.slipTime,
      `${venue}: let go on the back swing: where he started (${back.at.x.toFixed(1)}, ${back.at.z.toFixed(1)})`,
    );
    const wet = poleRun(i, null);
    assert.ok(wet.c.slipTime > 0, `${venue}: let go at once: in the water`);
    assert.ok(wet.s.stats.leakFalls >= 1);
    // 3) the slip and the scramble back to the last dry spot (the step he jumped from)
    step(wet.s, BELOW.slip + BELOW.scramble + 0.2);
    assert.ok(!wet.c.scramble && wet.c.slipTime === 0, "up again");
    assert.ok(wet.c.ground === wet.prev.top && within(wet.prev, room(wet.c)), "back on the last dry spot");
  });
  {
    // a fall with the hammer keeps the hammer: walked off a pallet into the water
    const s = fresh(23);
    s.start();
    s.triggerChaos(job());
    const p = plan.way.find((b) => b.kind.startsWith("pallet")),
      mx = (p.minX + p.maxX) / 2,
      mz = (p.minZ + p.maxZ) / 2,
      [dx, dz] = [
        [-1, 0],
        [1, 0],
        [0, 1],
        [0, -1],
      ].find(([dx, dz]) => {
        const x = mx + dx * ((p.maxX - p.minX) / 2 + 0.6),
          z = mz + dz * ((p.maxZ - p.minZ) / 2 + 0.6);
        return wetAt(plan, x, z) && groundAt(plan, x, z, 9) === 0;
      }),
      c = below(s, mx, mz, p.top);
    c.carry = J().tool;
    s.leak.hammers = 0;
    for (let f = 0; f < 120 && !c.slipTime; f++) step(s, 1 / 60, (q) => q.setMovement(dx, dz));
    assert.ok(c.slipTime > 0, `${venue}: off the pallet into the water`);
    s.clearInput();
    step(s, BELOW.slip + BELOW.scramble + 0.4);
    assert.equal(c.carry, J().tool, "still holding the hammer");
    assert.ok(c.ground === p.top, "back on the pallet");
  }
}

for (venue of ROOMS) {
  // through the deck's door and down, the stick still held: he stays down (the door up there is the same way on the stick); let go
  // and pushed again, it takes him up
  const s = fresh(25);
  s.start();
  step(s, 5);
  s.triggerChaos(job());
  step(s, 3);
  const c = s.coach,
    d = VENUES[venue].leak.door;
  Object.assign(c, { x: d.x - d.nx * 0.4, z: d.z - d.nz * 0.4 });
  step(s, 1, (q) => q.setMovement(d.nx, d.nz));
  assert.ok(c.below, "into the door and down, held: still down");
  s.clearInput();
  step(s, 0.1);
  step(s, 0.5, (q) => q.setMovement(0, -1));
  assert.ok(!c.below, "the door up, pushed again: up, and held, he stays up");
}

// ---- 4) a scripted run: the coach bot, with the real input only ----------------------------------------------------------------
function botRun(seed, wait = 0, record = false, clumsy = false) {
  const bot = new CoachBot(8, seed, { config: config() });
  const s = bot.s;
  if (clumsy) bot.leakClumsy = { slips: 2, swings: 1 };
  let rec = null;
  // (a recorded run: the bot only moves its coach, so everything it does is an input; its lane manager sets swimmers' cramps
  // aside by hand, which a recording cannot hold)
  if (record) {
    rec = new Recorder(s, { level: 8, seed, week: { config: config() } }, { inputs: 100000 });
    bot.helper = true;
  }
  s.start({ countdown: true });
  for (let i = 0; i < 60 * 6; i++) bot.tickFrame();
  s.triggerChaos(job());
  for (let i = 0; i < 60 * wait; i++) bot.tickFrame();
  const t0 = s.time,
    score0 = s.score;
  let downAt = null,
    fixedAt = null,
    upAt = null,
    poleAt = null,
    hammerAt = null,
    swimmersHeld = false;
  for (let k = 0; k < 20 && !(fixedAt !== null && !s.coach.below); k++) {
    const g = bot.leak$();
    while (!g.next().done) {
      bot.tickFrame();
      if (s.coach.below && downAt === null) downAt = s.time;
      if (s.coach.pole && poleAt === null) poleAt = s.time;
      if (s.coach.carry === J().tool && hammerAt === null) hammerAt = s.time;
      if (s.leak?.stage === "refill" && fixedAt === null) fixedAt = s.time;
      if (s.leak?.empty && s.crowdPanic()) swimmersHeld = true;
      if (fixedAt !== null && !s.coach.below && upAt === null) upAt = s.time;
      if (s.time - t0 > 140) break;
    }
  }
  return { bot, s, t0, score0, downAt, fixedAt, upAt, poleAt, hammerAt, rec, swimmersHeld };
}
const backIn = {}; // (how long from the fix to the deck again)
for (venue of ROOMS) {
  plan = PLANS[venue];
  const r = botRun(5);
  assert.ok(r.downAt !== null && r.fixedAt !== null && r.upAt !== null, "down, fixed and back up");
  assert.ok(r.poleAt !== null && r.hammerAt > r.poleAt, "the pipe first, then the hammer");
  assert.ok(
    r.fixedAt - r.t0 < T.clock,
    `fixed before the pool ran dry (${(r.fixedAt - r.t0).toFixed(1)} s of ${T.clock})`,
  );
  assert.equal(r.s.stats[J().stats.fixed], 1);
  assert.ok(!r.s.stats[J().stats.empty], "never dry");
  assert.ok(r.s.score >= r.score0 + T.reward + T.dry - 1, "paid for the fix");
  assert.equal(r.s.stats.leakFalls || 0, 0, "the bot keeps its shoes dry");
  step(r.s, T.refill + 1);
  assert.equal(r.s.leak, null, "the water is back and the plant room is empty: over");
  assert.ok(
    r.s.coaches.every((c) => !c.below && c.carry !== J().tool),
    "nobody left down there, the hammer on its bench",
  );
  console.log(
    `  ${venue}: scripted run: down after ${(r.downAt - r.t0).toFixed(1)} s, fixed after ${(r.fixedAt - r.t0).toFixed(1)} s, back up after ${(r.upAt - r.t0).toFixed(1)} s`,
  );
  backIn[venue] = r.upAt - r.fixedAt;
  const k = botRun(5, 0, false, true);
  if (venue !== "aquatic")
    assert.ok(
      r.fixedAt - r.t0 > 20 && r.fixedAt - r.t0 < 31,
      `${venue}: about as long a way as the first room (${(r.fixedAt - r.t0).toFixed(1)} s)`,
    );
  assert.ok(k.s.stats.leakFalls >= 3, `the clumsy run falls in (${k.s.stats.leakFalls} times)`);
  assert.ok(
    k.fixedAt !== null && k.fixedAt - k.t0 < T.clock,
    `and still fixes it in time (${(k.fixedAt - k.t0).toFixed(1)} s of ${T.clock})`,
  );
  assert.ok(k.upAt !== null, "and gets back up");
  console.log(
    `  ${venue}: clumsy run: fixed after ${(k.fixedAt - k.t0).toFixed(1)} s, ${k.s.stats.leakFalls} falls`,
  );
}

// ---- 5) nobody goes: the pool runs dry, then fixed late ---------------------------------------------------------------------------
for (venue of ROOMS) {
  plan = PLANS[venue];

  const s = fresh(33, { total: 30 });
  s.start();
  // everyone waiting into a lane, for a while
  const send = (q) => {
    for (const p of q.people) if (p.status === "queue") (q.select(p.id), q.assign(p.id % 5));
  };
  step(s, 30, send);
  const swimmers = s.people.filter((p) => p.status === "swim");
  assert.ok(swimmers.length >= 2, "swimmers in the pool");
  assert.ok(s.triggerChaos(job()), "the leak starts");
  assert.ok(
    roomJobOn(s) && Leak.isActive(s) === (job() === "leak") && Furnace.isActive(s) !== Leak.isActive(s),
  );
  assert.ok(
    incidentCards(s).some((c) => c.id === job() && c.sticker === job()),
    "its sticker, the gauge on it",
  );
  step(s, T.clock / 2, send);
  assert.ok(Math.abs(s.leak.level - 0.5) < 0.02, "half the water gone by half the clock");
  // (the pool's water goes down with a leak, the springs' heat with the furnace, never the other)
  assert.ok(Math.abs((job() === "leak" ? 1 - waterDrop(s) / T.drop : springHeat(s)) - s.leak.level) < 1e-9);
  assert.equal(job() === "leak" ? springHeat(s) : 1 - waterDrop(s), 1);
  const card = incidentCards(s).find((c) => c.id === job());
  assert.ok(Math.abs(card.timer - s.leak.level) < 1e-9, "the gauge is the water left");
  const lost = [],
    tell = s.emit.bind(s);
  s.emit = (type, e = {}) => {
    if (type === "points" && e.value === -T.penalty) lost.push(e.value);
    return tell(type, e);
  };
  step(s, T.clock / 2 + 0.5);
  s.emit = tell;
  assert.equal(s.leak.stage, "empty", "dry");
  assert.ok(s.crowdPanic(), "the swimmers in it stand still");
  assert.deepEqual(lost, [-T.penalty], "and it cost the points");
  const held = s.people.filter((p) => p.status === "swim");
  const where = held.map((p) => [p.x, p.z, p.traveled, p.h]);
  step(s, 5);
  held.forEach((p, i) => {
    if (p.status !== "swim") return;
    assert.equal(p.traveled, where[i][2], p.name + " swims no laps on a dry floor");
    assert.ok(p.h < where[i][3], p.name + " gets crosser");
  });
  assert.ok(roomJobOn(s), "still the coach's job");
  // fixed late: a coach at the crack with the hammer (put there), holding E
  const c = below(s, plan.work[0].x, plan.work[0].z, plan.way.at(-1).top);
  c.carry = J().tool;
  s.leak.hammers = 0;
  const paid = [],
    emit = s.emit.bind(s);
  s.emit = (type, e = {}) => {
    if (type === "save" && e.kind === job()) paid.push(e.value);
    return emit(type, e);
  };
  s.setHold(true);
  s.interact();
  step(s, T.times[0] + 0.3);
  s.setHold(false);
  assert.equal(s.leak.stage, "refill", "fixed");
  assert.deepEqual(paid, [T.late], "a late fix pays a little");
  step(s, T.refill * T.resume + 0.5);
  assert.ok(!s.crowdPanic(), "the water comes back: they swim on");
  step(s, T.refill);
  assert.equal(s.leak?.level ?? 1, 1, "full again");
}

// ---- 6) replays, the director, a crew ----------------------------------------------------------------------------------------
for (venue of ROOMS) {
  plan = PLANS[venue];
  const r = botRun(77, 4, true);
  r.rec.record.ticks = r.rec.ticks;
  const played = replay(r.rec.record);
  assert.equal(played.drift, null, `${venue}: the recorded run replays without drift`);
  assert.equal(played.hash, stateHash(r.s), "to the same hash");
  assert.ok(
    r.rec.record.inputs.some((e) => e[1] === "triggerChaos" && e[2] === job()),
    "the leak is in the record",
  );
  // two coaches hammering: faster (Karen's times, many hands)
  const s = new PoolSimulation(8, 5, { config: config(), crew: ["waters", "brooks"] });
  s.start();
  s.triggerChaos(job());
  assert.equal(s.leak.hammers, 2, "a hammer each on the bench");
  for (const i of [0, 1])
    s.as(i, () => {
      const c = below(s, plan.work[i].x, plan.work[i].z, plan.way.at(-1).top);
      c.carry = J().tool;
    });
  s.leak.hammers = 0;
  for (const i of [0, 1]) (s.inputAs(i, "setHold", true), s.inputAs(i, "interact"));
  step(s, T.times[1] + 0.2);
  assert.equal(s.leak.stage, "refill", `${venue}: two coaches fix it in ${T.times[1]} s`);
}
venue = "aquatic";
{
  assert.ok(
    !INCIDENT_ORDER.includes("leak") && !INCIDENT_ORDER.includes("furnace"),
    "not one of the five every pool has",
  );
  for (const id of Object.keys(VENUES)) {
    assert.equal(!!VENUE_INCIDENTS.leak.where(id), LEAKS.includes(id), id + ": drawn only with a plant room");
    assert.equal(
      !!VENUE_INCIDENTS.furnace.where(id),
      id === "onsen",
      id + ": the furnace at the springs only",
    );
  }
  const s = new PoolSimulation(8, 3, { venue: "club", config: config({ venue: "club" }) });
  s.start();
  assert.ok(!s.triggerChaos("leak"), "no leak where there is no plant room");
  for (const [id, kind] of [
    ["onsen", "leak"],
    ["aquatic", "furnace"],
  ]) {
    const q = new PoolSimulation(8, 3, { venue: id, config: config({ venue: id }) });
    q.start();
    assert.ok(!q.triggerChaos(kind) && !q.leak, `no ${kind} at ${id}`);
  }
}
// Down there only what is down there is pointed at (2 January 2027): the hammer, then the tank, never a mop a deck away.
{
  const s = fresh();
  s.start();
  s.triggerChaos("leak");
  addWetSpot(s, 9, -10.2);
  const shown = () => s.loudestAlert()?.label ?? null,
    plan = PLANS.aquatic;
  assert.ok(s.wetSpots.length, "a wet spot waits on the deck");
  const c = below(s, 1.2, -6.9, plan.landing?.top ?? 2.6);
  assert.equal(shown(), "Hammer");
  c.carry = "hammer";
  assert.equal(shown(), "Leak");
  below(s, plan.work[0].x, plan.work[0].z, plan.way.at(-1).top);
  assert.equal(shown(), null, "at the tank, nothing");
  for (const id of ["leak", "wet"])
    assert.ok(
      !readFileSync(`dist/incidents/${id}.mjs`, "utf8").match(/kind: "\w+",\s*icon: [^\n]*"💧"/),
      id + ": no pointer with the eye drops' picture",
    );
}

// ---- 7) wired --------------------------------------------------------------------------------------------------------------------
{
  assert.ok(
    STICKERS.includes("leak") && stingSticker("leak") === "leak" && stingSticker("leak-empty") === "leak",
  );
  assert.ok(stingLine("leak") && stingLine("leak-empty"), "its sting lines");
  assert.ok(STINGS.leak && STINGS["leak-empty"] && SAVES.leak, "its stings and its save");
  for (const k of ["leak-spray", "hammer-hit", "pool-drain", "pool-refill"])
    assert.ok(SFX[k], k + " is a recorded sound");
  assert.ok(CARRY_ITEMS.includes("hammer"), "the hammer is a carried item (its Meshy model, its glow)");
  assert.ok(
    STICKERS.includes("furnace") &&
      stingSticker("furnace") === "furnace" &&
      stingSticker("furnace-out") === "furnace" &&
      stingLine("furnace") &&
      stingLine("furnace-out") &&
      STINGS.furnace &&
      STINGS["furnace-out"] &&
      SAVES.furnace,
    "the furnace's sticker, stings and save",
  );
  const app = readFileSync("dist/app.mjs", "utf8");
  assert.match(app, /params\.has\("leak"\)/, "the dev trigger, ?leak");
  assert.match(app, /leak\(\) \{/, "__pool.leak()");
  for (const id of ROOMS)
    assert.match(
      app,
      new RegExp(`\\n  ${id}: \\[[^\\]]*?loadLeakModels\\(\\)`),
      `the room's models load with the ${id} venue`,
    );
  const scene = readFileSync("dist/scene.mjs", "utf8");
  assert.match(scene, /buildLeakRoom\(this, venue\)/);
  assert.match(scene, /followBelow\(/, "the plant room's camera");
  // the room's view is built in a headless world without the network, and hides when nobody is down there
  assert.ok(Leak.describe(s0).includes("water"), "the playtest log says how it stands");
  assert.ok(Leak.detail(s0)?.stage, "and its details");
  void leakWorld;
}

// ---- 8) the furnace room's ice -------------------------------------------------------------------------------------------------
{
  venue = "onsen";
  plan = PLANS.onsen;
  const spikes = iceSpikes(plan),
    side = (b, p) =>
      Math.hypot(Math.max(b.minX - p.x, 0, p.x - b.maxX), Math.max(b.minZ - p.z, 0, p.z - b.maxZ));
  assert.deepEqual(spikes, iceSpikes(plan), "the same ice every time");
  for (const p of spikes) {
    assert.ok(wetAt(plan, p.x, p.z) && groundAt(plan, p.x, p.z, 9) === 0, "a spike only where it is not dry");
    for (const b of [...plan.way, plan.dry])
      assert.ok(side(b, p) - p.r >= ICE.clear - 1e-9, `clear of the ${b.kind || "dry floor"}'s edge`);
    // under a swing as wide as the swing goes, and under a hop: his feet pass over every one
    for (const pole of plan.poles) {
      const z = (p.z - pole.z) / SWING.hang;
      if (p.x < pole.minX - 0.3 || p.x > pole.maxX + 0.3 || Math.abs(z) > Math.sin(SWING.max)) continue;
      const feet = pole.y - SWING.hang * Math.cos(Math.asin(z));
      assert.ok(p.h < feet - 0.2, `under the swing (${p.h.toFixed(2)} m under ${feet.toFixed(2)})`);
    }
    plan.way.forEach((b, i) => {
      if (b.via !== "hop") return;
      const a = plan.way[i - 1],
        between = side(a, p) + side(b, p) < gap(a, b) + 0.5;
      if (between)
        assert.ok(p.h <= ICE.hop + 1e-9, `low under the hop to the ${b.kind} (${p.h.toFixed(2)} m)`);
    });
  }
  // no gap anywhere to stand in
  let widest = 0;
  for (let x = ROOM.minX + 0.35; x < ROOM.maxX - 0.3; x += 0.1)
    for (let z = ROOM.minZ + 0.35; z < ROOM.maxZ - 0.3; z += 0.1) {
      if (!wetAt(plan, x, z) || groundAt(plan, x, z, 9) > 0) continue;
      widest = Math.max(widest, Math.min(...spikes.map((p) => Math.hypot(p.x - x, p.z - z) - p.r)));
    }
  assert.ok(widest < 0.75, `close together: nowhere more than ${widest.toFixed(2)} m from one`);

  // a touch: frozen stiff for as long as a slip lasts, then back to the last dry spot (the plant rooms splash, and nobody freezes)
  const told = (s) => {
    const seen = [],
      emit = s.emit.bind(s);
    s.emit = (type, e = {}) => (seen.push(type), emit(type, e));
    return seen;
  };
  for (venue of ["onsen", "senior"]) {
    plan = PLANS[venue];
    const s = fresh(31),
      cold = venue === "onsen";
    s.start();
    s.triggerChaos(job());
    const seen = told(s),
      c = below(s, 1.2, plan.dry.maxZ - 0.4, 0);
    for (let f = 0; f < 90 && !c.slipTime; f++) step(s, 1 / 60, (q) => q.setMovement(0, 1));
    assert.ok(c.slipTime > 0 && !!c.iced === cold, `${venue}: ${cold ? "frozen stiff" : "a slip"}`);
    assert.equal(seen.includes("ice-touch"), cold);
    assert.equal(seen.includes("splash"), !cold);
    s.clearInput();
    step(s, BELOW.slip + BELOW.scramble + 0.2);
    assert.ok(
      !c.iced && !c.slipTime && !c.scramble && !wetAt(plan, room(c).x, room(c).z),
      "thawed, and back",
    );
    assert.equal(seen.includes("ice-free"), cold);
  }

  // the fire and the ice: as it is fed the one grows and the other shrinks, still there until it is lit; then nothing underfoot at once
  venue = "onsen";
  plan = PLANS.onsen;
  const s = fresh(32);
  s.start();
  assert.ok(furnaceFire(s) === 1 && iceLeft(s) === 0, "no trouble: a roaring fire, no ice");
  s.triggerChaos("furnace");
  step(s, 1);
  assert.ok(furnaceFire(s) < 0.31 && iceLeft(s) === 1, "going cold: embers, and the ice grown");
  const c = below(s, plan.work[0].x, plan.work[0].z, plan.way.at(-1).top);
  c.carry = "wood";
  s.leak.hammers = 0;
  s.setHold(true);
  s.interact();
  let fire = furnaceFire(s),
    ice = iceLeft(s);
  for (let f = 0; f < (T.times[0] - 0.2) * 60; f++) {
    step(s, 1 / 60);
    assert.ok(furnaceFire(s) >= fire - 0.002 && iceLeft(s) <= ice + 1e-9, "more fire, less ice");
    fire = furnaceFire(s);
    ice = iceLeft(s);
  }
  assert.ok(fire > 0.95 && ice > 0.25 && ice < 0.35 && underfoot(s.leak) === 1, "small now, and still sharp");
  step(s, 0.5);
  s.setHold(false);
  assert.ok(s.leak.stage === "refill" && furnaceFire(s) === 1 && iceLeft(s) === 0, "lit: no ice left");
  assert.equal(underfoot(s.leak), 0, "and the floor is free at once");
  // (and the poles out of the way of who runs back under them: a jump there catches nothing)
  assert.ok(polesUp(s), "the poles wound up");
  const { x: wasX, z: wasZ, ground: wasGround } = c,
    pole = plan.poles[0];
  Object.assign(c, {
    x: LEAK_BASE.x + (pole.minX + pole.maxX) / 2,
    z: LEAK_BASE.z + pole.z,
    ground: 0,
    carry: null,
  });
  s.jump();
  for (let f = 0; f < 40; f++) {
    step(s, 1 / 60);
    assert.ok(!c.pole, "no pole to catch once the furnace is lit");
  }
  Object.assign(c, { x: wasX, z: wasZ, ground: wasGround });
  // straight back to the stairs over what was ice a moment ago
  c.carry = null;
  let t = 0;
  for (; t < 60 * 8 && c.below; t++) {
    const r = room(c),
      to =
        r.z > -6.4 || r.x > 5.9
          ? { x: 5.6, z: -6.9 }
          : r.x > 1.35
            ? { x: 1.15, z: -6.9 }
            : { x: 1.15, z: -9 },
      d = Math.hypot(to.x - r.x, to.z - r.z) || 1;
    step(s, 1 / 60, (q) => q.setMovement((to.x - r.x) / d, (to.z - r.z) / d));
  }
  assert.ok(!c.below && !(s.stats.leakFalls > 0), "up the stairs again, and nothing caught him on the way");
  console.log(
    `  onsen: ${spikes.length} spikes of ice; lit, back on the deck in ${(t / 60).toFixed(1)} s (the bots: ${ROOMS.map((id) => `${id} ${backIn[id].toFixed(1)}`).join(", ")} s)`,
  );
  for (const id of LEAKS) assert.ok(backIn.onsen < backIn[id] - 1.5, `quicker out of it than out of ${id}'s`);
}

console.log(
  `Leak checks passed: three plant rooms and a furnace room (a running jump ${reach.toFixed(2)} m; ${ROOMS.map((id) => `${id} hops ${hopsOf[id].map((d) => d.toFixed(1)).join(" ")} m`).join(", ")}; none skipped, the stream under every pipe out of reach, the pipe before the hammer), the pendulum, both ways a pipe swings, a slip and the scramble back with the hammer kept, a scripted and a clumsy run fixed in time and back up, a pool run dry and fixed late, a replay to the same hash, those pools alone, two coaches hammering faster, and its words, sticker, sting, save, sounds and dev trigger.`,
);
