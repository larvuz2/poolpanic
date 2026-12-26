// The Splashworth Country Club's planting (art pass, 26 December 2026), from the plant library (scene/plants.mjs) in place of the
// model's trees, beds and arch blooms: broad oaks on the mown lawns, cypresses before the clubhouse, the box hedges given leaves
// and roses, flower beds, hydrangeas and rose bushes along their outer side, clipped balls and spirals in white planters, the two
// gates' arches heavy with roses, climbing roses on the clubhouse. Nothing stands on the walking floor.
import { plants, plantsReady, uproot } from "./plants.mjs";
import { tuneGrass } from "./planting.mjs";

const ROOM = { x0: -10.5, x1: 14.2, z0: -16.6, z1: 16.6 }; // (dist/dive-plan.mjs)
const GROUND = -0.62,
  HEDGE = { height: 1.25, width: 0.8 },
  GATE = -8.2,
  CLUB = 19.7, // (the clubhouse's front, tools/venues/dive/kit.py)
  SHADE = [0.86, 0.9, 0.94]; // (the oaks a deeper green than the lawn under them)

// The model's own planting: what tools/venues/dive/props_garden.py makes outside the room, and the gates' arch blooms.
const OUTSIDE = new Set([
  "4b8f3d", // (the oaks' crowns)
  "6a4932", // (trunks)
  "2a5a2e", // (cypresses)
  "2a5a2a", // (the beds' leaves)
  "e53858",
  "ef709a",
  "f1c232",
  "a993d8", // (blooms)
  "3b2a1c", // (soil)
]);
function oldPlanting(cls, colour, x, y, z) {
  const outside = x < ROOM.x0 + 0.02 || x > ROOM.x1 - 0.02 || Math.abs(z) > ROOM.z1 - 0.02;
  if (x > CLUB - 1.5) return false;
  if (outside) return OUTSIDE.has(colour);
  // (the arches' blooms: round the gates, over the hedges)
  const arch = Math.abs(x - GATE) < 1.25 && Math.abs(z) > ROOM.z1 - 0.9;
  return arch && y > 0.1 && (colour === "e53858" || colour === "408a3d");
}

