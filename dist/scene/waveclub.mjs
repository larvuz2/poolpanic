// The Wave Pool dressed for real (1 November 2026, the creator: "Impress me with props and placements… extra focus on environment
// design… when I'm inside this venue, I can see, 'Wow, this guy's really putting in the work. Look at these details here, those
// details there. Everything looks aesthetic and good'… and of course lighting"): a 1960s surf park in the late-afternoon sun.
//
// The wave house is its landmark: a streamline-moderne surf temple of cream stucco, the five wave chambers in arches of Malibu tile
// (coral keystones with their numbers, steel grilles, dark tunnels, porthole lamps, DANGER: WAVE CHAMBER), the terrace over them
// with chrome speed lines and its rail (the judges' booth: three score cards, 10, 9.5 and 2; a lifeguard's high chair under a red
// umbrella; spotlights; potted palms), the upper storey with rounded corners and speed stripes round them, the mural painted on
// fal (a smiling sun, a surfer and an octopus in sunglasses riding the wave), two lighthouse turrets, the WAVE POOL sign on its
// truss with a neon wave over it, flags; the wave machine's door, its pipes and valves in the service yard. Round the pool: a deck
// of coquina pavers with Malibu borders and two sun medallions, the beach on the game's own profile (wet sand at the water, the
// wrack line), a giant octopus in tile on the deep floor, breeze-block screens, the surf gate; the lifeguard tower, the tube hut
// (the tubes on a ring-toss peg), the Surf Shack (shave ice, a chalk menu), the stations; and the stories in the corners: towels
// with their owners' things, a sandcastle of the wave house with a crab in sunglasses, the surf report (today: waves; tomorrow:
// also waves), YOU MUST BE THIS TALL TO SURF on a shark, SPF 9000, the Hall of Wipeouts, a lost & found of single flip-flops,
// showers, a surf rack, a bench with a radio; outside, palms, a camper van with boards on its roof, beach cruisers, a ticket
// kiosk, a hammock and a volleyball court, and a painted surf coast under green volcanic peaks.
//
// Every asset is made by tools/venues/wave/ with the shared venue kit (tools/venues/common/), every place taken from the game's own
// plan (tools/venues/wave/plan.mjs); scene/dressed.mjs puts the model in. What moves stays the game's (scene/wave.mjs), placed at
// the model's anchors (`Anchor_<Name>`, the exporter's info.anchors): the water and its waves, the water surging in the chambers,
// the LED board's words, the beacons, the roof sign's chasing bulbs, the flags, the pennants from the tower, the tubes on their
// peg, the lost tubes riding in, the spray where a wave breaks; the gate's leaves are the model's (`Door_A`/`Door_B`), swung by the
// game. It loads behind the menu after the Mountain Hot Springs (`loadWaveClub`, app.mjs); until it has, and with ?nomodels, the
// Wave Pool is the classic one.
import {
  station,
  rescueStations,
  sanitationCorner,
  fishNetHook,
  flashlightHolder,
  fuseBox,
} from "./props.mjs";
import { kioskTreats } from "./resort.mjs";
import { dressedVenue, dressModel, ringsFromModel, cutBaked, movePieces } from "./dressed.mjs";
import {
  waveContext,
  water,
  surges,
  ledBoard,
  beacon,
  signBulbs,
  flags,
  pennants,
  tubeStack,
  deckChair,
  pickVolume,
  waveLife,
} from "./wave.mjs";
import { plantWave } from "./wave-planting.mjs";
import { WAVE } from "../waves.mjs";
import { THREE } from "./kit.mjs";

// Its light (over LIGHTING.wave, scene.mjs `withDome`): the late afternoon, a low warm sun from behind the beach raking across the
// deck and lighting the wave house's face gold, long shadows toward it, a cool sky in the shade, slow clouds drifting over.
export const WAVE_LOOKS = {
  wave: {
    exposure: 0.93,
    hemi: [0xd6ecff, 0xc9a27a, 0.7],
    sun: [0xffd6a0, 3.05, [-26, 16.5, -11]],
    fill: [0x9fd0ee, 0.42, [16, 13, 12]],
    env: 0.6,
    envColors: ["#bfe4f6", "#f6ead2", "#d2a676"],
    water: {
      shallow: [0.36, 0.9, 0.84],
      deep: [0.03, 0.44, 0.68],
      sky: [0.8, 0.9, 0.96],
      glint: [1, 0.9, 0.72],
      glow: 0,
      clarity: 0.42,
    },
    lamps: 0,
    clouds: 0.22,
    horizon: 0xfff1dc,
  },
};

