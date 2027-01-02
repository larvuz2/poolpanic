// The guided shifts (Phase 1, 19 October 2026; split in two on 5 November 2026, the creator: "let the first level only be assigning
// swimmers into the swim lanes, and then we have a second level, the third or fourth, for fins… and then also for a cramp. I think
// that's it for the tutorial"; three since 29 November 2026, each at the Community Pool in a pool one lane wide or two,
// week.mjs GUIDED). They teach the job by doing it, one short line at a time, instead of a page of rules:
//   1. the run's first shift (`config.tutorial` 1): one lane and four beginners: send each to the lane, and that is all;
//   2. its second shift (`config.tutorial` 3): two lanes, 🐢 beginners and ⚡ Pros: one lane each, or the shift is not passed (it pays
//      nothing then, and the week goes on);
//   3. its third (`config.tutorial` 2, week.mjs `LESSON_STEP`): carry fins to the guest who asks
//      for them (the station a few steps from the waiting line), then rescue a swimmer with a cramp: the ring, the dive, the swim,
//      the climb out. Then the first runner, and the whistle. (The ring back on its hook is a tip, not a condition.)
// The second is played once; a player who missed it hears how to sort again at the start of the third (`config.sortingReminder`).
// The third comes back once if the swimmer was not saved, with its runner in the middle (`config.rematch`, week.mjs GUIDED).
// The simulation sets the stage (sim.mjs: everyone patient, no illness, nobody else asking for fins, no wet spots, the fins guest
// and the lesson's cramp in the third; two speeds in one lane held up in the second and third, `sorting`). This module only reads
// the simulation and says what to do next.
//
// Each lesson has `ready` (its moment has come), `done` (the player did it) and `text`. The current tip is the first lesson that
// is ready and not done; a lesson once done stays done. When all are done, a last line says well done for a few seconds.

import { GAME_NAME_UPPER } from "./name.mjs";
import { runnersLoose } from "./incidents/runner.mjs";

const queued = (sim) => sim.people.filter((p) => p.status === "queue");
const finsGuest = (sim) => sim.people.find((p) => p.finsFirst && p.status !== "gone");
const victim = (sim) => (sim.rescue ? sim.get(sim.rescue.victim) : null);
const stranded = (sim) => sim.rescue?.kind === "cramp" && sim.rescue.stage === "stranded";
const inWater = (sim) => !!(sim.coach.swimming || sim.coach.waterTransition);
// The runner (incidents/runner.mjs), while one is tearing round and can be whistled.
const running = (sim) => runnersLoose(sim) > 0;
const RUNNER = {
  id: "runner",
  ready: running,
  done: (sim) => !running(sim),
  // (the game's name is what a lifeguard shouts: the moment it lands)
  text: () =>
    "🏃 " + GAME_NAME_UPPER + " A kid is tearing round the pool. Get close and press E to blow your whistle!",
};

// The first shift: lanes.
const FIRST = [
  {
    id: "select",
    ready: (sim) => queued(sim).length > 0,
    done: (sim, seen) => seen.assigned > 0 || queued(sim).some((p) => p.id === sim.selected),
    text: () => "A swimmer is waiting on the deck. Click them, or walk up to them and press E.",
  },
  {
    id: "lane",
    ready: (sim, seen) => seen.selectDone,
    done: (sim, seen) => seen.assigned > 0,
    text: (sim) =>
      sim.lanes.length === 1
        ? "Now click the lane in the pool: it glows."
        : "Now click a lane in the pool: they glow. A swimmer on their own swims fastest.",
  },
  {
    id: "more",
    ready: (sim, seen) => seen.assigned > 0 && queued(sim).length > 0,
    done: (sim, seen) => seen.assigned >= 3,
    skip: (sim, seen) => seen.assigned >= 3,
    text: (sim) =>
      sim.lanes.length === 1
        ? "That's the job! Send each swimmer in as they come."
        : "That's the job! Keep sending them: slow swimmers in one lane, fast ones in another, so nobody gets stuck behind.",
  },
];

