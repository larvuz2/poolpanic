// Phase 1, the first ten minutes (19 October 2026): the guided shifts (three since 29 November 2026), a pool's first visit (its card, a little easier), the
// lane choice judged at once, one meaning per key, the main screen without the old map, and a calmer HUD.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PoolSimulation } from "./dist/sim.mjs";
import { VENUES } from "./dist/spatial.mjs";
import { Tutor, LESSONS, FINALE_SECONDS } from "./dist/tutorial.mjs";
import { GAME_NAME_UPPER } from "./dist/name.mjs";
import { runnerActive } from "./dist/incidents/runner.mjs";
import { laneVerdict } from "./dist/guidance.mjs";
import {
  POOLS,
  POOL_IDS,
  POOL_INTROS,
  FIRST_VISIT_EASE,
  TUTORIAL_SECONDS,
  buildShift,
  newWeek,
  normalizeWeekSave,
  finishShift,
  HANDS_FULL,
  INCIDENT_ORDER,
  bandOf,
  LESSON_STEP,
  LESSON_POOL,
  lessonDue,
  guidedDue,
  guidedShift,
  lessonExtras,
  OPENING_STEP,
  openingFor,
  VENUE_INCIDENTS,
  GUIDED,
  passMark,
  FINALE_WEEK,
  SHIFTS_PER_WEEK,
} from "./dist/week.mjs";
import { tick, go } from "./check-helpers.mjs";

const app = readFileSync("dist/app.mjs", "utf8"),
  html = readFileSync("dist/index.html", "utf8"),
  css = readFileSync("dist/style.css", "utf8"),
  weekUi = readFileSync("dist/week-ui.mjs", "utf8");

// 1) A pool's first visit: every pool has its card (one rule, one action); the shift is FIRST_VISIT_EASE levels easier (never
// below the week's band, Phase 2), only when the player has not played that pool, and never for the gentle first minute.
{
  for (const id of POOL_IDS) {
    const intro = POOL_INTROS[id];
    assert.ok(intro && intro.rule.length > 20 && intro.action.length > 10, id + " has its card");
  }
  let eased = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const save = normalizeWeekSave({ v: 2, chapter: 2, known: INCIDENT_ORDER });
    const week = { ...newWeek(save, seed * 97), shift: seed % 6 };
    assert.equal(week.chapter, 2);
    const plain = buildShift(week, null, INCIDENT_ORDER),
      fresh = buildShift(week, null, INCIDENT_ORDER, []),
      known = buildShift(week, null, INCIDENT_ORDER, [plain.pool]);
    assert.equal(plain.firstVisit, false, "no `seen`, no first visit (checks and old replays)");
    assert.equal(known.firstVisit, false);
    assert.equal(known.tier, plain.tier, "a pool already played is played at the drawn level");
    assert.equal(known.intro, null);
    assert.ok(fresh.firstVisit && fresh.intro === POOL_INTROS[fresh.pool], "a new pool shows its card");
    const foot = bandOf(week.chapter)[0];
    assert.ok(fresh.tier >= Math.min(foot, plain.tier) && fresh.tier <= plain.tier, "and is no harder");
    if (plain.tier > foot) {
      assert.equal(
        fresh.tier,
        Math.max(foot, plain.tier - FIRST_VISIT_EASE),
        "a level easier, not below the week's band",
      );
      eased++;
    }
  }
  assert.ok(eased > 5, "some first visits were eased (" + eased + ")");
  // The gentle first minute is never a "first visit".
  const save = normalizeWeekSave({});
  const monday = buildShift(newWeek(save, 7), null, [], []);
  assert.equal(monday.firstVisit, false);
  // The save keeps the pools played and the tutorial flag; a finished shift adds its pool and, if it was the tutorial, sets it.
  const kept = normalizeWeekSave({ v: 2, seen: ["club", "nowhere", "kids", "club"], tutorial: 1 });
  assert.deepEqual(kept.seen, ["club", "kids"]);
  assert.equal(kept.tutorial, true);
  assert.deepEqual(normalizeWeekSave({}).seen, []);
  const s = normalizeWeekSave({});
  s.week = newWeek(s, 11);
  const sh = buildShift(s.week, null, s.known, s.seen);
  finishShift(
    s,
    { ...sh, config: { ...sh.config, tutorial: true } },
    { score: 900, stars: 3, served: 5 },
    {},
  );
  assert.ok(s.seen.includes(sh.pool) && s.tutorial, "played: seen, and the tutorial done");
}

