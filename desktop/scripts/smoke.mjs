// Starts a packed app the way a player's machine would, with software drawing and a fresh data folder, and says whether it came up.
//   node scripts/smoke.mjs <packed folder> [--overlay] [--light] [--migrate] [--spaces] [--shots <folder>] [--arg <extra argument>]
// Modes. The default needs a build that does not go to Valve (marked NOT FOR UPLOAD, or a tester build): its main process has a test hook
// (POOLPANIC_SMOKE) that waits for the main menu, draws it, reads what the window shows (is there a DEV item, a Developer section…), changes a save
// key and waits for it to reach the progress file, writes two pictures and quits by itself. --light works on any build, the very one that goes to
// Valve: it only starts it, waits, and reads the app's own log (logs/main.log in the data folder) for a window that was shown and a page that loaded,
// and for nothing that went wrong. --overlay forces the overlay's command-line switches on (Steam's `electronEnableSteamOverlay`: in-process GPU,
// no direct composition), which every Steam player's build has. The app is started as Steam starts a game (SteamAppId in the environment), so that a
// build with its real app id does not hand itself over to a Steam that is not here.
//   --migrate  the game's earlier name's saves wait in that name's folder in the machine's real roaming folder (on Windows Electron asks the system,
//              not %APPDATA%, so the real one is used: it refuses to run when either folder is already there unless CI is set, and removes what it
//              made); the first start copies them across, the old folder stays as it was; a second start, after the new folder's save was changed,
//              never copies the old one over it again. (Linux: a fresh XDG_CONFIG_HOME.)
//   --spaces   the data folder at `…/Zoë Ünal/<the game's name>` (a space, non-ASCII letters, the name's own punctuation) and the packed folder itself
//              copied under such a path: the menu must draw, the save must be written, and the app must write nothing into its own folder (every file listed with its size and time before and after: identical).
import { spawn, spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  statSync,
  copyFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("../lib.cjs");
const args = process.argv.slice(2);
const folder = resolve(
  args.find((a, i) => !a.startsWith("--") && !["--shots", "--arg"].includes(args[i - 1])) || "",
);
const take = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const light = args.includes("--light"),
  overlay = args.includes("--overlay"),
  migrate = args.includes("--migrate"),
  spaces = args.includes("--spaces"),
  quit = args.includes("--quit");
const shots = take("--shots") ? resolve(take("--shots")) : null;
const extra = args.flatMap((a, i) => (args[i - 1] === "--arg" ? [a] : []));
const win = process.platform === "win32";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const appDirOf = (root) =>
  [join(root, "resources", "app"), join(root, "Contents", "Resources", "app")].find((d) =>
    existsSync(join(d, "main.cjs")),
  );
if (!appDirOf(folder)) {
  console.error("Not a packed app folder: " + folder);
  process.exit(2);
}
const name = lib.parseName(readFileSync(join(appDirOf(folder), "game", "name.mjs"), "utf8"));
const config = JSON.parse(readFileSync(join(appDirOf(folder), "steam.config.json"), "utf8"));

const work = mkdtempSync(join(tmpdir(), "pp-smoke-"));
const problems = [];
const cleanups = [];
const SAVED = '{"week":3,"probe":"migrated"}';
const CHANGED = '{"week":9,"probe":"changed in the new folder"}';
// Where a progress file is: the single saves/progress.json of the old name's folder (and of every version before accounts), and, in the folder this app
// uses now, saves/<SteamID64>/progress.json (no Steam client runs in these tests: saves/local/).
const oldSave = (dataDir) => join(dataDir, "saves", "progress.json");
const saveFile = (dataDir) => join(dataDir, "saves", "local", "progress.json");
const keyOf = (dataDir, file = saveFile) => {
  try {
    return lib.readSaveFile(readFileSync(file(dataDir), "utf8"))?.keys["pool-panic.week.v1"];
  } catch {
    return undefined;
  }
};

// ---- where the app's data and files are for this run ----------------------------------------------------------------------------------------
let packed = folder; // the folder the program is started from
let dataDir = join(work, "data");
let envPlace = {}; // what tells the app where its data is
let exeFound = null;
let before = null;
const listing = (dir) => {
  const out = new Map();
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const f = join(d, e.name);
      if (e.isDirectory()) {
        out.set(f.slice(dir.length) + "/", "dir");
        walk(f);
      } else {
        const st = statSync(f);
        out.set(f.slice(dir.length), st.size + " " + Math.round(st.mtimeMs));
      }
    }
  };
  walk(dir);
  return out;
};
let roaming = null; // --migrate: the folder holding both names' folders
if (spaces) {
  const base = join(work, "Zoë Ünal");
  dataDir = join(base, name.name);
  envPlace = { POOLPANIC_DATA: dataDir };
  packed = join(base, "Pack Folder");
  mkdirSync(base, { recursive: true });
  if (win) {
    // (robocopy: it copes with any characters in a path and any number of files; exit codes below 8 are a success)
    const r = spawnSync(
      "robocopy",
      [folder, packed, "/E", "/NFL", "/NDL", "/NJH", "/NJS", "/NP", "/R:1", "/W:1"],
      { encoding: "utf8" },
    );
    if (r.status >= 8) problems.push(`robocopy failed (${r.status}): ${(r.stdout + r.stderr).slice(-300)}`);
  } else cpSync(folder, packed, { recursive: true });
  if (!existsSync(packed)) problems.push(`the copy of the packed folder is not at ${packed}`);
  // (the program is looked up in the copy)
  exeFound = [join(packed, name.slug + ".exe"), join(packed, name.slug)].find(existsSync);
  // The program's own folder is not locked (Windows permissions made that test unreliable); instead what a player without write rights needs is
  // proved: the app writes nothing into its own folder. Every file with its size and time is listed now and again after the run.
  before = listing(packed);
} else if (migrate) {
  const old = name.legacy[0];
  if (!old) {
    console.error("The game has no earlier name to migrate from (LEGACY_SLUGS is empty).");
    process.exit(2);
  }
  if (win) {
    const asked = spawnSync(
      "powershell",
      ["-NoProfile", "-Command", "[Environment]::GetFolderPath('ApplicationData')"],
      { encoding: "utf8" },
    );
    roaming = asked.stdout.trim();
    if (!roaming) {
      console.error("Could not ask Windows for the roaming folder.");
      process.exit(2);
    }
  } else {
    roaming = join(work, "appdata");
    envPlace = { XDG_CONFIG_HOME: roaming };
  }
  const mine = [join(roaming, name.slug), join(roaming, old)];
  if (win && mine.some(existsSync) && !process.env.CI) {
    console.error(
      `Refusing to run: ${mine.filter(existsSync).join(" and ")} already exists in the real roaming folder (set CI=1 to allow it).`,
    );
    process.exit(2);
  }
  dataDir = join(roaming, name.slug);
  cleanups.push(() => mine.forEach((d) => rmSync(d, { recursive: true, force: true })));
  for (const d of mine) rmSync(d, { recursive: true, force: true });
  mkdirSync(join(roaming, old, "saves"), { recursive: true });
  writeFileSync(oldSave(join(roaming, old)), lib.buildSaveFile({ "pool-panic.week.v1": SAVED }));
} else envPlace = { POOLPANIC_DATA: dataDir };

