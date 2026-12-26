// The Kids Pool's planting (art pass, 26 December 2026), from the plant library in place of the model's trees: light round trees,
// many of them in blossom, with space between them for the painted seaside town, low flower beds and round bushes outside the
// fence.
import { planter, outside, TRUNKS, plantsReady, uproot } from "./planting.mjs";

const ROOM = { minX: -14.7, maxX: 14.7, minZ: -16.7, maxZ: 13.5 };

function oldPlanting(cls, colour, x, y, z) {
  const base = cls.replace(/_n$/, "");
  if (base === "tile_canopy" || base === "tile_conifer") return true;
  if (base === "cut") return y > 3 || (outside(ROOM, x, z, 3) && y > 0.5);
  return TRUNKS.has(colour) && outside(ROOM, x, z, 1.2);
}

export function plantKids(w, root) {
  if (!plantsReady()) return;
  uproot(root, oldPlanting);
  const P = planter(w, root, 41),
    { r, put, row } = P;
  const LIGHT = [1.18, 1.14, 0.92];
  const tree = (x, z, i, size = 1) => {
    if (i % 3 === 2) put("oak", x, z, { scale: size * (0.85 + r() * 0.2), tint: LIGHT });
    else
      put("blossomTree", x, z, {
        scale: size * (1.25 + r() * 0.35),
        tint: i % 6 === 3 ? [1.12, 1.12, 1.18] : [1, 1, 1],
        core: "#c4708c",
      });
  };
  row(ROOM.minZ - 5, ROOM.maxZ + 6, 4.6, (z, i) => tree(ROOM.maxX + 3.6 + r(), z, i));
  row(ROOM.minZ - 8, ROOM.maxZ + 10, 6.5, (z, i) => tree(ROOM.maxX + 10 + r() * 3, z, i + 2, 1.35));
  row(ROOM.minX, ROOM.maxX + 6, 4.6, (x, i) => tree(x, ROOM.maxZ + 3.8 + r(), i + 1));
  row(ROOM.minX - 3, ROOM.maxX + 10, 6.5, (x, i) => tree(x, ROOM.maxZ + 10 + r() * 3, i, 1.35));
  row(ROOM.minX - 4, ROOM.maxX + 6, 4.8, (x, i) => tree(x, ROOM.minZ - 7.5 - r() * 2, i, 1.75));
  for (const z of [-22, -12, -2, 8, 18]) tree(-24 - r() * 4, z, z & 1, 1.2);
  // low beds and round bushes along the fence's outer side
  const edge = (x, z, i, along) => {
    put("flowerBed", x, z, {
      width: 2.4,
      depth: 0.8,
      turn: along ? Math.PI / 2 : 0,
      cell: ["flowers", "flowers", "hydrangea"][i % 3],
    });
    const at = along ? [x + 0.2, z + 1.5] : [x + 1.5, z + 0.2];
    put(["hydrangea", "topiaryBall", "roseBush", "topiaryBall"][i % 4], at[0], at[1], {
      bare: i % 2 === 1 || undefined,
      scale: 0.9 + r() * 0.35,
    });
  };
  row(ROOM.minZ + 1, ROOM.maxZ - 1, 3, (z, i) => edge(ROOM.maxX + 0.9, z, i, true));
  row(ROOM.minX + 1, ROOM.maxX - 1, 3, (x, i) => edge(x, ROOM.maxZ + 0.9, i, false));
  // two tall palms outside the right-hand fence: their long soft shadows lie across the deck (the sun stands over that side)
  put("coconutPalm", -1.8, 14.9, { height: 12, lean: 1.8, turn: -0.9, scale: 1.15, far: true });
  put("coconutPalm", -5.2, 15.4, { height: 10, lean: 1.2, turn: -2, scale: 1.05, far: true });
  // greenery behind the beach huts (they stand from z = -16.7 back to -20: nothing is planted inside them)
  for (const [i, x] of [-13.9, -11.4, -8.9, -6.45, -4, 4, 6.45, 8.9, 11.4, 13.9].entries()) {
    put("paradise", x, -21.2, {
      banana: i % 3 === 0 || undefined,
      scale: i % 3 === 0 ? 1.8 : 2,
      variant: i % 3,
    });
    put("shrub", x + 0.3, -22.6 - r(), { scale: 1.7 + r() * 0.5 });
    if (i % 4 === 1) put("fanPalm", x, -21.8, { height: 3.4, far: true });
  }
  for (const x of [-1.6, 1.6]) put("flowerBed", x, -17.6, { turn: Math.PI / 2, width: 1.4, depth: 0.6 });
  P.done();
}
