// The Palm House Baths' planting (art pass, 26 December 2026), from the plant library: tall kentia and fan palms and ferns inside
// at the plan's pots, aspidistra and orchids along the glass, and outside a garden: deep trees, cypresses, clipped balls and
// spirals, rose beds against the glasshouse.
import { planter, outside, TRUNKS, plantsReady, uproot } from "./planting.mjs";

const GARDEN = -1.95;

function oldPlanting(room, pots) {
  return (cls, colour, x, y, z) => {
    const base = cls.replace(/_n$/, ""),
      out = outside(room, x, z, 0.4);
    if (base === "tile_canopy" || base === "tile_conifer") return true;
    if (base === "cut" || base === "leaf")
      return out || (y > 0.9 && pots.some((p) => Math.hypot(x - p.x, z - p.z) < 2.6));
    return out && y > GARDEN && TRUNKS.has(colour) && y < 9;
  };
}

export function plantSenior(w, root, venue) {
  if (!plantsReady()) return;
  const room = venue.room,
    pots = (venue.furniture || []).filter((f) => f.kind === "plant");
  uproot(root, oldPlanting(room, pots));
  const P = planter(w, root, 101),
    { r, put, row } = P;
  // inside, standing in the plan's pots
  for (const [i, p] of pots.entries()) {
    const low = p.z > 10;
    put(low ? "aspidistra" : "kentia", p.x, p.z, { y: 0, scale: low ? 1.1 : 1.75, variant: i % 3 });
    put("fern", p.x, p.z, { y: low ? 0.45 : 0.9, scale: 0.8 });
  }
  // the palm house: great kentias and fan palms in the corners and along the glass, ferns and orchids in urns between them,
  // baskets hanging from the iron. All of it in the strip between the deck and the glass, where nobody walks.
  const great = (x, z, i) => {
    put("tub", x, z, { width: 0.3, height: 0.5, pot: i % 2 ? "#e8e2d4" : "#1f6f6a" });
    if (i % 3 === 2) put("fanPalm", x, z, { y: 0.45, height: 2.3, scale: 0.8 });
    else put("kentia", x, z, { y: 0.5, scale: 1.55 + r() * 0.3, variant: i % 3, far: true });
    put("fern", x, z, { y: 0.55, scale: 0.55, far: true });
  };
  const small = (x, z, i) => {
    put("tub", x, z, { width: 0.24, height: 0.55, pot: "#e8e2d4" });
    if (i % 2) put("orchid", x, z, { y: 0.5, scale: 0.7, colour: i % 4 === 1 ? "#e86ac8" : "#f6f0ff" });
    else put("fern", x, z, { y: 0.5, scale: 0.6, far: true });
  };
  const xa = room.maxX - 0.22,
    za = room.maxZ - 0.26,
    zb = room.minZ + 0.6;
  for (const [i, [x, z]] of [
    [xa, zb],
    [xa, za],
    [xa - 1.3, za],
    [room.minX + 0.45, za],
  ].entries())
    great(x, z, i);
  for (let z = zb + 3.2, i = 0; z < za - 2.5; z += 3.9, i++) (i % 3 === 1 ? great : small)(xa, z, i);
  for (let x = room.minX + 3.8, i = 0; x < xa - 2.5; x += 4.3, i++)
    (i % 3 === 1 ? great : small)(x, za, i + 1);
  for (let z = zb + 1.8; z < za - 1; z += 5.2) put("basket", xa - 0.1, z, { y: 2.55, drop: 0.9 });
  for (let x = room.minX + 2.6; x < xa - 1; x += 5.4) put("basket", x, za - 0.05, { y: 2.55, drop: 0.9 });
  // the garden outside, seen through the glass and over it
  // (one tree in blossom or two: an English garden, not an orchard)
  let blossoms = 2;
  const tree = (x, z, i, size = 1) => {
    if (i % 4 === 3) put("cypress", x, z, { y: GARDEN, scale: size * (0.9 + r() * 0.2) });
    else if (i % 4 === 1 && Math.abs(z) < 7 && blossoms-- > 0)
      put("blossomTree", x, z, { y: GARDEN, scale: size * 1.5 });
    else put("oak", x, z, { y: GARDEN, scale: size * (1.1 + r() * 0.35), tint: [1.05, 1.08, 0.95] });
  };
  row(room.minZ - 6, room.maxZ + 6, 5.8, (z, i) => tree(room.maxX + 6 + r() * 3, z, i));
  row(room.minZ - 10, room.maxZ + 12, 9.5, (z, i) => tree(room.maxX + 14 + r() * 4, z, i + 2, 1.3));
  row(room.minX, room.maxX + 6, 5.2, (x, i) => tree(x, room.maxZ + 7 + r() * 3, i + 1));
  row(room.minX - 4, room.maxX + 6, 6.8, (x, i) => tree(x, room.minZ - 9 - r() * 3, i, 1.3));
  for (const z of [-20, -6, 8, 22]) tree(room.minX - 12 - r() * 4, z, 0);
  const bed = (x, z, i, along) => {
    put("flowerBed", x, z, {
      y: GARDEN + 1.0,
      width: 2.6,
      depth: 0.9,
      turn: along ? Math.PI / 2 : 0,
      cell: "rose",
    });
    if (i % 2) put("topiarySpiral", x, z + (along ? 1.7 : 0), { y: GARDEN, scale: 1.6 });
    else put("roseBush", x, z + (along ? 1.7 : 0), { y: GARDEN, scale: 1.8 });
  };
  row(room.minZ, room.maxZ, 4.4, (z, i) => bed(room.maxX + 1.6, z, i, true));
  row(room.minX, room.maxX, 4.4, (x, i) => bed(x, room.maxZ + 1.7, i, false));
  P.done();
}
