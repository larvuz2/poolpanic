// The Wave Pool's planting (art pass, 26 December 2026), from the plant library in place of the model's garden: coconut palms
// leaning in groves (their long shadows), sea grape, hibiscus and bird of paradise along the walls, beach grass on the dunes, the
// plan's three palms in their beds with big leaves at their feet. Nothing tall stands on the side under the player's camera.
import { planter, groundOf, outside, TRUNKS, plantsReady, uproot } from "./planting.mjs";

const SAND = -1.95;

function oldPlanting(room, beds) {
  return (cls, colour, x, y, z) => {
    const base = cls.replace(/_n$/, ""),
      out = outside(room, x, z, 0.3),
      bed = (d) => beds.some((b) => Math.hypot(x - b.x, z - b.z) < d);
    if (base === "cut") return (out && y > -1.9) || (y > 1.6 && bed(4.5));
    if (base === "leaf") return out;
    if (TRUNKS.has(colour)) return (out && y > 0.2 && outside(room, x, z, 2)) || (y > 0.5 && bed(1.5));
    return out && (colour === "5f8f3b" || colour === "408a49" || colour === "2a6a3d");
  };
}

export function plantWave(w, root, venue) {
  if (!plantsReady()) return;
  const room = venue.room,
    beds = (venue.furniture || []).filter((f) => f.kind === "palm");
  uproot(root, oldPlanting(room, beds));
  const P = planter(w, root, 89),
    { r, put, row } = P,
    ground = groundOf(root, /tile_sand|tile_pavers/, SAND);
  const palm = (x, z, height) =>
    put("coconutPalm", x, z, {
      y: ground(x, z) - 0.1,
      height: Math.round(height),
      lean: 1.2 + r() * 1.4,
      far: true,
    });
  row(room.minZ - 6, room.maxZ + 10, 5.2, (z) => palm(room.maxX + 3.5 + r() * 4, z, 7 + r() * 4));
  row(room.minZ - 8, room.maxZ + 12, 8, (z) => palm(room.maxX + 12 + r() * 6, z, 8 + r() * 4));
  row(room.minX - 2, room.maxX + 6, 5.5, (x) => palm(x, room.maxZ + 6 + r() * 4, 7 + r() * 3));
  row(room.minX - 4, room.maxX + 6, 6.5, (x) => palm(x, room.minZ - 9 - r() * 4, 10 + r() * 3));
  for (const z of [-28, -16, -5, 8, 22]) palm(-27 - r() * 5, z, 7 + r() * 2);
  const bush = (x, z, i) => {
    const y = ground(x, z) - 0.05,
      k = i % 4;
    if (k === 0) put("monstera", x, z, { y, scale: 1.8 + r() * 0.5 });
    else if (k === 1) put("hibiscus", x, z, { y, scale: 1.4 + r() * 0.5 });
    else if (k === 2) put("paradise", x, z, { y, scale: 1.5 + r() * 0.3 });
    else put("fanPalm", x, z, { y, height: 2, far: true });
  };
  row(room.minZ, room.maxZ, 2.1, (z, i) => bush(room.maxX + 1.2 + r(), z, i));
  row(room.minX, room.maxX, 2.1, (x, i) => bush(x, room.maxZ + 1.2 + r(), i + 2));
  for (let i = 0; i < 60; i++) {
    const far = i % 2 === 0,
      x = far ? room.maxX + 2 + r() * 14 : room.minX - 2 + r() * 34,
      z = far ? room.minZ - 4 + r() * 40 : room.maxZ + 2 + r() * 10;
    put("beachGrass", x, z, { y: ground(x, z) - 0.05, scale: 1.1 + r() * 0.8 });
  }
  // the plan's palms, in their beds, big leaves at their feet
  for (const [i, b] of beds.entries()) {
    const inward = Math.atan2(-b.z, -b.x);
    put("coconutPalm", b.x, b.z, {
      y: 0.35,
      height: b.x < -10 && Math.abs(b.z) < 8 ? 3 : 5,
      lean: 0.4,
      turn: -inward + Math.PI,
      scale: 0.9,
    });
    put("monstera", b.x, b.z, { y: 0.3, scale: 0.75, variant: i });
  }
  P.done();
}
