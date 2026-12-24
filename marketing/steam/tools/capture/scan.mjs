// Scans many seeds of many pools cheaply in Node (about 0.7 s a shift) and ranks the moments worth rendering.
//   node scan.mjs --pools club,cruise --seeds 1-40 [--level hard] [--force "leak@20"] [--out scan.json] [--top 5]
// A moment is an event (by `KINDS`: what it is called, a weight, and an optional test) at a tick of a recorded shift; the ranking
// is by weight, then by how much else is happening in the 3 s round it (incidents, saves, splashes: "busy"), then by how
// early it is (a clip wants room before it). Each result names the run to film: `node bot-run.mjs --pool P --seed S [--force …]`.
import { writeFileSync } from "node:fs";
import { playShift } from "./bot-run.mjs";
export const KINDS = {
  cannonball: { w: 9, test: (e) => e.type === "cannonball" },
  carl: { w: 8, test: (e) => e.type === "chaos" && e.kind === "carl" },
  dog: { w: 6, test: (e) => e.type === "chaos" && e.kind === "dog" },
  "dog-fins": { w: 8, test: (e) => e.type === "dog-fins" || e.type === "dog-takes" },
  karen: { w: 7, test: (e) => e.type === "incident" && e.kind === "karen" },
  swell: { w: 9, test: (e) => e.type === "swell-warning" || e.type === "loungers-slide" },
  shark: { w: 9, test: (e) => e.type === "incident" && e.kind === "shark" },
  leak: { w: 9, test: (e) => e.type === "incident" && e.kind === "leak" },
  monkey: { w: 8, test: (e) => e.type === "monkey-in" },
  tray: { w: 6, test: (e) => e.type === "serve" || e.type === "tray" },
  selfie: { w: 6, test: (e) => e.type === "incident" && (e.kind === "selfie" || e.kind === "influencer") },
  dive: { w: 8, test: (e) => e.type === "dive-splash" },
  "dive-top": { w: 9, test: (e) => e.type === "dive-splash" && e.h === 2 },
  blackout: { w: 9, test: (e) => e.type === "incident" && e.kind === "blackout" },
  spill: { w: 7, test: (e) => e.type === "spill" },
  monster: { w: 8, test: (e) => e.type === "monster-warning" },
  "wave-hit-big": { w: 5, test: (e) => e.type === "wave-hit" && e.kind === "big" },
  massage: { w: 5, test: (e) => e.type === "massage-lie" },
  vip: { w: 3, test: (e) => e.type === "vip" },
  "fell-in": { w: 6, test: (e) => e.type === "fell-in" || e.type === "overboard" },
  slip: { w: 4, test: (e) => e.type === "coach-slip" },
  poo: { w: 6, test: (e) => e.type === "incident" && e.kind === "stomach" },
  fish: { w: 6, test: (e) => e.type === "chaos" && e.kind === "fish" },
};
const arg = (n, d) => (process.argv.includes("--" + n) ? process.argv[process.argv.indexOf("--" + n) + 1] : d);
export function scanOne(pool, seed, levelId = "hard", force = null) {
  const r = playShift({ pool, levelId, seed, force });
  const ev = r.events.filter(([, e]) => !e.n || e.type === "splash");
  const out = [];
  for (const [tick, e] of ev)
    for (const [name, k] of Object.entries(KINDS))
      if (k.test(e)) {
        const busy = ev.filter(([t, f]) => Math.abs(t - tick) < 180 && ["incident", "save", "chaos", "splash"].includes(f.type)).length;
        out.push({ pool, seed, tick, t: +(tick / 60).toFixed(2), kind: name, type: e.type, w: k.w, busy, x: e.x, z: e.z });
      }
  return out;
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const pools = arg("pools", "club").split(",");
  const [a, b] = arg("seeds", "1-20").split("-").map(Number);
  const force = arg("force", null);
  const all = [];
  for (const pool of pools) for (let seed = a; seed <= (b || a); seed++) all.push(...scanOne(pool, seed, arg("level", "hard"), force));
  all.sort((x, y) => y.w - x.w || y.busy - x.busy || x.t - y.t);
  writeFileSync(arg("out", "scan.json"), JSON.stringify(all));
  const top = Number(arg("top", 4)),
    seen = {};
  for (const m of all) {
    const key = m.pool + ":" + m.kind;
    seen[key] = (seen[key] || 0) + 1;
    if (seen[key] <= top) console.log(key.padEnd(24), "seed", String(m.seed).padEnd(4), "t", String(m.t).padEnd(7), "busy", m.busy, m.type);
  }
}
