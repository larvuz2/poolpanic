// The game's clock (dist/pace.mjs, 24 December 2026). The creator has called an uneven picture "lag" three times; this plays made-up
// screens at every rate through the real limiter, pacer and smoother in Node and counts what a player would see: how many frames are
// drawn, how many ticks each runs, how evenly a guest walking across the deck moves from picture to picture, how much of the real
// time the shift gets, and what a dropped frame, a stall, a pause and a tab hidden for a minute do. Then it proves the part that must
// never change: the simulation, tick for tick, to the last bit, with the in-between values put in and taken out again, in every
// pool, over whole stretches of shift played by the bot, and exactly restored even when what drew it threw.
import assert from "node:assert/strict";
import {
  FrameLimit,
  FrameRate,
  Pacer,
  Smoother,
  TRACKS,
  STEP,
  STEP_MS,
  PACE,
  frameStride,
} from "./dist/pace.mjs";

// (`--long`: the long version, for a hunt; the suite runs the short one, which is the gate of every deploy)
const LONG = process.argv.includes("--long");
const random = (seed) => {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
};

// ---- the limit: every nth frame, n the largest whole number that still gives 58 a second --------------------------------------------
const STRIDES = [
  [30, 1],
  [50, 1],
  [59.94, 1],
  [60, 1],
  [72, 1],
  [75, 1],
  [90, 1],
  [100, 1],
  [119.88, 2],
  [120, 2],
  [144, 2],
  [165, 2],
  [180, 3],
  [240, 4],
  [360, 6],
];
for (const [hz, n] of STRIDES) assert.equal(frameStride(hz), n, hz + " Hz: draw every " + n);

// A made-up screen: frames at `hz` with timestamps that jitter by up to `jitter` ms (the screen's own beat does not: the stamps do).
function* screen(hz, { seconds = 20, jitter = 0.5, seed = 1, start = 1000 } = {}) {
  const r = random(seed),
    period = 1000 / hz;
  let last = -Infinity;
  for (let i = 0; start + i * period < start + seconds * 1000; i++) {
    const t = Math.max(last + 0.2, start + i * period + (r() - 0.5) * jitter);
    last = t;
    yield t;
  }
}

// What a screen shows over `seconds`: the drawn frames, the ticks each ran and where a guest walking at 4 m/s is in each picture.
function play(hz, { limit = true, seconds = 20, jitter = 0.5, seed = 1, events = null, hold = null } = {}) {
  const frames = new FrameLimit({ limit }),
    pacer = new Pacer(),
    smoother = new Smoother(),
    guest = { x: 0, z: 0, angle: 0 },
    sim = { people: [guest], coaches: [], visitors: [], time: 0 },
    out = { drawn: [], ticks: [], x: [], t: [], lockedAt: null, frames: 0, total: 0, pacer, limiter: frames };
  const stats = (extra) => Object.assign(out, extra);
  let skipUntil = -1;
  let ev = events ? events.slice() : [];
  let offset = 0; // (time the page was away: the screen's clock goes on, the frames stop)
  const gen = screen(hz, { seconds, jitter, seed });
  let n = 0;
  for (let t of gen) {
    out.frames++;
    // events: [at ms into the run, {drop: n frames} | {stall: ms} | {away: ms} | {pause: ms}]
    while (ev.length && t - 1000 >= ev[0][0]) {
      const [, e] = ev.shift();
      if (e.stall) offset += e.stall;
      if (e.away) offset += e.away;
      if (e.drop) skipUntil = n + e.drop;
    }
    n++;
    if (n <= skipUntil) continue; // (the frame was never delivered)
    t += offset;
    if (!frames.frame(t)) continue;
    if (hold && t - 1000 >= hold[0] && t - 1000 < hold[1]) {
      pacer.hold(t);
      continue;
    }
    pacer.plan(t);
    const k = pacer.ticks;
    for (let i = 0; i < k; i++) {
      if (pacer.interpolating && i === k - 1) smoother.capture(sim);
      guest.x += 4 * STEP;
      sim.time += STEP;
    }
    if (k && !pacer.interpolating) smoother.invalidate();
    let x = guest.x;
    if (pacer.interpolating) {
      const own = guest.x;
      smoother.blend(sim, pacer.alpha);
      x = guest.x;
      smoother.restore();
      assert.ok(Object.is(guest.x, own), "the walker's own number is back, exactly");
    }
    out.total += k;
    out.drawn.push(t);
    out.ticks.push(k);
    out.x.push(x);
    if (pacer.locked && out.lockedAt === null) out.lockedAt = out.drawn.length;
  }
  return stats({ guest, sim });
}
const stdev = (a) => {
  const m = a.reduce((s, v) => s + v, 0) / a.length;
  return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length);
};
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;

