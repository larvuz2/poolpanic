// The leak (5 December 2026, incidents/leak.mjs, leak-plan.mjs, scene/leak-view.mjs; README "The leak"): the Aquatic Centre's pool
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
//  6) a recorded run replays to the same hash, the director draws it at the Aquatic Centre only, a crew hammers faster;
//  7) the words, the sticker, the sting, the save, the sounds and the dev trigger are wired.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PoolSimulation } from "./dist/sim.mjs";
import { VENUES } from "./dist/spatial.mjs";
import { Leak, LEAK_TUNING, leakWorld } from "./dist/incidents/leak.mjs";
import {
  LEAK_BASE,
  BELOW,
  SWING,
  POLE,
  PLATFORMS,
  ROOM,
  DRY,
  ISLAND,
  CHAIN,
  PLINTH,
  HAMMER,
  WORK,
  CRACK,
  SPAWN,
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

const T = LEAK_TUNING;
const CONFIG = { name: "Leak test", venue: "aquatic", duration: 150, total: 8, thresholds: [1, 2, 3] };
const fresh = (seed = 11, extra = {}) => new PoolSimulation(8, seed, { config: { ...CONFIG, ...extra } });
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

// ---- 1) the plan -----------------------------------------------------------------------------------------------------------------
// The coach's longest jump on the flat down there, at full speed (measured with the simulation's own steps, along the dry floor).
const s0 = fresh();
s0.start();
s0.triggerChaos("leak");
let reach;
{
  const c = below(s0, 0.6, -5.2, 0);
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
const box = (kind, n = 0) => PLATFORMS.filter((b) => b.kind === kind)[n];
const plinth = PLINTH;
// the room: about half as big again as the first one (17 by 16 m against 14 by 12)
assert.ok((ROOM.maxX - ROOM.minX) * (ROOM.maxZ - ROOM.minZ) >= 168 * 1.4, "a bigger room");
// the way, in order: the dry floor, (the pipe), the workbench island, the platforms, the tank's plinth
const way = [DRY, ISLAND, ...CHAIN, PLINTH];
const hops = [];
for (let i = 2; i < way.length; i++) {
  const d = gap(way[i - 1], way[i]);
  hops.push(d);
  assert.ok(
    d > reach * 0.5 && d < reach * 0.72,
    `hop ${i - 1}: an easy jump (${d.toFixed(2)} m, ${Math.round((d / reach) * 100)}% of the running jump)`,
  );
}
for (let i = 0; i < way.length; i++)
  for (let j = i + 2; j < way.length; j++)
    assert.ok(gap(way[i], way[j]) > reach, `no skipping from step ${i} to step ${j}`);
for (const b of [...CHAIN, PLINTH])
  assert.ok(
    Math.min(b.maxX - b.minX, b.maxZ - b.minZ) >= 1.6,
    `${b.kind}: a big landing (${(b.maxX - b.minX).toFixed(1)} by ${(b.maxZ - b.minZ).toFixed(1)} m)`,
  );
for (let i = 1; i < CHAIN.length; i++)
  assert.ok(CHAIN[i].top - CHAIN[i - 1].top < 0.5, "every platform a jump up or down from the last");
// the pipe first: the island (and the hammer on it) only over the stream under the pipe, too wide for any jump
const stream = ISLAND.minZ - DRY.maxZ;
assert.ok(
  gap(DRY, ISLAND) > reach + 0.4,
  `the stream under the pipe is too wide to jump (${stream.toFixed(2)} m)`,
);
assert.ok(ISLAND.maxZ - ISLAND.minZ >= 2.5, "a deep island to land on");
assert.equal(groundAt(HAMMER.x, HAMMER.z, 9), box("bench").top, "the hammer on the workbench");
assert.ok(
  within(ISLAND, HAMMER) && within(ISLAND, { x: HAMMER.x - HAMMER.reach * 0.8, z: HAMMER.z }),
  "the workbench on the island, taken from the island",
);
assert.ok(POLE.z > DRY.maxZ && POLE.z < ISLAND.minZ, "the pipe over that stream");
assert.ok(POLE.minX >= ISLAND.minX && POLE.maxX <= ISLAND.maxX, "and along the island");
assert.ok(SWING.hang + 1.19 > POLE.y - SWING.reach, "the pipe is within a jump from the dry floor");
// the stairs: walked up and down (each rise under the step), the landing at the door
const steps = PLATFORMS.filter((b) => b.kind === "step");
for (let i = 1; i < steps.length; i++)
  assert.ok(steps[i - 1].top - steps[i].top <= BELOW.step, "every stair is a step, not a jump");
assert.ok(steps[steps.length - 1].top <= BELOW.step, "the last stair is a step from the floor");
assert.equal(groundAt(SPAWN.x, SPAWN.z, 9), box("landing").top, "he comes in on the landing");
assert.ok(
  !wetAt(SPAWN.x, SPAWN.z) && !blockedAt(SPAWN.x, SPAWN.z, box("landing").top),
  "a dry place to come in",
);
for (const w of WORK)
  assert.ok(groundAt(w.x, w.z, 1) === PLINTH.top, "the places to hammer from are on the plinth");
assert.ok(groundAt(CRACK.x - 0.5, CRACK.z, 1) > 0.2, "up on the dry plinth");
// the deck's door: past the deck's edge, so the deck is as it was; the room far from every deck
const door = VENUES.aquatic.leak.door;
assert.ok(
  VENUES.aquatic.isDeck(door.x - door.nx * 0.45, door.z - door.nz * 0.45, 8),
  "the door is walked up to",
);
assert.ok(!VENUES.aquatic.isDeck(door.x + door.nx * 0.6, door.z + door.nz * 0.6, 8), "and is in the wall");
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
    .map(([k]) => k),
  ["aquatic"],
  "the Aquatic Centre alone has a plant room",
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
// a run-up on the dry floor and a jump for the pipe; let go at once: into the water; pumped up and let go on the way over: onto
// the island; on the way back: onto the dry floor he came from
function poleRun(release) {
  const s = fresh(21);
  s.start();
  s.triggerChaos("leak");
  const c = below(s, 7.2, DRY.maxZ - 1.6, 0);
  for (let f = 0; f < 60 && room(c).z < DRY.maxZ - 0.3; f++) step(s, 1 / 60, (q) => q.setMovement(0, 1));
  s.jump();
  for (let f = 0; f < 90 && !c.pole; f++) step(s, 1 / 60, (q) => q.setMovement(0, 1));
  assert.ok(c.pole, "a running jump from the dry floor catches the pipe");
  if (release) {
    for (let f = 0; f < 60 * 8; f++) {
      const sw = c.pole,
        dir = release === "over" ? 1 : -1;
      if (swingAmplitude(sw) >= 1.08 && sw.w * dir > 0 && sw.a * dir >= 0.62) break;
      step(s, 1 / 60, (q) => q.setMovement(0, Math.abs(sw.w) < 0.15 ? 1 : Math.sign(sw.w)));
    }
  } else s.clearInput();
  s.jump();
  step(s, 1 / 60);
  assert.ok(!c.pole, "a jump lets go");
  // (in the air the stick held the way he flies, as a player does; let go at once, nothing held)
  const air = release === "over" ? 1 : release === "back" ? -1 : 0;
  for (let f = 0; f < 120 && (c.y > 0 || c.vy > 0) && !c.slipTime; f++)
    step(s, 1 / 60, (q) => (air ? q.setMovement(0, air) : q.clearInput()));
  return { s, c, at: room(c) };
}
{
  const over = poleRun("over");
  assert.ok(over.c.ground === ISLAND.top && within(ISLAND, over.at), "pumped up: onto the island");
  assert.equal(over.c.slipTime, 0, "dry shoes");
  const back = poleRun("back");
  assert.ok(
    back.c.ground === 0 && within(DRY, back.at) && !back.c.slipTime,
    "let go on the back swing: where he started",
  );
  const wet = poleRun(null);
  assert.ok(wet.c.slipTime > 0, "let go at once: in the water");
  assert.ok(wet.s.stats.leakFalls >= 1);
  // 3) the slip and the scramble back to the last dry spot (the dry floor he jumped from)
  step(wet.s, BELOW.slip + BELOW.scramble + 0.2);
  assert.ok(!wet.c.scramble && wet.c.slipTime === 0, "up again");
  assert.ok(wet.c.ground === 0 && within(DRY, room(wet.c)), "back on the last dry spot");
}
{
  // a fall with the hammer keeps the hammer
  const s = fresh(23);
  s.start();
  s.triggerChaos("leak");
  const p = CHAIN[0],
    c = below(s, (p.minX + p.maxX) / 2, (p.minZ + p.maxZ) / 2, p.top);
  c.carry = "hammer";
  s.leak.hammers = 0;
  for (let f = 0; f < 120 && !c.slipTime; f++) step(s, 1 / 60, (q) => q.setMovement(-1, 0));
  assert.ok(c.slipTime > 0, "off the pallet into the water");
  s.clearInput();
  step(s, BELOW.slip + BELOW.scramble + 0.4);
  assert.equal(c.carry, "hammer", "still holding the hammer");
  assert.ok(c.ground === p.top, "back on the pallet");
}

{
  // through the deck's door and down, the stick still held: he stays down (the door up there is the same way on the stick); let go
  // and pushed again, it takes him up
  const s = fresh(25);
  s.start();
  step(s, 5);
  s.triggerChaos("leak");
  step(s, 3);
  const c = s.coach,
    d = VENUES.aquatic.leak.door;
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
  const bot = new CoachBot(8, seed, { config: CONFIG });
  const s = bot.s;
  if (clumsy) bot.leakClumsy = { slips: 2, swings: 1 };
  let rec = null;
  // (a recorded run: the bot only moves its coach, so everything it does is an input; its lane manager sets swimmers' cramps
  // aside by hand, which a recording cannot hold)
  if (record) {
    rec = new Recorder(s, { level: 8, seed, week: { config: CONFIG } }, { inputs: 100000 });
    bot.helper = true;
  }
  s.start({ countdown: true });
  for (let i = 0; i < 60 * 6; i++) bot.tickFrame();
  s.triggerChaos("leak");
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
      if (s.coach.carry === "hammer" && hammerAt === null) hammerAt = s.time;
      if (s.leak?.stage === "refill" && fixedAt === null) fixedAt = s.time;
      if (s.leak?.empty && s.crowdPanic()) swimmersHeld = true;
      if (fixedAt !== null && !s.coach.below && upAt === null) upAt = s.time;
      if (s.time - t0 > 140) break;
    }
  }
  return { bot, s, t0, score0, downAt, fixedAt, upAt, poleAt, hammerAt, rec, swimmersHeld };
}
{
  const r = botRun(5);
  assert.ok(r.downAt !== null && r.fixedAt !== null && r.upAt !== null, "down, fixed and back up");
  assert.ok(r.poleAt !== null && r.hammerAt > r.poleAt, "the pipe first, then the hammer");
  assert.ok(
    r.fixedAt - r.t0 < T.clock,
    `fixed before the pool ran dry (${(r.fixedAt - r.t0).toFixed(1)} s of ${T.clock})`,
  );
  assert.equal(r.s.stats.leaksFixed, 1);
  assert.ok(!r.s.stats.leaksDry, "never dry");
  assert.ok(r.s.score >= r.score0 + T.reward + T.dry - 1, "paid for the fix");
  assert.equal(r.s.stats.leakFalls || 0, 0, "the bot keeps its shoes dry");
  step(r.s, T.refill + 1);
  assert.equal(r.s.leak, null, "the water is back and the plant room is empty: over");
  assert.ok(
    r.s.coaches.every((c) => !c.below && c.carry !== "hammer"),
    "nobody left down there, the hammer on its bench",
  );
  console.log(
    `  scripted run: down after ${(r.downAt - r.t0).toFixed(1)} s, fixed after ${(r.fixedAt - r.t0).toFixed(1)} s, back up after ${(r.upAt - r.t0).toFixed(1)} s`,
  );
  const k = botRun(5, 0, false, true);
  assert.ok(k.s.stats.leakFalls >= 3, `the clumsy run falls in (${k.s.stats.leakFalls} times)`);
  assert.ok(
    k.fixedAt !== null && k.fixedAt - k.t0 < T.clock,
    `and still fixes it in time (${(k.fixedAt - k.t0).toFixed(1)} s of ${T.clock})`,
  );
  assert.ok(k.upAt !== null, "and gets back up");
  console.log(`  clumsy run: fixed after ${(k.fixedAt - k.t0).toFixed(1)} s, ${k.s.stats.leakFalls} falls`);
}

