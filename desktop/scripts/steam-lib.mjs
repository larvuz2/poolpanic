// What the packing and uploading scripts share: the Steam ids (steam.config.json), the SteamPipe build script's text, and what a Steam build leaves out.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const here = dirname(fileURLToPath(import.meta.url));
export const desktopDir = join(here, "..");
// (POOLPANIC_STEAM_CONFIG: another config file, for the checks)
export const configFile = process.env.POOLPANIC_STEAM_CONFIG || join(desktopDir, "steam.config.json");
export const TEST_APP_ID = 480; // Valve's own test app (Spacewar)

// Files of the game only a developer uses: a Steam build (the release and the reviewers' variant) leaves them out. Paths are inside dist/.
export const DEV_ONLY = ["hunt"];
// …and the working notes in Markdown (README.md files beside the assets): licence texts are never .md
export const isNote = (file) => /\.md$/i.test(file); // the crash hunt's recorded shift (?bisect=shift, dist/hunt/)

export function readSteamConfig(file = configFile) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}

const isId = (n) => Number.isInteger(n) && n > 0;
// Whether a build made with this config may go to Valve, and what is missing. `platform`: "win" | "mac" | "linux" (the depot that build goes into).
export function uploadProblems(config, platform = "win") {
  const problems = [];
  if (!isId(config.appId)) problems.push("steam.config.json has no app id");
  else if (config.appId === TEST_APP_ID)
    problems.push("the app id is 480, Valve's test app (Spacewar), not this game's");
  if (config.restartIfNeeded !== true)
    problems.push(
      'steam.config.json "restartIfNeeded" is not true (Steam would not relaunch the game started outside it)',
    );
  const depot = { win: "windows", mac: "macos", linux: "linux" }[platform] || platform;
  if (!isId(config.depots?.[depot]))
    problems.push(`the ${depot} depot id is missing (npm run steam:ids -- --app <id> --win <depot id>)`);
  return problems;
}

const q = (s) => `"${s}"`;
// The text of a SteamPipe build script (Valve's format: docs/sdk_uploading.txt, "Simple Build Script"). `depots`: [{ id|null, placeholder, map: [localPath] , exclude: [] }].
// `contentRoot` is relative to the script's own folder. `sep`: "\\" for steamcmd on Windows, "/" for Linux and macOS.
export function renderAppBuild({ appId, desc, contentRoot, buildOutput, depots, sep = "\\", setLive = "" }) {
  const lines = [
    q("AppBuild"),
    "{",
    "\t// Made by `npm run steam:ids` (desktop/scripts/steam-ids.mjs). Upload with steamcmd:",
    '\t//   steamcmd +login <build account> +run_app_build "<full path>/' + 'this file" +quit',
    `\t${q("AppID")} ${q(appId || "YOUR_APP_ID")}`,
    `\t${q("Desc")} ${q(desc)}`,
    '\t// "Preview" "1" only lists what would be uploaded.',
    `\t${q("Preview")} ${q("0")}`,
    "\t// Empty: the upload never goes live by itself. Pick the build in Steamworks > SteamPipe > Builds (a branch, or `default` once the game is approved).",
    `\t${q("SetLive")} ${q(setLive)}`,
    `\t${q("ContentRoot")} ${q(contentRoot.split("/").join(sep) + sep)}`,
    `\t${q("BuildOutput")} ${q(buildOutput.split("/").join(sep) + sep)}`,
    "",
    `\t${q("Depots")}`,
    "\t{",
  ];
  for (const d of depots) {
    lines.push(`\t\t${q(d.id || d.placeholder)}`, "\t\t{");
    if (d.note) lines.push(`\t\t\t// ${d.note}`);
    for (const m of d.map)
      lines.push(
        "\t\t\t" + q("FileMapping"),
        "\t\t\t{",
        `\t\t\t\t${q("LocalPath")} ${q(m.split("/").join(sep))}`,
        `\t\t\t\t${q("DepotPath")} ${q(".")}`,
        `\t\t\t\t${q("Recursive")} ${q("1")}`,
        "\t\t\t}",
      );
    for (const x of d.exclude || []) lines.push(`\t\t\t${q("FileExclusion")} ${q(x)}`);
    lines.push("\t\t}");
  }
  lines.push("\t}", "}", "");
  return lines.join("\n");
}

// What no depot should ever hold: debug symbols, source maps, a stray steam_appid.txt (it makes steam_api answer "not started by Steam"), the tester's file.
export const EXCLUDE = ["*.pdb", "*.map", "*.ilk", "steam_appid.txt", "tester.json", "*.DS_Store"];

export const hasFile = (...p) => existsSync(join(...p));