// 2) The guided shifts (three since 29 November 2026, week.mjs GUIDED), played through by a script, all at the Community Pool in a
// pool one lane wide, then two: the first one lane and four beginners (select, lane, a few more, the well done; over as soon as the four have
// gone, three stars); the second two lanes, beginners and Pros (sorted, they pass; mixed, they do not); the third two lanes, fins
// from the station by the line, the guest to a lane, then a cramp, the ring, the dive, the swim, the climb out and the ring back on
// its hook. No VIP, Marco, golden guest, incident or big moment in any of them.
const guided = (kind, shift = kind === 1 ? 0 : kind === 3 ? 1 : LESSON_STEP, seed = 2026) => {
  const save = normalizeWeekSave({ tutorial: kind !== 1, sorting: kind === 2 });
  save.week = { ...newWeek(save, seed), shift };
  assert.equal(guidedDue(save), kind, "guided shift " + kind + " due");
  // (as the game builds it: week-ui's `planned` puts the lesson at the Community Pool with one door, then `guidedShift`)
  const day = buildShift(
    { ...save.week, pools: Array(6).fill(LESSON_POOL), lesson: true },
    "regular",
    INCIDENT_ORDER,
    [],
  );
  return { save, shift: guidedShift(day, kind) };
};
const until = (s, fn, seconds = 30, each = () => {}) => {
  for (let f = 0; f < seconds * 60 && !fn(); f++) {
    tick(s);
    each();
  }
  return fn();
};
for (const kind of [1, 3, 2]) {
  const { shift: sh } = guided(kind);
  const g = GUIDED[kind],
    c = sh.config;
  assert.equal(c.tutorial, kind);
  assert.equal(sh.pool, LESSON_POOL);
  assert.equal(c.venue, "club");
  assert.equal(c.lanes, g.lanes);
  assert.equal(sh.tier, g.tier, "the lesson's own level, whatever the week drew");
  assert.deepEqual(c.arrivals, g.arrivals);
  assert.equal(c.total, g.arrivals.length);
  assert.equal(c.endWhenDone, true);
  assert.equal(c.duration, g.duration);
  assert.deepEqual(c.thresholds, g.thresholds);
  assert.equal(sh.pass, g.passScore ?? passMark(c));
  for (const k of ["vipAt", "star", "golden", "big", "daredevilAt", "opening", "intro"])
    assert.equal(c[k], undefined, k + " in guided shift " + kind);
  assert.deepEqual(c.chaos, []);
  assert.deepEqual(sh.plan.incidents, []);
  assert.deepEqual(sh.plan.fresh, []);
  assert.equal(sh.intro.lesson, g.lesson, "the door says which lesson");
  assert.ok(sh.wishes.length > 0 && sh.wishes.every((w) => !["vips", "saves", "dives"].includes(w.id)));
}
assert.deepEqual(
  GUIDED[1].arrivals.map((a) => a.type),
  ["beginner", "beginner", "beginner", "beginner"],
);
assert.ok(new Set(GUIDED[3].arrivals.map((a) => a.type)).size === 2, "the second: two speeds");
assert.equal(GUIDED[3].sorting, true);
assert.ok(GUIDED[2].lanes === 2 && GUIDED[3].lanes === 2 && GUIDED[1].lanes === 1);
{
  // The first: one lane, four beginners.
  const { shift: sh } = guided(1);
  const s = new PoolSimulation(sh.tier, 4242, { config: sh.config });
  assert.equal(s.lanes.length, 1, "one lane");
  assert.equal(s.venue.id, "club");
  assert.deepEqual(s.venue.lanes, [0]);
  // (a pool one lane wide, the creator's "very thin": its walls 0.2 beyond the lane's ropes, a block at its end, as long as the
  // usual one; the building's own basin kept for the scene to cover, spatial.mjs withLanes)
  assert.equal(s.venue.pool.halfX, 1.8, "a basin one lane wide");
  assert.equal(s.venue.pool.halfZ, VENUES.club.pool.halfZ, "as long as the usual one");
  assert.ok(
    s.venue.blockXs == null && s.venue.obstacles.filter((o) => o.kind === "block").length === 1,
    "one block",
  );
  assert.equal(s.venue.builtBasin.halfX, VENUES.club.pool.halfX, "the building's basin kept for the scene");
  assert.ok(
    s.venue.isDeck(3, 0, 3, 0.3) && !s.venue.isDeck(0.5, 0, 3, 0.3),
    "deck where the big basin's water was",
  );
  s.start();
  const tutor = new Tutor(1);
  const tip = () => tutor.update(s, s.events.splice(0));
  assert.ok(
    until(s, () => tip()?.id === "select"),
    "first: select the waiting swimmer",
  );
  const first = s.people.find((p) => p.status === "queue");
  s.select(first.id);
  assert.equal(tip().id, "lane", "then: a lane");
  assert.equal(tip().text, "Click the lane.");
  assert.ok(s.assign(0), "sent to the lane");
  assert.equal(s.assign(1), false, "there is no second lane");
  assert.ok(
    until(s, () => tip()?.id === "more", 40, tip),
    "then: keep sending them",
  );
  assert.equal(tip().text, "Send each swimmer in as they come.");
  let sent = 1;
  const done = until(
    s,
    () => tutor.finishedAt !== null,
    60,
    () => {
      const q = s.people.find((p) => p.status === "queue");
      if (q && s.select(q.id) !== false && s.assign(0)) sent++;
      tip();
    },
  );
  assert.ok(done && sent >= 3, "three sent: the lessons are done");
  assert.equal(tip()?.id, "finale", "then the well done");
  assert.equal(tip().step, LESSONS.length);
  assert.ok(
    until(
      s,
      () => s.status === "ended",
      60,
      () => {
        const q = s.people.find((p) => p.status === "queue");
        if (q) (s.select(q.id), s.assign(0));
      },
    ),
    "over when the four have gone",
  );
  assert.ok(s.time < 60, "quick: " + s.time.toFixed(1) + " s");
  assert.ok(s.people.length === 4 && s.people.every((p) => p.type === "beginner" && p.status === "gone"));
  assert.ok(!s.people.some((p) => p.finsFirst || p.needsFins), "nobody asks for fins");
  assert.equal(s.wetSpots?.length || 0, 0, "and no wet spot: the first is lanes only");
  assert.equal(s.stats.collisions, 0);
  assert.equal(s.summary().stars, 3, "easy: " + s.score);
  assert.ok(s.score >= sh.pass);
  // Skipping says nothing more.
  const skipping = new Tutor(1);
  skipping.skip();
  assert.equal(skipping.update(s, []), null);
}
{
  // The second: two lanes, two speeds. Sorted they pass, at once or slowly; mixed they do not, nor with the Pros in with the
  // beginners; the tips say so, and so does the verdict over a swimmer sent.
  const { shift: sh } = guided(3);
  {
    // (a pool two lanes wide: 6.8 m across, a block at each lane's end)
    const s = new PoolSimulation(sh.tier, 1, { config: sh.config });
    assert.ok(Math.abs(s.venue.pool.halfX - 3.4) < 1e-9, "a basin two lanes wide");
    assert.deepEqual(
      s.venue.obstacles.filter((o) => o.kind === "block").map((o) => o.x),
      [-1.6, 1.6],
      "a block at each lane's end",
    );
  }
  const play = (lane, { delay = 1.5, seed = 7, tutor = null } = {}) => {
    const s = new PoolSimulation(sh.tier, seed, { config: sh.config });
    s.start();
    const seen = new Map(),
      verdicts = [];
    let n = 0;
    while (s.status === "playing" && s.time < sh.config.duration + 5) {
      tick(s);
      for (const q of s.people.filter((p) => p.status === "queue")) {
        if (!seen.has(q.id)) seen.set(q.id, s.time);
        if (s.time - seen.get(q.id) < delay) continue;
        s.select(q.id);
        const to = lane(q, n);
        verdicts.push(laneVerdict(s, q, to));
        if (s.assign(to)) n++;
      }
      tutor?.update(s, s.events.splice(0));
    }
    return { s, verdicts };
  };
  const sorted = (q) => (q.type === "beginner" ? 0 : 1);
  for (const delay of [1.5, 6, 10]) {
    const { s, verdicts } = play(sorted, { delay });
    assert.equal(s.status, "ended");
    assert.ok(s.time < 75, "quick: " + s.time.toFixed(1) + " s");
    assert.ok(s.score >= sh.pass, "sorted, after " + delay + " s: " + s.score + " ≥ " + sh.pass);
    assert.ok(
      verdicts.every((v) => v.good),
      "and every choice judged good",
    );
  }
  const swapped = play((q) => 1 - sorted(q)).s;
  assert.ok(swapped.score >= sh.pass, "either lane for either speed: " + swapped.score);
  for (const [name, lane] of [
    ["one each in turn", (q, n) => n % 2],
    ["first half, second half", (q, n) => (n < 3 ? 0 : 1)],
    ["all in one lane", () => 0],
  ]) {
    const { s, verdicts } = play(lane);
    assert.ok(s.score < sh.pass, name + ": " + s.score + " < " + sh.pass);
    assert.ok(
      verdicts.some((v) => !v.good),
      name + ": a choice judged bad",
    );
  }
  // (two of different speeds share one line here: a Pro behind a beginner is held up, and the verdict says so for two)
  const probe = new PoolSimulation(sh.tier, 3, { config: sh.config });
  probe.start();
  const slow = probe.spawn({ type: "beginner", sick: false });
  Object.assign(slow, { status: "swim", lane: 0 });
  const pro = probe.spawn({ type: "advanced", sick: false });
  assert.deepEqual(laneVerdict(probe, pro, 0), { good: false, text: "Stuck behind slower swimmers 😬" });
  assert.equal(laneVerdict(probe, pro, 1).text, "Own lane 👍");
  // The tips: two speeds, a Pro to the other lane, keep them sorted, the well done.
  const tutor = new Tutor(3),
    ids = [];
  const { s } = play(sorted, {
    delay: 2,
    tutor: {
      update(sim, events) {
        const t = tutor.update(sim, events);
        if (t && ids[ids.length - 1] !== t.id) ids.push(t.id);
        return t;
      },
    },
  });
  assert.deepEqual(ids, ["speeds", "pro", "sort", "finale"]);
  assert.equal(tutor.lessons.length, 3);
  assert.ok(s.people.length === 6 && s.people.every((p) => p.status === "gone"));
  assert.ok(!s.people.some((p) => p.needsFins || p.problem === "goggles"), "nothing but the lanes");
}
{
  // The third, at the Community Pool with two lanes: the fin station stands a few steps from the waiting line and the MEN's door.
  const { shift: sh } = guided(2);
  const s = new PoolSimulation(sh.tier, 77, { config: sh.config });
  assert.equal(s.venue.id, "club");
  assert.equal(s.lanes.length, 2, "two lanes");
  s.start();
  const rack = s.venue.stations.fins;
  const spots = [0, 1, 2, 3, 4, 5, 6, 7].map((slot) => s.venue.queuePosition(-1, slot));
  const nearest = Math.min(...spots.map((q) => Math.hypot(q.x - rack.x, q.z - rack.z)));
  assert.ok(nearest < 4, "the rack is by the line (" + nearest.toFixed(1) + " m)");
  const tutor = new Tutor(2);
  const tip = () => tutor.update(s, s.events.splice(0));
  const wait = (fn, seconds = 30, each = () => {}) =>
    until(s, fn, seconds, () => {
      tip();
      each();
    });
  const guest = () => s.people.find((p) => p.finsFirst);
  // Send everyone but the fins guest, sorted, so the pool has swimmers in it.
  const sendOthers = () => {
    for (const q of s.people.filter((p) => p.status === "queue" && !p.finsFirst)) {
      s.select(q.id);
      s.assign(q.type === "beginner" ? 0 : 1);
    }
  };
  assert.ok(
    wait(() => tip()?.id === "fins", 40, sendOthers),
    "the guest who wants fins",
  );
  assert.ok(guest().needsFins && guest().problem === "fins" && guest().status === "queue");
  assert.equal(s.people.filter((p) => p.needsFins).length, 1, "only they ask for fins");
  assert.equal(guest().side, -1, "on the rack's side of the line");
  assert.ok(
    Math.hypot(guest().x - rack.x, guest().z - rack.z) < 5,
    "a few steps from the rack (" + Math.hypot(guest().x - rack.x, guest().z - rack.z).toFixed(1) + " m)",
  );
  assert.match(tip().text, new RegExp(guest().name + " needs fins"));
  assert.match(tip().text, /by the line/);
  // Like the life ring's, the fins have a marker with metres (only in this lesson): the rack first, then the guest.
  const finsAlert = () => s.loudestAlert();
  assert.equal(finsAlert()?.kind, "fins");
  assert.equal(finsAlert().label, "Fin rack");
  assert.deepEqual([finsAlert().x, finsAlert().z], [rack.x, rack.z]);
  assert.equal(finsAlert().near, 1, "its metres show from 1 m away");
  // An easy, fast walk: from the guest to the rack in a few seconds.
  go(s, rack.x, rack.z);
  wait(() => s.fetch("fins") || s.coach.carry === "fins", 5);
  assert.equal(s.coach.carry, "fins");
  assert.match(tip().text, /Walk up to/);
  assert.equal(finsAlert().label, guest().name, "with the fins, the marker is on the guest");
  const t1 = s.time;
  for (let k = 0; k < 6 && !guest().hasFins; k++) {
    const point = s.servicePoint(guest());
    go(s, point.x, point.z);
    wait(() => s.deliver(guest().id) || guest().hasFins, 3);
  }
  assert.ok(guest().hasFins, "fins handed over");
  assert.ok(s.time - t1 < 6, "the guest is a few steps from the rack (" + (s.time - t1).toFixed(1) + " s)");
  assert.equal(tip().id, "fins-lane");
  assert.notEqual(finsAlert()?.kind, "fins", "handed over: no fins marker");
  s.select(guest().id);
  assert.ok(s.assign(0), "the fins guest sent to the beginners' lane");
  tip();
  assert.equal(s.lessonsDone(), false, "the cramp is still to come");
  // Then the cramp: the swimmer longest in the water, a few seconds later.
  assert.ok(
    wait(() => tip()?.id === "ring", 30, sendOthers),
    "a cramp: fetch a ring",
  );
  assert.equal(s.rescue.kind, "cramp");
  assert.equal(s.rescue.victim, s.lessonCramp);
  assert.match(tip().text, /has a cramp/);
  const p = s.get(s.rescue.victim);
  // The ring from the wall, then the edge: the coach dives in by himself.
  go(s, -6.6, -13.7);
  go(s, -4, -14.5);
  assert.ok(s.interact());
  assert.equal(s.coach.carry, "lifering");
  assert.equal(tip().id, "dive");
  go(s, -4, -10.5);
  go(s, -7.2, -10.5);
  go(s, -7.2, 0);
  s.setMovement(1, 0);
  for (let f = 0; f < 120 && !s.coach.waterTransition; f++) s.tick(1 / 60);
  s.clearInput();
  assert.ok(
    wait(() => tip()?.id === "swim", 3),
    "in the water: swim to them",
  );
  tick(s, 40);
  assert.ok(
    wait(
      () => s.rescue?.stage !== "stranded",
      15,
      () => {
        const dx = p.x - s.coach.x,
          dz = p.z - s.coach.z,
          d = Math.hypot(dx, dz) || 1;
        s.setMovement(dx / d, dz / d);
      },
    ),
    "swum to them: they grab the ring",
  );
  s.clearInput();
  assert.equal(tip().id, "climb", "then climb out");
  s.setMovement(-1, 0);
  for (let f = 0; f < 400 && (s.coach.swimming || s.coach.waterTransition); f++) s.tick(1 / 60);
  s.clearInput();
  assert.ok(!s.coach.swimming && !s.coach.waterTransition, "out of the water");
  assert.ok(
    wait(() => !s.rescue, 60, sendOthers),
    "the swimmer is safe on the deck",
  );
  const ring = s.lifeRings.find((r) => r.state !== "wall");
  assert.notEqual(tip()?.id, "hang", "(not while the swimmer still holds the ring)");
  // The first runner (25 December 2026): the tip says the game's name, and the whistle stops the kid.
  assert.ok(
    wait(() => tip()?.id === "runner", 12, sendOthers),
    "then somebody is running",
  );
  assert.match(tip().text, new RegExp(GAME_NAME_UPPER));
  assert.ok(wait(() => s.runners[0]?.stage === "running", 6, sendOthers));
  const kid = s.visitors.find((v) => v.kind === "runner");
  Object.assign(s.coach, { x: kid.x + 1.2, z: kid.z, vx: 0, vz: 0 });
  assert.ok(s.interact(), "the whistle");
  assert.equal(s.stats.runnersStopped, 1);
  assert.ok(
    wait(() => ring.state === "deck", 30, sendOthers),
    "on the bench, they let go of it",
  );
  assert.equal(tip().id, "hang", "then: the ring back on its hook");
  const ringAlert = s.loudestAlert();
  assert.deepEqual(
    [ringAlert?.kind, ringAlert?.label, ringAlert?.x, ringAlert?.z, ringAlert?.near],
    ["ring", "Life ring", ring.x, ring.z, 1],
    "the marker, with its metres, is on the ring",
  );
  assert.match(tip().text, /Pick up the life ring by the bench/);
  go(s, ring.x, ring.z);
  assert.ok(s.interact());
  assert.equal(s.coach.carry, "lifering");
  // (2 January 2027, hands.mjs: nothing has to go back to its hook: the tip teaches the throw, and no hook is pointed at)
  assert.match(tip().text, /Throw the ring anywhere: press X/);
  assert.notEqual(s.loudestAlert()?.label, "Its hook");
  assert.ok(s.throwItem());
  wait(() => s.flying.length === 0, 5);
  assert.equal(ring.state, "deck");
  wait(() => tip()?.id === "finale", 5);
  assert.equal(tip()?.id, "finale", "then the well done");
  assert.match(tip().text, /real lifeguard/);
  assert.ok(s.lessonsDone() && s.summary().lessons, "the lessons done: the summary says so");
  tick(s, (FINALE_SECONDS + 1) * 60);
  assert.equal(tip(), null, "and then nothing more");
  assert.ok(
    wait(() => s.status === "ended", 120, sendOthers),
    "over once everyone has gone",
  );
  assert.deepEqual(s.met, ["runner"], "nothing but the runner in it");
  assert.ok(s.score >= sh.pass, "passed: " + s.score + " ≥ " + sh.pass);
  // Everyone gone, the swimmer saved, the ring still on the deck: the shift is over and the lesson done (hanging it up is a
  // tip, not a condition, 25 December 2026). Not saved, it is not done, and comes back once.
  const left = (saved) => {
    const z = new PoolSimulation(sh.tier, 77, { config: sh.config });
    z.lessonRunnerCame = true; // (been and gone)
    z.start();
    until(z, () => z.nextArrival >= z.schedule.length, 60);
    for (const q of z.people) Object.assign(q, { status: "gone", problem: null, path: [] });
    z.rescue = null;
    z.lessonCrampDone = saved || undefined;
    Object.assign(z.lifeRings[0], { state: "deck", x: -7.6, z: 0 });
    tick(z, 2);
    return z;
  };
  assert.equal(left(true).status, "ended", "nobody waits for the ring");
  assert.ok(left(true).summary().lessons, "and the lesson is done");
  assert.ok(!left(false).summary().lessons, "nobody saved: it comes back");
  // Outside the lessons a guest who asks for fins has no marker of the kind.
  const later = new PoolSimulation(6, 2, {});
  later.start();
  let finsMarked = false,
    finsAsked = false;
  for (let f = 0; f < 40 * 60; f++) {
    tick(later);
    finsAsked ||= later.people.some((p) => p.finsFirst && p.status === "queue");
    finsMarked ||= later.loudestAlert()?.kind === "fins";
  }
  assert.ok(finsAsked, "(a guest asked for fins first)");
  assert.ok(!finsMarked, "no fins marker in a shift that is not the lesson");
  assert.match(app, /far > \(a\.near \?\? 4\)/, "the alert's metres: from `near` m, else 4");
}
// The third lesson for somebody who does not know what to do (25 December 2026, a tester's 125 s of nothing): nobody fetches the swimmer,
// so they get to the edge alone after a while and the lesson goes on, to be played once more; a ring carried back out of the water
// has its tip again, and turning back to the edge dives in again; the last tip gives way to the well done.
{
  const lesson = () => {
    const { shift: sh } = guided(2),
      s = new PoolSimulation(sh.tier, 77, { config: sh.config }),
      tutor = new Tutor(2),
      said = [];
    s.start();
    // (whoever waits is sent, the fins guest has their fins: only the cramp is left to the test)
    const each = () => {
      for (const p of s.people)
        if (p.status === "queue" && !s.rescue) {
          if (p.finsFirst) Object.assign(p, { hasFins: true, problem: null });
          s.select(p.id);
          s.assign(p.type === "beginner" ? 0 : 1);
        }
      const tip = tutor.update(s, s.events.splice(0));
      if (tip && said.at(-1) !== tip.id) said.push(tip.id);
      return tip;
    };
    assert.ok(
      until(s, () => s.rescue?.stage === "stranded", 60, each),
      "the lesson's cramp",
    );
    return { s, each, said, from: s.time };
  };
  {
    const { s, each, said, from } = lesson();
    assert.ok(
      until(s, () => s.rescue?.stage !== "stranded", 60, each),
      "nobody comes: out alone",
    );
    assert.ok(s.time - from > 30 && s.time - from < 50, `after ${(s.time - from).toFixed(0)} s, not 125`);
    until(s, () => s.status === "ended", 150, each);
    assert.equal(s.status, "ended", "and the lesson ends");
    assert.ok((s.met || []).includes("runner"), "with its runner");
    assert.equal(s.stats.lost, 0, "nobody lost for it");
    assert.equal(s.summary().lessons, false, "not done: played once more");
    assert.ok(s.summary().stars <= 2, "nor three stars");
    assert.ok(!said.includes("finale"), "and no well done");
  }
  {
    const { s, each } = lesson(),
      c = s.coach,
      P = s.venue.pool,
      ring = s.lifeRings[0];
    Object.assign(ring, { state: "coach" });
    Object.assign(c, { carry: "lifering", carryOwner: 0, x: P.climbOutX, z: 0, y: 0 });
    s.setMovement(-1, 0);
    assert.ok(
      until(s, () => c.swimming, 5, each),
      "the edge with a ring: he dives",
    );
    s.setMovement(1, 0);
    assert.ok(
      until(s, () => !c.swimming && !c.waterTransition, 8, each),
      "and climbs back out with it",
    );
    s.setMovement(0, 0);
    tick(s, 20);
    assert.equal(each()?.id, "dive", "the tip is back: the ring is in his hands, the swimmer still there");
    s.setMovement(-1, 0);
    assert.ok(
      until(s, () => c.swimming, 4, each),
      "turning back to the water dives again",
    );
    assert.equal(each()?.id, "swim");
  }
}
// The lessons' runner (25 December 2026; incidents/runner.mjs): in the third
// lesson after the rescue, and the lesson is not over before the runner has been and gone; in a rematch in the middle, before
// the cramp. The tip names it.
{
  // The third lesson, first go: driven by hand (nobody rescues here).
  {
    const { shift: sh } = guided(2);
    const s = new PoolSimulation(sh.tier, 77, { config: sh.config });
    s.start();
    until(s, () => s.nextArrival >= s.schedule.length, 60);
    for (const q of s.people) Object.assign(q, { status: "gone", problem: null, path: [] });
    s.rescue = null;
    assert.equal(s.lessonRunnerDue(), false, "no runner before the rescue");
    s.lessonCrampDone = true;
    tick(s, 2);
    assert.equal(s.status, "playing", "empty and saved, the runner still to come: not over");
    tick(s, 150);
    assert.ok(runnerActive(s), "then the runner");
    assert.ok((s.met || []).includes("runner"));
    const tutor = new Tutor(2);
    tutor.seen.rescued = true;
    assert.match(tutor.update(s, []).text, new RegExp(GAME_NAME_UPPER), "and the tip says the game's name");
    assert.equal(s.status, "playing");
    assert.ok(
      until(s, () => s.status === "ended", 25),
      "been and gone, stopped or not: over",
    );
    for (const id of ["fins", "fins-lane", "climb"]) tutor.done.add(id); // (nobody played them here)
    assert.equal(tutor.update(s, [])?.id, "finale", "the whistle learnt, the well done, the ring or no ring");
    assert.ok(tutor.done.has("runner") && tutor.done.has("hang"));
  }
  // The third lesson's rematch is another shift: another order of guests, its line at the door, the runner in the middle and
  // the cramp after it.
  {
    const { shift } = guided(2),
      sh = guidedShift(shift, 2, { rematch: true });
    assert.equal(sh.config.rematch, true);
    assert.notDeepEqual(
      sh.config.arrivals.map((a) => a.type),
      shift.config.arrivals.map((a) => a.type),
      "another order",
    );
    assert.equal(sh.config.arrivals.length, shift.config.arrivals.length);
    assert.notEqual(sh.intro.action, shift.intro.action, "and says so");
    const s = new PoolSimulation(sh.tier, 5, { config: sh.config });
    let cramp, came, gone;
    s.start();
    until(
      s,
      () => s.status === "ended",
      150,
      () => {
        // (everyone sent to their lane at once, the fins guest handed their fins)
        for (const q of s.people.filter((x) => x.status === "queue" && s.time > 1)) {
          if (q.finsFirst) Object.assign(q, { hasFins: true, problem: null });
          s.select(q.id);
          s.assign(q.type === "beginner" ? 0 : 1);
        }
        if (runnerActive(s)) came ??= s.time;
        else if (came) gone ??= s.time;
        if (s.lessonCramp !== undefined) cramp ??= s.time;
      },
    );
    assert.ok(came > 5 && came < 45, "the runner halfway: " + came);
    assert.ok(cramp >= gone, "the cramp waits for the runner: " + cramp + " after " + gone);
  }
  // Lessons 1 and 2 have no second go of their own.
  for (const kind of [1, 3])
    assert.equal(guidedShift(guided(kind).shift, kind, { rematch: true }).config.rematch, undefined);
  // The third, for a player who did not pass the second: how to sort, said once, before the fins.
  {
    const { shift } = guided(2),
      sh = guidedShift(shift, 2, { reminder: true });
    assert.equal(sh.config.sortingReminder, true);
    const s = new PoolSimulation(sh.tier, 3, { config: sh.config });
    s.start();
    const tutor = new Tutor(2, true),
      tip = () => tutor.update(s, s.events.splice(0));
    assert.ok(until(s, () => tip()?.id === "sorted-again", 40, tip));
    assert.match(tip().text, /beginners in one.*Pros in the other/);
    const q = s.people.find((x) => x.status === "queue");
    s.select(q.id);
    s.assign(0);
    tip();
    assert.ok(tutor.done.has("sorted-again"), "once");
    assert.ok(!new Tutor(2).lessons.some((l) => l.id === "sorted-again"), "nobody else hears it");
  }
}
{
  // In the week: the first shift of a first run is the first lesson; from the second, the second until it is passed; then the
  // third until it is done (or skipped); the finale Saturday and the overtime never; a veteran's Monday is no lesson.
  const save = normalizeWeekSave({});
  save.week = newWeek(save, 31);
  assert.equal(guidedDue(save), 1, "the run's first shift");
  assert.equal(lessonDue(save), false);
  assert.equal(guidedDue({ ...save, week: { ...save.week, veteran: true } }), 0, "not a veteran's Monday");
  save.week.shift = 1;
  assert.equal(guidedDue(save), 0, "(the first lesson is the first shift's only)");
  const { shift: one } = guided(1);
  finishShift(save, one, { score: 900, stars: 3, served: 4 }, {});
  assert.ok(save.tutorial && !save.sorting && !save.lesson2, "the first done");
  assert.equal(guidedDue(save), 3, "then the second");
  const { shift: two } = guided(3);
  finishShift(save, two, { score: two.pass - 50, stars: 0, served: 6 }, {});
  assert.equal(save.sorting, true, "not passed: it does not come back");
  assert.equal(save.sortingMissed, true);
  save.week.shift = LESSON_STEP;
  assert.equal(guidedDue(save), 2, "the next day is the third");
  assert.equal(lessonDue(save), true);
  assert.deepEqual(lessonExtras(save, 2), { rematch: false, reminder: true }, "which says it again");
  const { shift: three } = guided(2);
  finishShift(save, three, { score: 10, stars: 0, lessons: false }, {});
  assert.equal(save.lesson2, false, "nobody saved: it comes back");
  assert.deepEqual(lessonExtras(save, 2), { rematch: true, reminder: false }, "once, the reminder said");
  save.week.shift = 3;
  assert.equal(guidedDue(save), 2);
  finishShift(save, guidedShift(three, 2, { rematch: true }), { score: 10, stars: 0, lessons: false }, {});
  assert.equal(save.lesson2, true, "twice is enough: never again");
  assert.equal(guidedDue(save), 0, "and the game goes on as it is");
  // (saved the first time: never again, whatever the score)
  const saved = normalizeWeekSave({ tutorial: true, sorting: true });
  saved.week = { ...newWeek(saved, 5), shift: LESSON_STEP };
  finishShift(saved, three, { score: 10, stars: 0, lessons: true }, {});
  assert.equal(saved.lesson2, true);
  const kept = normalizeWeekSave({ tutorial: 1, sorting: 1, lesson2: 1, sortingMissed: 1, lesson2Missed: 1 });
  assert.ok(kept.tutorial && kept.sorting && kept.lesson2, "the save keeps them");
  assert.ok(kept.sortingMissed && kept.lesson2Missed, "and the missed goes");
  const older = normalizeWeekSave({ tutorial: true });
  assert.ok(!older.sortingMissed && !older.lesson2Missed, "a save from before has missed none");
  // (the second passed on the second shift: the third on the third, never sooner)
  const early = normalizeWeekSave({ tutorial: true, sorting: true });
  early.week = { ...newWeek(early, 8), shift: 1 };
  assert.equal(guidedDue(early), 0);
  early.week.shift = LESSON_STEP;
  assert.equal(guidedDue(early), 2);
  // (a player who did the old lessons has nothing more to do)
  const old = normalizeWeekSave({ tutorial: true, lesson2: true });
  old.week = { ...newWeek(old, 9), shift: 1 };
  assert.equal(guidedDue(old), 0);
  const finale = normalizeWeekSave({ tutorial: true });
  finale.week = { ...newWeek(finale, 5), chapter: FINALE_WEEK, shift: SHIFTS_PER_WEEK - 1 };
  assert.equal(guidedDue(finale), 0, "never on the finale Saturday");
  assert.equal(
    guidedDue({ ...finale, week: { ...finale.week, shift: 2, overtime: true } }),
    0,
    "nor the overtime",
  );
  assert.equal(TUTORIAL_SECONDS, GUIDED[1].duration);
  assert.match(
    weekUi,
    /guided = w === save\.week \? guidedDue\(save\) : 0;\s*return guided \? guidedShift\(sh, guided, lessonExtras\(save, guided\)\) : sh;/,
  );
  assert.match(weekUi, /shift = build\(save\.week, cardId\);/);
  assert.match(
    weekUi,
    /shift = build\(w, null\);[\s\S]{0,200}options = cards\.map\(\(c\) => build\(w, c\.id\)\);/,
  );
  assert.match(
    weekUi,
    /lesson = w === save\.week && guidedDue\(save\) > 0;\s*if \(lesson\) pools\[w\.shift\] = LESSON_POOL/,
  );
  assert.match(
    weekUi,
    /if \(kind === 2\) save\.lesson2 = true;\s*else if \(kind === 3\) save\.sorting = true;\s*else save\.tutorial = true;/,
  );
  assert.match(weekUi, /`Lesson \$\{sh\.intro\.lesson\} of 3 · \$\{sh\.intro\.action\}`/);
  assert.match(
    app,
    /tutor = sim\.config\.tutorial \? new Tutor\(sim\.config\.tutorial, sim\.config\.sortingReminder\) : null/,
  );
  assert.match(app, /if \(tutor\) renderTutor\(tutor\.update\(sim, batch\)\)/);
  for (const id of ["tutor", "tutor-step", "tutor-text", "tutor-skip"])
    assert.ok(html.includes(`id="${id}"`), id);
  // (a shift recorded before: the old first lesson in the three-lane pool, its swimmers drawn as they were)
  const before = new PoolSimulation(1, 5, {
    config: { ...one.config, lanes: undefined, arrivals: undefined },
  });
  assert.equal(before.lanes.length, 3, "no `lanes`: the club's three");
  assert.equal(before.venue, VENUES.club);
}

