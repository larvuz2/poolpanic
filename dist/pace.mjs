// The game's clock (24 December 2026, the creator, three times: "a lag for a bit"). The simulation ticks in whole 1/60 s steps; a
// screen asks for a picture every so often. This module is everything between the two, pure (no DOM, no three.js), so a check can
// play a made-up screen at any rate and count what it does:
//
//   FrameRate   the screen's rate, measured from the animation frames themselves (the median of the last intervals: a hitch, a
//               window dragged to another screen, 59.94 Hz and a screen that varies its rate are all within it)
//   FrameLimit  which animation frames are drawn: every nth, n the largest whole number that still gives 58 a second
//               (60→60, 75→75, 90→90, 100→100, 120→60, 144→72, 165→82.5, 240→60), counted in frames, never in milliseconds, so
//               the drawn ones are evenly spaced (a time test drew a 75 Hz screen at 37.5 fps, 90 Hz at 45, 165 Hz at 55)
//   Pacer       how many ticks a drawn frame runs and where between two ticks it is drawn. On a screen whose drawn frames come
//               every k/60 s ("locked": 60, 120, 180, 240 Hz with the limit on) a frame runs exactly k ticks, always, and is
//               drawn on the last of them: nothing to blend, nothing it costs. On any other rate the world is drawn between its
//               last two ticks, one tick behind (`alpha`, 0 to 1), which `Smoother` below does.
//   Smoother    puts the in-between values into the simulation's own moving things for the length of a draw, and the exact
//               originals back after (in a `finally`). The simulation is never written to for good: the check pins its state,
//               tick for tick, with the blending on and off.
//
// The delay this adds between a key and the picture is nothing on a locked screen and one tick (16.7 ms) at most on any other.

export const STEP = 1 / 60;
export const STEP_MS = 1000 / 60;

export const PACE = {
  minFps: 58, // the frame limit keeps at least this many frames a second
  snapMs: 1.2, // a frame within this of a whole number of ticks is that many ticks, and carries no error
  lockMs: 0.4, // a screen whose drawn frames come within this of k/60 s is "locked" to k ticks a frame
  maxTicks: 4, // a frame never runs more: a stall is forgiven, never caught up in one lurch
  window: 24, // frame intervals the rate is measured over
  settle: 8, // intervals before the limit decides anything (it draws every frame until then)
  stable: 45, // frames a new limit must hold before it is taken (a screen that wavers between two rates does not flap)
  hitch: 250, // ms: an interval this long is a hidden page or a stall, not the screen's rate
};

// The median of the last intervals between animation frames.
export class FrameRate {
  constructor(window = PACE.window) {
    this.size = window;
    this.ring = new Float64Array(window);
    this.sorted = new Float64Array(window);
    this.count = 0;
    this.head = 0;
    this.last = 0;
    this.median = 0;
    this.avg = 0;
  }
  reset() {
    this.count = this.head = this.last = this.median = this.avg = 0;
  }
  // An animation frame at time `t` (ms). Returns nothing; read `interval` and `hz`.
  note(t) {
    const gap = this.last ? t - this.last : 0;
    this.last = t;
    if (!(gap > 0.5) || gap > PACE.hitch) return; // (not a rate: the first frame, a hidden page, a stall)
    this.ring[this.head] = gap;
    this.head = (this.head + 1) % this.size;
    if (this.count < this.size) this.count++;
    // (a few values, sorted in place: nothing is made)
    const n = this.count,
      s = this.sorted;
    for (let i = 0; i < n; i++) s[i] = this.ring[i];
    for (let i = 1; i < n; i++) {
      const v = s[i];
      let j = i - 1;
      while (j >= 0 && s[j] > v) {
        s[j + 1] = s[j];
        j--;
      }
      s[j + 1] = v;
    }
    this.median = n & 1 ? s[n >> 1] : (s[(n >> 1) - 1] + s[n >> 1]) / 2;
    // The screen's own beat is the short intervals: a PC that needs longer than a frame to draw stretches some of them, never shortens
    // one, so the lower quartile is the screen's rate where the median would be the PC's (a 144 Hz screen drawn every other frame by a
    // PC that needs 12 ms: the median says 72 and the stride flaps).
    // (but where the two agree to within a quarter, the screen is steady and the median, which jitter hardly biases, is the better)
    const low = s[n >> 2],
      q = this.median - low < 0.25 * this.median ? this.median : low;
    this.quartile = q;
    // (and a slow average of the ones near it: what the limit decides on, since a stamp's jitter moves a quartile by a few %)
    // (a screen that has changed its rate: the quartile is the first to say so)
    if (!this.avg || n < 8 || Math.abs(q - this.avg) > 0.2 * this.avg) this.avg = q;
    else if (Math.abs(gap - this.avg) < 0.35 * this.avg) this.avg += (gap - this.avg) / 64;
  }
  get interval() {
    return this.median;
  }
  get hz() {
    return this.avg > 0 ? 1000 / this.avg : 0;
  }
}

