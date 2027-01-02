// 💧 The leak (5 December 2026, the creator's: "the pool is leaking, its water level visibly drops… a new door… down stairs, in 3D,
// to the plant room… a 3D platformer, think Super Mario 3D World… the coach must not get his shoes wet… a horizontal pole… a real
// pendulum… the hammer… the leaking tank… hold E… then back up the stairs… the pool's water comes back up").
// A venue incident of the pools with a plant room only (their `leak`, spatial.mjs: the Aquatic Centre, and since 2 January 2027
// the Aqua Disco and Senior Aqua Fit, each room its own arrangement, leak-plan.mjs `leakPlan`; the director draws it there like
// the massage: week.mjs VENUE_INCIDENTS). The warning: the pool's water drops, and every swimmer in it with it, and the sticker's gauge with it. The
// prevention window: LEAK_TUNING.clock seconds until the pool is empty. The comic failure: the pool runs dry, the swimmers stand on
// its floor, cross and going nowhere (no laps, so no points from them), and it costs points. The recovery is physical: a coach walks
// into the PLANT ROOM door on the deck and comes out at the top of the stairs in the plant room (leak-plan.mjs), runs and jumps
// across the flooded floor from dry spot to dry spot (water underfoot: a slip, and back to the last dry spot), takes the hammer from
// the workbench, swings across the widest stream on the overhead pipe (a pendulum: pumped by leaning into it, let go with a jump)
// and HOLDS E at the leaking tank, hammering, until the wheel fills (Karen's wheel and times: 8 s alone, 5 for two, 3 for three,
// teamwork.mjs). The spray stops, the water comes back up, and he climbs the stairs again. The shift goes on above meanwhile.
//
// 🔥 The furnace (2 January 2027, the creator's: "let's build on the hot springs an engine room with a big furnace! and instead of a hammer
// you grab some wood and have to take it to the furnace! because hot springs are getting cold!! temperature starts to drop!! …so same
// mechanics!"): the same engine with another job (`JOBS`), at the Mountain Hot Springs only. The springs lose their heat instead of
// their water (`level`, the same number: `springHeat`), run out of it and freeze, and the guests in them stand there shivering and
// cross; the coach goes down through the FURNACE ROOM door, over the same kind of poles and platforms, takes an armful of wood from the
// pile instead of a hammer, and HOLDS E at the mouth of the big furnace, feeding it, until it roars. One state (`sim.leak`, its `kind`
// says which job), two incidents (`Leak`, `Furnace`: each answers only for its own). Instead of water its floor is frozen over and
// bristling with spikes of ice (the creator's, the same day: "icicles bottom up so the character can't touch the icicles and has to go to
// the poles and everything… when we have more fire, the icicles melt and you can exit the room more quickly"): a touch freezes him stiff
// for as long as a slip lasts, then he hops back to the last dry spot; they shrink as the fire grows (`iceLeft`) and once it is lit
// nothing stands between him and the stairs (`underfoot`). Where each one stands: leak-rooms/ice.mjs.
//
// Everything here is the simulation's: the room is plain data (leak-plan.mjs), the coach's steps, jumps, falls and swing are worked
// out every tick from his input, so a recording replays it and a crew plays it in step (net.mjs). A coach down here is `below`; his
// `y` is his height over what he stands on (`ground`), as on the deck it is his height over the deck, so a jump and a landing mean
// what they always did. The view draws the room (scene/leak-view.mjs).
import { dropOn, letFall, isRoomTool } from "../hands.mjs";
import { teamTime, joinTeam, teamTag } from "../teamwork.mjs";
import {
  leakPlan,
  LEAK_BASE,
  BELOW,
  SWING,
  LANDING,
  SPAWN,
  UPPER_DOOR,
  groundAt,
  blockedAt,
  wetAt,
  swingStep,
  swingFeet,
  swingRelease,
} from "../leak-plan.mjs";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const LEAK_TUNING = {
  clock: 55, // seconds from the warning until the pool is empty
  drop: 1.1, // metres the water falls by then (the basin's floor is 1.42 under the deck; the water starts at 0.25)
  refill: 6, // seconds for the water to come back up once the tank is fixed
  resume: 0.5, // the share of the water back at which the swimmers swim on
  drain: 3.5, // seconds for the plant room's flood to drain away once the tank is fixed
  times: [8, 5, 3], // seconds of holding E: one coach alone, two together, three (Karen's, as the creator asked)
  release: 1.6, // seconds for a full wheel to drain once nobody is on it
  reward: 150,
  dry: 60, // more for a fix before the pool ran dry
  late: 40, // what a fix after it ran dry still pays
  penalty: 150, // the pool ran dry
  mad: 1.0, // happiness a second a swimmer stranded on the dry floor loses
  door: { reach: 0.75, depth: 0.6, push: 0.3 }, // the deck's door: how near, and how hard into it, a coach walks to go down
};
const T = LEAK_TUNING;
// The Hammer clip's loop and the moment in it the hammer lands (seconds: every coach's file, the clips agent's).
export const HAMMER_BEAT = { loop: 0.71, impact: 0.333 };

