// Chaos layer: a seeded per-shift incident schedule, visiting characters (kids, dogs, cannonballers), deck
// hazards, fleeing swimmers and shared reopen/hint/panel plumbing. Each incident lives in its own module under
// incidents/ and plugs into the hooks below, so systems stay small and never reach into each other.
import { RescueController, waitingInWater } from "./rescue.mjs";
import { ENTRY } from "./spatial.mjs";
import { FishKid, netHome } from "./incidents/fish.mjs";
import { Hands, dropOn, isRoomTool, letFall, lyingOne, thingName, whereIs } from "./hands.mjs";
import { LooseDog } from "./incidents/dog.mjs";
import { CannonballCarl } from "./incidents/carl.mjs";
import { PowerOutage } from "./incidents/outage.mjs";
import { Karen, annoyable } from "./incidents/karen.mjs";
import { Influencer } from "./incidents/influencer.mjs";
import { Massage } from "./incidents/massage.mjs";
import { Runner, approachRunner } from "./incidents/runner.mjs";
import { Asks } from "./incidents/asks.mjs";
import { Shark } from "./incidents/shark.mjs";
import { Leak, Furnace } from "./incidents/leak.mjs";
import { planTwists, startTwist } from "./incidents/twist.mjs";
import { WetSpots, useMop } from "./incidents/wet.mjs";
import { CoachTips } from "./tips.mjs";
import { BigMoment } from "./big-moment.mjs";
import { FLOW, flowOn, flowStep, tooMuch } from "./flow.mjs";
import { WaveMachine } from "./wave-pool.mjs";
import { WAVE } from "./waves.mjs";
import { RooftopParty } from "./rooftop.mjs";
import { ShipDeck } from "./ship.mjs";
import { SnowMonkeys, onsenOutPath } from "./onsen.mjs";
import { nearestSpring } from "./onsen-plan.mjs";
import { DivingBoards, tubOutPath } from "./dive.mjs";
import { inTub } from "./dive-plan.mjs";
import {
  Trampoline,
  tickJumper,
  blockedLane,
  assignTrampoline,
  injuredOnDeck,
} from "./incidents/trampoline.mjs";

// (The wet spots come last: a chore, so every incident's hint and alert come before theirs.)
// (The Wave Pool's machine is no incident either: its hints and alerts come after every incident's, before the wet spots'. Nor is
// the Rooftop Pool's party: its margaritas, sunbeds, selfies and the DJ's drop.)
export const SYSTEMS = [
  BigMoment,
  PowerOutage,
  CannonballCarl,
  FishKid,
  LooseDog,
  Trampoline,
  Karen,
  Influencer,
  Massage,
  Leak,
  Furnace,
  Runner,
  Asks,
  Shark,
  WaveMachine,
  RooftopParty,
  ShipDeck,
  SnowMonkeys,
  DivingBoards,
  CoachTips,
  Hands,
  WetSpots,
];

// The longest a single hold stops the shift's clock (clockHeld): long enough for any clean-up or rescue played out, short
// enough that trouble left alone cannot keep a shift going for ever.
export const HOLD_LIMIT = 30;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Clicking incident gear: what it is for, and whether the coach should head there right now.
const FIXTURES = {
  bell: {
    needed: (s) => !!s.shark && !s.shark.retreat,
    go: "Ring the bell by the lifeguard tower!",
    about: "Ring the bell when a shark approaches to call everyone in.",
  },
  fishNet: {
    needed: (s) => s.fish?.stage === "loose" || s.coach.carry === "fishnet",
    go: "Walk to the fish net and press E.",
    about: "The fish net. You will need it if a fish ever ends up in the pool.",
  },
  treats: {
    needed: (s) => !!s.dog || s.coach.carry === "treats",
    go: "Walk to the dog treats and press E.",
    about: "Dog treats. Handy if a dog ever wanders in.",
  },
  flashlight: {
    needed: (s) => s.outage?.stage === "dark" || s.coach.carry === "flashlight",
    go: "Walk to the flashlight and press E.",
    about: "The flashlight, for finding the breakers in a blackout.",
  },
  fuseBox: {
    needed: (s) => ["flicker", "dark"].includes(s.outage?.stage),
    go: "Run to the fuse box and press E.",
    about: "The fuse box. Reset it quickly if the lights start flickering.",
  },
  mop: {
    needed: (s) => s.wetSpots.length > 0 || s.coach.carry === "mop",
    go: "Walk to the mop bucket and press E.",
    about:
      "The mop and its bucket. Swimmers climbing out drip wet spots on the deck: mop them before someone slips.",
  },
  medkit: {
    needed: (s) => s.coach.carry === "medkit" || s.people.some((p) => p.status === "injured"),
    go: "Walk to the medical kit and press E.",
    about: "The medical kit, for swimmers hurt in a trampoline crash.",
  },
};