// The palms along the near wall and its corners: their crowns, 8 to 10 m up and nearest the camera, covered the beach, the TUBE HUT
// and the coach wherever he stood on the near side, where he has to go again and again (the first frames of 24 December 2026 showed
// a third of the picture in fronds). Their cut-out fronds above 2.5 m go (the trunks and the potted plants stay), as at Splash Park
// and the Sunset Lagoon's corner palm (dressed.mjs BAKED_CLEARANCE); the model's crowns' middles, in the game's frame.
export const NEAR_CROWNS = [
  [-13.4, -14.0],
  [-16.6, -9.2],
  [-17.2, -3.9],
  [-15.1, 0.5],
  [-17.2, 2.9],
  [-17.6, 7.9],
  [-17.0, 13.4],
  [-14.5, 16.2],
  [-8.6, 15.7],
];

// Their trunks go with them (24 December 2026, the creator's: the bare trunks stood in the near corners as thick brown stumps): the
// matte columns from 0.45 m up, one round area for each, found in the model's palm geometry; the planters at their feet and the
// shadows on the sand stay.
export const NEAR_TRUNKS = [
  [-13.7, -14.3, 1.0],
  [-14.2, 0.3, 1.0],
  [-15, -18.5, 1.0],
  [-14.6, 16.3, 1.0],
  [-11.1, 17.3, 1.0],
  [-8.3, 16, 1.0],
  [-6, 16.6, 1.0],
  [-19.1, -20, 1.3],
  [-18.9, -16.4, 1.3],
  [-17.1, -11.2, 1.3],
  [-17.7, -8.1, 1.3],
  [-18.2, -4.3, 1.3],
  [-18.5, 0.2, 1.3],
  [-17.7, 3.3, 1.3],
  [-19.5, 7.1, 1.3],
  [-19.2, 11.8, 1.3],
  [-18.9, 15.7, 1.5],
];

// The model (dist/assets/wave-club/) and its horizon: a painted surf coast (palm groves on the dunes, a little town of pastel
// bungalows, a chapel and a water tower, green volcanic peaks with a waterfall; tools/venues/wave/horizon.sh) on an arc 60 m out
// round three sides: the near side is the game's own sea, lighthouse and boats (scene/sky.mjs `surf`).
const WAVE_CLUB = dressedVenue({
  dir: "wave-club",
  file: "wave",
  label: "The Wave Pool",
  horizon: {
    radius: 60,
    copies: 3,
    aspect: 872 / 4096,
    base: -2.5,
    arc: [5.68, 4.36],
    // (the islands out to sea: its own volcanoes and hills, cut out of the picture)
    islands: [
      { at: [-112, 36], wide: 40, high: 14, cut: [0.58, 0.8, 0.0, 0.57] },
      { at: [-116, -28], wide: 28, high: 9, cut: [0.62, 0.74, 0.02, 0.55] },
      { at: [-94, -74], wide: 20, high: 6, cut: [0.5, 0.6, 0.4, 0.6] },
    ],
  },
});
export const waveClubReady = WAVE_CLUB.ready;
export const waveClubModel = WAVE_CLUB.model;
export const primeWaveClub = WAVE_CLUB.prime;
export const waveClubPictures = WAVE_CLUB.pictures;
// Fetch the model and its pictures once (a few MB); resolves to null when they cannot be had (the classic Wave Pool stays).
export const loadWaveClub = (base) => WAVE_CLUB.load(base);

