// The final arrivals measurement (24 December 2026): every incident and arrival the game has, in two pools or more, the old game (queue.base) against the finished one
// (queue.patchRef), drawing left out (--nodraw) so the times are the game's own work, five seeds each with the two trees alternating. Writes queue.json's jobs.
//   node tools/perf/gen-final.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const HERE = dirname(fileURLToPath(import.meta.url));
const q = JSON.parse(readFileSync(join(HERE, "queue.json"), "utf8"));
delete q.mac;
q.defaults = {
  level: "hard",
  seed: 11,
  hz: 60,
  size: "320x180",
  quality: "low",
  settle: 4,
  nodraw: true,
  repeats: 5,
};
const cases = [];
// an incident forced at 12 s, played from 10 to 26 s (the crowd is on deck by then); `edit` ones are hand-made moments (record-core.mjs EDITS)
const inc = (kind, pool, extra = {}) =>
  cases.push({
    id: `${pool}-${extra.man || kind}`,
    cost: 1,
    pool,
    force: `${kind}@12`,
    from: 10,
    to: 26,
    ff: true,
    ...extra,
  });
for (const pool of ["club", "arena"]) {
  for (const k of ["cramp", "dog", "fish", "carl", "outage", "karen", "poo", "wee"]) inc(k, pool);
  inc("carl", pool, { man: "leopard" });
}
for (const pool of ["lagoon", "arena"]) inc("massage", pool);
for (const pool of ["wave", "arena"]) inc("influencer", pool);
inc("shark", "beach");
cases.push({ id: "aquatic-leak", cost: 2, pool: "aquatic", force: "leak@12", from: 10, to: 44, ff: true });
inc("monkey", "onsen");
inc("monkeys3", "onsen");
inc("selfie", "roof");
// the director's own shifts: guests, VIPs, golden guests, tummy aches (early), the big moment and the last call (late)
for (const pool of ["club", "arena", "onsen", "roof"])
  cases.push({ id: `${pool}-early`, cost: 3, pool, from: 4, to: 40, ff: true });
for (const pool of ["club", "arena", "wave"])
  cases.push({ id: `${pool}-late`, cost: 4, pool, from: 84, to: 137, ff: true });
// 20 jobs, the cases dealt out by cost so that the jobs take about the same
const N = 19;
const jobs = Array.from({ length: N }, (_, i) => ({
  id: `j${String(i + 1).padStart(2, "0")}`,
  cases: [],
  cost: 0,
}));
for (const c of cases.sort((a, b) => b.cost - a.cost)) {
  const j = jobs.reduce((m, x) => (x.cost < m.cost ? x : m), jobs[0]);
  j.cases.push(c);
  j.cost += c.cost;
}
// the control: the same tree five times with the same seed, to say how much an arrival frame's time repeats
const control = {
  id: "control",
  runs: Array(5).fill("base"),
  cases: [
    {
      id: "control-club-dog",
      pool: "club",
      force: "dog@12",
      from: 10,
      to: 26,
      ff: true,
      repeats: 0,
      seed: 11,
    },
    {
      id: "control-arena-dog",
      pool: "arena",
      force: "dog@12",
      from: 10,
      to: 26,
      ff: true,
      repeats: 0,
      seed: 11,
    },
  ],
};
q.jobs = [...jobs.map(({ cost, ...j }) => ({ ...j, cases: j.cases.map(({ cost, ...c }) => c) })), control];
writeFileSync(join(HERE, "queue.json"), JSON.stringify(q, null, 2) + "\n");
console.log(q.jobs.map((j) => `${j.id}: ${j.cases.map((c) => c.id).join(" ")}`).join("\n"));
