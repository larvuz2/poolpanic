// The Mountain Hot Springs' furnace room (2 January 2027), as plain data for leak-plan.mjs (the frame: aquatic.mjs). The plant
// rooms' game with another job (incidents/leak.mjs JOBS `furnace`): a pole from the dry floor to a flat rock in the icy water, a
// second pole to the wood store's deck against the right wall, its woodpile where the others have the workbench (`bench`, and
// `hammer`, where the wood is taken, from `from`); then a log raft and a rock to the hearth, where the big furnace stands in the
// middle of the far wall (`tank`) with its mouth toward the room (`crack`: where the wood goes in).
export default {
  id: "onsen",
  dry: { minX: 0, maxX: 7.4, minZ: -8, maxZ: -4.6 },
  water: [
    { minX: 0, maxX: 17, minZ: -4.6, maxZ: 8, name: "first" },
    { minX: 7.4, maxX: 17, minZ: -8, maxZ: -4.6, name: "wide" },
  ],
  poles: [
    { minX: 4.4, maxX: 7.4, y: 2.8, z: -2.8, to: 7.8, joints: [] },
    { minX: 3.4, maxX: 6.2, y: 2.8, z: 3.4, to: 6.9, joints: [] },
  ],
  way: [
    { minX: 3.2, maxX: 7.4, minZ: -1.0, maxZ: 1.6, top: 0.3, kind: "island", via: "pole", pole: 0 },
    { minX: 1.6, maxX: 6.4, minZ: 5.2, maxZ: 7.95, top: 0.3, kind: "island", via: "pole", pole: 1 },
    { minX: 8.1, maxX: 10.2, minZ: 5.9, maxZ: 7.95, top: 0.3, kind: "pallets", via: "hop" },
    { minX: 11.9, maxX: 14.1, minZ: 4.3, maxZ: 6.5, top: 0.45, kind: "crate", via: "hop" },
    { minX: 12.0, maxX: 17, minZ: -2.8, maxZ: 2.6, top: 0.3, kind: "plinth", via: "hop" },
  ],
  bench: { minX: 2.2, maxX: 4.4, minZ: 7.3, maxZ: 7.95, top: 1.22, kind: "bench" },
  hammer: { x: 3.3, z: 7.6, y: 1.22, reach: 1.25, from: { x: 3.3, z: 6.6 } },
  tank: { minX: 14.4, maxX: 17, minZ: -2.2, maxZ: 2.2, top: 4.5, kind: "tank" },
  crack: { x: 14.4, z: 0, y: 1.3, reach: 1.0 },
  work: [
    { x: 13.75, z: 0 },
    { x: 13.85, z: -0.8 },
    { x: 13.85, z: 0.8 },
  ],
  // (nothing bursts out of a furnace: no spray)
  spray: null,
  // (the camera slides along the pole's way where a swing starts, so the landing is in the picture: leak-plan.mjs belowRig)
  leans: [
    { x: 5.9, z: -4.9, rx: 3.2, rz: 3.2, dz: 1.15 },
    { x: 4.8, z: 1.3, rx: 3.5, rz: 3.5, dz: 2.3 },
  ],
};
