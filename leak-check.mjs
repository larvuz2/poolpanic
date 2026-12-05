// The leak (5 December 2026, incidents/leak.mjs, leak-plan.mjs, scene/leak-view.mjs; README "The leak"): the Aquatic Centre's pool
// leaks, the coach goes down to the plant room, crosses its flooded floor from dry spot to dry spot, takes the hammer, swings over
// the widest stream on the overhead pipe and hammers the leaking tank.
//  1) the plan: every jump the way needs is within the coach's real jump down there, and the ways round it are not (the pipe is
//     the only way to the tank; the first stream wants a hop or two, not one leap); the door at the deck's edge, the deck as it was;
//  2) the pendulum: its energy stays put without pushing, grows when the push goes with the swing, dies when against it; let go
//     from the grab at once he lands in the water, pumped up he lands on the tank's plinth;
//  3) water underfoot is the slip and a scramble back to the last dry spot;
//  4) a scripted run (the coach bot, real input only) fixes the leak before the pool is dry, is paid, and climbs back up;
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
  WATER,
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
const room = (c) => ({ x: c.x - LEAK_BASE.x, z: c.z - LEAK_BASE.z });

// ---- 1) the plan -----------------------------------------------------------------------------------------------------------------
// The coach's longest jump on the flat down there, at full speed (measured with the simulation's own steps).
const s0 = fresh();
s0.start();
s0.triggerChaos("leak");
s0.leak.flood = 0; // (a dry floor to measure on)
let reach;
{
  const c = below(s0, 0.6, -0.5, 0);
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
const pallet = box("pallet"),
  crate = box("crate", 0),
  under = box("crate", 1),
  plinth = box("plinth"),
  first = WATER.find((w) => w.name === "first"),
  wide = WATER.find((w) => w.name === "wide");
const nearSide = { minX: 0, maxX: first.minX, minZ: -7, maxZ: -1.2 },
  benchSide = { minX: first.maxX, maxX: 12, minZ: -7, maxZ: -1.2 };
// the hops of the way: each well inside the jump (with the feet's edge on either side)
for (const [what, a, b] of [
  ["floor to pallet", nearSide, pallet],
  ["pallet to crate", pallet, crate],
  ["crate to the bench's side", crate, benchSide],
]) {
  const d = gap(a, b);
  assert.ok(d > 0.3 && d < reach * 0.5, `${what}: a hop (${d.toFixed(2)} m)`);
}
assert.ok(crate.top - pallet.top < 1.0, "the crate is a jump up from the pallet");
assert.ok(first.maxX - first.minX > reach - 2 * BELOW.edge, "the first stream is too wide for one leap");
// the tank's plinth: out of any jump's reach from the dry floor, the bench's side or the crate under the pipe
assert.ok(
  plinth.minZ - wide.minZ > reach + 0.6,
  "the widest stream is too wide to jump from the bench's side",
);
assert.ok(plinth.minX - wide.minX > reach, "and from the near side");
assert.ok(plinth.minZ - under.maxZ > reach + 0.6, "and from the crate under the pipe");
// the pipe over the widest stream, within a jump's reach of the crate under it (hands up from its top)
assert.ok(POLE.minX < under.minX && POLE.maxX > under.maxX, "the pipe runs over the crate's row");
assert.ok(under.top + SWING.hang + 1.19 > POLE.y - SWING.reach, "the pipe is within a jump from the crate");
assert.ok(POLE.z > wide.minZ && POLE.z < plinth.minZ, "the pipe is over the widest stream");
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
assert.ok(groundAt(CRACK.x - 0.5, CRACK.z, 1) > 0.2, "the place to hammer from is up on the dry plinth");
// the deck's door: past the deck's edge, so the deck is as it was; the room far from every deck
const door = VENUES.aquatic.leak.door;
assert.ok(
  VENUES.aquatic.isDeck(door.x - door.nx * 0.45, door.z - door.nz * 0.45, 8),
  "the door is walked up to",
);
assert.ok(!VENUES.aquatic.isDeck(door.x + door.nx * 0.6, door.z + door.nz * 0.6, 8), "and is in the wall");
for (const v of Object.values(VENUES))
  assert.ok(!v.isDeck(LEAK_BASE.x + 6, LEAK_BASE.z, 8), v.id + ": far away");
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
// grabbed from the crate and let go at once: into the water; pumped up and let go on the way out: onto the plinth
function poleRun(pumps) {
  const s = fresh(21);
  s.start();
  s.triggerChaos("leak");
  const c = below(s, 10.45, -2.2, under.top);
  s.coach.carry = "hammer";
  s.leak.hammers = 0;
  for (let f = 0; f < 60 && room(c).z < -1.62; f++) step(s, 1 / 60, (q) => q.setMovement(0, 1));
  s.jump();
  for (let f = 0; f < 90 && !c.pole; f++) step(s, 1 / 60, (q) => q.setMovement(0, 1));
  assert.ok(c.pole, "a jump from the crate catches the pipe");
  if (pumps) {
    for (let f = 0; f < 60 * 8; f++) {
      const sw = c.pole;
      if (swingAmplitude(sw) >= 1.08 && sw.w > 0 && sw.a >= 0.62) break;
      step(s, 1 / 60, (q) => q.setMovement(0, Math.abs(sw.w) < 0.15 ? 1 : Math.sign(sw.w)));
    }
  } else s.clearInput();
  s.jump();
  step(s, 1 / 60);
  assert.ok(!c.pole, "a jump lets go");
  for (let f = 0; f < 120 && (c.y > 0 || c.vy > 0) && !c.slipTime; f++) step(s, 1 / 60);
  return { s, c, at: room(c) };
}
{
  const dry = poleRun(true);
  assert.ok(
    dry.c.ground >= plinth.top - 1e-6 && dry.at.z >= plinth.minZ - BELOW.edge,
    "pumped up: onto the plinth",
  );
  assert.equal(dry.c.slipTime, 0, "dry shoes");
  const wet = poleRun(false);
  assert.ok(wet.c.slipTime > 0, "let go at once: in the water");
  assert.ok(wet.s.stats.leakFalls >= 1);
  // 3) the slip and the scramble back to the last dry spot (the crate under the pipe)
  step(wet.s, BELOW.slip + BELOW.scramble + 0.2);
  assert.ok(!wet.c.scramble && wet.c.slipTime === 0, "up again");
  assert.ok(Math.abs(wet.c.ground - under.top) < 1e-6, "back on the last dry spot");
}

// ---- 4) a scripted run: the coach bot, with the real input only ----------------------------------------------------------------
function botRun(seed, wait = 0, record = false) {
  const bot = new CoachBot(8, seed, { config: CONFIG });
  const s = bot.s;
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
    swimmersHeld = false;
  for (let k = 0; k < 20 && !(fixedAt !== null && !s.coach.below); k++) {
    const g = bot.leak$();
    while (!g.next().done) {
      bot.tickFrame();
      if (s.coach.below && downAt === null) downAt = s.time;
      if (s.leak?.stage === "refill" && fixedAt === null) fixedAt = s.time;
      if (s.leak?.empty && s.crowdPanic()) swimmersHeld = true;
      if (fixedAt !== null && !s.coach.below && upAt === null) upAt = s.time;
      if (s.time - t0 > 140) break;
    }
  }
  return { bot, s, t0, score0, downAt, fixedAt, upAt, rec, swimmersHeld };
}
{
  const r = botRun(5);
  assert.ok(r.downAt !== null && r.fixedAt !== null && r.upAt !== null, "down, fixed and back up");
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
  const c = below(s, 9.8, 5.4, plinth.top);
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
      const c = below(s, 9.8, i ? 4.6 : 5.4, plinth.top);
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
  `Leak checks passed: the plant room's plan (a running jump ${reach.toFixed(2)} m; the hops within it, the streams and the plinth out of it, the pipe the way over), the pendulum (energy kept without a push, grown with it, lost against it), a slip and the scramble back, a scripted run fixed in time and back up, a pool run dry (the points, the swimmers stood still) and fixed late, a replay to the same hash, the Aquatic Centre alone, two coaches hammering faster, and its words, sticker, sting, save, sounds and dev trigger.`,
);
