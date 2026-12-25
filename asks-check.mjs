// The asks on the deck (25 December 2026, incidents/asks.mjs): a high ten for a happy guest on the way out, a word for a nervous one
// in the line. Optional and light: an icon, a few points, one more for the streak; missed costs next to nothing.
//  1) a nervous guest will not go in, gets over it alone, loses hardly anything; a word sends them on;
//  2) a high ten: the guest stops, the coach's arms go up; missed, they walk on;
//  3) in every pool a coach on foot can give one; never where they do not fit; the director's limits; nothing else moves.
import assert from "node:assert/strict";
import { PoolSimulation } from "./dist/sim.mjs";
import { POOL_IDS, freePlayShift } from "./dist/week.mjs";
import { ASK_TUNING as T, startHighTen, startNervous } from "./dist/incidents/asks.mjs";
import { CoachBot } from "./check-bot.mjs";

// (no director either, flow.mjs: a quiet shift is quiet)
const still = (pool, seed) => {
  const { config } = freePlayShift(pool, "easy", seed);
  return { ...config, fun: { ...config.fun, flow: false } };
};
const quiet = (pool = "club", level = 6, seed = 7, extra = {}) => {
  const config = {
    ...still(pool, seed),
    chaos: [],
    twist: [],
    duration: 300,
    ...extra,
  };
  const s = new PoolSimulation(level, seed, { config });
  s.start({ countdown: false });
  return s;
};
const run = (s, seconds) => {
  for (let i = 0; i < seconds * 60; i++) s.tick(1 / 60);
};
const until = (s, what, seconds = 60) => {
  for (let i = 0; i < seconds * 60; i++) {
    if (what()) return true;
    s.tick(1 / 60);
  }
  return false;
};
// The first guest standing in the line with nothing on their mind.
const inLine = (s) =>
  s.people.find((p) => p.status === "queue" && !p.path.length && !p.problem && !p.vip && !p.askedNerves);
const beside = (s, p) => {
  Object.assign(s.coach, { x: p.x + 1, z: p.z, y: 0, vx: 0, vz: 0, carry: null });
};

