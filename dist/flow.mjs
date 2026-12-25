// The flow of a shift (25 December 2026, the creator: "there's always something to do… you're never finished until the time runs out…
// but it's doable"): the director (`flowStep`, from chaos.mjs, in every shift built with `config.fun.flow`). Twice a second it counts what
// wants a coach. Too quiet, and it starts one small job: the plan's next incident brought forward, the next guest (or one more, while
// there is room in the water), a swimmer's tip, a wet spot behind somebody walking, or a system's own `filler` (chaos.mjs SYSTEMS), drawn
// from a bag so every kind comes before one repeats and never the same twice running. Too much, and the arrivals wait and nothing new
// starts. It never floods (the creator, 16 November 2026: "too many swimmers, too many kids for a single player"): more small jobs, not
// guests. (The report counts the same things, one entry each, as a player sees them: tools/flow-jobs.mjs.)
//
// The director runs inside the simulation, so it is seeded (a random stream of its own, the shift's is never touched), it makes no
// strings and no lists twice a second, and a shift without `config.fun.flow` (a recording from before, a lesson) never meets it.
import { addWetSpot } from "./incidents/wet.mjs";
import { askTip, canAsk } from "./tips.mjs";

export const FLOW = {
  step: 0.5, // s between the director's looks
  // s with fewer jobs for a body than coaches before it starts one, from level 1, 6 and 12 (a crew: the shortest)
  quiet: [2, 1.5, 1],
  crewQuiet: 1,
  spare: [0, 0, 1], // jobs kept going beyond one a coach, for one, two and three (three share them out quicker)
  // jobs a coach at once that are too many, from level 1, 6 and 12
  full: [3, 4, 5],
  push: 0.5, // s the arrivals still to come are put back for every look that finds too much...
  maxPush: 8, // ...and no more than this in a shift: a chore left lying must never keep the guests away
  unserved: 2, // ...but while more guests a coach than this wait for something carried to them (the river's tubes) nobody else comes
  again: 3, // times the quiet wait after which the last job may come again, when no other can
  breath: 4, // s of nothing new after an incident ends
  early: 30, // s: the plan's next incident is brought forward by no more than this
  press: 35, // s before the end: a planned incident still waiting stops waiting for the big moment and the breath
  lastPress: 25, // s before the end: a planned incident still waiting comes even in the middle of a rescue
  two: 6, // the first level at which such a one may come on top of another incident for a coach alone (a crew: any)
  late: 10, // s an overdue planned incident waits before it stops waiting for a calm deck
  quick: 20, // s before the end: only quick jobs from here
  last: 6, // s before the end: nothing new from here
  extra: 0.3, // at most this share of the shift's guests again, as extra ones, once the schedule has run out
  walk: 14, // s an extra guest needs to be worth sending in (in through the door, to the water)
  // at the whistle a guest sent in and content goes home content; one waiting costs only if they have waited this long
  waited: 6,
  content: 30, // mood under which a guest is not content
  wet: 1, // wet spots lying, beyond one a coach, at which the director drips no more
};
const F = FLOW;

const step3 = (list, level) => list[level >= 12 ? 2 : level >= 6 ? 1 : 0];
export const flowOn = (sim) => !!sim.fun?.flow && !sim.config.tutorial;

function flowRandom(sim, st) {
  st.seed = (Math.imul(st.seed, 1664525) + 1013904223) >>> 0;
  return st.seed / 4294967296;
}
const state = (sim) =>
  (sim.flow ??= {
    seed: (sim.seed ^ 0x6a09e667) >>> 0 || 13,
    clock: 0,
    quiet: 0,
    full: false,
    bag: [],
    last: -1,
    fillers: null,
    extra: 0,
    pushed: 0,
    due: false, // a planned incident is waiting its turn (the big moment waits for it, big-moment.mjs)
  });

