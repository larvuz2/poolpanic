// Splash Park's planting (art pass, 26 December 2026), from the plant library (scene/plants.mjs) in place of the model's own trees:
// tall umbrella pines, cypresses and coconut palms round the park over a belt of flowering shrubs, a hedge full of roses at the
// open end, bougainvillea spilling off the hotel's balconies and climbing by its door, olive and lemon trees in glazed pots along
// its front, palms in the deck's planters. Nothing stands on the walking floor.
import { THREE } from "./kit.mjs";
import { plants, plantsReady, uproot, TRUNKS } from "./plants.mjs";
import { tuneGrass } from "./planting.mjs";

const ROOM = { x0: -16.2, x1: 17, z0: -16.7, z1: 13.5 }; // (tools/venues/splash/kit.py)
const GROUND = -1.95,
  FACADE = -16.12,
  BALCONY = 4.38;
// (the deck's palms in their planters; the third, by the pool's lower-left corner, is gone: dressed.mjs)
const DECK_PALMS = [
  [-14.7, 11.5],
  [15.5, -11.2],
];
const CORNER_PALM = [-14.7, -9.6];

// The model's own trees, shrubs and climbers (tools/venues/splash/garden.py no longer makes the trees; an older model has them).
function oldPlanting(cls, colour, x, y, z) {
  const base = cls.replace(/_n$/, ""),
    outside = x < ROOM.x0 - 0.5 || x > ROOM.x1 + 0.6 || z > ROOM.z1 + 0.1 || z < -20.6;
  if (base === "tile_pine" || base === "tile_conifer") return true;
  if (base === "tile_hedge") return outside;
  if (base === "cut") return y > 3.5;
  if (base === "leaf") return z < -15.3;
  if (!TRUNKS.has(colour)) return false;
  const palm = (at) => Math.hypot(x - at[0], z - at[1]) < 1.8 && y > 0.75;
  return outside || DECK_PALMS.some(palm) || palm(CORNER_PALM);
}

