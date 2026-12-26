// The Lazy River's jungle (art pass, 26 December 2026), from the plant library in place of the model's planting: giants with
// deep crowns, palms, bamboo, a thick understorey of banana, monstera, fern and bird of paradise outside the walls, vines and
// roots over the walls, orchids, and a few tufts and ferns in the paving's joints by the walls.
import { planter, outside, TRUNKS, plantsReady, uproot } from "./planting.mjs";
import { pieces, drop } from "./plants.mjs";

function oldPlanting(room) {
  return (cls, colour, x, y, z) => {
    const base = cls.replace(/_n$/, ""),
      out = outside(room, x, z, 0.3);
    if (base === "tile_canopy") return true;
    if (!out) return false;
    if (base === "cut") return Math.abs(x) > 8 || z > 0 || y > 5;
    if (base === "tile_hedge") return true;
    return (TRUNKS.has(colour) || colour === "8fb849") && (Math.abs(x) > 8 || z > 0 || y > 5);
  };
}

export function plantRiver(w, root, venue) {
  if (!plantsReady()) return;
  const room = venue.room,
    path = venue.river.samples;
  uproot(root, oldPlanting(room));
  // (the model's dark twigs laid across the coping every half metre read as dirt on the stone, 27 December 2026: out)
  drop(
    pieces(root, (cls, hex) => cls === "matte" && hex === "5a3b22").filter(({ triangles, box }) => {
      return triangles.length <= 20 && box.max.y < 0.2 && box.min.y > -0.05 && box.max.x - box.min.x < 0.7;
    }),
  );
  const P = planter(w, root, 67),
    { r, put, row } = P;
  // (clear of the river where it runs on beyond the walls, of the cave and of the temple)
  const free = (x, z, pad = 4.6) =>
    outside(room, x, z, 0.9) &&
    !(z < room.minZ && z > room.minZ - 9 && Math.abs(x) < 9) &&
    !path.some((s) => Math.hypot(s.x - x, s.z - z) < pad);
  const scatter = (n, side, g0, g1, make) => {
    for (let i = 0, tries = 0; i < n && tries < n * 8; tries++) {
      const g = g0 + r() * (g1 - g0),
        x =
          side === "far"
            ? room.maxX + g
            : side === "near"
              ? room.minX - g
              : room.minX - 6 + r() * (room.maxX - room.minX + 12),
        z =
          side === "back"
            ? room.minZ - g
            : side === "end"
              ? room.maxZ + g
              : room.minZ - 6 + r() * (room.maxZ - room.minZ + 12);
      if (free(x, z)) make(x, z, i++);
    }
  };
  const DEEP = [0.82, 0.96, 0.86];
  for (const [side, giants, palms, bamboo, under] of [
    ["far", 7, 6, 2, 25],
    ["back", 6, 3, 1, 12],
    ["end", 5, 4, 1, 15],
  ]) {
    scatter(giants, side, 6, 20, (x, z, i) =>
      put("oak", x, z, { scale: 1.45 + r() * 0.45, tint: DEEP, variant: i % 3 }),
    );
    scatter(palms, side, 2, 14, (x, z) =>
      put("coconutPalm", x, z, { height: 7 + Math.round(r() * 3), lean: 1.2 + r(), far: true }),
    );
    scatter(bamboo, side, 2, 9, (x, z) => put("bamboo", x, z, { scale: 1.3 + r() * 0.3 }));
    scatter(under, side, 0.8, 7, (x, z, i) => {
      const k = i % 6;
      if (k === 0 || k === 3) put("paradise", x, z, { banana: true, scale: 1.3 + r() * 0.5 });
      else if (k === 1) put("monstera", x, z, { scale: 2 + r() * 0.8 });
      else if (k === 2) put("shrub", x, z, { scale: 1.6 + r(), tint: DEEP });
      else if (k === 4) put("paradise", x, z, { scale: 1.6 + r() * 0.5 });
      else put(r() < 0.5 ? "hibiscus" : "fern", x, z, { scale: 1.5 + r() * 0.4 });
    });
  }
  // under the camera: low and far only
  scatter(5, "near", 12, 22, (x, z) => put("oak", x, z, { scale: 1.2, tint: DEEP }));
  scatter(16, "near", 1, 5, (x, z, i) => put(i % 2 ? "fern" : "shrub", x, z, { scale: 0.9 }));
  // vines and roots over the far wall and the two ends, ferns and tufts in the joints at their foot
  row(room.minZ + 2, room.maxZ - 1, 3.6, (z, i) => {
    // (not over the sleeping idol's SHHH! on the far wall)
    if (Math.abs(z - 7.6) < 1.7) return;
    put("vine", room.maxX - 0.15, z, {
      y: 2.3,
      turn: -Math.PI / 2,
      width: 1.6,
      drop: 1.7,
      roots: i % 4 === 3 || undefined,
    });
    if (i % 2)
      put("orchid", room.maxX + 0.25, z + 1.3, { y: 1.5, colour: i % 4 === 1 ? "#e86ac8" : "#ffb02a" });
  });
  for (const [x, z] of [
    [-13.6, 13.0],
    [-9.5, 13.1],
    [2.5, 13.15],
    [9.8, 13.1],
    [14.6, 8.5],
    [14.65, -3.5],
    [14.6, -14],
    [-14.6, 6],
    [-14.65, -8],
  ])
    put("beachGrass", x, z, { scale: 0.42, tint: [0.6, 1, 0.55] });
  P.done();
}
