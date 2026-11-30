// Writes dist/scene/carry-places.mjs from what the creator saved in the Coach Carry Bench (claude.ai/artifact/8QWmoNXUH2oNsAE1eZJgxW).
//
//   node tools/carry-places.mjs DIR
//
// DIR holds the bench's `placements` collection as JSON files, one per coach (<coach>.json: what ArtifactData's list with
// `out_dir` saves). Each coach's items that the creator placed (`edited`) go into the table as saved; an item left as the bench
// found it is left out, and the game falls back to Coach Waters' placement of it (raised over a higher head) or, where Waters'
// is not placed either, to its own (coach-model.mjs fitOverhead).
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2];
if (!dir) throw new Error("usage: node tools/carry-places.mjs DIR");
const COACHES = ["waters", "brooks", "rivers", "storm", "fontaine", "marsh"];
const ITEMS = ["fins", "tube", "lifering", "flashlight", "medkit", "chlorine", "relief", "goggles", "treats", "mop", "fishnet", "skimmer", "tray"];
const docs = {};
for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  const raw = JSON.parse(readFileSync(join(dir, file), "utf8"));
  const doc = raw.data || raw;
  if (COACHES.includes(doc.coach)) docs[doc.coach] = doc;
}
const num = (v) => {
  const n = Math.round(Number(v) * 10000) / 10000;
  if (!Number.isFinite(n)) throw new Error("not a number: " + v);
  return Object.is(n, -0) ? 0 : n;
};
const lines = [];
let saved = "";
for (const coach of COACHES) {
  const doc = docs[coach];
  if (!doc) continue;
  saved = doc.savedAt > saved ? doc.savedAt : saved;
  const rows = ITEMS.filter((k) => doc.items?.[k]?.edited).map((k) => {
    const p = doc.items[k];
    return `    ${k}: { x: ${num(p.x)}, y: ${num(p.y)}, z: ${num(p.z)}, rx: ${num(p.rx)}, ry: ${num(p.ry)}, rz: ${num(p.rz)}, s: ${num(p.s)} },`;
  });
  lines.push(`  ${coach}: {`, ...rows, "  },");
}
const out = `// Where each thing a coach carries sits over his head: the creator's, placed coach by coach in the Coach Carry Bench
// (claude.ai/artifact/8QWmoNXUH2oNsAE1eZJgxW; first on Coach Waters, 30 November 2026, "apply the same settings for all as waters",
// then on every coach, "I've applied all items for all coaches"). Written by tools/carry-places.mjs from the bench's saved
// placements (the newest saved ${saved.slice(0, 10)}): do not edit by hand, place it in the bench, Save, and run the tool.
//
// Each: x, y, z in metres from the midpoint between the coach's two hands (the hand bones) in the CarryUp pose, in his own frame
// (x to his left, y up, z forward); rx, ry, rz the item's turn in degrees (three.js Euler XYZ); s its size, times the game's own
// (the item as scene.mjs carryObject makes it). coach-model.mjs liftCarry puts it there from his own hands. An item a coach has
// no placement for takes Coach Waters' (raised by however much higher this coach's head stands over his hands than Waters' does,
// REF_HEADROOM, so it clears every head as it clears his), or else the game's own placement (fitOverhead). \`tube\` is the fins
// at the river and the waves.
export const CARRY_PLACES = {
${lines.join("\n")}
};
// How far the top of Coach Waters' head (his cap) stands over his hands' midpoint in the CarryUp pose, metres.
export const REF_HEADROOM = 0.04;
`;
writeFileSync(new URL("../dist/scene/carry-places.mjs", import.meta.url), out);
console.log(
  "dist/scene/carry-places.mjs: " +
    COACHES.filter((c) => docs[c])
      .map((c) => c + " " + ITEMS.filter((k) => docs[c].items?.[k]?.edited).length)
      .join(", "),
);
