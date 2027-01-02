import { inStation, dry } from "./layout.mjs";
import { ENTRY, COACH_TUNING as T } from "./spatial.mjs";
import { riverServicePoint, riverWaterPoint } from "./river-ride.mjs";
import { batherInReach, batherServicePoint } from "./wave-pool.mjs";
import { takeTray, roofServicePoint, ROOF_REACH } from "./rooftop.mjs";
import { wetSpotAt, WET_TUNING } from "./incidents/wet.mjs";
import { coachTripsOverInfluencer } from "./incidents/influencer.mjs";
import { coachBelow, leakDoor } from "./incidents/leak.mjs";
import { coachDrift } from "./ship.mjs";
import { springAt, ONSEN_WATER } from "./onsen-plan.mjs";
import { onsenServicePoint, onsenWaterPoint } from "./onsen.mjs";
import { tubRim, tubWaterPoint } from "./dive.mjs";
import { TUB_LANE } from "./dive-plan.mjs";
import {
  dropOn,
  putDown,
  throwItem,
  takeUp,
  fullHands,
  canLet,
  nearestPoint,
  thingName,
  HANDS,
  lyingOne,
} from "./hands.mjs";
const names = {
  fins: "fins",
  chlorine: "chlorine",
  relief: "eye relief",
  goggles: "goggles",
  skimmer: "pool skimmer",
  lifering: "life ring",
  tray: "tray of margaritas",
};
// The Rooftop Pool is shallow: the coach can wade in (`wading`), at about half his speed, with no dash and no jump.
const WADE = 0.5;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const approach = (v, target, amount) =>
  v < target ? Math.min(target, v + amount) : Math.max(target, v - amount);