// ---- 5) nobody goes: the pool runs dry, then fixed late ---------------------------------------------------------------------------
{
  const s = fresh(33, { total: 30 });
  s.start();
  // everyone waiting into a lane, for a while
  const send = (q) => {
    for (const p of q.people) if (p.status === "queue") (q.select(p.id), q.assign(p.id % 5));
  };
  step(s, 30, send);
  const swimmers = s.people.filter((p) => p.status === "swim");
  assert.ok(swimmers.length >= 2, "swimmers in the pool");
  assert.ok(s.triggerChaos("leak"), "the leak starts");
  assert.ok(Leak.isActive(s));
  assert.ok(
    incidentCards(s).some((c) => c.id === "leak" && c.sticker === "leak"),
    "its sticker, the gauge on it",
  );
  step(s, T.clock / 2, send);
  assert.ok(Math.abs(s.leak.level - 0.5) < 0.02, "half the water gone by half the clock");
  const card = incidentCards(s).find((c) => c.id === "leak");
  assert.ok(Math.abs(card.timer - s.leak.level) < 1e-9, "the gauge is the water left");
  const before = s.score;
  step(s, T.clock / 2 + 0.5);
  assert.equal(s.leak.stage, "empty", "dry");
  assert.ok(s.crowdPanic(), "the swimmers in it stand still");
  assert.ok(s.score <= before - T.penalty, "and it cost the points");
  const held = s.people.filter((p) => p.status === "swim");
  const where = held.map((p) => [p.x, p.z, p.traveled, p.h]);
  step(s, 5);
  held.forEach((p, i) => {
    if (p.status !== "swim") return;
    assert.equal(p.traveled, where[i][2], p.name + " swims no laps on a dry floor");
    assert.ok(p.h < where[i][3], p.name + " gets crosser");
  });
  assert.ok(Leak.isActive(s), "still the coach's job");
  // fixed late: a coach at the crack with the hammer (put there), holding E
  const c = below(s, WORK[0].x, WORK[0].z, plinth.top);
  c.carry = "hammer";
  s.leak.hammers = 0;
  const paid = [],
    emit = s.emit.bind(s);
  s.emit = (type, e = {}) => {
    if (type === "save" && e.kind === "leak") paid.push(e.value);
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
{
  const r = botRun(77, 4, true);
  r.rec.record.ticks = r.rec.ticks;
  const played = replay(r.rec.record);
  assert.equal(played.drift, null, "the recorded run replays without drift");
  assert.equal(played.hash, stateHash(r.s), "to the same hash");
  assert.ok(
    r.rec.record.inputs.some((e) => e[1] === "triggerChaos" && e[2] === "leak"),
    "the leak is in the record",
  );
}
{
  assert.ok(!INCIDENT_ORDER.includes("leak"), "not one of the five every pool has");
  assert.ok(VENUE_INCIDENTS.leak.where("aquatic"), "the Aquatic Centre draws it");
  for (const id of Object.keys(VENUES))
    if (id !== "aquatic") assert.ok(!VENUE_INCIDENTS.leak.where(id), id + " never draws it");
  const s = new PoolSimulation(8, 3, { venue: "club", config: { ...CONFIG, venue: "club" } });
  s.start();
  assert.ok(!s.triggerChaos("leak"), "no leak where there is no plant room");
}
{
  // two coaches hammering: faster (Karen's times, many hands)
  const s = new PoolSimulation(8, 5, { config: CONFIG, crew: ["waters", "brooks"] });
  s.start();
  s.triggerChaos("leak");
  assert.equal(s.leak.hammers, 2, "a hammer each on the bench");
  for (const i of [0, 1])
    s.as(i, () => {
      const c = below(s, WORK[i].x, WORK[i].z, plinth.top);
      c.carry = "hammer";
    });
  s.leak.hammers = 0;
  for (const i of [0, 1]) (s.inputAs(i, "setHold", true), s.inputAs(i, "interact"));
  step(s, T.times[1] + 0.2);
  assert.equal(s.leak.stage, "refill", `two coaches fix it in ${T.times[1]} s`);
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
  const app = readFileSync("dist/app.mjs", "utf8");
  assert.match(app, /params\.has\("leak"\)/, "the dev trigger, ?leak");
  assert.match(app, /leak\(\) \{/, "__pool.leak()");
  assert.match(app, /loadLeakModels\(\)/, "the room's models load with the Aquatic Centre");
  const scene = readFileSync("dist/scene.mjs", "utf8");
  assert.match(scene, /buildLeakRoom\(this, venue\)/);
  assert.match(scene, /followBelow\(/, "the plant room's camera");
  // the room's view is built in a headless world without the network, and hides when nobody is down there
  assert.ok(Leak.describe(s0).includes("water"), "the playtest log says how it stands");
  assert.ok(Leak.detail(s0)?.stage, "and its details");
  void leakWorld;
}

console.log(
  `Leak checks passed: the plant room's plan (a running jump ${reach.toFixed(2)} m; the hops ${hops.map((d) => d.toFixed(1)).join(", ")} m, none skipped, the stream under the pipe out of reach), the pipe before the hammer, the pendulum (energy kept without a push, grown with it, lost against it), a slip and the scramble back with the hammer kept, a scripted and a clumsy run fixed in time and back up, a pool run dry (the points, the swimmers stood still) and fixed late, a replay to the same hash, the Aquatic Centre alone, two coaches hammering faster, and its words, sticker, sting, save, sounds and dev trigger.`,
);
