// Scans many seeds of many pools cheaply in Node (about 0.7 s a shift) and ranks the moments worth rendering.
//   node scan.mjs --pools club,cruise --seeds 1-40 [--level hard] [--force "leak@20"] [--man carl] [--out scan.json] [--top 5]
// A moment is an event (by `KINDS`: what it is called, a weight, and an optional test) at a tick of a recorded shift; the ranking
// is by weight, then by how much else is happening in the 3 s round it (incidents, saves, splashes: "busy"), then by how
// early it is (a clip wants room before it). Each result names the run to film: `node bot-run.mjs --pool P --seed S [--force …]`.
import { writeFileSync } from "node:fs";
import { playShift } from "./bot-run.mjs";
export const KINDS = {
  cannonball: { w: 9, test: (e) => e.type === "cannonball" },
  carl: { w: 8, test: (e) => e.type === "carl-windup" },
  dog: { w: 6, test: (e) => e.type === "chaos" && e.kind === "dog" },
  "dog-fins": { w: 8, test: (e) => e.type === "dog-steal" },
  karen: { w: 7, test: (e) => e.type === "karen-arrive" },
  swell: { w: 9, test: (e) => e.type === "swell-warning" || e.type === "loungers-slide" },
  shark: { w: 9, test: (e) => e.type === "incident" && e.kind === "shark" },
  leak: { w: 9, test: (e) => e.type === "incident" && e.kind === "leak" },
  monkey: { w: 8, test: (e) => e.type === "monkey-in" },
  tray: { w: 6, test: (e) => e.type === "serve" || e.type === "tray" },
  selfie: { w: 6, test: (e) => e.type === "incident" && (e.kind === "selfie" || e.kind === "influencer") },
  dive: { w: 8, test: (e) => e.type === "dive-splash" },
  "dive-top": { w: 9, test: (e) => e.type === "dive-splash" && e.h === 2 },
  blackout: { w: 9, test: (e) => e.type === "blackout" },
  spill: { w: 7, test: (e) => e.type === "spill" },
  monster: { w: 8, test: (e) => e.type === "monster-warning" },
  "wave-hit-big": { w: 5, test: (e) => e.type === "wave-hit" && e.kind === "big" },
  massage: { w: 5, test: (e) => e.type === "massage-lie" },
  vip: { w: 3, test: (e) => e.type === "vip" },
  "fell-in": { w: 6, test: (e) => e.type === "fell-in" || e.type === "overboard" },
  slip: { w: 4, test: (e) => e.type === "coach-slip" },
  poo: { w: 6, test: (e) => e.type === "incident" && e.kind === "stomach" },
  fish: { w: 6, test: (e) => e.type === "chaos" && e.kind === "fish" },
  // any busy moment: a guest sent somewhere (the crowd is what counts)
  crowd: { w: 3, test: (e) => e.type === "assigned" },
  // the heart of the game: a line waiting, the coach by it (trace 7 = queued guests, 8 = the nearest one)
  line: { w: 4, test: (e) => e.type === "select", line: true },
  "monster-break": { w: 9, test: (e) => e.type === "wave-break" && e.kind === "monster" },
  rescue: { w: 6, test: (e) => e.type === "rescue-start" || e.type === "cramp" },
};
const arg = (n, d) => (process.argv.includes("--" + n) ? process.argv[process.argv.indexOf("--" + n) + 1] : d);
export function scanOne(pool, seed, levelId = "hard", force = null, man = null, clear = 0, line = 0) {
  const r = playShift({ pool, levelId, seed, force, man, clear, line });
  const ev = r.events.filter(([, e]) => !e.n || e.type === "splash" || e.type === "select");
  const out = [];
  for (const [tick, e] of ev)
    for (const [name, k] of Object.entries(KINDS))
      if (k.test(e)) {
        const busy = ev.filter(([t, f]) => Math.abs(t - tick) < 180 && ["incident", "save", "chaos", "splash"].includes(f.type)).length;
        const tr = r.trace.find((q) => q[0] >= tick) || r.trace[r.trace.length - 1];
        const near = Number.isFinite(e.x) && tr ? +Math.hypot(tr[1] - e.x, tr[2] - e.z).toFixed(1) : null;
        // (the dog with the fins: how close the coach gets behind it in the 3 s after the theft)
        let near2 = null, at2 = tick;
        if (name === "dog-fins")
          for (const q of r.trace) if (q[0] >= tick && q[0] <= tick + 180) { const d = q[3].find((v) => v[0] === "dog"); if (d) { const dist = Math.hypot(q[1] - d[1], q[2] - d[2]); if (near2 === null || dist < near2) { near2 = dist; at2 = q[0]; } } }
        const cluster = name.startsWith("dive") ? ev.filter(([t2, f]) => f.type === "dive-splash" && Math.abs(t2 - tick) < 75).length : 0;
        out.push({ pool, seed, tick: at2, t: +(at2 / 60).toFixed(2), kind: name, type: e.type, w: k.w, busy, near: near2 !== null ? +near2.toFixed(1) : near, crowd: tr ? tr[4] : 0, queue: tr ? tr[7] : 0, qnear: tr ? tr[8] : 99, cluster, x: e.x, z: e.z });
      }
  return out;
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const pools = arg("pools", "club").split(",");
  const [a, b] = arg("seeds", "1-20").split("-").map(Number);
  const force = arg("force", null);
  const all = [];
  for (const pool of pools) for (let seed = a; seed <= (b || a); seed++) all.push(...scanOne(pool, seed, arg("level", "hard"), force, arg("man", null), Number(arg("clear", 0)), Number(arg("line", 0))));
  // (weight first, then busy, then how near the coach stands to it: the camera follows the coach, so a near moment fills the picture)
  const score = (m) => (m.kind === "line" ? Math.min(m.queue, 8) * 10 - m.qnear * 2 + m.crowd * 3 : 0) + m.w * 10 + Math.min(m.busy, 12) + Math.min(m.crowd, 18) * 3 + (m.cluster || 0) * 8 - (m.near ?? 8) * 3;
  all.sort((x, y) => score(y) - score(x));
  writeFileSync(arg("out", "scan.json"), JSON.stringify(all));
  const top = Number(arg("top", 4)),
    seen = {};
  for (const m of all) {
    const key = m.pool + ":" + m.kind;
    seen[key] = (seen[key] || 0) + 1;
    if (seen[key] <= top) console.log(key.padEnd(24), "seed", String(m.seed).padEnd(4), "t", String(m.t).padEnd(7), "busy", String(m.busy).padEnd(3), "near", String(m.near).padEnd(5), "crowd", m.crowd, m.cluster ? "cluster " + m.cluster : "", m.kind === "line" ? "queue " + m.queue + " qnear " + m.qnear : "", m.type);
  }
}