// How many of the screen's frames make one drawn frame, for a rate: the largest whole number that still gives `minFps`.
export function frameStride(hz, minFps = PACE.minFps) {
  if (!(hz > 0)) return 1;
  return Math.max(1, Math.floor(hz / minFps + 0.02));
}

export class FrameLimit {
  constructor({ limit = true } = {}) {
    this.limit = limit;
    this.rate = new FrameRate();
    this.stride = 1;
    this.since = 0; // frames since the last drawn one
    this.wanted = 1;
    this.held = 0;
  }
  reset() {
    this.rate.reset();
    this.stride = this.wanted = 1;
    this.since = this.held = 0;
  }
  // The animation frame at `t`: true when it is to be drawn.
  frame(t) {
    this.rate.note(t);
    if (!this.limit) {
      this.stride = 1;
      return true;
    }
    if (this.rate.count >= PACE.settle) {
      // (the stride it has is kept while it is still a good one: not under 55 a second, and not so many that one fewer would give
      // 61 or more; a screen measured on the edge of two strides does not go back and forth)
      const hz = this.rate.hz,
        s = this.stride,
        keep = s > 1 ? hz / s >= PACE.minFps * 0.95 && hz / (s + 1) < PACE.minFps * 1.05 : false,
        next = keep ? s : frameStride(hz);
      if (next === this.stride) this.held = 0;
      else if (next !== this.wanted) {
        this.wanted = next;
        this.held = 1;
      } else if (++this.held >= PACE.stable) {
        this.stride = next;
        this.held = 0;
      }
    }
    if (++this.since >= this.stride) {
      this.since = 0;
      return true;
    }
    return false;
  }
  // (what the log says)
  get fps() {
    return this.rate.hz / this.stride;
  }
}

