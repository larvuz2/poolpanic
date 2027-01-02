// Senior Aqua Fit's plant room, dressed (its plan: ../../leak-rooms/senior.mjs; the hooks: top of ../leak-art.mjs). For now it
// wears the Aquatic Centre's dress, with its own lamps over its own way and its standing pipes, duck and drips clear of it.
import AQUATIC, { wallLight } from "./aquatic.mjs";
import { wayLights } from "./way-lights.mjs";

export default {
  ...AQUATIC,
  id: "senior",
  lights: (plan) => [...AQUATIC.wallLamps.map(wallLight), ...wayLights(plan)],
  posts: [
    [13.2, 2.4],
    [8.6, 5.6],
  ],
  duck: [8.4, 3.6],
  drips: [
    [13.2, 4.3, 2.4],
    [8.4, 4.3, 10.3],
    [3.2, 2.75, -2.8],
    [17.2, 5.0, 6.3],
    [12.6, 4.2, -3.8],
  ],
  // (no lining: the conservatory's own pool has its mosaic floor)
  basin: { ...AQUATIC.basin, lining: false },
};
