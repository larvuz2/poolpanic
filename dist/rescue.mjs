import { dropOn, putDown, whereIs } from "./hands.mjs";
import { SanitationController } from "./sanitation.mjs";
import { RESCUE as R, ENTRY } from "./spatial.mjs";
import { benchOnBeach, tickBeachRecovery } from "./wave-pool.mjs";
import { onsenDive, onsenOutPath } from "./onsen.mjs";
import { SPRINGS, springLocal, nearestSpring, clampInSpring } from "./onsen-plan.mjs";
import { diverRescued } from "./dive.mjs";
// Cramps are spaced out (19 October 2026, the Phase 0 balance pass): a cramp freezes every swimmer in the water while the queue
// waits, and back-to-back cramps (up to six a shift at Senior Aqua Fit) emptied the queue. No new cramp starts within CRAMP_GAP
// seconds of the start of the last one, and a shift has at most one per CRAMP_EVERY seconds of its length (one at least). A swimmer whose
// cramp is held back still has it coming, so it comes after the breather if they are still swimming.
export const CRAMP_GAP = 30;
export const CRAMP_EVERY = 50;
export const crampCap = (duration) => Math.max(1, Math.round(duration / CRAMP_EVERY));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const waitingInWater = (s, p) =>
  !!s.rescue &&
  !p.rescueRecover &&
  (p.status === "swim" || p.status === "switch" || (p.status === "exit" && p.exitPhase === "water"));

// While the crowd panics (a cannonball man is in the pool, see ChaosController.crowdPanic) the swimmers in the water are held
// where they are: the lanes stand still without costing anyone happiness, as in a rescue. `crowd` is the answer to
// crowdPanic() when the caller has it already.
export const heldInWater = (s, p, crowd = s.crowdPanic?.()) =>
  !!crowd &&
  !waitingInWater(s, p) &&
  (p.status === "swim" || p.status === "switch" || (p.status === "exit" && p.exitPhase === "water"));

// Where a dive from a river bank lands: a little way out into the water from where the coach stands.
function riverDive(river, c) {
  const q = river.locate(c.x, c.z),
    at = river.point(q.s, (Math.sign(q.d) || -1) * (river.w - 1.2));
  return river.clamp(at.x, at.z, 0.6);
}

