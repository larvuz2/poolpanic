// The potted palms of the Lido Deck and the Sky Pool (art pass, 26 December 2026), from the plant library in place of the models'
// card palms: a palm in each of the plan's planters, flowers trailing round its foot.
import { planter, TRUNKS, plantsReady, uproot } from "./planting.mjs";

// (`soil`: the planters' soil; `height`: the palms')
function plantPalms(w, root, venue, { seed, soil, height, cells, edges }) {
  if (!plantsReady()) return;
  const tubs = (venue.furniture || []).filter((f) => f.kind === "palm");
  uproot(root, (cls, colour, x, y, z) => {
    const base = cls.replace(/_n$/, ""),
      at = (d) => tubs.some((t) => Math.hypot(x - t.x, z - t.z) < d);
    if (base === "cut") return y > soil + 0.3 && at(3.2);
    return y > soil + 0.05 && at(0.8) && (TRUNKS.has(colour) || /^(7a5d40|6b4a2a)$/.test(colour));
  });
  const P = planter(w, root, seed),
    { put } = P;
  for (const [i, t] of tubs.entries()) {
    // (compact fan palms: a coconut's long fronds crossed the whole view from beside them)
    put("fanPalm", t.x, t.z, { y: soil - 0.05, height: height - 1.6 + (i % 3 === 1 ? 0.5 : 0), scale: 0.9 });
    put("flowerBed", t.x, t.z, { y: soil - 0.03, width: 0.95, depth: 0.95, cell: cells[i % cells.length] });
  }
  edges?.(put, venue.room);
  P.done();
}

// The ship's planters along its two rails: white boxes with a navy band, hibiscus, flowers and grasses, a fan palm in some.
function shipRails(put, room) {
  for (const s of [-1, 1])
    for (const [i, x] of [-11.5, -5, 2.5, 9.5, 14].entries()) {
      const z = s > 0 ? room.maxZ - 0.36 : room.minZ + 0.36;
      put("planterBox", x, z, {
        turn: 0,
        length: i % 2 ? 1.6 : 2.4,
        fill: ["flowers", "grass", "flowers"][i % 3],
      });
      // (the third on the far rail stands left of the fish net's board, which it grew through)
      if (i % 2 === 0)
        put("fanPalm", x + (s > 0 && i === 2 ? -0.95 : 0.7), z, {
          y: 0.45,
          height: 1.1,
          scale: 0.7,
          far: true,
        });
    }
  for (const z of [-10, 10]) put("planterBox", room.maxX - 0.34, z, { turn: Math.PI / 2, length: 2.6 });
}
// The roof's: olive trees, troughs of grasses and bird of paradise along its two sides.
function roofSides(put, room) {
  for (const s of [-1, 1]) {
    const z = s > 0 ? room.maxZ - 0.75 : room.minZ + 0.75;
    for (const [i, x] of [-12.6, -10.2, -7.6, -5, -2.4, 0.2, 2.8].entries()) {
      if (s > 0 && x > -1.8) continue; // (the DJ's stage: an olive's leaves came through his screen)
      if (i % 3 === 0) put("olivePot", x, z, { scale: 1.05, pot: "#e8e2d4" });
      else if (i % 3 === 1)
        put("planterBox", x, z, { turn: 0, length: 2, fill: "grass", pot: "#3b3f46", band: "#b08a4a" });
      else {
        put("tub", x, z, { width: 0.4, height: 0.55, pot: "#3b3f46" });
        put("paradise", x, z, { y: 0.45, scale: 0.95 });
      }
    }
  }
}

export const plantCruise = (w, root, venue) =>
  plantPalms(w, root, venue, {
    seed: 151,
    soil: 0.82,
    height: 3,
    cells: ["flowers", "hydrangea"],
    edges: shipRails,
  });
export const plantRoof = (w, root, venue) =>
  plantPalms(w, root, venue, {
    seed: 163,
    soil: 0.87,
    height: 3,
    cells: ["flowers", "rose"],
    edges: roofSides,
  });