export function plantSplashPark(w, root) {
  if (!plantsReady()) return;
  uproot(root, oldPlanting);
  // (the ground under the trees is wound to face down in the model, so the sky showed through it between the trunks)
  root.traverse((o) => {
    if (o.isMesh && o.material.name === "dressed:tile_groundcover") {
      o.material.side = THREE.DoubleSide;
      o.material.color.setRGB(1.3, 1.25, 1.1);
    }
  });
  tuneGrass(root, /groundcover/, { tint: [1.02, 0.86, 0.9], soften: 0.22 });
  let seed = 7;
  const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647,
    by = new Map(),
    put = (species, x, z, o = {}) => {
      if (!by.has(species)) by.set(species, []);
      by.get(species).push({ x, y: GROUND, z, turn: r() * Math.PI * 2, ...o });
    },
    row = (from, to, step, at, make) => {
      for (let v = from, i = 0; v <= to; v += step * (0.85 + r() * 0.3), i++) make(v, at, i);
    };
  const tree = (kind, x, z, size = 1) => {
    if (kind === "palm")
      put("coconutPalm", x, z, {
        far: true,
        height: 8 + Math.round(r() * 3),
        lean: 1.4,
        scale: size,
        turn: r() * 6.3,
      });
    else put(kind === "pine" ? "umbrellaPine" : "cypress", x, z, { scale: size * (1.05 + r() * 0.25) });
  };
  // beyond the far wall (+x): two rows, palms leading
  const far = ["palm", "cypress", "pine", "pine", "cypress", "pine", "palm", "pine", "cypress"];
  row(ROOM.z0 - 2, ROOM.z1 + 5, 4.2, ROOM.x1 + 3.2, (z, x, i) => tree(far[i % far.length], x + r() - 0.5, z));
  row(ROOM.z0 - 4, ROOM.z1 + 8, 5.6, ROOM.x1 + 8.4, (z, x, i) =>
    tree(i % 2 ? "cypress" : "pine", x + r() * 2, z, 1.15),
  );
  // past the hedge (+z, the view's right side): low round heads first, the tall ones behind
  row(ROOM.x0 + 1, ROOM.x1 + 3, 4.3, ROOM.z1 + 3.4, (x, z, i) => {
    if (i % 2) put("fanPalm", x, z + r(), { height: 2.6, scale: 1.25, far: true });
    else put("oak", x, z + 0.8 + r(), { scale: 0.72, tint: [1.05, 1.08, 0.9] });
  });
  row(ROOM.x0 - 3, ROOM.x1 + 8, 5.0, ROOM.z1 + 8.5, (x, z, i) =>
    tree(["cypress", "pine", "palm", "pine"][i % 4], x, z + r() * 2, 1.05),
  );
  // the far right corner, where the view looks between the trunks: a grove closing it
  for (let i = 0; i < 16; i++)
    tree(
      ["pine", "cypress", "palm", "pine"][i % 4],
      20 + (i % 4) * 4.5 + r() * 2,
      17 + Math.floor(i / 4) * 4.5 + r() * 2,
    );
  for (let i = 0; i < 10; i++)
    put("hibiscus", 19 + r() * 12, 14.5 + r() * 14, { scale: 1.8 + r() * 0.8, tint: [0.85, 1, 0.9] });
  // the ground beyond the trunks: a maquis of round bushes, so no bare earth shows out to the painted hills
  for (let i = 0; i < 46; i++) {
    const x = ROOM.x1 + 5 + r() * 22,
      z = ROOM.z0 - 4 + r() * 52,
      east = i < 34;
    put("shrub", east ? x : ROOM.x0 + r() * 40, east ? z : ROOM.z1 + 5 + r() * 20, {
      scale: 1.3 + r() * 1.5,
      tint: [0.8 + r() * 0.4, 0.95 + r() * 0.2, 0.8],
      variant: i % 3,
    });
  }
  // behind the hotel, rising over its roof
  row(ROOM.x0 - 2, ROOM.x1 + 4, 4.6, ROOM.z0 - 6.8, (x, z, i) =>
    tree(["pine", "cypress", "pine", "palm"][i % 4], x, z + r() - 0.5, 1.3),
  );
  // (under the game's camera: a few narrow palms well out, for the Coach Cam)
  row(ROOM.z0 - 2, ROOM.z1 + 3, 10, ROOM.x0 - 8.5, (z, x) =>
    put("coconutPalm", x, z, { height: 7, far: true }),
  );
  // the flowering belt along the plinth's foot, on the two far sides
  const shrubs = ["hibiscus", "paradise", "hydrangea", "hibiscus", "roseBush"];
  row(ROOM.x0, ROOM.x1 + 1, 1.7, ROOM.z1 + 1.3, (x, z, i) =>
    put(shrubs[i % 5], x, z + r() * 0.5, { scale: 1.35 + r() * 0.4 }),
  );
  row(ROOM.z0, ROOM.z1 + 1, 1.8, ROOM.x1 + 1.2, (z, x, i) =>
    put(shrubs[(i + 2) % 5], x + r() * 0.4, z, { scale: 1.4 + r() * 0.4 }),
  );
  // the hedge at the open end, clipped, roses over it (the model's box inside it)
  const long = ROOM.x1 - ROOM.x0 - 0.7,
    pieces = 6;
  for (let i = 0; i < pieces; i++)
    put("hedge", ROOM.x0 + 0.35 + (long * (i + 0.5)) / pieces, 13.03, {
      y: 0.16,
      turn: 0,
      length: long / pieces + 0.04,
      height: 1.04,
      width: 0.78,
      roses: 0.09,
      variant: i % 3,
    });
  // the hotel: bougainvillea off the balconies and up over the door's two planters, boxes of flowers under the windows
  for (const x of [-7.2, 7.2])
    put("bougainvillea", x, FACADE + 0.6, { y: BALCONY + 0.95, turn: 0, width: 2.5, drop: 2.1 });
  for (const x of [-2.65, 2.65]) {
    put("bougainvillea", x + Math.sign(x) * 0.2, FACADE + 0.08, { y: 3.7, turn: 0, width: 1.9, drop: 2.9 });
    put("flowerBed", x, FACADE + 0.33, { y: 0.56, turn: 0, width: 1.3, depth: 0.5 });
  }
  for (const x of [-12, -4, 4, 12])
    put("windowBox", x, FACADE + 0.2, { y: BALCONY - 0.02, turn: 0, width: 1.15 });
  put("bougainvillea", -15.3, FACADE + 0.1, { y: 7.4, turn: 0, width: 2.0, drop: 3.6 });
  put("bougainvillea", 15.9, FACADE + 0.1, { y: 7.4, turn: 0, width: 1.8, drop: 2.8 });
  // olives and lemons in glazed pots against the front (the deck starts 0.9 m out: nobody walks here)
  const pots = [
    ["olivePot", -13.4, "#2b6fa8"],
    ["lemonPot", -8.6, "#e3b23c"],
    ["olivePot", -5.5, "#b4643e"],
    ["lemonPot", 5.5, "#2b6fa8"],
    ["olivePot", 8.6, "#e3b23c"],
    ["lemonPot", 13.4, "#b4643e"],
  ];
  for (const [species, x, pot] of pots) put(species, x, -15.72, { y: 0, pot, scale: 0.85 });
  // the deck's palms, in their planters
  for (const [i, [x, z]] of DECK_PALMS.entries())
    put("coconutPalm", x, z, { y: 0.68, height: 4.2 + i * 0.6, lean: 0.5, turn: i ? 2.6 : 0.6, scale: 0.92 });
  for (const [x, z] of DECK_PALMS) put("flowerBed", x, z, { y: 0.68, width: 0.85, depth: 0.85 });
  for (const [species, list] of by) plants.place(w, species, list);
  plants.build(w, root);
}
