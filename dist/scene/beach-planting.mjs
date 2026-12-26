// Sharkfin Beach's planting (art pass, 26 December 2026), from the plant library: fat palms and thick greenery over the islands
// (their hills were two bare facets), coconut palms with grass at their feet along the shore. Placed as the beach is built
// (scene/beach.mjs `island`, `coast`), made with its one `plants.build`.
import { plants } from "./plants.mjs";

// a spread of turns and sizes that is the same every time
const vary = (n) => (Math.sin(n * 91.7) * 43758.5453) % 1;
const u = (n) => Math.abs(vary(n));

// An island: its sand's top is at 0.15; `height`: its three hills' (the middle one's; 0 for the lighthouse's rock).
export function plantIsland(w, x, z, radius, height) {
  const top = 0.1,
    bushes = [],
    grass = [],
    palms = [];
  if (height)
    for (let h = -1; h <= 1; h++) {
      const hh = height * (h === 0 ? 1 : 0.6),
        hx = radius * 0.54,
        hz = radius * 0.44,
        cz = z + h * radius * 0.46;
      // (greenery all over each hill's dome)
      for (let i = 0; i < 17; i++) {
        const t = (i + 0.5) / 17,
          a = i * 2.39996 + h,
          ring = Math.sin(t * 1.35),
          scale = radius * (0.2 + 0.07 * u(i + h * 31 + x));
        bushes.push({
          x: x + Math.cos(a) * ring * hx * 0.93,
          y: -0.45 + Math.cos(t * 1.35) * hh * 0.93 - scale * 0.45,
          z: cz + Math.sin(a) * ring * hz * 0.93,
          scale,
          turn: a,
          variant: i % 3,
          tint: [0.85 + 0.3 * u(i * 3 + h), 1, 0.85],
        });
      }
    }
  for (let i = 0; i < 4; i++) {
    const a = Math.PI + (i - 1.5) * 0.75 + u(x + i) * 0.3,
      px = x + Math.cos(a) * radius * 0.72,
      pz = z + Math.sin(a) * radius * 0.72;
    palms.push({
      x: px,
      y: top,
      z: pz,
      height: Math.round(3 + u(i + z) * 3),
      lean: 1.6,
      scale: 1.15,
      turn: -a,
      far: true,
    });
    grass.push({ x: px + 0.4, y: top, z: pz + 0.5, scale: 2.2 });
  }
  plants.place(w, "shrub", bushes);
  plants.place(w, "coconutPalm", palms);
  plants.place(w, "beachGrass", grass);
}

// A palm on the shore with grass round its foot.
export function plantShore(w, x, z, height) {
  plants.place(w, "coconutPalm", [
    { x, y: 0, z, height: Math.round(height + 1), lean: 1.5, far: true, turn: u(z) * 6.28 },
  ]);
  plants.place(
    w,
    "beachGrass",
    [0, 1, 2].map((i) => ({
      x: x + Math.cos(i * 2.2 + z) * 0.9,
      y: -0.02,
      z: z + Math.sin(i * 2.2 + z) * 0.9,
      scale: 1.1 + u(i + z) * 0.8,
      turn: i,
    })),
  );
}
