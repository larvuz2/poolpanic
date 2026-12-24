// Flashing lights (24 December 2026, a safety matter): nothing in the game may flash more than three times in any one second over a large part of
// the screen. This plays a whole power cut through the view's own light code (scene/incident-view.mjs `lightLevel` and `syncOutage`, with a
// stand-in for the scene) at 60 Hz: seven seconds of failing lights, a blackout of half a minute with lightning, then the power coming back. It
// counts, in every one-second window, the opposite changes of 10% of the brightest light or more (a flash is a pair of them: three flashes are
// six changes), with and without Reduce motion; and it asserts that Reduce motion never flashes at all and that the whole thing is the view's: the
// simulation's own outage is not touched by a bit.
import assert from "node:assert/strict";
import { IncidentView } from "./dist/scene/incident-view.mjs";
import { flickerLevel, flickerTicks, lightningLevel, SLOT, JITTER } from "./dist/flicker.mjs";
import { readFileSync } from "node:fs";

const HZ = 60,
  MAX_LIGHT = 1.35, // the strongest the scene's lights are driven (syncOutage: Math.min(1.35, k))
  THRESHOLD = 0.1;

// A stand-in for the world, enough for syncOutage to run.
const light = () => ({
  intensity: 1,
  color: {
    setScalar() {},
    copy() {
      return this;
    },
    multiplyScalar() {
      return this;
    },
  },
});
function make(calm) {
  const w = {
    reducedMotion: { matches: calm },
    sky: { flash: 0 },
    baseLight: { hemi: 1, sun: 1, fill: 1, env: 1 },
    hemi: light(),
    sun: light(),
    fill: light(),
    emergency: light(),
    scene: { environmentIntensity: 1 },
    windowGlass: [],
    dimmers: [],
    ambience: {},
  };
  const view = Object.create(IncidentView.prototype);
  Object.assign(view, {
    w,
    flash: 0,
    strikeAge: null,
    nextLightning: 3,
    light: 1,
    struck: false,
    flashlight: {
      intensity: 0,
      position: { set() {} },
      target: { position: { set() {} }, updateMatrixWorld() {} },
    },
  });
  return view;
}

// The brightness the lights give at each frame of a whole power cut. The breaker is never reset here: the worst case is the longest one.
function playOutage(calm, { flickerSeconds = 7, darkSeconds = 30 } = {}) {
  const view = make(calm),
    sim = {
      outage: null,
      coaches: [{ carry: null }],
      coach: { carry: null, angle: 0, x: 0, z: 0 },
      flashlight: { state: "rack" },
    },
    dt = 1 / HZ,
    out = [],
    ticks = [];
  sim.outage = { stage: "flicker", t: flickerSeconds, elapsed: 0, dark: 0 };
  let time = 0;
  const frame = () => {
    view.lightLevel(sim, time);
    view.syncOutage(sim, time, dt);
    out.push(Math.min(MAX_LIGHT, view.light));
    time += dt;
  };
  // (the simulation's own clocks, as incidents/outage.mjs keeps them)
  while (sim.outage.t > 0) {
    sim.outage.t -= dt;
    sim.outage.elapsed += dt;
    frame();
  }
  sim.outage = { stage: "dark", t: 0, elapsed: flickerSeconds, dark: 0 };
  for (let i = 0; i < darkSeconds * HZ; i++) {
    sim.outage.dark += dt;
    frame();
  }
  sim.outage = { stage: "restored", t: 1.2, elapsed: 0, dark: 0 };
  while (sim.outage.t > 0) {
    sim.outage.t -= dt;
    frame();
  }
  // a calm second after it
  sim.outage = null;
  for (let i = 0; i < 2 * HZ; i++) frame();
  return { signal: out, ticks };
}

// Opposite changes: the turning points of the signal, and every monotone run between two of them of 10% (of the brightest) or more is one change.
// Returns the frame at which each change ends.
function changes(signal) {
  const ends = [];
  let start = signal[0],
    direction = 0,
    last = signal[0];
  for (let i = 1; i < signal.length; i++) {
    const v = signal[i];
    if (Math.abs(v - last) < 1e-9) continue;
    const d = Math.sign(v - last);
    if (direction && d !== direction) {
      if (Math.abs(last - start) / MAX_LIGHT >= THRESHOLD) ends.push(i - 1);
      start = last;
    }
    direction = d;
    last = v;
  }
  if (Math.abs(last - start) / MAX_LIGHT >= THRESHOLD) ends.push(signal.length - 1);
  return ends;
}
// The most flashes (changes / 2) any window of one second holds.
function worstSecond(signal) {
  const ends = changes(signal);
  let worst = 0;
  for (let from = 0; from + HZ <= signal.length; from++) {
    const n = ends.filter((e) => e >= from && e < from + HZ).length;
    worst = Math.max(worst, n / 2);
  }
  return { worst, changes: ends.length };
}

