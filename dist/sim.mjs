import { dropOn, makeRoom, tripThing, trippedOver } from "./hands.mjs";
import { crewConfig, normalCrew } from "./crew.mjs";
import { canPlace, fitting, rearranged, slideRound, freeSpot } from "./layout.mjs";
import { prepareDeck, resolveDeck, deckHeading } from "./deck-physics.mjs";
import { waitingInWater, heldInWater } from "./rescue.mjs";
import { ChaosController, HOLD_LIMIT } from "./chaos.mjs";
import { flowOn, homeContent } from "./flow.mjs";
import { ENTRY, VENUES, createCoach, withLanes } from "./spatial.mjs";
import { BOOKINGS, applyBooking } from "./bookings.mjs";
import { WetSpots, wetSpotAt, slippedInWet } from "./incidents/wet.mjs";
import { runnerActive } from "./incidents/runner.mjs";
import { influencerAt, trippedOverInfluencer } from "./incidents/influencer.mjs";
import { Massage } from "./incidents/massage.mjs";
import { tickTips } from "./tips.mjs";
import { createBig, BIG } from "./big-moment.mjs";
import {
  riderSpawn,
  walkToRiver,
  tickRiverEnter,
  updateRiver,
  beginRiverExit,
  tickRiverExit,
} from "./river-ride.mjs";
import {
  batherSpawn,
  batherType,
  walkToWaves,
  tickWaveEnter,
  updateWavePool,
  beginWaveExit,
  tickWaveExit,
  toggleWaves,
  createWaves,
} from "./wave-pool.mjs";
import {
  createRoof,
  guestType,
  roofSpawn,
  chillGuest,
  walkToActivity,
  tickRoofEnter,
  updateRooftop,
  beginRoofExit,
  tickRoofExit,
  roofLeaving,
  seatGuest,
} from "./rooftop.mjs";
import { createShip, updateShip, driftDeck, swimLean } from "./ship.mjs";
import {
  createOnsen,
  onsenSpawn,
  sendToSpring,
  walkToSpring,
  tickOnsenEnter,
  beginOnsenExit,
  tickOnsenExit,
  tickCold,
  updateOnsen,
} from "./onsen.mjs";
import {
  createDive,
  diveSpawn,
  sendDiver,
  tickDiver,
  tickTubEnter,
  walkToTub,
  updateDive,
  beginDiveExit,
  tickDiveExit,
  shownType,
} from "./dive.mjs";
import { TUB_LANE } from "./dive-plan.mjs";
export { LANES, STATIONS } from "./spatial.mjs";
export const TYPES = {
  beginner: { label: "Beginner", color: "#71ba54", speed: 0.55, icon: "🐢" },
  intermediate: { label: "Intermediate", color: "#4c97e9", speed: 1, icon: "🏊" },
  advanced: { label: "Pro", color: "#f26857", speed: 1.5, icon: "⚡" },
  aqua: { label: "Aqua aerobics", color: "#b782db", speed: 0, icon: "💦" },
  daredevil: { label: "Daredevil", color: "#f39a2b", speed: 0, icon: "🤸" },
  // The Kids Pool's guests (16 October 2026): children, who run about the deck instead of queueing and paddle about anywhere in the
  // water instead of swimming laps.
  child: { label: "Kid", color: "#ff7eb3", speed: 0.42, icon: "🧒" },
  // Senior Aqua Fit's guests (16 October 2026): slow, stooped walkers, some in wheelchairs, who swim steady lengths.
  senior: { label: "Senior", color: "#e0a458", speed: 0.5, icon: "👵" },
  // The Lazy River's guests (17 October 2026): everyone rides a tube once round the loop (river-ride.mjs).
  rider: { label: "Tuber", color: "#ff9f43", speed: 0.48, icon: "🛟" },
};
// Marco "the Missile", the star VIP (16 October 2026, the creator: in every pool, in more than half the shifts, and always at the
// Aquatic Centre). `STAR_CHANCE` is how often he swims in a shift of any other pool (0.66 since the Rooftop Pool, where nobody
// swims, joined the Kids Pool as a pool without him: still more than half of all shifts).
export const MARCO = { id: "marco", name: "Marco", title: "Marco “the Missile”" };
export const STAR_CHANCE = 0.66;
// The guests a free-play shift adds to its level (the creator: VIPs always): Marco in more than half of them, and VIPs in levels that
// had none, one more every six levels. Drawn from the shift's seed alone, so a replay of the shift has them too. Level 1 (its four
// written guests) has neither.
export function freePlayGuests(seed, level) {
  const L = SHIFTS[level - 1];
  if (!L || level <= 1) return {};
  let s = (seed ^ 0x6d2b79f5) >>> 0;
  s = Math.imul(s ^ (s >>> 15), 2246822507) >>> 0;
  s = Math.imul(s ^ (s >>> 13), 3266489909) >>> 0;
  const r = ((s ^ (s >>> 16)) >>> 0) / 4294967296,
    count = L.vipAt?.length ? 0 : 1 + Math.floor(level / 6),
    vips = count ? Array.from({ length: count }, (_, k) => +((k + 0.6) / (count + 0.2)).toFixed(2)) : null;
  // (and the big moment, Phase 3: about two thirds of the way, from the same number; and the star targets raised by what the new
  // play adds, as the week's are: FREE_PLAY_SCALE)
  const k = FREE_PLAY_SCALE(level);
  return {
    ...(r < STAR_CHANCE && { star: { ...MARCO, at: +(0.25 + (r / STAR_CHANCE) * 0.4).toFixed(2) } }),
    ...(vips && { vipAt: vips }),
    big: { at: +(0.6 + ((r * 7.31) % 1) * 0.1).toFixed(2) },
    thresholds: L.thresholds.map((t) => Math.round((t * k) / 50) * 50),
  };
}
// Free play's star targets (Phase 3, 20 October 2026): the season's levels as they were, raised by what free play adds to them (its
// VIPs and Marco, since 16 October, and coaching tips, the big moment and the livelier streak), level by level, so that the coach
// bot managing lanes and incidents alone (no tips, no service) stays under three stars, about 0.85 of them (season-check.mjs).
const FREE_PLAY = [1, 1.2, 1.2, 1.2, 1.7, 1.2, 1.2, 1, 1.05, 1, 1.45, 1.15, 1.45, 1.45, 1.05, 1, 1, 1, 1, 1];
export const FREE_PLAY_SCALE = (level) => FREE_PLAY[Math.max(1, Math.min(FREE_PLAY.length, level)) - 1];
// How a swimmer shows in the queue and over their head: their type, or a golden VIP crown.
export function swimmerLook(p) {
  // (A golden guest, the fun plan: gold on their tag whoever they are; a happy goodbye pays a star's worth.)
  if (p.golden) {
    const { golden: _g, ...plain } = p,
      look = swimmerLook(plain);
    return { ...look, icon: "✨", label: "Golden · " + look.label, color: "#f2c230" };
  }
  const t = TYPES[p.type];
  // (Nobody swims at the Mountain Hot Springs, Marco neither: he comes to relax, and his tag says so too.)
  if (p.star && p.soaker) return { ...t, icon: "♨️", label: "VIP · Hot tub", color: "#e9a92b" };
  if (p.star) return { ...t, icon: "🚀", label: "VIP · The Missile", color: "#e9a92b" };
  // (A guest who only comes for the hot water is tagged Hot tub, never Beginner, Intermediate or Pro: the Jumping Pool's hot tub
  // guests, dive.mjs, and every guest at the Mountain Hot Springs, onsen.mjs. And the Jumping Pool's show-off, who says they are a
  // Pro until checked.)
  if (p.tubOnly || p.soaker) {
    const look = { ...t, icon: "♨️", label: "Hot tub", color: "#e8875a" };
    return p.vip ? { ...look, icon: "👑", label: "VIP · Hot tub", color: "#e9a92b" } : look;
  }
  if (p.bluff && shownType(p) !== p.type) {
    const look = { ...TYPES.advanced, icon: "😎", label: "Show-off (Pro?)", color: "#f0a83a" };
    return p.vip ? { ...look, icon: "👑", label: "VIP · Show-off (Pro?)", color: "#e9a92b" } : look;
  }
  if (p.racer) return { ...t, icon: "🏁", label: "Racer", color: "#e2533f" };
  // (The Lazy River's guests, Phase 3: a thrill-seeker or a chiller, for the way round: river-ride.mjs ROUTES.)
  if (p.type === "rider" && p.thrill !== undefined) {
    const look = p.thrill
      ? { ...t, icon: "⚡", label: "Thrill-seeker", color: "#ff7a3d" }
      : { ...t, icon: "🐢", label: "Chiller", color: "#5fbf8f" };
    return p.vip ? { ...look, icon: "👑", label: "VIP · " + look.label, color: "#e9a92b" } : look;
  }
  return p.vip ? { ...t, icon: "👑", label: "VIP · " + t.label, color: "#e9a92b" } : t;
}
// A season is a list of shifts. `chaos` entries pick one incident from `kinds` at a seeded time inside
// `window` (seconds of play); `maxChaos` caps how many incidents may run at once. `twist` entries change the rules
// partway through: { kind: "rush" | "closure" | "team" | "class", at: fraction of the shift } (incidents/twist.mjs).
export const SHIFTS = [
  {
    name: "Morning dip",
    duration: 30,
    total: 4,
    thresholds: [150, 300, 400],
    finChance: 0,
    workoutSeconds: 8,
    closingPenalty: 0,
  },
  {
    name: "Lunch rush",
    duration: 60,
    total: 8,
    thresholds: [600, 1000, 1400],
    twist: [{ kind: "rush", at: 0.5, count: 3 }],
  },
  { name: "Peak panic", duration: 90, total: 14, thresholds: [1100, 1800, 2500] },
  {
    name: "Fin club",
    duration: 120,
    total: 20,
    thresholds: [1800, 2900, 3800],
    finChance: 0.55,
    intro: "dog",
    chaos: [
      { kinds: ["dog"], window: [34, 52] },
      { kinds: ["karen"], window: [74, 94] },
    ],
  },
  {
    name: "Aqua hour",
    duration: 120,
    total: 21,
    thresholds: [1800, 2900, 3900],
    mix: [0.18, 0.43, 0.6],
    intro: "fish",
    chaos: [{ kinds: ["fish"], window: [35, 60] }],
    twist: [{ kind: "class", at: 0.5 }],
  },
  {
    name: "Fast company",
    duration: 120,
    total: 22,
    thresholds: [2000, 3100, 4400],
    mix: [0.19, 0.43, 0.9],
    intro: "carl",
    chaos: [{ kinds: ["carl"], window: [35, 60] }],
  },
  {
    name: "Mixed company",
    duration: 135,
    total: 23,
    thresholds: [2100, 3300, 4500],
    mix: [0.36, 0.53, 0.78],
    intro: "outage",
    chaos: [{ kinds: ["outage"], window: [45, 75] }],
  },
  {
    name: "The relay",
    duration: 135,
    total: 24,
    thresholds: [2200, 3500, 4700],
    finChance: 0.52,
    chaos: [
      { kinds: ["dog", "fish"], window: [28, 50] },
      { kinds: ["carl", "outage"], window: [72, 96] },
    ],
    twist: [{ kind: "closure", at: 0.5 }],
  },
  {
    name: "Championship day",
    duration: 150,
    total: 26,
    thresholds: [2300, 3700, 5000],
    mix: [0.21, 0.47, 0.86],
    finChance: 0.44,
    chaos: [
      { kinds: ["fish", "dog"], window: [24, 42] },
      { kinds: ["carl", "outage"], window: [58, 80] },
      { kinds: ["dog", "fish", "carl"], window: [96, 118] },
    ],
  },
  {
    name: "Pool legend",
    duration: 150,
    total: 27,
    thresholds: [2400, 3900, 5300],
    mix: [0.27, 0.49, 0.77],
    finChance: 0.5,
    maxChaos: 2,
    chaos: [
      { kinds: ["fish", "carl"], window: [20, 36] },
      { kinds: ["outage", "dog"], window: [44, 66] },
      { kinds: ["dog", "carl", "fish", "outage"], window: [84, 110] },
    ],
    twist: [
      { kind: "team", at: 0.4 },
      { kind: "closure", at: 0.68 },
    ],
  },
  // Season two: Splash Park. Five lanes and a trampoline whose splash zone is lane 5.
  {
    name: "Splash landing",
    venue: "resort",
    lighting: "day",
    duration: 120,
    total: 18,
    thresholds: [2200, 3400, 4600],
    daredevilAt: [0.2, 0.52, 0.82],
    jumpPatience: 16,
    intro: "trampoline",
  },
  {
    name: "Flip Friday",
    venue: "resort",
    lighting: "day",
    duration: 135,
    total: 22,
    thresholds: [2600, 4000, 5400],
    daredevilAt: [0.16, 0.42, 0.68, 0.9],
    jumpPatience: 14,
    chaos: [{ kinds: ["fish"], window: [40, 62] }],
    twist: [{ kind: "rush", at: 0.5 }],
  },
  {
    name: "Beach party",
    venue: "resort",
    lighting: "sunset",
    duration: 135,
    total: 24,
    thresholds: [3000, 4600, 6300],
    mix: [0.22, 0.5, 0.82],
    daredevilAt: [0.2, 0.5, 0.8],
    jumpPatience: 13,
    chaos: [
      { kinds: ["carl"], window: [28, 46] },
      { kinds: ["dog"], window: [76, 98] },
    ],
  },
  {
    name: "Moonlight swim",
    venue: "resort",
    lighting: "night",
    duration: 150,
    total: 26,
    thresholds: [3300, 5000, 6800],
    daredevilAt: [0.18, 0.42, 0.66, 0.9],
    jumpPatience: 12,
    chaos: [
      { kinds: ["outage"], window: [36, 56] },
      { kinds: ["fish", "carl"], window: [88, 110] },
    ],
    twist: [{ kind: "closure", at: 0.5 }],
  },
  {
    name: "Lantern night",
    venue: "resort",
    lighting: "night",
    duration: 165,
    total: 30,
    thresholds: [3500, 5300, 7200],
    mix: [0.25, 0.5, 0.8],
    finChance: 0.45,
    daredevilAt: [0.12, 0.32, 0.52, 0.72, 0.9],
    jumpPatience: 11,
    maxChaos: 2,
    chaos: [
      { kinds: ["fish", "dog"], window: [24, 42] },
      { kinds: ["outage", "carl"], window: [58, 82] },
      { kinds: ["dog", "carl", "fish", "outage"], window: [100, 128] },
    ],
    twist: [
      { kind: "team", at: 0.4 },
      { kind: "closure", at: 0.7 },
    ],
  },
  // Season two, part two. The Moonlight chunk ends with a midnight rush; then the Sunset Lagoon, where the sun sinks
  // through three shifts (`daylight` slides along the day scale) and VIP guests tip big but will not wait; then the
  // finale, a gala in the arena.
  {
    name: "Midnight rush",
    venue: "resort",
    lighting: "night",
    duration: 165,
    total: 34,
    thresholds: [3800, 5700, 7700],
    mix: [0.24, 0.5, 0.8],
    finChance: 0.42,
    daredevilAt: [0.1, 0.28, 0.46, 0.64, 0.84],
    jumpPatience: 11,
    maxChaos: 2,
    chaos: [
      { kinds: ["fish", "carl"], window: [22, 40] },
      { kinds: ["outage", "dog"], window: [60, 84] },
      { kinds: ["dog", "carl", "fish", "outage"], window: [104, 130] },
    ],
    twist: [
      { kind: "rush", at: 0.3, count: 6 },
      { kind: "team", at: 0.6 },
    ],
  },
  {
    name: "Golden hour",
    venue: "lagoon",
    lighting: "golden",
    daylight: [0.4, 0.56],
    duration: 135,
    total: 26,
    thresholds: [4600, 6900, 9200],
    mix: [0.22, 0.5, 0.82],
    finChance: 0.42,
    daredevilAt: [0.15, 0.4, 0.66, 0.9],
    jumpPatience: 12,
    vipAt: [0.22, 0.64],
    intro: "vip",
    chaos: [
      { kinds: ["fish", "dog"], window: [30, 52] },
      { kinds: ["carl"], window: [84, 104] },
    ],
  },
  {
    name: "Sunset splash",
    venue: "lagoon",
    lighting: "golden",
    daylight: [0.56, 0.74],
    duration: 150,
    total: 30,
    thresholds: [3800, 5700, 7700],
    mix: [0.24, 0.5, 0.8],
    finChance: 0.44,
    daredevilAt: [0.12, 0.34, 0.56, 0.8],
    jumpPatience: 11,
    vipAt: [0.16, 0.42, 0.78],
    chaos: [
      { kinds: ["carl", "fish"], window: [30, 50] },
      { kinds: ["dog", "outage"], window: [86, 112] },
    ],
    twist: [
      { kind: "team", at: 0.3 },
      { kind: "rush", at: 0.66 },
    ],
  },
  {
    name: "Storm front",
    venue: "lagoon",
    lighting: "dusk",
    daylight: [0.74, 0.9],
    duration: 165,
    total: 34,
    thresholds: [5300, 8000, 10800],
    mix: [0.24, 0.5, 0.8],
    finChance: 0.44,
    daredevilAt: [0.1, 0.3, 0.5, 0.7, 0.9],
    jumpPatience: 11,
    vipAt: [0.1, 0.34, 0.6, 0.86],
    maxChaos: 2,
    chaos: [
      { kinds: ["carl", "fish"], window: [24, 42] },
      { kinds: ["outage"], window: [78, 100] },
      { kinds: ["dog", "carl"], window: [112, 136] },
    ],
    twist: [
      { kind: "rush", at: 0.3, count: 5 },
      { kind: "storm", at: 0.45 },
      { kind: "team", at: 0.74 },
    ],
  },
  {
    name: "Grand gala",
    venue: "arena",
    lighting: "gala",
    duration: 180,
    total: 40,
    thresholds: [5000, 7500, 10000],
    mix: [0.24, 0.5, 0.8],
    finChance: 0.46,
    daredevilAt: [0.1, 0.28, 0.46, 0.64, 0.82],
    jumpPatience: 10,
    vipAt: [0.12, 0.3, 0.5, 0.7, 0.88],
    maxChaos: 2,
    chaos: [
      { kinds: ["fish", "dog"], window: [20, 38] },
      { kinds: ["carl", "outage"], window: [56, 80] },
      { kinds: ["dog", "carl", "fish", "outage"], window: [92, 116] },
      { kinds: ["fish", "carl", "outage"], window: [128, 150] },
    ],
    twist: [
      { kind: "team", at: 0.22 },
      { kind: "closure", at: 0.48 },
      { kind: "rush", at: 0.72, count: 6 },
    ],
  },
];
export const CIRCUIT = 31.2;
// The streak's tiers: how many good things in a row, the score multiplier on a served guest, and what the HUD calls it.
export const STREAK_TIERS = [
  { at: 0, mult: 1, name: "" },
  { at: 3, mult: 1.2, name: "WARMING UP" },
  { at: 5, mult: 1.5, name: "ON A ROLL" },
  { at: 8, mult: 2, name: "ON FIRE" },
  { at: 12, mult: 2.5, name: "UNSTOPPABLE" },
];
export const streakTier = (n) => STREAK_TIERS.filter((t) => n >= t.at).pop();
export const STREAK_RISK = 40; // mood under which a guest puts the streak at risk
const NAMES = [
  "Pip",
  "Coco",
  "Gus",
  "Bea",
  "Otto",
  "Milo",
  "Nell",
  "Dot",
  "Remy",
  "Winnie",
  "Bo",
  "Lulu",
  "Finn",
  "Kit",
  "Teddy",
  "Mo",
  "Ziggy",
  "Nico",
  "Polly",
  "Mabel",
  "Alfie",
  "Lou",
  "Sunny",
  "Ivy",
  "Rory",
  "Olive",
  "Theo",
];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// How many dancers a zone of the Aqua Disco holds before they crowd each other.
export const CLASS_ROOM = 4;
// The Kids Pool: how many children the pool holds before they start bumping into each other and getting cross, and how fast they
// run about the deck (m/s) while they wait.
export const KIDS_ROOM = 10;
// What a kid sent home is worth at the Kids Pool, by how they leave (20 October 2026, the creator: "fix the kids pool stars"): a
// cross kid (under 30 happiness) pays 0.3 of a happy one's points, an unhappy one 0.6. Before, a packed pool of cross kids paid
// nearly as well as a happy one (165 points against 240), so stuffing the pool was the way to three stars.
export const KID_MOOD_PAY = { meh: 0.6, cross: 0.3 };
export const KID_RUN = [2.1, 3.1];
// Senior Aqua Fit: how fast a senior walks (stooped), comes in from the door, walks out, and rolls a wheelchair (m/s; everyone else
// walks at 3.3 to 5), how long getting up out of the chair takes (the StandUp clip; sitting back down is the same, reversed), what
// share come in a wheelchair, and the four looks (scene/swimmer-models.mjs).
export const SENIOR = { walk: 1.35, arrive: 1.45, exit: 1.6, roll: 1.5, stand: 40 / 24, wheelchairs: 0.34 };
export const SENIOR_LOOKS = ["senior-granny", "senior-grandpa", "senior-tallgran", "senior-stout"];
// An aqua-aerobics guest on the way to their spot in the lane (or back to the wall with a problem) swims there, face down along
// the lane (`aquaSwim`: the scene lays them down and plays the crawl; 18 October 2026, the creator: "they walk on top of the
// water… they need to swim over there"), then stands up and works out facing down the pool.
const AQUA_SWIM = 2.4; // m/s
function aquaTo(p, targetZ, dt) {
  const dz = targetZ - p.z;
  p.z += clamp(dz, -dt * AQUA_SWIM, dt * AQUA_SWIM);
  p.aquaSwim = Math.abs(dz) > dt * AQUA_SWIM;
  p.actualSpeed = 0;
  p.angle = p.aquaSwim && dz < 0 ? Math.PI : 0;
}
export function loopPosition(p, center = 0) {
  p = ((p % CIRCUIT) + CIRCUIT) % CIRCUIT;
  if (p < 14.4) return { x: center + 0.6, z: -7.2 + p, angle: 0 };
  if (p < 15.6) return { x: center + 0.6 - (p - 14.4), z: 7.2, angle: -Math.PI / 2 };
  if (p < 30) return { x: center - 0.6, z: 7.2 - (p - 15.6), angle: Math.PI };
  return { x: center - 0.6 + (p - 30), z: -7.2, angle: Math.PI / 2 };
}
// How long after its moment the lesson's runner comes, in seconds (tickLessons).
const RUNNER_BEAT = 2;
// How long before the end the last guest of the schedule arrives: to the last seconds where the flow director runs (flow.mjs).
const LAST_ARRIVAL = { plain: 30, flow: 12 };
const FIRST_GUEST = 0.5, // (and the first of all at once)
  OPENING_GUESTS = 3, // ...and how many of the first come this many seconds apart
  OPENING_GAP = 2;