const exe = exeFound || [join(packed, name.slug + ".exe"), join(packed, name.slug)].find(existsSync);
if (!exe) {
  const seen = (d) => {
    try {
      return readdirSync(d).slice(0, 12).join(", ");
    } catch (e) {
      return "unreadable: " + e.message;
    }
  };
  console.error(
    `No program to start: looked for ${name.slug}.exe and ${name.slug} in ${packed} (it holds: ${seen(packed)}; the source folder ${folder} holds: ${seen(folder)})`,
  );
  process.exit(1);
}

// ---- one start ----------------------------------------------------------------------------------------------------------------------------
async function start(label, leaving = "", value = "") {
  const out = join(work, "out-" + (label || "run").replace(/\W/g, ""));
  mkdirSync(out, { recursive: true });
  const env = {
    ...process.env,
    ...envPlace,
    POOLPANIC_SOFTWARE_GL: "1",
    SteamAppId: String(config.appId),
    SteamGameId: String(config.appId),
    ...(light
      ? {}
      : {
          POOLPANIC_SMOKE: out,
          POOLPANIC_STEAM: "1",
          ...(overlay ? { POOLPANIC_FORCE_OVERLAY: "1" } : {}),
          ...(leaving ? { POOLPANIC_SMOKE_QUIT: leaving, POOLPANIC_SMOKE_QUIT_VALUE: value } : {}),
        }),
  };
  delete env.ELECTRON_RUN_AS_NODE;
  // (a program just copied can be held for a moment by the machine's own virus scan, and then refuses to start with EPERM: tried again a few times)
  let child;
  for (let attempt = 1; ; attempt++) {
    try {
      child = spawn(exe, extra, { env, stdio: ["ignore", "pipe", "pipe"] });
      break;
    } catch (error) {
      if (attempt >= 4 || !["EPERM", "EBUSY", "EACCES"].includes(error.code)) {
        if (win)
          error.message +=
            " | permissions: " +
            spawnSync("icacls", [exe], { encoding: "utf8" }).stdout.replace(/\s+/g, " ").slice(0, 400);
        throw error;
      }
      console.error(`starting ${exe} failed (${error.code}), attempt ${attempt} of 4: waiting`);
      await sleep(5000);
    }
  }
  let output = "";
  child.stdout.on("data", (d) => (output += d));
  child.stderr.on("data", (d) => (output += d));
  let exited = null;
  let exitedAt = 0;
  child.on("exit", (code, signal) => {
    exited = { code, signal };
    exitedAt = Date.now();
  });
  let politeSaid = "",
    stopBegan = 0,
    quitMs = null,
    forced = false;
  const stop = async () => {
    if (exited) return;
    stopBegan = Date.now();
    if (win) {
      // a polite close first: the window's own quit path
      // (a WM_CLOSE posted to the program's visible windows, as the X sends it; what it found is kept for the message if the app does not quit)
      const script = join(dirname(fileURLToPath(import.meta.url)), "close-window.ps1");
      const r = spawnSync(
        "powershell",
        ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-RootPid", String(child.pid)],
        {
          encoding: "utf8",
        },
      );
      politeSaid = `windows (exit ${r.status}): ${(r.stdout + r.stderr).trim().replace(/\s+/g, " ").slice(0, 700)}`;
    } else child.kill("SIGTERM");
    for (let i = 0; i < 40 && !exited; i++) await sleep(250);
    if (exited) quitMs = exitedAt - stopBegan; // (corrected below from the app's own log: the closing script itself takes a while to start)
    if (!exited) {
      forced = true;
      if (win) spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"]);
      else child.kill("SIGKILL");
      await sleep(500);
    }
  };
  const found = [];
  const limit = Date.now() + (light ? 30000 : 170000);
  if (leaving) {
    // The app leaves by itself (QUIT or the X, a progress key changed a moment before; "-hang": the page stuck in an endless loop): wait for the process to go.
    while (!exited && Date.now() < limit) await sleep(250);
    if (!exited) {
      found.push("the app never left");
      await stop();
    }
  } else if (light) {
    await sleep(25000);
    if (exited) found.push(`the app was gone after 25 s (exit ${JSON.stringify(exited)})`);
    await stop();
    // Valve closes the window with its X: the polite close (a WM_CLOSE, as Alt+F4 sends) must make the app quit by itself (how fast is judged below,
    // from the app's own log: the closing script alone took a minute to start on a busy machine).
    if (forced || quitMs === null)
      found.push(`the app did not quit when its window was closed (it had to be killed); ${politeSaid}`);
    else console.error(`quit in ${quitMs} ms after a polite close`);
  } else {
    while (!exited && Date.now() < limit) await sleep(1000);
    if (!exited) {
      found.push("the app did not finish the smoke test in time");
      await stop();
    }
  }
  const logFile = join(dataDir, "logs", "main.log");
  const log = existsSync(logFile) ? readFileSync(logFile, "utf8") : "";
  const smoke = existsSync(join(out, "smoke.json"))
    ? JSON.parse(readFileSync(join(out, "smoke.json"), "utf8"))
    : null;
  if (!log) found.push("no logs/main.log was written");
  if (leaving) {
    // What a player who leaves sees and keeps: the last copy of the progress saved and the window out of sight (the app's own lines "Leaving (…)",
    // "Last copy of the progress: saved" and "The app is quitting") within two seconds. The rest is Chromium taking itself down, unseen: on GitHub's
    // machines, which draw in software among busy neighbours, that has taken 1.4 to 4.5 s, and after four the app ends it itself ("the hard way", the
    // net for a page that is stuck: nothing is lost by it, the progress is saved before). The process is gone within eight.
    const lines = log.split("\n"),
      from = lines.findLastIndex((l) => /Leaving \(/.test(l)),
      after = from < 0 ? [] : lines.slice(from),
      when = (l) => Date.parse(l.slice(0, 24)),
      since = (re) => {
        const line = after.find((l) => re.test(l));
        return line ? when(line) - when(after[0]) : null;
      };
    const leftMs = after.length && exitedAt ? exitedAt - when(after[0]) : null,
      sightMs = since(/The app is quitting/),
      saved = after.some((l) => /Last copy of the progress: saved/.test(l)),
      hard = after.some((l) => /Quit ended the hard way/.test(l)),
      hang = /hang/.test(leaving);
    if (leftMs === null) found.push("the app never said it was leaving");
    else {
      if (leftMs > 8000) found.push(`leaving by ${leaving} took ${leftMs} ms (more than 8000)`);
      if (sightMs === null || sightMs > 2000)
        found.push(`leaving by ${leaving}: out of sight after ${sightMs} ms (more than 2000)`);
      if (!hang && !saved) found.push(`leaving by ${leaving}: the last copy of the progress was not saved`);
    }
    console.error(
      `leaving by ${leaving}: out of sight ${sightMs} ms after it began, ${saved ? "the progress saved" : "the page did not answer"}; gone after ${leftMs} ms, ${hard ? "ended by the app" : "a clean end"}`,
    );
    return { leftMs, hard, found: found.map((p) => `[${label}] ${p}`), smoke, log, output };
  }
  for (const bad of [
    /UNCAUGHT EXCEPTION/,
    /UNHANDLED REJECTION/,
    /process is gone/,
    /failed to load/,
    /A process of the app is gone/,
    /console: .*(Uncaught|TypeError|ReferenceError|SyntaxError)/,
  ])
    // (what the log says after the test began to stop the app is the stopping's own: not counted)
    for (const line of log
      .split("\n")
      .filter((l) => bad.test(l) && !(stopBegan && Date.parse(l.slice(0, 24)) >= stopBegan - 1000)))
      found.push("log: " + line.slice(0, 220));
  if (light && win && !/The window is being closed/.test(log))
    found.push("the polite close never reached the window (the log has no 'The window is being closed')");
  if (!/The window is shown/.test(log)) found.push("the window was never shown");
  if (!/The game's page has loaded/.test(log)) found.push("the game's page never loaded");
  if (!light) {
    if (!smoke) found.push("no smoke.json: the test hook did not run");
    else {
      if (!smoke.ok) found.push("the smoke test failed: " + smoke.error);
      if (smoke.crashErrors > 0) found.push(`the game's own crash log holds ${smoke.crashErrors} error(s)`);
      for (const key of ["menuPicture", "settingsPicture"])
        if (!smoke[key] || smoke[key].colours < 12)
          found.push(`${key} looks blank (${smoke[key]?.colours ?? 0} colours)`);
      if (!smoke.saved)
        found.push("a changed save key never reached saves/local/progress.json in " + dataDir);
      if (overlay && !/switches were forced on \(test\): true/.test(log))
        found.push("the overlay's switches were not forced on");
    }
    if (exited && exited.code !== 0 && exited.code !== null) found.push("exit code " + exited.code);
  }
  if (shots && existsSync(out)) {
    mkdirSync(shots, { recursive: true });
    for (const f of readdirSync(out))
      copyFileSync(join(out, f), join(shots, (overlay ? "overlay-" : "") + f));
  }
  // How long quitting really took: from the moment the window got the close (the app's own log says when) to the process being gone. The limits are
  // those of leaving, above: out of sight within two seconds, gone within eight. (Five in all was tighter than the app's own net for a page that
  // does not answer, one second and then four: a slow machine took 5.6 s and failed a good build, 2 January 2027.)
  if (light && exited && !forced) {
    const when = (re) => {
        const line = log.split("\n").find((l) => re.test(l));
        return line ? Date.parse(line.slice(0, 24)) : NaN;
      },
      closed = when(/The window is being closed/),
      sightMs = when(/The app is quitting/) - closed;
    if (closed) quitMs = exitedAt - closed;
    if (quitMs > 8000)
      found.push(`the app took ${quitMs} ms to be gone after its window was closed (more than 8000)`);
    if (sightMs > 2000)
      found.push(`the app was out of sight ${sightMs} ms after its window was closed (more than 2000)`);
  }
  const quitLog = log.split("\n").filter((l) => /being closed|is quitting|has quit|Quitting took/.test(l));
  return { quitMs, quitLog, found: found.map((p) => (label ? `[${label}] ` : "") + p), smoke, log, output };
}

let first = { log: "", output: "", smoke: null };
const leavingReport = [];
try {
  if (quit) {
    // QUIT and the window's X, each a moment after a progress key changed (the key must be there at the next start), and with the page stuck (the process
    // must be gone in time whatever the page does).
    for (const [mode, again] of [
      ["quit", true],
      ["close", true],
      ["quit-hang", false],
      ["close-hang", false],
    ]) {
      dataDir = join(work, "data-" + mode);
      envPlace = { POOLPANIC_DATA: dataDir };
      const value = "p" + Date.now() + mode;
      const one = await start(mode, mode, value);
      problems.push(...one.found);
      leavingReport.push({ mode, leftMs: one.leftMs, hard: one.hard });
      if (again) {
        // (the file first: the next start's own test writes its own key into it)
        const file = join(dataDir, "saves", "local", "progress.json");
        if (!existsSync(file) || !readFileSync(file, "utf8").includes(value))
          problems.push(`[${mode}] the progress file did not hold the key changed just before leaving`);
        const next = await start(mode + " again");
        problems.push(...next.found);
        if (!String(next.smoke?.quitProbe || "").includes(value))
          problems.push(
            `[${mode}] the key changed just before leaving was not there at the next start (${next.smoke?.quitProbe})`,
          );
        first = next;
      }
    }
  } else {
    first = await start(migrate ? "first start" : "");
    problems.push(...first.found);
    if (migrate) {
      const old = join(roaming, name.legacy[0]);
      if (keyOf(dataDir) !== SAVED) problems.push("the old folder's saves were not copied to the new one");
      if (!/copied the saves of the old folder/.test(first.log))
        problems.push("the log does not say the saves were copied");
      if (keyOf(old, oldSave) !== SAVED)
        problems.push("the old folder's saves were changed or removed (they must stay as they were)");
      // The player's progress moves on in the new folder; a second start must not bring the old save back over it.
      mkdirSync(join(dataDir, "saves", "local"), { recursive: true });
      writeFileSync(saveFile(dataDir), lib.buildSaveFile({ "pool-panic.week.v1": CHANGED }));
      const second = await start("second start");
      problems.push(...second.found);
      const lastLaunch = second.log.split("Starting ").pop();
      if (/copied the saves of the old folder/.test(lastLaunch))
        problems.push("the second start copied the old folder's saves again");
      if (keyOf(dataDir) !== CHANGED)
        problems.push("the second start put the old save over the new folder's: " + keyOf(dataDir));
      if (keyOf(old, oldSave) !== SAVED) problems.push("the old folder was changed by the second start");
    }
  }
  if (spaces && before) {
    const after = listing(packed);
    const changes = [];
    for (const [f, v] of after) if (!before.has(f)) changes.push("new: " + f);
    for (const [f, v] of before) {
      if (!after.has(f)) changes.push("gone: " + f);
      else if (after.get(f) !== v) changes.push("changed: " + f);
    }
    if (changes.length)
      problems.push(
        `the app wrote into its own folder (${changes.length}): ${changes.slice(0, 8).join(", ")}`,
      );
    else
      console.error(
        `the program's own folder is untouched: ${before.size} entries, every size and time the same`,
      );
  }
} finally {
  for (const c of cleanups.reverse()) {
    try {
      c();
    } catch {}
  }
  try {
    rmSync(work, { recursive: true, force: true });
  } catch {}
}
console.log(
  JSON.stringify(
    {
      mode: light ? "light" : overlay ? "overlay" : migrate ? "migrate" : spaces ? "spaces" : "hook",
      ok: problems.length === 0,
      problems,
      quitMs: first.quitMs,
      quitLog: first.quitLog,
      leaving: leavingReport.length ? leavingReport : undefined,
      smoke: first.smoke,
      steamLog: first.log
        .split("\n")
        .filter((l) => /Steam/.test(l))
        .slice(0, 4),
    },
    null,
    2,
  ),
);
if (problems.length && first.output) console.log("--- the app's output ---\n" + first.output.slice(-3000));
process.exit(problems.length ? 1 : 0);
