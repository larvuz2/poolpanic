// Records one shift in Node (the CLI; run.mjs records inside the browser with record-core.mjs instead).
//   node tools/perf/record.mjs --pool onsen --level hard --seed 7 --force dog@6 --out run.json [--idle] [--stop SECONDS]
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { playShift, EDITS, applyHacks, CHECK_EVERY } from "./record-core.mjs";
export { playShift, EDITS, applyHacks, CHECK_EVERY };
function arg(name, d) {
  const i = process.argv.indexOf("--" + name);
  return i >= 0 ? process.argv[i + 1] : d;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const pool = arg("pool", "club"),
    levelId = arg("level", "hard"),
    seed = Number(arg("seed", 1)),
    out = arg("out", `run-${pool}-${levelId}-${seed}.json`);
  const f = arg("force", null);
  const force = f ? { kind: f.split("@")[0], at: Number(f.split("@")[1] ?? 3) } : null;
  const edits = force && EDITS[force.kind] ? [[force.at, EDITS[force.kind]]] : [];
  const t0 = Date.now();
  const r = playShift({
    pool,
    levelId,
    seed,
    force: force && EDITS[force.kind] ? null : force,
    edits,
    idle: process.argv.includes("--idle"),
    stop: Number(arg("stop", Infinity)),
  });
  if (force && EDITS[force.kind]) r.record.meta.force = f;
  writeFileSync(out, JSON.stringify(r.record));
  console.log(
    `${out}: ${pool}/${levelId} seed ${seed}${f ? " force " + f : ""}: ${r.record.ticks} ticks (${(r.record.ticks / 60).toFixed(1)} s), ${r.record.inputs.length} inputs, forced ${JSON.stringify(r.record.meta.forced || null)}, score ${Math.round(r.sim.score)}, ${((Date.now() - t0) / 1000).toFixed(1)} s to play`,
  );
}
