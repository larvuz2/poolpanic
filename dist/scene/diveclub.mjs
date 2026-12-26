// The Jumping Pool dressed for real (1 November 2026, the creator: "Now do the same for next venue !!! Same detailed environment
// enhancement"): the diving pool of the Splashworth Country Club (est. 1927) on a bright summer's day.
//
// Its materials are photographic, painted once on fal and made seamless (tools/venues/dive/dive_textures.py): a cobalt glass
// mosaic with a band of hand-painted majolica at its waterline, white Calacatta coping, an ivory travertine deck, board-formed
// concrete for the diving stations, teak, the lawns with their mowing stripes, the clipped box hedges, the clubhouse's lime-washed
// render and terracotta roof, green-and-cream striped awnings. The diving stations (the springboards' stands, the MID and HIGH
// platforms in their heights' colours, their stairs and signs), the hot tub's teak cabinet, the massage corner's shelf, the
// stations, the hedges and gates with their rose arches, flower beds, trees, the clubhouse (SPLASHWORTH COUNTRY CLUB, a colonnade,
// a clock, a terrace of tea tables, a croquet lawn), the club's walrus emblem on the pool's floor. And the club's nonsense: the
// CHICKEN-OUT ZONE's hen house of rubber chickens beside each HIGH tower, the judges' table (9.5, 10, 2), the SPLASH-O-METER (the
// needle at CARL), the poncho stand, peacocks on the hedges, a duck in swim goggles as the lifeguard and another up the HIGH tower,
// ducklings at the gate; and the pictures with our characters in them (GPT Image 2.5, the coaches as the references): the HALL OF
// FAME · GREATEST BELLY FLOPS, the club's poster (DIVE INTO SUMMER) and Sir Reginald Splashworth's portrait.
//
// What moves stays the game's (scene/dive.mjs): the pool's water, the springboards' planks (they bend), the hot tub's water and
// glow, the gates' picket leaves (they swing), the club's flag, the boards' and the tub's pick volumes, highlights and rims, the
// landing rings, the steam and the divers (scene/dive-view.mjs), the massage beds (scene/massage-view.mjs). It loads behind the
// menu after the Rooftop Pool (`loadDiveClub`, app.mjs); until it has, and with ?nomodels, the pool is the classic one.
import { THREE } from "./kit.mjs";
import {
  station,
  rescueStations,
  sanitationCorner,
  fishNetHook,
  flashlightHolder,
  fuseBox,
  treatsTable,
} from "./props.mjs";
import { dressedVenue, dressModel, ringsFromModel, movePieces } from "./dressed.mjs";
import { buildDiveCast } from "./dive-view.mjs";
import { diveContext, diveWater, stations, hotTub, clubhouse, gates, pickVolumes } from "./dive.mjs";
import { DIVE } from "../dive-plan.mjs";
import { plantDiveClub } from "./dive-planting.mjs";
import { barkPalms, plantsReady } from "./planting.mjs";
import { whenThings } from "./things.mjs";

// Its light (over LIGHTING.dive, scene.mjs `withDome`): the classic's bright summer day, a little cloud shade drifting over.
export const DIVE_LOOKS = {
  dive: {
    lamps: 0,
    clouds: 0.18,
  },
};

// The model and its horizon: the club's grounds all round, 60 m out (the golf course with its bunkers and flags, the lake and its
// boathouse, the avenues, the cricket pavilion, the steeple, blue hills; tools/venues/dive/horizon.sh), its foot on the lawn.
const DIVE_CLUB = dressedVenue({
  dir: "dive-club",
  file: "dive",
  label: "The Jumping Pool",
  horizon: { radius: 60, copies: 4, aspect: 444 / 4096, base: -0.85 },
});
export const diveClubReady = DIVE_CLUB.ready;
export const diveClubModel = DIVE_CLUB.model;
export const primeDiveClub = DIVE_CLUB.prime;
export const diveClubPictures = DIVE_CLUB.pictures;
// Fetch the model and its pictures once (a few MB); resolves to null when they cannot be had (the classic pool stays).
export const loadDiveClub = (base) => DIVE_CLUB.load(base);

// The pool's box, for the caustics (the deep basin's walls and floor).
const POOL_BOX = [-DIVE.halfX - 0.05, DIVE.halfX + 0.05, -DIVE.halfZ - 0.05, DIVE.halfZ + 0.05];

