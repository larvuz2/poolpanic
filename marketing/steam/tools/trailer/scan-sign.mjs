// scan-sign.mjs POOL SEEDS FROM-TO X Z [RADIUS]: finds shifts where the coach crosses a spot (the painted NO RUNNING at Splash Park, x 0, z 10.65) at a run.
import { pathToFileURL, fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const imp = (p) => import(pathToFileURL(resolve(ROOT, p)).href);
const { playShift } = await import("../capture/bot-run.mjs");
const { simFromRecord } = await imp("dist/highlight.mjs");
const { apply } = await imp("dist/replay.mjs");
const { applyHacks } = await import("../capture/bot-run.mjs");
const [pool, seeds, X, Z, R = 1.3] = process.argv.slice(2);
const [a, b] = seeds.split("-").map(Number);
for (let seed = a; seed <= b; seed++) {
  const r = playShift({ pool, levelId: "hard", seed });
  const s = simFromRecord(r.record);
  s.start({ countdown: true });
  let next = 0, px = null, pz = null, hit = [];
  for (let t = 0; t < r.record.ticks; t++) {
    applyHacks(s, r.record.hacks);
    while (next < r.record.inputs.length && r.record.inputs[next][0] <= t) apply(s, r.record.inputs[next++], r.record);
    s.tick(1 / 60);
    s.events.length = 0;
    const c = s.coach;
    if (px !== null) {
      const sp = Math.hypot(c.x - px, c.z - pz) * 60;
      if (Math.hypot(c.x - Number(X), c.z - Number(Z)) < Number(R) && sp > 3.2) hit.push([t, sp]);
    }
    px = c.x; pz = c.z;
  }
  if (hit.length) console.log("seed", seed, "n", hit.length, "first t", (hit[0][0] / 60).toFixed(1), "last", (hit[hit.length - 1][0] / 60).toFixed(1), "speed", hit[0][1].toFixed(1));
}