// What wants a coach's body now: the things to walk to. (A guest waiting to be sent is a click: `waitingToBeSent`.)
export function bodyJobs(sim) {
  let n = (sim.rescue ? 1 : 0) + (sim.cleanup ? 1 : 0);
  for (const system of sim.systems) {
    if (system.open) n += system.open(sim);
    else if (system.start && system.isActive(sim)) n++;
  }
  let queasy = 0;
  for (const p of sim.people) {
    if (p.status === "gone") continue;
    if (p.stomachWarning) queasy = 1;
    if (p.status === "queue") {
      if (p.finsFirst && !p.hasFins) n++;
    } else if (p.status === "swim" && (p.ask || (p.problem && p.problem !== "cramp"))) n++;
    else if (p.status === "injured") n++;
  }
  if (sim.contamination > CLOUDY) n++;
  if (sim.big?.stage === "live") n++;
  return n + queasy;
}
export function waitingToBeSent(sim) {
  if (sim.venue.waves) return 0;
  let n = 0;
  for (const p of sim.people) if (p.status === "queue" && !(p.finsFirst && !p.hasFins)) n++;
  return n;
}
// Guests who can go nowhere until a coach carries something to them (every guest of the Lazy River wants a tube): they are the coach's own
// walks, so more of them only means more who lose patience.
function unserved(sim) {
  let n = 0;
  for (const p of sim.people) if (p.status === "queue" && p.finsFirst && !p.hasFins) n++;
  return n;
}
// How many jobs at once the coaches can hold, and whether the deck is as full as that.
export const topJobs = (sim) => step3(F.full, sim.level) * sim.coaches.length;
export const tooMuch = (sim) => bodyJobs(sim) + waitingToBeSent(sim) >= topJobs(sim);

// How many guests the water (or the queue for it) has room for, and how many there are.
function room(sim) {
  const v = sim.venue,
    lanes = sim.lanes.length;
  if (v.kids) return 9;
  if (v.class) return lanes * 3;
  if (v.river) return 8;
  if (v.waves) return 8;
  if (v.onsen || v.dive) return 12;
  if (v.roof) return 12;
  return Math.round(lanes * 2.5);
}
function guests(sim) {
  let n = 0;
  for (const p of sim.people) if (p.status !== "gone" && p.status !== "exit" && !p.racer) n++;
  return n;
}
const left = (sim) => sim.config.duration - sim.time;

// The director's own jobs, the ones every pool has. (A system's are its `filler`.)
const PLAN = {
  weight: 1,
  next(sim) {
    let next = null;
    for (const e of sim.chaosPlan) if (!e.done && e.kind !== "twist" && (!next || e.at < next.at)) next = e;
    return next && next.at > sim.arrivalTime && next.at - sim.arrivalTime <= F.early ? next : null;
  },
  can(sim) {
    const e = this.next(sim);
    if (!e || sim.time < 10) return false;
    const system = sim.system(e.kind);
    return !!system && sim.canStartChaos(system) && sim.lessonsDone();
  },
  start(sim) {
    this.next(sim).at = sim.arrivalTime; // (the plan's own loop starts it, this very tick)
    sim.breathUntil = 0;
    return true;
  },
};
const GUEST = {
  weight: 1,
  quick: true,
  can(sim) {
    if (left(sim) < F.walk || sim.closed || sim.cleanup || guests(sim) >= room(sim)) return false;
    return sim.nextArrival < sim.schedule.length || sim.flow.extra < F.extra * sim.config.total;
  },
  start(sim) {
    const next = sim.schedule[sim.nextArrival];
    if (next) next.at = Math.min(next.at, sim.arrivalTime);
    else {
      sim.flow.extra++;
      sim.schedule.push({ at: sim.arrivalTime, type: null, sick: false });
    }
    return true;
  },
};
const TIP = {
  weight: 2,
  quick: true,
  can(sim) {
    for (const p of sim.people) if (canAsk(sim, p)) return true;
    return false;
  },
  start(sim) {
    let n = 0;
    for (const p of sim.people) if (canAsk(sim, p)) n++;
    let k = Math.floor(flowRandom(sim, sim.flow) * n);
    for (const p of sim.people) if (canAsk(sim, p) && k-- === 0) return askTip(sim, p);
    return false;
  },
};
// A wet spot behind somebody walking on the deck, so that it is plain where it came from.
const walking = (sim, p) =>
  (p.status === "arriving" || p.status === "exit" || p.status === "enter" || p.status === "queue") &&
  p.path?.length > 0 &&
  !p.wheelchair &&
  sim.venue.isDeck(p.x - Math.sin(p.angle) * 0.7, p.z - Math.cos(p.angle) * 0.7, sim.level, 0.3);