// The Wave Pool, the model and what the game moves round it. `w` is the PoolWorld being built.
// The three signs on the wave house's side walls (the pump house's plate and gauge, the siren's warning) faced into the wall:
// turned half round where they hang (26 December 2026; tools/venues/wave/props_house.py `pic_z`).
function turnSideSigns(root) {
  for (const [x, z] of [
    [11.6, -10.43],
    [10.2, -10.43],
    [9.0, 10.42],
  ])
    movePieces(
      root,
      { x, z, hx: 0.05, hz: 0.015 },
      { minY: 1, classes: ["signs"] },
      (p, round) => {
        p.x = round.min.x + round.max.x - p.x;
        p.z = round.min.z + round.max.z - p.z;
      },
      (n) => ((n.x = -n.x), (n.z = -n.z)),
    );
}

export function buildWaveClub(w, venue) {
  const ctx = waveContext(w, venue),
    O = waveClubModel(),
    info = O.info,
    A = info.anchors || {};
  // (the caustics stay in the basin's box: the beach, the pavers and the ground outside lie below the water's level too)
  const P = venue.pool,
    box = [-P.halfX - 0.05, P.halfX + 0.05, -P.halfZ - 0.05, P.halfZ + 0.05];
  const root = dressModel(w, O, {
    look: w.look,
    name: "waveclub",
    deckSet: ["pavers", "sand"],
    caustics: box,
  });
  for (const [x, z] of NEAR_CROWNS) cutBaked(root, { x, z, r: 4.4 }, { minY: 2.5, classes: ["cut"] });
  for (const [x, z, r] of NEAR_TRUNKS) cutBaked(root, { x, z, r }, { minY: 0.3, classes: ["matte"] });
  turnSideSigns(root);
  // (the kiosk's corner post ran through DOG TREATS: the plate stands on the post's face)
  movePieces(
    root,
    { x: -10.83, z: 10.45, hx: 0.03, hz: 0.03 },
    { minY: 0.7, under: 0.85, classes: ["signs"] },
    (p) => {
      p.x += 0.075;
    },
  );
  openBeach(root);
  endSand(root);
  // (its own deck chairs' cloth has one side: from the pool they were bare frames; the beach's chairs in their places)
  for (const f of venue.furniture.filter((q) => q.kind === "deck-chair")) {
    cutBaked(root, { x: f.x, z: f.z, hx: 0.55, hz: 0.45, maxY: 1.2 }, { whole: 0.3 });
    deckChair(ctx, f.x, f.z, f.angle || 0);
  }
  paintLamps(root);
  water(ctx);
  if (A.Surge) surges(ctx, A.Surge);
  if (A.LED)
    ledBoard(ctx, { x: A.LED[0][0], y: A.LED[0][1], z: A.LED[0][2], width: 3.4, height: 0.64, frame: false });
  for (const [x, y, z] of A.Beacon || []) beacon(ctx, x, y, z);
  if (A.BulbLow && A.BulbHigh) signBulbs(ctx, A.BulbLow[0], A.BulbHigh[0], 52);
  if (A.Flag) flags(ctx, A.Flag);
  pennants(ctx, 4.1);
  liveParts(w, venue, root, info);
  pickVolume(ctx);
  plantWave(w, root, venue);
  waveLife(w);
}

// The model's sand runs 70 m out on the sea's side, over the game's sea: nobody saw water there, only a flat tan plain to the
// horizon (26 December 2026). Its far corners are brought in to the shore, where the sky's beach takes it down into the sea.
export const SHORE_X = -36.6; // (scene/sky.mjs: the surf park's `shoreX` + 3.4)
export function endSand(root) {
  const v = new THREE.Vector3();
  let moved = 0;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const p = o.isMesh && o.geometry?.attributes.position;
    if (!p || !(p.array instanceof Float32Array) || p.isInterleavedBufferAttribute) return;
    const back = o.matrixWorld.clone().invert();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      if (v.x > -69.5 || v.y > 0.01 || v.y < -0.05) continue;
      v.x = SHORE_X;
      v.applyMatrix4(back);
      p.setXYZ(i, v.x, v.y, v.z);
      moved++;
    }
    p.needsUpdate = true;
  });
  return moved;
}