export class ChaosController extends RescueController {
  constructor(venue) {
    super(venue);
    this.visitors = [];
    this.hazards = [];
    this.chaosPlan = [];
    this.chaosSeed = 1;
    // Mid-shift twists: a lane taken out of service, and an override of who arrives next (see incidents/twist.mjs).
    this.laneClosure = -1;
    this.mixOverride = null;
    this.storm = null;
    this.systems = SYSTEMS;
    for (const system of this.systems) system.init?.(this);
  }
  // A separate random stream keeps swimmer generation identical whether or not a shift has chaos.
  chaosRandom() {
    this.chaosSeed = (Math.imul(this.chaosSeed, 1664525) + 1013904223) >>> 0;
    return this.chaosSeed / 4294967296;
  }
  planChaos() {
    this.chaosSeed = (this.seed ^ 0x9e3779b9) >>> 0 || 1;
    this.chaosPlan = (this.config.chaos || []).map((entry) => ({
      kind: entry.kinds[Math.floor(this.chaosRandom() * entry.kinds.length)],
      at: entry.window[0] + this.chaosRandom() * (entry.window[1] - entry.window[0]),
      done: false,
    }));
    this.chaosPlan.push(...planTwists(this.config));
  }
  system(key) {
    return this.systems.find((s) => s.key === key);
  }
  activeSystems() {
    return this.systems.filter((s) => s.isActive(this));
  }
  // Why an incident cannot start now, in a few words ("" when it can): the shift's clock must be running, nothing else may be going
  // on, and the level allows only so many at once. `ignoreStatus` leaves the clock out (the playtest panel asks while the shift waits
  // behind its dialog).
  // `press`: a planned incident that has waited long enough (flow.mjs): it no longer waits for the big moment, and may come on top
  // of one other.
  chaosBlocker(system, ignoreStatus = false, press = false) {
    if (!ignoreStatus && this.status !== "playing") return "the shift is not running";
    if (system.isActive(this)) return "it is already going on";
    if (this.venue.skips?.includes(system.key)) return "not at this pool";
    if (this.rescue && !(press && this.config.duration - this.time < FLOW.lastPress))
      return "a rescue is going on";
    if (this.cleanup) return "a cleanup is going on";
    if (this.closed) return "the pool is closed";
    if (!press && ["announce", "live"].includes(this.big?.stage)) return "the big moment is on";
    // (never two at once for one coach in the first weeks: more to do, but it has to be doable)
    const more = press && (this.level >= FLOW.two || this.coaches.length > 1) ? 1 : 0;
    if (this.activeSystems().length >= (this.config.maxChaos || 1) + more)
      return "another incident is going on";
    return system.canStart && !system.canStart(this) ? "not just now" : "";
  }
  canStartChaos(system) {
    return !this.chaosBlocker(system);
  }
  // How many things want the coach right now (the fun plan's director: no new incident while it is `fun.hold`): the incidents
  // going on, a rescue, a cleanup, a queasy swimmer, wet spots piling up.
  pressure() {
    let n = (this.rescue ? 1 : 0) + (this.cleanup ? 1 : 0);
    for (const s of this.systems) if (typeof s.start === "function" && s.isActive(this)) n++;
    if ((this.wetSpots?.length || 0) >= 2) n++;
    for (const p of this.people)
      if (p.stomachWarning) {
        n++;
        break;
      }
    return n;
  }
  // The shift as a song (`fun`, week.mjs FUN): a breath after trouble ends, and from level 6 no calm longer than `fun.calm`
  // for the coach's body: the next incident of the plan comes now, or a swimmer asks for a tip.
  paceChaos(dt) {
    const fun = this.fun;
    if (!fun) return;
    const n = this.pressure();
    const flow = flowOn(this);
    if (n < (this.pressureBefore || 0))
      this.breathUntil = this.arrivalTime + (flow ? FLOW.breath : fun.breath);
    this.pressureBefore = n;
    // (a shift with the flow director has no calm to fill here: flow.mjs does it, to the second)
    if (flow) return flowStep(this, dt);
    const calm = n === 0 && !this.wetSpots?.length && !this.big?.stage?.match?.(/announce|live/);
    this.calmFor = calm ? (this.calmFor || 0) + dt : 0;
    if (
      this.calmFor < fun.calm ||
      this.level < 6 ||
      this.config.tutorial ||
      this.time < 20 ||
      this.config.duration - this.time < 30
    )
      return;
    this.calmFor = 0;
    let next = null;
    for (const entry of this.chaosPlan)
      if (!entry.done && entry.kind !== "twist" && (!next || entry.at < next.at)) next = entry;
    if (next && next.at > this.arrivalTime) {
      next.at = this.arrivalTime;
      this.breathUntil = 0;
      return;
    }
    for (const p of this.people)
      if (p.status === "swim" && p.tipAt === Infinity && !p.tipDone && !p.ask && !p.problem && !p.vip) {
        p.tipAt = 0; // (tips.mjs: they ask at once, where swimmers ask at all)
        return;
      }
  }
  // Debug/QA and checks can trigger an incident directly.
  triggerChaos(key) {
    const system = this.system(key);
    // (the trampoline is a system with no start: its trouble comes from the daredevils, not from the plan)
    if (!system || typeof system.start !== "function" || system.isActive(this)) return false;
    const started = system.start(this) !== false;
    if (started) (this.met ??= []).push(key);
    return started;
  }
  updateChaos(dt) {
    this.paceChaos(dt);
    const flow = flowOn(this),
      full = this.fun ? this.fun.hold + this.coaches.length - 1 : Infinity;
    let due = false;
    for (const entry of this.chaosPlan) {
      if (entry.done || this.arrivalTime < entry.at) continue;
      const left = this.config.duration - this.time;
      if (left < (flow && entry.kind !== "twist" ? FLOW.last : 14)) {
        entry.done = true;
        continue;
      }
      if (entry.kind === "twist") {
        // A twist waits out a rescue, a cleanup or a closed pool, but not for the incident cap: it is no incident.
        if (this.rescue || this.cleanup || this.closed) continue;
        entry.done = startTwist(this, entry);
        continue;
      }
      // (an incident this pool leaves out, from a booking: never here)
      if (this.venue.skips?.includes(entry.kind)) {
        entry.done = true;
        continue;
      }
      const system = this.system(entry.kind);
      // (a planned incident always comes, 25 December 2026: one that has waited long, or that would not fit any later, stops
      // waiting for a calm deck)
      let press = false;
      if (flow) {
        entry.due ??= this.arrivalTime;
        due = true;
        press = left < FLOW.press || this.arrivalTime - entry.due > FLOW.late;
      }
      // (the fun plan's director: nothing new while the coach is full, nor in the breath after trouble ends)
      if (
        !press &&
        this.fun &&
        ((flow ? tooMuch(this) : this.pressure() >= full) || this.arrivalTime < (this.breathUntil || 0))
      ) {
        entry.at = this.arrivalTime + 1.5;
        continue;
      }
      // (the second guided shift: the incidents wait until its fins and its cramp are done, sim.mjs lessonsDone)
      if (!system || this.chaosBlocker(system, false, press) || !this.lessonsDone()) {
        entry.at = this.arrivalTime + (flow ? 1 : 2.5);
        continue;
      }
      entry.done = entry.started = system.start(this) !== false;
      if (entry.done) (this.met ??= []).push(entry.kind); // (what the player really met: summary().met)
    }
    if (flow && this.flow) this.flow.due = due;
    // Each incident's update reads "the coach" (who it follows, flees, marches up to): with a crew, the one it is about
    // (`focus`: the coach holding its item, else the nearest, coach.mjs `focusCoach`).
    for (const system of this.systems) {
      if (!system.update) continue;
      if (this.coaches.length > 1 && system.focus) {
        const f = system.focus(this);
        this.as(typeof f === "number" ? f : this.focusCoach(f || {}), () => system.update(this, dt));
      } else system.update(this, dt);
    }
    this.updateStorm(dt);
    this.updateHazards(dt);
  }
  finCount() {
    return super.finCount() + this.systems.reduce((sum, s) => sum + (s.finCount?.(this) || 0), 0);
  }
  // Whether something is holding the shift's clock (a mess in the water, a fish loose, crash victims in the pool).
  clockHold() {
    return !!this.cleanup || this.systems.some((s) => s.holdsClock?.(this));
  }
  // Whether the clock is held now: a hold lasts at most HOLD_LIMIT seconds, then the clock runs again until the trouble is
  // over, so a shift always ends (19 October 2026: a fish or a mess left alone used to hold the clock for ever while the
  // queue went home). `heldFor` is counted in the simulation's tick.
  clockHeld() {
    return this.clockHold() && (this.heldFor || 0) < HOLD_LIMIT;
  }
  chaosPanic() {
    return !!this.cleanup || !!this.rescue || this.systems.some((s) => s.panic?.(this));
  }
  // The whole crowd panics on the spot (a cannonball man is in the pool): the swimmers in the water stop where they are, with
  // nothing lost, and the swimmers and everyone waiting on the deck hop with their hands up until it is over. Pure presentation
  // for everyone but the swimmers in the water, who are held (heldInWater in rescue.mjs).
  crowdPanic() {
    return this.systems.some((s) => s.crowdPanic?.(this));
  }

