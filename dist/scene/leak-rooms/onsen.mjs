// The Mountain Hot Springs' furnace room, dressed (its plan: ../../leak-rooms/onsen.mjs; the hooks: top of ../leak-art.mjs).
// (A stand-in until the room's own dressing is in: the Aquatic Centre's.)
import AQUATIC from "./aquatic.mjs";

export default {
  ...AQUATIC,
  id: "onsen",
  puffs: (plan) => [[plan.tank.minX - 0.3, plan.tank.minZ, 2.6]],
};