// What a coach does in a room under a pool, and all that differs by it: what he fetches (`tool`, what is in his hands), what the
// E prompts are called and say, the events the view and the sound hear, the incident's words, the stats. `level` is the pool's water
// for the one, the springs' heat for the other. (A pool's job: its `leak.job`, spatial.mjs; the leak where it says none.)
export const JOBS = {
  leak: {
    tool: "hammer",
    take: ["hammer", "Pick up the hammer"],
    back: ["hammer-back", "Put the hammer back"],
    work: ["leak-fix", "Hold E · hammer the crack", "Hold E · help hammer the tank"],
    does: "Hammering",
    oops: "Whoops!",
    ice: false, // (what is between the dry spots: water, or the furnace room's spikes of ice)
    events: {
      touch: "splash",
      start: "leak-start",
      empty: "leak-empty",
      swim: "leak-swim",
      full: "leak-full",
      fixed: "leak-fixed",
      beat: "hammer-hit",
    },
    stats: { fixed: "leaksFixed", empty: "leaksDry" },
    says: {
      start: "💧 The pool is leaking!",
      empty: "😱 The pool is empty!",
      fixed: "🔧 Leak fixed!",
    },
    // (💦, not 💧: that one is the picture of the eye drops, pictures.mjs)
    alerts: {
      door: ["💦", "Plant room"],
      tool: ["🔨", "Hammer"],
      work: ["💦", "Leak"],
    },
    hints: {
      deck: "💧 The pool is leaking · down to the plant room",
      tool: "🔨 Get the hammer from the workbench",
      work: "💧 Hammer the leaking tank",
      working: "🔨 Keep hammering",
    },
    panel: { icon: "💧", on: "THE POOL IS LEAKING!", empty: "THE POOL IS EMPTY!" },
    wheel: "🔨",
    log: { level: "water", tool: "hammer in hand", working: "hammering" },
  },
  furnace: {
    tool: "wood",
    take: ["wood", "Grab some wood"],
    back: ["wood-back", "Put the wood back"],
    work: ["furnace-feed", "Hold E · feed the furnace", "Hold E · help feed the furnace"],
    does: "Feeding the furnace",
    oops: "Brrr!",
    ice: true,
    events: {
      touch: "ice-touch",
      start: "furnace-start",
      empty: "furnace-out",
      swim: "furnace-warm",
      full: "furnace-hot",
      fixed: "furnace-lit",
      beat: "wood-in",
    },
    stats: { fixed: "furnacesLit", empty: "furnacesOut" },
    says: {
      start: "🥶 The hot springs are getting cold!",
      empty: "🧊 The hot springs are freezing!",
      fixed: "🔥 The furnace is roaring!",
    },
    alerts: {
      door: ["🔥", "Furnace room"],
      tool: ["🪵", "Wood"],
      work: ["🔥", "Furnace"],
    },
    hints: {
      deck: "🥶 The springs are getting cold · down to the furnace",
      tool: "🪵 Grab some wood from the pile",
      work: "🔥 Feed the furnace",
      working: "🔥 Keep feeding it",
    },
    panel: { icon: "🥶", on: "THE SPRINGS ARE GETTING COLD!", empty: "THE SPRINGS ARE FREEZING!" },
    wheel: "🔥",
    log: { level: "heat", tool: "wood in hand", working: "feeding the furnace" },
  },
};
// The job of the room under a venue ("leak", "furnace"), or null without one.
export const roomJob = (venue) => {
  const room = (venue?.base || venue)?.leak;
  return room ? room.job || "leak" : null;
};

// Where the room's frame is in the world (the plan's numbers are its own).
const wx = (x) => x + LEAK_BASE.x,
  wz = (z) => z + LEAK_BASE.z,
  rx = (x) => x - LEAK_BASE.x,
  rz = (z) => z - LEAK_BASE.z;
// The plan's spots in the world's frame (the alerts, the stamps, the bots).
export const leakWorld = (p) => ({ x: wx(p.x), z: wz(p.z) });

// How full the pool is (1 full, 0 dry), and how far its water has fallen (metres): the view's. And how warm the hot springs are (1
// steaming, 0 frozen). Each stays whole while the trouble is the other one.
export const leakLevel = (sim) => (sim.leak?.kind === "leak" ? sim.leak.level : 1);
export const waterDrop = (sim) => (1 - leakLevel(sim)) * T.drop;
export const springHeat = (sim) => (sim.leak?.kind === "furnace" ? sim.leak.level : 1);
const active = (L) => !!L && (L.stage === "leaking" || L.stage === "empty");
// Whether a room under the pool has its job to do now, whichever it is (the door, the bots, the sounds, the view).
export const roomJobOn = (sim) => active(sim.leak);
// How big the furnace's fire is, 0 (out) to 1 (roaring): embers sinking with the springs' heat, then as far as it has been fed; lit, it
// stays so. And what is left of the room's ice, 1 to 0: it shrinks as the fire grows, is still there to be touched until the fire is lit
// (so still there to be seen), and then is gone.
export const furnaceFire = (sim) => {
  const L = sim.leak;
  if (L?.kind !== "furnace" || !active(L)) return 1;
  return Math.max(0.3 * L.level, L.progress);
};
export const iceLeft = (sim) =>
  sim.leak?.kind === "furnace" && active(sim.leak) ? 1 - 0.7 * sim.leak.progress : 0;