  // ------------------------------------------------------------------------------------------------------
  // What the coach holds goes back where it belongs, wherever he is: his player has left the crew (sim.mjs `standDown`), and the others
  // must not be without the only mop for the rest of the shift (25 December 2026). What there is no end of (treats, chlorine, a tray) is
  // just gone.
  letGo() {
    const c = this.coach,
      item = c.carry,
      owner = c.carryOwner;
    if (!item) return;
    // (with the drop rule it falls where he stands: hands.mjs)
    if (dropOn(this) && !isRoomTool(item)) {
      letFall(this);
      return;
    }
    if (item === "fins") this.finsAvailable++;
    else if (item === "goggles") {
      const p = this.get(owner);
      if (p?.problem === "goggles") p.problem = null; // (safe at lost and found, as when they are handed in)
    } else if (item === "lifering") {
      const r = this.lifeRings[owner];
      if (r?.state === "coach") Object.assign(r, { state: "wall", owner: null, ...r.mount });
    } else if (item === "skimmer") {
      // (loaded, it is emptied on the way; hung up, the water wants its dose)
      if (["caught", "return"].includes(this.cleanup?.stage)) this.cleanup.stage = "treat";
      c.skimmerLoaded = false;
      c.scoopTimer = 0;
    } else if (item === "fishnet") netHome(this);
    else if (item === "mop") this.mopState.state = "bucket";
    else if (item === "flashlight") this.flashlight.state = "rack";
    else if (item === "medkit") this.medkit.state = "cabinet";
    else if (isRoomTool(item)) {
      if (this.leak) this.leak.hammers++;
      c.hammering = c.hammerLatched = false;
    }
    c.carry = null;
    c.carryOwner = null;
    c.tray = 0;
  }
  // Visitors: characters who are not customers. They walk through the locker doors like everyone else.
  // A visitor's name from their list, from the one drawn (`at`): never that of another visitor still here (the fish kid and the
  // running kids share some). Only the name moves, not the draw.
  visitorName(list, at) {
    for (let k = 0; k < list.length; k++) {
      const name = list[(at + k) % list.length];
      if (!this.visitors.some((v) => v.name === name)) return name;
    }
    return list[at % list.length];
  }
  spawnVisitor(kind, extra = {}) {
    const side = extra.side ?? (this.chaosRandom() < 0.5 ? -1 : 1),
      door = this.venue.arrival;
    const v = {
      id: ++this.uid,
      visitor: true,
      kind,
      type: kind,
      side,
      ...door.at(side, "inside"),
      angle: door.enterAngle(side),
      status: "entering",
      hold: 0.4,
      path: [door.at(side, "outside")],
      skin: Math.floor(this.chaosRandom() * 5),
      phase: this.chaosRandom() * 6.28,
      ...extra,
    };
    this.visitors.push(v);
    this.keepDoorOpen(side);
    this.emit("door-open", { side, ...door.at(side, "door") });
    return v;
  }
  visitor(id) {
    return this.visitors.find((v) => v.id === id);
  }
  // Leave through the nearer locker door; the door opens as they reach it.
  sendVisitorHome(v, status = "leaving") {
    const door = this.venue.arrival,
      side = door.sideOf(v);
    v.side = side;
    v.status = status;
    v.path = [...this.venue.route(v, door.at(side, "outside")), ...this.returnRoute(side)];
  }
  // Advance a visitor along its path. Returns true on arrival. Removes visitors who went through a door.
  walkVisitor(v, dt, speed) {
    if (v.hold > 0) {
      v.hold = Math.max(0, v.hold - dt);
      return false;
    }
    const door = this.venue.arrival;
    const doorway = door.at(v.side, "door");
    if (Math.hypot(v.x - doorway.x, v.z - doorway.z) < 2.4) this.keepDoorOpen(v.side);
    const arrived = this.moveAlong(v, dt, speed);
    const inside = door.isInside(v);
    if (arrived && inside && ["leaving", "sulking", "happy", "carded"].includes(v.status)) {
      v.status = "gone";
      this.visitors = this.visitors.filter((a) => a !== v);
      this.emit("visitor-gone", { id: v.id, kind: v.kind });
    }
    return arrived;
  }
  pickEdgeSpot(avoid = null) {
    const spots = this.venue.edgeSpots().filter((s) => !avoid || distance(s, avoid) > 5);
    return spots[Math.floor(this.chaosRandom() * spots.length)] || this.venue.edgeSpots()[0];
  }