// What a drawn frame does: `ticks` to run and `alpha`, how far between its last two ticks to draw (0 when it is drawn on the last).
// `dt` is the frame's own time for what the view does with time (the camera's ease, the water's clock): it is made of ticks and
// alpha, never of the screen's jitter, so it is even where the screen is.
export class Pacer {
  constructor() {
    this.drawn = new Float64Array(16); // the last drawn frames' intervals (ms)
    this.reset();
  }
  reset() {
    this.acc = 0;
    this.alpha = 0;
    this.ticks = 0;
    this.dt = 0;
    this.locked = 0; // k when drawn frames come every k ticks, else 0
    this.interpolating = false;
    this.count = 0;
    this.head = 0;
    this.last = 0;
    this.lost = 0; // seconds forgiven (a stall, a dropped frame on a locked screen)
    this.skew = 0; // ms the screen's frames have been off its usual
    this.usual = 0; // ms, the screen's usual interval between drawn frames
    this.odd = 0;
    this.ema = 0;
    this.slip = 0; // seconds of error a snap has not carried
  }
  // Called for a drawn frame at `t` (ms) of the shift (or the countdown): sets ticks, alpha, dt, interpolating. `speed` is the share
  // of real time the game runs at (1; below it for a slow motion, the highlight's or the moments' if their switch is on): a screen is
  // never "locked" while it is not 1.
  plan(t, speed = 1) {
    const gap = this.last ? t - this.last : STEP_MS;
    this.last = t;
    const ms = gap > 0 ? gap : STEP_MS;
    if (ms <= PACE.hitch) {
      this.drawn[this.head] = ms;
      this.head = (this.head + 1) % this.drawn.length;
      if (this.count < this.drawn.length) this.count++;
    }
    // What the screen's drawn frames usually are: the mean of the middle half (is it k ticks to within lockMs: "locked"?)
    // (kept as a slow average, so a stamp's jitter does not move it).
    let k = 0,
      nominal = 0;
    if (this.count >= 6) {
      const n = this.count,
        a = this.scratch || (this.scratch = new Float64Array(this.drawn.length));
      for (let i = 0; i < n; i++) a[i] = this.drawn[i];
      for (let i = 1; i < n; i++) {
        const v = a[i];
        let j = i - 1;
        while (j >= 0 && a[j] > v) {
          a[j + 1] = a[j];
          j--;
        }
        a[j + 1] = v;
      }
      const med = n & 1 ? a[n >> 1] : (a[(n >> 1) - 1] + a[n >> 1]) / 2;
      let sum = 0,
        m = 0;
      for (let i = n >> 2; i < n - (n >> 2); i++) ((sum += a[i]), m++);
      const tm = m ? sum / m : med;
      if (!this.ema || n < 12 || Math.abs(tm - this.ema) > 0.2 * this.ema) this.ema = tm;
      else if (Math.abs(ms - this.ema) < 0.15 * this.ema) this.ema += (ms - this.ema) / 32;
      nominal = this.usual = this.ema;
      // (to within lockMs to become locked, twice that to stay so)
      const rr = Math.round(nominal / STEP_MS),
        off = Math.abs(nominal - rr * STEP_MS);
      if (rr >= 1 && rr <= PACE.maxTicks && off < PACE.lockMs * (this.locked === rr ? 2 : 1)) k = rr;
    }
    // This frame's own time: the screen's usual when it is near it (the stamps jitter a little, the screen does not), kept honest by
    // what it has been off by (`skew`); else its own.
    let use = ms;
    if (nominal > 0 && Math.abs(ms - nominal) < 0.15 * nominal) {
      this.skew += ms - nominal;
      use = nominal;
      if (Math.abs(this.skew) > 3) {
        const bleed = this.skew * 0.25;
        use += bleed;
        this.skew -= bleed;
      }
    }
    // A frame within snapMs of a whole number of ticks is that many, and its error is not carried (up to a few ms of it in all, so a
    // screen a little under 60 does not run the game slow).
    const whole = Math.round(use / STEP_MS),
      off = use - whole * STEP_MS;
    if (
      whole >= 1 &&
      speed === 1 &&
      Math.abs(off) < PACE.snapMs &&
      Math.abs(this.slip + off) < PACE.snapMs * 3
    ) {
      this.slip += off;
      use = whole * STEP_MS;
    } else this.slip *= 0.95;
    const cap = STEP * (PACE.maxTicks - 1) * 1000; // (a stall: the rest of it is forgiven)
    let sec = (Math.min(use, cap) / 1000) * speed;
    if (use > cap) this.lost += ((use - cap) / 1000) * speed;
    if (k && speed === 1) {
      // A locked screen: a frame is drawn on its last tick (nothing to blend, no delay) and runs as many ticks as its own time is nearest
      // to: one dropped frame is two ticks, which is where things really are when that picture is shown. What an odd frame leaves over
      // (25 ms, a screen that varies its rate) is carried, in steps between -½ and ½, so over a minute ticks and time agree and a steady
      // stream never flaps. A frame of a step or more is never empty.
      this.locked = k;
      this.interpolating = false;
      const x = this.acc / STEP + sec / STEP,
        n = Math.max(0, Math.min(PACE.maxTicks, Math.floor(x + 0.5)));
      this.acc = Math.max(-0.5 * STEP, Math.min(0.5 * STEP, (x - n) * STEP));
      this.alpha = 0;
      this.ticks = n;
      this.dt = n * STEP;
      return this;
    }
    if (this.locked) {
      this.locked = 0;
      this.acc = Math.max(0, this.acc); // (what was owed is carried into the other way of counting; never a negative)
    }
    const before = this.acc / STEP;
    let acc = this.acc + sec;
    this.ticks = Math.floor(acc / STEP + 1e-9);
    acc -= this.ticks * STEP;
    if (acc < 1e-9) acc = 0;
    this.acc = acc;
    this.interpolating = true;
    this.alpha = acc / STEP;
    this.dt = this.ticks * STEP + (this.alpha - before) * STEP;
    if (!(this.dt > 0)) this.dt = sec; // (a snap that took time back: the frame's own)
    return this;
  }
  // The shift is held (the Look tuner's freeze, the intro cinematic, a pause): nothing ticks and nothing is owed.
  hold(t) {
    this.last = t;
    this.ticks = 0;
    this.dt = 0;
    this.acc = 0;
    this.alpha = 0;
    this.interpolating = false;
  }
}

// ---- drawing between ticks ----------------------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
// A position that is further than this from where it was a tick before is a jump (a teleport, a respawn, a bounce through a door), not
// a step, and is not smoothed: 60 m/s is faster than anything in the game moves. A pose value (a progress, a timer) has its own, smaller.
export const JUMP = 1;
export const STEP_MAX = 0.34;