// The Jumping Pool, the model and what the game moves round it. `w` is the PoolWorld being built.
export function buildDiveClub(w, venue) {
  const ctx = diveContext(w, venue);
  if (plantsReady()) ctx.spots = [];
  const O = diveClubModel(),
    info = O.info;
  const root = dressModel(w, O, {
    look: w.look,
    name: "diveclub",
    deckSet: "travertine",
    caustics: POOL_BOX,
  });
  diveWater(ctx);
  stations(ctx, { built: false });
  hotTub(ctx, { cabinet: false });
  clubhouse(ctx, { building: false });
  gates(ctx, { posts: false });
  liveParts(w, venue, info);
  pickVolumes(ctx);
  buildDiveCast(w, ctx);
  endPosts(root);
  plantDiveClub(w, root, ctx.spots);
  barkPalms(
    root,
    venue.furniture.filter((f) => f.kind === "planter"),
    "6a4932",
  );
  moveParasol(root);
}

// The posts of the heights' signs (LOW 1, MID 2, HIGH 3) ran up through their thin boards and stood out of both faces, over the
// words: each now ends at its board's lower edge (26 December 2026; tools/venues/dive/props_towers.py).
function endPosts(root) {
  for (const x of [-2.78, 0.62, 4.02])
    for (const z of [-11.95, 11.95])
      movePieces(root, { x, z, hx: 0.04, hz: 0.04 }, { minY: -0.05, under: 0.5, classes: ["satin"] }, (p) => {
        p.y = Math.min(p.y, 1.545);
      });
  // (and the posts of the CHICKEN-OUT ZONE's two boards and of HOT TUB · MAX 6 go behind theirs)
  for (const [x, z, by, under] of [
    [5.6, 12.9, 0.05, 0.5],
    [5.6, -12.9, -0.05, 0.5],
    [-8.4, -5.1, 0.045, 0.5],
  ])
    movePieces(root, { x, z, hx: 0.03, hz: 0.03 }, { minY: -0.05, under, classes: ["satin"] }, (p) => {
      p.z += by;
    });
}

// The model's parasol behind the far diving station stood where a palm grows through it (26 December 2026): 2.9 m along, between
// that side's two loungers. Its shade was baked into the trunk (the vertex colours' alpha), a black band once it had gone: wiped.
export function moveParasol(root) {
  const v = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const { position, color } = (o.isMesh && o.geometry.attributes) || {};
    if (color?.itemSize !== 4) return;
    for (let i = 0; i < color.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld);
      if (v.y > 1.1 && v.y < 2.7 && Math.hypot(v.x - 7, v.z + 13.6) < 0.5)
        color.setW(i, Math.max(color.getW(i), 0.94));
    }
    color.needsUpdate = true;
  });
  return movePieces(
    root,
    { x: 6.9, z: -14.1, hx: 0.2, hz: 0.2 },
    { minY: -0.05, classes: ["tile_awning", "satin", "tile_concrete", "metal"] },
    (p) => (p.x += 2.9),
  );
}

// What the game moves or asks for: the stations' hit boxes and labels, the rings on their boards, the skimmer on its pegs, the
// net, the torch on its pedestal, the fuse box and its lever, the dog treats' label.
function liveParts(w, venue, info) {
  const S = venue.stations,
    F = venue.fixtures;
  // (each faces the pool from its own side's hedge, as the classic's)
  const facing = (at) => (at.x < 0 ? Math.PI / 2 : -Math.PI / 2);
  station(w, "chlorine", S.chlorine, 0, "", facing(S.chlorine), { body: false });
  station(w, "relief", S.relief, 0, "", facing(S.relief), { body: false });
  // (a stand of yellow ponchos stood where the far life ring's board does, which cut it in half: all of it goes)
  whenThings(w, () => w.clearBaked?.({ x: 13.05, z: 3.65, hx: 0.55, hz: 0.5, maxY: 2.4 }, { whole: 0.1 }));
  sanitationCorner(w, venue, { board: false, bin: false });
  rescueStations(w, venue, { mounts: false });
  w.ringAt = ringsFromModel(venue, info);
  fishNetHook(w, F.fishNet, { board: false });
  const torch = info.anchors?.Flashlight?.[0];
  flashlightHolder(w, F.flashlight, { post: false, at: torch && { x: torch[0], y: torch[1], z: torch[2] } });
  fuseBox(w, F.fuseBox);
  treatsTable(w, F.treats, { table: false });
}