export function plantDiveClub(w, root, spots = []) {
  if (!plantsReady()) return;
  uproot(root, oldPlanting);
  tuneGrass(root, /tile_lawn/, { tint: [1.24, 1.0, 1.05], soften: 0.2, stripes: 2.6 });
  let seed = 11;
  const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647,
    by = new Map(),
    put = (species, x, z, o = {}) => {
      if (!by.has(species)) by.set(species, []);
      by.get(species).push({ x, y: GROUND, z, turn: r() * Math.PI * 2, ...o });
    };
  // the box hedges' leaves and roses, over the model's boxes
  const run = (x0, z0, x1, z1) => {
    const length = Math.hypot(x1 - x0, z1 - z0),
      n = Math.ceil(length / 4.5);
    for (let i = 0; i < n; i++)
      put("hedge", x0 + ((x1 - x0) * (i + 0.5)) / n, z0 + ((z1 - z0) * (i + 0.5)) / n, {
        y: 0,
        turn: x0 === x1 ? Math.PI / 2 : 0,
        length: length / n + 0.02,
        height: HEDGE.height + 0.04,
        width: HEDGE.width + 0.04,
        roses: 0.035,
        variant: i % 3,
      });
  };
  const xa = ROOM.x0 + HEDGE.width / 2,
    xb = ROOM.x1 - HEDGE.width / 2,
    za = ROOM.z1 - HEDGE.width / 2;
  run(xa, ROOM.z0, xa, ROOM.z1);
  run(xb, ROOM.z0, xb, ROOM.z1);
  for (const z of [-za, za]) {
    run(ROOM.x0 + HEDGE.width, z, GATE - 1.05, z);
    run(GATE + 1.05, z, ROOM.x1 - HEDGE.width, z);
    put("roseArch", GATE, z, { y: 0, turn: 0 });
  }
  // the beds along the hedges' outer side, hydrangeas and rose bushes standing in them
  const bed = (x, z, along, i) => {
    put("flowerBed", x, z, {
      turn: along ? Math.PI / 2 : 0,
      width: 2.7,
      depth: 0.85,
      y: GROUND + 0.05,
      cell: ["flowers", "flowers", "rose", "hydrangea"][i % 4],
    });
    put(i % 2 ? "hydrangea" : "roseBush", x + (along ? 0 : 1.6), z + (along ? 1.6 : 0), {
      scale: 0.95 + r() * 0.3,
    });
  };
  let i = 0;
  // under the camera the beds stand in two groups at the corners, the hedge bare and clipped between
  for (const s of [-1, 1]) {
    for (const [dz, dx, size] of [
      [13.2, 0.55, 1],
      [16, 0.75, 1],
      [14.6, 1.7, 0.7],
    ])
      put("flowerBed", ROOM.x0 - dx, s * dz, {
        y: GROUND + 0.05,
        turn: Math.PI / 2,
        width: 2.8 * size,
        depth: 0.95,
        cell: ["flowers", "rose", "hydrangea"][i++ % 3],
      });
    for (const [species, dz, dx, scale] of [
      ["hydrangea", 12.2, 0.8, 1.2],
      ["topiaryBall", 15, 0.7, 1],
      ["hydrangea", 16.9, 0.7, 1.35],
      ["roseBush", 17.6, 1.6, 1.1],
      ["roseBush", 11.2, 0.6, 0.8],
    ])
      put(species, ROOM.x0 - dx, s * dz, { scale, bare: species === "topiaryBall" || undefined });
  }
  for (let z = -14.4; z <= 14.4; z += 4.8) bed(ROOM.x1 + 0.55, z, true, i++);
  for (const s of [-1, 1]) for (let x = -4.6; x <= 12; x += 6.4) bed(x, s * (ROOM.z1 + 0.55), false, i++);
  // daisies in the grass
  for (let n = 0; n < 130; n++) {
    const side = n % 4 < 2,
      x = side ? ROOM.x0 - 2 - r() * 12 : ROOM.x0 + r() * 26,
      z = side ? (r() - 0.5) * 44 : (n % 4 === 2 ? 1 : -1) * (ROOM.z1 + 2 + r() * 8);
    put("daisies", x, z, { y: GROUND, width: 0.8 + r() });
  }
  // the deck's planters: palms of the library in glazed tubs, clipped balls where the small pots stood
  for (const [n, spot] of spots.entries())
    if (spot.kind === "palm") {
      put("tub", spot.x, spot.z, { y: 0, width: 0.52, height: 0.6, pot: "#f4efe4" });
      put("coconutPalm", spot.x, spot.z, { y: 0.52, height: 3, lean: 0.35, scale: 0.9, variant: n % 3 });
    } else put("topiaryBall", spot.x, spot.z, { y: 0, scale: 0.75 });
  // the oaks on the mown lawns, each by itself with its shadow: the near side's well out (the camera looks over them)
  for (const [k, z] of [-19, -10.5, -1.5, 8, 17.5].entries())
    put("oak", ROOM.x0 - 10.5 - (k % 2) * 3.2, z + r(), {
      scale: 0.86 + r() * 0.2,
      variant: k % 3,
      tint: SHADE,
    });
  for (const s of [-1, 1])
    for (const [k, [x, out, size]] of [
      [-14.5, 5.5, 1],
      [-2, 8, 1.1],
      [5.5, 4.6, 0.85],
      [12.5, 9, 1.15],
      [21, 5.5, 1],
      [27, 1.5, 1.1],
    ].entries())
      put("oak", x + r(), s * (ROOM.z1 + out), {
        scale: size,
        variant: (k + (s > 0 ? 1 : 0)) % 3,
        tint: SHADE,
      });
  // cypresses before the clubhouse, clipped balls and spirals between them
  for (const z of [-13.6, -10.2, -5.1, -1.7, 2, 5.4, 10.2, 13.6])
    put("cypress", 16.2, z, { scale: 0.66 + r() * 0.1 });
  for (const z of [-15.2, -4, 4, 15.2]) put("topiarySpiral", 15.9, z, { turn: 0 });
  for (const z of [-11.9, -7.6, 7.6, 11.9]) put("topiaryBall", 15.7, z);
  for (const s of [-1, 1]) {
    for (const dx of [-1.55, 1.55]) put("topiaryBall", GATE + dx, s * (ROOM.z1 + 0.75), { scale: 0.95 });
    put("topiarySpiral", ROOM.x0 - 0.7, s * (ROOM.z1 + 0.7), { scale: 1.1 });
    put("topiarySpiral", ROOM.x1 + 0.7, s * (ROOM.z1 + 0.7), { scale: 1.1 });
    // climbing roses up the clubhouse's ends
    put("bougainvillea", CLUB - 0.1, s * 14.2, {
      y: 6.9,
      turn: -Math.PI / 2,
      width: 2.2,
      drop: 4.6,
      cell: "rose",
    });
    put("ivy", CLUB - 0.06, s * 14.4, { turn: -Math.PI / 2, width: 1.4, height: 6 });
  }
  for (const [species, list] of by) plants.place(w, species, list);
  plants.build(w, root);
}