// What is between the dry spots for a coach's feet, 1 to 0 (leak-plan.mjs `wetAt`): the plant rooms' water until it has drained away,
// the furnace room's ice only until the fire is lit.
export const underfoot = (L) => (!L || (JOBS[L.kind].ice && !active(L)) ? 0 : L.flood);

// The furnace lit, its room's poles are wound up out of the way of whoever runs straight back under them (the view winds them, but never
// one somebody still hangs from); in the plant rooms they stay where they are.
export const polesUp = (sim) => roomJob(sim.venue) === "furnace" && !active(sim.leak);

function newLeak(sim, kind) {
  return {
    kind, // which job ("leak", "furnace")
    stage: "leaking", // "leaking" (or going cold) → ("empty") → "refill" (or warming up) → "done"
    level: 1,
    elapsed: 0,
    flood: 1, // the plant room's flood (drains once fixed)
    progress: 0, // the wheel at the tank
    helpers: [], // the coaches hammering, in the order they joined (teamwork.mjs)
    hammers: Math.max(1, sim.coaches.length), // on the workbench (one for each coach of a crew; or armfuls on the woodpile)
    empty: false, // the pool ran dry and has not filled again enough to swim
    emptied: false, // it ran dry at some point
    fixedAt: null,
  };
}

// The incident for one job (the director knows each by its key): only at a pool whose room has that job, and blind to the other's.
const roomIncident = (kind) => {
  const J = JOBS[kind],
    mine = (sim) => (sim.leak?.kind === kind ? sim.leak : null);
  const system = {
    key: kind,
    init(sim) {
      sim.leak = null;
    },
    isActive: (sim) => active(mine(sim)),
    // Only where the pool has such a room, and never while the last one's coaches are still down there.
    canStart: (sim) => roomJob(sim.venue) === kind && !sim.leak,
    // Once the pool has run dry, the swimmers in it stand on its floor (in frozen springs: in the icy water): the lanes stop, as for
    // a cannonball (chaos.mjs crowdPanic).
    crowdPanic: (sim) => !!mine(sim)?.empty,
    describe(sim) {
      const L = mine(sim);
      if (!L) return "";
      const below = sim.coaches.filter((c) => c.below).length;
      return (
        "stage " +
        L.stage +
        " · " +
        J.log.level +
        " " +
        Math.round(L.level * 100) +
        "%" +
        (below ? ` · ${below} below` : "") +
        (sim.coaches.some((c) => c.carry === J.tool) ? " · " + J.log.tool : "") +
        (L.helpers.length
          ? " · " + J.log.working + (L.helpers.length > 1 ? ` (${L.helpers.length})` : "")
          : "") +
        (sim.coaches.some((c) => c.pole) ? " · on the pipe" : "")
      );
    },
    detail(sim) {
      const L = mine(sim);
      if (!L) return null;
      return {
        stage: L.stage,
        level: +L.level.toFixed(2),
        done: +L.progress.toFixed(2),
        below: sim.coaches.filter((c) => c.below).length,
        falls: sim.stats.leakFalls || 0,
        at: sim.coaches.find((c) => c.below) && {
          x: +rx(sim.coaches.find((c) => c.below).x).toFixed(1),
          z: +rz(sim.coaches.find((c) => c.below).z).toFixed(1),
        },
      };
    },
    start(sim) {
      if (roomJob(sim.venue) !== kind || sim.leak) return false;
      sim.leak = newLeak(sim, kind);
      const door = sim.venue.leak.door;
      sim.emit("chaos", { kind });
      sim.incident(kind, door, {});
      sim.emit(J.events.start, { x: door.x, z: door.z });
      sim.emit("toast", { text: J.says.start, warning: true });
      return true;
    },
    update(sim, dt) {
      const L = mine(sim);
      if (!L) return;
      const playing = sim.status === "playing";
      if (playing) L.elapsed += dt;
      if (L.stage === "leaking") {
        L.level = Math.max(0, 1 - L.elapsed / T.clock);
        if (L.level <= 0) runDry(sim, L);
      }
      if (L.empty && playing)
        // Stranded on the dry floor (or in icy water): cross, and crosser the longer it lasts (and gone, if it lasts too long).
        for (const p of sim.people) {
          if (p.status !== "swim" || p.racer) continue;
          p.h = Math.max(0, p.h - T.mad * dt);
          if (p.h <= 0) sim.lose(p);
        }
      if (active(L)) hammer(sim, L, dt);
      else {
        L.flood = Math.max(0, L.flood - dt / T.drain);
        if (L.stage === "refill") {
          L.level = Math.min(1, L.level + dt / T.refill);
          if (L.empty && L.level >= T.resume) {
            L.empty = false;
            sim.emit(J.events.swim, {});
          }
          if (L.level >= 1) {
            L.stage = "done";
            sim.emit(J.events.full, {});
          }
        }
        // (gone once the water is back and nobody is still down there)
        if (L.stage === "done" && !sim.coaches.some((c) => c.below)) sim.leak = null;
      }
    },
    interactions(sim, options) {
      const L = mine(sim),
        c = sim.coach;
      if (!L || !c.below || c.pole || c.hammering) return;
      const at = { x: rx(c.x), z: rz(c.z) },
        { hammer: HAMMER, crack: CRACK } = leakPlan(sim.venue);
      // The hammer on the workbench (from the floor beside it), or the wood on its pile.
      if (!c.carry && L.hammers > 0 && Math.hypot(at.x - HAMMER.x, at.z - HAMMER.z) <= HAMMER.reach)
        options.push({
          kind: J.take[0],
          label: J.take[1],
          x: wx(HAMMER.x),
          z: wz(HAMMER.z),
          y: HAMMER.y,
          rank: -300 + Math.hypot(at.x - HAMMER.x, at.z - HAMMER.z),
          run: () => takeHammer(sim, L),
        });
      // (put back on the bench, the hands free again)
      if (c.carry === J.tool && Math.hypot(at.x - HAMMER.x, at.z - HAMMER.z) <= HAMMER.reach)
        options.push({
          kind: J.back[0],
          label: J.back[1],
          x: wx(HAMMER.x),
          z: wz(HAMMER.z),
          y: HAMMER.y,
          rank: 30,
          run: () => returnHammer(sim, L),
        });
      // The crack in the tank, the hammer in hand; the furnace's mouth, the wood in his arms.
      if (active(L) && c.carry === J.tool && atCrack(CRACK, c))
        options.push({
          kind: J.work[0],
          label: L.helpers.length ? J.work[2] : J.work[1],
          x: wx(CRACK.x),
          z: wz(CRACK.z),
          y: 0.3,
          rank: -330 + Math.hypot(at.x - CRACK.x, at.z - CRACK.z),
          run: () => beginHammer(sim, L),
        });
    },
    // Off the deck a coach goes back up by walking into the door at the top of the stairs: the hammer stays on the bench.
    returnItem(sim) {
      if (sim.coach.carry !== J.tool) return undefined;
      const L = mine(sim);
      return L ? returnHammer(sim, L) : false;
    },
    alert(sim, alerts) {
      const L = mine(sim),
        c = sim.coach;
      if (!active(L)) return;
      if (!c.below) {
        const d = sim.venue.leak.door;
        alerts.push({
          kind,
          icon: J.alerts.door[0],
          label: J.alerts.door[1],
          x: d.x,
          z: d.z,
          y: 2.6,
          urgency: L.level < 0.35 ? 84 : 66,
        });
        return;
      }
      // (none once he is there: the wheel says the rest)
      const { hammer: HAMMER, crack: CRACK } = leakPlan(sim.venue),
        has = c.carry === J.tool;
      if (c.hammering || (has && atCrack(CRACK, c))) return;
      const to = has ? CRACK : HAMMER,
        [icon, label] = has ? J.alerts.work : J.alerts.tool;
      alerts.push({
        kind,
        icon,
        label,
        x: wx(to.x),
        z: wz(to.z),
        y: to === CRACK ? 2.4 : 1.8,
        urgency: L.helpers.length ? 40 : 70,
      });
    },
    hint(sim) {
      const L = mine(sim),
        c = sim.coach;
      if (!active(L)) return "";
      if (!c.below) return J.hints.deck;
      if (c.carry !== J.tool) return J.hints.tool;
      return L.helpers.length ? J.hints.working : J.hints.work;
    },
    // (the old banner: incident-cards.mjs takes whether it is on, and its gauge, the water or the warmth left, from here)
    panel(sim) {
      const L = mine(sim);
      if (!active(L)) return null;
      return {
        icon: J.panel.icon,
        title: L.empty ? J.panel.empty : J.panel.on,
        task: system.hint(sim),
        timer: L.level,
        steps: [],
      };
    },
    // The wheel over the tank's crack (app.mjs draws a system's wheel where it says).
    wheel(sim) {
      const L = mine(sim);
      // (only for a coach down there, and once someone has started on it)
      if (!active(L) || !sim.coach.below || !(L.progress > 0 || L.helpers.length)) return null;
      const CRACK = leakPlan(sim.venue).crack;
      return {
        x: wx(CRACK.x),
        z: wz(CRACK.z),
        y: 2.6,
        icon: J.wheel,
        ring: L.progress,
        team: teamTag(sim, L.helpers),
      };
    },
  };
  return system;
};
export const Leak = roomIncident("leak");
export const Furnace = roomIncident("furnace");