  // ------------------------------------------------------------------------------------------------------
  // Weather (the storm twist): how far the storm has come, 0..1, and the rain puddles it leaves on the deck. The
  // scene reads stormLevel() to darken the sky and start the rain.
  stormLevel() {
    return this.storm ? clamp((this.time - this.storm.start) / this.storm.ramp, 0, 1) : 0;
  }
  updateStorm(dt) {
    const st = this.storm;
    if (!st || this.stormLevel() < 0.7) return;
    st.next -= dt;
    if (st.next > 0) return;
    st.next = 2.6 + this.chaosRandom() * 1.8;
    if (this.hazards.filter((h) => h.rain).length >= 6) return;
    const d = this.venue.deck;
    // Half the puddles form where people walk to the water, the rest anywhere on the deck; never on top of the coach.
    for (let tries = 0; tries < 16; tries++) {
      const spot =
        this.chaosRandom() < 0.5
          ? this.pickEdgeSpot(this.coach)
          : {
              x: d.minX + this.chaosRandom() * (d.maxX - d.minX),
              z: d.minZ + this.chaosRandom() * (d.maxZ - d.minZ),
            };
      if (this.coaches.some((c) => distance(spot, c) < 2.2)) continue;
      const puddle = this.addPuddle(spot.x, spot.z, 0.85, 14);
      if (puddle) {
        puddle.rain = true;
        return;
      }
    }
  }