// How long the lesson's cramp waits for a coach before the swimmer makes it to the edge alone, in seconds (slower with a ring in
// somebody's hands): a player who does not know what to do must not stand there for two minutes (25 December 2026, a tester's 125 s).
const LESSON_PATIENCE = 45;
// (the second guided shift's fins guest, still coming in or waiting for a lane: tickLessons, lessonsDone)
const finsWaiting = (p) => !!p && (p.status === "arriving" || p.status === "queue");

// (a walker's step round a moved station, and the points of a plan a coach may be walking to)
const slid = { x: 0, z: 0 };
const PLAN_POINTS = [
  ...["fins", "chlorine", "relief"].map((k) => (v) => v.stations[k]),
  (v) => v.sanitation.rack,
  (v) => v.sanitation.bin,
  ...[0, 1, 2].map((i) => (v) => v.ringMounts[i]),
  ...["mop", "fishNet", "treats", "flashlight", "medkit"].map((k) => (v) => v.fixtures[k]),
];

export class PoolSimulation extends ChaosController {
  // `options.booking` (a booking or its id) folds a booking's extra trouble into the shift; `options.config` plays a
  // custom shift (a drill) at the feature tier `level`.
  constructor(level = 1, seed = Date.now(), options = {}) {
    const lvl = Math.max(1, Math.min(SHIFTS.length, Math.floor(level) || 1));
    const booking = typeof options.booking === "string" ? BOOKINGS[options.booking] : options.booking;
    const base = options.config || SHIFTS[lvl - 1];
    // (a co-op crew of two or three plays the same shift with more of everything: crew.mjs)
    const crew = Array.isArray(options.crew) && options.crew.length ? normalCrew(options.crew) : ["waters"];
    const config = crewConfig(booking ? applyBooking(base, booking) : base, crew.length);
    // (a guided shift's pool is one lane wide or two, in the usual building: `config.lanes`, spatial.mjs withLanes)
    const venue =
      typeof options.venue === "object"
        ? options.venue
        : withLanes(VENUES[options.venue || config.venue || "club"], config.lanes);
    super(venue);
    this.level = lvl;
    this.difficulty = Math.min(3, this.level);
    this.config = config;
    this.booking = booking?.id ?? null;
    this.drill = options.drill ?? null;
    // What the week's shop has bought for this shift (week.mjs PERKS): multipliers that are all 1 (and a warning of 0 s) without.
    this.perks = { speed: 1, dash: 1, patience: 1, cramp: 1, warning: 0, score: 1, ...(options.perks || {}) };
    // The rules of the fun plan (week.mjs FUN: the last call, making it up, the director's hold and breath), for the shifts built
    // with them; a shift recorded before 14 November 2026 has none and replays as it was.
    this.fun = config.fun || null;
    this.finds = []; // two incidents that met (the scrapbook's crossovers: `find`)
    this.makeUp = null;
    this.boostUntil = 0;
    this.seed = seed >>> 0;
    this.time = 0;
    this.arrivalTime = 0;
    this.cleanup = null;
    this.waterBrown = 0;
    this.waterYellow = 0; // (after a wee in the pool: sanitation.mjs)
    this.status = "ready";
    this.people = [];
    this.events = [];
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.contamination = 3;
    this.chlorine = 44;
    this.closed = 0;
    this.doors = { "-1": 0, 1: 0 };
    this.finsAvailable = this.venue.tubes ?? 3; // (the Lazy River's rack and the Wave Pool's hut hold tubes: the fins' plumbing)
    // The Wave Pool's machine and its waves (waves.mjs), and the tubes lost in its water (wave-pool.mjs).
    this.lostTubes = [];
    if (this.venue.waves) {
      this.waveSeed = (this.seed ^ 0x7f4a7c15) >>> 0 || 5;
      this.waves = createWaves(this);
    }
    // The Rooftop Pool's sunbeds, chat groups, DJ and selfies (rooftop.mjs), from a stream of their own.
    if (this.venue.chill) this.roof = createRoof(this);
    // The cruise ship's roll, its loungers and its slosh (ship.mjs), from a stream of their own.
    if (this.venue.cruise) this.ship = createShip(this);
    // The hot springs' snow monkeys (onsen.mjs), from a stream of their own.
    if (this.venue.onsen) this.onsen = createOnsen(this);
    // The Jumping Pool's boards, lines and line-cutters (dive.mjs), from a stream of their own.
    if (this.venue.dive) this.dive = createDive(this);
    this.clutter = [];
    this.uid = 0;
    this.actor = 0;
    this.coaches = [];
    this.coach = createCoach(this.venue);
    this.coach.index = 0;
    this.coach.look = "waters";
    // A co-op crew (`options.crew`: one coach id per player, the host's first) gets a coach for every player.
    this.crew = crew;
    this.coach.look = crew[0];
    for (const look of crew.slice(1)) this.addCoach(look);
    // A shift that starts with its stations where the player left them (2 January 2027, layout.mjs); what no longer fits stays home.
    if (this.config.layout) {
      const places = fitting(this.venue, this.config.layout);
      if (Object.keys(places).length) this.setPlan(rearranged(this.venue, places));
    }
    this.stats = {
      served: 0,
      happy: 0,
      angry: 0,
      lost: 0,
      collisions: 0,
      prevented: 0,
      catastrophes: 0,
      totalWait: 0,
      totalHappiness: 0,
      vips: 0,
      annoyed: 0,
      calmed: 0,
    };
    this.schedule = this.director();
    this.planChaos();
    // The shift's big moment (Phase 3, big-moment.mjs), about two thirds of the way.
    this.big = createBig(this);
    this.nextArrival = 0;
    this.warnedWater = false;
  }
  // The player drags a station somewhere else (2 January 2027, layout.mjs): free, as far as they like, at any moment.
  moveStation(key, x, z) {
    x = Math.round(x * 100) / 100;
    z = Math.round(z * 100) / 100;
    if (!canPlace(this, key, x, z)) return false;
    const was = this.venue;
    this.setPlan(rearranged(was, { ...was.places, [key]: { x, z } }));
    makeRoom(this, was); // (what lay there moves aside)
    this.emit("station-moved", { key, x, z });
    return true;
  }
  // Everything back where the venue drew it.
  resetStations() {
    const was = this.venue;
    if (!was.places) return false;
    this.setPlan(was.base);
    makeRoom(this, was);
    this.emit("stations-reset");
    return true;
  }
  // The plan changes: the rings hanging on it go with their boards, and a walk to where a thing was goes to where it is.
  setPlan(plan) {
    const was = this.venue;
    this.venue = plan;
    for (const ring of this.lifeRings) {
      const mount = plan.ringMounts[ring.id];
      if (ring.mount === mount) continue;
      ring.mount = mount;
      if (ring.state === "wall") Object.assign(ring, mount);
    }
    this.stepOut(was);
    for (const c of this.coaches) {
      if (!c.goal) continue;
      for (const pick of PLAN_POINTS) {
        const from = pick(was),
          to = pick(plan);
        if (from !== to && from && to && from.x === c.goal.x && from.z === c.goal.z) {
          c.goal = { ...c.goal, x: to.x, z: to.z };
          break;
        }
      }
    }
  }
  // Whoever was standing on free deck and is not any more (a station set down on them, or put back onto them, or a shift that
  // starts with one on the coach's spot) steps out to the nearest that is (2 January 2027).
  stepOut(was) {
    for (const list of [this.coaches, this.people, this.visitors])
      for (const a of list || []) {
        if (a.below || !was.isDeck(a.x, a.z, this.level)) continue;
        this.standClear(a);
      }
  }
  standClear(a) {
    if (this.venue.isDeck(a.x, a.z, this.level)) return;
    const spot = freeSpot(this.venue, this.level, a.x, a.z);
    if (!spot) return;
    a.x = spot.x;
    a.z = spot.z;
    a.deckRest = null;
  }
  // Co-op (22 October 2026): another coach for another player, beside the first coach's start, in the look that player picked
  // ("waters", "senior", "sunny"). Returns the coach's index. Call before the shift starts.
  addCoach(look = "waters") {
    const c = createCoach(this.venue),
      i = this.coaches.length,
      start = this.venue.coachStart;
    for (const [dx, dz] of [
      [1.3 * (i === 1 ? 1 : -1), 0],
      [0, 1.3 * (i === 1 ? 1 : -1)],
      [1.3 * (i === 1 ? -1 : 1), 0],
      [0, 1.3 * (i === 1 ? -1 : 1)],
      [0.7 * i, 0.7],
    ])
      if (this.venue.isDeck(start.x + dx, start.z + dz, this.level, 0.3)) {
        c.x = start.x + dx;
        c.z = start.z + dz;
        break;
      }
    c.index = i;
    c.look = look;
    this.standClear(c);
    this.coaches.push(c);
    return i;
  }
  // Something a player did, as their coach (`as`): the network and the bots use this; single player is always coach 0.
  inputAs(i, name, ...args) {
    if (typeof this[name] !== "function" || !this.coaches[i]) return undefined;
    const before = this.inputBy;
    this.inputBy = i;
    try {
      return this.as(i, () => this[name](...args));
    } finally {
      this.inputBy = before;
    }
  }
  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  // The Kids Pool's children (where they run, how they paddle) draw from a stream of their own, so the rest of a shift is the same.
  kidRandom() {
    this.kidSeed =
      (Math.imul(this.kidSeed || ((this.config.seedKids ?? this.seed) ^ 0x2545f491) >>> 0 || 3, 1664525) +
        1013904223) >>>
      0;
    return this.kidSeed / 4294967296;
  }
  // The Kids Pool has no lanes to choose: a kid sent "into the pool" goes to its emptiest zone (the middle first).
  poolLane() {
    const closed = this.laneClosed?.();
    return (
      [...this.lanes.keys()]
        .filter((l) => l !== closed)
        .sort((a, b) => this.occupancy(a) - this.occupancy(b) || Math.abs(a - 1) - Math.abs(b - 1))[0] ?? 0
    );
  }
  // A child waiting at the Kids Pool does not stand in line: they run about the deck, from one place to the next, stopping now and
  // then, until the coach catches one (selects them).
  roamKid(p, dt) {
    const r = (p.roam ||= { pause: 0, speed: KID_RUN[0] });
    if (p.path.length) {
      const x = p.x,
        z = p.z;
      if (this.moveAlong(p, dt, r.speed)) p.path = [];
      // Held up (by someone in the way, or a bench) for a second: off somewhere else.
      r.stuck = Math.hypot(p.x - x, p.z - z) < r.speed * dt * 0.2 ? (r.stuck || 0) + dt : 0;
      if (r.stuck > 1) {
        p.path = [];
        r.stuck = 0;
      }
      return;
    }
    r.pause -= dt;
    if (r.pause > 0) return;
    const d = this.venue.deck;
    for (let k = 0; k < 12; k++) {
      const t = {
        x: d.minX + 1 + this.kidRandom() * (d.maxX - d.minX - 2),
        z: d.minZ + 1 + this.kidRandom() * (d.maxZ - d.minZ - 2),
      };
      if (!this.venue.isDeck(t.x, t.z, this.level, 0.45)) continue;
      // The route steers round the pool only: a run that would cut through a bench, a station or the slide is not taken.
      const path = this.venue.route(p, t);
      let from = p,
        clear = true;
      for (const to of path) {
        const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.3);
        for (let i = 1; i <= steps && clear; i++)
          clear = this.venue.isDeck(
            from.x + ((to.x - from.x) * i) / steps,
            from.z + ((to.z - from.z) * i) / steps,
            this.level,
            0.3,
          );
        from = to;
      }
      if (!clear) continue;
      p.path = path;
      r.speed = KID_RUN[0] + this.kidRandom() * (KID_RUN[1] - KID_RUN[0]);
      r.pause = 0.3 + this.kidRandom() * 1.4;
      return;
    }
  }
  // A child in the water paddles about anywhere in it, changing direction every second or two, bumping off the walls and the other
  // children, until their time is up. More than KIDS_ROOM in the pool and they get in each other's way and get cross.
  paddle(p, dt, inPool) {
    const P = this.venue.pool,
      k = (p.kid ||= { vx: 0, vz: 0, tx: 0, tz: 0, turn: 0 });
    if (p.problem) {
      p.actualSpeed = 0;
      return;
    }
    k.turn -= dt;
    if (k.turn <= 0) {
      const a = this.kidRandom() * Math.PI * 2,
        speed = 0.5 + this.kidRandom() * 0.9;
      k.tx = Math.sin(a) * speed;
      k.tz = Math.cos(a) * speed;
      k.turn = 0.8 + this.kidRandom() * 2.2;
    }
    const ease = Math.min(1, dt * 2);
    k.vx += (k.tx - k.vx) * ease;
    k.vz += (k.tz - k.vz) * ease;
    for (const o of inPool) {
      if (o === p) continue;
      const dx = p.x - o.x,
        dz = p.z - o.z,
        dd = Math.hypot(dx, dz);
      if (dd > 0.001 && dd < 0.95) {
        k.vx += (dx / dd) * dt * 2.5;
        k.vz += (dz / dd) * dt * 2.5;
      }
    }
    p.x += k.vx * dt;
    p.z += k.vz * dt;
    const X = P.swimX - 0.45,
      Z = P.swimZ - 0.7;
    if (Math.abs(p.x) > X) {
      p.x = clamp(p.x, -X, X);
      k.vx = -k.vx;
      k.tx = -k.tx;
    }
    if (Math.abs(p.z) > Z) {
      p.z = clamp(p.z, -Z, Z);
      k.vz = -k.vz;
      k.tz = -k.tz;
    }
    p.actualSpeed = Math.hypot(k.vx, k.vz);
    p.traveled += p.actualSpeed * dt;
    if (p.actualSpeed > 0.05) p.angle = Math.atan2(k.vx, k.vz);
    const over = inPool.length - this.kidsRoom();
    if (over > 0) {
      p.h -= dt * 0.8 * over;
      if (!(this.time - (this.kidsCrowdToast ?? -99) < 20)) {
        this.kidsCrowdToast = this.time;
        this.emit("toast", {
          text: "The pool is packed! The kids keep bumping into each other.",
          warning: true,
        });
      }
    }
  }
  // How many kids the pool holds before they get cross: KIDS_ROOM, and while the birthday party is on (the big moment,
  // big-moment.mjs) room for the party too, so that bringing the party in is not punished by the crowd it is.
  kidsRoom() {
    const B = this.big;
    return (
      KIDS_ROOM +
      (B?.kind === "party" && (B.stage === "announce" || B.stage === "live") ? BIG.crowd.party : 0)
    );
  }
  // (`by`: the coach whose player's input made it, while an input is being applied: a guidance toast is that player's alone)
  emit(type, data = {}) {
    // (points that counted for more, the last call and its kin: the number on screen is what went on the board, `set score`)
    if (type === "points") {
      if (this._gain && data.value === this._gain.raw) data = { ...data, value: this._gain.scaled };
      this._gain = null;
    }
    this.events.push(this.inputBy == null ? { type, ...data } : { type, by: this.inputBy, ...data });
  }
  // How fast someone goes on foot: Senior Aqua Fit's seniors walk slowly and stooped, and roll their wheelchairs (SENIOR);
  // everyone else at the pace asked for.
  pace(p, normal) {
    if (p.type !== "senior") return normal;
    if (p.wheelchair && !p.chairParked) return SENIOR.roll;
    return p.status === "arriving" ? SENIOR.arrive : p.status === "exit" ? SENIOR.exit : SENIOR.walk;
  }
  // A senior with a wheelchair: getting up out of it (after being given a lane), going back to it on the way out (wherever they
  // leave from: the water, the deck, a rescue), sitting down (the same moment) and rolling out in it. Returns true while the
  // person is busy standing or sitting, so they stay where they are.
  tickChair(p, dt) {
    if (p.standUp > 0) {
      p.standUp = Math.max(0, p.standUp - dt);
      return true;
    }
    if (p.sitDown > 0) {
      p.sitDown = Math.max(0, p.sitDown - dt);
      if (p.sitDown === 0) {
        const door = this.venue.arrival;
        p.path = [...this.venue.route(p, door.at(p.side, "outside")), ...this.returnRoute(p.side)];
      }
      return true;
    }
    if (p.status === "exit" && p.chairParked && !p.toChair) {
      const c = p.chair;
      p.toChair = true;
      p.path =
        p.z < ENTRY.walkZ - 0.3
          ? [{ x: c.x, z: c.z }]
          : [...this.venue.route(p, { x: c.x, z: ENTRY.walkZ }), { x: c.x, z: c.z }];
    }
    return false;
  }
  reachChair(p) {
    p.toChair = false;
    p.chairParked = false;
    p.x = p.chair.x;
    p.z = p.chair.z;
    p.angle = p.chair.angle;
    p.sitDown = SENIOR.stand;
    this.emit("sit-down", { id: p.id });
  }
  director() {
    // A guided shift's own guests (tutorial.mjs, 29 November 2026): who comes and when, written in the shift (`config.arrivals`,
    // seconds after the first arrival can come), so the lesson always meets the same swimmers.
    if (Array.isArray(this.config.arrivals))
      return this.config.arrivals.map((a) => ({
        at: this.venue.arrival.firstDelay + a.at,
        type: a.type,
        sick: false,
      }));
    // Level 1's own four guests (a shift the week stretches to more swimmers draws them like any other level).
    if (this.level === 1 && this.config.total <= 4)
      return ["beginner", "intermediate", "beginner", "intermediate"].map((type, i) => ({
        at: this.venue.arrival.firstDelay + i * 3,
        type,
        sick: false,
      }));
    // (with the flow director the first guests come on each other's heels: a shift starts with something to do, not with a wait)
    const soon = flowOn(this)
      ? (i, at) => (i < OPENING_GUESTS ? Math.min(at, i * OPENING_GAP) : at)
      : (i, at) => at;
    const n = this.config.total,
      span = this.config.duration - (flowOn(this) ? LAST_ARRIVAL.flow : LAST_ARRIVAL.plain),
      slot = (f) => Math.round(f * (n - 1)),
      daredevils = new Set((this.config.daredevilAt || []).map(slot)),
      vips = new Set(),
      // A named star guest (`config.star`, the Aquatic Centre's Marco "the Missile"): a VIP Pro of his own, in his slot.
      star = this.config.star ? slot(this.config.star.at ?? 0.4) : -1,
      // The first arrivals' types (a competitive pool opens with no beginner) and whether one aqua guest is written in.
      opening = this.config.opening || ["beginner", "intermediate", "advanced"],
      aquaSlot = this.config.aqua === false ? -1 : Math.floor(n * 0.45);
    if (star >= 0) daredevils.delete(star);
    // A VIP whose slot a daredevil holds takes the next arrival, so `vipAt` always yields that many guests.
    for (const f of this.config.vipAt || []) {
      let i = slot(f);
      while (i < n && (daredevils.has(i) || vips.has(i) || i === star)) i++;
      if (i < n) vips.add(i);
    }
    // The golden guests (`config.golden`, the fun plan): an ordinary guest who pays a star's worth if sent home happy; never a
    // VIP, Marco, a daredevil or one of the first three.
    const golden = new Set();
    for (const f of this.config.golden || []) {
      let i = Math.max(3, slot(f));
      while (i < n && (daredevils.has(i) || vips.has(i) || golden.has(i) || i === star || i === aquaSlot))
        i++;
      if (i < n) golden.add(i);
    }
    const first = flowOn(this)
      ? Math.min(FIRST_GUEST, this.venue.arrival.firstDelay)
      : this.venue.arrival.firstDelay;
    return (
      Array.from({ length: n }, (_, i) => ({
        at: first + (i === 0 ? 0 : soon(i, Math.max(2, (i * span) / (n - 1) + (this.random() - 0.5) * 3))),
        type: i < opening.length ? opening[i] : i === aquaSlot ? "aqua" : null,
        sick: this.level >= 3 && i >= 2 && i < n - 2 && this.random() < (this.config.sickRate ?? 0.2),
      }))
        .map((entry, i) => (daredevils.has(i) ? { ...entry, type: "daredevil", sick: false } : entry))
        // VIP guests: a lap swimmer (never aqua or a daredevil) who tips well and will not wait.
        .map((entry, i) =>
          vips.has(i)
            ? {
                ...entry,
                vip: true,
                sick: false,
                type: ["beginner", "intermediate", "advanced"].includes(entry.type)
                  ? entry.type
                  : ["intermediate", "advanced"][i % 2],
              }
            : entry,
        )
        .map((entry, i) =>
          i === star
            ? {
                ...entry,
                vip: true,
                sick: false,
                type: "advanced",
                star: this.config.star.id,
                name: this.config.star.name,
              }
            : entry,
        )
        .map((entry, i) => (golden.has(i) ? { ...entry, golden: true, sick: false } : entry))
        .sort((a, b) => a.at - b.at)
    );
  }
  start({ countdown = false } = {}) {
    this.countdown = countdown ? 3 : 0;
    this.status = countdown ? "countdown" : "playing";
    if (countdown) this.emit("countdown", { value: 3 });
  }
  spawn(spec = {}) {
    const r = this.random();
    const mix = this.mixOverride || this.config.mix || [0.29, 0.6, 0.83];
    // The Aqua Disco's class takes nobody but aqua-aerobics guests (VIPs and Marco included).
    const type = this.venue.kids
      ? "child"
      : this.venue.waves
        ? batherType(this, spec, r)
        : this.venue.roof
          ? guestType(this, spec, r)
          : this.venue.river
            ? "rider"
            : this.venue.seniors
              ? spec.star
                ? "advanced"
                : "senior"
              : this.venue.class
                ? "aqua"
                : spec.type ||
                  (r < mix[0] ? "beginner" : r < mix[1] ? "intermediate" : r < mix[2] ? "advanced" : "aqua");
    const index = this.people.length;
    // (the second guided shift's fins guest waits on the fin rack's side of the line, a few steps from it: tutorial.mjs)
    const lessonFins = this.config.tutorial === 2 && index === 1 && TYPES[type].speed > 0;
    const side = index % 2 === 0 || lessonFins ? -1 : 1;
    const occupied = new Set(
      this.people
        .filter(
          (p) =>
            (["queue", "arriving"].includes(p.status) || (p.chairParked && p.status !== "gone")) &&
            p.side === side,
        )
        .map((p) => p.queueSlot),
    );
    let q = 0;
    while (occupied.has(q)) q++;
    const sick = this.level >= 3 && (spec.sick ?? (index > 2 && this.random() < 0.08));
    const need =
      type !== "aqua" &&
      type !== "child" &&
      index > 2 &&
      this.random() <
        Math.min(
          0.9,
          (this.config.finChance ?? (this.level === 1 ? 0.24 : 0.38)) * (this.config.finBoost || 1),
        );
    const p = {
      id: ++this.uid,
      name: this.freshName((index + Math.floor(this.random() * 5)) % NAMES.length), // (drawn for a star too: the same numbers follow)
      type,
      side,
      status: "queue",
      ...this.venue.queuePosition(side, q),
      queueSlot: q,
      angle: 0,
      h: 100,
      wait: 0,
      waitLimit: (32 - this.difficulty * 2 + this.random() * 8) * this.perks.patience,
      lane: null,
      path: [],
      p: 0,
      traveled: 0,
      workTime: 0,
      workTarget:
        type === "aqua" ? 23 + this.random() * 7 : type === "child" ? 20 + this.random() * 8 : CIRCUIT,
      desiredSpeed: TYPES[type].speed * 2.6,
      actualSpeed: 0,
      blocked: 0,
      slowTime: 0,
      collisionTime: 0,
      collisionCooldown: 0,
      hadCollision: false,
      sick,
      queasy: false,
      stomachWarning: false,
      stomachDelay: 3 + this.random() * 4,
      stomachElapsed: 0,
      sicknessTimer: 10 + this.perks.warning,
      sicknessDuration: 10 + this.perks.warning,
      needsFins: need,
      midFins: need && this.level > 1 && this.random() < 0.62,
      hasFins: false,
      problem: null,
      irritation: 0,
      chlorineTolerance: 63 + this.random() * 15,
      eyeCooldown: 0,
      skin: Math.floor(this.random() * 5),
      shape: this.random(),
      phase: this.random() * 6.28,
      assignedAt: null,
      slipTime: 0,
      stunned: 0,
      complained: false,
      stationary: 0,
      crampDone: false,
    };
    // A sick guest has a poo or a wee coming (16 October 2026), decided from a number already drawn so no other roll moves: a third
    // of them a wee, half of them at the Kids Pool (`config.peeShare`).
    p.sickKind = sick ? (p.phase < Math.PI * 2 * (this.config.peeShare ?? 0.35) ? "pee" : "poo") : null;
    p.crampAt =
      this.level >= 2 && ((this.level === 2 && index === 1) || p.shape < 0.25 * this.perks.cramp)
        ? 9 + (p.phase / 6.28) * 4
        : Infinity;
    // Some of the swimmers who want fins ask for them in the queue, before they will swim at all: they cannot be given a lane
    // until the coach brings them a pair. (Decided from a number already drawn, so no other roll of the shift moves.)
    p.finsFirst = need && !p.midFins && this.level >= 2 && p.phase < Math.PI * 0.7;
    if (p.finsFirst) {
      p.problem = "fins";
      p.waitLimit *= 1.5; // they have asked, so they wait a little longer for the coach
    }
    if (type === "daredevil")
      Object.assign(p, {
        needsFins: false,
        midFins: false,
        finsFirst: false,
        problem: null,
        sick: false,
        crampAt: Infinity,
      });
    if (spec.star && !this.venue.kids) {
      // The star: his own name and model (`figure`), and a little faster than any Pro ("the Missile").
      p.name = spec.name || p.name;
      p.star = spec.star;
      p.figure = spec.star;
      p.desiredSpeed *= 1.12;
    }
    if (spec.vip) {
      Object.assign(p, {
        vip: true,
        sick: false,
        needsFins: false,
        midFins: false,
        finsFirst: false,
        problem: null,
        crampAt: Infinity,
      });
      p.waitLimit *= 0.75 * (this.perks.vipPatience ?? 1);
    }
    if (spec.golden) p.golden = true; // (a golden guest: their tag says so, and a happy goodbye pays, `depart`)
    // The guided shifts (tutorial.mjs): everyone is patient while the player learns, nobody falls ill and nobody cramps unless the
    // lesson says so. The first (`tutorial` 1, the run's first shift) is only sending swimmers to lanes (the creator, 5 November
    // 2026: "let the first level only be assigning swimmers into the swim lanes"). The second (`tutorial` 2, the third shift, at the
    // Community Pool) teaches fins, then a cramp: its second guest asks for fins before they will swim, and once they are sent the
    // first swimmer already in the water cramps (`tickLessons`). (Set after the numbers are drawn, so no other roll of the shift
    // moves.)
    if (this.config.tutorial) {
      p.waitLimit *= 2.5;
      Object.assign(p, { sick: false, crampAt: Infinity });
      if (lessonFins) Object.assign(p, { needsFins: true, midFins: false, finsFirst: true, problem: "fins" });
      // (a guided shift with its own guests, `config.arrivals`: nobody else asks for fins, before the swim or in it)
      else if (this.config.arrivals)
        Object.assign(p, {
          needsFins: false,
          midFins: false,
          finsFirst: false,
          problem: p.problem === "fins" ? null : p.problem,
        });
    }
    if (type === "rider") riderSpawn(this, p);
    if (this.venue.waves) batherSpawn(this, p);
    if (this.venue.onsen) onsenSpawn(this, p);
    if (this.venue.dive) diveSpawn(this, p, spec);
    if (this.venue.roof || (this.venue.chill && chillGuest(this, p))) roofSpawn(this, p);
    if (type === "senior") {
      // A senior: one of four looks, patient (they know the pool takes time), cramps more often, a steady swimmer of their own pace,
      // and one in three comes in a wheelchair. Everything from numbers already drawn: no other roll of the shift moves.
      p.figure = SENIOR_LOOKS[(index + p.skin) % SENIOR_LOOKS.length];
      p.waitLimit *= 1.3;
      p.desiredSpeed *= 0.8 + p.shape * 0.5;
      p.wheelchair = (p.phase * 37.7) % 1 < SENIOR.wheelchairs;
      if (p.crampAt === Infinity && this.level >= 2 && p.shape < 0.38 && !p.vip)
        p.crampAt = 8 + (p.phase / 6.28) * 5;
    }
    if (type === "child") {
      // A child: the fish kid's model (`figure`), dressed in colours of their own (`tint`, scene/swimmer-models.mjs); no fins.
      p.figure = "kid";
      p.tint = index;
      p.roam = { pause: 0, speed: KID_RUN[0] };
    }
    if (spec.entrance) {
      const door = this.venue.arrival;
      p.status = "arriving";
      p.queueTarget = { x: p.x, z: p.z };
      Object.assign(p, door.at(side, "inside"));
      p.arrivalHold = door.hold;
      p.path = [door.at(side, "outside"), p.queueTarget];
      // (At the Wave Pool nobody queues: in through the gate, a step past it, and straight down to the beach.)
      if (this.venue.waves) p.path[1] = p.queueTarget = { x: side * 1.3, z: door.doorZ + 1.5 };
      // (Up on the roof nobody queues either: out of the lift, a step onto the deck, and off to the water or a sunbed.)
      if (p.chill) {
        const at = this.venue.chill.arrive(door, side);
        // (On the roof they wait there for the coach to seat them, Phase 3: side by side, a few to a row.)
        if (this.venue.roof)
          Object.assign(at, { x: at.x + (q % 3) * 0.85, z: at.z - side * Math.floor(q / 3) * 0.85 });
        p.path[1] = p.queueTarget = at;
      }
      this.keepDoorOpen(side);
      this.emit("door-open", { side, ...door.at(side, "door") });
    }
    if (spec.big) p.big = true; // (one of the big moment's crowd: the encore, the party, the parade)
    this.people.push(p);
    this.emit("spawn", { id: p.id });
    // (A VIP's arrival, Marco's too, makes its sound and shows on their tag, no message: 2 November 2026, the creator: "remove the
    // … unnecessary text!!! just Marco appears … remove others like these too!")
    if (p.vip) this.emit("vip", { id: p.id, name: p.name, star: p.star || null });
    if (type === "aqua" && !this.aquaIntro && !this.venue.class) {
      this.aquaIntro = true;
      this.emit("toast", { text: "Aqua aerobics stays in place. Give the class some space." });
    }
    return p;
  }
  get(id) {
    return this.people.find((p) => p.id === id);
  }
  get lanes() {
    return this.venue.lanes;
  }
  nearestLane(x) {
    let best = 0;
    this.lanes.forEach((lx, i) => {
      if (Math.abs(lx - x) < Math.abs(this.lanes[best] - x)) best = i;
    });
    return best;
  }
  isDeck(x, z) {
    return this.venue.isDeck(x, z, this.level);
  }
  lanePeople(i) {
    return this.people.filter((p) => p.lane === i && p.status === "swim");
  }
  occupancy(i) {
    return this.people.filter((p) => p.lane === i && ["swim", "enter", "switch"].includes(p.status)).length;
  }
  // A name for a new guest, from the one drawn (`at`): never one already used this shift while names are left, and never the
  // name of someone still here, so a toast like "Nell lost patience" points at one person (19 October 2026: two Beas and two
  // Nells in one queue). Only the name moves: the draw is the same, so nothing else in the shift does.
  freshName(at) {
    const here = new Set(this.people.filter((p) => p.status !== "gone").map((p) => p.name));
    this.namesUsed ??= new Set();
    const pick = (ok) => {
      for (let k = 0; k < NAMES.length; k++) {
        const name = NAMES[(at + k) % NAMES.length];
        if (ok(name)) return name;
      }
      return null;
    };
    const name =
      pick((n) => !this.namesUsed.has(n) && !here.has(n)) || pick((n) => !here.has(n)) || NAMES[at];
    this.namesUsed.add(name);
    return name;
  }
  multiplier() {
    return streakTier(this.streak).mult;
  }
  // The happy streak (Phase 3, 20 October 2026: "more life in the streak"): every guest who leaves happy, every save the coach
  // makes (the stamps) and every coaching tip adds one; reaching a tier (STREAK_TIERS) is a moment of its own (`streak-tier`).
  bumpStreak(why = "happy", who = null) {
    const before = streakTier(this.streak);
    this.streak += this.perks.streakStep || 1;
    // Making it up (the fun plan): the first good thing after a broken streak, in time, gives half of it back (all of it with a
    // cool head). A save does it at any time with a second wind.
    const m = this.makeUp;
    if (m && (this.time <= m.until || (why === "save" && this.perks.secondWind))) {
      const back = this.perks.secondWind && why === "save" ? m.was : Math.floor(m.was * m.share);
      this.makeUp = null;
      if (back > this.streak) {
        this.streak = back;
        this.emit("made-up", { streak: this.streak, x: who?.x, z: who?.z });
      }
    } else if (m && this.time > m.until && !this.perks.secondWind) this.makeUp = null; // (too late)
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    const after = streakTier(this.streak);
    if (after.at > before.at)
      this.emit("streak-tier", {
        streak: this.streak,
        mult: after.mult,
        name: after.name,
        why,
        x: who?.x,
        z: who?.z,
      });
  }
  // Anything that goes wrong breaks it: a guest who leaves unhappy or is lost, a mess, a cannonball, Karen's victims… A streak of
  // three or more says so (`streak-broken`), with why and who, so the HUD can show what broke it.
  breakStreak(why = "", who = null) {
    if (this.streak >= 3) {
      this.emit("streak-broken", { was: this.streak, why, name: who?.name || "", x: who?.x, z: who?.z });
      // A streak worth having broke: a few seconds to make up for it (`fun.makeUp`; not for a showboat). The next points
      // earned in time count double, and the next good thing gives part of the streak back (bumpStreak).
      if (this.fun?.makeUp && !this.perks.noMakeUp) {
        const k = this.perks.makeUp || 1;
        this.makeUp = {
          was: this.streak,
          until: this.time + this.fun.makeUp * k,
          share: k > 1 ? 1 : 0.5,
          double: true,
        };
        this.emit("make-up", { seconds: this.fun.makeUp * k, was: this.streak });
      } else if (this.perks.secondWind)
        this.makeUp = { was: this.streak, until: -1, share: 1, double: false };
    }
    this.streak = 0;
  }
  // The points on the board. Everything the shift earns goes through here (`sim.score += n`), so the rules that make points
  // count more are in one place: the last call, the first points of making it up, Marco's autograph. What is lost is lost as is.
  get score() {
    return this._score || 0;
  }
  set score(value) {
    const now = this._score || 0;
    let d = value - now;
    this._gain = null;
    if (d > 0 && this.status === "playing") {
      let k = 1;
      if (this.inLastCall()) k *= this.fun.lastCallScale || 1;
      if (this.makeUp?.double && this.time <= this.makeUp.until) {
        k *= 2;
        this.makeUp.double = false;
      }
      if (this.time < this.boostUntil) k *= 2;
      if (k !== 1) {
        const scaled = Math.round(d * k);
        this._gain = { raw: d, scaled };
        d = scaled;
      }
    }
    this._score = now + d;
  }
  // The last call (`fun.lastCall`): the last seconds of a shift, when everything earned counts more (twice as long with last
  // orders). Never in the guided shifts.
  lastCallAt() {
    if (!this.fun?.lastCall || this.config.tutorial) return Infinity;
    return this.config.duration - this.fun.lastCall * (this.perks.lastCall || 1);
  }
  inLastCall() {
    return this.status === "playing" && this.time >= this.lastCallAt();
  }
  // Two incidents met (a crossover, week.mjs CROSSOVERS): once a shift each, for the scrapbook, with a word on screen.
  find(id, text = "", where = null) {
    if (this.finds.includes(id)) return false;
    this.finds.push(id);
    this.emit("find", { id, x: where?.x, z: where?.z });
    if (text) this.emit("toast", { text });
    return true;
  }
  // The guest most likely to break the streak next: the crossest one still waiting or in the water, under STREAK_RISK.
  streakRisk() {
    let worst = null;
    for (const p of this.people) {
      if (p.chaos || p.racer || !["queue", "swim", "lounge"].includes(p.status) || p.h >= STREAK_RISK)
        continue;
      if (!worst || p.h < worst.h) worst = p;
    }
    return worst;
  }
  // What a served swimmer is worth: the streak multiplier (and the shop's megaphone). A booking's payout is not in it: it
  // multiplies the pay (`shiftPay`), never the points, so a riskier gig pays more but is no easier to star (19 October 2026:
  // the payout used to multiply the points too, against the same star targets, so the riskiest card was the easiest).
  scoreMultiplier() {
    return this.multiplier() * (this.perks?.score ?? 1);
  }
  select(id) {
    const p = this.get(id);
    if (!p || p.status === "gone" || p.status === "exit" || p.status === "arriving") return;
    this.selected = id;
    this.emit("select", { id });
  }
  walk(p, target, mode = "enter") {
    // (At the Lazy River every way into the water is the boarding dock.)
    if (this.venue.river) return walkToRiver(this, p, mode);
    // (At the Jumping Pool, back to the hot tub.)
    if (this.venue.dive && p.lane === TUB_LANE) return walkToTub(this, p, mode);
    // (At the hot springs, back to their spring.)
    if (this.venue.onsen && p.lane != null) return walkToSpring(this, p, mode);
    // (At the Wave Pool, down to the beach and into the waves.)
    if (this.venue.waves) return walkToWaves(this, p, mode);
    // (On the roof, back to whatever their plan has them doing.)
    if (p.chill) return walkToActivity(this, p);
    p.status = mode;
    const side = Math.sign(p.x) || p.side || 1;
    // (On the cruise ship the deck past the lanes is the free water and the far walk: round by the ship's own routes.)
    if (this.venue.cruise && p.z > ENTRY.walkZ) {
      p.path = [...this.venue.route(p, { x: target.x, z: ENTRY.walkZ }), target];
      return;
    }
    p.path =
      p.z <= ENTRY.walkZ
        ? [{ x: p.x, z: ENTRY.walkZ }, { x: target.x, z: ENTRY.walkZ }, target]
        : [
            { x: side * this.venue.pool.corridorX, z: p.z },
            { x: side * this.venue.pool.corridorX, z: ENTRY.walkZ },
            { x: target.x, z: ENTRY.walkZ },
            target,
          ];
  }

  assign(lane) {
    // (A nervous guest will not go in until a coach has had a word, incidents/asks.mjs: whatever the pool sends them by.)
    const shy = this.status === "playing" && this.get(this.selected);
    if (shy && shy.nervous > 0) {
      this.emit("toast", { text: shy.name + " is too nervous to go in yet. Have a word first." });
      return false;
    }
    // (Up on the roof the numbers seat a guest waiting by the lift: rooftop.mjs SEATS.)
    if (this.venue.roof && this.status === "playing") return Number.isInteger(lane) && seatGuest(this, lane);
    // (At the Jumping Pool the numbers send a guest to a height, 1 to 3, or the hot tub, 4: dive.mjs.)
    if (this.venue.dive && this.status === "playing") {
      if (this.coach.carry === "chlorine" && !this.get(this.selected)) return this.deliverWater(lane);
      return Number.isInteger(lane) && lane >= 0 && lane <= TUB_LANE && sendDiver(this, lane);
    }
    if (!Number.isInteger(lane) || lane < 0 || lane >= this.lanes.length) return false;
    if (this.status !== "playing") return false;
    if (this.venue.waves) {
      this.emit("toast", {
        text: "Nobody needs sending in here: they walk straight into the waves. Meet them with a tube!",
      });
      return false;
    }
    if (this.rescue) {
      this.emit("toast", { text: "Rescue in progress. Get the swimmer safely out first." });
      return false;
    }
    if (this.closed > 0) {
      this.emit("toast", { text: "Pool is closed. Keep an eye on the waiting swimmers.", warning: true });
      return false;
    }
    let p = this.get(this.selected);
    if (this.coach.carry === "chlorine" && p?.status !== "queue" && p?.status !== "swim") {
      return this.deliverWater(lane);
    }
    // (Where every guest goes to the same thing, the Aqua Disco's zones and the springs, a place with nobody selected takes
    // the guest who has waited longest: 5 November 2026. Not the Kids Pool, where the coach catches a kid first.)
    if (p?.status !== "queue" && p?.status !== "swim" && (this.venue.class || this.venue.onsen)) {
      const next = this.people
        .filter(
          (q) =>
            q.status === "queue" &&
            !(q.finsFirst && !q.hasFins) &&
            q.type !== "daredevil" &&
            !(q.nervous > 0),
        )
        .sort((a, b) => b.wait - a.wait || a.id - b.id)[0];
      if (next) {
        this.selected = next.id;
        p = next;
      }
    }
    if (p?.status === "swim" && this.venue.onsen) {
      this.emit("toast", { text: p.name + " is settled in their spring: they stay put." });
      return false;
    }
    if (p?.status === "swim") return this.moveLane(p, lane);
    if (!p || p.status !== "queue") {
      this.emit("toast", { text: "Pick a waiting swimmer first, then choose a lane." });
      return false;
    }
    if (p.type === "daredevil") {
      this.emit("toast", { text: p.name + " only wants the trampoline! Press T or click the tower." });
      return false;
    }
    if (p.finsFirst && !p.hasFins) {
      this.emit("toast", {
        text: this.venue.river
          ? p.name + " needs a tube first. Grab one from the tube rack (F) and hand it over."
          : p.name + " won't swim without fins. Grab a pair from the fin rack (F) and hand them over first.",
        warning: true,
      });
      this.emit("needs-fins", { id: p.id });
      return false;
    }
    if (this.laneLocked(lane)) return this.laneRefused(lane);
    // (At the hot springs: to a spring with a seat free, onsen.mjs.)
    if (this.venue.onsen) {
      if (!sendToSpring(this, p, lane)) return false;
      this.emit("assigned", { id: p.id, lane });
      this.selected = null;
      return true;
    }
    p.lane = lane;
    p.assignedAt = this.time;
    p.p = 30;
    this.stats.totalWait += p.wait;
    this.walk(p, { x: this.lanes[lane] + 0.6, z: ENTRY.edgeZ });
    if (p.wheelchair && !p.chairParked) {
      // Out of the wheelchair first (a moment: the StandUp clip), then the walk; the chair stays where it was, for later.
      p.chair = { x: p.x, z: p.z, angle: p.angle, side: p.side };
      p.chairParked = true;
      p.standUp = SENIOR.stand;
      this.emit("stand-up", { id: p.id });
    }
    this.emit("assigned", { id: p.id, lane });
    this.selected = null;
    return true;
  }
  // "Lane 2", or "Zone 2" in a class venue (the Aqua Disco); with no lane, the word alone ("lane", "zone").
  laneName(lane) {
    const word = this.venue.class ? "zone" : "lane";
    return lane === null ? word : word[0].toUpperCase() + word.slice(1) + " " + (lane + 1);
  }
  laneRefused(lane) {
    if (this.big?.kind === "race" && lane === this.big.lane)
      return (
        this.emit("toast", {
          text: "Lane " + (lane + 1) + " is the race lane! Keep it clear for the race.",
          warning: true,
        }),
        false
      );
    this.emit("toast", {
      text:
        lane === this.laneClosure
          ? this.laneName(lane) + " is closed. Use another " + this.laneName(null) + "!"
          : this.laneName(lane) + " is the splash zone. Wait for the flip!",
      warning: true,
    });
    return false;
  }
  // Move a swimmer mid-workout: they duck under the ropes into another lane and keep their progress.
  moveLane(p, lane) {
    if (this.status !== "playing" || p.status !== "swim" || p.lane == null) return false;
    if (["cramp", "injured"].includes(p.problem) || this.rescue || this.closed) return false;
    if (lane === p.lane) {
      this.emit("toast", { text: p.name + " is already in " + this.laneName(lane).toLowerCase() + "." });
      return false;
    }
    if (this.laneLocked(lane)) return this.laneRefused(lane);
    const up = Math.cos(p.angle || 0) >= 0,
      z = clamp(p.z, -7.2, 7.2);
    p.switchTarget = { x: this.lanes[lane] + (up ? 0.6 : -0.6), z, p: up ? z + 7.2 : 15.6 + (7.2 - z) };
    p.switchFrom = p.lane;
    p.lane = lane;
    p.status = "switch";
    p.actualSpeed = 0;
    p.blocked = 0;
    p.h = Math.max(0, p.h - 3);
    this.selected = null;
    this.emit("lane-switch", { id: p.id, lane });
    return true;
  }
  tickSwitch(p, dt) {
    if (p.status !== "switch") return false;
    const t = p.switchTarget,
      d = Math.hypot(t.x - p.x, t.z - p.z),
      step = 2.6 * dt;
    p.angle = Math.sign(t.x - p.x) * (Math.PI / 2) || p.angle;
    if (d <= step) {
      p.x = t.x;
      p.z = t.z;
      p.status = "swim";
      const others = this.lanePeople(p.lane).filter((a) => a !== p);
      let candidate = t.p;
      for (let n = 0; n < others.length; n++)
        if (
          others.some(
            (a) =>
              Math.min((a.p - candidate + CIRCUIT) % CIRCUIT, (candidate - a.p + CIRCUIT) % CIRCUIT) < 1.1,
          )
        )
          candidate = (candidate + 1.5) % CIRCUIT;
      p.p = candidate;
    } else {
      p.x += ((t.x - p.x) / d) * step;
      p.z += ((t.z - p.z) / d) * step;
    }
    return true;
  }
  home() {
    if (this.status !== "playing") return;
    const p = this.get(this.selected);
    if (!p || !["queue", "enter", "swim"].includes(p.status)) return;
    if (p.problem === "cramp") {
      this.assist();
      return;
    }
    if (this.rescue && p.status === "swim") return;
    if (p.sick) {
      this.score += 100;
      this.stats.prevented++;
      this.emit("toast", { text: "Good catch! Prevention bonus +100" });
      this.emit("points", { x: p.x, z: p.z, value: 100 });
      this.save("sent-home", p, 100, { id: p.id, name: p.name });
    } else {
      this.score -= 50;
      this.emit("toast", { text: p.name + " was healthy. Wrongful ejection −50", warning: true });
    }
    if (p.status === "swim") this.evacuatePerson(p, true);
    else this.depart(p, false);
    this.selected = null;
  }
  keepDoorOpen(side) {
    const remaining = this.doors[side];
    this.doors[side] =
      remaining < 0.45 ? this.venue.arrival.doorDuration - (remaining / 0.45) * 0.3 : Math.max(1, remaining);
  }
  returnRoute(side) {
    const door = this.venue.arrival;
    return [door.at(side, "outside"), door.at(side, "inside")];
  }
  depart(p, served = true) {
    if (p.chill) roofLeaving(this, p);
    p.ask = null;
    p.served = served;
    const fromQueue = p.status === "queue";
    const fromWater = p.status === "swim";
    if (!fromWater) this.dropFins(p);
    p.problem = null;
    if (served) {
      this.stats.served++;
      this.stats.totalHappiness += Math.max(0, p.h);
      let points = 100;
      const happy = p.h >= 70;
      if (happy) {
        points += 50;
        this.stats.happy++;
      } else if (p.h < 30) {
        this.stats.angry++;
        points -= 25;
      }
      if (p.wait < 8) points += 20;
      if (!p.hadCollision) points += 20;
      if (p.slowTime < 3) points += 25;
      const others = this.lanePeople(p.lane).filter((a) => a !== p);
      if (others.every((a) => a.type === p.type)) points += 25;
      if (p.vip) {
        points += 150;
        this.stats.vips++;
        // (the red carpet: a VIP is worth double)
        if (this.perks.vipScore) points = Math.round(points * this.perks.vipScore);
      }
      // A golden guest sent home happy: a star's worth for the date (week.mjs finishShift), and a moment of its own.
      if (p.golden && happy) {
        this.stats.golden = (this.stats.golden || 0) + 1;
        points += 100;
        this.emit("golden", { x: p.x, z: p.z, id: p.id, name: p.name });
      }
      // Marco's autograph (a perk): Marco sent home happy doubles everything for a while.
      if (p.star && happy && this.perks.autograph) {
        this.boostUntil = this.time + this.perks.autograph;
        this.emit("toast", {
          text: "✍️ Marco's autograph! Double points for " + this.perks.autograph + " s",
        });
      }
      if (this.venue.kids && !happy) points *= p.h < 30 ? KID_MOOD_PAY.cross : KID_MOOD_PAY.meh;
      points = Math.round(points * this.scoreMultiplier());
      this.score += points;
      this.emit("points", { x: p.x, z: p.z, value: points });
      this.emit("served", { happy, id: p.id });
      if (happy) this.bumpStreak("happy", p);
      else this.breakStreak(p.h < 30 ? "angry" : "meh", p);
    }
    p.status = "exit";
    if (fromWater) this.beginWaterExit(p);
    else
      p.path = fromQueue
        ? p.type === "child"
          ? [...this.venue.route(p, this.venue.arrival.at(p.side, "outside")), ...this.returnRoute(p.side)]
          : this.returnRoute(p.side)
        : this.venue.river ||
            this.venue.waves ||
            this.venue.roof ||
            p.chill ||
            this.venue.cruise ||
            this.venue.onsen ||
            this.venue.dive
          ? [...this.venue.route(p, this.venue.arrival.at(p.side, "outside")), ...this.returnRoute(p.side)]
          : [{ x: p.side * this.venue.pool.corridorX, z: p.z }, ...this.returnRoute(p.side)];
    p.lane = null;
    this.deselect(p.id);
  }
  dropFins(p) {
    if (!p.hasFins) return;
    p.hasFins = false;
    this.clutter.push({ id: ++this.uid, type: "fins", x: p.x, z: p.z });
    this.emit("drop", { x: p.x, z: p.z });
  }
  beginWaterExit(p) {
    if (this.venue.river) return beginRiverExit(this, p);
    if (this.venue.waves) return beginWaveExit(this, p);
    if (p.chill) return beginRoofExit(this, p);
    if (this.venue.onsen) return beginOnsenExit(this, p);
    if (this.venue.dive) return beginDiveExit(this, p);
    // Finish in the water at the nearer end, then climb out beside the blocks.
    const P = this.venue.pool;
    p.exitEnd = p.z >= 0 ? 1 : -1;
    p.exitPhase = "water";
    p.exitProgress = 0;
    const lane = p.lane ?? this.nearestLane(p.x);
    const x = this.lanes[lane] + 1.15;
    p.path = [
      { x: p.x, z: p.exitEnd * P.turnZ },
      { x, z: p.exitEnd * P.turnZ },
      { x, z: p.exitEnd * P.climbZ },
    ];
    p.bumpTime = 0;
    p.slipTime = 0;
  }
  // One in five riders drips a wet spot where they climb out of the river (incidents/wet.mjs).
  dripOnBank(p, at) {
    WetSpots.climbedOut(this, p, at);
  }
  tickWaterExit(p, dt) {
    if (this.venue.river) return tickRiverExit(this, p, dt);
    if (this.venue.waves) return tickWaveExit(this, p, dt);
    if (p.chill) return tickRoofExit(this, p, dt);
    if (this.venue.onsen) return tickOnsenExit(this, p, dt);
    if (this.venue.dive) return tickDiveExit(this, p, dt);
    if (p.status !== "exit" || !["water", "climb"].includes(p.exitPhase)) return false;
    if (p.exitPhase === "water") {
      p.actualSpeed = Math.max(1.6, p.desiredSpeed || 2.1);
      if (this.moveAlong(p, dt, p.actualSpeed)) {
        p.exitPhase = "climb";
        p.exitProgress = 0;
        p.angle = p.exitEnd > 0 ? 0 : Math.PI;
      }
    } else {
      const P = this.venue.pool;
      p.exitProgress = Math.min(1, p.exitProgress + dt / 0.65);
      const t = p.exitProgress * p.exitProgress * (3 - 2 * p.exitProgress);
      p.z = p.exitEnd * (P.climbZ + (P.endWalkZ - P.climbZ) * t);
      if (p.exitProgress === 1) {
        p.exitPhase = "deck";
        p.actualSpeed = 0;
        if (p.rescueRecover) {
          this.rescueOnDeck(p);
          return true;
        }
        this.dropFins(p);
        p.stunned = Math.max(p.stunned || 0, 1);
        // One in five drips a wet spot where they got out (incidents/wet.mjs).
        WetSpots.climbedOut(this, p, { x: p.x, z: p.exitEnd * (P.endWalkZ + 0.15) });
        // A massage table waiting for someone (incidents/massage.mjs): this swimmer goes to it instead of home.
        if (this.massage && Massage.claim(this, p)) {
          this.emit("splash", { x: p.x, z: p.exitEnd * P.climbZ });
          return true;
        }
        // Reach the outside corner first, then follow the long side back to the locker (on the cruise ship, the ship's routes).
        if (this.venue.cruise) {
          p.path = [
            ...this.venue.route(p, this.venue.arrival.at(p.side, "outside")),
            ...this.returnRoute(p.side),
          ];
          this.emit("splash", { x: p.x, z: p.exitEnd * P.climbZ });
          return true;
        }
        p.path = [
          { x: p.side * P.corridorX, z: p.exitEnd * P.endWalkZ },
          { x: p.side * P.corridorX, z: this.venue.arrival.doorZ },
          ...this.returnRoute(p.side),
        ];
        this.emit("splash", { x: p.x, z: p.exitEnd * P.climbZ });
      }
    }
    return true;
  }
  lose(p) {
    if (p.chill) roofLeaving(this, p);
    this.score -= p.vip ? 300 : 100;
    this.stats.lost++;
    this.breakStreak("lost", p);
    this.emit("toast", {
      text: p.vip
        ? p.name + ", the VIP, stormed out. VIP lost −300"
        : p.name + " lost patience. Customer lost −100",
      warning: true,
    });
    if (p.status === "swim") {
      this.depart(p, false);
      return;
    }
    if (p.hasFins) {
      p.hasFins = false;
      this.clutter.push({ id: ++this.uid, type: "fins", x: p.x, z: p.z });
      this.emit("drop", { x: p.x, z: p.z });
    }
    p.status = "exit";
    const door = this.venue.arrival;
    p.path = [...this.venue.route(p, door.at(p.side, "outside")), ...this.returnRoute(p.side)];
    p.lane = null;
    this.deselect(p.id);
  }
  // A door is a point every guest must cross exactly; a door in the back wall (crossed along z: the Kids Pool's gate, Senior Aqua
  // Fit's glass doors) is passed once a guest is through it, so a few slow walkers arriving together cannot jostle each other off
  // that point for ever.
  passedWaypoint(entity) {
    const at = entity.path[0],
      next = entity.path[1],
      door = this.venue.arrival,
      dist = Math.hypot(at.x - entity.x, at.z - entity.z);
    if (!door.isDoorPoint(at)) return dist < 0.58;
    if (dist < 0.08) return true;
    return (
      door.crossesZ &&
      Math.abs(at.x - entity.x) < 0.6 &&
      Math.abs(entity.z - at.z) < 1.2 &&
      (entity.z - at.z) * (next.z - at.z) > 0
    );
  }
  moveAlong(entity, dt, speed) {
    if (!entity.path.length) return true;
    // Shared corners are approach zones, not single points every body must occupy.
    if (entity.path.length > 1 && this.passedWaypoint(entity)) entity.path.shift();
    const target = entity.path[0],
      dx = target.x - entity.x,
      dz = target.z - entity.z,
      dist = Math.hypot(dx, dz);
    entity.angle = Math.atan2(dx, dz);
    if (dist <= speed * dt) {
      entity.x = target.x;
      entity.z = target.z;
      entity.path.shift();
    } else {
      const heading = deckHeading(this, entity, dx / dist, dz / dist);
      let x = entity.x + heading.x * speed * dt,
        z = entity.z + heading.z * speed * dt;
      // A kid running about the deck keeps to open deck: a sidestep into the water or a bench is not taken (the straight step is,
      // if that is clear; else they wait a moment).
      if (entity.type === "child" && entity.status === "queue" && !this.venue.isDeck(x, z, this.level, 0)) {
        x = entity.x + (dx / dist) * speed * dt;
        z = entity.z + (dz / dist) * speed * dt;
        if (!this.venue.isDeck(x, z, this.level, 0) && this.venue.isDeck(entity.x, entity.z, this.level, 0)) {
          x = entity.x;
          z = entity.z;
        }
      }
      // Round a station the player has set down in the way (2 January 2027).
      if (this.venue.places) {
        slideRound(this.venue, entity.x, entity.z, x, z, speed * dt, target.x, target.z, slid);
        x = slid.x;
        z = slid.z;
      }
      // A passing sidestep on the return route must also stay outside the water (the river's routes go round it themselves).
      const P = this.venue.pool;
      if (
        !this.venue.river &&
        !this.venue.onsen &&
        (entity.exitPhase === "deck" || (entity.status === "enter" && entity.path.length > 1)) &&
        Math.abs(x) < P.keepOutX &&
        Math.abs(z) < P.keepOutZ
      ) {
        if (Math.abs(entity.x) >= P.keepOutX) x = Math.sign(entity.x) * P.keepOutX;
        else if (Math.abs(entity.z) >= P.keepOutZ || entity.status !== "recovering")
          z = Math.sign(entity.z) * P.keepOutZ;
        else if (Math.abs(x) < P.deckX && Math.abs(z) < P.deckZ) {
          // A swimmer walking to the bench after a rescue, pushed a little way into the box's margin (outside the water, inside the
          // box) by the coach, who climbed out on that very side and may stand in the way: not thrown across the pool to its
          // end (they were: sent back 4.5 m again and again, never reaching the bench), only kept out of the water itself.
          x = entity.x;
          z = entity.z;
        }
      }
      entity.x = x;
      entity.z = z;
    }
    return entity.path.length === 0;
  }

  tickDeckTrip(p, dt) {
    p.annoyedTime = Math.max(0, (p.annoyedTime || 0) - dt);
    if (
      !(
        ["enter", "exit", "arriving", "recovering", "evacuating"].includes(p.status) ||
        (p.status === "queue" && p.type === "child") ||
        (p.status === "fleeing" && p.fleePhase === "run")
      ) ||
      p.evacWater ||
      p.recoveryStage === "resting" ||
      ["water", "climb"].includes(p.exitPhase) ||
      p.arrivalHold > 0
    )
      return false;
    if (p.slipTime > 0) {
      p.slipTime = Math.max(0, p.slipTime - dt);
      return true;
    }
    p.stunned = Math.max(0, (p.stunned || 0) - dt);
    // (Wet spots trip the guests here; the coach slips in them in coach.mjs: incidents/wet.mjs.)
    const wet = wetSpotAt(this, p.x, p.z),
      // (and the influencer filming in the middle of the deck: they walk straight into them, incidents/influencer.mjs)
      snap = wet ? null : influencerAt(this, p);
    // (and whatever lies about the deck, hands.mjs: a fall over it costs points, and the thing skids out of the way)
    const thing = !p.stunned && !wet && !snap && dropOn(this) ? tripThing(this, p) : null;
    if (!p.stunned && (thing || wet || snap || this.slipperyAt(p.x, p.z, 0.6, true))) {
      p.slipTime = 0.65;
      p.stunned = 3;
      p.annoyedTime = 0.85;
      p.deckPenalty = (p.deckPenalty || 0) + 6;
      p.h = Math.max(0, p.h - 6);
      this.emit("slip", { id: p.id, x: p.x, z: p.z });
      if (thing) trippedOver(this, p, thing);
      else if (wet) slippedInWet(this, p, wet);
      else if (snap) trippedOverInfluencer(this, p, snap);
      return true;
    }
    return false;
  }
  // A tick of the shift is the same on every machine of a co-op crew: it runs as the first coach (coach 0, the host's), whichever
  // player's machine runs it (sim.actor is the local player's coach between ticks, for what their screen asks: net.mjs), and
  // each coach's own part of it as that coach.
  tick(dt) {
    // (`tickShift`, not `tick` again: whoever counts the ticks from outside, the recorder of the highlight, must see one, 25 December
    // 2026: a guest's record counted every tick twice, so no guest ever saw a highlight)
    return this.actor ? this.as(0, () => this.tickShift(dt)) : this.tickShift(dt);
  }
  // Co-op: a player has gone (net.mjs `left`). Their coach stands where he is, and what he held goes back to its place. An input of
  // the host's on that coach, so every machine does it at the same tick.
  standDown() {
    this.clearInput();
    this.letGo();
  }
  tickShift(dt) {
    dt = Math.min(Math.max(0, dt), 0.1);
    if (this.status === "countdown") {
      const before = Math.ceil(this.countdown);
      this.countdown = Math.max(0, this.countdown - dt);
      if (this.countdown < 0.000001) {
        this.countdown = 0;
        this.status = "playing";
        this.emit("go");
      } else if (Math.ceil(this.countdown) !== before)
        this.emit("countdown", { value: Math.ceil(this.countdown) });
      return;
    }
    if (this.status !== "playing") return;
    const hold = this.clockHold();
    if (hold && (this.heldFor || 0) < HOLD_LIMIT && (this.heldFor || 0) + dt >= HOLD_LIMIT)
      this.emit("toast", { text: "The clock is running again. Finish the clean-up!", warning: true });
    this.heldFor = hold ? (this.heldFor || 0) + dt : 0;
    this.time += this.clockHeld() ? 0 : dt;
    this.arrivalTime += dt;
    if (!this.lastCalled && this.inLastCall()) {
      this.lastCalled = true;
      this.emit("last-call", {
        seconds: Math.round(this.config.duration - this.time),
        scale: this.fun.lastCallScale,
      });
    }
    for (const side of [-1, 1]) this.doors[side] = Math.max(0, this.doors[side] - dt);
    while (this.nextArrival < this.schedule.length && this.arrivalTime >= this.schedule[this.nextArrival].at)
      this.spawn({ ...this.schedule[this.nextArrival++], entrance: true });
    this.tickLessons(dt);
    this.updateRescue();
    if (this.ship) updateShip(this, dt);
    prepareDeck(this, dt);
    for (let i = 0; i < this.coaches.length; i++) this.as(i, () => this.updateCoach(dt));
    this.updateSanitation(dt);
    this.updateChaos(dt);
    const crowd = this.crowdPanic();
    for (const p of this.people) {
      // (The big moment's racers are no customers: big-moment.mjs moves them until they climb out.)
      if (p.racer && p.status !== "exit") continue;
      if (waitingInWater(this, p) || heldInWater(this, p, crowd) || (this.rescue && p.status === "enter"))
        continue;
      if (
        p.highTen > 0 || // (stopped for a high ten, incidents/asks.mjs)
        this.tickDeckTrip(p, dt) ||
        this.tickAnnoyed(p, dt) ||
        this.tickRecovery(p, dt) ||
        this.tickWaterExit(p, dt) ||
        this.tickEvacuation(p, dt) ||
        this.tickFleeing(p, dt) ||
        this.tickSwitch(p, dt) ||
        this.tickJumper(p, dt) ||
        (this.dive && tickDiver(this, p, dt)) || // (the Jumping Pool's divers: dive.mjs moves them)
        p.status === "injured" ||
        p.status === "massage" // (on the way to the massage table, or on it: incidents/massage.mjs moves them)
      )
        continue;
      p.eyeCooldown = Math.max(0, p.eyeCooldown - dt);
      p.collisionCooldown = Math.max(0, p.collisionCooldown - dt);
      if (p.status === "arriving") {
        if (p.arrivalHold > 0) p.arrivalHold = Math.max(0, p.arrivalHold - dt);
        else if (this.moveAlong(p, dt, this.pace(p, this.venue.arrival.walkSpeed))) {
          p.status = "queue";
          p.angle = 0;
          this.emit("arrived", { id: p.id });
        }
      } else if (p.status === "queue") {
        // (At the Wave Pool a guest only waits while the pool is closed; else straight down to the beach.)
        if (this.venue.waves && !this.closed && !this.cleanup) {
          walkToWaves(this, p);
          continue;
        }
        // (Up on the roof the coach seats them, Phase 3: they wait by the lift. On the ship they find their own way.)
        if (p.chill && !this.venue.roof && !this.closed && !this.cleanup) {
          walkToActivity(this, p);
          continue;
        }
        if (p.type === "child") this.roamKid(p, dt);
        // (At the hot springs the snow is cold: the longer they wait, the colder they get, and the cold bites, onsen.mjs.)
        if (this.onsen) tickCold(this, p, dt);
        if (!(p.nervous > 0)) p.wait += dt; // (a nervous guest's patience waits for a word, incidents/asks.mjs)
        p.h = clamp(100 - (p.wait / p.waitLimit) * 100 - (p.deckPenalty || 0) - (p.coldPenalty || 0), 0, 100);
        if (p.h <= 0) this.lose(p);
      } else if (p.status === "enter" || p.status === "exit") {
        if (this.venue.river && tickRiverEnter(this, p, dt)) continue;
        if (this.venue.waves && tickWaveEnter(this, p, dt)) continue;
        if (this.venue.onsen && tickOnsenEnter(this, p, dt)) continue;
        if (this.venue.dive && tickTubEnter(this, p, dt)) continue;
        if (p.chill && tickRoofEnter(this, p, dt)) continue;
        if (this.tickChair(p, dt)) continue;
        if (
          p.status === "exit" &&
          Math.hypot(
            p.x - this.venue.arrival.at(p.side, "door").x,
            p.z - this.venue.arrival.at(p.side, "door").z,
          ) < 2.4
        )
          this.keepDoorOpen(p.side);
        if (this.moveAlong(p, dt, this.pace(p, p.status === "exit" ? 4.5 : 3.3))) {
          if (p.status === "exit" && p.toChair) this.reachChair(p);
          else if (p.status === "exit") {
            p.status = "gone";
            this.emit("gone", { id: p.id });
          } else {
            p.status = "swim";
            if (!p.resumingWorkout) p.workTime = 0;
            else if (this.chlorine > 75 && this.chlorine > p.chlorineTolerance && !p.problem) {
              p.problem = "eyes";
              p.irritation = 10;
            }
            p.resumingWorkout = false;
            const lane = this.lanePeople(p.lane);
            // Into the water at the start of the near length, facing down the lane (circuit 0, straight ahead of where they
            // walked to: lane + 0.6). Not at 30, the turn across the near end: there they lay side-on to the lane for the first
            // second (the creator saw it in every pool, 18 October 2026).
            let candidate = 0;
            for (let n = 0; n < lane.length; n++) {
              if (
                lane.some(
                  (a) =>
                    a !== p &&
                    Math.min((a.p - candidate + CIRCUIT) % CIRCUIT, (candidate - a.p + CIRCUIT) % CIRCUIT) <
                      1.1,
                )
              )
                candidate = (candidate + 1.5) % CIRCUIT;
            }
            p.p = candidate;
            if (p.needsFins && !p.midFins && !p.hasFins) p.problem = "fins";
            // An aqua-aerobics guest jumps in at the edge too, and swims out to their spot (`aquaSwim`, updateLane).
            if (p.type === "aqua") {
              p.z = Math.max(p.z, ENTRY.waterZ);
              p.aquaSwim = true;
            }
            this.emit("splash", { x: p.x, z: ENTRY.waterZ });
          }
        }
      }
    }
    if (this.ship) driftDeck(this, dt);
    resolveDeck(this);
    if (this.venue.river) updateRiver(this, dt);
    else if (this.venue.waves) updateWavePool(this, dt);
    else if (this.venue.onsen) updateOnsen(this, dt);
    else if (this.venue.dive) updateDive(this, dt);
    else {
      if (this.venue.chill) updateRooftop(this, dt);
      if (!this.venue.roof) for (let i = 0; i < this.lanes.length; i++) this.updateLane(i, dt);
    }
    if (this.closed === 0) {
      const swimmers = this.people.filter((p) => p.status === "swim").length;
      this.contamination = clamp(
        this.contamination +
          swimmers * dt * (0.14 + this.difficulty * 0.025) -
          dt * Math.max(0, this.chlorine - 25) * 0.005,
        0,
        100,
      );
      this.chlorine = Math.max(0, this.chlorine - dt * (0.055 + swimmers * 0.012));
      if (this.contamination > 48 && !this.warnedWater) {
        this.warnedWater = true;
        this.emit("toast", { text: "The water is getting cloudy. Time for a chlorine run.", warning: true });
      }
      if (this.contamination < 30) this.warnedWater = false;
    }
    // (a guided shift that is over once its few guests have all come and gone: `config.endWhenDone`, the first one's four
    // swimmers. A lesson with a runner to come is not over before the runner has been and gone, `lessonRunnerBusy`; nobody
    // waits for the life ring to be hung up, 25 December 2026)
    const allDone =
      this.config.endWhenDone &&
      this.nextArrival >= this.schedule.length &&
      this.people.length > 0 &&
      this.people.every((p) => p.status === "gone") &&
      !this.lessonRunnerBusy();
    if ((this.time >= this.config.duration || allDone) && !this.clockHeld()) {
      this.status = "ended";
      for (const p of this.people) {
        if (
          [
            "swim",
            "enter",
            "queue",
            "arriving",
            "evacuating",
            "panic",
            "recovering",
            "fleeing",
            "switch",
            "injured",
            "trampoline",
            "lounge",
            "overboard",
            "fell-in",
          ].includes(p.status) ||
          // (the Jumping Pool: still walking to a board, or waiting in its line)
          (p.status === "dive" && ["walk", "line"].includes(p.dive))
        ) {
          // (guests to the last second: one sent in and content goes home content, flow.mjs `homeContent`; in a lesson too)
          if ((flowOn(this) || this.config.tutorial) && homeContent(this, p)) {
            this.stats.home = (this.stats.home || 0) + 1;
            p.status = "gone";
            continue;
          }
          this.stats.lost++;
          this.score -= this.config.closingPenalty ?? 100;
          p.status = "gone";
        }
      }
      this.emit("ended");
    }
  }
  updateLane(i, dt) {
    if (this.rescue || this.crowdPanic()) return;
    const swimmers = this.lanePeople(i);
    if (!swimmers.length) return;
    const n = swimmers.length,
      laps = swimmers.filter((p) => p.type !== "aqua" && p.type !== "child"),
      kids = this.venue.kids ? this.people.filter((p) => p.status === "swim" && p.type === "child") : [],
      aqua = swimmers.filter((p) => p.type === "aqua");
    // (two to a lane split it, from three they swim in a circle; in the guided shift that teaches speeds, `config.sorting`, two
    // of different speeds share one line too, so a Pro behind a beginner is held up: tutorial.mjs, the second guided shift)
    const circle =
      n >= 3 || (!!this.config.sorting && laps.length > 1 && laps.some((a) => a.type !== laps[0].type));
    const ordered = [...laps].sort((a, b) => a.p - b.p);
    const desired = new Map();
    for (const p of laps) {
      let speed = p.desiredSpeed * (p.hasFins ? 1.3 : 1) * (p.boost || 1);
      if (p.problem) speed = p.p >= 29.9 || p.p <= 0.1 ? 0 : 1.9;
      if (p.collisionTime > 0) speed = 0;
      const pos = loopPosition(p.p, this.lanes[i]);
      if (aqua.length && Math.abs(pos.z) < 2.1 + aqua.length * 0.2) speed = Math.min(speed, 0.55);
      if (this.ship) speed *= swimLean(this, p.p);
      desired.set(p.id, speed);
    }
    // Propagate every restriction around the circle; movement is computed from a shared snapshot.
    const actual = new Map(desired);
    if (circle && laps.length > 1) {
      for (let pass = 0; pass < laps.length; pass++) {
        for (let k = 0; k < ordered.length; k++) {
          const p = ordered[k],
            ahead = ordered[(k + 1) % ordered.length];
          const gap = (ahead.p - p.p + CIRCUIT) % CIRCUIT;
          const limit = gap < 2 ? actual.get(ahead.id) : Math.max(0, (gap - 1.1) / dt);
          actual.set(p.id, Math.min(actual.get(p.id), limit));
        }
      }
    }
    for (const p of swimmers) {
      p.workTime += dt;
      this.tickStomach(p, dt);
      if (this.cleanup) return;
      p.collisionTime = Math.max(0, p.collisionTime - dt);
      if (p.type === "child") this.paddle(p, dt, kids);
      else if (p.type === "aqua" && this.venue.class) {
        // The Aqua Disco's class: two to a row, the front row nearest the stage first and the rest behind, down the whole zone,
        // everyone facing the stage (+z). More than
        // CLASS_ROOM in a zone and they bump elbows: everyone in it loses mood, the more the worse.
        const idx = aqua.indexOf(p);
        p.x = this.lanes[i] + (idx % 2 ? -0.75 : 0.75) + (Math.floor(idx / 2) % 2 ? 0.2 : -0.2);
        const targetZ = p.problem ? ENTRY.waterZ : Math.max(-5.8, 6.2 - Math.floor(idx / 2) * 2.6);
        aquaTo(p, targetZ, dt);
        const over = aqua.length - CLASS_ROOM;
        if (over > 0) {
          p.h -= dt * 0.9 * over;
          if (!p.complained && p.h < 80) {
            p.complained = true;
            this.emit("blocked", { id: p.id, lane: i, crowded: true });
            this.crowdToast ||= {};
            if (!(this.time - (this.crowdToast[i] ?? -99) < 20)) {
              this.crowdToast[i] = this.time;
              this.emit("toast", {
                text: "Zone " + (i + 1) + " is packed! Spread the class out: four to a zone.",
                warning: true,
              });
            }
          }
        }
      } else if (p.type === "aqua") {
        const idx = aqua.indexOf(p);
        p.x = this.lanes[i] + (idx % 2 ? -0.55 : 0.55);
        const targetZ = p.problem ? ENTRY.waterZ : -1.5 + Math.floor(idx / 2) * 1.2;
        aquaTo(p, targetZ, dt);
        if (laps.length) p.h -= dt * 0.5;
      } else {
        p.actualSpeed = actual.get(p.id);
        const desiredSpeed = p.desiredSpeed * (p.hasFins ? 1.3 : 1) * (p.boost || 1);
        const deficit = Math.max(0, desiredSpeed - p.actualSpeed);
        if (deficit > 0.35 && !p.problem) {
          p.blocked += dt;
          p.slowTime += dt;
          p.h -= dt * deficit * (0.58 + this.difficulty * 0.06) * (p.vip ? 1.4 : 1);
          if (p.blocked > 2.5 && !p.complained) {
            p.complained = true;
            this.emit("blocked", { id: p.id, lane: i });
          }
        } else {
          p.blocked = Math.max(0, p.blocked - dt);
          if (p.blocked < 0.2) p.complained = false;
        }
        if (circle && p.blocked > 4 && p.collisionCooldown === 0 && deficit > 1) {
          const k = ordered.indexOf(p),
            ahead = ordered[(k + 1) % ordered.length];
          if (ahead && ahead !== p && (ahead.p - p.p + CIRCUIT) % CIRCUIT < 2.05) {
            p.collisionTime = 1.1;
            ahead.collisionTime = 0.8;
            p.collisionCooldown = 10;
            this.stats.collisions++;
            this.score -= 50;
            p.h -= 10;
            ahead.h -= 8;
            p.hadCollision = true;
            this.emit("collision", { x: p.x, z: p.z, id: p.id });
            // (no lost goggles in a guided shift with its own guests: its lesson is the lanes, `config.arrivals`)
            if (this.level > 1 && !p.problem && !this.config.arrivals && this.random() < 0.26) {
              p.problem = "goggles";
              this.clutter.push({
                id: ++this.uid,
                type: "goggles",
                owner: p.id,
                x: this.lanes[i],
                z: ENTRY.dropZ,
              });
              this.emit("toast", {
                text: p.name + " lost their goggles. Bring them help at the starting-block end.",
                warning: true,
              });
            }
          }
        }
        p.p = (p.p + p.actualSpeed * dt) % CIRCUIT;
        p.traveled += p.problem ? 0 : p.actualSpeed * dt;
        let pos = loopPosition(p.p, this.lanes[i]);
        if (!circle) {
          pos.x = this.lanes[i] + (laps.indexOf(p) === 0 ? -0.65 : 0.65);
          if (n === 1) pos.x = this.lanes[i];
        }
        p.x = pos.x;
        p.z = pos.z;
        p.angle = pos.angle;
        // (now and then a lap swimmer asks the coach for a tip: tips.mjs)
        tickTips(this, p, dt);
        if (p.needsFins && p.midFins && !p.hasFins && p.traveled >= 15.6 && !p.problem) {
          p.problem = "fins";
          this.emit("toast", {
            text: p.name + " finished a lap and needs fins. Meet them at the starting-block end with a pair!",
            warning: true,
          });
        }
      }
      if (this.chlorine > p.chlorineTolerance && p.eyeCooldown === 0) {
        p.irritation += dt * (this.chlorine - p.chlorineTolerance) * 0.14;
        if (p.irritation > 10 && !p.problem) {
          p.problem = "eyes";
          this.emit("toast", { text: p.name + " has sore eyes. Fetch eye relief.", warning: true });
        }
      } else p.irritation = Math.max(0, p.irritation - dt * 0.8);
      const crowd = p.type === "child" ? 0 : Math.max(0, n - (p.type === "beginner" ? 3 : 4));
      p.h -=
        dt *
        (crowd * 0.5 + Math.max(0, this.contamination - 35) * 0.025 + (p.problem ? 1.6 : 0)) *
        (p.vip ? 1.4 : 1);
      if (p.type === "beginner" && swimmers.some((s) => s.type === "advanced")) p.h -= dt * 0.25;
      p.h = clamp(p.h, 0, 100);
      if (p.h <= 0) {
        this.lose(p);
        continue;
      }
      if (
        !p.problem &&
        !p.stomachWarning &&
        !p.ask &&
        (this.config.workoutSeconds
          ? p.workTime >= this.config.workoutSeconds
          : ((p.type === "aqua" || p.type === "child") && p.workTime >= p.workTarget) ||
            (p.type !== "aqua" && p.type !== "child" && p.traveled >= p.workTarget && p.workTime > 12))
      )
        this.depart(p, true);
    }
  }
  // The Wave Pool's WAVES button: stop the machine, or start it again (wave-pool.mjs).
  toggleWaves() {
    return this.venue.waves ? toggleWaves(this) : false;
  }
  // The third lesson (`config.tutorial` 2, tutorial.mjs): the fins guest has had their fins and been sent to a lane, and the
  // lesson's cramp has been rescued, the swimmer out of the water (hanging the ring up is a tip, not a condition, 25 December
  // 2026). Until then the shift's incidents wait (chaos.mjs).
  lessonsDone() {
    if (this.config.tutorial !== 2) return true;
    const fins = this.people.find((p) => p.finsFirst);
    return !!this.lessonCrampDone && !finsWaiting(fins) && !this.rescue;
  }
  // The lessons' runner (25 December 2026: the game is called No Running!; incidents/runner.mjs): whether its moment has come.
  // In the third lesson, after the rescue; in its rematch (`config.rematch`), in the middle, once the fins guest has been sent off
  // (the cramp waits for it).
  lessonRunnerDue() {
    if (this.config.tutorial !== 2 || !this.config.firstRunner) return false;
    if (!this.config.rematch) return !!this.lessonCrampDone && !this.rescue;
    return this.people.length >= 2 && !finsWaiting(this.people.find((p) => p.finsFirst));
  }
  // Whether the lesson's runner is still to come or still about.
  lessonRunnerBusy() {
    if (!this.config.tutorial) return false;
    return runnerActive(this) || (!this.lessonRunnerCame && this.lessonRunnerDue());
  }
  // The shift's clock waits at the end for a runner the lesson still owes (at most HOLD_LIMIT, as any hold: chaos.mjs).
  clockHold() {
    return super.clockHold() || (this.time >= this.config.duration - 1 && this.lessonRunnerBusy());
  }
  // The second guided shift's cramp: once the fins guest is in the water (or gone), the swimmer longest in the water cramps a
  // few seconds later, in the middle of the pool where the coach can see them (rescue.mjs starts it).
  tickLessons(dt) {
    if (this.config.tutorial !== 2) return;
    // Nobody fetches the swimmer: they get to the edge by themselves, the lesson goes on, and it comes back once (`lessonMissed`).
    if (this.rescue?.stage === "stranded" && this.rescue.victim === this.lessonCramp) {
      this.lessonWaited =
        (this.lessonWaited || 0) + dt * (this.coaches.some((c) => c.carry === "lifering") ? 0.6 : 1);
      if (this.lessonWaited > LESSON_PATIENCE) this.savedThemselves(this.get(this.lessonCramp));
    }
    if (!this.lessonRunnerCame && this.lessonRunnerDue()) {
      this.lessonRunnerAt ??= this.time + RUNNER_BEAT;
      if (this.time >= this.lessonRunnerAt && this.triggerChaos("runner")) this.lessonRunnerCame = true;
    }
    if (this.lessonCramp !== undefined && !this.lessonCrampDone) {
      const p = this.get(this.lessonCramp);
      if (p?.crampDone && !this.rescue) this.lessonCrampDone = true;
      // (out of the water before the cramp came: the next swimmer has it)
      else if (!p || (!p.crampDone && p.status !== "swim")) this.lessonCramp = undefined;
    }
    if (this.lessonCramp !== undefined) return;
    // (in a rematch the runner comes first)
    if (this.config.rematch && this.lessonRunnerBusy()) return;
    // (the fins first: the guest who asks for them is the second to come, so the cramp waits for them too)
    const fins = this.people.find((p) => p.finsFirst);
    if (this.people.length < 2 || finsWaiting(fins)) return;
    // (in a guided shift with its own few guests, `config.arrivals`, the fins guest may have the cramp when nobody else is in the
    // water, so the lesson always comes)
    const own = !!this.config.arrivals;
    const p = this.people
      .filter((q) => q.status === "swim" && (own || !q.finsFirst) && !q.vip && !q.problem && !q.racer)
      .sort(
        (a, b) => (own ? +!!a.finsFirst - +!!b.finsFirst : 0) || b.workTime - a.workTime || a.id - b.id,
      )[0];
    if (!p) return;
    this.lessonCramp = p.id;
    p.crampAt = p.workTime + 3;
  }
  savedThemselves(p) {
    this.lessonMissed = true;
    p.resumeLane = p.lane ?? p.resumeLane;
    p.rescueRecover = true;
    p.rescueRingId = null;
    p.problem = null;
    p.status = "exit";
    this.beginWaterExit(p);
    p.lane = null;
    this.rescue.stage = "escaping";
    this.emit("toast", {
      text: p.name + " struggled to the edge alone. Next time, swim out with a life ring!",
      warning: true,
    });
  }
  summary() {
    // (never three in a lesson whose swimmer had to save themselves)
    const reached = this.config.thresholds.filter((t) => this.score >= t).length,
      stars = this.lessonMissed ? Math.min(2, reached) : reached;
    return {
      ...this.stats,
      score: this.score,
      stars,
      bestStreak: this.bestStreak,
      avgWait: this.people.filter((p) => p.assignedAt !== null).length
        ? this.stats.totalWait / this.people.filter((p) => p.assignedAt !== null).length
        : 0,
      avgHappiness: this.stats.served ? this.stats.totalHappiness / this.stats.served : 0,
      met: [...new Set(this.met || [])], // the roaming incidents that really started (week.mjs finishShift)
      ...(this.finds.length && { finds: [...this.finds] }), // the crossovers seen (the scrapbook)
      // (the third lesson done: never again, week.mjs; not when the swimmer had to save themselves)
      ...(this.config.tutorial === 2 && { lessons: this.lessonsDone() && !this.lessonMissed }),
    };
  }
}