// ---- the pool running dry, and the fix ----------------------------------------------------------------------------------------

function runDry(sim, L) {
  const J = JOBS[L.kind];
  L.stage = "empty";
  L.empty = L.emptied = true;
  L.level = 0;
  sim.score -= T.penalty;
  sim.stats[J.stats.empty] = (sim.stats[J.stats.empty] || 0) + 1;
  sim.breakStreak(L.kind);
  sim.emit("points", { x: 0, z: 0, value: -T.penalty });
  sim.emit(J.events.empty, { x: 0, z: 0 });
  sim.incident(J.events.empty, { x: 0, z: 0 }, {});
  sim.emit("toast", { text: J.says.empty + " −" + T.penalty, warning: true });
}
function fixed(sim, L) {
  const J = JOBS[L.kind],
    value = L.emptied ? T.late : T.reward + T.dry,
    team = L.helpers.length;
  for (const c of sim.coaches) {
    c.hammering = c.hammerLatched = false;
    // (the hammers back on the bench, or the wood all in the fire: the job is done)
    if (c.carry === J.tool) {
      c.carry = null;
      L.hammers++;
    }
  }
  L.helpers = [];
  L.stage = "refill";
  L.fixedAt = L.elapsed;
  L.progress = 1;
  const at = leakWorld(leakPlan(sim.venue).crack);
  sim.score += value;
  sim.stats[J.stats.fixed] = (sim.stats[J.stats.fixed] || 0) + 1;
  sim.stats.prevented++;
  sim.emit("points", { ...at, value });
  sim.save(L.kind, at, value, {});
  sim.emit(J.events.fixed, { ...at, team });
  sim.emit("toast", { text: J.says.fixed + (team > 1 ? " Teamwork!" : "") });
}