  // ------------------------------------------------------------------------------------------------------
  // Hazards: wet puddles that dry over time and trip anyone who walks across them.
  addPuddle(x, z, r = 0.9, life = 16) {
    if (!this.isDeck(x, z) && !this.venue.isDeck(x, z, this.level, 0)) return null;
    const puddle = { id: ++this.uid, kind: "puddle", x, z, r, life, maxLife: life };
    this.hazards.push(puddle);
    return puddle;
  }
  updateHazards(dt) {
    for (const h of this.hazards) h.life -= dt;
    this.hazards = this.hazards.filter((h) => h.life > 0);
  }
  slipperyAt(x, z, reach, guest) {
    return (
      super.slipperyAt(x, z, reach, guest) ||
      this.hazards.some(
        (h) => h.kind === "puddle" && Math.hypot(x - h.x, z - h.z) < h.r * Math.min(1, h.life / 3 + 0.4),
      )
    );
  }

  // ------------------------------------------------------------------------------------------------------
  // Karen's annoyance (incidents/karen.mjs): whoever she has marked stops walking and holds their ears until she
  // has moved on. People who are only standing (the queue) keep their patience clock running.
  tickAnnoyed(p, dt) {
    if (!(p.karenAnnoyed > 0)) return false;
    p.karenAnnoyed = Math.max(0, p.karenAnnoyed - dt);
    return annoyable(p) && p.status !== "queue";
  }