// Scratch lists for tracks whose objects are inside others: refilled each call, never made again.
const scratch = {
  poles: [],
  fish: [],
  one: [],
  ship: [],
  loungers: [],
  monkeys: [],
  waves: [],
  tubes: [],
  time: [],
};
const some = (key, o) => {
  const l = scratch[key];
  l.length = 0;
  if (o && typeof o === "object") l.push(o);
  return l;
};

// What the simulation moves by the tick, and the numbers on it that are drawn: `list(sim)` is an array of its objects (or one), `props`
// the numbers (`angles`: the ones that turn, which take the short way round; `pos`: which two are the place, so a jump is judged on
// both; `limits`: how far one may be a tick later and still be a step). Statuses, timers that only count and counters are never in
// here. Found tick by tick over whole shifts in every pool (README "Drawing between ticks"); `pace-check.mjs` pins that these are
// the numbers that change a little every tick and the views that read them.
export const TRACKS = [
  {
    // (guests: where they are, which way, and the pose values the views draw from: a climb out, a jump, a dive, a leap, a step,
    // standing up out of a wheelchair)
    list: (s) => s.people,
    props: [
      "x",
      "z",
      "y",
      "angle",
      "exitProgress",
      "climb",
      "jumpT",
      "diveT",
      "leapT",
      "stepT",
      "standUp",
      "sitDown",
    ],
    angles: ["angle"],
    pos: ["x", "z"],
    limits: { y: JUMP },
  },
  {
    // (the coaches: the coach of this machine's screen, and a crew's others)
    list: (s) => s.coaches || some("one", s.coach),
    props: ["x", "z", "y", "angle", "ground"],
    angles: ["angle"],
    pos: ["x", "z"],
    limits: { y: JUMP, ground: 0.5 },
  },
  {
    // (the pendulum a coach swings on in the plant room)
    list: (s) => {
      const out = scratch.poles;
      out.length = 0;
      const c = s.coaches;
      if (c) for (let i = 0; i < c.length; i++) if (c[i].pole) out.push(c[i].pole);
      return out;
    },
    props: ["a"],
    angles: ["a"],
  },
  {
    // (the dog, Karen, Carl, the fish kid, the influencer: whoever is a visitor)
    list: (s) => s.visitors,
    props: ["x", "z", "angle", "leapT"],
    angles: ["angle"],
    pos: ["x", "z"],
  },
  {
    list: (s) => some("fish", s.fish),
    props: ["x", "z", "heading", "leap"],
    angles: ["heading"],
    pos: ["x", "z"],
  },
  { list: (s) => some("one", s.shark), props: ["x", "z", "angle"], angles: ["angle"], pos: ["x", "z"] },
  { list: (s) => s.onsen?.monkeys, props: ["x", "z", "angle", "hopT"], angles: ["angle"], pos: ["x", "z"] },
  { list: (s) => s.lostTubes, props: ["x", "z"], pos: ["x", "z"] },
  { list: (s) => s.waves?.list, props: ["x", "a"], limits: { x: JUMP } },
  {
    list: (s) => some("ship", s.ship),
    props: ["angle", "slosh"],
    angles: ["angle"],
    limits: { angle: 0.5, slosh: 1 },
  },
  { list: (s) => s.ship?.loungers, props: ["z"], limits: { z: JUMP } },
  // (the shift's own clock, which the dance, the wet spots' ripples and the rooftop's tray read)
  { list: (s) => some("time", s), props: ["time"], limits: { time: 0.5 } },
];

