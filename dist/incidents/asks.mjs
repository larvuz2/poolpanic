// 🙌 😰 Asks on the deck (25 December 2026, the creator: "there's always something to do"). Two small, optional jobs, an icon over
// a guest like a coaching tip (tips.mjs), no sticker and no sting:
//   - a high ten: a happy guest on the way out stops for a few seconds. A coach who gets to them and presses E raises both arms,
//     the guest hops, and it is a few points and one more for the streak. Missed, they just walk on: it costs nothing.
//   - a nervous guest in the line: they will not go in until a coach has had a word (E beside them). Their patience stops while
//     they are nervous, and after a while they get over it alone, a little less happy: a lane is never held up for long.
// Some guests are so by themselves (`chance`, 25 December 2026: left to the director alone, a tester met one in eight shifts), never
// while the deck is full; the flow director starts them too when it is quiet (`filler`); `triggerChaos("asks")` as well. Never counted as an
// incident (`isActive` stays false), and their numbers come from a random stream of their own, so nothing else in the shift moves.
import { flowOn } from "../flow.mjs";

export const ASK_TUNING = {
  reach: 1.9, // m
  highTen: {
    chance: 0.3, // the share of happy guests going home who would like one…
    perShift: 4, // …the limit for one coach…
    perShiftCrew: 6, // …and for a crew
    gap: 10, // s between two
    wait: 6, // s a guest stands waiting for it
    cheer: 0.9, // s of hopping after it
    points: 25,
    door: 3.5, // m: not asked this near the door
  },
  nervous: {
    chance: 0.15, // the share of guests in the line who are
    perShift: 3,
    perShiftCrew: 4,
    gap: 18,
    wait: 12, // s before they get over it alone
    points: 30,
    mood: 8, // happiness a word gives
    missed: 3, // and what getting over it alone costs
    calm: 45, // only a guest at least this happy turns nervous
  },
};
const T = ASK_TUNING;
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const THANKS = ["Thanks, coach!", "Okay… here I go!", "I can do this!"];

function asksRandom(sim) {
  if (!sim.askSeed) sim.askSeed = (sim.seed ^ 0x165667b1) >>> 0 || 13;
  sim.askSeed = (Math.imul(sim.askSeed, 1664525) + 1013904223) >>> 0;
  return sim.askSeed / 4294967296;
}

// A guest walking out happy, on foot on the open deck, far enough from the door to stand a moment.
function canHighTen(sim, p) {
  if (p.status !== "exit" || !p.served || p.h < 70 || p.askedTen || !p.path?.length) return false;
  if (p.wheelchair || p.toChair || p.rescueRecover || p.racer || p.slipTime > 0 || p.type === "daredevil")
    return false;
  if (p.exitPhase === "water" || p.exitPhase === "climb") return false;
  if (!sim.venue.isDeck(p.x, p.z, sim.level, 0.2)) return false;
  const door = sim.venue.arrival;
  return gap(p, door.at(p.side, "outside")) > T.highTen.door;
}
// A guest standing in a line the coach sends from: not where guests walk in by themselves, nor where the kids run about, nor the
// lifts of the roof, and nobody with something else on their mind already.
function canBeNervous(sim, p) {
  if (sim.venue.waves || sim.venue.kids || sim.venue.roof || sim.config.tutorial) return false;
  // (in the line, or on the way in to it: their nerves wait until they get there)
  const coming = p.status === "arriving";
  if (!coming && (p.status !== "queue" || p.path?.length)) return false;
  if (p.askedNerves || p.h < T.nervous.calm) return false;
  if (p.problem || p.stomachWarning || p.sick || p.vip || p.chill || p.racer) return false;
  return p.type !== "daredevil" && p.type !== "child" && !(p.annoyedTime > 0) && !(p.karenAnnoyed > 0);
}
// One of those who could, from the asks' stream (nobody when none can).
function pick(sim, can) {
  let n = 0;
  for (const p of sim.people) if (can(sim, p)) n++;
  if (!n) return null;
  let k = Math.floor(asksRandom(sim) * n);
  for (const p of sim.people) if (can(sim, p) && k-- === 0) return p;
  return null;
}
const open = (sim) => sim.status === "playing" && !sim.rescue && !sim.cleanup && !sim.closed;
const someone = (sim, can) => sim.people.some((p) => can(sim, p));