  // ------------------------------------------------------------------------------------------------------
  // Fleeing: swimmers race to the nearest wall, leap onto the deck and run around in panicked circles.
  startFleeing(p) {
    const P = this.venue.pool;
    p.resumeLane = p.lane ?? p.resumeLane ?? this.nearestLane(p.x);
    p.lane = null;
    p.status = "fleeing";
    p.actualSpeed = 0;
    p.problem = p.problem === "cramp" ? null : p.problem;
    p.slipTime = 0;
    p.circleDir = this.chaosRandom() < 0.5 ? -1 : 1;
    p.circleAngle = this.chaosRandom() * Math.PI * 2;
    const river = this.venue.river;
    // (Out of the Jumping Pool's hot tub: over its coping, then the panic.)
    if (this.venue.dive && inTub(p.x, p.z, -0.2)) {
      const [water, deck] = tubOutPath(p);
      p.fleePhase = "swim";
      p.fleeTarget = water;
      p.fleeLanding = deck;
      return;
    }
    if (this.venue.onsen) {
      // Out of a hot spring: to the rim beside them (or its steps), up onto it, then the panic.
      if (this.venue.onsen.inWater(p.x, p.z, -0.2)) {
        const [water, deck] = onsenOutPath(this, p);
        p.fleePhase = "swim";
        p.fleeTarget = water;
        p.fleeLanding = deck;
      } else {
        p.fleePhase = "run";
        p.panicCenter = this.panicSpot(p, { x: p.x, z: p.z });
      }
      return;
    }
    if (river) {
      // Out of the river: to the nearer bank (the near one if the far one is no deck there), up onto it, then the panic.
      if (river.inWater(p.x, p.z, -0.2)) {
        let bank = river.bank(p.x, p.z, { side: river.locate(p.x, p.z).d > 0.8 ? 1 : -1 });
        if (!this.venue.isDeck(bank.deck.x, bank.deck.z, this.level, 0.3))
          bank = river.bank(p.x, p.z, { side: -bank.side });
        p.fleePhase = "swim";
        p.fleeTarget = bank.water;
        p.fleeLanding = bank.deck;
      } else {
        p.fleePhase = "run";
        p.panicCenter = this.panicSpot(p, { x: p.x, z: p.z });
      }
      return;
    }
    if (this.venue.waves && Math.abs(p.x) < P.halfX + 0.4 && Math.abs(p.z) < P.halfZ) {
      // Out of the waves: up the beach (the far side is the wave house).
      p.fleePhase = "swim";
      p.fleeTarget = { x: -WAVE.halfX + 0.2, z: p.z };
      p.fleeLanding = { x: -WAVE.halfX - 1.4, z: p.z };
      return;
    }
    // (A guest chilling in the water (the rooftop's pool, the cruise ship's free half): out the way their venue's plan says.)
    const out = p.chill && this.venue.chill.fleeOut?.(p, P);
    if (out) {
      p.fleePhase = "swim";
      p.fleeTarget = out.target;
      p.fleeLanding = out.landing;
      return;
    }
    if (Math.abs(p.x) < P.halfX && Math.abs(p.z) < P.halfZ) {
      // (On the cruise ship the lanes' far side is the rope and the free water: out over the near side or at an end.)
      const side = P.halfX - Math.abs(p.x) < P.halfZ - Math.abs(p.z) && !(this.venue.cruise && p.x > 0);
      p.fleePhase = "swim";
      if (side) {
        const s = Math.sign(p.x) || 1;
        p.fleeTarget = { x: s * (P.halfX - 0.35), z: clamp(p.z, -P.turnZ, P.turnZ) };
        p.fleeLanding = { x: s * (P.solidX + 0.6), z: p.fleeTarget.z };
      } else {
        const s = Math.sign(p.z) || 1,
          lane = this.nearestLane(p.x),
          gap = this.lanes[lane] + (p.x >= this.lanes[lane] ? 1.15 : -1.15);
        const x = clamp(gap, -P.halfX + 0.5, P.halfX - 0.5);
        p.fleeTarget = { x, z: s * (P.halfZ - 0.35) };
        p.fleeLanding = { x, z: s * (P.solidZ + 0.75) };
      }
    } else {
      p.fleePhase = "run";
      p.panicCenter = this.panicSpot(p, { x: p.x, z: p.z });
    }
  }
  panicSpot(p, from) {
    const river = this.venue.river;
    if (this.venue.onsen) {
      // Away from the spring, out on the snow.
      const s = nearestSpring(from),
        d = Math.hypot(from.x - s.x, from.z - s.z) || 1;
      for (const push of [1.5, 1.0, 0.5, 0]) {
        const spot = { x: from.x + ((from.x - s.x) / d) * push, z: from.z + ((from.z - s.z) / d) * push };
        if (this.venue.isDeck(spot.x, spot.z, this.level, 0.95)) return spot;
      }
      return { x: from.x, z: from.z };
    }
    if (river) {
      // Away from the river, up the bank.
      const q = river.locate(from.x, from.z),
        side = Math.sign(q.d) || -1;
      for (const push of [1.5, 1.0, 0.5, 0]) {
        const spot = river.point(q.s, side * (Math.abs(q.d) + push));
        if (this.venue.isDeck(spot.x, spot.z, this.level, 0.95)) return spot;
      }
      return { x: from.x, z: from.z };
    }
    const P = this.venue.pool;
    const outX = Math.abs(from.x) >= P.solidX ? Math.sign(from.x) : 0,
      outZ = outX ? 0 : Math.sign(from.z) || -1;
    for (const push of [1.5, 1.0, 0.5, 0]) {
      const spot = { x: from.x + outX * push, z: from.z + outZ * push };
      if (this.venue.isDeck(spot.x, spot.z, this.level, 0.95)) return spot;
    }
    return { x: from.x, z: from.z };
  }
  tickFleeing(p, dt) {
    if (p.status !== "fleeing") return false;
    p.h = Math.max(30, p.h - dt * 0.22);
    if (p.fleePhase === "swim") {
      const d = distance(p, p.fleeTarget),
        step = 5.2 * dt;
      p.angle = Math.atan2(p.fleeTarget.x - p.x, p.fleeTarget.z - p.z);
      if (d <= step) {
        Object.assign(p, p.fleeTarget);
        p.fleePhase = "leap";
        p.leapT = 0;
        p.leapFrom = { x: p.x, z: p.z };
        this.emit("splash", { x: p.x, z: p.z });
      } else {
        p.x += ((p.fleeTarget.x - p.x) / d) * step;
        p.z += ((p.fleeTarget.z - p.z) / d) * step;
      }
    } else if (p.fleePhase === "leap") {
      p.leapT = Math.min(1, p.leapT + dt / 0.5);
      p.x = p.leapFrom.x + (p.fleeLanding.x - p.leapFrom.x) * p.leapT;
      p.z = p.leapFrom.z + (p.fleeLanding.z - p.leapFrom.z) * p.leapT;
      if (p.leapT === 1) {
        p.fleePhase = "run";
        p.panicCenter = this.panicSpot(p, p.fleeLanding);
      }
    } else {
      // Run a small loop around the panic spot, arms up. Deck contacts keep circles from overlapping.
      p.circleAngle += dt * 4.2 * p.circleDir;
      const target = {
        x: p.panicCenter.x + Math.cos(p.circleAngle) * 0.62,
        z: p.panicCenter.z + Math.sin(p.circleAngle) * 0.62,
      };
      const d = distance(p, target),
        step = Math.min(d, 3.4 * dt);
      if (d > 0.001) {
        const nx = p.x + ((target.x - p.x) / d) * step,
          nz = p.z + ((target.z - p.z) / d) * step;
        if (this.venue.isDeck(nx, nz, this.level, 0.25)) {
          p.x = nx;
          p.z = nz;
        }
        p.angle = Math.atan2(target.x - p.x, target.z - p.z);
      }
    }
    return true;
  }
  // Hold off new cramps while a daredevil is already in the air: their landing may need the rescue.
  rescueBlocked() {
    const j = this.get(this.jumper);
    return (
      super.rescueBlocked() || (!!j && ["climbing", "boarding", "bouncing", "flying"].includes(j.jumpStage))
    );
  }
  // Swimmers coming back rejoin their own lane, or a neighbour while a daredevil holds the splash lane.
  returnLane(p) {
    const lane = super.returnLane(p);
    if (!this.laneLocked(lane)) return lane;
    const open = [lane - 1, lane + 1, lane - 2, lane + 2].find(
      (l) => l >= 0 && l < this.lanes.length && !this.laneLocked(l),
    );
    return open ?? lane;
  }
  // Return every evacuated or fleeing swimmer to their original lane and unfinished workout. A loose fish keeps
  // the pool closed whatever else finished first; netting it reopens the pool.
  reopenPool() {
    if (this.fish?.stage === "loose") return;
    this.closed = 0;
    for (const p of this.people)
      if (p.status === "panic" || p.status === "fleeing") {
        if (p.type === "daredevil") {
          p.status = "queue";
          continue;
        }
        const lane = (p.resumeLane = this.returnLane(p));
        p.status = "queue";
        p.lane = lane;
        p.resumingWorkout = true;
        p.fleePhase = null;
        this.walk(p, { x: this.lanes[lane] + 0.6, z: ENTRY.edgeZ });
      }
    this.emit("reopened");
  }

