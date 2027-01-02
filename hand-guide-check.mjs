// The guided shifts' big cartoon hand (2 January 2027, hand-guide.mjs): the three guided shifts played by a script, and every rule
// of when it shows, what it points at and when it does not: the first guest at once and through to the lane, the later ones only
// after the player has stopped, the right lane for a Pro, nothing for the fins guest before their fins or during the cramp,
// nothing after the lessons or once the tips are skipped; and the page that draws it (never in co-op, the Coach Cam, a replay,
// a pause or behind a dialog; a picture small enough; no click taken).
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { PoolSimulation } from "./dist/sim.mjs";
import { Tutor } from "./dist/tutorial.mjs";
import { laneVerdict } from "./dist/guidance.mjs";
import {
  HandGuide,
  handGuide,
  handGuest,
  handLane,
  laneSpot,
  HELP_WAIT,
  FIRST_WAITS,
} from "./dist/hand-guide.mjs";
import {
  INCIDENT_ORDER,
  LESSON_POOL,
  LESSON_STEP,
  buildShift,
  guidedShift,
  newWeek,
  normalizeWeekSave,
} from "./dist/week.mjs";
import { tick, go } from "./check-helpers.mjs";

// A guided shift as the game builds it (week.mjs GUIDED, as in onboarding-check).
function guided(kind, seed = 2026) {
  const save = normalizeWeekSave({ tutorial: kind !== 1, sorting: kind === 2 });
  save.week = { ...newWeek(save, seed), shift: kind === 1 ? 0 : kind === 3 ? 1 : LESSON_STEP };
  const day = buildShift(
    { ...save.week, pools: Array(6).fill(LESSON_POOL), lesson: true },
    "regular",
    INCIDENT_ORDER,
    [],
  );
  const shift = guidedShift(day, kind);
  const s = new PoolSimulation(shift.tier, seed, { config: shift.config });
  s.start();
  return { s, tutor: new Tutor(shift.config.tutorial), hand: new HandGuide() };
}
// One frame as the page does it: the tick, the tip (which reads the events), then the hand.
function frame(g) {
  tick(g.s);
  g.tutor.update(g.s, g.s.events.splice(0));
  return g.hand.update(g.tutor, g.s);
}
// (frames until `fn(aim)` holds; the last aim)
function until(g, fn, seconds = 40) {
  let aim = null;
  for (let f = 0; f < seconds * 60; f++) if (fn((aim = frame(g)), g)) return aim;
  assert.fail("never: " + fn + " (last " + JSON.stringify(aim) + ", " + g.s.time.toFixed(1) + " s)");
}
const waiting = (s) => s.people.filter((p) => p.status === "queue");
const wait = (g, seconds) => {
  let aim;
  for (let f = 0; f < seconds * 60; f++) aim = frame(g);
  return aim;
};

// The first shift: the first guest as soon as they stand there, never while walking; then the lane; "✓ ✓"; the later guests
// after 1.5 s and then 4 s of nothing.
{
  const g = guided(1);
  let aim = until(g, (a) => {
    if (a.target) return true;
    assert.equal(waiting(g.s).length, 0, "a guest standing in line and no hand");
    return false;
  });
  const first = g.s.get(aim.id);
  assert.deepEqual(
    [aim.target, first.status],
    ["swimmer", "queue"],
    "the first, as soon as they stand there",
  );
  assert.equal(wait(g, 6).target, "swimmer", "and until they are sent");
  g.s.select(first.id);
  aim = frame(g);
  assert.deepEqual(aim, { target: "lane", id: first.id, lane: 0 }, "picked: the lane, at once");
  assert.equal(g.s.assign(1), false, "a wrong click");
  assert.equal(frame(g).target, "lane", "and it goes on pointing at the next step");
  assert.ok(g.s.assign(0));
  aim = frame(g);
  assert.equal(aim.target, "done", "sent: ✓, and the hand is gone at once");
  aim = wait(g, 1.2);
  assert.notEqual(aim.target, "done", "the Nice goes");

  for (const [nth, delay] of [
    [1, FIRST_WAITS[1]],
    [2, FIRST_WAITS[2]],
    [3, FIRST_WAITS[2]],
  ]) {
    assert.equal(g.tutor.seen.assigned, nth);
    until(g, () => handGuest(g.s));
    const since = g.s.time;
    const seen = until(g, (a) => a.target === "swimmer");
    assert.ok(g.s.time - since <= delay + 0.05, "guest " + (nth + 1) + ": within the wait");
    const idle = g.s.time - Math.max(g.hand.since.get(seen.id), g.hand.acted);
    assert.ok(idle >= delay - 0.02 && idle <= delay + 0.05, "after " + delay + " s of nothing: " + idle);
    g.s.select(seen.id);
    assert.equal(frame(g).target, "lane", "once it is there it goes straight on to the lane");
    g.s.assign(0);
    frame(g);
  }
  // (nothing to do: nothing pointed at)
  assert.equal(wait(g, 3).target, null);
}
{
  // A player who acts before the hand is due is left alone: picked within the wait, the lane comes only after the wait.
  const g = guided(1);
  let aim = until(g, (a) => a.target === "swimmer");
  g.s.select(aim.id);
  g.s.assign(0);
  until(g, () => handGuest(g.s));
  const next = handGuest(g.s);
  assert.equal(frame(g).target, null, "the second guest is not pointed at at once");
  g.s.select(next.id);
  assert.equal(frame(g).target, null, "the click was useful: wait again");
  aim = until(g, (a) => a.target);
  assert.deepEqual([aim.target, aim.id], ["lane", next.id]);
}