// 1) Nerves.
{
  const s = quiet();
  assert.ok(until(s, () => inLine(s)));
  const p = inLine(s);
  assert.ok(startNervous(s, p));
  assert.equal(s.system("asks").open(s), 1);
  assert.equal(s.system("asks").isActive(s), false, "never one of the incidents at once");
  assert.equal(s.activeSystems().length, 0);
  s.select(p.id);
  assert.equal(s.assign(0), false, "they will not go in");
  assert.equal(p.status, "queue");
  const wait = p.wait,
    h = p.h;
  run(s, T.nervous.wait - 1);
  assert.equal(p.wait, wait, "their patience waits");
  assert.ok(p.nervous > 0);
  run(s, 1.5);
  assert.equal(p.nervous, 0, "over it alone");
  assert.ok(h - p.h <= T.nervous.missed + 2, "and hardly any the worse");
  s.select(p.id);
  assert.ok(s.assign(0), "in they go");

  assert.ok(until(s, () => inLine(s)));
  const q = inLine(s);
  assert.ok(startNervous(s, q));
  beside(s, q);
  const score = s.score,
    streak = s.streak;
  assert.equal(s.nearestInteraction().kind, "reassure");
  s.interact();
  assert.equal(q.nervous, 0);
  assert.equal(s.score, score + T.nervous.points);
  assert.equal(s.streak, streak + 1);
  assert.equal(s.stats.reassured, 1);
  s.select(q.id);
  assert.ok(s.assign(1));
}
// 2) The high ten.
{
  // A shift with its guests sent in as they come, until one is on the way out, happy.
  const stopped = (seed) => {
    const s = quiet("club", 6, seed);
    const walking = () =>
      s.people.find(
        (p) => p.status === "exit" && p.served && p.h >= 70 && p.exitPhase === "deck" && !p.askedTen,
      );
    for (let i = 0; i < 60 * 200; i++) {
      if (walking() && startHighTen(s, walking())) return { s, p: s.people.find((q) => q.highTen > 0) };
      for (const p of s.people)
        if (p.status === "queue") {
          p.problem = p.finsFirst = null; // (no errand: this is about the walk out)
          s.select(p.id);
          s.assign(s.poolLane());
        } else if (p.status === "swim") p.problem = null;
      for (const p of s.people) ((p.crampAt = Infinity), (p.sick = false), (p.stomachWarning = false));
      s.selected = null;
      s.tick(1 / 60);
    }
    assert.fail("no happy guest walked out");
  };
  {
    const { s, p } = stopped(7);
    const at = { x: p.x, z: p.z };
    run(s, 1);
    assert.deepEqual({ x: p.x, z: p.z }, at, "a happy guest stops, and waits");
    beside(s, p);
    const score = s.score,
      streak = s.streak;
    assert.equal(s.nearestInteraction().kind, "high-ten");
    s.interact();
    assert.ok(s.coach.highTen > 0, "the coach's arms go up");
    assert.ok(p.cheering > 0, "the guest hops");
    assert.equal(s.score, score + T.highTen.points);
    assert.equal(s.streak, streak + 1);
    run(s, T.highTen.cheer + 0.5);
    assert.ok(!p.highTen && !s.coach.highTen);
    assert.ok(
      until(s, () => p.status === "gone" || !s.get(p.id), 40),
      "then home",
    );
  }
  {
    const { s, p } = stopped(11);
    s.coach.x = -12;
    s.coach.z = 12;
    const streak = s.streak,
      at = { x: p.x, z: p.z };
    run(s, T.highTen.wait + 1);
    assert.ok(!p.highTen, "missed: they walk on");
    assert.ok(Math.hypot(p.x - at.x, p.z - at.z) > 0.5 || p.status === "gone");
    assert.ok(s.streak >= streak, "it costs nothing");
  }
}
// 3) A person on foot gets to one in every pool; nerves only where there is a line.
const missing = [];
for (const pool of POOL_IDS) {
  // (the shift played by the bot until a happy guest walks out; then the coach drops what they are at and goes to them)
  const bot = new CoachBot(4, 5, {
      config: { ...still(pool, 5), chaos: [], twist: [], duration: 200 },
      person: true,
    }),
    s = bot.s,
    g = bot.run$();
  bot.cap = 60 * 200;
  let tries = 0,
    given = false;
  for (let f = 0; f < 60 * 190 && !given && s.status !== "ended"; f++) {
    if (g.next().done) break;
    bot.tickFrame();
    if (["wave", "kids", "roof"].includes(pool))
      assert.equal(startNervous(s), false, pool + ": no line to be nervous in");
    if (f % 30 || s.coach.swimming || s.coach.busy || s.rescue || tries > 6 || !startHighTen(s)) continue;
    tries++;
    bot.drive(bot.ask$());
    given = !!s.stats.highTens;
  }
  if (!given) missing.push(pool + " (" + tries + " tried)");
}
assert.deepEqual(missing, [], "a high ten can be given in every pool");
// The director's limits, and the rest of the shift untouched.
{
  const s = quiet("disco", 6, 9, { duration: 500 }),
    twin = quiet("disco", 6, 9, { duration: 500 });
  const filler = s.system("asks").filler;
  for (let f = 0; f < 60 * 60; f++) {
    s.tick(1 / 60);
    twin.tick(1 / 60);
    if (f % 30 === 0) filler.start(s);
  }
  assert.ok((s.nervousCount || 0) + (s.highTenCount || 0) > 0, "some came");
  assert.ok((s.nervousCount || 0) <= T.nervous.perShift);
  assert.ok((s.highTenCount || 0) <= T.highTen.perShift);
  // (numbers of their own: the guests who come and the incidents' stream are the same with or without them)
  assert.equal(s.chaosSeed, twin.chaosSeed);
  assert.deepEqual(
    s.people.map((p) => [p.name, p.type, p.waitLimit]),
    twin.people.map((p) => [p.name, p.type, p.waitLimit]),
  );
  const tutorial = quiet("club", 2, 4, { tutorial: 2 });
  run(tutorial, 8);
  assert.equal(tutorial.system("asks").filler.can(tutorial), false, "not in a lesson");
}
console.log(
  "Asks checks passed: a nervous guest waits for a word or gets over it, a high ten in every pool.",
);