// What roller skates make of any deck (the perk): the hot springs' grip and glide, no faster at the top.
const SKATES = { grip: 11, glide: 4.6, top: 1 };
export class CoachController {
  // ---- the crew: one coach in single player, up to three in co-op (22 October 2026) ------------------------------------
  // `coaches` holds every coach; `coach` is the one acting now (`actor`): the inputs a player gives, and the coach's own update,
  // run with `actor` set to that player's coach (`as`), so every method below that reads `this.coach` works for each coach
  // unchanged. Outside of that it is coach 0 (the host's, the only one in single player). What the world does by itself (an
  // incident, a guest) asks which coach it is about: the one holding an item (`carrierIndex`), the nearest (`nearestCoach`).
  get coach() {
    return this.coaches?.[this.actor ?? 0];
  }
  set coach(c) {
    (this.coaches ??= [])[this.actor ?? 0] = c;
  }
  // The guest a coach has picked (each player picks their own), and E held down (hold-to-act incidents read it).
  get selected() {
    return this.coach?.selected ?? null;
  }
  set selected(id) {
    if (this.coach) this.coach.selected = id;
  }
  get holdInteract() {
    return !!this.coach?.holding;
  }
  set holdInteract(on) {
    if (this.coach) this.coach.holding = !!on;
  }
  // Run `fn` as coach `i` (an input from that player, that coach's update).
  as(i, fn) {
    const before = this.actor ?? 0;
    this.actor = i;
    try {
      return fn();
    } finally {
      this.actor = before;
    }
  }
  forEachCoach(fn) {
    for (let i = 0; i < this.coaches.length; i++) this.as(i, () => fn(this.coaches[i], i));
  }
  // The coach nearest a point (that `filter` accepts), as an index, or -1.
  nearestCoach(point, filter = () => true) {
    let best = -1,
      bestD = Infinity;
    this.coaches.forEach((c, i) => {
      if (!filter(c, i)) return;
      const d = Math.hypot(c.x - point.x, c.z - point.z);
      if (d < bestD) ((bestD = d), (best = i));
    });
    return best;
  }
  // The coach carrying an item (`carry` kind), as an index, or -1.
  carrierIndex(kind) {
    return this.coaches.findIndex((c) => c.carry === kind);
  }
  // The coach a moment is about: the one carrying `carry` if any, else the nearest to `near`, else coach 0.
  focusCoach({ carry = null, near = null, filter } = {}) {
    if (carry) {
      const kinds = Array.isArray(carry) ? carry : [carry];
      const held = this.coaches.findIndex((c) => kinds.includes(c.carry));
      if (held >= 0) return held;
    }
    if (near && this.coaches.length > 1) {
      const i = this.nearestCoach(near, filter);
      if (i >= 0) return i;
    }
    return 0;
  }
  // Let go of the guest picked. No key does this; the test players do (check-bot.mjs), and it is an input so their shifts replay.
  unselect() {
    this.selected = null;
  }
  // A guest is gone: no coach keeps them picked.
  deselect(id) {
    for (const c of this.coaches) if (c.selected === id) c.selected = null;
  }
  // Where the coach looks in the Coach Cam (null: the way he walks). In co-op the game shares it like an input (net.mjs).
  setLook(angle) {
    this.coach.lookAngle = Number.isFinite(angle) ? angle : null;
  }
  setMovement(x, z) {
    const n = Math.max(1, Math.hypot(x, z));
    this.coach.input = { x: x / n, z: z / n };
  }
  // E is held down (the app sets this from the key or the touch button): hold-to-act incidents read it.
  setHold(on) {
    this.holdInteract = !!on;
  }
  clearInput() {
    const c = this.coach;
    this.holdInteract = false;
    this.setMovement(0, 0);
    c.vx = 0;
    c.vz = 0;
    c.jumpBuffer = 0;
    c.dashTime = 0;
  }
  jump() {
    if (this.status === "playing" && !this.coach.busy && !this.coach.wading) this.coach.jumpBuffer = 0.12;
  }
  dash() {
    const c = this.coach;
    if (this.status !== "playing" || c.dashCooldown > 0 || c.slipTime > 0 || c.busy || c.wading || c.below)
      return false;
    const n = Math.hypot(c.input.x, c.input.z);
    c.dashX = n ? c.input.x / n : Math.sin(c.angle);
    c.dashZ = n ? c.input.z / n : Math.cos(c.angle);
    c.dashTime = T.dashDuration;
    c.dashCooldown = T.dashCooldown * (this.perks?.dash ?? 1);
    this.emit("dash", { x: c.x, z: c.z });
    return true;
  }
  // Timed hands-on actions (resetting breakers, bandaging): the coach stays put until it completes.
  // A short timed action (bandaging, flipping breakers). The coach stands still facing `face`.
  startBusy(kind, duration, label, done, face = null) {
    const c = this.coach;
    c.busy = { kind, t: 0, duration, label, done };
    c.vx = c.vz = 0;
    if (face) c.angle = Math.atan2(face.x - c.x, face.z - c.z);
    c.dashTime = 0;
    this.emit("busy", { kind, x: c.x, z: c.z });
    return true;
  }
  updateBusy(dt) {
    const c = this.coach,
      b = c.busy;
    if (!b) return false;
    b.t = Math.min(b.duration, b.t + dt);
    c.vx = c.vz = 0;
    c.state = b.label;
    if (b.t >= b.duration) {
      c.busy = null;
      b.done();
    }
    return true;
  }
  // Every pair of fins must stay accounted for: rack, coach, swimmers, deck (and anything a system adds).
  finCount() {
    return (
      this.finsAvailable +
      this.coaches.filter((c) => c.carry === "fins").length +
      this.people.filter((p) => p.hasFins).length +
      this.clutter.filter((f) => f.type === "fins").length
    );
  }
  updateCoach(dt) {
    const c = this.coach;
    // Coach Cam: the coach faces wherever the player looks, not where they walk.
    if (c.lookAngle != null) c.angle = c.lookAngle;
    // (down in a plant room: a platformer's steps, jumps and swing instead of the deck's, incidents/leak.mjs)
    if (c.below) return coachBelow(this, c, dt);
    if (this.updateBusy(dt)) return;
    // Calming Karen: planted, facing her, until E is let go (incidents/karen.mjs).
    if (c.calming) {
      c.vx = c.vz = 0;
      c.dashTime = 0;
      c.jumpBuffer = 0;
      c.state = c.calmWho === "influencer" ? "Moving the influencer on" : "Calming Karen";
      return;
    }
    c.feedback = Math.max(0, c.feedback - dt);
    c.landing = Math.max(0, c.landing - dt);
    c.slipCooldown = Math.max(0, c.slipCooldown - dt);
    c.slipTime = Math.max(0, c.slipTime - dt);
    c.dashCooldown = Math.max(0, c.dashCooldown - dt);
    if (c.jumpBuffer > 0 && c.y === 0 && c.slipTime === 0) {
      c.vy = T.jumpSpeed;
      c.jumpBuffer = 0;
      this.emit("jump", { x: c.x, z: c.z });
    }
    c.jumpBuffer = Math.max(0, c.jumpBuffer - dt);
    const moving = c.slipTime === 0;
    // On ice (the hot springs' terrace) his shoes barely grip: he picks up speed slowly, turns wide and slides on when he lets
    // go (`ice.grip`, `ice.glide`, m/s²); in the water or mid-air the ice has no say.
    // (roller skates, a perk: the hot springs' ice under his feet everywhere, at his own top speed)
    const floor = this.venue.ice || (this.perks?.ice ? SKATES : null);
    const ice = floor && !c.wading && !c.swimming && c.y === 0 ? floor : null;
    const pushing = !!(c.input.x || c.input.z);
    const accel = pushing ? (ice ? ice.grip : T.acceleration) : ice ? ice.glide : T.braking;
    const dashing = c.dashTime > 0 && moving;
    const speed = T.speed * (this.perks?.speed ?? 1) * (c.wading ? WADE : 1) * (ice ? ice.top : 1),
      dx = (moving ? c.input.x * speed : 0) - c.vx,
      dz = (moving ? c.input.z * speed : 0) - c.vz;
    const velocityStep = Math.min(1, (accel * dt) / Math.max(0.000001, Math.hypot(dx, dz)));
    if (dashing) {
      c.vx = c.dashX * T.dashSpeed;
      c.vz = c.dashZ * T.dashSpeed;
    } else {
      c.vx += dx * velocityStep;
      c.vz += dz * velocityStep;
    }
    c.dashTime = Math.max(0, c.dashTime - dt);
    if (!moving) c.dashTime = 0;
    // Sliding collision resolution keeps diagonals and tight passages responsive. At the Lazy River a coach in the air can sail over
    // the water (the stepping stones' jumps); where he comes down is another matter (below).
    const air = !!this.venue.river && (c.y > 0 || c.vy > 0),
      // (And one who is somehow inside a station may always walk out of it, never into the water: layout.mjs.)
      stuck = !!this.fun?.stepOut && !this.isDeck(c.x, c.z) && inStation(this.venue, c.x, c.z),
      free = (x, z) =>
        this.isDeck(x, z) ||
        (air && this.overRiver(x, z)) ||
        this.wadeable(x, z) ||
        (stuck && dry(this.venue, x, z) && inStation(this.venue, x, z));
    // (On a rolling ship the deck carries him downhill too: ship.mjs.)
    const drift = this.ship ? coachDrift(this) : 0;
    const slices = Math.max(1, Math.ceil((Math.max(Math.abs(c.vx), Math.abs(c.vz + drift)) * dt) / 0.12));
    for (let i = 0; i < slices; i++) {
      const x = c.x + (c.vx * dt) / slices;
      if (free(x, c.z)) c.x = x;
      else c.vx = 0;
      const z = c.z + ((c.vz + drift) * dt) / slices;
      if (free(c.x, z)) c.z = z;
      else c.vz = 0;
    }
    if (c.lookAngle == null && Math.hypot(c.vx, c.vz) > 0.12) c.angle = Math.atan2(c.vx, c.vz);
    // On the ice: skating (pushing on) or sliding (carried along without pushing, or skidding round a turn) for the model's clips.
    const v = Math.hypot(c.vx, c.vz);
    c.onIce = !!ice;
    c.sliding =
      !!ice &&
      v > 1.4 &&
      (!pushing || (c.input.x * c.vx + c.input.z * c.vz) / (v * Math.hypot(c.input.x, c.input.z)) < 0.6);
    // (In the water a chill plan lets him wade in (the rooftop's pool, the cruise ship's free half), or out of it.)
    if (this.venue.chill || this.venue.onsen) {
      const wading = this.venue.onsen ? !!springAt(c.x, c.z, 0.02) : this.venue.chill.wading(c.x, c.z);
      if (wading !== !!c.wading) {
        c.wading = wading;
        c.dashTime = 0;
        this.emit(wading ? "wade-in" : "wade-out", { coach: true, x: c.x, z: c.z });
      }
    }
    if (c.y > 0 || c.vy > 0) {
      c.vy -= T.gravity * dt;
      c.y = Math.max(0, c.y + c.vy * dt);
      if (c.y === 0 && c.vy < 0) {
        c.vy = 0;
        c.landing = 0.18;
        this.emit("land", { x: c.x, z: c.z });
        // Short of the stone (or the bank): in he goes.
        if (this.venue.river && !this.isDeck(c.x, c.z)) this.fallIn();
      }
    }
    // A wet spot not yet mopped (incidents/wet.mjs): the coach goes down on his back too, longer than on fins, and gets up again
    // (the creator, 17 October 2026: "if the coach steps over them, the coach needs to slip… a second or a second and a half").
    // Jumping over one is safe; once up he can step off the spot he fell in without falling again.
    const wet = c.y < 0.18 && !c.wading && !c.swimming ? wetSpotAt(this, c.x, c.z) : null;
    if (c.wetSpot && wet?.id !== c.wetSpot) c.wetSpot = null;
    if (wet && c.slipTime === 0 && wet.id !== c.wetSpot && !c.busy) {
      c.wetSpot = wet.id;
      c.slipTime = c.slipLength = WET_TUNING.coachSlip;
      c.slipCooldown = Math.max(c.slipCooldown, WET_TUNING.coachSlip + 0.6);
      c.dashTime = 0;
      c.vx *= 0.15;
      c.vz *= 0.15;
      this.stats.coachWetSlips = (this.stats.coachWetSlips || 0) + 1;
      this.emit("coach-slip", { x: c.x, z: c.z, wet: true, coach: this.actor || 0 });
    } else if (
      // The influencer in the middle of the deck (incidents/influencer.mjs): walk into them and down he goes.
      c.y < 0.18 &&
      !c.wading &&
      !c.swimming &&
      c.slipTime === 0 &&
      !c.busy &&
      coachTripsOverInfluencer(this, c)
    ) {
      // (coachTripsOverInfluencer has put him down)
    } else if (c.y < 0.18 && c.slipCooldown === 0 && this.slipperyAt(c.x, c.z, 0.58)) {
      c.slipTime = c.slipLength = 0.7;
      c.slipCooldown = 2;
      c.dashTime = 0;
      c.vx *= 0.25;
      c.vz *= 0.25;
      this.emit("coach-slip", { x: c.x, z: c.z, coach: this.actor || 0 });
    }
    c.state = c.slipTime
      ? "Whoops!"
      : c.carry === "tray"
        ? "Holding a tray (" + c.tray + " margarita" + (c.tray === 1 ? "" : "s") + ")"
        : c.carry
          ? "Holding " + (c.carry === "fins" && this.tubes() ? "a tube" : names[c.carry])
          : c.wading
            ? "Wading"
            : c.sliding
              ? "Sliding on the ice!"
              : Math.hypot(c.vx, c.vz) > 0.2
                ? "On the move"
                : "Ready to help";
    // (the PLANT ROOM door, while the pool leaks, or the FURNACE ROOM's, while the springs go cold: walked into, down he goes,
    // incidents/leak.mjs)
    if (this.leak) leakDoor(this, c);
  }
  // Where the coach may wade in the Rooftop Pool: the water up to just short of the infinity edge, and the coping he steps over.
  wadeable(x, z) {
    // (The hot springs are shallow too: the coach can step down into any of them.)
    if (this.venue.onsen) return !!springAt(x, z, -(T.radius + 0.01));
    if (!this.venue.chill) return false;
    return this.venue.chill.wadeable(x, z, T.radius + 0.01);
  }
  // Over the river's open water, inside the deck's bounds (where a jumping coach may fly).
  overRiver(x, z) {
    const d = this.venue.deck;
    return x > d.minX && x < d.maxX && z > d.minZ && z < d.maxZ && this.venue.river.overWater(x, z);
  }
  // The coach came down in the river: a splash, and he swims to a bank (rescue.mjs swims him; Space climbs out at a bank).
  fallIn() {
    const c = this.coach;
    c.swimming = true;
    c.fellIn = true;
    c.y = -0.39;
    c.vx *= 0.3;
    c.vz *= 0.3;
    c.dashTime = 0;
    this.stats.fellIn = (this.stats.fellIn || 0) + 1;
    this.emit("splash", { x: c.x, z: c.z });
    this.emit("coach-fell", { x: c.x, z: c.z });
    this.emit("toast", {
      coach: this.actor || 0, // (only on the screen of the player who fell in)
      text: "SPLASH! You fell in the river! Swim to a bank and climb out.",
    });
  }
  // Anything underfoot that trips walkers: dropped fins here (a tube on the ground is easy to step round); wet puddles are added by
  // the chaos layer. With the drop rule (hands.mjs) what a coach put down never trips a coach, and guests (`guest`) trip over every
  // lying thing in a way of their own (`tripThing`).
  slipperyAt(x, z, reach = 0.6, guest = false) {
    if (this.tubes() || (guest && dropOn(this))) return false;
    return this.clutter.some((f) => f.type === "fins" && !f.put && Math.hypot(x - f.x, z - f.z) < reach);
  }
  // E and its prompt: everything on offer here (with full hands, hands.mjs adds what empty hands would be offered).
  gather(options) {
    this.collectInteractions(options);
    if (this.coach.carry && dropOn(this)) fullHands(this, options);
  }
  // Inputs (2 January 2027): what the coach holds goes down at his feet, or flies to a point (none: straight ahead).
  putDown() {
    return dropOn(this) ? putDown(this) : this.dropCarriedFins();
  }
  throwItem(x, z) {
    return dropOn(this) ? throwItem(this, x, z) : false;
  }
  // Putting down what he holds before taking something else (never said "Hands full" with the drop rule): false when he cannot now.
  swap() {
    return !this.coach.carry || (dropOn(this) && putDown(this));
  }
  // The fins' plumbing carries tubes instead (the Lazy River, the Wave Pool).
  tubes() {
    return !!(this.venue.river || this.venue.waves);
  }
  guideTo(point, text) {
    this.coach.goal = { ...point, label: text };
    this.emit("toast", { text });
    return false;
  }
  // ------------------------------------------------------------------------------------------------------
  // Moments. The simulation only reports what happened and where; the presentation turns an `incident` (a new
  // problem, or one that just got worse) into a sting and a `save` (a problem prevented or solved) into a payoff.
  incident(kind, where = this.coach, extra = {}) {
    // In a class (the Aqua Disco) the pool has zones, not lanes: `zone` says so to the sting.
    this.emit("incident", {
      kind,
      x: where.x,
      z: where.z,
      ...(this.venue.class && { zone: true }),
      ...extra,
    });
  }
  save(kind, where = this.coach, value = 0, extra = {}) {
    // (every save feeds the happy streak: sim.mjs bumpStreak)
    this.bumpStreak?.("save", where);
    // (what a build's perks tip for: the dogs led out, the red cards: week.mjs `pays`)
    if (this.stats && kind === "dog-out") this.stats.dogs = (this.stats.dogs || 0) + 1;
    if (this.stats && kind === "red-card") this.stats.carded = (this.stats.carded || 0) + 1;
    this.emit("save", {
      kind,
      x: where.x,
      z: where.z,
      value,
      ...(this.venue.class && { zone: true }),
      ...extra,
    });
  }
  // Each layer adds what needs the coach right now, pointing at the next place to go (the life ring before the
  // victim, the treats before the dog). Urgency: 100 is someone in danger, down to ~25 for a leftover errand.
  // The guided first shift's fins (tutorial.mjs, 21 October 2026): like the life ring, the guest who asks for fins puts a marker
  // with its metres on the fin rack, and once the coach has a pair, on the guest. Only in the tutorial (`near`: the metres show
  // from 1 m away, where the other alerts wait for 4).
  collectAlerts(alerts) {
    if (this.config?.tutorial !== 2) return;
    // The rescue's last step: the ring by the bench, then its hook (24 December 2026: only a line of words said it).
    if (this.lessonCrampDone && !this.rescue) {
      const held = this.coach.carry === "lifering",
        ring = held ? this.lifeRing : this.lifeRings.find((r) => r.state === "deck" && !r.put);
      if (ring && held && !dropOn(this))
        alerts.push({
          kind: "ring",
          icon: "🛟",
          label: "Its hook",
          x: ring.mount.x,
          z: ring.mount.z,
          y: 1.7,
          urgency: 45,
          near: 1,
        });
      else if (ring && !this.coach.carry)
        alerts.push({
          kind: "ring",
          icon: "🛟",
          label: "Life ring",
          x: ring.x,
          z: ring.z,
          y: 1,
          urgency: 45,
          near: 1,
        });
    }
    const p = this.people.find((q) => q.finsFirst && !q.hasFins && q.status === "queue"),
      rack = this.venue.stations?.fins;
    if (!p || !rack) return;
    const holding = this.coach.carry === "fins";
    if (this.coach.carry && !holding) return;
    alerts.push(
      holding
        ? { kind: "fins", icon: "🦶", label: p.name, x: p.x, z: p.z, y: 2.1, urgency: 40, id: p.id, near: 1 }
        : { kind: "fins", icon: "🦶", label: "Fin rack", x: rack.x, z: rack.z, y: 1.6, urgency: 40, near: 1 },
    );
  }
  // The one problem that gets the loud marker: most urgent first, then nearest. (`inView`: without the ones that are pointed out only
  // while they are out of view, `away`, a kid on the run.)
  // (`said`: whether one is already on the screen some other way, a guest's own tag: app.mjs.) Down in a plant room only what is
  // down there is pointed at, never a mop a pool's depth away (2 January 2027).
  loudestAlert(inView = false, said = null) {
    if (this.status !== "playing") return null;
    const alerts = [],
      c = this.coach;
    this.collectAlerts(alerts);
    return (
      alerts
        .filter(
          (a) =>
            Number.isFinite(a.x) &&
            Number.isFinite(a.z) &&
            !(c.below && a.kind !== "leak" && a.kind !== "furnace") &&
            !(inView && a.away) &&
            !said?.(a),
        )
        .sort((a, b) => b.urgency - a.urgency || distance(c, a) - distance(c, b))[0] || null
    );
  }
  canInteract() {
    return this.status === "playing" && this.coach.y < 0.08 && this.coach.slipTime === 0 && !this.coach.busy;
  }
  servicePoint(p) {
    if (p.status === "swim" && this.venue.river) return riverServicePoint(this, p);
    if (p.status === "swim" && this.venue.waves) return batherServicePoint(this, p);
    if (p.chill) return roofServicePoint(this, p);
    if (p.status === "swim" && this.venue.onsen) return onsenServicePoint(this, p);
    // (The Jumping Pool's hot tub: from its rim beside them.)
    if (p.status === "swim" && this.venue.dive && p.lane === TUB_LANE) return tubRim(p);
    if (p.status !== "swim" || p.lane == null) return { x: p.x, z: p.z };
    const P = this.venue.pool,
      last = this.lanes.length - 1;
    const points = [
      { x: this.lanes[p.lane] + 1.15, z: -P.serviceZ },
      { x: p.x, z: P.serviceZ },
    ];
    if (p.lane === 0) points.push({ x: -P.sideServiceX, z: p.z });
    if (p.lane === last) points.push({ x: P.sideServiceX, z: p.z });
    const reachable = points.filter((a) => distance(a, p) <= T.handoffReach);
    return (reachable.length ? reachable : points).sort((a, b) =>
      reachable.length ? distance(a, this.coach) - distance(b, this.coach) : distance(a, p) - distance(b, p),
    )[0];
  }
  swimmerInReach(p) {
    if (!["queue", "enter", "swim"].includes(p.status) || distance(this.coach, p) > T.handoffReach)
      return false;
    if (p.status !== "swim") return true;
    // At the river: from the bank, never from the water.
    if (this.venue.river) return !this.coach.swimming && !p.away;
    // At the Wave Pool: from the beach at the water's edge, or from either end.
    if (this.venue.waves) return batherInReach(this);
    // On the roof: beside them, from the walk or wading.
    if (p.chill) return distance(this.coach, p) <= ROOF_REACH;
    // At the hot springs: from the rim beside them, or wading.
    if (this.venue.onsen) return distance(this.coach, p) <= ROOF_REACH;
    // At the Jumping Pool's hot tub: from its rim beside them (nobody is served in the diving pool).
    if (this.venue.dive) return p.lane === TUB_LANE && distance(this.coach, p) <= ROOF_REACH;
    const c = this.coach,
      P = this.venue.pool;
    return (
      (Math.abs(c.z) >= P.reachZ && Math.sign(c.z) === Math.sign(p.z)) ||
      (p.lane === 0 && c.x <= -P.reachX) ||
      (p.lane === this.lanes.length - 1 && c.x >= P.reachX)
    );
  }
  waterPoint() {
    if (this.venue.river) return riverWaterPoint(this);
    if (this.venue.onsen) return onsenWaterPoint(this);
    // (The Jumping Pool: the hot tub's water for its care, the skimmer and the chlorine; the diving pool for everything else.)
    if (this.venue.dive && ["chlorine", "skimmer"].includes(this.coach.carry))
      return tubWaterPoint(this.coach);
    const c = this.coach,
      P = this.venue.pool;
    return { x: Math.max(-P.edgeX, Math.min(P.edgeX, c.x)), z: Math.max(-P.edgeZ, Math.min(P.edgeZ, c.z)) };
  }
  // Every controller layer contributes ranked options; E runs the best one. Lower rank wins. Incident
  // layers use negative tiers so an active emergency's action outranks routine service nearby.
  nearestInteraction() {
    if (!this.canInteract()) return null;
    const options = [];
    this.gather(options);
    // Coach Cam: among comparable options, E prefers what is in front of the player over what is behind.
    const c = this.coach;
    if (c.lookAngle != null)
      for (const o of options) {
        if (Math.hypot(o.x - c.x, o.z - c.z) < 0.35) continue;
        const turn = Math.atan2(o.x - c.x, o.z - c.z) - c.lookAngle,
          off = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
        // Free within 45° of the view, up to +1.5 rank for something straight behind.
        o.rank += Math.max(0, off - Math.PI / 4) * 0.64;
      }
    return options.sort((a, b) => a.rank - b.rank)[0] || null;
  }
  collectInteractions(options) {
    const c = this.coach;
    if (c.carry === "chlorine" && this.closed <= 0 && distance(c, this.waterPoint()) < 1.55) {
      const p = this.waterPoint();
      options.push({
        kind: "water",
        label: "Treat the water",
        ...p,
        rank: 0.1,
        run: () => this.deliverWater(1),
      });
    }
    for (const p of this.people) {
      if (!this.swimmerInReach(p)) continue;
      const point = this.servicePoint(p),
        rank = distance(c, point) + (p.id === this.selected ? -0.4 : 0);
      let label, kind, run;
      if (c.carry === "fins" && p.needsFins && !p.hasFins) {
        label = (this.tubes() ? "Hand a tube to " : "Give fins to ") + p.name;
        kind = "deliver";
      } else if (c.carry === "relief" && p.problem === "eyes") {
        label = "Soothe " + p.name + "’s eyes";
        kind = "deliver";
      } else if (c.carry === "goggles" && p.id === c.carryOwner && p.problem === "goggles") {
        label = "Return " + p.name + "’s goggles";
        kind = "deliver";
      } else if (!c.carry && p.problem === "cramp") {
        label = "Help " + p.name + " with cramp";
        kind = "assist";
        run = () => {
          this.select(p.id);
          return this.assist();
        };
      } else if (!c.carry && p.status === "queue") {
        label = "Select " + p.name;
        kind = "select";
        run = () => {
          this.select(p.id);
          this.emit("toast", {
            text: this.venue.roof
              ? "Where does " + p.name + " go? 1 water, 2 sunbed, 3 cabana."
              : "Choose a lane for " + p.name + ".",
          });
          return true;
        };
      }
      if (kind)
        options.push({
          kind,
          id: p.id,
          label,
          ...point,
          rank: rank + (kind === "select" ? 4 : 0),
          run: run || (() => this.deliver(p.id)),
        });
    }
    for (const [item, point] of Object.entries(this.venue.stations)) {
      // (The rooftop's bar is the party's own: rooftop.mjs offers its trays.)
      if (distance(c, point) > T.reach || item === "bar") continue;
      if (!c.carry) {
        options.push({
          kind: "fetch",
          item,
          label:
            item === "fins"
              ? this.tubes()
                ? this.finsAvailable
                  ? "Grab a tube"
                  : this.venue.waves
                    ? "The tube hut is empty"
                    : "The tube rack is empty"
                : this.finsAvailable
                  ? "Pick up fins"
                  : "Fin rack is empty"
              : item === "chlorine"
                ? "Pick up chlorine"
                : "Pick up eye relief",
          ...point,
          rank: distance(c, point) + 2,
          run: () => this.fetch(item),
        });
      } else if (
        (c.carry === item && (item !== "fins" || this.tubes())) ||
        (c.carry === "goggles" && item === "relief")
      )
        options.push({
          kind: "return",
          label: c.carry === "fins" ? "Put the tube back on the rack" : "Return " + names[c.carry],
          ...point,
          rank: distance(c, point) + 2,
          run: () => this.returnItem(),
        });
    }
    if (!c.carry)
      for (const f of this.clutter) {
        // (a long thing is picked up anywhere along it: hands.mjs)
        const at = nearestPoint(f, c.x, c.z);
        if (at.d <= HANDS.pick)
          options.push({
            kind: "pickup",
            id: f.id,
            label:
              f.type === "fins" && this.tubes()
                ? "Pick up the tube"
                : "Pick up " + (names[f.type] || "the " + thingName(this, f.type)),
            x: at.x,
            z: at.z,
            rank: at.d + 0.3,
            run: () => this.pickup(f.id),
          });
      }
    if (c.carry === "fins")
      options.push({
        kind: "drop-fins",
        label: this.tubes() ? "Put the tube down" : "Drop fins on the floor",
        x: c.x,
        z: c.z,
        rank: 99,
        run: () => this.dropCarriedFins(),
      });
  }
  interact() {
    if (!this.canInteract()) return false;
    const option = this.nearestInteraction();
    if (!option && this.coach.below) return false; // (in the plant room: nothing to say)
    // (co-op: a mate was at it a moment before: nothing to say either)
    const mate = this.lastHelp;
    if (
      !option &&
      mate &&
      mate.coach !== (this.actor || 0) &&
      this.arrivalTime - mate.at < 1.5 &&
      distance(this.coach, mate) < 4
    )
      return false;
    // (co-op: nor does a press meant for the job a mate has just finished throw away what this coach holds)
    if (
      option?.kind === "put-down" &&
      mate &&
      mate.coach !== (this.actor || 0) &&
      this.arrivalTime - mate.at < 1.5 &&
      distance(this.coach, mate) < 4
    )
      return false;
    if (!option) {
      this.emit("toast", {
        text: this.coach.carry
          ? "Meet a swimmer at either end or beside an outer lane."
          : "Move next to equipment, dropped gear, or a waiting swimmer.",
      });
      return false;
    }
    const done = option.run();
    if (done && this.coaches?.length > 1)
      this.lastHelp = {
        coach: this.actor || 0,
        at: this.arrivalTime,
        x: option.x ?? this.coach.x,
        z: option.z ?? this.coach.z,
      };
    return done;
  }
  dropCarriedFins() {
    const c = this.coach;
    if (!this.canInteract() || c.carry !== "fins") return false;
    if (dropOn(this)) return putDown(this);
    let x = c.x - Math.sin(c.angle) * 0.5,
      z = c.z - Math.cos(c.angle) * 0.5;
    if (!this.isDeck(x, z)) {
      x = c.x;
      z = c.z;
    }
    this.clutter.push({ id: ++this.uid, type: "fins", x, z });
    c.carry = null;
    c.carryOwner = null;
    c.slipCooldown = Math.max(c.slipCooldown, 1);
    this.feedback("drop", { x, z });
    return true;
  }
  feedback(type = "pickup", extra = {}) {
    this.coach.goal = null;
    this.coach.feedback = 0.25;
    this.emit(type, { x: this.coach.x, z: this.coach.z, ...extra });
  }
  fetch(item) {
    // (The Rooftop Pool's bar hands out trays of margaritas, rooftop.mjs.)
    if (item === "bar" || item === "tray" || (item === "fins" && this.venue.roof)) return takeTray(this);
    const station = this.venue.stations[item];
    if (this.status !== "playing" || !station) return false;
    const c = this.coach;
    if (c.carry && (!dropOn(this) || c.carry === item)) {
      if (!dropOn(this))
        this.emit("toast", {
          text: "Hands full. Deliver your " + names[c.carry] + " or return it to its station.",
        });
      return false;
    }
    // (no pair left on the rack and one lying about: to that one, hands.mjs)
    const lies = item === "fins" && !this.finsAvailable && dropOn(this) && lyingOne(this, "fins");
    if (lies) return this.pickup(lies.id);
    if (distance(c, station) > T.reach)
      return this.guideTo(
        station,
        "Walk to the " +
          (item === "fins"
            ? this.venue.waves
              ? "tube hut"
              : this.venue.river
                ? "tube rack"
                : "fin rack"
            : names[item] + " station") +
          " and press E.",
      );
    if (!this.canInteract()) return false;
    if (item === "fins" && this.finsAvailable === 0) {
      this.emit("toast", {
        text: this.venue.waves
          ? "No tubes left in the hut. Pick up the ones left on the beach."
          : this.venue.river
            ? "No tubes left on the rack. Fetch the used ones from the tube return by the exit dock."
            : "No fins left. Pick up a dropped pair from the deck.",
        warning: true,
      });
      return false;
    }
    if (c.carry && !this.swap()) return false;
    if (item === "fins") this.finsAvailable--;
    c.carry = item;
    c.carryOwner = null;
    this.feedback();
    return true;
  }
  returnItem() {
    const c = this.coach;
    if (!c.carry || this.status !== "playing") return false;
    const point = this.venue.stations[c.carry === "goggles" ? "relief" : c.carry];
    if (distance(c, point) > T.reach)
      return this.guideTo(
        point,
        "Return to the " + (c.carry === "fins" ? "fin rack" : "station") + " and press E.",
      );
    if (!this.canInteract()) return false;
    if (c.carry === "fins") this.finsAvailable++;
    if (c.carry === "goggles") {
      const p = this.get(c.carryOwner);
      if (p && p.problem === "goggles") {
        if (["queue", "enter", "swim"].includes(p.status))
          return this.guideTo(
            this.servicePoint(p),
            p.name + " still needs these goggles at the starting-block end.",
          );
        // The owner is out of reach for now (evacuated, fleeing, resting): hand them in so the coach's
        // hands are free for the emergency. The owner collects them from lost and found.
        p.problem = null;
        this.emit("toast", { text: p.name + "’s goggles are safe at lost and found." });
      }
    }
    c.carry = null;
    c.carryOwner = null;
    this.feedback();
    return true;
  }
  deliver(id) {
    const p = this.get(id),
      c = this.coach;
    if (!p || !c.carry || this.status !== "playing") return false;
    if (c.carry === "chlorine") return this.deliverWater(p.lane ?? 1);
    if (!["queue", "enter", "swim"].includes(p.status)) {
      this.emit("toast", { text: "They have already left. Return the item to its station." });
      return false;
    }
    if (c.carry === "fins" && (!p.needsFins || p.hasFins)) {
      this.emit("toast", {
        text: p.name + (this.tubes() ? " already has a tube." : " does not need fins."),
      });
      return false;
    }
    if (c.carry === "relief" && p.problem !== "eyes") {
      this.emit("toast", { text: p.name + " does not need eye relief." });
      return false;
    }
    if (c.carry === "goggles" && (p.id !== c.carryOwner || p.problem !== "goggles")) {
      this.emit("toast", {
        text: "These goggles belong to " + (this.get(c.carryOwner)?.name || "another swimmer") + ".",
      });
      return false;
    }
    if (!this.swimmerInReach(p)) {
      const point = this.servicePoint(p);
      return this.guideTo(
        point,
        p.status === "swim"
          ? "Meet " +
              p.name +
              (p.lane === 1 ? " at either end" : " along their side or either end") +
              " and press E."
          : "Move next to " + p.name + " and press E.",
      );
    }
    if (!this.canInteract()) return false;
    const item = c.carry;
    this.handOver(p, item);
    c.carry = null;
    c.carryOwner = null;
    this.feedback("handoff", { id: p.id, item, to: { x: p.x, z: p.z } });
    return true;
  }
  // What a guest gets from the thing they wanted, from the coach's hand or caught out of the air (hands.mjs).
  handOver(p, item) {
    if (item === "fins") {
      p.hasFins = true;
      if (p.problem === "fins") p.problem = null;
    } else if (item === "relief") {
      p.problem = null;
      p.irritation = 0;
      p.eyeCooldown = 22;
      p.h = Math.min(100, p.h + 10);
    } else if (item === "goggles") {
      p.problem = null;
      p.h = Math.min(100, p.h + 8);
    }
  }
  deliverWater(lane) {
    const c = this.coach;
    if (c.carry !== "chlorine" || this.status !== "playing") return false;
    if (this.closed) {
      this.emit("toast", { text: "The cleanup crew is treating the water. Keep your bucket." });
      return false;
    }
    const point = this.waterPoint();
    if (distance(c, point) > 1.55)
      return this.guideTo(
        this.venue.river
          ? this.venue.river.docks.board.stand
          : { x: this.lanes[lane] + 1.15, z: ENTRY.serviceZ },
        this.venue.river
          ? "Walk to the river bank and press E to pour."
          : "Walk to the pool edge and press E to pour.",
      );
    if (!this.canInteract()) return false;
    this.contamination = Math.max(0, this.contamination - 46);
    this.chlorine = Math.min(120, this.chlorine + 37);
    c.carry = null;
    this.feedback("splash", point);
    this.emit("toast", {
      text:
        this.chlorine > 75
          ? "That is a lot of chlorine. Watch for sore eyes."
          : "Fresh water. Nicely done, coach!",
      warning: this.chlorine > 75,
    });
    return true;
  }
  pickup(id) {
    const c = this.coach,
      f = this.clutter.find((f) => f.id === id);
    if (!f || (c.carry && !dropOn(this)) || !this.canInteract()) return false;
    const at = nearestPoint(f, c.x, c.z);
    if (at.d > HANDS.pick)
      return this.guideTo({ x: at.x, z: at.z }, "Walk to the " + thingName(this, f.type) + " and press E.");
    if (!takeUp(this, f)) return false;
    this.feedback();
    return true;
  }
  tidy() {
    if (this.status !== "playing") return false;
    if (this.coach.carry && !dropOn(this)) {
      this.emit("toast", { text: "Deliver or return your item before picking up more." });
      return false;
    }
    const f = [...this.clutter].sort((a, b) => distance(this.coach, a) - distance(this.coach, b))[0];
    if (!f) {
      this.emit("toast", { text: "The deck is spotless. Nice work!" });
      return false;
    }
    return this.pickup(f.id);
  }
  assist() {
    const p = this.get(this.selected);
    if (this.status !== "playing" || !p) return false;
    if (p.problem === "goggles") {
      if (this.coach.carry === "goggles") return this.deliver(p.id);
      const f = this.clutter.find((f) => f.owner === p.id);
      if (f)
        return this.guideTo(
          f,
          "Pick up " + p.name + "’s goggles, then return them at either end or beside their outer lane.",
        );
      return false;
    }
    if (p.problem !== "cramp") {
      this.emit("toast", { text: "Select a swimmer with cramp or lost goggles." });
      return false;
    }
    if (this.coach.carry && !(dropOn(this) && canLet(this))) {
      this.emit("toast", { text: "Free your hands to assist " + p.name + "." });
      return false;
    }
    if (!this.swimmerInReach(p))
      return this.guideTo(this.servicePoint(p), "Meet " + p.name + " at the starting-block end and press E.");
    if (!this.canInteract() || !this.swap()) return false;
    p.problem = null;
    p.h = Math.min(100, p.h + 12);
    this.feedback("helped", { id: p.id });
    return true;
  }
}
