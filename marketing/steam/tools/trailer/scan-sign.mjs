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
      if (Math.abs(c.x - Number(X)) < 3.2 && Math.abs(c.z - Number(Z)) < Number(R) && sp > 3.2) hit.push([t, sp, c.x]);
    }
    px = c.x; pz = c.z;
  }
  // runs: consecutive ticks
  const segs = []; for (const h of hit) { const l = segs[segs.length - 1]; if (l && h[0] - l.e <= 3) { l.e = h[0]; l.x1 = h[2]; } else segs.push({ s: h[0], e: h[0], x0: h[2], x1: h[2] }); }
  const good = segs.filter((g) => g.e - g.s >= 30).map((g) => `${(g.s / 60).toFixed(1)}-${(g.e / 60).toFixed(1)} x ${g.x0.toFixed(1)}→${g.x1.toFixed(1)}`);
  if (good.length) console.log("seed", seed, good.slice(0, 4).join(" | "));
}