// How far along the pool's edge the coach climbs out when he cannot straight ahead, in metres.
const EDGE_STEPS = [0, -0.6, 0.6, -1.2, 1.2, -1.8, 1.8];
export class RescueController extends SanitationController {
  constructor(venue) {
    super();
    this.venue = venue;
    this.rescue = null;
    this.lifeRings = venue.ringMounts.map((mount, id) => ({
      id,
      mount,
      state: "wall",
      owner: null,
      ...mount,
    }));
  }
  get lifeRing() {
    return (
      (this.coach?.carry === "lifering" && this.lifeRings[this.coach.carryOwner]) ||
      this.lifeRings.find((r) => r.state === "coach") ||
      this.lifeRings.find((r) => ["victim", "deck"].includes(r.state)) ||
      this.lifeRings[0]
    );
  }
  // `p` a guest, or their number (a recording has only that).
  startCramp(p) {
    if (typeof p === "number") p = this.get(p);
    if (
      !p ||
      this.status !== "playing" ||
      this.level < 2 ||
      this.cleanup ||
      this.rescue ||
      (this.leak && this.leak.level < 0.6) || // (no cramp in a pool running dry, nor on its floor: incidents/leak.mjs)
      this.people.some((a) => a.rescueRecover) ||
      this.rescueBlocked() ||
      !this.lifeRings.some((r) => ["wall", "deck", "coach", "air"].includes(r.state)) ||
      p.status !== "swim" ||
      p.problem ||
      p.sick ||
      p.crampDone
    )
      return false;
    p.problem = "cramp";
    p.crampDone = true;
    this.cramps = (this.cramps || 0) + 1;
    this.lastCrampAt = this.arrivalTime;
    p.actualSpeed = 0;
    this.rescue = { kind: "cramp", victim: p.id, victims: [p.id], stage: "stranded" };
    for (const a of this.people) if (waitingInWater(this, a)) a.actualSpeed = 0;
    this.emit("cramp-alarm", { id: p.id, x: p.x, z: p.z });
    this.incident("cramp", p, { id: p.id, name: p.name });
    this.emit("toast", {
      text: this.venue.river
        ? p.name + " flipped off their tube! Grab a glowing life ring and dive in from the bank."
        : p.name + " has a cramp! Grab a glowing life ring and walk to the pool edge.",
      warning: true,
    });
    return true;
  }
  updateRescue() {
    if (this.rescue || this.cleanup || this.level < 2) return;
    if ((this.cramps || 0) >= crampCap(this.config.duration)) return;
    if (this.lastCrampAt !== undefined && this.arrivalTime - this.lastCrampAt < CRAMP_GAP) return;
    const p = this.people.find(
      (a) =>
        a.status === "swim" &&
        !a.crampDone &&
        !a.problem &&
        !a.sick &&
        a.workTime >= a.crampAt &&
        // (At the river: out in plain sight, away from the cave and the tunnel.)
        (this.venue.river
          ? !a.away && a.s > this.venue.river.start + 4 && a.s < this.venue.river.end - 4
          : Math.abs(a.z) < 5.6),
    );
    if (p) this.startCramp(p);
  }
  // Loud alert while someone waits in the water: the nearest life ring first, then the nearest victim.
  collectAlerts(alerts) {
    super.collectAlerts(alerts);
    if (this.rescue?.stage !== "stranded") return;
    const c = this.coach,
      kind = this.rescue.kind === "crash" ? "crash" : "cramp",
      victim = this.strandedVictims().sort((a, b) => distance(c, a) - distance(c, b))[0];
    if (!victim) return;
    if (c.carry === "lifering") {
      alerts.push({
        kind,
        icon: "🆘",
        label: victim.name,
        x: victim.x,
        z: victim.z,
        y: 1.2,
        urgency: 100,
        id: victim.id,
      });
      return;
    }
    const ring = this.lifeRings
      .filter((r) => ["wall", "deck"].includes(r.state))
      .sort((a, b) => distance(c, a) - distance(c, b))[0];
    if (ring)
      alerts.push({ kind, icon: "🛟", label: "Life ring", x: ring.x, z: ring.z, y: 1.7, urgency: 100 });
  }
  rescueHint() {
    if (this.rescue?.stage === "escaping")
      return "Swimmer heading to safety · pool resumes once they are out";
    if (this.coach.swimming)
      return this.rescue
        ? "Swim to the 🦵 swimmer · life ring transfers automatically"
        : "Swim to an edge to climb out";
    if (this.coach.waterTransition)
      return this.coach.waterTransition.kind === "dive" ? "Rescue dive!" : "Climbing out";
    if (this.rescue)
      return this.coach.carry === "lifering"
        ? "Walk to the pool edge · dive in automatically"
        : "Glowing life ring · E to pick up";
    // (with the drop rule nothing waits for a ring to go home: hands.mjs)
    if (this.coach.carry === "lifering")
      return dropOn(this) ? "" : "Return the life ring to its wall hook · E";
    return this.lifeRing.state === "deck" && !this.lifeRing.put
      ? "Life ring beside the bench · E to collect"
      : "";
  }
  canInteract() {
    return !this.coach.swimming && !this.coach.waterTransition && super.canInteract();
  }
  collectInteractions(options) {
    super.collectInteractions(options);
    if (this.level < 2) return;
    const c = this.coach,
      tier = -200,
      ring = this.lifeRings
        .filter((r) => ["wall", "deck"].includes(r.state))
        .sort((a, b) => distance(c, a) - distance(c, b))[0],
      carried = c.carry === "lifering" ? this.lifeRings[c.carryOwner] : null;
    if (c.carry === "lifering" && carried && distance(c, carried.mount) < 1.8)
      options.push({
        kind: "ring-return",
        label: "Hang up life ring",
        ...carried.mount,
        rank: tier,
        run: () => this.returnItem(),
      });
    if (!c.carry && ring && distance(c, ring) < 1.8)
      options.push({
        kind: "lifering",
        ringId: ring.id,
        label: "Pick up life ring",
        x: ring.x,
        z: ring.z,
        rank: tier + 0.1,
        run: () => this.fetch("lifering", ring.id),
      });
  }
  fetch(item, ringId) {
    if (item !== "lifering") return super.fetch(item);
    const c = this.coach,
      r =
        ringId === undefined
          ? this.lifeRings
              .filter((r) => ["wall", "deck"].includes(r.state))
              .sort((a, b) => distance(c, a) - distance(c, b))[0]
          : this.lifeRings[ringId];
    if (
      this.level < 2 ||
      !this.canInteract() ||
      (c.carry && (!dropOn(this) || c.carry === "lifering")) ||
      !r ||
      !["wall", "deck"].includes(r.state)
    )
      return false;
    if (distance(c, r) > 1.8) return this.guideTo(r, "Walk to the life ring and press E.");
    if (c.carry && !putDown(this)) return false;
    r.put = false;
    c.carry = "lifering";
    c.carryOwner = r.id;
    // A fresh ring is a fresh intent: walking to the edge dives in, even right after climbing out.
    c.rescueEntryArmed = true;
    r.state = "coach";
    r.owner = null;
    this.feedback();
    return true;
  }
  returnItem() {
    if (this.coach.carry !== "lifering") return super.returnItem();
    if (!this.canInteract()) return false;
    // (the ring this coach holds: with a crew, another may hold one too)
    const r = this.lifeRings[this.coach.carryOwner];
    if (!r || r.state !== "coach") return false;
    if (distance(this.coach, r.mount) > 1.8)
      return this.guideTo(r.mount, "Return the life ring to its wall hook.");
    this.coach.carry = null;
    this.coach.carryOwner = null;
    Object.assign(r, { state: "wall", owner: null, put: false, ...r.mount });
    this.feedback();
    return true;
  }
  deliver(id) {
    if (this.coach.carry === "lifering") return false;
    return super.deliver(id);
  }
  assist() {
    const p = this.get(this.selected);
    if (p?.problem === "cramp") {
      const ring = this.lifeRings
        .filter((r) => ["wall", "deck"].includes(r.state))
        .sort((a, b) => distance(this.coach, a) - distance(this.coach, b))[0];
      return this.guideTo(
        this.coach.carry === "lifering"
          ? this.waterPoint()
          : ring || (dropOn(this) ? whereIs(this, "lifering") : this.venue.ringMounts[0]),
        this.coach.carry === "lifering"
          ? "Walk to the edge, then swim the ring to " + p.name + "."
          : "Get a glowing life ring to rescue " + p.name + ".",
      );
    }
    return super.assist();
  }
  dash() {
    if (this.coach.swimming || this.coach.waterTransition) return false;
    return super.dash();
  }
  jump() {
    const c = this.coach;
    if (this.status !== "playing" || c.waterTransition) return;
    if (c.swimming) {
      this.leaveWater();
      return;
    }
    // Space at the edge is a deliberate dive, even straight after climbing out.
    if (this.tryRescueEntry(true)) return;
    super.jump();
  }
  // Water entry is a mission-specific capability, never free swimming.
  waterMission() {
    return this.rescue?.stage === "stranded" && this.coach.carry === "lifering" ? "rescue" : null;
  }
  rescueVictims() {
    return (this.rescue?.victims || []).map((id) => this.get(id)).filter(Boolean);
  }
  // Victims still waiting in the water for a ring (not ringed, not already out on the deck).
  strandedVictims() {
    return this.rescueVictims().filter((v) => waitingInWater(this, v));
  }
  // Layers can hold off new rescues (a daredevil already in the air, for instance).
  rescueBlocked() {
    return false;
  }
  // Where a swimmer coming back from an incident rejoins the pool.
  returnLane(p) {
    return p.resumeLane ?? this.nearestLane(p.x);
  }
  tryRescueEntry(force = false) {
    const c = this.coach;
    if (
      this.waterMission() &&
      (force || c.rescueEntryArmed !== false) &&
      this.canInteract() &&
      distance(c, this.waterPoint()) < 1.5
    ) {
      const P = this.venue.pool,
        river = this.venue.river;
      const to = this.venue.onsen
        ? onsenDive(this)
        : river
          ? riverDive(river, c)
          : { x: clamp(c.x, -P.entryX, P.entryX), z: clamp(c.z, -P.entryZ, P.entryZ) };
      c.waterTransition = { kind: "dive", from: { x: c.x, z: c.z }, to, t: 0 };
      c.vx = c.vz = c.vy = 0;
      c.dashTime = 0;
      c.jumpBuffer = 0;
      c.angle = Math.atan2(to.x - c.x, to.z - c.z);
      this.emit("jump");
      return true;
    }
    return false;
  }
  leaveWater() {
    const c = this.coach;
    if (!c.swimming || c.waterTransition) return false;
    const P = this.venue.pool;
    if (this.venue.onsen) {
      // Out onto the rim beside him (or the spring's steps, if a boulder is there), when close to the edge.
      if (springLocal(SPRINGS[c.spring ?? nearestSpring(c).id], c.x, c.z).inside > 0.75) return false;
      const to = onsenOutPath(this, c)[1];
      c.waterTransition = { kind: "climb", from: { x: c.x, z: c.z }, to, t: 0 };
      c.vx = c.vz = 0;
      c.angle = Math.atan2(to.x - c.x, to.z - c.z);
      return true;
    }
    if (this.venue.river) {
      // Out onto the nearer bank, when close to it (or onto a stepping stone right beside him).
      const river = this.venue.river,
        q = river.locate(c.x, c.z),
        stone = river.stones.find((st) => Math.hypot(c.x - st.x, c.z - st.z) < st.r + 0.7);
      let to = null;
      if (stone) to = { x: stone.x, z: stone.z };
      else if (Math.abs(q.d) > river.w - 0.6)
        // The bank beside him, or a step up or down it where the bank beside him is jungle (by the cave and the tunnel).
        for (const ds of [0, -0.6, 0.6, -1.2, 1.2, -1.8, 1.8]) {
          const deck = river.point(q.s + ds, Math.sign(q.d) * (river.w + 0.6));
          if (this.isDeck(deck.x, deck.z)) {
            to = deck;
            break;
          }
        }
      if (!to) return false;
      c.waterTransition = { kind: "climb", from: { x: c.x, z: c.z }, to, t: 0 };
      c.vx = c.vz = 0;
      c.angle = Math.atan2(to.x - c.x, to.z - c.z);
      return true;
    }
    const sides = [
      { gap: P.swimX - Math.abs(c.x), to: { x: Math.sign(c.x) * P.climbOutX, z: c.z } },
      { gap: P.swimZ - Math.abs(c.z), to: { x: c.x, z: Math.sign(c.z) * P.endWalkZ } },
    ].sort((a, b) => a.gap - b.gap);
    // The deck straight ahead, or a step along the edge where something stands in the way (as at the river's banks): 25 December 2026,
    // a metre of Senior Aqua Fit's edge kept the coach in the water, pushing, with nothing to say why.
    let to = null;
    for (const side of sides) {
      if (to || side.gap >= 0.35) continue;
      const long = side.to.z === c.z;
      for (const d of EDGE_STEPS) {
        const x = long ? side.to.x : clamp(c.x + d, -P.swimX, P.swimX),
          z = long ? clamp(c.z + d, -P.swimZ, P.swimZ) : side.to.z;
        if (!this.isDeck(x, z)) continue;
        to = { x, z };
        break;
      }
    }
    if (!to) return false;
    c.waterTransition = { kind: "climb", from: { x: c.x, z: c.z }, to, t: 0 };
    c.vx = c.vz = 0;
    c.angle = Math.atan2(to.x - c.x, to.z - c.z);
    return true;
  }
  updateCoach(dt) {
    const c = this.coach;
    if (c.waterTransition) {
      const q = c.waterTransition;
      q.t = Math.min(1, q.t + dt / (q.kind === "dive" ? 0.55 : 0.6));
      const t = q.t;
      c.x = q.from.x + (q.to.x - q.from.x) * t;
      c.z = q.from.z + (q.to.z - q.from.z) * t;
      c.y = q.kind === "dive" ? Math.sin(t * Math.PI) * 0.95 - 0.39 * t : -0.39 * (1 - t);
      if (t === 1) {
        c.swimming = q.kind === "dive";
        if (!c.swimming) {
          c.rescueEntryArmed = false;
          c.fellIn = false;
        }
        c.waterTransition = null;
        c.y = c.swimming ? -0.39 : 0;
        c.vy = 0;
        this.emit("splash", { x: c.x, z: c.z });
        if (!c.swimming) this.onClimbOut();
      }
      return;
    }
    if (!c.swimming) {
      super.updateCoach(dt);
      if (c.busy) return;
      // (just climbed out, he dives again only from a step away, or when he turns back to the water with a ring and somebody to save)
      const edge = this.waterPoint(),
        off = distance(c, edge);
      if (
        off >= 1.6 ||
        (this.rescue?.stage === "stranded" &&
          c.carry === "lifering" &&
          (c.input.x * (edge.x - c.x) + c.input.z * (edge.z - c.z)) / (off || 1) > 0.3)
      )
        c.rescueEntryArmed = true;
      this.tryRescueEntry();
      return;
    }
    c.y = -0.39;
    if (c.lookAngle != null) c.angle = c.lookAngle;
    c.state =
      c.fellIn && c.carry !== "lifering"
        ? "Swimming to the bank"
        : c.carry === "lifering"
          ? "Swimming with life ring"
          : c.carry === "fishnet"
            ? c.netLoaded
              ? "Swimming with the fish"
              : "Chasing the fish"
            : "Swimming to the edge";
    const n = Math.max(1, Math.hypot(c.input.x, c.input.z)),
      x = c.input.x / n,
      z = c.input.z / n;
    const rate = Math.min(1, dt * 10);
    c.vx += (x * R.swimSpeed - c.vx) * rate;
    c.vz += (z * R.swimSpeed - c.vz) * rate;
    const P = this.venue.pool,
      river = this.venue.river;
    if (river) {
      // In the river: the current carries him while the pumps run (not in a rescue or with the river closed).
      const at = river.locate(c.x, c.z),
        flow = river.at(at.s),
        pumps = !this.rescue && !this.closed && !this.crowdPanic() ? river.flow * 0.55 : 0;
      const next = river.clamp(
        c.x + (c.vx + flow.tx * pumps) * dt,
        c.z + (c.vz + flow.tz * pumps) * dt,
        0.45,
      );
      c.x = next.x;
      c.z = next.z;
      if (c.lookAngle == null && Math.hypot(c.vx, c.vz) > 0.1) c.angle = Math.atan2(c.vx, c.vz);
      this.onSwimStep(dt);
      // (across the river is the flow's own normal: `locate` has none, and until 25 December 2026 no push at a bank ever climbed out)
      const q = river.locate(c.x, c.z),
        out = x * flow.nx + z * flow.nz;
      if (Math.abs(q.d) >= river.w - 0.5 && out * Math.sign(q.d) > 0.3 && !this.leaveWater())
        this.alongEdge(dt);
      return;
    }
    if (this.venue.onsen) {
      // In a hot spring: kept inside its rim; pushing out at the rim climbs out.
      const s = SPRINGS[c.spring ?? (c.spring = nearestSpring(c).id)],
        next = clampInSpring(s, c.x + c.vx * dt, c.z + c.vz * dt, 0.4);
      c.x = next.x;
      c.z = next.z;
      if (c.lookAngle == null && Math.hypot(c.vx, c.vz) > 0.1) c.angle = Math.atan2(c.vx, c.vz);
      this.onSwimStep(dt);
      const l = springLocal(s, c.x, c.z),
        outX = Math.cos(l.th) / s.rx,
        outZ = Math.sin(l.th) / s.rz,
        n = Math.hypot(outX, outZ) || 1;
      if (l.inside < 0.55 && (x * outX + z * outZ) / n > 0.3) this.leaveWater();
      return;
    }
    c.x = clamp(c.x + c.vx * dt, -P.swimX, P.swimX);
    c.z = clamp(c.z + c.vz * dt, -P.swimZ, P.swimZ);
    if (c.lookAngle == null && Math.hypot(c.vx, c.vz) > 0.1) c.angle = Math.atan2(c.vx, c.vz);
    this.onSwimStep(dt);
    if (
      (Math.abs(c.x) >= P.swimX - 0.01 && x * Math.sign(c.x) > 0.3) ||
      (Math.abs(c.z) >= P.swimZ - 0.01 && z * Math.sign(c.z) > 0.3)
    )
      if (!this.leaveWater()) this.alongEdge(dt);
  }
  // Pushing at an edge with nowhere to climb out (under the Jumping Pool's boards, by the river's cave): he swims along it, towards the
  // nearest place there is, until he can. (Nowhere on that side, the rooftop's infinity edge: he stays where he is.)
  alongEdge(dt) {
    const c = this.coach,
      step = R.swimSpeed * dt,
      river = this.venue.river;
    if (river) {
      const q = river.locate(c.x, c.z),
        side = Math.sign(q.d) || 1;
      for (let d = 0.6; d < 9; d += 0.6)
        for (const way of [1, -1]) {
          const s = q.s + way * d;
          if (s < river.start || s > river.end) continue;
          const deck = river.point(s, side * (river.w + 0.6));
          if (!this.isDeck(deck.x, deck.z)) continue;
          const at = river.at(q.s); // (along the water where he is: a bend's inside is shorter than its middle)
          c.x += way * at.tx * step;
          c.z += way * at.tz * step;
          return true;
        }
      return false;
    }
    const P = this.venue.pool,
      long = P.swimX - Math.abs(c.x) < P.swimZ - Math.abs(c.z), // at a long side: along z
      limit = long ? P.swimZ : P.swimX,
      from = long ? c.z : c.x;
    for (let d = 0.3; d < limit * 2; d += 0.3)
      for (const way of [1, -1]) {
        const to = from + way * d;
        if (Math.abs(to) > limit) continue;
        if (
          !(long
            ? this.isDeck(Math.sign(c.x) * P.climbOutX, to)
            : this.isDeck(to, Math.sign(c.z) * P.endWalkZ))
        )
          continue;
        if (long) c.z += way * step;
        else c.x += way * step;
        return true;
      }
    return false;
  }
  // Hand the carried ring to the nearest stranded victim within reach.
  onSwimStep() {
    const c = this.coach;
    if (this.rescue?.stage !== "stranded" || c.carry !== "lifering") return;
    const p = this.strandedVictims().sort((a, b) => distance(c, a) - distance(c, b))[0];
    if (!p || distance(c, p) >= 1.25) return;
    const ring = this.lifeRings[c.carryOwner];
    p.rescueRingId = ring.id;
    Object.assign(ring, { state: "victim", owner: p.id });
    c.carry = null;
    c.carryOwner = null;
    p.resumeLane = p.lane ?? p.resumeLane;
    p.rescueRecover = true;
    if (p.problem === "cramp") p.problem = null;
    p.status = "exit";
    this.beginWaterExit(p);
    p.lane = null;
    if (!this.strandedVictims().length) this.rescue.stage = "escaping";
    this.feedback("helped", { id: p.id });
    this.save("rescue", p, 0, { id: p.id, name: p.name });
  }
  onClimbOut() {}
  // A ringed victim reached the deck. The pool resumes once every victim is out of the water.
  rescueOnDeck(p) {
    if (p.problem === "injured") this.injuredOnDeck(p);
    else this.benchRecovery(p);
    const inWater = this.rescueVictims().some(
      (v) =>
        v !== p && (v.status === "swim" || (v.status === "exit" && ["water", "climb"].includes(v.exitPhase))),
    );
    if (inWater) return;
    const kind = this.rescue?.kind;
    this.rescue = null;
    this.emit("rescue-safe", { id: p.id });
    this.emit("toast", {
      text:
        kind === "crash"
          ? "Everyone is out of the water. Grab the medical kit and patch them up!"
          : p.name + " is safely out. Swimming resumes!",
      warning: kind === "crash",
    });
  }
  injuredOnDeck(p) {
    this.benchRecovery(p);
  }
  benchRecovery(p) {
    // (A diver out of a failed jump at the Jumping Pool: to a massage bed, or home: dive.mjs.)
    if (this.venue.dive) return diverRescued(this, p);
    p.status = "recovering";
    p.recoveryStage = "to-bench";
    p.stunned = 1;
    const P = this.venue.pool,
      bench = this.venue.rescue;
    // (At the Wave Pool: a rest on a towel on the sand.)
    if (this.venue.waves) return benchOnBeach(this, p);
    if (this.venue.river || this.venue.onsen) {
      p.path = [...this.venue.route(p, bench.approach), { ...bench.bench }];
      return;
    }
    const x = Math.sign(bench.bench.x) * P.corridorX;
    p.path = [
      { x, z: p.exitEnd * P.endWalkZ },
      { x, z: bench.approach.z },
      { ...bench.approach },
      { ...bench.bench },
    ];
  }
  tickRecovery(p, dt) {
    if (p.status !== "recovering") return false;
    if (this.venue.waves) return tickBeachRecovery(this, p, dt, R.restSeconds);
    if (p.recoveryStage === "to-bench") {
      if (this.moveAlong(p, dt, 3.1)) {
        p.recoveryStage = "resting";
        p.restTime = R.restSeconds;
        p.angle = Math.PI / 2;
        // (none if they made it to the edge alone, the lesson's: sim.mjs `savedThemselves`)
        if (this.lifeRings[p.rescueRingId])
          Object.assign(this.lifeRings[p.rescueRingId], {
            state: "deck",
            owner: null,
            ...this.venue.rescue.approach,
          });
      }
    } else {
      p.restTime = Math.max(0, p.restTime - dt);
      if (p.restTime === 0 && !this.cleanup && !this.rescue && !this.closed) {
        p.rescueRecover = false;
        p.recoveryStage = null;
        p.exitPhase = null;
        p.resumingWorkout = true;
        p.lane = p.resumeLane = this.returnLane(p);
        p.h = Math.min(100, p.h + 12);
        this.walk(p, { x: this.lanes[p.lane] + 0.6, z: ENTRY.edgeZ });
        p.path.unshift({ ...this.venue.rescue.approach });
      }
    }
    return true;
  }
}
