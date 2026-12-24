// node verify.mjs run.json: plays the record again in Node (inputs + hacks) and compares every hash. The page's film.cjs does the same.
import { readFileSync } from "node:fs";
import { pathToFileURL, fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const imp = (p) => import(pathToFileURL(resolve(ROOT, p)).href);
const { simFromRecord } = await imp("dist/highlight.mjs");
const { apply, stateHash } = await imp("dist/replay.mjs");
const { applyHacks } = await import("./bot-run.mjs");
export function verify(record) {
  const s = simFromRecord(record);
  s.start({ countdown: true });
  const checks = new Map(record.checks), n = record.ticks;
  let next = 0, bad = null;
  for (let t = 0; t < n; t++) {
    applyHacks(s, record.hacks);
    while (next < record.inputs.length && record.inputs[next][0] <= t) apply(s, record.inputs[next++], record);
    s.tick(1 / 60);
    s.events.length = 0;
    const w = checks.get(t + 1);
    if (w !== undefined && !bad && stateHash(s) !== w) bad = t + 1;
  }
  return bad;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const r = JSON.parse(readFileSync(process.argv[2], "utf8"));
  const bad = verify(r);
  console.log(bad ? "DRIFT at tick " + bad : "every checkpoint matches (" + r.checks.length + ")");
}
