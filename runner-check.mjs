// The runner (25 December 2026, incidents/runner.mjs): a kid tearing round the pool, stopped by the coach's whistle.
//  1) every pool's way round stays on the deck a coach walks (never water, a wall or a counter), and is long enough to run;
//  2) in every pool a coach on foot at a person's pace can stop one, early levels and late ones;
//  3) left alone, the fall: points, the moods of whoever stood by, a wet spot to mop, then gone;
//  4) two playing tag, one whistle for both; a crew; the director's limits; a small job that moves nothing else.
import assert from "node:assert/strict";
import { PoolSimulation } from "./dist/sim.mjs";
import { VENUES } from "./dist/spatial.mjs";
import { POOL_IDS, freePlayShift } from "./dist/week.mjs";
import { incidentCards } from "./dist/incident-cards.mjs";
import { RUNNER, runnerActive, runnerFuse, runnerLap, runnerSpeed } from "./dist/incidents/runner.mjs";
import { forceBlocker, forceStep } from "./dist/dev-menu.mjs";
import { CoachBot } from "./check-bot.mjs";
import { canPlace } from "./dist/layout.mjs";

const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const RUNNING = ["entering", "ready", "running"];

// 1) The ways round.
for (const [id, venue] of Object.entries(VENUES)) {
  const lap = runnerLap(venue);
  assert.ok(lap.loop.length >= 4, id + ": a way round");
  for (const [key, route] of Object.entries(lap.routes)) {
    const need = runnerSpeed(RUNNER.late) * RUNNER.fuseLate + runnerSpeed(1) * RUNNER.fuse;
    assert.ok(route.length > need, id + " " + key + ": long enough (" + route.length.toFixed(0) + " m)");
    const side = Number(key.split(",")[0]);
    assert.ok(gap(route.pts[0], venue.arrival.at(side, "outside")) < 0.01, id + ": from its door");
    // (past the doorway itself, every step is on the deck)
    for (let i = 1; i < route.pts.length - 1; i++) {
      const a = route.pts[i],
        b = route.pts[i + 1],
        n = Math.ceil(gap(a, b) / 0.1);
      for (let k = 0; k <= n; k++) {
        const x = a.x + ((b.x - a.x) * k) / n,
          z = a.z + ((b.z - a.z) * k) / n,
          where = `${id} ${key}: (${x.toFixed(1)}, ${z.toFixed(1)})`;
        assert.ok(venue.isDeck(x, z, 3, 0.1), where + " is deck");
        if (venue.river && !venue.river.onBridge(x, z))
          assert.ok(!venue.river.inWater(x, z, 0.1), where + " is dry");
        if (venue.onsen) assert.ok(!venue.onsen.inWater(x, z, 0), where + " is out of the springs");
      }
    }
  }
}

// A quiet shift at a pool: nobody sent, no plan, no director (flow.mjs), the clock running.
const still = (pool, seed) => {
  const { config } = freePlayShift(pool, "easy", seed);
  return { ...config, fun: { ...config.fun, flow: false } };
};
function quiet(pool, level = 3, seed = 7, extra = {}) {
  const config = {
    ...still(pool, seed),
    chaos: [],
    twist: [],
    duration: 200,
    ...extra,
  };
  const s = new PoolSimulation(level, seed, { config });
  s.start({ countdown: false });
  return s;
}
const run = (s, seconds) => {
  for (let i = 0; i < seconds * 60; i++) s.tick(1 / 60);
};

// 2) A person on foot stops one in every pool, from where the shift starts them.
const late = [];
for (const pool of POOL_IDS)
  for (const level of [3, 12])
    for (const seed of [3, 4]) {
      const bot = new CoachBot(level, seed, {
          config: { ...still(pool, seed), chaos: [], twist: [], duration: 200 },
          person: true,
        }),
        s = bot.s,
        g = bot.run$();
      bot.cap = 60 * 60;
      for (let f = 0; f < 60 * 25 && !s.stats.runnersStopped && !s.stats.runnersFell; f++) {
        if (s.status === "playing" && !s.runnerCount && s.time > 3) assert.ok(s.triggerChaos("runner"));
        g.next();
        bot.tickFrame();
      }
      if (!s.stats.runnersStopped) late.push(`${pool} level ${level} seed ${seed}`);
    }
assert.deepEqual(late, [], "a coach on foot can stop a runner in every pool");