// 2b) The opening (25 December 2026): a new player's first twelve shifts, built and finished one after the other (every planned
// incident met, two stars), add something every shift. With the weeks drawn from the seed below:
//
//    1 Mon W1  Community Pool  lesson 1: one lane                  90 s
//    2 Tue     Community Pool  lesson 2: two speeds               120 s
//    3 Wed     Community Pool  lesson 3: fins, a cramp, a runner  150 s
//    4 Thu     Sunset Lagoon   level 3   90 s   new: the loose dog
//    5 Fri     Aqua Disco      level 4  120 s   new: the fish kid and Carl  (+ one they know)
//    6 Sat     Kids Pool       level 5  120 s   new: the power cut and Karen  (+ one they know): all five met
//    7 Mon W2  Wave Pool       level 4  120 s   three incidents
//    8 Tue     Lazy River      level 4  120 s   three
//    9 Wed     Aquatic Centre  level 4  120 s   four (a crossover)
//   10 Thu     Splash Park     level 5  120 s   three
//   11 Fri     Hot Springs     level 7  135 s   three
//   12 Sat     Senior Aqua Fit level 7  135 s   three
//
// A player who misses lesson 2 goes on to lesson 3, which says the sorting again; one who never saves the swimmer plays lesson 3
// once more (four days at the Community Pool at the very most), then the opening from its first row, in whatever week that is.
{
  const run = (fails, shifts = 12, seed = 777) => {
    const save = normalizeWeekSave({});
    const rows = [];
    for (let n = 0; n < shifts; n++) {
      if (!save.week) save.week = newWeek(save, seed + save.chapter * 31);
      const kind = guidedDue(save);
      let sh = buildShift(
        kind ? { ...save.week, pools: Array(6).fill(LESSON_POOL), lesson: true } : { ...save.week },
        null,
        save.known,
        save.seen,
      );
      if (kind) sh = guidedShift(sh, kind, lessonExtras(save, kind));
      const c = sh.config;
      rows.push({ kind, sh, c, chapter: save.week.chapter, known: [...save.known] });
      const missed = fails && (kind === 2 || kind === 3);
      finishShift(
        save,
        sh,
        {
          score: kind === 3 && missed ? 0 : c.thresholds[kind ? 1 : 2],
          stars: kind === 3 && missed ? 0 : kind ? 2 : 3, // (three in a real one, so no week ends in an overtime shift here)
          served: 8,
          met: sh.plan.incidents,
          lessons: !(kind === 2 && missed),
        },
        {},
      );
    }
    return { rows, save };
  };
  // (what each shift is the first to bring, and the shift by which all five have been met)
  const layers = (rows) =>
    rows.filter((r) => !r.kind && r.sh.plan.fresh.length).map((r) => r.sh.plan.fresh.sort().join());
  const all = (rows) =>
    rows.findIndex((r) => new Set([...r.known, ...(r.sh.plan.fresh || [])]).size === 5) + 1;
  const [a, b, c, d, e] = INCIDENT_ORDER,
    ORDER = [[a], [b, c].sort(), [d, e].sort()].map((x) => x.join());
  for (const seed of [777, 1, 99, 4242, 31337]) {
    const { rows } = run(false, 12, seed);
    assert.deepEqual(
      rows.slice(0, 3).map((r) => r.kind),
      [1, 3, 2],
    );
    assert.ok(rows.slice(3).every((r) => !r.kind));
    assert.deepEqual(layers(rows), ORDER, "the layers, in INCIDENT_ORDER");
    assert.equal(all(rows), 6, "all five met by Saturday");
    assert.deepEqual(
      rows.slice(3, 6).map((r) => r.sh.tier),
      [3, 4, 5],
    );
    assert.equal(rows[3].sh.plan.incidents.length, 1, "the fourth: the first alone");
    // (and what else is new waits its turn, `later`: the fourth shift has the new pool, the dog and the wet floor, no big moment, VIPs,
    // tummy ache, high tens or nerves; the fifth all but the last two; from the sixth everything)
    const has = (r) => [!!r.c.big, (r.c.vipAt || []).length > 0, r.c.sickRate !== 0, r.c.fun?.asks !== false];
    assert.deepEqual(has(rows[3]), [false, false, false, false]);
    assert.deepEqual(has(rows[4]), [true, true, true, false]);
    for (const r of rows.slice(5)) assert.deepEqual(has(r), [true, true, true, true]);
    for (const r of rows.slice(3)) {
      const n = r.sh.plan.chaos.length;
      assert.ok(r.c.duration >= 90, "no 60-second shift after the lessons");
      assert.equal(new Set(r.sh.plan.chaos.map((x) => x.kinds[0])).size, n, "no kind twice");
      // (one fewer at the Lazy River in a long shift: every guest there is a walk for the coach already)
      const least = r.c.duration >= 120 && !HANDS_FULL.includes(r.c.venue) ? 3 : 2;
      if (r !== rows[3]) assert.ok(n >= least && n <= 4, "incidents: " + n);
    }
  }
  // The second not passed, the swimmer never saved: the Community Pool four days, then the opening; all five met in week 2.
  {
    const { rows } = run(true, 9);
    assert.deepEqual(
      rows.map((r) => r.kind),
      [1, 3, 2, 2, 0, 0, 0, 0, 0],
    );
    assert.deepEqual(
      rows.map((r) => !!r.c.rematch),
      [false, false, false, true, false, false, false, false, false],
    );
    assert.deepEqual(
      rows.map((r) => !!r.c.sortingReminder),
      [false, false, true, false, false, false, false, false, false],
    );
    assert.deepEqual(layers(rows), ORDER);
    assert.equal(all(rows), 7);
  }
  // A new player who loses week 1 carries on where they were: by what is known, not by the day or the run.
  {
    const save = normalizeWeekSave({ tutorial: true, sorting: true, lesson2: true, known: [a], runs: 1 });
    save.week = newWeek(save, 11);
    assert.equal(save.week.returning, true);
    const monday = buildShift(save.week, null, save.known, save.seen);
    assert.deepEqual([...monday.plan.fresh].sort(), [b, c].sort(), "the next two, on a returning Monday");
    assert.equal(monday.tier, 4);
  }
  // A pool that leaves one out takes the next; the gentle minute, free play and a coach who knows all five have no layer.
  const week = (over) => ({ ...newWeek(normalizeWeekSave({}), 3), shift: OPENING_STEP, ...over });
  assert.deepEqual(
    openingFor(week(), [], "dive").news,
    ["outage"],
    "no dog, fish kid nor cannonball at the Jumping Pool",
  );
  assert.deepEqual(openingFor(week(), [a, b, c, d], "club").news, [e]);
  assert.equal(openingFor(week({ shift: 0 }), [], "club"), null, "the gentle minute");
  assert.ok(openingFor(week({ chapter: 2, shift: 0, veteran: true }), [a], "club"));
  assert.equal(openingFor(week({ tier: 8 }), [], "club"), null, "free play");
  assert.equal(openingFor(week(), [...INCIDENT_ORDER], "club"), null);
}

