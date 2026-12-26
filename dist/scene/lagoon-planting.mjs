// The Sunset Lagoon's planting (art pass, 26 December 2026), from the plant library in place of the model's garden: coconut palms
// in leaning groves with room between them for the sunset, round-headed trees behind the beach house, a thick skirt of monstera,
// banana, hibiscus and ferns along the boardwalk's foot and by the huts, orchids at the corners, beach grass on the dunes.
import { planter, groundOf, outside, TRUNKS, plantsReady, uproot } from "./planting.mjs";

const ROOM = { minX: -16.2, maxX: 17, minZ: -16.7, maxZ: 13.5 };
const SAND = -1.95;
const DECK_PALMS = [
  [-14.7, 11.5],
  [15.5, -11.2],
];
const near = (list, x, z, d) => list.some(([a, b]) => Math.hypot(x - a, z - b) < d);

function oldPlanting(cls, colour, x, y, z) {
  const base = cls.replace(/_n$/, ""),
    out = outside(ROOM, x, z, 0.4) && !(z < ROOM.minZ && z > -20.5 && Math.abs(x) < 17);
  if (base === "tile_canopy") return true;
  if (base === "tile_hedge") return outside(ROOM, x, z);
  if (base === "cut") return out || (y > 2.5 && near([...DECK_PALMS, [-14.7, -9.6]], x, z, 4));
  if (!TRUNKS.has(colour)) return false;
  return (outside(ROOM, x, z, 1) && y > -1.9) || (y > 0.1 && near([...DECK_PALMS, [-14.7, -9.6]], x, z, 1.6));
}

export function plantLagoon(w, root) {
  if (!plantsReady()) return;
  uproot(root, oldPlanting);
  const P = planter(w, root, 23),
    { r, put, row } = P,
    ground = groundOf(root, /tile_sand/, SAND);
  const palm = (x, z, height, lean = 1.5, far = true) =>
    put("coconutPalm", x, z, {
      y: ground(x, z) - 0.1,
      height: Math.round(height),
      lean,
      far,
      turn: r() * 6.3,
    });
  // the far side: two loose ranks on the dunes, the sunset between their trunks
  row(ROOM.minZ - 6, ROOM.maxZ + 12, 5.4, (z) =>
    palm(ROOM.maxX + 4 + r() * 3, z, 7 + r() * 4, 1 + r() * 1.6),
  );
  row(ROOM.minZ - 8, ROOM.maxZ + 14, 7.5, (z) => palm(ROOM.maxX + 11 + r() * 6, z, 8 + r() * 4));
  // past the open end
  for (const x of [-14, -9.5, 8, 13, 18, 23]) palm(x + r(), ROOM.maxZ + 7 + r() * 4, 7 + r() * 3);
  // behind the beach house, over its thatch
  row(ROOM.minX - 4, ROOM.maxX + 8, 6, (x, i) => {
    if (i % 2) put("oak", x, -27 - r() * 4, { y: SAND, scale: 1.45 + r() * 0.3, tint: [0.9, 1, 0.85] });
    else palm(x, -26 - r() * 3, 12 + r() * 2);
  });
  // (under the game's camera: palms far out, for the Coach Cam)
  for (const z of [-30, -19, -8, 4, 16, 28]) palm(-26 - r() * 6, z + r() * 3, 8 + r() * 2);
  // the deck's two palms, through their square openings
  for (const [i, [x, z]] of DECK_PALMS.entries())
    put("coconutPalm", x, z, { y: 0, height: 5 + i, lean: 0.7, turn: i ? 2.6 : 0.6 });
  // the thick skirt along the boardwalk's foot (its plants' heads just over the deck)
  const skirt = (x, z, i) => {
    const y = ground(x, z) - 0.05,
      k = i % 5;
    if (k === 0) put("monstera", x, z, { y, scale: 1.9 + r() * 0.5 });
    else if (k === 1) put("paradise", x, z, { y, scale: 1.35 + r() * 0.3, banana: true });
    else if (k === 2) put("hibiscus", x, z, { y, scale: 1.5 + r() * 0.4 });
    else if (k === 3) put("paradise", x, z, { y, scale: 1.8 + r() * 0.3 });
    else put("fanPalm", x, z, { y, height: 2, scale: 1.1, far: true });
  };
  row(ROOM.minZ, ROOM.maxZ, 1.9, (z, i) => skirt(ROOM.maxX + 1.3 + r() * 0.7, z, i));
  row(ROOM.minX, -4.6, 1.8, (x, i) => skirt(x, ROOM.maxZ + 1.3 + r() * 0.8, i + 2));
  row(4.6, ROOM.maxX + 1, 1.8, (x, i) => skirt(x, ROOM.maxZ + 1.3 + r() * 0.8, i + 4));
  // by the beach house's two ends
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++) skirt((s < 0 ? -18.2 : 19) + r() * 1.6 * s, -19.5 + i * 1.3, i);
  for (const [x, z] of [
    [-4.9, 14.6],
    [4.9, 14.6],
  ])
    put("orchid", x, z, { y: ground(x, z), scale: 2.2 });
  // beach grass on the dunes
  for (let i = 0; i < 52; i++) {
    const x = ROOM.maxX + 2.5 + r() * 16,
      z = ROOM.minZ - 6 + r() * 44;
    put("beachGrass", x, z, { y: ground(x, z) - 0.05, scale: 1.2 + r() * 0.8 });
  }
  P.done();
}