// ---- the hammer and the wheel -------------------------------------------------------------------------------------------------

function atCrack(CRACK, c) {
  return !c.pole && c.y < 0.08 && Math.hypot(rx(c.x) - CRACK.x, rz(c.z) - CRACK.z) <= CRACK.reach + 1e-9;
}
function takeHammer(sim, L) {
  const c = sim.coach;
  if (!sim.canInteract() || c.carry || L.hammers <= 0) return false;
  c.carry = JOBS[L.kind].tool;
  c.carryOwner = null;
  L.hammers--;
  sim.feedback("pickup");
  return true;
}
function returnHammer(sim, L) {
  const c = sim.coach;
  if (c.carry !== JOBS[L.kind].tool) return false;
  c.carry = null;
  c.hammering = c.hammerLatched = false;
  L.hammers++;
  sim.feedback("pickup");
  return true;
}
// A coach presses E at the crack (run as that coach: the actor). With the key down: he hammers while it is held. Clicked or tapped:
// until he moves.
function beginHammer(sim, L) {
  const c = sim.coach;
  c.hammering = true;
  c.hammerLatched = !c.holding;
  c.vx = c.vz = 0;
  const before = L.helpers.length;
  if (joinTeam(L.helpers, sim.actor ?? 0) && before > 0)
    sim.emit("team-up", {
      ...leakWorld(leakPlan(sim.venue).crack),
      kind: L.kind,
      helpers: L.helpers.length,
    });
  return true;
}
function hammer(sim, L, dt) {
  const playing = sim.status === "playing",
    J = JOBS[L.kind],
    P = leakPlan(sim.venue),
    CRACK = P.crack,
    WORK = P.work;
  L.helpers = L.helpers.filter((i) => {
    const c = sim.coaches[i];
    if (!c) return false;
    const moving = !!(c.input?.x || c.input?.z),
      holding = c.holding || (c.hammerLatched && !moving),
      on = c.below && c.hammering && holding && c.carry === J.tool && atCrack(CRACK, c) && playing;
    if (!on) c.hammering = c.hammerLatched = false;
    return on;
  });
  if (!L.helpers.length) {
    L.progress = Math.max(0, L.progress - dt / T.release);
    L.beat = 0;
    return;
  }
  // Each to a place of his own at the tank (the plan's `work`, the first in front), facing it.
  L.helpers.forEach((i, k) => {
    const c = sim.coaches[i],
      spot = WORK[Math.min(k, WORK.length - 1)],
      dx = wx(spot.x) - c.x,
      dz = wz(spot.z) - c.z,
      d = Math.hypot(dx, dz),
      step = Math.min(d, 2.4 * dt);
    if (d > 1e-4 && !blockedAt(P, rx(c.x) + (dx / d) * step, rz(c.z) + (dz / d) * step, c.ground)) {
      c.x += (dx / d) * step;
      c.z += (dz / d) * step;
    }
    c.vx = c.vz = 0;
    c.angle = Math.atan2(wx(CRACK.x) - c.x, wz(CRACK.z) - c.z);
  });
  L.progress = clamp(L.progress + dt / teamTime(T.times, L.helpers.length), 0, 1);
  // (a blow at each of the Hammer clip's impacts, 0.333 s into each 0.71 s loop: the view's clang and spark)
  const beat = (L.beat || 0) + dt;
  if (
    Math.floor((beat - HAMMER_BEAT.impact) / HAMMER_BEAT.loop) !==
    Math.floor(((L.beat || 0) - HAMMER_BEAT.impact) / HAMMER_BEAT.loop)
  )
    sim.emit(J.events.beat, { ...leakWorld(CRACK), helpers: L.helpers.length });
  L.beat = beat;
  if (L.progress >= 1) fixed(sim, L);
}

