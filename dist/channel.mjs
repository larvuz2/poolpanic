// The release channel, decided in one place (24 December 2026). Which build this is comes from the stamp `desktop/scripts/prepare-game.mjs` writes
// into version.mjs (`BUILD.context`); every developer feature in the game asks this file and nothing else:
//
//   steam         the Steam release: the player's build. No dev mode (whatever a save file, an address or the settings say), no DEV item, no
//                 Developer section in Settings, no Look tuner, no playtest mode or bug button, no reports, no address switches, no link to GitHub.
//   steam-review  the reviewers' variant, for a password-protected beta branch: the release, with the DEV menu on so a reviewer can open any pool,
//                 challenge or incident in one click. Still no playtest, no reports, no tuner, no address switches.
//   desktop-test  the creator's tester builds (playtest mode, reports, dev mode): as they always were.
//   anything else the web and a local checkout: as they always were.
import { GAME_NAME } from "./name.mjs";
import { BUILD } from "./version.mjs";

export const channelOf = (context) =>
  ({ steam: "release", "steam-review": "review", "desktop-test": "tester" })[String(context)] || "web";

export const CHANNEL = channelOf(BUILD.context);
export const RELEASE = CHANNEL === "release";
export const REVIEW = CHANNEL === "review";
// Both Steam builds: nothing for the developer except, in the review variant, the DEV menu.
export const LOCKED = RELEASE || REVIEW;

// What the crash dialog says where a developer's build would offer a GitHub issue. Never an address. The desktop app may put its own words in
// steam.config.json ("support"), which the preload hands to `window.desktop.support`.
export const SUPPORT_LINE = `To get help, open the ${GAME_NAME} page on Steam and use its Discussions.`;
export const supportLine = () => {
  const own = globalThis.desktop?.support;
  return typeof own === "string" && own.trim() ? own.trim().slice(0, 200) : SUPPORT_LINE;
};

// A Steam build's address carries nothing: whatever it was started with (a stray query, a hash) is dropped before any module reads it, so no switch
// (?debug, ?bisect, ?trial, ?unlockall, ?story, ?playtest, ?dev…) can reach the game. This file is the first module app.mjs imports.
if (LOCKED) {
  try {
    const here = globalThis.location;
    if (here && (here.search || here.hash)) globalThis.history?.replaceState(null, "", here.pathname);
  } catch {}
}

// Online co-op over Steam. The tester builds and the web have it (the creator tests it on two machines); a Steam build (release or reviewers') only when
// steam.config.json says "coop": true, which the desktop app hands the page as `window.desktop.coop`.
export const coopEnabled = () => !LOCKED || globalThis.desktop?.coop === true;
