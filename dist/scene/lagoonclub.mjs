// The Sunset Lagoon dressed for real (31 October 2026, the creator: "Now do the same treatment for the next venue! AAA indie...
// lots of details and prioritizing performance"): a Polynesian beach club on a raised hardwood boardwalk over the sand. A long
// beach house along the back (woven bamboo walls between round timber posts, a deep thatched roof, a tall gable over the carved
// entrance with the SUNSET LAGOON board, paper lanterns along the eave, tiki posts and masks, surfboards), the changing rooms'
// doors in its wall (no lockers: dist/spatial.mjs WALL_DOORS); rope railings on timber posts with tiki torches; the stations in
// bamboo under little thatched roofs, a tiki bar at the kiosk, a palapa over the loungers; wide steps down to the beach, where
// palms and sea-almond trees stand on the dunes, a bonfire, a volleyball net, boats, the surf school's shack and kayaks wait.
//
// Every asset is made by tools/venues/lagoon/ with the shared venue kit (tools/venues/common/); scene/dressed.mjs puts the model
// in. What the game moves stays its own (the water, the lane ropes and pennants, the trampoline's bed, the rings, the fins, the
// doors, the medical kit, the treats, the fish net, the torch, the fuse box, the mop, the massage table, every hit box and label).
//
// Its light is the game's own (dist/scene/daylight.mjs): a shift here slides from golden hour into dusk and a storm can roll in,
// so the model follows the hour every frame (dressModel's `hour`): the lamps, the torches and the bonfire come on as the glow of
// dusk rises, and the painted horizon takes the hour's light. The sea, the lighthouse and the boats are the game's sky
// (scene/sky.mjs `lagoon`), so the horizon goes round the land sides only. It loads behind the menu after the Kids Pool
// (`loadLagoonClub`, app.mjs); until it has, and with ?nomodels, the Sunset Lagoon is the classic one (scene/lagoon.mjs).
import { buildPool } from "./pool.mjs";
import {
  station,
  rescueStations,
  sanitationCorner,
  fishNetHook,
  flashlightHolder,
  fuseBox,
  medkitCabinet,
  trampolineTower,
} from "./props.mjs";
import { kioskTreats } from "./resort.mjs";
import { dressedVenue, dressModel, ringsFromModel, dressedFinStation, movePieces } from "./dressed.mjs";
import { plantLagoon } from "./lagoon-planting.mjs";

// The model (dist/assets/lagoon/) and its horizon: a painted tropical coast (palm groves on the dunes, jungle hills with
// bungalows on stilts, volcanic peaks in the haze; tools/venues/lagoon/horizon.sh) on an arc 60 m out round the land sides, its
// ends at the shore (the sea side, x < -38, is the game's sea).
const LAGOON = dressedVenue({
  dir: "lagoon",
  file: "lagoon",
  label: "The Sunset Lagoon",
  horizon: {
    radius: 60,
    copies: 3,
    aspect: 667 / 4096,
    base: -2.5,
    arc: [5.68, 4.36],
    // (the islands out on the lagoon: its own peaks and hills, cut out of the picture)
    islands: [
      { at: [-112, -40], wide: 40, high: 15, cut: [0.585, 0.83, 0.02, 0.6] },
      { at: [-118, 30], wide: 30, high: 8, cut: [0.36, 0.56, 0.36, 0.62] },
      { at: [-92, 72], wide: 20, high: 9, cut: [0.66, 0.82, 0.02, 0.6] },
    ],
  },
});
export const lagoonClubReady = LAGOON.ready;
export const lagoonClubModel = LAGOON.model;
export const primeLagoonClub = LAGOON.prime;
export const lagoonClubPictures = LAGOON.pictures;
// Fetch the model and its pictures once (a few MB); resolves to null when they cannot be had (the classic lagoon stays).
export const loadLagoonClub = (base) => LAGOON.load(base);