// The second: two lanes, two speeds.
const pros = (sim) => queued(sim).filter((p) => p.type === "advanced");
const guests = (sim) => sim.config.arrivals?.length || sim.config.total || 6;
const SORTING = [
  {
    id: "speeds",
    ready: (sim) => queued(sim).length > 0,
    done: (sim, seen) => seen.assigned > 0,
    text: (sim) =>
      "Two lanes now, and two speeds: 🐢 beginners swim slowly, ⚡ Pros swim fast. Send " +
      (queued(sim)[0]?.name || "this swimmer") +
      " to a lane.",
  },
  {
    id: "pro",
    ready: (sim, seen) => seen.assigned > 0 && !seen.pros && pros(sim).length > 0,
    done: (sim, seen) => seen.pros > 0,
    skip: (sim, seen) => seen.pros > 0,
    text: (sim) =>
      "⚡ " +
      pros(sim)[0].name +
      " is a Pro! Give them the other lane: stuck behind a beginner, a Pro gets grumpy.",
  },
  {
    id: "sort",
    ready: (sim, seen) => seen.pros > 0 && queued(sim).length > 0,
    done: (sim, seen) => seen.assigned >= guests(sim),
    skip: (sim, seen) => seen.assigned >= guests(sim),
    text: () => "Keep them sorted: 🐢 with 🐢, ⚡ with ⚡. Mix them up and you won't score enough to pass!",
  },
];

// The third: fins, then a cramp.
const SECOND = [
  {
    id: "fins",
    ready: (sim) => !!finsGuest(sim) && finsGuest(sim).status === "queue",
    done: (sim) => !finsGuest(sim) || finsGuest(sim).hasFins || finsGuest(sim).status !== "queue",
    text: (sim) =>
      sim.coach.carry === "fins"
        ? "Got them. Walk up to " + finsGuest(sim).name + " and press E to hand them over."
        : finsGuest(sim).name +
          " won't swim without fins 🦶. The fin rack is right by the line: walk to it and press E to take a pair.",
  },
  {
    id: "fins-lane",
    ready: (sim) => !!finsGuest(sim)?.hasFins && finsGuest(sim).status === "queue",
    done: (sim) => !finsGuest(sim) || finsGuest(sim).status !== "queue",
    skip: (sim, seen, done) => done.has("fins") && (!finsGuest(sim) || finsGuest(sim).status !== "queue"),
    text: (sim) => "Now " + finsGuest(sim).name + " can swim: click them, then a lane.",
  },
  // (`again`: a step to go back to, said again whenever its moment comes back, a coach who climbed out with the ring still in his hands)
  {
    id: "ring",
    again: true,
    ready: (sim) => stranded(sim) && sim.coach.carry !== "lifering" && !inWater(sim),
    done: (sim) => sim.coach.carry === "lifering" || inWater(sim) || !stranded(sim),
    text: (sim) =>
      "😱 " +
      (victim(sim)?.name || "A swimmer") +
      " has a cramp and can't swim! Run to a glowing life ring on the wall and press E.",
  },
  {
    id: "dive",
    again: true,
    ready: (sim) => stranded(sim) && sim.coach.carry === "lifering" && !inWater(sim),
    done: (sim) => inWater(sim) || !stranded(sim),
    text: () => "Got the ring. Walk to the edge of the pool: you'll dive straight in.",
  },
  {
    id: "swim",
    again: true,
    ready: (sim) => stranded(sim) && inWater(sim),
    done: (sim) => !stranded(sim),
    text: (sim) => "Swim to " + (victim(sim)?.name || "them") + ". Touch them and they grab the ring.",
  },
  {
    id: "climb",
    ready: (sim, seen) => seen.rescued && inWater(sim),
    done: (sim) => !inWater(sim),
    skip: (sim, seen) => seen.rescued && !inWater(sim),
    text: () => "Saved! Now swim to the edge and keep pushing into it to climb out.",
  },
  RUNNER,
  {
    id: "hang",
    // (once the swimmer on the bench has let go of it, or the coach has it. Since 2 January 2027 it teaches the throw, hands.mjs:
    // nothing has to go back to its hook)
    ready: (sim, seen) =>
      seen.rescued &&
      !inWater(sim) &&
      (sim.coach.carry === "lifering" || sim.lifeRings.some((r) => r.state === "deck")),
    done: (sim) => ringPutAway(sim),
    // (said after the runner, and only said, for a while (`for`, s): nobody waits for it, then comes the well done)
    for: 9,
    skip: (sim, seen, done) => done.has("runner") && !inWater(sim) && ringPutAway(sim),
    text: (sim) =>
      sim.fun?.drop
        ? sim.coach.carry === "lifering"
          ? "Throw the ring anywhere: press X, or hold the right mouse button to aim. Mind the guests' feet!"
          : "Pick up the life ring by the bench (E) and throw it out of the way."
        : sim.coach.carry === "lifering"
          ? "Hang the life ring back on its hook on the wall: walk up to it and press E."
          : "Pick up the life ring by the bench (E), then hang it back on its hook.",
  },
];

