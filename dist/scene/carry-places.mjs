// Where each thing a coach carries sits over his head (30 November 2026: the creator placed every item on Coach Waters in the
// Coach Carry Bench, "apply the same settings for all as waters"). Each: x, y, z in metres from the midpoint between his two
// hands (the hand bones) in the CarryUp pose, in the coach's own frame (x to his left, y up, z forward); rx, ry, rz the item's
// turn in degrees (three.js Euler XYZ); s its size, times the game's own (the item as scene.mjs carryObject makes it). The same
// for every coach, from his own hands (coach-model.mjs liftCarry), raised only where his head stands higher over his hands than
// Waters' does (REF_HEADROOM: Rivers' hair, Fontaine's afro), so it clears every head as it clears his. The river's and the
// waves' tube (`tube`, the fins there) was not placed: it keeps the game's own placement (fitOverhead).
//
// To change one: place it in the bench (claude.ai/artifact/8QWmoNXUH2oNsAE1eZJgxW), Save, and copy its numbers here.
export const CARRY_PLACES = {
  fins: { x: 0, y: 0.7073, z: 0.0993, rx: 0, ry: 0, rz: 0, s: 2 },
  lifering: { x: 0, y: 0.8217, z: 0, rx: 0, ry: 0, rz: 0, s: 1 },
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
};
// How far the top of Coach Waters' head (his cap) stands over his hands' midpoint in the CarryUp pose, metres: the placements
// were made over it.
export const REF_HEADROOM = 0.04;