// ---- the door on the deck, and the one at the top of the stairs ---------------------------------------------------------------

// A coach on the deck walking into the PLANT ROOM door while the pool leaks goes down (coach.mjs, after his own step).
export function leakDoor(sim, c) {
  const L = sim.leak,
    door = sim.venue.leak?.door;
  // (just up from the plant room, the stick that took him up points into this door too: it must let go first)
  if (c.downHeld && door && (c.input.x || 0) * door.nx + (c.input.z || 0) * door.nz < T.door.push)
    c.downHeld = false;
  if (c.downHeld || !active(L) || !door || c.below || c.swimming || c.waterTransition || c.wading || c.busy)
    return false;
  if (c.y > 0.05 || c.slipTime > 0 || c.calming || c.massaging) return false;
  const into = (c.input.x || 0) * door.nx + (c.input.z || 0) * door.nz,
    along = Math.abs((c.x - door.x) * door.nz - (c.z - door.z) * door.nx),
    off = (door.x - c.x) * door.nx + (door.z - c.z) * door.nz;
  if (into < T.door.push || along > T.door.reach || off > T.door.depth) return false;
  goDown(sim, c);
  return true;
}
function goDown(sim, c) {
  // (nothing goes down below with him: it stays on the deck, hands.mjs)
  if (dropOn(sim) && c.carry && !isRoomTool(c.carry)) letFall(sim);
  const door = sim.venue.leak.door;
  c.below = true;
  c.x = wx(SPAWN.x);
  c.z = wz(SPAWN.z);
  c.ground = LANDING.top;
  c.y = c.vy = c.vx = c.vz = 0;
  c.angle = SPAWN.angle;
  c.dashTime = c.jumpBuffer = 0;
  c.pole = null;
  c.scramble = null;
  c.lastDry = { x: SPAWN.x, z: SPAWN.z, ground: LANDING.top };
  // (the stick that walked him into the deck's door points at the door up here too: it must let go before that door takes him
  // back up)
  c.upHeld = true;
  c.goal = null;
  sim.stats.leakTrips = (sim.stats.leakTrips || 0) + 1;
  sim.emit("leak-door", { down: true, x: door.x, z: door.z, coach: c.index ?? 0 });
}
function goUp(sim, c) {
  const door = sim.venue.leak.door,
    L = sim.leak;
  if (isRoomTool(c.carry)) {
    c.carry = null;
    if (L) L.hammers++;
  }
  c.below = false;
  c.hammering = c.hammerLatched = false;
  c.pole = null;
  c.scramble = null;
  c.ground = 0;
  c.y = c.vy = c.vx = c.vz = 0;
  c.x = door.x - door.nx * 0.75;
  c.z = door.z - door.nz * 0.75;
  c.angle = Math.atan2(-door.nx, -door.nz);
  c.jumpBuffer = 0;
  c.upHeld = false;
  c.downHeld = true;
  sim.emit("leak-door", { down: false, x: c.x, z: c.z, coach: c.index ?? 0 });
}

// ---- a coach in the plant room: running, jumping, slipping, swinging ---------------------------------------------------------

