// Puts the ids Steamworks gave the app into the two places that need them, in one command:
//   npm run steam:ids -- --app 1234560 --win 1234561 [--linux 1234562] [--mac 1234563] [--support "words for the crash dialog"]
//   npm run steam:ids -- --status        says whether a build made now may go to Valve (what CI asks)
// It fills steam.config.json (the app id, `restartIfNeeded` true, the depots) and writes steam/app_build.vdf (the release) and
// steam/app_build_review.vdf (the reviewers' variant, for a password-protected beta branch). Windows only for the first submission: a system's
// depot is left out of the scripts unless its id is given. `--root <folder>` works on another copy of desktop/ (the checks use it).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import {
  EXCLUDE,
  TEST_APP_ID,
  desktopDir,
  readSteamConfig,
  renderAppBuild,
  uploadProblems,
} from "./steam-lib.mjs";

const args = process.argv.slice(2);
const take = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const root = take("--root") || desktopDir;
const configFile = join(root, "steam.config.json");
const config = readSteamConfig(configFile);
const fail = (message) => {
  console.error("\n" + message + "\n");
  process.exit(1);
};

if (args.includes("--status")) {
  const problems = uploadProblems(config, "win");
  const forUpload = problems.length === 0;
  console.log(
    forUpload
      ? "A build made now may go to Valve."
      : "A build made now is NOT FOR UPLOAD:\n  - " + problems.join("\n  - "),
  );
  if (args.includes("--github-output") && process.env.GITHUB_OUTPUT)
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `for_upload=${forUpload}\nnfu_flag=${forUpload ? "" : "--not-for-upload"}\n`,
    );
  process.exit(0);
}

const id = (name, label) => {
  const v = take(name);
  if (v === undefined) return undefined;
  if (!/^\d{1,10}$/.test(v) || Number(v) <= 0)
    fail(`${name} must be a number from Steamworks (${label}), not "${v}".`);
  return Number(v);
};
const app = id("--app", "the app id"),
  depots = {
    windows: id("--win", "the Windows depot id"),
    linux: id("--linux", "the Linux depot id"),
    macos: id("--mac", "the macOS depot id"),
  };
const support = take("--support");
if (app === undefined && !args.includes("--rewrite"))
  fail("Give the app id: npm run steam:ids -- --app <app id> --win <Windows depot id>");
if (app === TEST_APP_ID && !args.includes("--allow-test-app"))
  fail("480 is Valve's test app (Spacewar), not this game. Use the app id Steamworks gave the game.");

const next = { ...config, ...(app !== undefined && { appId: app }) };
next.restartIfNeeded = next.appId !== TEST_APP_ID;
next.depots = {
  ...(config.depots || {}),
  ...Object.fromEntries(Object.entries(depots).filter(([, v]) => v !== undefined)),
};
if (support !== undefined) next.support = String(support).slice(0, 200);
const ids = [next.appId, ...Object.values(next.depots)];
if (new Set(ids).size !== ids.length)
  fail("An app id and its depots must all be different numbers: " + ids.join(", "));
writeFileSync(configFile, JSON.stringify(next, null, 2) + "\n");

// The build scripts. A depot is the files `npm run pack:<system>` leaves in out/ (out-review/ for the reviewers' variant).
function script(variant) {
  const out = variant === "review" ? "out-review" : "out";
  const list = [
    ["windows", "YOUR_DEPOT_ID_WINDOWS", "win-unpacked", "Windows: the game's .exe at the root of the depot"],
    [
      "linux",
      "YOUR_DEPOT_ID_LINUX",
      "linux-unpacked",
      "Linux: launch option is the game's executable with the argument --no-sandbox",
    ],
    [
      "macos",
      "YOUR_DEPOT_ID_MACOS",
      "mac-arm64",
      "macOS: only the Apple Silicon build is mapped here (one depot cannot hold both folders, and Apple's notarisation is still to do)",
    ],
  ];
  const chosen = list
    .filter(([key]) => key === "windows" || next.depots[key])
    .map(([key, placeholder, dir, note]) => ({
      id: next.depots[key],
      placeholder,
      note,
      map: [`${dir}/*`],
      exclude: EXCLUDE,
    }));
  return renderAppBuild({
    appId: next.appId === TEST_APP_ID && app === undefined ? 0 : next.appId,
    desc:
      variant === "review"
        ? "REVIEWERS ONLY - never set live on default (has the DEV menu)"
        : `RELEASE ${JSON.parse(readFileSync(join(existsSync(join(root, "package.json")) ? root : desktopDir, "package.json"), "utf8")).version}`,
    contentRoot: `../${out}`,
    buildOutput: "../steam/output",
    depots: chosen,
  });
}
mkdirSync(join(root, "steam"), { recursive: true });
writeFileSync(join(root, "steam", "app_build.vdf"), script("release"));
writeFileSync(join(root, "steam", "app_build_review.vdf"), script("review"));
console.log(
  `Steam ids set: app ${next.appId}, depots ${JSON.stringify(next.depots)}, restartIfNeeded ${next.restartIfNeeded}.`,
);
console.log("Written: steam.config.json, steam/app_build.vdf, steam/app_build_review.vdf.");
if (!next.depots.windows) console.log("Note: no Windows depot id yet (--win).");