// The Sunset Lagoon, the model and what the game needs round it. `w` is the PoolWorld being built.
export function buildLagoonClub(w, venue) {
  const L = lagoonClubModel(),
    info = L.info;
  // the water, the lane ropes and pennants and the lanes' pick volumes; the basin, blocks, ladders and posts are the model's
  buildPool(
    w,
    venue,
    { ...w.look.water, glow: Math.max(w.look.water.glow || 0, 0.001) },
    {
      basin: false,
      blocks: false,
      ladderAt: [],
      posts: false,
      pennants: [0xee6a4a, 0xfff1d6, 0x2aa7a0],
      ropes: [0xfff1d6, 0x2aa7a0, 0xee6a4a],
    },
  );
  // (the caustics stay in the pool's box: the beach and the hedges lie below the water's level too, 5 November 2026)
  const P = venue.pool,
    box = [-P.halfX - 0.05, P.halfX + 0.05, -P.halfZ - 0.05, P.halfZ + 0.05];
  const root = dressModel(w, L, {
    look: w.look,
    name: "lagoonclub",
    deckSet: "boardwalk",
    hour: true,
    caustics: box,
  });
  faceUp(root.getObjectByName("S_tile_sand"));
  liveParts(w, venue, root, info);
  boardsOnPost(root);
  plantLagoon(w, root);
}

// The signpost out on the beach ran up through the middle of its four arrows' words: each arrow (its picture and its back) stands
// on the post's face now (26 December 2026).
function boardsOnPost(root) {
  for (const [y, nx, nz] of [
    [0.35, -0.5, 0.9],
    [-0.07, 0.4, 0.9],
    [-0.49, 0.9, 0.4],
    [-0.91, -0.9, 0.5],
  ]) {
    const k = 0.11 / Math.hypot(nx, nz);
    movePieces(
      root,
      { x: 3.4, z: 18.1, hx: 0.05, hz: 0.05 },
      { minY: y - 0.13, under: y - 0.09, classes: ["signs", "matte"] },
      (p) => ((p.x += nx * k), (p.z += nz * k)),
    );
  }
}

// The beach was built facing down (5 November 2026: the creator saw "plain white" past the rail, the sky's own colour through a
// beach drawn only from below): turned to face the sky, its triangles' order and its normals, if it still faces down
// (tools/venues/lagoon/shell.py builds it facing up since).
export function faceUp(mesh) {
  const g = mesh?.geometry,
    n = g?.attributes.normal;
  if (!g || !n || !g.index) return false;
  let y = 0;
  for (let i = 0; i < n.count; i++) y += n.getY(i);
  if (y >= 0) return false;
  const idx = g.index.array;
  for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]];
  g.index.needsUpdate = true;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  n.needsUpdate = true;
  return true;
}

// What the game moves or asks for (as Splash Park's: the same floor plan): the stations' hit boxes and labels, the rings, the
// fins, the doors, the trampoline's bed, the medical kit, the treats on the tiki bar's counter.
function liveParts(w, venue, root, info) {
  const S = venue.stations,
    F = venue.fixtures;
  // (the fin station: the model's own rack taken out, the shared one at the plan's place, 18 November 2026)
  dressedFinStation(w, root, venue);
  station(w, "chlorine", S.chlorine, 0, "", -Math.PI / 2, { body: false });
  station(w, "relief", S.relief, 0, "", -Math.PI / 2, { body: false });
  rescueStations(w, venue, { mounts: false });
  w.ringAt = ringsFromModel(venue, info);
  sanitationCorner(w, venue, { board: false, bin: false });
  fishNetHook(w, F.fishNet, { board: false });
  const torch = info.anchors?.Flashlight?.[0];
  flashlightHolder(w, F.flashlight, { post: false, at: torch && { x: torch[0], y: torch[1], z: torch[2] } });
  fuseBox(w, F.fuseBox);
  medkitCabinet(w, F.medkit, { cabinet: false });
  kioskTreats(w, F.treats);
  if (venue.trampoline) trampolineTower(w, venue.trampoline, { structure: false });
  for (const [name, side] of [
    ["Door_A", -1],
    ["Door_B", 1],
  ]) {
    const hinge = root.getObjectByName(name);
    if (hinge) w.lockerDoors.push({ side, hinge });
  }
}