// One tick of a coach who is down here (coach.mjs updateCoach, instead of the deck's). Reads his input; moves him by the plan.
export function coachBelow(sim, c, dt) {
  const L = sim.leak,
    P = leakPlan(sim.venue),
    flood = underfoot(L),
    J = JOBS[roomJob(sim.venue)];
  c.feedback = Math.max(0, (c.feedback || 0) - dt);
  c.landing = Math.max(0, (c.landing || 0) - dt);
  c.slipTime = Math.max(0, (c.slipTime || 0) - dt);
  c.slipCooldown = Math.max(0, (c.slipCooldown || 0) - dt);
  c.regrab = Math.max(0, (c.regrab || 0) - dt);
  c.dashTime = 0;
  c.onIce = c.sliding = c.wading = false;
  // Scrambling out of the water to the last dry spot (after the slip).
  if (c.scramble) {
    const s = c.scramble;
    s.t = Math.min(1, s.t + dt / BELOW.scramble);
    const e = s.t * s.t * (3 - 2 * s.t);
    c.x = wx(s.fx + (s.tx - s.fx) * e);
    c.z = wz(s.fz + (s.tz - s.fz) * e);
    c.ground = s.tg;
    // (higher over the spikes of ice)
    c.y = Math.max(0, s.fg + (s.tg - s.fg) * e + Math.sin(s.t * Math.PI) * (J.ice ? 1.2 : 0.7) - s.tg);
    c.vx = c.vz = c.vy = 0;
    c.angle = Math.atan2(s.tx - s.fx, s.tz - s.fz) || c.angle;
    c.state = "Scrambling out";
    if (s.t >= 1) {
      c.scramble = null;
      c.y = 0;
      c.landing = 0.18;
    }
    return;
  }
  if (c.pole) return swing(sim, P, c, dt);
  if (c.slipTime > 0) {
    c.vx = c.vz = 0;
    c.jumpBuffer = 0;
    c.state = J.oops;
    if (c.slipTime <= dt + 1e-9 && c.wetFrom) {
      if (c.iced) sim.emit("ice-free", { x: c.x, z: c.z });
      c.iced = false;
      scrambleBack(c);
    }
    return;
  }
  if (c.hammering) {
    c.vx = c.vz = 0;
    c.jumpBuffer = 0;
    c.state = J.does;
    return;
  }
  const x0 = rx(c.x),
    z0 = rz(c.z);
  let feet = (c.ground || 0) + c.y;
  const grounded = c.y <= 1e-6 && c.vy <= 0;
  // The way up at the top of the stairs: walk into the door (once the stick that brought him down has let go).
  if (c.upHeld && (c.input.z || 0) >= -0.3) c.upHeld = false;
  if (
    !c.upHeld &&
    grounded &&
    c.ground >= LANDING.top - 0.01 &&
    z0 < UPPER_DOOR.z + 0.75 &&
    Math.abs(x0 - UPPER_DOOR.x) < UPPER_DOOR.half + 0.2 &&
    (c.input.z || 0) < -0.3
  )
    return goUp(sim, c);
  if (c.jumpBuffer > 0 && grounded) {
    c.vy = BELOW.jump;
    c.jumpBuffer = 0;
    sim.emit("jump", { x: c.x, z: c.z });
  }
  c.jumpBuffer = Math.max(0, c.jumpBuffer - dt);
  const air = !(c.y <= 1e-6 && c.vy <= 0),
    pushing = !!(c.input.x || c.input.z),
    accel = air ? (pushing ? BELOW.airAccel : BELOW.airBrake) : pushing ? BELOW.accel : BELOW.brake,
    dx = (c.input.x || 0) * BELOW.speed - c.vx,
    dz = (c.input.z || 0) * BELOW.speed - c.vz,
    k = Math.min(1, (accel * dt) / Math.max(1e-6, Math.hypot(dx, dz)));
  c.vx += dx * k;
  c.vz += dz * k;
  // Across the room, the walls and the sides of things stopping him (a stair or a low pallet is stepped up onto; in the air only
  // what is higher than his feet stops him).
  const step = air ? 0.02 : BELOW.step,
    slices = Math.max(1, Math.ceil((Math.max(Math.abs(c.vx), Math.abs(c.vz)) * dt) / 0.08));
  let x = x0,
    z = z0;
  // (a body already caught in something, an edge stepped off at a slant, walks free of it)
  const caught = blockedAt(P, x0, z0, feet, step);
  for (let i = 0; i < slices; i++) {
    const nx = x + (c.vx * dt) / slices;
    if (caught || !blockedAt(P, nx, z, feet, step)) x = nx;
    else c.vx = 0;
    const nz = z + (c.vz * dt) / slices;
    if (caught || !blockedAt(P, x, nz, feet, step)) z = nz;
    else c.vz = 0;
  }
  if (Math.hypot(c.vx, c.vz) > 0.12) c.angle = Math.atan2(c.vx, c.vz);
  // Up and down: a step up or down walked onto, or a fall (and a landing) under gravity.
  let ground;
  if (!air) {
    ground = groundAt(P, x, z, feet + BELOW.step);
    if (ground < feet - BELOW.step - 0.05) {
      // (off an edge: he falls)
      c.vy = 0;
    } else feet = ground;
  } else ground = groundAt(P, x, z, feet + 0.02);
  if (feet > ground + 1e-6 || c.vy > 0) {
    c.vy -= BELOW.gravity * dt;
    const next = feet + c.vy * dt;
    const under = groundAt(P, x, z, Math.max(feet, next) + 0.001);
    // The overhead pipe: his hands reach it on the way up or down, near enough under it.
    if (grab(sim, P, c, x, z, next)) {
      c.x = wx(x);
      c.z = wz(z);
      return;
    }
    if (next <= under && c.vy <= 0) {
      feet = under;
      ground = under;
      c.vy = 0;
      c.landing = 0.18;
      sim.emit("land", { x: wx(x), z: wz(z) });
    } else {
      feet = next;
      ground = under;
    }
  }
  c.x = wx(x);
  c.z = wz(z);
  c.ground = ground;
  c.y = Math.max(0, feet - ground);
  if (c.y <= 1e-6) {
    c.y = 0;
    // Feet in the water: down he goes, and back to the last dry spot. On dry ground: this is the last dry spot.
    if (ground <= 0.001 && wetAt(P, x, z, flood)) slipIn(sim, c, x, z);
    else c.lastDry = { x, z, ground };
  }
  c.state = c.y > 0 ? "Jumping" : Math.hypot(c.vx, c.vz) > 0.2 ? "On the move" : "Ready to help";
}

