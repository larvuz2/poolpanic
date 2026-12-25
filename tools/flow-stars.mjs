// The star targets with the flow director (25 December 2026): measured again whenever a part of the game changes what a shift scores.
// A coach bot at a person's pace (tools/flow-report.mjs `playFlow`) plays every pool in weeks 1 to 3, alone and as crews, and this
// prints the factors that give it `--stars` (2.4) on average: week.mjs FLOW_SCALE for each pool, crew.mjs CREW_FLOW.stars for a
// crew. A score does not depend on its targets, so one run is enough: paste the two blocks in, and run again to see them hold
// (every factor near 1.00). About six minutes on four cores.
//
//   node tools/flow-stars.mjs [--stars 2.4] [--seeds 2] [--cores 4]
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { cpus, tmpdir } from "node:os";
import { join } from "node:path";
import * as W from "../dist/week.mjs";
import { CREW_FLOW } from "../dist/crew.mjs";
import { playFlow } from "./flow-report.mjs";

const args = Object.fromEntries(
  process.argv.slice(2).flatMap((a, i, all) => (a.startsWith("--") ? [[a.slice(2), all[i + 1] ?? "1"]] : [])),
);
const WANT = Number(args.stars) || 2.4,
  SEEDS = Number(args.seeds) || 2;
const tasks = [];
for (const crew of [1, 2, 3])
  for (const pool of W.POOL_IDS)
    for (const chapter of [1, 2, 3])
      for (const day of [1, 4])
        for (let i = 0; i < SEEDS; i++)
          tasks.push({ pool, chapter, day, crew, kind: "person", seed: 101 + i * 37 + day * 7 });

const stars = (row, m) => row.thresholds.filter((t) => row.score >= t * m).length;
const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
// The factor on the targets that leaves `rows` with `WANT` stars on average (more factor, fewer stars).
function factor(rows) {
  let lo = 0.3,
    hi = 3;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (mean(rows.map((r) => stars(r, m))) > WANT) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

if (args.part) {
  const [k, n] = args.part.split("/").map(Number);
  writeFileSync(args.json, JSON.stringify(tasks.filter((_, i) => i % n === k).map(playFlow)));
} else {
  const cores = Math.max(1, Math.min(Number(args.cores) || cpus().length, tasks.length)),
    dir = mkdtempSync(join(tmpdir(), "flow-stars-"));
  await Promise.all(
    Array.from(
      { length: cores },
      (_, k) =>
        new Promise((done, fail) =>
          execFile(
            process.execPath,
            [
              process.argv[1],
              ...process.argv.slice(2),
              "--part",
              `${k}/${cores}`,
              "--json",
              join(dir, k + ".json"),
            ],
            { maxBuffer: 1 << 26 },
            (error) => (error ? fail(error) : done()),
          ),
        ),
    ),
  );
  const rows = Array.from({ length: cores }, (_, k) =>
    JSON.parse(readFileSync(join(dir, k + ".json"), "utf8")),
  ).flat();
  rmSync(dir, { recursive: true, force: true });

  console.log("FLOW_SCALE (week.mjs), from one coach:");
  const pools = {};
  for (const pool of W.POOL_IDS) {
    const m = factor(rows.filter((r) => r.pool === pool && r.crew === 1));
    pools[pool] = +((W.FLOW_SCALE[pool] || 1) * m).toFixed(2);
    console.log(`  ${pool}: ${pools[pool]}, // ×${m.toFixed(2)}`);
  }
  console.log("CREW_FLOW.stars (crew.mjs), with those applied:");
  const out = [1];
  for (const crew of [2, 3]) {
    // (a crew's targets carry the pool's factor too)
    const l = rows
      .filter((r) => r.crew === crew)
      .map((r) => ({
        ...r,
        thresholds: r.thresholds.map((t) => (t * pools[r.pool]) / (W.FLOW_SCALE[r.pool] || 1)),
      }));
    const m = factor(l);
    out.push(+(CREW_FLOW.stars[crew - 1] * m).toFixed(2));
    console.log(`  crew of ${crew}: ×${m.toFixed(2)}`);
  }
  console.log("  stars: [" + out.join(", ") + "],");
  for (const crew of [1, 2, 3])
    for (const chapter of [1, 2, 3]) {
      const l = rows.filter((r) => r.crew === crew && r.chapter === chapter);
      console.log(
        `now: ${crew} coach, week ${chapter}: ${mean(l.map((r) => r.stars)).toFixed(2)} stars, passed ` +
          Math.round(100 * mean(l.map((r) => r.passed))) +
          "%",
      );
    }
}