// 3) The warning, the card, and the fall.
{
  const s = quiet("club");
  run(s, 6);
  const seed = s.chaosSeed,
    score = s.score;
  assert.ok(s.triggerChaos("runner"));
  assert.equal(s.chaosSeed, seed, "the incidents' stream is left as it was");
  assert.equal(s.system("runner").isActive(s), false, "never one of the incidents at once");
  assert.equal(s.activeSystems().length, 0);
  assert.equal(s.pressure(), 0);
  assert.ok(runnerActive(s));
  assert.equal(s.system("runner").open(s), 1);
  assert.equal(s.triggerChaos("runner"), false, "one runner (or pair) at a time");
  assert.ok(s.met.includes("runner"));
  const card = incidentCards(s).find((c) => c.id === "runner");
  assert.equal(card.sticker, "runner");
  assert.equal(card.title, "RUNNER");
  const v = s.visitor(s.runners[0].id);
  assert.equal(s.visitorTag(v).icon, "🏃");
  // Far off, a click walks the coach over; nothing is said of keys.
  s.approachVisitor(v.id);
  assert.match(s.coach.goal.label, /whistle/);
  s.coach.x = -12;
  s.coach.z = 12;
  const wet = s.wetSpots.length;
  let fell = 0;
  for (let f = 0; f < 60 * 14 && !fell; f++) {
    s.tick(1 / 60);
    if (s.stats.runnersFell) fell = s.time;
    if (v.status === "running")
      assert.ok(s.venue.isDeck(v.x, v.z, 3, 0.2), "the kid keeps to the deck while running");
  }
  assert.ok(fell, "left alone, the kid goes flying");
  assert.equal(s.score, score - RUNNER.penalty);
  assert.ok(s.wetSpots.length > wet, "a wet spot to mop");
  assert.ok(runnerActive(s), "still on their back");
  run(s, RUNNER.down + 0.2);
  assert.ok(!runnerActive(s), "and it is over");
  assert.equal(
    incidentCards(s).some((c) => c.id === "runner"),
    false,
  );
  run(s, 30);
  assert.equal(s.runners.length, 0, "gone through a door");
  assert.equal(s.visitors.length, 0);
}

