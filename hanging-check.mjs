// Nothing is left hanging over a station or a piece of furniture (26 December 2026). Where a shared thing takes the place of a
// dressed model's own (scene/stations.mjs, furniture.mjs), what of the old one stood outside the place stayed in the air: a
// parasol's fringe at the Sunset Lagoon, a red slab over the Wave Pool's WATER CARE, the snowy roofs of the Mountain Hot Springs'
// old boards. Every dressed venue is built with its real model and the shared things (venues-kit.mjs), and no piece of the model
// within 1.5 m of a station or a piece of furniture may be wholly above 2.4 m and touch nothing that reaches down.
import assert from "node:assert/strict";
import { DRESSED, dressedWorld } from "./venues-kit.mjs";
import { hanging, behind } from "./hanging-kit.mjs";

// What does hang, looked at in pictures and meant to: [the place it is near, the model's mesh] and what it is.
const MEANT = {
  resort: [
    ["treats", "S_matte"], // the Snack Shack's sign, on its posts
    ["ring", "S_matte"], // the hotel's roof along the back, 8 m up
  ],
  lagoon: [["treats", "S_satin_n"]], // the bulbs along the tiki bar's front
  aquatic: [],
  disco: [
    ["speaker", "S_gloss"], // the speakers' top cabinets
    ["mop", "S_gloss"],
    ["treats", "S_satin"], // on the bar's wall
    ["mop", "S_satin"], // the gilt wheels high on the far wall
    ["ring", "S_satin"],
    ["fishNet", "S_satin"],
    ["fuseBox", "S_satin"],
  ],
  senior: [
    ["fuseBox", "S_tile_teak"], // the DANGER sign on the glass wall
    ["fishNet", "S_satin"], // the palm house's iron, 5 m up
  ],
  river: [
    ["fuseBox", "S_cut"], // the temple wall's creepers and its sign
    ["fuseBox", "S_signs"],
    ["tiki", "S_tile_templestone"], // the temple's lintel
    ["snack-hut", "S_satin"], // what hangs from the Coconut Shack's roof
    ["rack", "S_tile_thatch"], // a hut's eave outside the wall
  ],
  roof: [
    ["dj-riser", "S_metal"], // the DJ's lighting truss
    ["fuseBox", "S_cut"], // a single leaf over the wall
  ],
};
// Where our boards stand in the open: nothing of the model's may fit inside a board's space (elsewhere a wall, the palm house's
// iron or the Hot Springs' own snow roofs are there).
const OPEN = ["kids", "resort", "dive", "roof", "arena"];
const quiet = console.warn;
console.warn = () => {};
const found = [];
for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(DRESSED)) {
  const built = await dressedWorld(id);
  assert.ok(built.root, id + ": its model");
  const meant = (h) => (MEANT[id] || []).some(([place, mesh]) => h.startsWith(`${place}: ${mesh} `));
  const list = hanging(built).filter((h) => !meant(h));
  if (OPEN.includes(id)) list.push(...behind(built));
  for (const h of list) found.push(id + " " + h);
  if (process.env.LIST) console.log(id, list.length + "\n  " + list.join("\n  "));
}
console.warn = quiet;
assert.deepEqual(found, [], "nothing hangs in the air over a station");
console.log(
  `Hanging checks passed: nothing left in the air over a station in ${Object.keys(DRESSED).length} dressed venues.`,
);