  // ------------------------------------------------------------------------------------------------------
  // Hooks shared with the controller chain.
  waterMission() {
    for (const system of this.systems) {
      const mission = system.waterMission?.(this);
      if (mission) return mission;
    }
    return super.waterMission();
  }
  onSwimStep(dt) {
    for (const system of this.systems) system.onSwimStep?.(this, dt);
    super.onSwimStep(dt);
  }
  onClimbOut() {
    for (const system of this.systems) system.onClimbOut?.(this);
    super.onClimbOut();
  }
  collectInteractions(options) {
    super.collectInteractions(options);
    if (!this.canInteract()) return;
    for (const system of this.systems) system.interactions?.(this, options);
  }
  // What an incident shows on a guest's own tag (the massage's wheel and patience, incidents/massage.mjs), or null.
  personTag(p) {
    for (const system of this.systems) {
      const tag = system.personTag?.(this, p);
      if (tag) return tag;
    }
    return null;
  }
  collectAlerts(alerts) {
    super.collectAlerts(alerts);
    for (const system of this.systems) system.alert?.(this, alerts);
  }
  returnItem() {
    for (const system of this.systems) {
      const handled = system.returnItem?.(this);
      if (handled !== undefined) return handled;
    }
    return super.returnItem();
  }
  // Short hint for the bottom bar, most urgent incident first.
  incidentHint() {
    if (this.rescue) return this.rescueHint();
    for (const system of this.systems) {
      const hint = system.hint?.(this);
      if (hint) return hint;
    }
    return this.rescueHint();
  }
  // Top-centre incident banner: icon, title, current task and step list.
  incidentPanel() {
    if (this.rescue?.kind === "crash") {
      const victims = this.rescueVictims(),
        next = victims.findIndex((v) => waitingInWater(this, v));
      return {
        icon: "💥",
        title: this.rescue.stage === "stranded" ? "CRASH! A RING FOR EVERYONE" : "OUT OF THE WATER",
        task: this.rescueHint(),
        steps: [
          ...victims.map((v, i) => ({
            label: "🛟 " + v.name.toUpperCase(),
            active: i === next,
            done: !waitingInWater(this, v),
          })),
          { label: "🩹 FIRST AID", active: next < 0, done: false },
        ],
      };
    }
    if (this.rescue)
      return {
        icon: "🛟",
        title: this.rescue.stage === "stranded" ? "SWIMMER NEEDS HELP!" : "HEADING TO SAFETY",
        task: this.rescueHint(),
      };
    if (this.cleanup) return null;
    for (const system of this.systems) {
      const panel = system.panel?.(this);
      if (panel) return panel;
    }
    return null;
  }
  // Trampoline (resort only): daredevil jumps, the splash-lane lock and crash victims on deck.
  laneBlocked() {
    return this.venue.trampoline ? blockedLane(this) : -1;
  }
  // The lane a mid-shift twist has closed, or -1.
  laneClosed() {
    return this.laneClosure;
  }
  // Nobody new can go into a lane that is the splash zone or closed.
  laneLocked(lane) {
    if (this.big?.kind === "race" && lane === this.big.lane && ["announce", "live"].includes(this.big.stage))
      return true;
    return lane === this.laneBlocked() || lane === this.laneClosure;
  }
  assignTrampoline() {
    return assignTrampoline(this);
  }
  tickJumper(p, dt) {
    return tickJumper(this, p, dt);
  }
  injuredOnDeck(p) {
    injuredOnDeck(this, p);
  }
  // Crash rescues need one ring per victim, so the hint counts down who is still waiting.
  rescueHint() {
    if (this.rescue?.kind !== "crash") return super.rescueHint();
    const left = this.strandedVictims().length,
      c = this.coach;
    if (this.rescue.stage === "escaping") return "Victims climbing out · first aid next";
    if (c.swimming)
      return c.carry === "lifering"
        ? `Swim to a 🤕 swimmer · ${left} still need${left === 1 ? "s" : ""} a ring`
        : "Climb out · grab another life ring";
    if (c.waterTransition) return c.waterTransition.kind === "dive" ? "Rescue dive!" : "Climbing out";
    return c.carry === "lifering"
      ? "Walk to the pool edge · dive in automatically"
      : `Grab a life ring · E · ${left} hurt swimmer${left === 1 ? "" : "s"} waiting`;
  }

