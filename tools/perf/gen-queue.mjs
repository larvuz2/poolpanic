// Writes queue.json for a baseline: every pool x every incident it can have (one job a pool, the Mountain Hot Springs first), each forced at 12 s and
// played from 10 to 28 s, plus the director's own shift of the pool. `node tools/perf/gen-queue.mjs [--runs base,patch,patch,base]`
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const w = await import(join(ROOT, "dist/week.mjs"));
const A = process.argv.slice(2);
const compare = A.includes("--compare");
const runs = (A.includes("--runs") ? A[A.indexOf("--runs") + 1] : compare ? "base,patch" : "base").split(",");
const ALWAYS = ["cramp", "dog", "fish", "carl", "outage", "karen"];
const order = ["onsen", ...Object.keys(w.POOLS).filter((p) => p !== "onsen")];
const jobs = order.map((pool) => {
  const kinds = [
    ...ALWAYS,
    ...Object.keys(w.VENUE_INCIDENTS).filter((k) => {
      try {
        return w.VENUE_INCIDENTS[k].where(pool);
      } catch {
        return false;
      }
    }),
  ];
  if (pool === "onsen") kinds.unshift("monkey");
  if (compare) {
    // the light comparison: the director's own shift from 4 s, a forced dog from 8 s, and at the hot springs the monkey, the fish kid and Karen too
    const picks = pool === "onsen" ? ["monkey", "dog", "fish", "karen"] : ["dog"];
    const cs = [
      { id: `${pool}-natural`, pool, from: 4, to: 17, ff: true, settle: 3 },
      ...picks.map((k) => ({
        id: `${pool}-${k}`,
        pool,
        force: `${k}@10`,
        from: 8,
        to: 19,
        ff: true,
        settle: 3,
      })),
    ];
    return { id: pool, runs, cases: cs };
  }
  const cases = kinds.map((k) => ({
    id: `${pool}-${k}`,
    pool,
    force: `${k}@12`,
    from: 10,
    to: 28,
    ff: true,
  }));
  cases.push({ id: `${pool}-natural`, pool, from: 0, to: 45 });
  return { id: pool, runs, cases };
});
if (A.includes("--mac")) {
  // the real-card set (perf.yml, macos-15): a shift of 70 s at 1280 x 720 in real time with the incidents one after another
  const m = (id, pool, force) => ({
    id,
    runs: ["base", "patch", "patch", "base"],
    cases: [{ id: `${id}-real`, pool, force }],
  });
  const q0 = JSON.parse(readFileSync(join(HERE, "queue.json"), "utf8"));
  q0.mac = {
    defaults: { level: "hard", seed: 7, size: "1280x720", real: true, from: 0, to: 70 },
    jobs: [
      m("onsen", "onsen", "monkey@8,dog@20,fish@32,karen@44"),
      m("club", "club", "dog@12,fish@26,carl@40,karen@54"),
      m("beach", "beach", "shark@10,dog@24,fish@38,karen@52"),
      m("aquatic", "aquatic", "leak@10,dog@45"),
      m("disco", "disco", "dog@12,influencer@26,fish@40"),
      m("roof", "roof", "dog@12,karen@28,fish@44,cramp@56"),
    ],
  };
  if (A.includes("--no-linux")) q0.jobs = [];
  writeFileSync(join(HERE, "queue.json"), JSON.stringify(q0, null, 2) + "\n");
  console.log("mac:", q0.mac.jobs.map((x) => x.id).join(" "), "| linux jobs:", q0.jobs.length);
  process.exit(0);
}
const q = JSON.parse(readFileSync(join(HERE, "queue.json"), "utf8"));
q.jobs = jobs;
writeFileSync(join(HERE, "queue.json"), JSON.stringify(q, null, 2) + "\n");
console.log(jobs.map((j) => `${j.id}: ${j.cases.length} cases`).join("\n"));