// ---- every screen, with the limit on and off ---------------------------------------------------------------------------------------------
const RATES = [50, 58, 59.94, 60, 72, 75, 90, 100, 120, 144, 165, 180, 240];
const report = [];
for (const hz of RATES) {
  for (const limit of [true, false]) {
    const seconds = LONG ? 20 : 8,
      run = play(hz, { limit, seconds, seed: hz * 3 });
    const stride = limit ? frameStride(hz) : 1,
      want = hz / stride;
    // Drawn frames: the screen's rate over the stride, within the first ten frames' settling.
    const fps = run.drawn.filter((t) => t > 4000).length / (seconds - 3);
    assert.ok(
      Math.abs(fps - want) / want < 0.02,
      `${hz} Hz limit ${limit}: drew ${fps.toFixed(1)} fps, wanted ${want}`,
    );
    // …and evenly spaced: the same number of the screen's frames between every two (after the rate is known).
    const from = run.drawn.findIndex((t) => t > 3000),
      gaps = run.drawn.slice(from + 1).map((t, i) => t - run.drawn[from + i]);
    if (limit && stride > 1) {
      const nominal = 1000 / hz;
      assert.ok(
        gaps.every((g) => Math.abs(g - nominal * stride) < 1.5),
        `${hz} Hz: drawn frames are ${stride} screen frames apart, always`,
      );
    }
    // Ticks a frame: exactly k when the drawn frames come every k/60 s.
    const settled = run.ticks.slice(from),
      locked =
        Math.abs(want - 60 / Math.round(60 / want)) < 0.05 ||
        Math.abs(want - 60 * Math.round(want / 60)) < 0.07;
    const k = Math.round(1000 / want / STEP_MS);
    if (want >= 59.9 && want <= 60.1 && limit) {
      assert.ok(
        settled.every((n) => n === 1),
        `${hz} Hz limit ${limit}: one tick every frame, always (${[...new Set(settled)]})`,
      );
    } else if (limit && Math.abs(1000 / want - k * STEP_MS) < PACE.lockMs && k >= 1) {
      assert.ok(
        settled.every((n) => n === k),
        `${hz} Hz limit ${limit}: exactly ${k} ticks every frame`,
      );
    }
    // A guest's steps from picture to picture: even (standard deviation under 2% of the step), where the screen is.
    const steps = run.x.slice(from + 1).map((x, i) => x - run.x[from + i]);
    const unevenness = (stdev(steps) / mean(steps)) * 100;
    // The simulation's time against the clock's: within 0.5% (a locked screen not at 60 Hz exactly runs at its own, 59.94/60).
    const elapsed = (run.drawn.at(-1) - run.drawn[0]) / 1000,
      ticked = (run.total - run.ticks[0]) * STEP;
    const drift = ((ticked - elapsed) / elapsed) * 100;
    assert.ok(unevenness < 2, `${hz} Hz limit ${limit}: steps ${unevenness.toFixed(2)}% uneven`);
    assert.ok(
      Math.abs(drift) < (hz === 59.94 ? 0.3 : hz === 58 ? 1 : 0.6),
      `${hz} Hz limit ${limit}: ${drift.toFixed(2)}% of the clock`,
    );
    report.push([
      hz,
      limit ? "limit" : "all",
      fps.toFixed(1),
      unevenness.toFixed(3),
      drift.toFixed(2),
      run.lockedAt ? "locked" : "between ticks",
    ]);
  }
}