// The second shift (two speeds): after 3 s only, the swimmer, then the lane of their speed or the empty one, never a wrong one.
{
  const g = guided(3);
  let lanes = [];
  for (let n = 0; n < 6; n++) {
    until(g, () => handGuest(g.s), 60);
    const since = g.s.time,
      acted = g.hand.acted;
    const aim = until(g, (a) => a.target === "swimmer", 60);
    assert.ok(
      g.s.time - Math.max(g.hand.since.get(aim.id), acted) >= HELP_WAIT - 0.05,
      "only after " + HELP_WAIT + " s of nothing",
    );
    assert.ok(g.s.time - since <= HELP_WAIT + 0.1);
    const p = g.s.get(aim.id);
    g.s.select(p.id);
    const to = frame(g);
    assert.equal(to.target, "lane");
    assert.ok(
      laneVerdict(g.s, p, to.lane).good,
      "never a lane that is wrong (" + p.type + " " + to.lane + ")",
    );
    const other = 1 - to.lane,
      there = g.s.people.filter((q) => q.lane === other && ["swim", "enter"].includes(q.status));
    assert.ok(!there.some((q) => q.type === p.type), "the lane of their own speed");
    lanes.push(p.type + to.lane);
    g.s.assign(to.lane);
    assert.equal(frame(g).target, "done");
  }
  const beginners = new Set(lanes.filter((l) => l.startsWith("beginner")).map((l) => l.at(-1))),
    pros = new Set(lanes.filter((l) => l.startsWith("advanced")).map((l) => l.at(-1)));
  assert.ok(pros.size === 1 && beginners.size === 1 && [...pros][0] !== [...beginners][0], lanes.join(" "));
}
{
  // Sent the wrong way: no "✓".
  const g = guided(3);
  let aim = until(g, (a) => a.target === "swimmer");
  const beginner = g.s.get(aim.id);
  g.s.select(beginner.id);
  g.s.assign(0);
  aim = until(g, (a) => a.target === "swimmer" && g.s.get(a.id).type === "advanced", 60);
  const pro = g.s.get(aim.id);
  g.s.select(pro.id);
  assert.equal(frame(g).lane, 1, "the Pro's lane: the empty one");
  assert.ok(g.s.assign(0), "sent in with the beginner");
  assert.notEqual(frame(g).target, "done");
}

// The third shift: never the fins guest before their fins, nor anything during the cramp.
{
  const g = guided(2);
  let fins = null,
    cramped = 0,
    pointedAfter = 0,
    finsPointed = false;
  const play = (seconds) => {
    for (let f = 0; f < seconds * 60 && g.s.status === "playing"; f++) {
      const aim = frame(g);
      fins ||= g.s.people.find((p) => p.finsFirst);
      if (aim.target && aim.id === fins?.id) {
        assert.ok(fins.hasFins, "the fins guest only with their fins");
        finsPointed = true;
      }
      if (g.s.rescue) {
        cramped++;
        assert.ok(!aim.target || aim.target === "done", "nothing during the cramp: " + aim.target);
      } else if (cramped && aim.target === "swimmer") pointedAfter++;
      if (aim.target === "swimmer") g.s.select(aim.id);
      else if (aim.target === "lane") g.s.assign(aim.lane);
    }
  };
  play(12);
  assert.ok(fins, "the guest who asks for fins came");
  assert.equal(finsPointed, false);
  const rack = g.s.venue.stations.fins;
  go(g.s, rack.x, rack.z);
  for (let f = 0; f < 300 && g.s.coach.carry !== "fins"; f++) (g.s.fetch("fins"), frame(g));
  assert.equal(g.s.coach.carry, "fins", "the coach has the fins");
  for (let k = 0; k < 6 && !fins.hasFins; k++) {
    const at = g.s.servicePoint(fins);
    go(g.s, at.x, at.z);
    for (let f = 0; f < 180 && !fins.hasFins; f++) (g.s.deliver(fins.id), frame(g));
  }
  assert.ok(fins.hasFins, "handed over");
  play(20);
  assert.ok(finsPointed, "then pointed at like anybody");
  assert.ok(cramped > 0, "the cramp came");
}