const normal = playOutage(false),
  calm = playOutage(true);
const a = worstSecond(normal.signal),
  b = worstSecond(calm.signal);
console.log(
  `power cut, normal: ${a.changes} changes in ${(normal.signal.length / HZ).toFixed(1)} s, at most ${a.worst} flashes in any second`,
);
console.log(`power cut, Reduce motion: ${b.changes} changes, at most ${b.worst} flashes in any second`);
assert.ok(a.worst <= 2.5, "No more than two and a half flashes in any second (" + a.worst + ")");
assert.ok(a.worst <= 3);
assert.ok(a.changes > 6, "The failing lights still flicker: " + a.changes + " changes");
assert.ok(b.worst <= 0.5, "With Reduce motion the lights fade: no flashing (" + b.worst + ")");

// The old flicker, for the record: it re-rolled eleven times a second.
{
  const hash = (n) => {
    const s = Math.sin(n * 127.1) * 43758.5453;
    return s - Math.floor(s);
  };
  const old = [];
  for (let i = 0; i < 7 * HZ; i++) {
    const beat = Math.floor((i / HZ) * 11);
    old.push(
      Math.min(MAX_LIGHT, hash(beat) < 0.3 + (1 - i / HZ / 7) * 0.4 ? 0.28 + hash(beat + 7) * 0.3 : 1),
    );
  }
  const o = worstSecond(old);
  console.log(`(the old flicker: at most ${o.worst} flashes in a second)`);
  assert.ok(o.worst > 3, "The old flicker was over the limit, so this check would have caught it");
}

// The flicker's own rules: dips always 0.48 s apart or more, and slow fades are smooth.
{
  for (const severity of [0, 0.5, 1]) {
    const dips = flickerTicks(0, 120, severity);
    for (let i = 1; i < dips.length; i++)
      assert.ok(
        dips[i] - dips[i - 1] >= SLOT - JITTER - 1e-9,
        "Dips are " + (SLOT - JITTER) + " s apart or more",
      );
    assert.ok(dips.length > 20, "It is a flicker, not a single stutter");
  }
  assert.ok(flickerTicks(0, 1)[0] < 0.2, "The first stutter comes at once, and the sound with it");
  // every tick of the sound is a moment the light really drops
  for (const at of flickerTicks(0, 20, 0.5)) assert.ok(flickerLevel(at + 0.01, 0.5) < 0.6);
  let jump = 0;
  for (let t = 0; t < 20; t += 1 / HZ)
    jump = Math.max(jump, Math.abs(flickerLevel(t + 1 / HZ, 1, true) - flickerLevel(t, 1, true)));
  assert.ok(jump < 0.02, "Reduce motion's fade is slow: " + jump);
  // a strike: the normal flash fades in a quarter of a second; Reduce motion's is a third as bright and takes seconds
  assert.equal(lightningLevel(0), 1);
  assert.equal(lightningLevel(0.3), 0);
  assert.ok(
    lightningLevel(1.2, true) <= 0.33 && lightningLevel(1.2, true) > 0.2 && lightningLevel(2.5, true) === 0,
  );
}

// The power cut does not change the simulation: the view reads `sim.outage` and never writes it.
{
  const src = readFileSync("dist/flicker.mjs", "utf8");
  assert.ok(!/sim\./.test(src.replace(/\/\/.*$/gm, "")), "flicker.mjs never touches the simulation");
  const view = readFileSync("dist/scene/incident-view.mjs", "utf8");
  const body = view.slice(view.indexOf("lightLevel(sim, time)"), view.indexOf("syncFish(sim, time)"));
  assert.ok(
    !/sim\.(outage|score|time)\s*(=|\+=|-=)[^=]/.test(body),
    "The light code does not write the simulation",
  );
}

// The other sources of flashing, read from the code: the wave pool's alarm, the intro cinematic's cuts and the camera's shake all follow Reduce motion.
{
  const wave = readFileSync("dist/scene/wave.mjs", "utf8");
  assert.equal(
    (wave.match(/reducedMotion\?\.matches/g) || []).length >= 3,
    true,
    "The wave pool's lamps are steady with Reduce motion",
  );
  const app = readFileSync("dist/app.mjs", "utf8");
  assert.ok(
    app.includes("world.reducedMotion = reducedMotion"),
    "The scene follows the Settings' Reduce motion, not only the system's",
  );
  const css = readFileSync("dist/style.css", "utf8");
  assert.ok(
    /body\.calm \.cine-card\.on,\s*body\.calm \.cine-flash\.on/.test(css),
    "The intro cinematic's white cut is gone with Reduce motion",
  );
  const html = readFileSync("dist/index.html", "utf8");
  assert.ok(html.includes("Calmer lights and camera"), "Settings says what Reduce motion does");
}
console.log(
  "Flash checks passed: the power cut never flashes more than 2.5 times in a second, and not at all with Reduce motion.",
);