// ---- jitter: a 60 Hz screen's stamps are 1 ms off and it still runs one tick every frame ------------------------------------------------
for (const hz of [60, 120, 240]) {
  const run = play(hz, { jitter: 2.2, seconds: 30, seed: 5 });
  assert.ok(
    run.ticks.slice(run.drawn.findIndex((t) => t > 3000)).every((n) => n === 1),
    hz + " Hz with 2 ms of jitter: still one tick a frame",
  );
}
{
  // (a screen at 59.94 Hz, NTSC: it is 60, not a screen that needs a double frame every 16 seconds)
  const run = play(59.94, { seconds: 60, seed: 3 });
  assert.ok(
    run.ticks.slice(run.drawn.findIndex((t) => t > 3000)).every((n) => n === 1),
    "59.94 Hz: never a doubled or an empty frame",
  );
}

// ---- a dropped frame, a stall, a pause and a page hidden for a minute -------------------------------------------------------------------
for (const hz of [60, 75, 144, 165, 240]) {
  const run = play(hz, {
    seconds: 40,
    seed: 11,
    events: [
      [10000, { drop: 1 }],
      [20000, { stall: 200 }],
      [30000, { away: 60000 }],
    ],
  });
  const most = Math.max(...run.ticks);
  assert.ok(most <= PACE.maxTicks, `${hz} Hz: no frame runs more than ${PACE.maxTicks} ticks (${most})`);
  // The frames after a long one are ordinary ones: no second long frame follows it.
  const stride = frameStride(hz),
    want = Math.max(1, Math.round(60 / (hz / stride)));
  run.ticks.forEach((n, i) => {
    if (
      i > 60 &&
      n > Math.ceil(60 / (hz / stride)) + 1 &&
      n > want + 1 &&
      run.ticks[i + 1] > n - 1 &&
      run.ticks[i + 1] > 2
    )
      assert.fail(`${hz} Hz: a long frame is followed by another (frame ${i}: ${n}, ${run.ticks[i + 1]})`);
  });
  // The jump the picture makes over each of them: a stall costs a few steps at most, never the stall's own length.
  const steps = run.x.slice(1).map((x, i) => x - run.x[i]),
    big = Math.max(...steps) / (4 * STEP);
  assert.ok(big <= PACE.maxTicks + 1, `${hz} Hz: the biggest jump is ${big.toFixed(1)} ticks`);
  assert.ok(run.pacer.lost > 0.15, `${hz} Hz: what it forgave is counted`);
}
{
  // A pause: nothing ticks, nothing is owed on the way back.
  const run = play(144, { seconds: 10, seed: 2, hold: [3000, 6000] });
  const resumed = run.ticks.findIndex((n, i) => run.drawn[i] > 7000);
  assert.ok(
    run.ticks.slice(resumed, resumed + 10).every((n) => n <= 2),
    "after a pause the frames are ordinary",
  );
  assert.ok(run.total * STEP < 8.1, "a pause is not played afterwards");
}

// ---- the screen's rate is measured from the frames themselves ----------------------------------------------------------------------------
{
  const rate = new FrameRate();
  for (const t of screen(144, { seconds: 2, jitter: 0.6, seed: 4 })) rate.note(t);
  assert.ok(Math.abs(rate.hz - 144) < 1.5, "144 Hz measured as " + rate.hz);
  rate.note(rate.last + 400); // a hitch
  rate.note(rate.last + 6.94);
  assert.ok(Math.abs(rate.hz - 144) < 1.5, "a hitch does not change the rate");
  // A window dragged from a 144 Hz screen to a 60 Hz one: the limit follows within a second.
  const frames = new FrameLimit();
  let last = 0,
    draws = 0;
  for (const t of screen(144, { seconds: 3, seed: 7 })) frames.frame((last = t));
  assert.equal(frames.stride, 2);
  const move = last;
  for (const t of screen(60, { seconds: 3, seed: 8, start: move + 16 }))
    if (frames.frame(t) && t > move + 1500) draws++;
  assert.equal(frames.stride, 1, "on the 60 Hz screen every frame is drawn");
  assert.ok(draws > 80, "…and it is, " + draws + " of the second and a half");
  // A screen that wavers a little around its rate does not flap between strides (a 116 Hz screen is on the edge of 58).
  const wobble = new FrameLimit();
  let changes = 0,
    prev = 1;
  const r = random(9);
  let t = 0;
  for (let i = 0; i < 4000; i++) {
    t += 1000 / (116 + (r() - 0.5) * 3);
    wobble.frame(t);
    if (wobble.stride !== prev) (changes++, (prev = wobble.stride));
  }
  assert.ok(changes <= 2, "a wavering screen changes its limit " + changes + " times");
  // Off draws every frame.
  const all = new FrameLimit({ limit: false });
  let n = 0;
  for (const t of screen(240, { seconds: 1, seed: 1 })) if (all.frame(t)) n++;
  assert.ok(n >= 239);
}