// 4) The whistle, two playing tag, a crew.
{
  const paired = (crew) => {
    for (let seed = 1; seed < 80; seed++) {
      const s = quiet("club", 12, seed, {});
      if (crew) while (s.coaches.length < crew) s.addCoach();
      run(s, 4);
      s.system("runner").start(s);
      if (s.runners.length === 2) return s;
    }
    return null;
  };
  const s = paired();
  assert.ok(s, "two of them, from level " + RUNNER.pairFrom);
  run(s, 3);
  const [a, b] = s.runners.map((r) => s.visitor(r.id));
  assert.ok(gap(a, b) < RUNNER.reach, "the second close behind");
  // (one tag for the two, or they would sit on each other; it says what they are doing, not who they are)
  const kids = s.system("runner"),
    [lead, tail] = a.pair ? [b, a] : [a, b];
  assert.deepEqual([kids.tag(s, lead).icon, kids.tag(s, lead).label], ["🏃", "Running!"]);
  assert.equal(kids.tag(s, tail), null);
  Object.assign(s.coach, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, y: 0 });
  const score = s.score,
    streak = s.streak;
  assert.equal(s.nearestInteraction().kind, "whistle");
  s.interact();
  assert.equal(s.stats.runnersStopped, 2, "one whistle stops both");
  assert.equal(s.score, score + RUNNER.points + RUNNER.second);
  assert.ok(s.streak > streak);
  assert.ok(s.events.some((e) => e.type === "save" && e.kind === "runner"));
  assert.ok(s.events.some((e) => e.type === "whistle"));
  assert.ok(!runnerActive(s) || s.runners.every((r) => r.stage === "skid"));
  assert.equal(kids.tag(s, lead).label, lead.name, "stopped, each has their own again");
  assert.equal(kids.tag(s, tail).label, tail.name);
  run(s, 35);
  assert.equal(s.runners.length, 0);
  assert.equal(s.stats.runnersFell, undefined);
  assert.ok(paired(3), "a crew of three too");
  // (below level 8 one coach gets one at a time)
  for (let seed = 1; seed < 30; seed++) {
    const q = quiet("club", 4, seed);
    run(q, 4);
    q.system("runner").start(q);
    assert.equal(q.runners.length, 1);
  }
}
// The director's limits: three a shift for one coach, four for a crew, never two within 20 s.
for (const [crew, limit] of [
  [1, RUNNER.perShift],
  [2, RUNNER.perShiftCrew],
]) {
  const s = quiet("resort", 6, 5, { duration: 400 });
  while (s.coaches.length < crew) s.addCoach();
  const filler = s.system("runner").filler,
    at = [];
  for (let f = 0; f < 60 * 300; f++) {
    s.tick(1 / 60);
    if (f % 30 === 0 && filler.can(s) && filler.start(s)) at.push(s.arrivalTime);
  }
  assert.equal(at.length, limit, crew + " coaches: " + limit + " a shift");
  for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= RUNNER.gap);
}
// With a kid on the run in view, the next thing is what gets pointed out (app.mjs updateAlert); no two visitors with one name.
{
  const s = quiet("club", 4, 5);
  s.triggerChaos("dog");
  s.triggerChaos("runner");
  assert.equal(s.loudestAlert().kind, "runner");
  assert.ok(s.loudestAlert().away, "pointed out only while out of view");
  assert.notEqual(s.loudestAlert(true)?.kind ?? "none", "runner", "in view: the next one");
  assert.ok(s.loudestAlert(true), "the dog");
  for (let at = 0; at < 12; at++) {
    const list = ["Timmy", "Benji", "Arlo"],
      here = s.visitors.map((v) => v.name);
    assert.ok(!here.includes(s.visitorName(list, at)), "a name nobody here has");
  }
}
// A station set down in a running kid's way (2 January 2027): the kid goes round it, never through, and is back on the way
// after it. With nothing moved the kid is the way's own point, as ever.
{
  let tried = 0;
  for (const [id, venue] of Object.entries(VENUES)) {
    const s = quiet(id, 10, 9);
    forceStep(s, { kind: "runner", at: 0 });
    for (let f = 0; f < 60 * 8 && !s.runners.some((r) => r.stage === "running"); f++) s.tick(1 / 60);
    const r = s.runners.find((q) => q.stage === "running");
    if (!r) continue;
    const v = s.visitor(r.id),
      point = (d) => {
        const { pts, cum } = r.route;
        let i = 0;
        while (i < pts.length - 2 && cum[i + 1] <= d) i++;
        const k = (d - cum[i]) / (cum[i + 1] - cum[i] || 1);
        return {
          x: pts[i].x + (pts[i + 1].x - pts[i].x) * k,
          z: pts[i].z + (pts[i + 1].z - pts[i].z) * k,
        };
      };
    // (the first thing that can be set on the way a second or two ahead)
    let moved = null;
    for (let ahead = 2.5; ahead < 6 && !moved; ahead += 0.5) {
      const p = point(r.s + ahead);
      for (const key of ["chlorine", "mop", "relief", "bin"])
        if (canPlace(s, key, p.x, p.z) && s.moveStation(key, p.x, p.z)) {
          moved = s.venue.boxes[0];
          break;
        }
    }
    if (!moved) continue;
    tried++;
    let off = false;
    for (let f = 0; f < 60 * 5 && r.stage === "running"; f++) {
      const before = { x: v.x, z: v.z };
      s.tick(1 / 60);
      if (r.stage !== "running") break;
      off ||= r.off;
      assert.ok(
        Math.abs(v.x - moved.x) >= moved.hx - 0.05 || Math.abs(v.z - moved.z) >= moved.hz - 0.05,
        `${id}: the kid goes round the station, not through it (${v.x.toFixed(2)}, ${v.z.toFixed(2)})`,
      );
      assert.ok(gap(before, v) < (runnerSpeed(RUNNER.late) * 1.5) / 60 + 1e-6, id + ": no jump");
    }
    assert.ok(off, id + ": stepped off the way to pass it");
    if (r.stage === "running") assert.ok(!r.off && gap(v, point(r.s)) < 0.01, id + ": back on the way");
  }
  assert.ok(tried >= 8, "tried in most pools (" + tried + ")");
}
// The same shift twice runs the same way; the Dev menu's forcing starts one.
{
  const trace = () => {
    const s = quiet("lagoon", 10, 9);
    const force = { kind: "runner", at: 3 };
    for (let f = 0; f < 60 * 9; f++) {
      forceStep(s, force);
      s.tick(1 / 60);
    }
    assert.ok(force.ok, forceBlocker(s, "runner"));
    return s.visitors.map((v) => [v.x, v.z, v.status]);
  };
  assert.deepEqual(trace(), trace());
}
console.log(
  "Runner checks passed: every pool's way round is dry deck and a person on foot can stop the kid; " +
    "the fall leaves a wet spot; one whistle for two; three a shift, never two within " +
    RUNNER.gap +
    " s; fuse " +
    runnerFuse(1) +
    "/" +
    runnerFuse(RUNNER.late) +
    " s.",
);