const WET = {
  weight: 1,
  quick: true,
  can(sim) {
    if (sim.wetSpots.length > sim.coaches.length + F.wet - 1) return false;
    for (const p of sim.people) if (walking(sim, p)) return true;
    return false;
  },
  start(sim) {
    let n = 0;
    for (const p of sim.people) if (walking(sim, p)) n++;
    let k = Math.floor(flowRandom(sim, sim.flow) * n);
    for (const p of sim.people)
      if (walking(sim, p) && k-- === 0)
        return !!addWetSpot(sim, p.x - Math.sin(p.angle) * 0.7, p.z - Math.cos(p.angle) * 0.7);
    return false;
  },
};
const CORE = [PLAN, GUEST, TIP, WET];

// Draw the next job from the bag: the first in it that can start and is not the last one again. None left that can: a fresh bag.
// (`again`: quiet for long and nothing else can start: then the last one may come again, as the next guest does at the Jumping Pool.)
function draw(sim, st, quickOnly, again) {
  const list = st.fillers;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < st.bag.length; i++) {
      const k = st.bag[i],
        f = list[k];
      if ((k === st.last && !(again && pass)) || (quickOnly && !f.quick) || !f.can(sim)) continue;
      st.bag.splice(i, 1);
      if (f.start(sim) === false) return false;
      st.last = k;
      return true;
    }
    st.bag.length = 0;
    for (let k = 0; k < list.length; k++)
      for (let n = 0; n < Math.max(1, Math.round(list[k].weight || 1)); n++) st.bag.push(k);
    for (let i = st.bag.length - 1; i > 0; i--) {
      const j = Math.floor(flowRandom(sim, st) * (i + 1)),
        t = st.bag[i];
      st.bag[i] = st.bag[j];
      st.bag[j] = t;
    }
  }
  return false;
}

// Once a tick, before the plan's own loop (chaos.mjs updateChaos).
export function flowStep(sim, dt) {
  const st = state(sim);
  st.clock += dt;
  if (st.clock < F.step) return;
  st.clock -= F.step;
  if (!st.fillers) {
    st.fillers = CORE.slice();
    for (const system of sim.systems) if (system.filler) st.fillers.push(system.filler);
  }
  const body = bodyJobs(sim),
    coaches = sim.coaches.length;
  st.full = body + waitingToBeSent(sim) >= topJobs(sim);
  if (st.full) {
    const held = unserved(sim) > F.unserved * coaches;
    if (held || st.pushed < F.maxPush) {
      if (!held) st.pushed += F.push;
      for (let i = sim.nextArrival; i < sim.schedule.length; i++) sim.schedule[i].at += F.push;
    }
    st.quiet = 0;
    return;
  }
  st.quiet = body < coaches + (F.spare[coaches - 1] || 0) ? st.quiet + F.step : 0;
  const wait = coaches > 1 ? F.crewQuiet : step3(F.quiet, sim.level);
  if (st.quiet < wait || left(sim) <= F.last || !sim.lessonsDone()) return;
  if (draw(sim, st, left(sim) <= F.quick, st.quiet >= wait * F.again)) st.quiet = 0;
}

// At the whistle (sim.mjs tick): whether this guest goes home content, with nothing lost. Only one still waiting a while, or in
// trouble, costs: with guests coming to the very end, somebody is always mid-swim.
export function homeContent(sim, p) {
  if (p.h < F.content || p.stomachWarning || p.problem === "cramp") return false;
  if (p.status === "queue") return p.wait < F.waited;
  return ["arriving", "enter", "swim", "switch", "lounge", "trampoline", "dive"].includes(p.status);
}

export const CLOUDY = 48; // (the water's mood from which it wants chlorine: sim.mjs, the toast)