// 3) The lane choice judged the moment a swimmer is sent: own lane, a good match, sharing, a mix that will jam, aqua in the way;
// nothing in a pool without lap lanes.
{
  const s = new PoolSimulation(5, 3);
  s.start();
  const put = (type, lane, status = "swim") => {
    const p = s.spawn({ type, sick: false });
    Object.assign(p, { status, lane });
    return p;
  };
  const pro = put("advanced", null, "queue");
  assert.deepEqual(laneVerdict(s, pro, 0), { good: true, text: "Own lane 👍" });
  put("advanced", 0);
  assert.equal(laneVerdict(s, pro, 0).text, "Good match 👍");
  put("beginner", 1);
  assert.equal(laneVerdict(s, pro, 1).text, "Sharing 👍", "two to a lane split it");
  put("beginner", 1);
  assert.deepEqual(laneVerdict(s, pro, 1), { good: false, text: "Stuck behind slower swimmers 😬" });
  put("aqua", 2);
  assert.equal(laneVerdict(s, pro, 2).good, false, "aqua in the way");
  const slow = put("beginner", null, "queue");
  put("advanced", 0);
  assert.equal(laneVerdict(s, slow, 0).text, "Too slow for this lane 😬");
  const kids = new PoolSimulation(5, 3, { venue: "kids" });
  kids.start();
  assert.equal(laneVerdict(kids, kids.spawn({ type: "child" }), 0), null, "no verdict without lap lanes");
  assert.match(app, /verdict = e\.verdict \|\| laneVerdict\(sim, sent, e\.lane\)/);
}