  // ------------------------------------------------------------------------------------------------------
  // Pointer shortcuts: clicking gear, visitors or injured swimmers runs the matching E action when the coach
  // is already in reach; otherwise the coach is pointed the right way.
  interactionNear(point, reach, filter = () => true) {
    if (!this.canInteract()) return null;
    const options = [];
    this.gather(options);
    return (
      options
        .filter((o) => o.kind !== "put-down" && filter(o) && Math.hypot(o.x - point.x, o.z - point.z) < reach)
        .sort((a, b) => a.rank - b.rank)[0] || null
    );
  }
  // The mop (Q): grab it, mop the nearest wet spot, or put it back (incidents/wet.mjs).
  mop() {
    return useMop(this);
  }
  useFixture(item) {
    const point = this.venue.fixtures?.[item],
      info = FIXTURES[item];
    if (!point || !info || this.status !== "playing") return false;
    const option = this.interactionNear(point, 1.3);
    if (option) return option.run();
    // (an empty holder or cabinet whose tool lies elsewhere: to the tool, hands.mjs)
    const kind = item === "fishNet" ? "fishnet" : item,
      lies = dropOn(this) && this.coach.carry !== kind && lyingOne(this, kind);
    if (lies)
      return this.guideTo({ x: lies.x, z: lies.z }, "Walk to the " + thingName(this, kind) + " and press E.");
    if (info.needed(this)) return this.guideTo(point, info.go);
    this.emit("toast", { text: info.about });
    return false;
  }
  approachVisitor(id) {
    const v = this.visitor(id);
    if (!v || this.status !== "playing") return false;
    const option = this.interactionNear(v, 0.6);
    if (option) return option.run();
    if (v.kind === "runner") return approachRunner(this, v);
    if (v.kind === "karen") return this.guideTo(v, "Run up to Karen and HOLD E until she calms down!");
    if (v.kind === "influencer")
      return this.guideTo(v, "Walk up to " + v.name + " and HOLD E to move them on.");
    if (v.kind === "dog") {
      if (this.coach.carry !== "treats")
        return this.guideTo(
          dropOn(this) ? whereIs(this, "treats") : this.venue.fixtures.treats,
          "Grab the dog treats to lure the dog out.",
        );
      const door = this.venue.arrival,
        side = door.alongZ ? Math.sign(this.coach.z) || 1 : Math.sign(this.coach.x) || 1;
      return this.guideTo(
        door.at(side, "outside"),
        `Lead the dog to ${this.venue.doorWord}. It follows the treats.`,
      );
    }
    return this.guideTo(
      v,
      v.kind === "kid"
        ? "Catch the kid before the edge and press E!"
        : `Walk up to ${v.name || "Carl"} and press E to red-card him!`,
    );
  }
  tendInjured(id) {
    const p = this.get(id);
    if (!p || p.status !== "injured" || this.status !== "playing") return false;
    const option = this.interactionNear(p, 0.3, (o) => o.kind === "heal" && o.id === id);
    if (option) return option.run();
    if (this.coach.carry === "medkit")
      return this.guideTo(p, "Kneel beside " + p.name + " and press E to patch them up.");
    return this.guideTo(
      dropOn(this) ? whereIs(this, "medkit") : this.venue.fixtures.medkit,
      "Grab the medical kit to patch up " + p.name + ".",
    );
  }
  // Tag shown over a visitor (emoji + optional meter).
  visitorTag(v) {
    return this.system(v.systemKey)?.tag?.(this, v) || null;
  }
}