export function startHighTen(sim, p = pick(sim, canHighTen)) {
  if (!p || !open(sim)) return false;
  p.askedTen = true;
  p.highTen = T.highTen.wait;
  sim.highTenCount = (sim.highTenCount || 0) + 1;
  sim.highTenAt = sim.arrivalTime;
  sim.stats.asked = (sim.stats.asked || 0) + 1;
  sim.emit("ask-open", { id: p.id, x: p.x, z: p.z, kind: "high-ten", text: "High ten!" });
  return true;
}
export function startNervous(sim, p = pick(sim, canBeNervous)) {
  if (!p || !open(sim)) return false;
  p.askedNerves = true;
  p.nervous = T.nervous.wait;
  sim.nervousCount = (sim.nervousCount || 0) + 1;
  sim.nervousAt = sim.arrivalTime;
  sim.stats.asked = (sim.stats.asked || 0) + 1;
  sim.emit("ask-open", { id: p.id, x: p.x, z: p.z, kind: "nervous", text: "I'm a bit scared…" });
  return true;
}

// The coach answers.
export function highTen(sim, p) {
  if (!(p?.highTen > 0) || p.cheering > 0 || !sim.canInteract()) return false;
  const c = sim.coach;
  if (gap(c, p) > T.reach) return sim.guideTo(p, "Get to " + p.name + " for a high ten!");
  p.cheering = p.highTen = T.highTen.cheer;
  c.highTen = T.highTen.cheer; // (the coach's arms up: scene.mjs)
  c.angle = Math.atan2(p.x - c.x, p.z - c.z);
  const value = T.highTen.points;
  sim.score += value;
  sim.stats.highTens = (sim.stats.highTens || 0) + 1;
  sim.feedback("high-ten", { x: p.x, z: p.z });
  sim.emit("points", { x: p.x, z: p.z, value });
  sim.bumpStreak("ask", p);
  return true;
}
export function reassure(sim, p) {
  if (!(p?.nervous > 0) || !sim.canInteract()) return false;
  const c = sim.coach;
  if (gap(c, p) > T.reach) return sim.guideTo(p, "Go and have a word with " + p.name + ".");
  const line = THANKS[Math.floor(asksRandom(sim) * THANKS.length)];
  p.nervous = 0;
  p.h = Math.min(100, p.h + T.nervous.mood);
  c.angle = Math.atan2(p.x - c.x, p.z - c.z);
  const value = T.nervous.points;
  sim.score += value;
  sim.stats.reassured = (sim.stats.reassured || 0) + 1;
  sim.feedback("reassured", { x: p.x, z: p.z });
  sim.emit("ask-done", { id: p.id, x: p.x, z: p.z, text: line });
  sim.emit("points", { x: p.x, z: p.z, value });
  sim.bumpStreak("ask", p);
  return true;
}

const allowed = (sim, t, count, at) =>
  (count || 0) < (sim.coaches.length > 1 ? t.perShiftCrew : t.perShift) &&
  sim.arrivalTime - (at ?? -Infinity) >= t.gap;
const canTen = (sim) =>
  !sim.config.tutorial &&
  sim.config.duration - sim.time > T.highTen.wait &&
  allowed(sim, T.highTen, sim.highTenCount, sim.highTenAt) &&
  !sim.people.some((p) => p.highTen > 0) &&
  someone(sim, canHighTen);
const canNerves = (sim) =>
  sim.config.duration - sim.time > 20 &&
  allowed(sim, T.nervous, sim.nervousCount, sim.nervousAt) &&
  !sim.people.some((p) => p.nervous > 0) &&
  someone(sim, canBeNervous);