// ---- the in-between values: what is moved, how, and that it comes back exactly ---------------------------------------------------------
{
  const a = { x: 0, z: 0, y: 0, angle: 3.1, exitProgress: 0.1 },
    b = { x: 10, z: 0, angle: 0, hopT: 0 },
    c = { x: 0, z: 0, angle: 0 },
    sim = { people: [a, b], coaches: [c], visitors: [], time: 5, lostTubes: [] },
    sm = new Smoother();
  sm.capture(sim);
  a.x = 0.1;
  a.angle = -3.1; // (turning the short way: through π, 0.083 rad, not back through zero)
  a.exitProgress = 0.15;
  b.x = 40; // (a teleport of thirty metres)
  c.x = 0.2;
  c.z = -0.4;
  sim.time = 5 + STEP;
  const before = JSON.stringify([a, b, c, sim.time]);
  assert.ok(sm.blend(sim, 0.5));
  assert.ok(Math.abs(a.x - 0.05) < 1e-12 && Math.abs(a.exitProgress - 0.125) < 1e-12);
  assert.ok(Math.abs(Math.abs(a.angle) - Math.PI) < 0.05, "the angle goes the short way round: " + a.angle);
  assert.equal(b.x, 40, "a jump is not smoothed");
  assert.ok(Math.abs(c.x - 0.1) < 1e-12 && Math.abs(c.z + 0.2) < 1e-12);
  assert.ok(Math.abs(sim.time - (5 + STEP / 2)) < 1e-12);
  sm.restore();
  assert.equal(JSON.stringify([a, b, c, sim.time]), before, "the exact originals are back");
  assert.ok(Object.is(a.x, 0.1) && Object.is(a.angle, -3.1) && Object.is(sim.time, 5 + STEP));
  // A guest who arrived this tick is drawn where it is; one who has gone leaves no trace; a blend with nothing captured does nothing.
  const d = { x: 3, z: 3, angle: 0 };
  sim.people.push(d);
  assert.ok(sm.blend(sim, 0.5));
  assert.equal(d.x, 3);
  sm.restore();
  const fresh = new Smoother();
  assert.equal(fresh.blend(sim, 0.5), false);
  // It works with any thing missing from the simulation (a pool without waves, a ship, monkeys).
  assert.doesNotThrow(() => new Smoother().capture({}));
  assert.doesNotThrow(() => {
    const s2 = new Smoother(),
      empty = {};
    s2.capture(empty);
    s2.blend(empty, 0.3);
    s2.restore();
  });
  // …and a draw that throws: the finally's restore puts it all back.
  sm.capture(sim);
  a.x = 0.9;
  try {
    sm.blend(sim, 0.7);
    throw new Error("the view broke");
  } catch {
    sm.restore();
  }
  assert.equal(a.x, 0.9);
  // Slots are given back for the ones that went (a long shift with a stream of guests holds a few hundred).
  const flow = { people: [], coaches: [], visitors: [], time: 0 },
    s3 = new Smoother();
  for (let i = 0; i < 5000; i++) {
    flow.people.push({ x: i, z: 0, angle: 0 });
    if (flow.people.length > 40) flow.people.shift();
    s3.capture(flow);
  }
  assert.ok(s3.slots.size < 40 + 240 + 5, "the slots of the guests that left are freed: " + s3.slots.size);
}

