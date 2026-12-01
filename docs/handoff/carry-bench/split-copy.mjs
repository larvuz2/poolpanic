// Turns the Coach Carry Bench's "Copy as text" (pasted into a file) into the files tools/carry-places.mjs reads, one per coach,
// and prints the glow look to put in dist/scene/item-glow.mjs (GLOW). Outside claude.ai the bench cannot Save, so this is how
// a new placement gets into the game:
//
//   1. open the bench (on claude.ai, or the copy in the creator's extras zip), place the items, press "Copy as text", paste it
//      into copied.json
//   2. node docs/handoff/carry-bench/split-copy.mjs copied.json out/
//   3. node tools/carry-places.mjs out/   (writes dist/scene/carry-places.mjs)
//
// The bench's saved data from claude.ai (30 November 2026) is in docs/handoff/carry-bench/placements: tools/carry-places.mjs
// reads that folder as is (and glow.json is the game's GLOW).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [file, out] = process.argv.slice(2);
if (!file || !out) throw new Error("usage: node split-copy.mjs COPIED.json OUT_DIR");
const copied = JSON.parse(readFileSync(file, "utf8"));
mkdirSync(out, { recursive: true });
const savedAt = new Date().toISOString();
const coaches = Object.keys(copied).filter((k) => k !== "glow" && copied[k]?.items);
for (const coach of coaches)
  writeFileSync(join(out, coach + ".json"), JSON.stringify({ ...copied[coach], coach, savedAt }, null, 2));
console.log(`${coaches.length} coaches written to ${out}: ${coaches.join(", ")}`);
if (copied.glow)
  console.log("The glow look (dist/scene/item-glow.mjs GLOW):\n" + JSON.stringify(copied.glow, null, 2));