// The in-between values: `capture(sim)` before each tick, `blend(sim, alpha)` before the view reads the simulation, `restore()` after.
export class Smoother {
  constructor(tracks = TRACKS) {
    this.tracks = tracks.map((t) => ({
      list: t.list,
      props: t.props,
      angles: t.props.map((p) => !!t.angles?.includes(p)),
      // (the two numbers of a place are judged together, as a step: `pos`)
      limits: t.props.map((p) => (t.pos?.includes(p) ? Infinity : (t.limits?.[p] ?? STEP_MAX))),
      px: t.pos ? t.props.indexOf(t.pos[0]) : -1,
      pz: t.pos ? t.props.indexOf(t.pos[1]) : -1,
    }));
    this.stride = this.tracks.reduce((m, t) => Math.max(m, t.props.length), 1);
    this.slots = new Map(); // object → slot
    this.cap = 0;
    this.prev = new Float64Array(0);
    this.stamp = new Int32Array(0);
    this.owner = [];
    this.free = [];
    this.captures = 0;
    this.valid = false;
    this.sim = null;
    this.saved = []; // [object, key, value] triples, flat, of what a blend has put its numbers over
    this.savedCount = 0;
  }
  clear() {
    this.slots.clear();
    this.free.length = 0;
    this.owner.length = 0;
    this.cap = 0;
    this.prev = new Float64Array(0);
    this.stamp = new Int32Array(0);
    this.valid = false;
    this.sim = null;
  }
  // A tick has run without a capture (a locked screen): what is held is stale.
  invalidate() {
    this.valid = false;
  }
  grow() {
    const cap = Math.max(128, this.cap * 2);
    const prev = new Float64Array(cap * this.stride),
      stamp = new Int32Array(cap);
    prev.set(this.prev);
    stamp.set(this.stamp);
    for (let i = cap - 1; i >= this.cap; i--) this.free.push(i);
    this.prev = prev;
    this.stamp = stamp;
    this.cap = cap;
  }
  // The state before a tick: what a draw after it blends from.
  capture(sim) {
    const n = ++this.captures;
    for (const track of this.tracks) {
      const list = track.list(sim);
      if (!list) continue;
      if (Array.isArray(list)) for (let k = 0; k < list.length; k++) this.copy(list[k], track, n);
      else this.copy(list, track, n);
    }
    this.valid = true;
    this.sim = sim;
    // (the ones that went away give their slots back now and then)
    if (n % 240 === 0) this.sweep(n);
  }
  copy(o, track, n) {
    if (!o || typeof o !== "object") return;
    let i = this.slots.get(o);
    if (i === undefined) {
      if (!this.free.length) this.grow();
      i = this.free.pop();
      this.slots.set(o, i);
    }
    const props = track.props,
      at = i * this.stride;
    for (let p = 0; p < props.length; p++) {
      const v = o[props[p]];
      this.prev[at + p] = typeof v === "number" ? v : NaN;
    }
    this.stamp[i] = n;
  }
  sweep(n) {
    for (const [o, i] of this.slots)
      if (this.stamp[i] < n) {
        this.slots.delete(o);
        this.free.push(i);
      }
  }
  // Puts the values between the last two ticks into the simulation's objects, `alpha` (0 to 1) of the way from the tick before the
  // last. Returns whether anything was put; `restore()` must follow (in a `finally`).
  blend(sim, alpha) {
    this.savedCount = 0;
    if (!this.valid || this.sim !== sim || !(alpha >= 0) || alpha > 1) return false;
    const stamp = this.captures;
    for (const track of this.tracks) {
      const list = track.list(sim);
      if (!list) continue;
      if (Array.isArray(list)) for (let k = 0; k < list.length; k++) this.mix(list[k], track, stamp, alpha);
      else this.mix(list, track, stamp, alpha);
    }
    return this.savedCount > 0;
  }
  mix(o, track, stamp, alpha) {
    if (!o || typeof o !== "object") return;
    const i = this.slots.get(o);
    if (i === undefined || this.stamp[i] !== stamp) return; // (new at the last tick, or not there before it: drawn where it is)
    const props = track.props,
      at = i * this.stride,
      prev = this.prev;
    // A step bigger than a step is not smoothed.
    if (track.px >= 0) {
      const a = prev[at + track.px],
        c = prev[at + track.pz],
        dx = o[props[track.px]] - a,
        dz = o[props[track.pz]] - c;
      if (!(dx * dx + dz * dz <= JUMP * JUMP)) return; // (NaN too)
    }
    for (let p = 0; p < props.length; p++) {
      const from = prev[at + p],
        key = props[p],
        to = o[key];
      if (from !== from || typeof to !== "number" || to === from) continue;
      let d = to - from;
      if (track.angles[p]) {
        d %= TAU;
        if (d > Math.PI) d -= TAU;
        else if (d < -Math.PI) d += TAU;
      } else if (!(d <= track.limits[p] && d >= -track.limits[p])) continue;
      this.keep(o, key, to);
      o[key] = from + d * alpha;
    }
  }
  keep(o, key, value) {
    const at = this.savedCount++ * 3,
      list = this.saved;
    if (at + 2 >= list.length) list.length = at + 192;
    list[at] = o;
    list[at + 1] = key;
    list[at + 2] = value;
  }
  // The simulation's own numbers, exactly, back where they were.
  restore() {
    const list = this.saved;
    for (let n = this.savedCount - 1; n >= 0; n--) {
      const at = n * 3;
      list[at][list[at + 1]] = list[at + 2];
      list[at] = undefined;
    }
    this.savedCount = 0;
  }
}