// In the water: the wet spot's slip (incidents/wet.mjs), then a scramble back to where he last stood dry. Among the spikes of ice the
// same, only frozen stiff for as long (`iced`: the view's).
function slipIn(sim, c, x, z) {
  const J = JOBS[roomJob(sim.venue)];
  c.slipTime = c.slipLength = BELOW.slip;
  c.vx = c.vz = c.vy = 0;
  c.wetFrom = { x, z };
  sim.stats.leakFalls = (sim.stats.leakFalls || 0) + 1;
  if (J.ice) c.iced = true;
  sim.emit(J.events.touch, { x: c.x, z: c.z, below: true });
  sim.emit("coach-slip", { x: c.x, z: c.z, wet: true, below: true });
}
function scrambleBack(c) {
  const to = c.lastDry || { x: SPAWN.x, z: SPAWN.z, ground: LANDING.top };
  c.scramble = { fx: c.wetFrom.x, fz: c.wetFrom.z, fg: 0, tx: to.x, tz: to.z, tg: to.ground, t: 0 };
  c.wetFrom = null;
}

// A pipe: caught when his hands come within reach of it from under it, near enough across it, within its length.
function grab(sim, P, c, x, z, feet) {
  if (c.regrab > 0 || polesUp(sim)) return false;
  for (let i = 0; i < P.poles.length; i++) {
    const pole = P.poles[i];
    if (x < pole.minX || x > pole.maxX) continue;
    const hands = feet + SWING.hang;
    if (hands < pole.y - SWING.reach || hands > pole.y + SWING.over) continue;
    const across = z - pole.z;
    if (Math.abs(across) > SWING.grab) continue;
    const a = Math.asin(clamp(across / SWING.hang, -0.9, 0.9)),
      // (a share of his run-up becomes the swing: along it, at his middle)
      w = ((c.vz * Math.cos(a) + c.vy * Math.sin(a)) / SWING.arm) * SWING.carry;
    // (`at`: which of the room's pipes)
    c.pole = { a, w, x, at: i };
    c.vx = c.vz = c.vy = 0;
    c.angle = c.vz >= 0 && w >= 0 ? 0 : Math.PI;
    placeOnSwing(P, c);
    sim.stats.leakSwings = (sim.stats.leakSwings || 0) + 1;
    sim.emit("pole-grab", { x: c.x, z: c.z });
    return true;
  }
  return false;
}
function placeOnSwing(P, c) {
  const s = c.pole,
    f = swingFeet(s, P.poles[s.at]);
  c.x = wx(s.x);
  c.z = wz(f.z);
  c.ground = groundAt(P, s.x, f.z, f.y);
  c.y = Math.max(0.001, f.y - c.ground);
  c.vz = SWING.hang * s.w * Math.cos(s.a);
}
// Hanging from a pipe: the pendulum, pushed along by leaning with it (left or right, along the swing), let go with a jump.
const SUBSTEPS = 4;
function swing(sim, P, c, dt) {
  const s = c.pole,
    push = clamp(c.input.z || 0, -1, 1);
  for (let i = 0; i < SUBSTEPS; i++) swingStep(s, push, dt / SUBSTEPS);
  // He faces the way the swing goes out, for the clip.
  if (Math.abs(s.w) > 0.3) c.angle = s.w > 0 ? 0 : Math.PI;
  c.state = "Swinging";
  if (c.jumpBuffer > 0) {
    c.jumpBuffer = 0;
    const f = swingFeet(s, P.poles[s.at]),
      v = swingRelease(s);
    c.pole = null;
    c.regrab = SWING.regrab;
    c.x = wx(s.x);
    c.z = wz(f.z);
    c.ground = groundAt(P, s.x, f.z, f.y);
    c.y = Math.max(0.001, f.y - c.ground);
    c.vx = 0;
    c.vz = v.vz;
    c.vy = v.vy;
    sim.emit("pole-release", { x: c.x, z: c.z });
    return;
  }
  placeOnSwing(P, c);
}
