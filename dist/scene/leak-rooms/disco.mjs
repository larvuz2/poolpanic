// The Aqua Disco's plant room, dressed (its plan: ../../leak-rooms/disco.mjs; the hooks: top of ../leak-art.mjs). For now it wears
// the Aquatic Centre's dress, with its own lamps over its own way and its standing pipes, duck and drips clear of it.
import AQUATIC, { wallLight } from "./aquatic.mjs";
import { wayLights } from "./way-lights.mjs";

export default {
  ...AQUATIC,
  id: "disco",
  lights: (plan) => [...AQUATIC.wallLamps.map(wallLight), ...wayLights(plan)],
  posts: [
    [15.6, 1.4],
    [15.4, 6.8],
  ],
  duck: [9.6, 0.2],
  drips: [
    [15.6, 4.3, 1.4],
    [8.4, 4.3, 10.3],
    [3.2, 2.75, -2.8],
    [17.2, 5.0, -4.4],
    [9.4, 4.2, -3.0],
  ],
  // (no lining: the Aqua Disco's own pool has its mirror-ball floor)
  basin: { ...AQUATIC.basin, lining: false },
};