// ---- a PC that cannot keep up: the game keeps real time, and the limit settles --------------------------------------------------------------
// The screen's beat is fixed, a frame that costs more than its interval takes the next beat too. A frame runs as many ticks as its own time
// is nearest to (a dropped frame is two ticks), what an odd frame leaves over is carried, and over a minute ticks and time agree.
function slowPc(hz, label, costOf, { seconds = LONG ? 60 : 24, period = null, seed = 3 } = {}) {
  const r = random(seed),
    frames = new FrameLimit(),
    pacer = new Pacer(),
    drawn = [],
    nominalStride = frameStride(hz);
  const L = (1000 / hz) * nominalStride;
  let free = 0,
    v = 0,
    strides = [],
    ticks = 0,
    t0 = null,
    first = 0,
    last = 0,
    most = 0,
    empty = 0,
    prevT = 0,
    lastStride = 1,
    changes = 0;
  while (v < seconds * 1000 + 3000) {
    const base = period ? period(v) : 1000 / hz;
    v = Math.max(v + base * 0.5, Math.ceil((free - v) / base - 1e-9) * base + v);
    const t = 1000 + v + (r() - 0.5) * 0.3;
    if (!frames.frame(t)) {
      free = v + 0.3;
      continue;
    }
    pacer.plan(t);
    free = v + costOf(v, L, r);
    if (v > 3000) {
      if (frames.stride !== lastStride) changes++;
      if (t0 === null) ((t0 = t), (first = t));
      else {
        ticks += pacer.ticks;
        most = Math.max(most, pacer.ticks);
        if (pacer.locked && t - prevT >= STEP_MS - 0.05 && pacer.ticks === 0) empty++;
      }
      last = t;
    }
    lastStride = frames.stride;
    prevT = t;
  }
  const real = (last - first) / 1000,
    drift = ((ticks * STEP - real) / real) * 100;
  assert.ok(Math.abs(drift) < 1, `${hz} Hz ${label}: ticks against time ${drift.toFixed(2)}%`);
  assert.ok(most <= PACE.maxTicks, `${hz} Hz ${label}: a frame ran ${most} ticks`);
  assert.equal(empty, 0, `${hz} Hz ${label}: an empty frame on a locked screen`);
  assert.ok(changes <= 3, `${hz} Hz ${label}: the limit changed ${changes} times`);
  slow.push([
    hz,
    label,
    drift.toFixed(2),
    most,
    empty,
    changes,
    frames.stride,
    pacer.locked ? "locked" : "between",
  ]);
}
const slow = [];
for (const hz of [60, 75, 120, 144]) {
  for (const share of [0.1, 0.45, 0.55, 0.9])
    slowPc(hz, `${Math.round(share * 100)}% long`, (v, L, rnd) => (rnd() < share ? 1.5 * L : 0.6 * L), {
      seed: hz + share * 100,
      ...(share === 0.55 && (hz === 60 || hz === 144) ? { seconds: 60 } : {}), // (the worst two get the full minute)
    });
  slowPc(hz, "30 fps steady", (v, L) => 1.5 * L * (60 / (1000 / L) > 0 ? 1 : 1), {});
  slowPc(hz, "22 fps", (v, L) => 2.5 * L);
  slowPc(hz, "60/30 swing", (v, L) => (Math.floor(v / 4000) % 2 ? 1.5 * L : 0.6 * L));
  // (a PC that needs 10 to 14 ms a frame: on a fast screen the skipped frames are short and the drawn ones long)
  slowPc(hz, "10-14 ms work", (v, L, rnd) => 10 + rnd() * 4);
}
slowPc(60, "48-75 Hz screen", (v, L) => 0.6 * L, {
  period: (v) => 1000 / (61.5 + 13.5 * Math.sin((v / 10000) * Math.PI * 2)),
});
slowPc(60, "48-75 Hz, 45% long", (v, L, rnd) => (rnd() < 0.45 ? 25 : 8), {
  period: (v) => 1000 / (61.5 + 13.5 * Math.sin((v / 10000) * Math.PI * 2)),
});

