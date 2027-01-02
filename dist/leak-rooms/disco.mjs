// The Aqua Disco's plant room (2 January 2027, the creator's: "let's work on 2 more… the exact same, it's a leak, but… a different
// kind of challenge… just a different kind of arrangement"), as plain data for leak-plan.mjs (the frame: aquatic.mjs). The way: a
// hop to a pad of pallets, the pipe from it to the island with the hammer, then right along pallets, back down to a crate and
// across to the tank's plinth, which stands on the LEFT of the far wall.
export default {
  id: "disco",
  dry: { minX: 0, maxX: 7.4, minZ: -8, maxZ: -5.6 },
  water: [
    { minX: 0, maxX: 17, minZ: -5.6, maxZ: 8, name: "first" },
    { minX: 7.4, maxX: 17, minZ: -8, maxZ: -5.6, name: "wide" },
  ],
  poles: [{ minX: 4.8, maxX: 8.2, y: 2.8, z: 0.2, to: 8.6, joints: [] }],
  way: [
    { minX: 4.6, maxX: 8.2, minZ: -3.9, maxZ: -1.6, top: 0.3, kind: "pallets", via: "hop" },
    { minX: 4.4, maxX: 8.6, minZ: 2.0, maxZ: 5.4, top: 0.3, kind: "island", via: "pole", pole: 0 },
    { minX: 10.3, maxX: 12.7, minZ: 4.2, maxZ: 6.8, top: 0.3, kind: "pallets", via: "hop" },
    { minX: 11.6, maxX: 13.8, minZ: 0.1, maxZ: 2.5, top: 0.6, kind: "crate", via: "hop" },
    { minX: 12.6, maxX: 17, minZ: -7.0, maxZ: -1.6, top: 0.3, kind: "plinth", via: "hop" },
  ],
  bench: { minX: 7.75, maxX: 8.5, minZ: 2.1, maxZ: 4.0, top: 1.22, kind: "bench" },
  hammer: { x: 8.1, z: 3.1, y: 1.22, reach: 1.25 },
  tank: { minX: 15.0, maxX: 17, minZ: -5.6, maxZ: -3.2, top: 4.5, kind: "tank" },
  crack: { x: 15.0, z: -4.4, y: 1.55, reach: 1.0 },
  work: [
    { x: 14.6, z: -4.4 },
    { x: 14.6, z: -5.25 },
    { x: 14.6, z: -3.55 },
  ],
  spray: { x: 11.9, z: -3.2 },
  // (the camera slides along the pipe's way where a swing starts, so the landing is in the picture: leak-plan.mjs belowRig)
  leans: [{ x: 6.5, z: -1.9, rx: 3.6, rz: 3.6, dz: 2.4 }],
};
