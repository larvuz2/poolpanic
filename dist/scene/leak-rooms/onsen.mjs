// The Mountain Hot Springs' furnace room, dressed (its plan: ../../leak-rooms/onsen.mjs; the hooks: top of ../leak-art.mjs): the cellar
// of the bathhouse. The big furnace is onsen-furnace.mjs, the frozen floor and its spikes onsen-ice.mjs, the door on the deck
// onsen-door.mjs.
// (A stand-in until the room's own dressing is in: the Aquatic Centre's concrete.)
import AQUATIC from "./aquatic.mjs";
import { buildFurnace, syncFurnace, furnaceLights } from "./onsen-furnace.mjs";
import { buildIce, syncIce } from "./onsen-ice.mjs";
import { DOOR } from "./onsen-door.mjs";

const { "leak-tank-leaking": _tank, ...machines } = AQUATIC.machines;
export default {
  ...AQUATIC,
  id: "onsen",
  // (the furnace's own lamps first: syncFurnace turns them up and down by their place in this list)
  lights: (plan) => [...furnaceLights(plan), ...AQUATIC.lights(plan)],
  platforms: { ...AQUATIC.platforms, tank: null },
  machines,
  posts: [],
  duck: null,
  drips: [],
  beacon: null,
  flood: null,
  puffs: (plan) => [[plan.tank.minX - 0.3, plan.tank.minZ, 2.6]],
  bed: buildIce,
  extra: buildFurnace,
  sync(w, art, sim, time, on) {
    syncFurnace(w, art, sim, time, on);
    syncIce(w, art, sim, time, on);
  },
  door: DOOR,
};