// The model has a flat slab of sand under the top of the beach (tools/venues/wave/shell.py `BeachUnder`, 1 cm under the deck),
// meant to close the gap under the boardwalk. It lies over the slope from the pool's edge up: it cut the water off in a ruled
// line at x = -7.2 and buried the feet of whoever stood there. Its triangles are folded away as the pool is built (only its: the
// corners of that box).
export function openBeach(root) {
  const near = (a, b) => Math.abs(a - b) < 0.012;
  const v = new THREE.Vector3();
  let gone = 0;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const g = o.isMesh && o.geometry;
    if (!g?.index || !g.attributes.position) return;
    const corner = (i) => {
      v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrixWorld);
      return (
        (near(v.y, -0.01) || near(v.y, -0.2)) &&
        (near(v.x, WAVE.sandTop - 1.8) || near(v.x, -WAVE.halfX)) &&
        Math.abs(v.z) > WAVE.halfZ - 0.6
      );
    };
    const index = g.index.array;
    let changed = false;
    for (let t = 0; t + 2 < index.length; t += 3)
      if (corner(index[t]) && corner(index[t + 1]) && corner(index[t + 2]) && index[t] !== index[t + 1]) {
        index[t + 1] = index[t + 2] = index[t];
        changed = true;
        gone++;
      }
    if (changed) g.index.needsUpdate = true;
  });
  return gone;
}

// The two stage lamps on the terrace are all black iron in the model and read as mops: their bodies and yokes are painted coral
// (the vertex colours of the model's own shape, once; the tripods stay iron, the lenses their own glow).
export function paintLamps(root) {
  const v = new THREE.Vector3(),
    red = new THREE.Color(0xd9473a);
  let painted = 0;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const g = o.isMesh && o.geometry;
    const colour = g?.attributes?.color;
    if (!colour) return;
    for (let i = 0; i < colour.count; i++) {
      v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrixWorld);
      // (the lens, hung 25 cm off the front of its own lamp in the model: brought onto it, once)
      if (
        o.material.name === "dressed:lamp" &&
        Math.hypot(v.x - 8.0, v.y - 4.42, Math.abs(v.z) - 1.95) < 0.3
      ) {
        const p = g.attributes.position;
        p.setXY(i, p.getX(i) + 0.225, p.getY(i) + 0.08);
        p.needsUpdate = true;
        continue;
      }
      // (the lamp's body and ring, over the tripod's head; only what is iron-dark)
      if (v.y < 4.34 || Math.hypot(v.x - 8.48, v.y - 4.6, Math.abs(v.z) - 1.95) > 0.46) continue;
      if (colour.getX(i) + colour.getY(i) + colour.getZ(i) > 0.45) continue;
      colour.setXYZ(i, red.r, red.g, red.b);
      painted++;
    }
    colour.needsUpdate = true;
  });
  return painted;
}

// What the game moves or asks for: the stations' hit boxes and labels, the rings on their boards, the skimmer on its hooks, the
// net, the torch on its bollard, the fuse box and its lever, the dog treats on the Surf Shack's counter, the tubes on their peg,
// the gate's leaves.
function liveParts(w, venue, root, info) {
  const S = venue.stations,
    F = venue.fixtures;
  station(w, "chlorine", S.chlorine, 0, "", -Math.PI / 2, { body: false });
  station(w, "relief", S.relief, 0, "", Math.PI, { body: false });
  sanitationCorner(w, venue, { board: false, bin: false });
  rescueStations(w, venue, { mounts: false });
  w.ringAt = ringsFromModel(venue, info);
  fishNetHook(w, F.fishNet, { board: false });
  const torch = info.anchors?.Flashlight?.[0];
  flashlightHolder(w, F.flashlight, { post: false, at: torch && { x: torch[0], y: torch[1], z: torch[2] } });
  fuseBox(w, F.fuseBox);
  kioskTreats(w, F.treats);
  const foot = info.anchors?.Tubes?.[0];
  tubeStack(
    w,
    venue,
    foot ? { x: foot[0], y: foot[1], z: foot[2] } : { x: S.fins.x + 0.15, y: 0.2, z: S.fins.z },
  );
  for (const [name, side] of [
    ["Door_A", -1],
    ["Door_B", 1],
  ]) {
    const hinge = root.getObjectByName(name);
    if (hinge) w.lockerDoors.push({ side, hinge });
  }
}
