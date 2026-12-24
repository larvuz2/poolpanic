// Copies the game (../dist) into desktop/game, where the packaged app finds it, and stamps the build so a crash report names it.
//   node scripts/prepare-game.mjs [--tester | --review] [--not-for-upload] [--platform win|mac|linux]
// With --tester (or POOLPANIC_TESTER=1) the copy is a tester build: a tester.json beside the game turns playtest mode on and lets the app post the
// game's log to the report service (desktop/lib.cjs `readTester`), and the build says so in its reports. The Steam build is made without it.
// With --review the copy is the reviewers' variant (context "steam-review": the DEV menu on, nothing else for a developer). Without either it is the
// Steam release (context "steam": dev mode off and unreachable, dist/channel.mjs).
// A Steam build refuses to be made for upload while the app id is Valve's test app 480 or an id is missing: --not-for-upload makes a build that
// says so in its stamp (`notForUpload`), keeps the test hooks, and is packed into a folder with NOT-FOR-UPLOAD in its name (scripts/pack.mjs).
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { DEV_ONLY, desktopDir, readSteamConfig, uploadProblems } from "./steam-lib.mjs";

const source = join(desktopDir, "..", "dist");
const target = join(desktopDir, "game");
if (!existsSync(join(source, "index.html"))) throw new Error("The game is not at " + source);

const flag = (name) => process.argv.includes(name);
const tester = flag("--tester") || process.env.POOLPANIC_TESTER === "1";
const review = flag("--review");
const notForUpload = flag("--not-for-upload") || process.env.POOLPANIC_NOT_FOR_UPLOAD === "1";
const platform = process.argv.includes("--platform")
  ? process.argv[process.argv.indexOf("--platform") + 1]
  : "win";
if (tester && review) throw new Error("--tester and --review are two different builds");

// The guard: a Steam build for upload needs the game's own app id and its depot.
if (!tester && !notForUpload) {
  const problems = uploadProblems(readSteamConfig(), platform);
  if (problems.length) {
    console.error("\nThis build is not allowed to be made for upload:\n  - " + problems.join("\n  - "));
    console.error(
      "\nFix it with `npm run steam:ids -- --app <app id> --win <depot id>` (Steamworks gives both), or, for a build of our own that will never go to Valve,\nadd --not-for-upload.\n",
    );
    process.exit(1);
  }
}

rmSync(target, { recursive: true, force: true });
// A Steam build leaves out what only a developer uses (DEV_ONLY), and what a depot never holds.
const steamBuild = !tester;
// (working notes in Markdown, such as dist/assets/audio/README.md, stay out of a Steam package; licence texts are .txt or LICENSE files and stay)
const isNote = (file) => /\.md$/i.test(file);
cpSync(source, target, {
  recursive: true,
  filter: (file) =>
    !file.endsWith(".DS_Store") &&
    !(steamBuild && isNote(file)) &&
    !(
      steamBuild &&
      DEV_ONLY.some(
        (dir) =>
          file === join(source, dir) ||
          file.startsWith(join(source, dir) + "/") ||
          file.startsWith(join(source, dir) + "\\"),
      )
    ),
});

// The same file Netlify stamps (stamp-version.mjs): `context: "steam"` tells a report it came from the desktop build.
const git = (...args) => {
  try {
    return execFileSync("git", args, { cwd: join(desktopDir, ".."), encoding: "utf8" }).trim();
  } catch {
    return "";
  }
};
const pkg = JSON.parse(readFileSync(join(desktopDir, "package.json"), "utf8"));
const build = {
  commit: git("rev-parse", "--short", "HEAD") || "dev",
  context: tester ? "desktop-test" : review ? "steam-review" : "steam",
  branch: git("rev-parse", "--abbrev-ref", "HEAD"),
  built: new Date().toISOString().slice(0, 16).replace("T", " ") + "Z",
  version: pkg.version,
  ...(notForUpload && !tester && { notForUpload: true }),
};
writeFileSync(
  join(target, "version.mjs"),
  "// Written by desktop/scripts/prepare-game.mjs.\nexport const BUILD = " + JSON.stringify(build) + ";\n",
);

if (tester)
  writeFileSync(
    join(target, "tester.json"),
    JSON.stringify({ reports: "https://poolpanic.netlify.app/api/report", query: "playtest" }, null, 2) +
      "\n",
  );

const size = (dir) =>
  readdirSync(dir, { withFileTypes: true }).reduce(
    (sum, entry) =>
      sum + (entry.isDirectory() ? size(join(dir, entry.name)) : statSync(join(dir, entry.name)).size),
    0,
  );
mkdirSync(target, { recursive: true });
console.log(
  `Game copied to desktop/game (${(size(target) / 1048576).toFixed(1)} MB), build ${JSON.stringify(build)}${tester ? ", a tester build" : review ? ", the reviewers' variant" : ", the Steam release"}${notForUpload && !tester ? ", NOT FOR UPLOAD" : ""}`,
);
