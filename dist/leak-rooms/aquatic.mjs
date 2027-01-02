// The Aquatic Centre's plant room (the second layout, 11 December 2026), as plain data for leak-plan.mjs (`makePlan`). The room's
// own frame, metres: x from 0 (the near side) to 17 (the far wall), z from -8 (left) to 8 (right), heights from its floor. The way,
// in order: the dry floor, (the pipe), the workbench's island, two pallets and a crate across the flood, the tank's plinth.
export default {
  id: "aquatic",
  // The dry floor at the stairs' foot, and the flood: the first stream (under the pipe) and the rest of the floor.
  dry: { minX: 0, maxX: 10, minZ: -8, maxZ: -4.6 },
  water: [
    { minX: 0, maxX: 17, minZ: -4.6, maxZ: 8, name: "first" },
    { minX: 10, maxX: 17, minZ: -8, maxZ: -4.6, name: "wide" },
  ],
  // The overhead pipes the coach swings on (along x; `to` where the pipe ends as drawn, `joints` more flanges on it).
  poles: [{ minX: 4.6, maxX: 9.6, y: 2.8, z: -2.8, to: 17, joints: [13] }],
  // Every spot on the way after the dry floor, and how it is reached: a hop, or a swing on a pipe.
  way: [
    { minX: 4.2, maxX: 9.8, minZ: -1.0, maxZ: 2.0, top: 0.3, kind: "island", via: "pole", pole: 0 },
    { minX: 1.5, maxX: 3.7, minZ: 3.7, maxZ: 5.9, top: 0.15, kind: "pallet", via: "hop" },
    { minX: 5.4, maxX: 7.6, minZ: 5.4, maxZ: 7.6, top: 0.3, kind: "pallets", via: "hop" },
    { minX: 9.3, maxX: 11.3, minZ: 5.8, maxZ: 7.8, top: 0.6, kind: "crate", via: "hop" },
    { minX: 13.0, maxX: 17, minZ: 3.6, maxZ: 8, top: 0.3, kind: "plinth", via: "hop" },
  ],
  // The workbench at the island's far end and the hammer on it (`y` its head's place; taken from beside it, within `reach`).
  bench: { minX: 8.9, maxX: 9.65, minZ: -0.6, maxZ: 1.6, top: 1.22, kind: "bench" },
  hammer: { x: 9.25, z: 0.5, y: 1.22, reach: 1.25 },
  // The leaking tank against the far wall, its crack on the near face, the places coaches hammer from (the first in front), and
  // where the spray from the crack lands.
  tank: { minX: 15.0, maxX: 17, minZ: 4.6, maxZ: 7.0, top: 4.5, kind: "tank" },
  crack: { x: 15.0, z: 5.8, y: 1.55, reach: 1.0 },
  work: [
    { x: 14.6, z: 5.8 },
    { x: 14.6, z: 4.95 },
    { x: 14.6, z: 6.65 },
  ],
  spray: { x: 12.4, z: 3.2 },
  // (no camera leans: this room's picture is as it always was)
  leans: [],
};
