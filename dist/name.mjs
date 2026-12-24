// The game's name, in one place. Every player-visible string in dist/ that names the game reads GAME_NAME from here, and the desktop app reads
// this file too (desktop/lib.cjs `parseName`: the window's title, the executable, the data folder, the error boxes).
//
// To rename the game: `node tools/set-name.mjs "New Name"`. It rewrites this file, the files that cannot import it (index.html's title and labels,
// desktop/package.json, desktop/electron-builder.yml) and lists any place that still says the old name to a player. Nothing else is edited by hand.
//
//   GAME_NAME     what a player reads: "Pool Panic"
//   GAME_SLUG     the same without spaces or punctuation, for the executable, the data folder and the app's id: "PoolPanic"
//   LEGACY_SLUGS  data folders of earlier names: on a first start with no folder of the new name, the desktop app copies the saves across once
//
// Not renamed on purpose: the save keys (`pool-panic.*`), the repository, the co-op protocol's internal ids.
export const GAME_NAME = "No Running!";
export const GAME_SLUG = "NoRunning";
export const LEGACY_SLUGS = ["PoolPanic"];
export const GAME_NAME_UPPER = GAME_NAME.toUpperCase();