// One of the two, whichever can (either when both can).
function startOne(sim, ten, nerves) {
  if (ten && nerves) return asksRandom(sim) < 0.5 ? startHighTen(sim) : startNervous(sim);
  return ten ? startHighTen(sim) : nerves ? startNervous(sim) : false;
}

export const Asks = {
  key: "asks",
  isActive: () => false,
  // How many want a coach now.
  open(sim) {
    let n = 0;
    for (const p of sim.people) if (p.nervous > 0 || (p.highTen > 0 && !p.cheering)) n++;
    return n;
  },
  canStart: (sim) => open(sim) && (someone(sim, canHighTen) || someone(sim, canBeNervous)),
  start: (sim) => open(sim) && startOne(sim, someone(sim, canHighTen), someone(sim, canBeNervous)),
  filler: {
    weight: 1,
    quick: true,
    can: (sim) => sim.fun?.asks !== false && open(sim) && (canTen(sim) || canNerves(sim)),
    start: (sim) => open(sim) && startOne(sim, canTen(sim), canNerves(sim)),
  },
  describe(sim) {
    let ten = 0,
      nerves = 0;
    for (const p of sim.people) {
      if (p.highTen > 0) ten++;
      if (p.nervous > 0) nerves++;
    }
    return ten || nerves ? "asks: high ten " + ten + " · nervous " + nerves : "";
  },
  update(sim, dt) {
    for (const c of sim.coaches) if (c.highTen > 0) c.highTen = Math.max(0, c.highTen - dt);
    const some = flowOn(sim) && sim.fun.asks !== false && !sim.flow?.full && open(sim);
    for (const p of sim.people) {
      // (each guest is asked once, on the way out and in the line)
      if (some && !p.tenAsked && p.status === "exit" && canHighTen(sim, p)) {
        p.tenAsked = true;
        if (asksRandom(sim) < T.highTen.chance && canTen(sim)) startHighTen(sim, p);
      } else if (some && !p.nervesAsked && p.status === "queue" && canBeNervous(sim, p)) {
        p.nervesAsked = true;
        if (asksRandom(sim) < T.nervous.chance && canNerves(sim)) startNervous(sim, p);
      }
      if (p.highTen > 0) {
        p.highTen -= dt;
        // (gone off some other way: a fish in the pool, a fall)
        if (p.status !== "exit") p.highTen = 0;
        else if (p.highTen > 0 && !p.cheering) {
          const i = sim.nearestCoach(p);
          p.angle = Math.atan2(sim.coaches[i].x - p.x, sim.coaches[i].z - p.z);
        }
        if (p.highTen <= 0) p.highTen = p.cheering = 0;
      }
      if (p.nervous > 0) {
        if (p.status !== "queue" && p.status !== "arriving") p.nervous = 0;
        else if (p.status === "queue" && (p.nervous -= dt) <= 0) {
          p.nervous = 0;
          p.h = Math.max(0, p.h - T.nervous.missed);
          p.deckPenalty = (p.deckPenalty || 0) + T.nervous.missed;
          sim.emit("ask-missed", { id: p.id, x: p.x, z: p.z });
        }
      }
    }
  },
  interactions(sim, options) {
    const c = sim.coach;
    for (const p of sim.people) {
      const ten = p.highTen > 0 && !p.cheering,
        nerves = p.nervous > 0;
      if ((!ten && !nerves) || gap(c, p) > T.reach) continue;
      options.push({
        kind: ten ? "high-ten" : "reassure",
        id: p.id,
        label: ten ? "High ten!" : "Have a word with " + p.name,
        x: p.x,
        z: p.z,
        rank: 0.5 + gap(c, p) * 0.5,
        run: () => (ten ? highTen(sim, p) : reassure(sim, p)),
      });
    }
  },
  hint(sim) {
    const p = sim.people.find((q) => q.nervous > 0);
    return p ? "😰 " + p.name + " wants a word before going in" : "";
  },
};
