// Senior Aqua Fit's plant room (2 January 2027), as plain data for leak-plan.mjs (the frame: aquatic.mjs). The way: the pipe from
// the dry floor to a middle island, a hop to a stack of pallets, a second pipe swung back to the LEFT onto a long pier with the
// hammer, then right along a pallet and a crate to the tank's plinth at the far right.
export default {
  id: "senior",
  dry: { minX: 0, maxX: 6.8, minZ: -8, maxZ: -4.6 },
  water: [
    { minX: 0, maxX: 17, minZ: -4.6, maxZ: 8, name: "first" },
    { minX: 6.8, maxX: 17, minZ: -8, maxZ: -4.6, name: "wide" },
  ],
  poles: [
    { minX: 4.4, maxX: 7.4, y: 2.8, z: -2.8, to: 7.8, joints: [] },
    { minX: 9.9, maxX: 11.9, y: 2.8, z: -3.4, to: 12.3, joints: [] },
  ],
  way: [
    { minX: 3.4, maxX: 7.6, minZ: -1.0, maxZ: 2.0, top: 0.3, kind: "island", via: "pole", pole: 0 },
    { minX: 9.3, maxX: 11.9, minZ: -1.6, maxZ: 1.4, top: 0.3, kind: "pallets", via: "hop" },
    { minX: 9.9, maxX: 16.2, minZ: -7.95, maxZ: -5.2, top: 0.3, kind: "island", via: "pole", pole: 1 },
    { minX: 14.9, maxX: 16.95, minZ: -3.5, maxZ: -1.3, top: 0.3, kind: "pallets", via: "hop" },
    { minX: 14.9, maxX: 16.95, minZ: 0.4, maxZ: 2.6, top: 0.6, kind: "crate", via: "hop" },
    { minX: 13.0, maxX: 17, minZ: 4.3, maxZ: 8, top: 0.3, kind: "plinth", via: "hop" },
  ],
  bench: { minX: 15.3, maxX: 16.05, minZ: -7.9, maxZ: -6.3, top: 1.22, kind: "bench" },
  hammer: { x: 15.65, z: -7.1, y: 1.22, reach: 1.25 },
  tank: { minX: 15.0, maxX: 17, minZ: 5.2, maxZ: 7.6, top: 4.5, kind: "tank" },
  crack: { x: 15.0, z: 6.4, y: 1.55, reach: 1.0 },
  work: [
    { x: 14.6, z: 6.4 },
    { x: 14.6, z: 5.55 },
    { x: 14.6, z: 7.25 },
  ],
  spray: { x: 12.4, z: 4.0 },
  // (the camera slides along the pipe's way where a swing starts, so the landing is in the picture: leak-plan.mjs belowRig)
  leans: [
    { x: 5.9, z: -4.9, rx: 3.2, rz: 3.2, dz: 1.15 },
    { x: 10.9, z: -1.3, rx: 3.5, rz: 3.5, dz: -2.3 },
  ],
};