// Hung up, or (with the drop rule) thrown or put down by the coach.
const ringPutAway = (sim) =>
  (!!sim.fun?.drop && sim.lifeRings.some((r) => r.put)) || sim.lifeRings.every((r) => r.state === "wall");

// (the third, for a player who did not pass the second: how to sort, said once)
const REMINDER = {
  id: "sorted-again",
  ready: (sim) => queued(sim).length > 0,
  done: (sim, seen) => seen.assigned > 0,
  text: () => "Two lanes again: 🐢 beginners in one, ⚡ Pros in the other. Keep them sorted!",
};

export const LESSON_SETS = { 1: FIRST, 2: SECOND, 3: SORTING };
export const LESSONS = FIRST; // (the first shift's, as before)
export const FINALES = {
  1: "That's the job, coach! Keep them happy: a happy streak multiplies your points.",
  2: "You're a real lifeguard now! Fins, rescues and no running: you've got this.",
  3: "Sorted! Slow with slow, fast with fast: that's the secret of the job.",
};
export const FINALE = FINALES[1];
export const FINALE_SECONDS = 6;

export class Tutor {
  constructor(set = 1, reminder = false) {
    this.set = set === 2 || set === 3 ? set : 1;
    this.lessons = LESSON_SETS[this.set];
    if (reminder && this.set === 2) this.lessons = [REMINDER, ...this.lessons];
    this.done = new Set();
    this.armed = new Set();
    this.seen = { assigned: 0, pros: 0, selectDone: false, rescued: false };
    this.finishedAt = null;
    this.skipped = false;
    this.since = new Map(); // (when each tip was first on screen)
  }
  // Read what happened this frame (the simulation's events), then work out the tip to show.
  update(sim, events = [], now = sim.time) {
    for (const e of events) {
      if (e.type === "assigned") {
        this.seen.assigned++;
        if (sim.get?.(e.id)?.type === "advanced") this.seen.pros++;
      }
      if (e.type === "save" && e.kind === "rescue") this.seen.rescued = true;
    }
    // (the ring handed over: the rescue is no longer waiting for it)
    // (nor is it a rescue when the swimmer had to save themselves: no well done then, sim.mjs `savedThemselves`)
    if (this.armed.has("swim") && !stranded(sim) && !sim.lessonMissed) this.seen.rescued = true;
    // A lesson is armed once its moment has come, and done once armed and done (even if its moment has passed by then: a guest
    // sent to a lane is no longer waiting).
    for (const lesson of this.lessons) {
      if (this.done.has(lesson.id)) continue;
      // (a step the player has already got past without its tip: done, so the well done still comes)
      if (lesson.skip?.(sim, this.seen, this.done)) {
        this.done.add(lesson.id);
        continue;
      }
      if (lesson.for && now - (this.since.get(lesson.id) ?? now) >= lesson.for) {
        this.done.add(lesson.id);
        continue;
      }
      if (lesson.ready(sim, this.seen)) this.armed.add(lesson.id);
      if (this.armed.has(lesson.id) && lesson.done(sim, this.seen)) {
        this.done.add(lesson.id);
        if (lesson.id === "select") this.seen.selectDone = true;
      }
    }
    // (the select lesson is also done once the lane lesson is: someone was sent, so someone was selected)
    if (this.set === 1 && this.seen.assigned > 0 && !this.done.has("select")) {
      this.done.add("select");
      this.seen.selectDone = true;
    }
    // (in the second: a rescue step passed by quickly, say a dive straight from the ring, counts as done once the rescue moves on)
    if (this.set === 2 && this.seen.rescued)
      for (const id of ["ring", "dive", "swim"]) if (!this.done.has(id)) this.done.add(id);
    if (this.done.size === this.lessons.length && this.finishedAt === null) this.finishedAt = now;
    return this.current(sim, now);
  }
  // The tip on screen now: { id, text, step, total } or null (nothing to say yet, or all said).
  current(sim, now = sim.time) {
    if (this.skipped) return null;
    const total = this.lessons.length;
    if (this.finishedAt !== null)
      return now - this.finishedAt < FINALE_SECONDS
        ? { id: "finale", text: FINALES[this.set], step: total, total }
        : null;
    const lesson = this.lessons.find((l) => (l.again || !this.done.has(l.id)) && l.ready(sim, this.seen));
    if (!lesson) return null;
    if (!this.since.has(lesson.id)) this.since.set(lesson.id, now);
    // (the third lesson's steps are not all everybody's, so they are not counted: "2/9, 4/9" was no help)
    return { id: lesson.id, text: lesson.text(sim), step: this.set === 2 ? null : this.done.size + 1, total };
  }
  skip() {
    this.skipped = true;
  }
}
