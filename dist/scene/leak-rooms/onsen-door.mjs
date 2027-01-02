// The way down to the furnace room on the hot springs' deck. (A stand-in: the plant rooms' steel door, with its own sign.)
import AQUATIC from "./aquatic.mjs";

// The dressing's `door` (the hooks: top of ../leak-art.mjs).
export const DOOR = {
  ...AQUATIC.door,
  sign: { text: "FURNACE ▼", ink: "#0d2036", plate: "#ffd34a" },
  upperSign: { text: "WAY OUT", ink: "#0d2036", plate: "#d9a91c" },
};