// 4) One meaning per key: the numbers only send someone to a place; the wave machine is Z, the bar B; the texts say so.
{
  assert.match(app, /key === "z" && sim\.venue\.waves\) sim\.toggleWaves\(\)/);
  assert.match(app, /key === "b" && \(sim\.venue\.roof \|\| sim\.venue\.cruise\)\) sim\.fetch\("bar"\)/);
  assert.ok(!/sim\.venue\.waves && key === "1"/.test(app) && !/sim\.venue\.roof && key === "1"/.test(app));
  assert.ok(!/sim\.venue\.cruise && key === "3"/.test(app));
  // (no sentence says it since 13 November 2026: the chip that is left of the lane bar wears its key)
  assert.match(app, /chip\("waves-btn", 'data-lane="waves"', "🌊", "Z"/);
  assert.match(app, /chip\("bar-btn", 'data-lane="bar" hidden', "🍹", "B"/);
  assert.ok(!/1 stops|press 1 to start|press " \+ \(sim\.venue\.cruise/.test(app));
}

// 5) The main screen: the week over the menu's 3D stage (title-check.mjs; a plain backdrop behind it when the stage
// cannot load), a line saying what you do (the tip line's first words for a new player), and the old level map only in free play.
{
  assert.ok(html.includes('id="menu-art"') && html.includes('class="wk-pitch"'));
  assert.match(readFileSync("dist/app.mjs", "utf8"), /querySelector\(".wk-pitch"\)\.textContent/);
  assert.match(css, /body\.menu:not\(\.freeplay\) #map \{\s*display: none;/);
  // (Never the old menu's picture behind it, 2 November 2026: the 3D stage, or a plain backdrop when it cannot load.)
  assert.doesNotMatch(css, /url\("assets\/story\/coach-pool\.webp"\)/);
  // One card is no choice: a plain start button.
  assert.match(weekUi, /single = cards\.length === 1/);
  assert.match(weekUi, /Start the shift ▶/);
  // The day's screen is the pool, the points to pass and Start (5 December 2026): no wishes, gear, build, days or door picking.
  assert.match(weekUi, /const cards = PICK_A_DOOR \? shift\.cards : shift\.cards\.slice\(0, 1\)/);
  for (const gone of ["wd-wishes", "wd-gear", "wd-perks", "wd-days", "wd-pace", "wd-count"])
    assert.ok(!html.includes(`id="${gone}"`), gone + " is off the day's screen");
  for (const id of ["wd-pool", "wd-pass", "wd-art", "wd-new", "wd-intro", "wd-rule", "wd-cards-note"])
    assert.ok(html.includes(`id="${id}"`), id);
}

// 6) A calmer HUD: tools that are not needed now are not on screen; happy swimmers wear quiet tags; the deck heading and the
// status line are readable on any floor.
{
  assert.match(
    app,
    /putFlag\(\$\("relief"\), "hidden", !holding\("relief"\) && !sim\.people\.some\(\(p\) => p\.problem === "eyes"\)\)/,
  );
  // (2 January 2027, hands.mjs: only for what a swimmer left: what a coach threw lights nothing)
  assert.match(app, /putFlag\(\$\("clean"\), "hidden", !swimmersLeft\(\)/);
  assert.match(app, /putFlag\(\$\("mop"\), "hidden", !wet && !holding\("mop"\)\)/);
  assert.match(app, /b\.classList\.toggle\(\s*"quiet"/);
  assert.match(css, /\.bubble\.quiet \{/);
  assert.match(css, /\.pool-status > div \{\s*background: #fff4cfe8/);
  assert.ok(POOLS.club && POOL_IDS.length === Object.keys(POOL_INTROS).length);
  // (The HUD's writes go through putFlag since 13 November 2026: only what changed is written to the page, perf-check.mjs.)
  // Less UI (5 November 2026): the Water Check and the chlorine only when the water is a problem, the fins when a guest asks, the
  // hand only when it holds something, the panel only with something in it; no Interact button; the status box only with news;
  // the floor's station names only near the coach; nothing over the coach when it has nothing to say.
  assert.match(
    app,
    /const waterTrouble =\s*sim\.contamination > 30 \|\| sim\.chlorine > 75 \|\| !!sim\.cleanup \|\| sim\.closed > 0 \|\| holding\("chlorine"\)/,
  );
  assert.match(
    app,
    /putFlag\(\$\("water-check"\), "hidden", !waterTrouble\);\s*putFlag\(\$\("chlorine"\), "hidden", !waterTrouble\);/,
  );
  assert.match(app, /putFlag\(\$\("fins"\), "hidden", !gearWanted\)/);
  // (2 January 2027, hands.mjs: the chip shows only with a thing in the hands)
  assert.match(app, /putFlag\(\$\("coach-state"\), "hidden", !sim\.coach\.carry \|\|/);
  assert.match(app, /\["water-check", "care-actions", "coach-state"\]\.every\(\(id\) => \$\(id\)\.hidden\)/);
  assert.match(html, /<button id="assist"[^>]*hidden>/);
  // (no status box at all since 13 November 2026: an incident is a sticker in the column on the left, stickers-check.mjs)
  assert.ok(!html.includes('id="pool-status-box"') && html.includes('id="stickers"'));
  assert.match(app, /data\.z - sim\.coach\.z\) > STATION_LABEL_NEAR/);
  assert.match(app, /if \(!firstPerson\)\s*putFlag\(\s*prompt,\s*"hidden",\s*!near && !c\.busy/);
  // The HUD the Overcooked way (5 November 2026): no scoreboard and no ⚙ over the pool in a shift; the Splash Coins at the bottom
  // left (a coin icon, the streak's multiplier under them, a small green +N or red −N on a change), the time at the bottom right
  // (a stopwatch icon, a bar, the pause button); the venue, the pass mark and the star targets in the pause menu.
  assert.ok(!html.includes('id="scoreboard"'), "no scoreboard");
  for (const id of [
    "hud-coins",
    "coins",
    "coins-sub",
    "coin-pops",
    "hud-clock",
    "clock",
    "clock-fill",
    "pause-btn",
  ])
    assert.ok(html.includes(`id="${id}"`), id);
  assert.ok(html.includes('src="assets/hud/coin.webp"') && html.includes('src="assets/hud/stopwatch.webp"'));
  for (const f of ["coin", "stopwatch"])
    assert.ok(readFileSync(`dist/assets/hud/${f}.webp`).length < 40000, f);
  assert.match(css, /body:not\(\.menu\) \.top-actions #settings,/);
  assert.match(css, /\.hud-coins \{\s*left: var\(--edge\);/);
  assert.match(css, /\.hud-clock \{\s*right: var\(--edge\);/);
  assert.match(app, /streakNow\.mult > 1 \? "STREAK ×" \+ streakNow\.mult : "SPLASH COINS"/);
  assert.match(app, /pop\.className = "coin-pop " \+ \(up \? "good" : "bad"\)/);
  assert.match(css, /\.coin-pop\.good \{/);
  assert.match(css, /\.coin-pop\.bad \{/);
  assert.match(app, /\$\("pause-btn"\)\.onclick = openMenu/);
  assert.match(app, /function fillPauseShift\(\)/);
  assert.match(
    app,
    /sim\.config\.thresholds\.map\(\(at, i\) => \(\{ label: "★"\.repeat\(i \+ 1\), at \}\)\)/,
  );
  // Every guest out wears a tag, in every pool (2 January 2027, the creator: "people need to know the intention of every
  // swimmer"): the content ones the small calm icon, which keeps the pool in view as the tags-only-where-they-help rule of
  // 5 November did. What each says is intent.mjs's (intent-check.mjs).
  assert.match(app, /const intent = intentOf\(sim, p, tagIntent\),/);
  assert.match(app, /quiet = tone === "calm" && !selected && !guided/);
  // A zone or a spring with nobody selected takes the guest who has waited longest; not the Kids Pool's
  // POOL (a kid is caught first), and never a lane pool's lane (who goes where is the choice there).
  for (const [venue, takes] of [
    ["disco", true],
    ["onsen", true],
    ["club", false],
  ]) {
    const s = new PoolSimulation(5, 3, { venue });
    s.schedule = [];
    s.start();
    const a = s.spawn({ type: venue === "onsen" ? "intermediate" : "aqua", sick: false }),
      b = s.spawn({ type: venue === "onsen" ? "intermediate" : "aqua", sick: false });
    Object.assign(a, { wait: 3, needsFins: false, finsFirst: false, problem: null });
    Object.assign(b, { wait: 9, needsFins: false, finsFirst: false, problem: null });
    s.selected = null;
    assert.equal(s.assign(0), takes, venue);
    if (takes)
      assert.ok(b.status !== "queue" && a.status === "queue", venue + ": the one who waited longest");
  }
}

// 7) The middle of the view is the pool's (21 October 2026): every message stands in the column on the left, where the guests'
// cards were, inside the strip the follow camera keeps clear; nothing of it is centred under the scoreboard any more.
{
  const rail = html.slice(html.indexOf('<div id="hud-rail"'), html.indexOf('<div id="map"'));
  // (the banner gave way to the incidents' stickers and their card on 13 November 2026: stickers-check.mjs)
  const column = ["sting", "stickers", "sticker-card", "tutor", "combo", "toast", "queue-panel"];
  const order = column.map((id) => rail.indexOf(`id="${id}"`));
  assert.ok(
    order.every((i) => i > 0) && order.every((i, k) => !k || i > order[k - 1]),
    "the sting, the stickers and their card, the tip, the streak, the toasts and the selected guest, one under the other",
  );
  for (const id of column) assert.equal(html.split(`id="${id}"`).length, 2, id + " only in the column");
  assert.ok(!html.includes('id="closure"'), "no banner");
  assert.match(
    css,
    /\.hud-rail \{[^}]*left: calc\(var\(--edge\) - 24px\);[^}]*padding: 28px 16px 0 24px;[^}]*width: calc\(min\(22vw, 300px\) - var\(--edge\) - 10px\);/,
  );
  assert.match(css, /\.hud-rail > \.toast,[\s\S]*?\{\s*position: relative;[^}]*transform: none;/);
  assert.ok(
    !/body:has\(#(tutor|closure):not\(\[hidden\]\)\) \.combo/.test(css),
    "nothing stacked by hand under a centred tip",
  );
  // The camera keeps the coach out of the column's strip: the column ends 10 px short of the strip's edge.
  const scene = readFileSync("dist/scene.mjs", "utf8");
  assert.match(scene, /left: portrait \? 24 : Math\.min\(300, w \* 0\.22\)/);
  // The sting slams in at the top of the column (no centring), and the big moment's result lands there too.
  const sting = app.slice(app.indexOf("function showSting("), app.indexOf("function hideMoments("));
  assert.ok(!sting.includes("-50%") && sting.includes("translateX(${x}px)"), "the sting is not centred");
  assert.match(app, /\$\("hud-rail"\)\.prepend\(el\)/);
  assert.ok(!/tutorBox/.test(app), "no arrow pushed under a centred tip");
}

console.log(
  "Onboarding checks passed: a card and an easier first visit for every new pool; the three guided shifts played through at the Community Pool in a pool one lane wide, then two (one lane and four beginners, over in under a minute with three stars; two lanes and two speeds, passed sorted and failed mixed, played once; two lanes, fins from the station by the line, then a cramp rescue, the runner after it); the opening's layers over the first twelve shifts; the lane choice judged at once; one meaning per key (numbers for places, Z waves, B bar); the main screen without the old map; a calmer HUD; every message in the column on the left, the middle of the view the pool's.",
);
