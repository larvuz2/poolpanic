// Starts a packed app the way a player's machine would, with software drawing and a fresh data folder, and says whether it came up.
//   node scripts/smoke.mjs <packed folder> [--overlay] [--light] [--shots <folder>] [--arg <extra argument>]
// Two modes. The default needs a build that does not go to Valve (marked NOT FOR UPLOAD, or a tester build): its main process has a test hook
// (POOLPANIC_SMOKE) that waits for the main menu, draws it, reads what the window shows (is there a DEV item, a Developer section…), writes two
// pictures and quits by itself. --light works on any build, the very one that goes to Valve: it only starts it, waits, and reads the app's own log
// (logs/main.log in the data folder) for a window that was shown and a page that loaded, and for nothing that went wrong.
// --overlay forces the overlay's command-line switches on (Steam's `electronEnableSteamOverlay`: in-process GPU, no direct composition), which
// every Steam player's build has and no machine here ever ran (hook mode only). The app is started as Steam starts a game (SteamAppId in the
// environment), so that a build with its real app id does not hand itself over to a Steam that is not here.
import { spawn, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  copyFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("../lib.cjs");
const args = process.argv.slice(2);
const folder = resolve(
  args.find((a, i) => !a.startsWith("--") && !["--shots", "--arg"].includes(args[i - 1])) || "",
);
const take = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const light = args.includes("--light"),
  overlay = args.includes("--overlay");
const shots = take("--shots") ? resolve(take("--shots")) : null;
const extra = args.flatMap((a, i) => (args[i - 1] === "--arg" ? [a] : []));

const appDir = [join(folder, "resources", "app"), join(folder, "Contents", "Resources", "app")].find((d) =>
  existsSync(join(d, "main.cjs")),
);
if (!appDir) {
  console.error("Not a packed app folder: " + folder);
  process.exit(2);
}
const name = lib.parseName(readFileSync(join(appDir, "game", "name.mjs"), "utf8"));
const exe = [join(folder, name.slug + ".exe"), join(folder, name.slug)].find(existsSync);
const config = JSON.parse(readFileSync(join(appDir, "steam.config.json"), "utf8"));

const work = mkdtempSync(join(tmpdir(), "pp-smoke-"));
// --migrate: the data folder is the app's own (under a fresh XDG_CONFIG_HOME or APPDATA), with the saves of the game's earlier name waiting in the
// old folder: the first start must copy them across, once.
const migrate = args.includes("--migrate");
const appData = join(work, "appdata");
const data = migrate ? join(appData, name.slug) : join(work, "data"),
  out = join(work, "out");
mkdirSync(out, { recursive: true });
const SAVED = '{"week":3,"probe":"migrated"}';
if (migrate) {
  const old = name.legacy[0];
  if (!old) {
    console.error("The game has no earlier name to migrate from (LEGACY_SLUGS is empty).");
    process.exit(2);
  }
  mkdirSync(join(appData, old, "saves"), { recursive: true });
  writeFileSync(
    join(appData, old, "saves", "progress.json"),
    lib.buildSaveFile({ "pool-panic.week.v1": SAVED }),
  );
}
const env = {
  ...process.env,
  ...(migrate
    ? process.platform === "win32"
      ? { APPDATA: appData }
      : { XDG_CONFIG_HOME: appData }
    : { POOLPANIC_DATA: data }),
  POOLPANIC_SOFTWARE_GL: "1",
  SteamAppId: String(config.appId),
  SteamGameId: String(config.appId),
  ...(light
    ? {}
    : { POOLPANIC_SMOKE: out, POOLPANIC_STEAM: "1", ...(overlay ? { POOLPANIC_FORCE_OVERLAY: "1" } : {}) }),
};
delete env.ELECTRON_RUN_AS_NODE;
const child = spawn(exe, extra, { env, stdio: ["ignore", "pipe", "pipe"] });
let output = "";
child.stdout.on("data", (d) => (output += d));
child.stderr.on("data", (d) => (output += d));
let exited = null;
child.on("exit", (code, signal) => (exited = { code, signal }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stop = async () => {
  if (exited) return;
  if (process.platform === "win32")
    spawnSync("taskkill", ["/PID", String(child.pid), "/T"]); // a polite close first: the window's own quit path
  else child.kill("SIGTERM");
  for (let i = 0; i < 20 && !exited; i++) await sleep(500);
  if (!exited) {
    if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"]);
    else child.kill("SIGKILL");
    await sleep(500);
  }
};

const problems = [];
const limit = Date.now() + (light ? 30000 : 170000);
if (light) {
  await sleep(25000);
  if (exited) problems.push(`the app was gone after 25 s (exit ${JSON.stringify(exited)})`);
  await stop();
} else {
  while (!exited && Date.now() < limit) await sleep(1000);
  if (!exited) {
    problems.push("the app did not finish the smoke test in time");
    await stop();
  }
}
const logFile = join(data, "logs", "main.log");
const log = existsSync(logFile) ? readFileSync(logFile, "utf8") : "";
const smoke = existsSync(join(out, "smoke.json"))
  ? JSON.parse(readFileSync(join(out, "smoke.json"), "utf8"))
  : null;
if (!log) problems.push("no logs/main.log was written");
for (const bad of [
  /UNCAUGHT EXCEPTION/,
  /UNHANDLED REJECTION/,
  /process is gone/,
  /failed to load/,
  /A process of the app is gone/,
  /console: .*(Uncaught|TypeError|ReferenceError|SyntaxError)/,
])
  for (const line of log.split("\n").filter((l) => bad.test(l))) problems.push("log: " + line.slice(0, 220));
if (!/The window is shown/.test(log)) problems.push("the window was never shown");
if (!/The game's page has loaded/.test(log)) problems.push("the game's page never loaded");
if (!light) {
  if (!smoke) problems.push("no smoke.json: the test hook did not run");
  else {
    if (!smoke.ok) problems.push("the smoke test failed: " + smoke.error);
    if (smoke.crashErrors > 0) problems.push(`the game's own crash log holds ${smoke.crashErrors} error(s)`);
    for (const key of ["menuPicture", "settingsPicture"])
      if (!smoke[key] || smoke[key].colours < 12)
        problems.push(`${key} looks blank (${smoke[key]?.colours ?? 0} colours)`);
    if (overlay && !/switches were forced on \(test\): true/.test(log))
      problems.push("the overlay's switches were not forced on");
  }
  if (exited && exited.code !== 0 && exited.code !== null) problems.push("exit code " + exited.code);
}
if (migrate) {
  const moved = join(data, "saves", "progress.json");
  const kept = join(appData, name.legacy[0], "saves", "progress.json");
  const copy = existsSync(moved) ? lib.readSaveFile(readFileSync(moved, "utf8")) : null;
  if (!copy || copy.keys["pool-panic.week.v1"] !== SAVED)
    problems.push("the old folder's saves were not copied to the new one");
  if (!existsSync(kept)) problems.push("the old folder's saves were removed (they must stay)");
  if (!/copied the saves of the old folder/.test(log))
    problems.push("the log does not say the saves were copied");
}
if (shots && existsSync(out)) {
  mkdirSync(shots, { recursive: true });
  for (const f of readdirSync(out)) copyFileSync(join(out, f), join(shots, (overlay ? "overlay-" : "") + f));
}
console.log(
  JSON.stringify(
    {
      mode: light ? "light" : overlay ? "overlay" : "hook",
      migrate,
      ok: problems.length === 0,
      problems,
      smoke,
      steamLog: log
        .split("\n")
        .filter((l) => /Steam/.test(l))
        .slice(0, 4),
    },
    null,
    2,
  ),
);
if (problems.length && output) console.log("--- the app's output ---\n" + output.slice(-3000));
process.exit(problems.length ? 1 : 0);