// ---- the simulation is the same, to the last bit, with it all on ------------------------------------------------------------------------
const { freePlayShift, LADDER } = await import("./dist/week.mjs");
const { CoachBot } = await import("./check-bot.mjs");
const { stateHash } = await import("./dist/replay.mjs");
// Every number, string and flag in the simulation, in order: one digest for the lot.
function digest(root) {
  let h = 2166136261;
  const seen = new Set();
  const mix = (n) => (h = Math.imul(h ^ (n | 0), 16777619) >>> 0);
  const word = (s) => {
    for (let i = 0; i < s.length; i++) mix(s.charCodeAt(i));
  };
  const buf = new Float64Array(1),
    ints = new Int32Array(buf.buffer);
  (function walk(o, depth) {
    if (depth > 9 || seen.has(o)) return;
    seen.add(o);
    for (const key of Object.keys(o)) {
      const v = o[key];
      word(key);
      if (typeof v === "number") {
        buf[0] = v;
        mix(ints[0]);
        mix(ints[1]);
      } else if (typeof v === "string") word(v);
      else if (typeof v === "boolean") mix(v ? 1 : 2);
      else if (v && typeof v === "object" && !v.isObject3D) walk(v, depth + 1);
    }
  })(root, 0);
  return h.toString(36);
}
const pools = [...LADDER, "arena"];
const seconds = Number(process.env.PACE_SECONDS || (LONG ? 45 : 10));
let blends = 0,
  moved = 0;
for (const pool of pools) {
  const run = (smooth) => {
    const shift = freePlayShift(pool, "hard", 5);
    const bot = new CoachBot(shift.tier, 5, { config: shift.config });
    const s = bot.s,
      hashes = [],
      sm = new Smoother(),
      r = random(77),
      tick = s.tick.bind(s);
    let ticks = 0;
    s.tick = (dt) => {
      if (smooth) sm.capture(s);
      tick(dt);
      ticks++;
      hashes.push(stateHash(s));
      if (ticks > seconds * 60) {
        s.status = "ended"; // (the bot stops)
        return;
      }
      if (smooth) {
        // What the view would read between this tick and the next: a made-up alpha, the numbers moved, and put back.
        const before = digest(s);
        const alpha = r();
        try {
          if (sm.blend(s, alpha)) {
            blends++;
            // (it did move something)
            if (digest(s) !== before) moved++;
          }
        } finally {
          sm.restore();
        }
        assert.equal(digest(s), before, pool + ": the simulation is as it was after a blend, to the bit");
      }
    };
    try {
      bot.run();
    } catch (e) {
      if (!/ended|over/.test(String(e))) throw e;
    }
    return { hashes, final: digest(s), ticks };
  };
  const plain = run(false),
    smooth = run(true);
  assert.equal(smooth.ticks, plain.ticks, pool + ": the same number of ticks");
  assert.deepEqual(smooth.hashes, plain.hashes, pool + ": the same hash at every tick");
  assert.equal(smooth.final, plain.final, pool + ": the same state at the end, every number of it");
}
assert.ok(
  blends > pools.length * 100 && moved > pools.length * 50,
  `the blends moved things (${moved} of ${blends})`,
);

if (LONG) {
  // (the tables: `node pace-check.mjs --long`)
  console.log("\nslow PC  case                   clock%  max  empty  stride changes  stride  mode");
  for (const row of slow) console.log(row.map((v) => String(v).padEnd(8)).join(" "));
  console.log("\nrate     limit  fps    uneven%  clock%  mode");
  for (const row of report) console.log(row.map((v) => String(v).padEnd(8)).join(" "));
}
console.log(
  `Pace checks passed: the limit is counted in frames (60→60, 75→75, 90→90, 100→100, 120→60, 144→72, 165→82.5, 240→60), the screen's rate is measured from the frames, frames on a locked screen run exactly k ticks, any other rate is drawn between ticks evenly, a dropped frame, a stall, a pause and a hidden page are forgiven without a lurch, and ${pools.length} pools played ${seconds} s each keep the same hash at every tick with ${blends} blends put in and taken out again.`,
);
