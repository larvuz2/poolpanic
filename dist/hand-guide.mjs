// What the big cartoon hand points at in the guided shifts (2 January 2027, the creator: "at least the very first play, we have
// to actually show a hand, like click on the swimmer and then click on the lane… very graphic on where to click"). This module
// only reads the tutor and the simulation and says where; hand-view.mjs draws it. Nothing of it enters the simulation.
//
//   the first guided shift  the first guest as soon as they stand in the waiting line, the second after 1.5 s in which the
//                           player did nothing useful, the rest after 4 s; the swimmer first, then the lane
//   the second and third    only after 3 s of nothing useful about a guest who can be sent; the lane is the one of their speed,
//                           or an empty one, never one that `laneVerdict` calls wrong. In the third: never the fins guest before
//                           they have their fins, and nothing at all during the cramp.
//   anywhere else, or with the tips skipped: nothing. (Co-op, the Coach Cam, replays, pauses and dialogs: app.mjs updateHand.)
import { laneVerdict } from "./guidance.mjs";

export const FIRST_WAITS = [0, 1.5, 4]; // (s, by how many guests have been sent)
export const HELP_WAIT = 3;
export const NICE_SECONDS = 0.9;
const NOTHING = Object.freeze({ target: null, id: null, lane: null });

const sendable = (p) =>
  p.status === "queue" && p.type !== "daredevil" && !(p.finsFirst && !p.hasFins) && !(p.nervous > 0);

// The guest to point at: the one already picked if they can be sent, else the one who has waited longest.
export function handGuest(sim) {
  let best = null;
  for (const p of sim.people) {
    if (!sendable(p)) continue;
    if (p.id === sim.selected) return p;
    if (!best || p.wait > best.wait || (p.wait === best.wait && p.id < best.id)) best = p;
  }
  return best;
}

const inLane = (p, lane) => p.lane === lane && ["swim", "enter", "switch"].includes(p.status);

// The lane to send `p` to: one where everybody swims at their speed, else an empty one, else one that `laneVerdict` does not
// call wrong; null when there is none.
export function handLane(sim, p) {
  let empty = null,
    fair = null;
  for (let lane = 0; lane < sim.lanes.length; lane++) {
    if (sim.laneLocked?.(lane)) continue;
    const there = sim.people.filter((q) => q !== p && inLane(q, lane));
    if (there.length && there.every((q) => q.type === p.type)) return lane;
    if (!there.length) empty ??= lane;
    else if (laneVerdict(sim, p, lane)?.good) fair ??= lane;
  }
  return empty ?? fair;
}

// `idle`: seconds since the player's last useful act about this guest. `helping`: the guest the hand is already on, who is
// not made to wait again between the swimmer and the lane.
export function handGuide(tutor, sim, idle, helping = null) {
  if (!tutor || tutor.skipped || !sim?.config?.tutorial) return NOTHING;
  if (sim.status !== "playing" || sim.rescue || sim.closed > 0) return NOTHING;
  const p = handGuest(sim);
  if (!p) return NOTHING;
  const wait = tutor.set === 1 ? FIRST_WAITS[Math.min(2, tutor.seen.assigned)] : HELP_WAIT;
  if (p.id !== helping && idle < wait) return NOTHING;
  if (sim.selected !== p.id) return { target: "swimmer", id: p.id, lane: null };
  const lane = handLane(sim, p);
  return lane === null ? NOTHING : { target: "lane", id: p.id, lane };
}

// `handGuide` with the clock it needs, on the shift's own time: when the player last did something useful (picked a guest, sent
// one, took or handed over something), and the "✓" after a guest the hand was on has gone where they should.
export class HandGuide {
  reset(sim = null) {
    this.sim = sim;
    this.acted = 0;
    this.selected = null;
    this.carry = null;
    this.sent = 0;
    this.since = new Map(); // (when each guest could first be sent)
    this.helping = null;
    this.nice = null;
  }
  update(tutor, sim) {
    if (sim !== this.sim) this.reset(sim);
    const now = sim.time,
      carry = sim.coach?.carry ?? null,
      sent = tutor?.seen.assigned ?? 0;
    if (
      (sim.selected != null && sim.selected !== this.selected) ||
      carry !== this.carry ||
      sent !== this.sent
    )
      this.acted = now;
    this.selected = sim.selected;
    this.carry = carry;
    this.sent = sent;
    // (nothing is the player's to do about the queue during the cramp, so the wait starts again after it)
    if (sim.rescue) this.acted = now;
    for (const p of sim.people) if (sendable(p) && !this.since.has(p.id)) this.since.set(p.id, now);
    const helped = this.helping == null ? null : sim.get(this.helping);
    if (this.helping != null && (!helped || helped.status !== "queue")) {
      const gone = helped && inLane(helped, helped.lane);
      if (gone && laneVerdict(sim, helped, helped.lane)?.good !== false)
        this.nice = { target: "done", id: helped.id, lane: helped.lane, until: now + NICE_SECONDS };
      this.helping = null;
    }
    const guest = handGuest(sim),
      idle = guest ? now - Math.max(this.acted, this.since.get(guest.id) ?? now) : 0,
      aim = handGuide(tutor, sim, idle, this.helping);
    if (aim.target) {
      this.helping = aim.id;
      this.nice = null;
      return aim;
    }
    if (this.nice && (now >= this.nice.until || tutor?.skipped)) this.nice = null;
    return this.nice || aim;
  }
}

// Where on a lane's water the hand taps: near the middle, clear of anybody swimming there (a click on a swimmer picks the
// swimmer, not the lane). It stays where it was (`was`, a z) until somebody comes close.
const SPOTS = [0, 2.5, -2.5, 4.5, -4.5];
export function laneSpot(sim, lane, was = null) {
  const clear = (z) => {
    let d = Infinity;
    for (const p of sim.people) if (inLane(p, lane)) d = Math.min(d, Math.abs(p.z - z));
    return d;
  };
  if (was !== null && clear(was) > 1.2) return was;
  let best = SPOTS[0];
  for (const z of SPOTS) {
    if (clear(z) > 2) return z;
    if (clear(z) > clear(best)) best = z;
  }
  return best;
}
