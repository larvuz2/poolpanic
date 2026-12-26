// The snow monkey's walk (24 December 2026, the creator: a monkey's frame was six times the usual, 12 ms of it its path): the planner
// is faster and gives the very same walk. The old one (onsen-route-old.mjs) and the new, side by side over random pairs of places: on the
// deck, in the water, on the steps, on the rim, equal points, off the terrace, the forest's edge and the places the game really asks
// about; equal paths, number for number. 3,000 pairs here; `--long` plays 30,000. Then the time one walk takes.
import assert from "node:assert/strict";
import * as NEW from "./dist/onsen-plan.mjs";
import * as OLD from "./onsen-route-old.mjs";

let seed = 12345;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const D = NEW.ONSEN.deck;
const spots = [];
for (const s of NEW.SPRINGS) {
  const st = NEW.springSteps(s);
  spots.push(st.deck, st.water, ...NEW.springSeats(s));
}
for (const f of NEW.ONSEN.forest) spots.push(f.from, f.to);
for (const b of NEW.BOULDERS) spots.push({ x: b.x + b.r + 0.2, z: b.z });
const place = () => {
  const k = rnd();
  if (k < 0.3) return spots[Math.floor(rnd() * spots.length)];
  if (k < 0.8) return { x: D.minX + rnd() * (D.maxX - D.minX), z: D.minZ + rnd() * (D.maxZ - D.minZ) };
  if (k < 0.9)
    return { x: D.minX - 3 + rnd() * (D.maxX - D.minX + 6), z: D.minZ - 4 + rnd() * (D.maxZ - D.minZ + 8) };
  const s = NEW.SPRINGS[Math.floor(rnd() * 4)];
  return NEW.springPoint(s, rnd() * 6.3, rnd() * 1.3);
};
const pairs = process.argv.includes("--long") ? 30000 : 3000;
let walls = 0;
for (let i = 0; i < pairs; i++) {
  const a = place(),
    b = rnd() < 0.05 ? { ...a } : place();
  const old = OLD.onsenRoute(a, b),
    now = NEW.onsenRoute(a, b);
  assert.deepEqual(now, old, `the same walk from (${a.x}, ${a.z}) to (${b.x}, ${b.z})`);
  if (old.length > 1) walls++;
  if (i % 7 === 0) assert.equal(NEW.clearLine(a, b, 0.3), OLD.clearLine(a, b, 0.3), "the same line");
  if (i % 11 === 0)
    assert.equal(NEW.clearLine(a, b, 0.9), OLD.clearLine(a, b, 0.9), "the same line, a wider walker");
}
assert.ok(walls > pairs / 10, "walks that bend were compared (" + walls + ")");

// The budget: a walk from the forest's edge to a spring's steps, asked fresh (a new place each time), costs a fraction of a millisecond.
// (this process's own time, the best of three rounds: a busy machine, a build's, must not fail it)
const spent = () => {
  const { user, system } = process.cpuUsage();
  return (user + system) / 1000;
};
const best = (round) => {
  let least = Infinity;
  for (let i = 0; i < 3; i++) {
    const t0 = spent(),
      n = round();
    least = Math.min(least, (spent() - t0) / n);
  }
  return least;
};
const ms = best(() => {
  let n = 0;
  for (const f of NEW.ONSEN.forest)
    for (let k = 0; k < 40; k++, n++)
      NEW.onsenRoute(
        { x: f.from.x + (f.to.x - f.from.x) * (k / 40), z: f.from.z + (f.to.z - f.from.z) * (k / 40) },
        NEW.springSteps(NEW.SPRINGS[k % 4]).deck,
      );
  return n;
});
const was = best(() => {
  for (let k = 0; k < 40; k++)
    OLD.onsenRoute({ x: 15.6, z: -13 + k * 0.6 }, NEW.springSteps(NEW.SPRINGS[k % 4]).deck);
  return 40;
});
assert.ok(ms < 1.5, `a walk costs ${ms.toFixed(2)} ms (it was ${was.toFixed(2)})`);
console.log(
  `Onsen route checks passed: ${pairs} pairs of places give the very same walk as the old planner (${walls} of them bend round something), a walk costs ${ms.toFixed(2)} ms against ${was.toFixed(2)}.`,
);
