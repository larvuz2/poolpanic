import { CoachController } from "./coach.mjs";
import { dropOn, whereIs, away } from "./hands.mjs";
import { ENTRY } from "./spatial.mjs";
import { WAVE } from "./waves.mjs";
import { onsenOutPath, onsenWaterSpot, keepInSpring } from "./onsen.mjs";
import { tubOutPath, tubWaterSpot, keepInTub } from "./dive.mjs";
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export class SanitationController extends CoachController {
  // Loud-alert targets: a swimmer about to have an accident (select them, send them to the locker room), then
  // each cleanup step in turn.
  collectAlerts(alerts) {
    super.collectAlerts(alerts);
    const c = this.coach,
      q = this.cleanup,
      S = this.venue.sanitation;
    if (!q) {
      for (const p of this.people)
        if (p.sick && p.stomachWarning && ["queue", "enter", "swim"].includes(p.status))
          alerts.push({
            kind: "stomach",
            icon: p.sickKind === "pee" ? "🚽" : "💩",
            label: p.name,
            x: p.x,
            z: p.z,
            y: 2.1,
            urgency: 85,
            id: p.id,
          });
      return;
    }
    // (wherever the skimmer and the chlorine lie, hands.mjs: a loaded net put down is fetched before the bin)
    const drop = dropOn(this),
      skimmer = (y) => {
        const at = drop ? whereIs(this, "skimmer", c) : S.rack;
        return { icon: "🧹", label: "Skimmer", x: at.x, z: at.z, y };
      };
    const step =
      q.stage === "floating"
        ? c.carry === "skimmer"
          ? { icon: "💩", label: "Scoop it", x: q.x, z: q.z, y: 0.5 }
          : skimmer(1.8)
        : q.stage === "caught"
          ? drop && !this.coaches.some((a) => a.carry === "skimmer" && a.skimmerLoaded)
            ? skimmer(1.4)
            : { icon: "🗑️", label: "Waste bin", ...S.bin, y: 1.4 }
          : q.stage === "return"
            ? { icon: "🧹", label: "Hang it up", ...S.rack, y: 1.8 }
            : c.carry === "chlorine"
              ? { icon: "🧪", label: "Pour it in", ...this.waterPoint(), y: 0.5 }
              : this.chlorineMarker();
    alerts.push({ kind: "spill", urgency: 60, ...step });
  }
  chlorineMarker() {
    const at = dropOn(this) ? whereIs(this, "chlorine", this.coach) : this.venue.stations.chlorine;
    return { icon: "🧪", label: "Chlorine", x: at.x, z: at.z, y: 1.6 };
  }
  sanitationHint() {
    const q = this.cleanup;
    if (!q) return "";
    if (q.stage === "floating")
      return this.coach.carry === "skimmer"
        ? "Follow the floater · E to scoop"
        : dropOn(this)
          ? "Grab the pool skimmer"
          : "Grab the pool skimmer from the wall";
    if (q.stage === "caught") return "Carry the loaded skimmer to the waste bin";
    if (q.stage === "return") return "Hang the empty skimmer back on the wall";
    if (q.settle > 0)
      return "Chlorine " + Math.round(this.chlorine) + " · back in " + Math.ceil(3 - q.settle) + "s";
    return (
      "Chlorine " +
      Math.round(this.chlorine) +
      " / target 40–65 · " +
      (this.chlorine < 40
        ? "add a dose"
        : this.contamination > 25
          ? "still dirty—add a dose"
          : "water settling")
    );
  }
  collectInteractions(options) {
    super.collectInteractions(options);
    if (this.level < 3) return;
    const c = this.coach,
      q = this.cleanup,
      S = this.venue.sanitation,
      tier = -100;
    if (c.carry === "skimmer") {
      if (c.skimmerLoaded && distance(c, S.bin) < 1.8)
        options.push({
          kind: "dispose",
          label: "Empty skimmer into bin",
          ...S.bin,
          rank: tier,
          run: () => this.disposeWaste(),
        });
      if (!c.skimmerLoaded && distance(c, S.rack) < 1.8)
        options.push({
          kind: "hang-skimmer",
          label: "Hang up skimmer",
          ...S.rack,
          rank: tier + 0.1,
          run: () => this.returnItem(),
        });
      if (
        !c.skimmerLoaded &&
        q?.stage === "floating" &&
        distance(c, this.waterPoint()) < 1.55 &&
        distance(c, q) <= S.reach
      )
        options.push({
          kind: "scoop",
          label: c.scoopTimer ? "Scooping…" : "Scoop the floater",
          x: q.x,
          z: q.z,
          rank: tier + 0.2,
          run: () => this.scoop(),
        });
    } else if (!c.carry && distance(c, S.rack) < 1.8 && !(dropOn(this) && away(this, "skimmer")))
      options.push({
        kind: "skimmer",
        label: "Pick up pool skimmer",
        ...S.rack,
        rank: tier + 0.3,
        run: () => this.fetch("skimmer"),
      });
    if (c.carry === "chlorine" && q?.stage === "treat" && distance(c, this.waterPoint()) < 1.55)
      options.push({
        kind: "water",
        label: "Dose chlorine · target 40–65",
        ...this.waterPoint(),
        rank: tier + 0.4,
        run: () => this.deliverWater(1),
      });
  }
  fetch(item) {
    if (item !== "skimmer") return super.fetch(item);
    if (this.level < 3 || !this.canInteract() || (this.coach.carry && !dropOn(this))) return false;
    if (this.coach.carry === "skimmer") return false;
    // (there is one skimmer: lying about, it is taken up from where it lies)
    const lies = dropOn(this) && this.clutter.find((f) => f.type === "skimmer");
    if (lies) return this.pickup(lies.id);
    if (dropOn(this) && away(this, "skimmer")) return false;
    if (distance(this.coach, this.venue.sanitation.rack) > 1.8)
      return this.guideTo(
        this.venue.sanitation.rack,
        "The pool skimmer hangs on the side wall. Walk over and press E.",
      );
    if (!this.swap()) return false;
    this.coach.carry = "skimmer";
    this.coach.skimmerLoaded = false;
    this.feedback();
    return true;
  }
  returnItem() {
    const c = this.coach;
    if (c.carry !== "skimmer") return super.returnItem();
    if (!this.canInteract()) return false;
    if (c.skimmerLoaded)
      return this.guideTo(this.venue.sanitation.bin, "Empty the loaded net into the waste bin first.");
    if (distance(c, this.venue.sanitation.rack) > 1.8)
      return this.guideTo(this.venue.sanitation.rack, "Return the skimmer to its wall hooks.");
    c.carry = null;
    c.scoopTimer = 0;
    if (this.cleanup?.stage === "return") this.cleanup.stage = "treat";
    this.feedback("pickup");
    return true;
  }
  deliver(id) {
    if (this.coach.carry === "skimmer") return false;
    return super.deliver(id);
  }
  scoop() {
    const c = this.coach,
      q = this.cleanup;
    if (
      !this.canInteract() ||
      c.carry !== "skimmer" ||
      c.skimmerLoaded ||
      q?.stage !== "floating" ||
      c.scoopCooldown > 0
    )
      return false;
    if (distance(c, this.waterPoint()) >= 1.55 || distance(c, q) > this.venue.sanitation.reach)
      return this.guideTo(q, "Move along the pool edge until the floater is in reach.");
    c.scoopTimer = 0.42;
    c.scoopCooldown = 0.85;
    c.scoopTarget = { x: q.x, z: q.z };
    c.angle = Math.atan2(q.x - c.x, q.z - c.z);
    this.emit("scoop-cast");
    return true;
  }
  disposeWaste() {
    const c = this.coach;
    if (!this.canInteract() || c.carry !== "skimmer" || !c.skimmerLoaded) return false;
    if (distance(c, this.venue.sanitation.bin) > 1.8)
      return this.guideTo(this.venue.sanitation.bin, "Walk to the waste bin and press E to empty the net.");
    c.skimmerLoaded = false;
    // (with the drop rule nothing is hung up first: straight to the chlorine)
    if (this.cleanup) this.cleanup.stage = dropOn(this) ? "treat" : "return";
    this.feedback("waste-bin");
    return true;
  }
  deliverWater(lane) {
    if (!this.cleanup) return super.deliverWater(lane);
    const c = this.coach,
      q = this.cleanup;
    if (!this.canInteract() || c.carry !== "chlorine") return false;
    if (q.stage !== "treat") {
      this.emit("toast", {
        text: "Scoop it, empty the net, then hang up the skimmer before treating the water.",
      });
      return false;
    }
    if (distance(c, this.waterPoint()) >= 1.55)
      return this.guideTo(this.waterPoint(), "Walk to the pool edge to add a dose.");
    this.contamination = Math.max(0, this.contamination - 60);
    this.chlorine = Math.min(120, this.chlorine + 22);
    this.waterBrown = Math.max(0, this.waterBrown - 0.6);
    c.carry = null;
    this.feedback("splash", this.waterPoint());
    this.emit("toast", {
      text:
        this.chlorine > 75
          ? "Too much! They’ll jump in anyway—keep eye drops ready."
          : "Chlorine " + Math.round(this.chlorine) + " · target 40–65",
      warning: this.chlorine > 75,
    });
    return true;
  }
  evacuatePerson(p, sendHome = false) {
    p.resumeLane = p.lane ?? 1;
    p.returnToLocker = sendHome;
    p.evacWater = p.status === "swim" || p.status === "switch";
    p.status = "evacuating";
    p.stomachWarning = false;
    p.sick = false;
    p.actualSpeed = 0;
    p.lane = null;
    const river = this.venue.river;
    // (Out of the river: swim to the nearer bank and climb onto it, then on to the gathering place.)
    if (river && p.evacWater) {
      const bank = river.bank(p.x, p.z, { side: river.locate(p.x, p.z).d > 0.8 ? 1 : -1 });
      const deck = this.venue.isDeck(bank.deck.x, bank.deck.z, this.level, 0.3)
        ? bank
        : river.bank(p.x, p.z, { side: -bank.side });
      p.path = [deck.water, deck.deck];
      return;
    }
    // (Out of a hot spring: to the rim beside them, or out by its steps if a boulder is there.)
    if (this.venue.onsen && p.evacWater) {
      p.path = onsenOutPath(this, p);
      return;
    }
    // (Out of the Jumping Pool's hot tub: over its coping beside them, or out by its steps.)
    if (this.venue.dive && p.evacWater) {
      p.path = tubOutPath(p);
      return;
    }
    // (Out of the waves: up the beach.)
    if (this.venue.waves && p.evacWater) {
      p.path = [
        { x: -WAVE.halfX + 0.1, z: p.z },
        { x: -WAVE.halfX - 1.2, z: p.z },
      ];
      return;
    }
    // (Out of the water a guest was chilling in: over the edge their venue's plan says, onto the deck.)
    if (p.chill && p.evacWater) {
      p.path = this.venue.chill.evacPath(p, this.venue.pool);
      return;
    }
    p.path = p.evacWater ? [{ x: p.x, z: ENTRY.waterZ }] : this.evacDeckRoute(p);
  }
  evacDeckRoute(p) {
    if (this.venue.evacSpots) {
      // The Lazy River's evacuees wait in a block on the near bank, beside the lounge; the Wave Pool's up the beach.
      const slot = this.people.filter(
          (a) => a.id < p.id && ["evacuating", "panic"].includes(a.status),
        ).length,
        spots = this.venue.evacSpots;
      return this.venue.route(p, spots[slot % spots.length]);
    }
    const slot = this.people.filter((a) => a.id < p.id && a.side === p.side).length;
    const P = this.venue.pool;
    const end = { x: p.side * (P.evacX + Math.floor(slot / 8) * 0.75), z: -2.7 + (slot % 8) * 1.35 };
    return [
      { x: this.lanes[p.resumeLane] + 1.15, z: ENTRY.walkZ },
      { x: p.side * P.corridorX, z: ENTRY.walkZ },
      { x: end.x, z: ENTRY.walkZ },
      end,
    ];
  }
  tickEvacuation(p, dt) {
    if (p.status === "panic") {
      p.h = Math.max(35, p.h - dt * 0.08);
      return true;
    }
    if (p.status !== "evacuating") return false;
    if (this.moveAlong(p, dt, p.evacWater ? 5.2 : 4.2)) {
      if (p.evacWater) {
        p.evacWater = false;
        p.path = this.evacDeckRoute(p);
      } else if (p.returnToLocker) {
        p.status = "queue";
        this.depart(p, false);
      } else {
        p.status = "panic";
        p.angle = p.side > 0 ? -Math.PI / 2 : Math.PI / 2;
      }
    }
    return true;
  }
  tickStomach(p, dt) {
    if (!p.sick || this.level < 3 || this.cleanup) return;
    p.stomachElapsed = (p.stomachElapsed || 0) + dt;
    if (!p.stomachWarning && p.stomachElapsed >= (p.stomachDelay ?? 5)) {
      p.stomachWarning = true;
      this.emit("stomach-warning", { id: p.id, kind: p.sickKind || "poo" });
      // (A wee is the same trouble as a poo, with a 🚽 tag: incidents/README "pee", 16 October 2026.)
      const pee = p.sickKind === "pee";
      this.incident(pee ? "bladder" : "stomach", p, { id: p.id, name: p.name });
      this.emit("toast", {
        text: pee
          ? p.name + " really needs a wee! Select the 🚽 tag, then Send to changing."
          : p.name + " needs the changing rooms! Select the 💩 tag, then Send to changing.",
        warning: true,
      });
    }
    if (p.stomachWarning) {
      p.sicknessTimer = Math.max(0, p.sicknessTimer - dt);
      if (p.sicknessTimer === 0) this.catastrophe(p);
    }
  }
  // Where something lost in the water (a floater, a cloud) starts: where the swimmer was, kept inside the water.
  waterSpot(p) {
    const river = this.venue.river,
      P = this.venue.pool;
    if (this.venue.onsen) return onsenWaterSpot(p);
    // (At the Jumping Pool only the hot tub has tummy trouble: dive.mjs.)
    if (this.venue.dive) return tubWaterSpot(p);
    return river
      ? river.clamp(p.x, p.z, 0.9)
      : { x: clamp(p.x, -P.entryX, P.entryX), z: clamp(p.z, -P.entryZ, P.entryZ) };
  }
  catastrophe(p) {
    if (this.cleanup || this.level < 3) return;
    if (p.sickKind === "pee") return this.peeAccident(p);
    this.closed = 1;
    const at = this.waterSpot(p);
    this.cleanup = {
      stage: "floating",
      x: at.x,
      z: at.z,
      spring: at.spring, // (the hot springs: which one it is in)
      vx: 0.48,
      vz: 0.62,
      phase: this.random() * 6.28,
      elapsed: 0,
      settle: 0,
    };
    this.waterBrown = 0.15;
    this.contamination = Math.max(50, this.contamination);
    this.chlorine = Math.min(18, this.chlorine);
    this.score -= 500;
    this.breakStreak("mess");
    this.stats.catastrophes++;
    this.emit("catastrophe", { x: p.x, z: p.z });
    this.emit("points", { x: p.x, z: p.z, value: -500 });
    this.incident("spill", p, { name: p.name });
    this.emit("toast", {
      text: "Everybody out! Get the pool skimmer. The shift clock waits while you clean.",
      warning: true,
    });
    for (const a of this.people)
      if (["swim", "enter", "switch"].includes(a.status)) {
        a.h = Math.max(35, a.h - 25);
        this.evacuatePerson(a, a.id === p.id);
      }
  }
  // Somebody weed in the pool (16 October 2026: the same trouble as a poo, seen differently): a yellow cloud spreads from them,
  // the water turns yellow, everybody out. There is nothing to scoop: the chlorine is what clears it (one dose or two), and the pool
  // opens again once the water has settled.
  peeAccident(p) {
    this.closed = 1;
    const at = this.waterSpot(p);
    this.cleanup = {
      kind: "pee",
      stage: "treat",
      x: at.x,
      z: at.z,
      spring: at.spring,
      elapsed: 0,
      settle: 0,
    };
    this.waterYellow = 0.25;
    this.contamination = Math.max(55, this.contamination);
    this.chlorine = Math.min(18, this.chlorine);
    this.score -= 500;
    this.breakStreak("mess");
    this.stats.catastrophes++;
    this.stats.pees = (this.stats.pees || 0) + 1;
    this.emit("catastrophe", { x: p.x, z: p.z, kind: "pee" });
    this.emit("points", { x: p.x, z: p.z, value: -500 });
    this.incident("pee", p, { name: p.name });
    this.emit("toast", {
      text: "Somebody weed in the pool! 💛 Everybody out. Bring the chlorine: the clock waits while you clean.",
      warning: true,
    });
    for (const a of this.people)
      if (["swim", "enter", "switch"].includes(a.status)) {
        a.h = Math.max(35, a.h - 25);
        this.evacuatePerson(a, a.id === p.id);
      }
  }
  updateSanitation(dt) {
    const q = this.cleanup;
    // Each coach's scoop (the skimmer's swing lands a moment after the press).
    this.forEachCoach((c) => {
      c.scoopCooldown = Math.max(0, (c.scoopCooldown || 0) - dt);
      if (!(c.scoopTimer > 0)) return;
      c.scoopTimer = Math.max(0, c.scoopTimer - dt);
      if (c.scoopTimer !== 0) return;
      if (
        this.cleanup?.stage === "floating" &&
        c.carry === "skimmer" &&
        this.canInteract() &&
        distance(c, this.waterPoint()) < 1.55 &&
        distance(c, this.cleanup) <= this.venue.sanitation.reach &&
        distance(this.cleanup, c.scoopTarget) < 0.85
      ) {
        this.cleanup.stage = "caught";
        c.skimmerLoaded = true;
        this.feedback("scooped");
      } else this.emit("scoop-miss");
    });
    if (!q) {
      this.waterBrown = Math.max(0, (this.waterBrown || 0) - dt * 0.15);
      this.waterYellow = Math.max(0, (this.waterYellow || 0) - dt * 0.15);
      return;
    }
    q.elapsed += dt;
    // The yellow follows the dirt: it spreads while the water is untreated and clears as the chlorine works.
    if (q.kind === "pee") {
      if (this.chlorine < 40) this.contamination = Math.min(100, this.contamination + dt * 1.2);
      this.waterYellow = Math.min(0.85, Math.max(0.12, (this.contamination - 15) / 70));
    }
    if (q.stage === "floating") {
      q.vx += Math.sin(q.elapsed * 0.7 + q.phase) * dt * 0.14;
      q.vz += Math.cos(q.elapsed * 0.6 + q.phase) * dt * 0.13;
      const speed = Math.hypot(q.vx, q.vz);
      if (speed > 0.9) {
        q.vx *= 0.9 / speed;
        q.vz *= 0.9 / speed;
      }
      q.x += q.vx * dt;
      q.z += q.vz * dt;
      const P = this.venue.pool,
        river = this.venue.river;
      if (this.venue.onsen) keepInSpring(q);
      else if (this.venue.dive) keepInTub(q);
      else if (river) {
        // Kept in the river's channel: off a bank it turns back into the water.
        if (river.clearance(q.x, q.z, 0.9) < 0) {
          const back = river.clamp(q.x, q.z, 0.9);
          q.vx = (back.x - q.x) * 3 - q.vx * 0.5;
          q.vz = (back.z - q.z) * 3 - q.vz * 0.5;
          q.x = back.x;
          q.z = back.z;
        }
      } else {
        if (Math.abs(q.x) > P.floatX) {
          q.x = clamp(q.x, -P.floatX, P.floatX);
          q.vx = -q.vx;
        }
        if (Math.abs(q.z) > P.floatZ) {
          q.z = clamp(q.z, -P.floatZ, P.floatZ);
          q.vz = -q.vz;
        }
      }
      this.contamination = Math.min(100, this.contamination + dt * 2.7);
      this.waterBrown = Math.min(1, this.waterBrown + dt * 0.027);
    }
    const ready =
      q.stage === "treat" &&
      this.contamination <= 25 &&
      this.chlorine >= 40 &&
      !this.people.some((p) => p.status === "evacuating");
    q.settle = ready ? q.settle + dt : 0;
    if (q.settle >= 3) {
      this.cleanup = null;
      this.waterBrown = 0;
      this.waterYellow = 0;
      this.reopenPool();
      this.save("cleanup", { x: 0, z: 0 });
      this.emit("toast", {
        text: this.chlorine > 75 ? "Pool open—watch those red eyes!" : "All clear! Everybody back in.",
        warning: this.chlorine > 75,
      });
    }
  }
}
