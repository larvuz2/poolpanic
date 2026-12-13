// A fin outside the buoy line, then a run at the furthest bather. The tower bell calls
// everyone in. A late warning leaves one panicked swimmer for a life-ring rescue.
import { strandBather } from "../wave-pool.mjs";
import { WAVE } from "../waves.mjs";

const REACH = 2.1;
const BONUS = 150;
const PENALTY = 100;
const RETREAT = 4;
const approaching = (sim) => !!sim.shark && !sim.shark.retreat;

function eligible(p) {
  return p?.status === "swim" && !p.sick && !p.stomachWarning && !p.problem && p.x >= -5.5;
}

function exposed(sim) {
  let furthest = null;
  for (const p of sim.people) {
    if (!eligible(p)) continue;
    if (!furthest || p.x > furthest.x) furthest = p;
  }
  return furthest;
}

function turnAway(s, warned) {
  s.retreat = RETREAT;
  s.warned = warned;
  s.turnX = s.x;
  s.turnZ = s.z;
}

function ringBell(sim) {
  if (!approaching(sim) || !sim.canInteract()) return false;
  const bell = sim.venue.fixtures.bell;
  if (Math.hypot(sim.coach.x - bell.x, sim.coach.z - bell.z) > REACH) return false;
  turnAway(sim.shark, true);
  sim.score += BONUS;
  sim.stats.prevented++;
  sim.feedback("shark-bell", bell);
  sim.emit("points", { ...bell, value: BONUS });
  sim.save("shark", bell, BONUS);
  return true;
}

export const Shark = {
  key: "shark",
  isActive: approaching,
  canStart(sim) {
    return (
      !!sim.venue.ocean &&
      sim.level >= 2 &&
      !sim.shark &&
      !sim.rescue &&
      !sim.cleanup &&
      !sim.closed &&
      !sim.crowdPanic() &&
      !!exposed(sim)
    );
  },
  start(sim) {
    if (!this.canStart(sim)) return false;
    const target = exposed(sim);
    const duration = Math.max(9, 14 - sim.level * 0.25);
    const side = target.z > 0 ? -1 : 1;
    sim.shark = {
      x: WAVE.halfX + 2,
      z: side * 6,
      side,
      angle: side > 0 ? Math.PI : 0,
      target: target.id,
      duration,
      left: duration,
      retreat: 0,
      warned: false,
    };
    sim.incident("shark", sim.shark);
    return true;
  },
  update(sim, dt) {
    const s = sim.shark;
    if (!s) return;
    const x = s.x,
      z = s.z;
    if (s.retreat) {
      s.retreat = Math.max(0, s.retreat - dt);
      const t = 1 - s.retreat / RETREAT;
      s.x = s.turnX + (14 - s.turnX) * t * t;
      s.z = s.turnZ + s.side * 2 * Math.sin(Math.PI * t);
      if (!s.retreat) sim.shark = null;
    } else {
      // Never pile a shark rescue on top of an evacuation or a different rescue.
      const current = sim.get(s.target);
      const p = eligible(current) ? current : exposed(sim);
      // A late switch must still leave time to reach the new target.
      if (
        !p ||
        (p !== current && Math.hypot(p.x + 1.3 - x, p.z - z) > s.left * 2.5) ||
        sim.rescue ||
        sim.closed ||
        sim.cleanup ||
        sim.crowdPanic()
      ) {
        turnAway(s, false);
        return;
      }
      s.target = p.id;
      s.left = Math.max(0, s.left - dt);
      const t = 1 - s.left / s.duration;
      // Arc across the rope before closing in. Follow the swimmer at a bounded speed
      // so a change of target cannot teleport the fin across the swimming area.
      const dx = WAVE.halfX + 2 + (p.x + 1.3 - WAVE.halfX - 2) * t - x;
      const dz = s.side * (6 * (1 - t) - 3 * Math.sin(Math.PI * t)) + p.z * t - z;
      const step = Math.min(1, (dt * 3.8) / Math.max(0.001, Math.hypot(dx, dz)));
      s.x += dx * step;
      s.z += dz * step;
      if (!s.left) {
        turnAway(s, false);
        if (Math.hypot(p.x - s.x, p.z - s.z) > 2.5) return;
        strandBather(sim, p);
        sim.score -= PENALTY;
        sim.breakStreak("shark", p);
        sim.emit("points", { x: p.x, z: p.z, value: -PENALTY });
        sim.emit("shark-scare", { id: p.id, x: p.x, z: p.z });
        sim.emit("toast", { text: p.name + " panicked! Bring a life ring.", warning: true });
      }
    }
    if (s.x !== x || s.z !== z) s.angle = Math.atan2(s.x - x, s.z - z);
  },
  interactions(sim, options) {
    if (!approaching(sim) || sim.coach.swimming) return;
    const bell = sim.venue.fixtures.bell;
    if (Math.hypot(sim.coach.x - bell.x, sim.coach.z - bell.z) <= REACH)
      options.push({
        kind: "bell",
        label: "Ring the lifeguard bell",
        ...bell,
        rank: -300,
        run: () => ringBell(sim),
      });
  },
  alert(sim, alerts) {
    if (approaching(sim))
      alerts.push({
        kind: "shark",
        icon: "🔔",
        label: "Lifeguard bell",
        ...sim.venue.fixtures.bell,
        y: 2.4,
        urgency: 96,
      });
  },
  panic: approaching,
  panel(sim) {
    if (!approaching(sim)) return null;
    return {
      icon: "🦈",
      title: "SHARK!",
      task: "Ring the lifeguard bell",
      timer: sim.shark.left / sim.shark.duration,
    };
  },
  hint: (sim) => (approaching(sim) ? "🦈 Ring the bell by the lifeguard tower!" : ""),
  describe(sim) {
    const s = sim.shark;
    return !s ? "" : s.retreat ? "heading out to sea" : "closing in · " + Math.ceil(s.left) + "s";
  },
  detail(sim) {
    const s = sim.shark;
    return s ? { target: s.target, left: s.left, retreat: s.retreat, warned: s.warned } : null;
  },
};
