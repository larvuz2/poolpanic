// Packs the game for Steam: prepare the game's files, pack a folder with electron-builder, check the folder.
//   node scripts/pack.mjs <win|mac|linux> [--review] [--not-for-upload]      (npm run pack:win, pack:review:win, pack:linux …)
//   npm run pack:win -- --not-for-upload      a build of our own that never goes to Valve: the stamp says so, the test hooks stay in, and it is
//                                             packed into out-NOT-FOR-UPLOAD/ (out-review-NOT-FOR-UPLOAD/), never into the folder app_build.vdf reads
// A build for upload refuses to be made while the app id is Valve's test app 480 or an id is missing (prepare-game.mjs), and is checked by
// verify-build.mjs before this says it is done.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { desktopDir } from "./steam-lib.mjs";

const args = process.argv.slice(2);
const platform = args.find((a) => ["win", "mac", "linux"].includes(a));
if (!platform) {
  console.error("Usage: node scripts/pack.mjs <win|mac|linux> [--review] [--not-for-upload]");
  process.exit(2);
}
const review = args.includes("--review");
const nfu = args.includes("--not-for-upload") || process.env.POOLPANIC_NOT_FOR_UPLOAD === "1";
const out = (review ? "out-review" : "out") + (nfu ? "-NOT-FOR-UPLOAD" : "");

const run = (command, argv, label) => {
  const result = spawnSync(command, argv, {
    cwd: desktopDir,
    stdio: "inherit",
    shell: process.platform === "win32" && command !== process.execPath,
  });
  if (result.status !== 0) {
    console.error(`\n${label} failed (exit ${result.status}).`);
    process.exit(result.status || 1);
  }
};
run(
  process.execPath,
  [
    "scripts/prepare-game.mjs",
    "--platform",
    platform,
    ...(review ? ["--review"] : []),
    ...(nfu ? ["--not-for-upload"] : []),
  ],
  "Preparing the game",
);
const builder = join(desktopDir, "node_modules", "electron-builder", "cli.js");
const target = { win: ["--win", "--x64"], mac: ["--mac", "--x64", "--arm64"], linux: ["--linux", "--x64"] }[
  platform
];
run(process.execPath, [builder, ...target, "--dir", `-c.directories.output=${out}`], "electron-builder");

const folder = { win: "win-unpacked", linux: "linux-unpacked", mac: "mac-arm64" }[platform];
console.log(`\nPacked into desktop/${out}/${folder}. Checking it…\n`);
run(
  process.execPath,
  [
    "scripts/verify-build.mjs",
    join(out, folder),
    ...(review ? ["--review"] : []),
    ...(nfu ? ["--allow-not-for-upload"] : []),
  ],
  "The check of the packed folder",
);
console.log(
  nfu
    ? `\nDone: ${out}/${folder} is NOT FOR UPLOAD (our own tests only).`
    : `\nDone: ${out}/${folder} may go to Valve. Next: npm run steam:upload-kit -- ${out}/${folder}${review ? " --review" : ""}`,
);
