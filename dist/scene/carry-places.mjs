// Where each thing a coach carries sits over his head: the creator's, placed coach by coach in the Coach Carry Bench
// (claude.ai/artifact/8QWmoNXUH2oNsAE1eZJgxW; first on Coach Waters, 30 November 2026, "apply the same settings for all as waters",
// then on every coach, "I've applied all items for all coaches"). Written by tools/carry-places.mjs from the bench's saved
// placements (the newest saved 2026-11-30): do not edit by hand, place it in the bench, Save, and run the tool.
//
// Each: x, y, z in metres from the midpoint between the coach's two hands (the hand bones) in the CarryUp pose, in his own frame
// (x to his left, y up, z forward); rx, ry, rz the item's turn in degrees (three.js Euler XYZ); s its size, times the game's own
// (the item as scene.mjs carryObject makes it). coach-model.mjs liftCarry puts it there from his own hands. An item a coach has
// no placement for takes Coach Waters' (raised by however much higher this coach's head stands over his hands than Waters' does,
// REF_HEADROOM, so it clears every head as it clears his), or else the game's own placement (fitOverhead). `tube` is the fins
// at the river and the waves.
export const CARRY_PLACES = {
  waters: {
    fins: { x: 0, y: 0.6373, z: 0.0993, rx: 0, ry: 0, rz: 0, s: 1.5 },
    lifering: { x: 0, y: 0.6917, z: 0, rx: 0, ry: 0, rz: 0, s: 0.75 },
    flashlight: { x: -0.135, y: 0.3939, z: 0, rx: 0, ry: 90, rz: 0, s: 1.25 },
    medkit: { x: 0, y: 0.5897, z: -0.016, rx: 0, ry: 0, rz: 0, s: 1.6 },
    chlorine: { x: 0, y: 0.44, z: 0, rx: 0, ry: 0, rz: 0, s: 1.1 },
    relief: { x: -0.0005, y: 0.3382, z: 0, rx: 0, ry: 0, rz: 90, s: 1.25 },
    goggles: { x: 0, y: 0.2766, z: -0.025, rx: 0, ry: 0, rz: 0, s: 1.3 },
    treats: { x: 0, y: 0.4108, z: 0, rx: 0, ry: 0, rz: 0, s: 1.1 },
    mop: { x: 0.75, y: 0.4218, z: 0.0576, rx: 0, ry: 0, rz: 90, s: 1 },
    fishnet: { x: -0.5493, y: 0.0779, z: 0, rx: 0, ry: 90, rz: 0, s: 0.6 },
    skimmer: { x: -0.7449, y: 0.19, z: 0, rx: 0, ry: 90, rz: 0, s: 0.6 },
    tray: { x: 0, y: 0.2597, z: 0, rx: 0, ry: 0, rz: 0, s: 1.4 },
  },
  brooks: {
    fins: { x: 0, y: 0.6373, z: 0.0993, rx: 0, ry: 0, rz: 0, s: 1.5 },
    lifering: { x: 0, y: 0.6917, z: 0, rx: 0, ry: 0, rz: 0, s: 0.75 },
    flashlight: { x: -0.135, y: 0.3939, z: 0, rx: 0, ry: 90, rz: 0, s: 1.25 },
    medkit: { x: 0, y: 0.5897, z: -0.016, rx: 0, ry: 0, rz: 0, s: 1.6 },
    chlorine: { x: 0, y: 0.44, z: 0, rx: 0, ry: 0, rz: 0, s: 1.1 },
    relief: { x: -0.0005, y: 0.3382, z: 0, rx: 0, ry: 0, rz: 90, s: 1.25 },
    goggles: { x: 0, y: 0.2766, z: -0.025, rx: 0, ry: 0, rz: 0, s: 1.3 },
    treats: { x: 0, y: 0.4108, z: 0, rx: 0, ry: 0, rz: 0, s: 1.1 },
    mop: { x: 0.75, y: 0.4218, z: 0.0576, rx: 0, ry: 0, rz: 90, s: 1 },
    fishnet: { x: -0.5493, y: 0.0779, z: 0, rx: 0, ry: 90, rz: 0, s: 0.6 },
    tray: { x: 0, y: 0.2597, z: 0, rx: 0, ry: 0, rz: 0, s: 1.4 },
  },
  rivers: {
    fins: { x: 0, y: 0.6373, z: 0.0993, rx: 0, ry: 0, rz: 0, s: 1.5 },
    lifering: { x: 0, y: 0.6917, z: 0, rx: 0, ry: 0, rz: 0, s: 0.75 },
    flashlight: { x: -0.135, y: 0.3939, z: 0, rx: 0, ry: 90, rz: 0, s: 1.25 },
    medkit: { x: 0, y: 0.5897, z: -0.016, rx: 0, ry: 0, rz: 0, s: 1.6 },
    chlorine: { x: 0, y: 0.44, z: 0, rx: 0, ry: 0, rz: 0, s: 1.1 },
    relief: { x: -0.0005, y: 0.3382, z: 0, rx: 0, ry: 0, rz: 90, s: 1.25 },
    goggles: { x: 0, y: 0.2766, z: -0.025, rx: 0, ry: 0, rz: 0, s: 1.3 },
    treats: { x: 0, y: 0.4108, z: 0, rx: 0, ry: 0, rz: 0, s: 1.1 },
    mop: { x: 0.75, y: 0.4218, z: 0.0576, rx: 0, ry: 0, rz: 90, s: 1 },
    fishnet: { x: -0.5493, y: 0.0779, z: 0, rx: 0, ry: 90, rz: 0, s: 0.6 },
    tray: { x: 0, y: 0.2597, z: 0, rx: 0, ry: 0, rz: 0, s: 1.4 },
  },
  storm: {
    fins: { x: 0, y: 0.6373, z: 0.0993, rx: 0, ry: 0, rz: 0, s: 1.5 },
    lifering: { x: 0, y: 0.6917, z: 0, rx: 0, ry: 0, rz: 0, s: 0.75 },
    flashlight: { x: -0.135, y: 0.3939, z: 0, rx: 0, ry: 90, rz: 0, s: 1.25 },
    medkit: { x: 0, y: 0.5897, z: -0.016, rx: 0, ry: 0, rz: 0, s: 1.6 },
    chlorine: { x: 0, y: 0.44, z: 0, rx: 0, ry: 0, rz: 0, s: 1.1 },
    relief: { x: -0.0005, y: 0.3382, z: 0, rx: 0, ry: 0, rz: 90, s: 1.25 },
    goggles: { x: 0, y: 0.2766, z: -0.025, rx: 0, ry: 0, rz: 0, s: 1.3 },
    treats: { x: 0, y: 0.4108, z: 0, rx: 0, ry: 0, rz: 0, s: 1.1 },
    mop: { x: 0.75, y: 0.4218, z: 0.0576, rx: 0, ry: 0, rz: 90, s: 1 },
    fishnet: { x: -0.5493, y: 0.0779, z: 0, rx: 0, ry: 90, rz: 0, s: 0.6 },
    tray: { x: 0, y: 0.2597, z: 0, rx: 0, ry: 0, rz: 0, s: 1.4 },
  },
  fontaine: {
    fins: { x: 0, y: 0.6373, z: 0.0993, rx: 0, ry: 0, rz: 0, s: 1.5 },
    tube: { x: 0, y: 0.71, z: 0, rx: 0, ry: 0, rz: 0, s: 1.584 },
    lifering: { x: 0, y: 0.6917, z: 0, rx: 0, ry: 0, rz: 0, s: 0.75 },
    flashlight: { x: -0.135, y: 0.3939, z: 0, rx: 0, ry: 90, rz: 0, s: 1.25 },
    medkit: { x: 0, y: 0.5897, z: -0.016, rx: 0, ry: 0, rz: 0, s: 1.6 },
    chlorine: { x: 0, y: 0.44, z: 0, rx: 0, ry: 0, rz: 0, s: 1.1 },
    relief: { x: -0.0005, y: 0.3382, z: 0, rx: 0, ry: 0, rz: 90, s: 1.25 },
    goggles: { x: 0, y: 0.2766, z: -0.025, rx: 0, ry: 0, rz: 0, s: 1.3 },
    treats: { x: 0, y: 0.4108, z: 0, rx: 0, ry: 0, rz: 0, s: 1.1 },
    mop: { x: 0.75, y: 0.4218, z: 0.0576, rx: 0, ry: 0, rz: 90, s: 1 },
    fishnet: { x: -0.5493, y: 0.0779, z: 0, rx: 0, ry: 90, rz: 0, s: 0.6 },
    tray: { x: 0, y: 0.2597, z: 0, rx: 0, ry: 0, rz: 0, s: 1.4 },
  },
  marsh: {
    fins: { x: 0, y: 0.6373, z: 0.0993, rx: 0, ry: 0, rz: 0, s: 1.5 },
    lifering: { x: 0, y: 0.6917, z: 0, rx: 0, ry: 0, rz: 0, s: 0.75 },
    flashlight: { x: -0.135, y: 0.3939, z: 0, rx: 0, ry: 90, rz: 0, s: 1.25 },
    medkit: { x: 0, y: 0.5897, z: -0.016, rx: 0, ry: 0, rz: 0, s: 1.6 },
    chlorine: { x: 0, y: 0.44, z: 0, rx: 0, ry: 0, rz: 0, s: 1.1 },
    relief: { x: -0.0005, y: 0.3382, z: 0, rx: 0, ry: 0, rz: 90, s: 1.25 },
    goggles: { x: 0, y: 0.2766, z: -0.025, rx: 0, ry: 0, rz: 0, s: 1.3 },
    treats: { x: 0, y: 0.4108, z: 0, rx: 0, ry: 0, rz: 0, s: 1.1 },
    mop: { x: 0.75, y: 0.4218, z: 0.0576, rx: 0, ry: 0, rz: 90, s: 1 },
    fishnet: { x: -0.5493, y: 0.0779, z: 0, rx: 0, ry: 90, rz: 0, s: 0.6 },
    tray: { x: 0, y: 0.2597, z: 0, rx: 0, ry: 0, rz: 0, s: 1.4 },
  },
};
// How far the top of Coach Waters' head (his cap) stands over his hands' midpoint in the CarryUp pose, metres.
export const REF_HEADROOM = 0.04;
