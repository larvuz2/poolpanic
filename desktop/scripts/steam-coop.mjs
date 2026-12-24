// Turns online co-op in the Steam build on or off:  npm run steam:coop -- on|off   (steam.config.json "coop", default off)
// Off: the main menu has no PLAY WITH FRIENDS and an invite or +connect_lobby is ignored (nothing a reviewer could try). Turn it on for a later build,
// after co-op has been played over real Steam on two machines. Tester builds and the web always have it.   `--root <desktop folder>` for a copy.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { desktopDir, readSteamConfig } from "./steam-lib.mjs";

const args = process.argv.slice(2);
const root = args.includes("--root") ? args[args.indexOf("--root") + 1] : desktopDir;
const word = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--root");
const file = join(root, "steam.config.json");
const config = readSteamConfig(file);
if (word !== "on" && word !== "off") {
  console.log(
    `Co-op in the Steam build is ${config.coop === true ? "ON" : "OFF"}. Change it with: npm run steam:coop -- on   (or off)`,
  );
  process.exit(word === undefined ? 0 : 2);
}
writeFileSync(file, JSON.stringify({ ...config, coop: word === "on" }, null, 2) + "\n");
console.log(
  `Co-op in the Steam build is now ${word.toUpperCase()}. Pack the build again for it to take effect.`,
);