// Never: after the guided shifts, once skipped, while the pool is closed, in a shift that is over.
{
  const g = guided(1);
  until(g, (a) => a.target);
  g.tutor.skip();
  assert.equal(frame(g).target, null, "tips skipped");
  assert.equal(wait(g, 8).target, null);
  const h = guided(1);
  until(h, (a) => a.target);
  assert.equal(handGuide(null, h.s, 99).target, null, "no tutor: not a guided shift");
  const plain = new PoolSimulation(1, 5);
  plain.start();
  for (let f = 0; f < 600; f++) tick(plain);
  assert.ok(waiting(plain).length, "a guest waits");
  assert.equal(handGuide(new Tutor(1), plain, 99).target, null, "not a guided shift's config");
  h.s.closed = 5;
  assert.equal(handGuide(h.tutor, h.s, 99).target, null, "the pool closed");
  h.s.closed = 0;
  h.s.status = "ended";
  assert.equal(handGuide(h.tutor, h.s, 99).target, null);
}
// The hand reads and never writes: the same shift with and without it.
{
  const run = (withHand) => {
    const g = guided(3, 99);
    for (let f = 0; f < 60 * 30; f++) {
      tick(g.s);
      g.tutor.update(g.s, g.s.events.splice(0));
      if (withHand) {
        g.hand.update(g.tutor, g.s);
        const p = handGuest(g.s);
        if (p) handLane(g.s, p);
        laneSpot(g.s, 0);
      }
      if (f % 240 === 0) {
        const q = waiting(g.s)[0];
        if (q) (g.s.select(q.id), g.s.assign(f % 2));
      }
    }
    return JSON.stringify([
      g.s.time,
      g.s.score,
      g.s.people.map((p) => [p.id, p.x, p.z, p.status, p.h, p.lane]),
    ]);
  };
  assert.equal(run(true), run(false));
}
// The same answer is the same object from frame to frame.
{
  const g = guided(1);
  const aim = until(g, (a) => a.target === "swimmer");
  assert.equal(frame(g), aim);
}
// Where the lane is tapped keeps clear of swimmers, and stays put while it is clear.
{
  const s = { people: [{ lane: 0, status: "swim", z: 0.3 }] };
  const z = laneSpot(s, 0);
  assert.ok(Math.abs(z - 0.3) > 2, "clear of the swimmer: " + z);
  assert.equal(laneSpot(s, 0, z), z);
  s.people[0].z = z;
  assert.notEqual(laneSpot(s, 0, z), z);
  assert.equal(laneSpot({ people: [] }, 0), 0, "the middle when nobody is there");
}

// The page: where it is drawn and where it never is, and its picture.
{
  const app = readFileSync("dist/app.mjs", "utf8"),
    html = readFileSync("dist/index.html", "utf8"),
    css = readFileSync("dist/style.css", "utf8"),
    view = readFileSync("dist/hand-view.mjs", "utf8");
  const update = app.slice(
    app.indexOf("function updateHand"),
    app.indexOf("// The guided first shift's tip (tutorial.mjs)"),
  );
  for (const rule of [
    "!!tutor",
    "!tutor.skipped",
    'mode === "playing"',
    "!coop",
    "!replayRun",
    'world.viewMode !== "coach"',
    "dialog[open]",
  ])
    assert.ok(update.includes(rule), "the page's rule: " + rule);
  assert.match(html, /<div id="hand-guide" class="hand-guide" aria-hidden="true" hidden>/);
  assert.match(css, /\.hand-guide \{[^}]*pointer-events: none;/);
  assert.ok(
    !/getBoundingClientRect|offsetWidth|innerWidth|Math\.random/.test(view),
    "no layout read a frame",
  );
  // (said once: the tip is a small pill while the hand is up; nothing made in a frame)
  assert.match(css, /\.tutor\.quiet #tutor-text \{\s*display: none;/);
  assert.ok(update.includes("quietTutor("));
  const guide = readFileSync("dist/hand-guide.mjs", "utf8");
  assert.ok(!/\.filter\(|\.every\(|\.map\(/.test(guide), "no lists made a frame");
  // (the words, as few as they can be: 2 January 2027, the creator: "minimalist")
  assert.ok(
    view.includes('"✓"') && view.includes('verb + " the swimmer"') && view.includes('verb + " the lane"'),
  );
  assert.ok(!view.includes("1 ·") && !view.includes("2 ·"), "no step numbers");
  assert.ok(statSync("dist/assets/hud/hand.webp").size < 40 * 1024, "the hand's picture is small");
}

console.log(
  "hand-guide-check: the big hand in the three guided shifts: the first guest at once, swimmer then lane, ✓, later guests after " +
    FIRST_WAITS.slice(1).join(" s and ") +
    " s; a helper after " +
    HELP_WAIT +
    " s in the second and third, the right lane for each speed, not the fins guest before fins nor in the cramp; never when skipped, unguided, co-op, Coach Cam, replay, pause or dialog; it changes nothing in the shift.",
);
