"use strict";
// Pool Panic as a desktop app: one window showing the game (../dist, or a copy of it in ./game once packaged) from a privileged
// app://game/ address, Steam through steamworks.js when the Steam client is there, and the player's progress mirrored to a
// plain file that Steam Cloud can sync. Nothing here changes how the game plays: with no Steam it is the same game in a window.
const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  ipcMain,
  net,
  powerMonitor,
  protocol,
  screen,
  session,
  shell,
} = require("electron");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const lib = require("./lib.cjs");
const { createSteam, readConfig, launchLobby } = require("./steam.cjs");

const readText = (file) => {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return "";
  }
};
const bundled = path.join(__dirname, "game");
const GAME_ROOT = fs.existsSync(path.join(bundled, "index.html"))
  ? bundled
  : path.join(__dirname, "..", "dist");

// Which build this is (lib.cjs): what prepare-game.mjs stamped into the game's version.mjs. A Steam build (the release, or the reviewers' variant)
// is LOCKED: no developer tools, no address switches, no tester mode, no environment overrides. A locked build marked "not for upload" (our own
// tests: CI's smoke test) is the same game with the test hooks left in, and is never sent to Valve. SHIPPING is a locked build that may be.
// (A packaged app whose stamp cannot be read is a Steam build that was damaged: it is treated as locked, never as a developer's.)
const BUILD = lib.parseBuild(readText(path.join(GAME_ROOT, "version.mjs"))) || {
  context: app.isPackaged ? "steam" : "local",
};
const LOCKED = lib.isLocked(BUILD);
const SHIPPING = lib.isShipping(BUILD);
// The game's name, as one setting (dist/name.mjs; `node tools/set-name.mjs "New Name"`).
const GAME = lib.parseName(readText(path.join(GAME_ROOT, "name.mjs")));

// Settings from the environment, for trying things on a development machine (none of them is needed to play). A shipping build reads none of
// them (it cannot be made to open developer tools or to add an address query), except where a player may need one: the data folder, full screen,
// software drawing.
const env = process.env;
const DEV = !LOCKED && (env.POOLPANIC_DEV === "1" || !app.isPackaged);
// A tester build (lib.cjs, desktop/README.md): playtest mode is on and the game's log is posted to the report service for the page. It is one
// when a tester.json lies beside the game (the downloads CI makes write it), or when it is run from the source with `--tester` (or the
// environment variable POOLPANIC_TESTER=1, or POOLPANIC_REPORTS=<address> to post to a service of your own). A Steam build is none of these.
const TESTER = (() => {
  if (LOCKED) return null;
  try {
    const file = path.join(GAME_ROOT, "tester.json");
    if (fs.existsSync(file)) return lib.readTester(fs.readFileSync(file, "utf8"), { allowLocal: DEV });
  } catch {}
  if (DEV && (process.argv.includes("--tester") || env.POOLPANIC_TESTER === "1" || env.POOLPANIC_REPORTS))
    return lib.readTester(JSON.stringify({ reports: env.POOLPANIC_REPORTS }), { allowLocal: true });
  return null;
})();
// The hosts a link may open (a Steam build has no link to GitHub).
const HOSTS = LOCKED ? lib.STEAM_HOSTS : undefined;
const QUERY = LOCKED
  ? ""
  : env.POOLPANIC_QUERY
    ? "?" + env.POOLPANIC_QUERY.replace(/^\?/, "") // e.g. "debug&dpr=1"
    : TESTER
      ? "?" + TESTER.query
      : "";
// (CI's smoke test, and only in a build that does not go to Valve.)
const SMOKE = !SHIPPING && env.POOLPANIC_SMOKE ? path.resolve(env.POOLPANIC_SMOKE) : "";
const FORCE_OVERLAY = !SHIPPING && env.POOLPANIC_FORCE_OVERLAY === "1";

// The player's data (settings, the progress mirror, the window's place, the log) lives in one folder with a name that has no spaces, which is what
// Steam's Auto-Cloud paths are written against: %APPDATA%/<slug>, ~/Library/Application Support/<slug>, ~/.config/<slug>. The slug is the game's name
// without spaces or punctuation (dist/name.mjs). After a rename, the first start copies the saves of the old folder across, once.
// A folder that cannot be written (a locked-down machine, a full or read-only disk) used to end the app at once and without a word: the
// single-instance lock lives in it, and a lock that cannot be taken looks like "already running". Now it is tried first (24 December 2026):
// when it fails the player is told in a plain system message, and the game goes on with a temporary folder, saving nothing that lasts.
const folderWritable = (dir) => {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, ".write-test-" + process.pid);
    fs.writeFileSync(probe, "x");
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
};
const WANTED = env.POOLPANIC_DATA || path.join(app.getPath("appData"), GAME.slug);
const UNSAVED_FROM = folderWritable(WANTED) ? "" : WANTED;
const DATA = UNSAVED_FROM ? path.join(os.tmpdir(), GAME.slug + "-unsaved") : WANTED;
const migrated =
  env.POOLPANIC_DATA || UNSAVED_FROM ? "" : lib.migrateSaves(app.getPath("appData"), GAME.slug, GAME.legacy);
app.setPath("userData", DATA);
// The progress file is one per Steam account (saves/<SteamID64>/progress.json: lib.cjs chooseAccount, decided once Steam has started, below); the
// settings of this machine are one file for everybody who plays on it, outside the Cloud (machine.json).
let mirror = null;
const WINDOW_FILE = path.join(DATA, "window.json");
app.setAppUserModelId("com." + GAME.slug.toLowerCase() + ".game");

// The app's own log (logs/main.log in the data folder): what the app did, in a few lines a launch, kept small. It is how a build that misbehaves on a
// machine nobody has is read afterwards (the game's own crash log is the page's).
const LOG_DIR = path.join(DATA, "logs");
const LOG_FILE = path.join(LOG_DIR, "main.log");
try {
  fs.mkdirSync(LOG_DIR, { recursive: true });
  if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > 256 * 1024)
    fs.renameSync(LOG_FILE, path.join(LOG_DIR, "main.previous.log"));
} catch {}
const log = (...args) => {
  const text = args.map((a) => (typeof a === "string" ? a : a?.stack || String(a))).join(" ");
  console.log("[pool-panic]", text);
  try {
    fs.appendFileSync(LOG_FILE, new Date().toISOString() + " " + text + "\n");
  } catch {}
};
process.on("uncaughtException", (error) => log("UNCAUGHT EXCEPTION", error));
process.on("unhandledRejection", (reason) => log("UNHANDLED REJECTION", reason));
log(
  `Starting ${GAME.name} ${app.getVersion()} (${BUILD.context}${BUILD.commit ? " " + BUILD.commit : ""}${BUILD.notForUpload ? ", NOT FOR UPLOAD" : ""}) on ${process.platform} ${process.arch}`,
);
if (migrated) log("First start under this name: copied the saves of the old folder " + migrated);

// ---- Steam: before the app is ready, because the overlay's switches must be on the command line by then ----------------
// Where a player is told to ask for help (steam.config.json "support": words, never an address the game would open).
const SUPPORT = (() => {
  try {
    return String(JSON.parse(readText(path.join(__dirname, "steam.config.json"))).support || "").slice(
      0,
      200,
    );
  } catch {
    return "";
  }
})();
// (Co-op: see below. A tester build or a run from the source always has it; a Steam build only on the config's word.)
const COOP =
  !LOCKED ||
  (() => {
    try {
      return JSON.parse(readText(path.join(__dirname, "steam.config.json"))).coop === true;
    } catch {
      return false;
    }
  })();
const config = readConfig(path.join(__dirname, "steam.config.json"), SHIPPING ? {} : env);
const steam = createSteam({ config, log });
const started = steam.start();
if (TESTER) log("Tester build: playtest mode on, the log goes to " + TESTER.reports);
// What Steam said, in one line the player's data folder keeps (logs/steam.txt: the page's Settings shows the same in words).
const byLauncher = !!(env.SteamAppId || env.SteamGameId); // Steam sets these when it starts a game
const steamLine = (() => {
  if (started.restart)
    return "Steam: the game was not started by Steam, so Steam is starting it (app " + config.appId + ")";
  if (started.available)
    return "Steam: connected as " + (started.name || "?") + (started.deck ? " (a Steam Deck)" : "");
  return "Steam: not connected (" + (started.reason || "unknown") + ")";
})();
log(steamLine);
// Which saves folder this start uses, and the files' mirror (lib.cjs createMirror; a Steam id is personal data: the log says the kind of folder,
// never the id).
mirror = lib.createMirror({ dataDir: DATA, steamId: steam.steamId(), log });
try {
  fs.writeFileSync(path.join(LOG_DIR, "steam.txt"), new Date().toISOString() + " " + steamLine + "\n");
} catch {}
if (!started.available && !started.restart && byLauncher)
  log(
    "WARNING: Steam started this game but its API did not start: achievements, the overlay and Cloud will not work. On a clean Windows machine the usual cause is the missing Visual C++ redistributable (tick it in Steamworks, Installation, Redistributables).",
  );
if (started.available || FORCE_OVERLAY) {
  const ok = steam.enableOverlay({ force: FORCE_OVERLAY });
  if (FORCE_OVERLAY) log("The overlay's command-line switches were forced on (test): " + ok);
}

app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required"); // the music starts with the first click, as in a browser, but never waits for one
// The page's young memory is a bigger room (24 December 2026, Chromium's own trace of one recorded hot springs shift, 1,440 frames): by default it is
// cleaned about 70 times in 24 s, with peaks of 7 to 8 ms, and what survives too early costs a full clean of 7 to 18 ms; with these sizes 5 times, a quarter of the time.
// (`js-flags` is set only here: a second one would replace it. A test build may turn it off with POOLPANIC_GC_DEFAULT=1, to measure.)
if (SHIPPING || env.POOLPANIC_GC_DEFAULT !== "1")
  app.commandLine.appendSwitch("js-flags", "--min-semi-space-size=32 --max-semi-space-size=64");
// The stronger of two graphics cards, on Windows (lib.cjs gpuSwitches): set before the app is ready, harmless with one card.
// (`--gpu=default` or `--gpu=low` on the command line, which Steam's launch options pass, works in every build, the release too: lib.cjs gpuSwitches)
const GPU_ARG = lib.gpuArgument(process.argv);
log(
  "Graphics card choice: " +
    (GPU_ARG
      ? "--gpu=" + GPU_ARG + " (from the command line or Steam's launch options)"
      : "the game's own (the stronger card on Windows)"),
);
for (const [name, value] of lib.gpuSwitches(process.platform, LOCKED ? {} : env, process.argv))
  value === undefined ? app.commandLine.appendSwitch(name) : app.commandLine.appendSwitch(name, value);
if (env.POOLPANIC_SOFTWARE_GL === "1") {
  // For a machine with no graphics card (a test run on a server): draw with SwiftShader.
  app.commandLine.appendSwitch("use-gl", "angle");
  app.commandLine.appendSwitch("use-angle", "swiftshader");
  app.commandLine.appendSwitch("enable-unsafe-swiftshader");
  app.commandLine.appendSwitch("ignore-gpu-blocklist");
}

protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
  },
]);

// ---- the progress mirror -----------------------------------------------------------------------------------------------------
// ---- the window --------------------------------------------------------------------------------------------------------------
let win = null,
  quitAskedAt = 0;

function windowState() {
  let saved = null;
  try {
    saved = JSON.parse(fs.readFileSync(WINDOW_FILE, "utf8"));
  } catch {}
  const state = lib.fitWindow(
    saved,
    screen.getAllDisplays().map((d) => d.workArea),
  );
  // A first start (no saved window) opens full screen, as a game does; F11, Alt+Enter and Settings leave it, and the choice is remembered.
  if (!saved || typeof saved !== "object") state.fullscreen = true;
  return state;
}
function rememberWindow() {
  if (!win || win.isDestroyed()) return;
  const bounds = win.isMaximized() || win.isFullScreen() ? win.getNormalBounds() : win.getBounds();
  try {
    fs.writeFileSync(
      WINDOW_FILE,
      JSON.stringify({ ...bounds, maximized: win.isMaximized(), fullscreen: win.isFullScreen() }),
    );
  } catch {}
}

// ---- leaving ---------------------------------------------------------------------------------------------------------------
// QUIT, the window's X and every other way out go through here: the page is asked for a last copy of every mirrored key and it is written (the
// mirror otherwise looks every two seconds: a shift finished a moment before QUIT must not be lost), the window's place and full screen are
// remembered, the window goes out of sight, and the app quits; whatever the page does (an endless loop), the process is gone four seconds after the
// first ask at the latest, and the log says which way it ended.
let quitStarted = false,
  quitCleared = false,
  flushWaiting = null;
function askPageToSave(ms) {
  return new Promise((resolve) => {
    if (!win || win.isDestroyed() || win.webContents.isDestroyed() || win.webContents.isCrashed())
      return resolve("no page");
    const timer = setTimeout(() => {
      flushWaiting = null;
      resolve("no answer in " + ms + " ms");
    }, ms);
    flushWaiting = () => {
      clearTimeout(timer);
      flushWaiting = null;
      resolve("saved");
    };
    try {
      win.webContents.send("desktop:flush");
    } catch {
      clearTimeout(timer);
      flushWaiting = null;
      resolve("could not ask");
    }
  });
}
async function leave(why) {
  if (quitStarted) return;
  quitStarted = true;
  quitAskedAt = Date.now();
  log("Leaving (" + why + ")");
  setTimeout(() => {
    log(
      "Quit ended the hard way: " +
        (Date.now() - quitAskedAt) +
        " ms after it was asked, whatever the page was doing",
    );
    app.exit(0);
  }, 4000);
  const answer = await askPageToSave(1000);
  log("Last copy of the progress: " + answer);
  rememberWindow();
  quitCleared = true;
  try {
    // (a Mac's full-screen window left hidden leaves a black space behind: it stays in sight until the app is gone)
    if (win && !win.isDestroyed() && !(process.platform === "darwin" && win.isFullScreen())) {
      // (a hidden window of this app goes on drawing, for the shift's clock: not one that is leaving. A slow PC was drawing frames nobody saw, and the
      // page could only close between two of them, 24 December 2026)
      try {
        win.webContents.setBackgroundThrottling(true);
      } catch {}
      win.hide();
    }
  } catch {}
  app.quit();
}

// The interface grows with the window (lib.cjs pageZoom): looked at whenever the window's size may have changed, told to the page only when it differs.
// The 3D picture keeps the very pixels it had (dist/gfx.mjs asks the page's zoom).
let drawnAt = 0;
function fitPage() {
  if (!win || win.isDestroyed()) return;
  const [w, h] = win.getContentSize(),
    zoom = lib.pageZoom(w, h);
  if (zoom === drawnAt) return;
  if (zoom > 1 || drawnAt > 1) log(`A window of ${w} x ${h}: the interface is drawn at ${zoom}`);
  drawnAt = zoom;
  win.webContents.setZoomFactor(zoom);
}

function createWindow() {
  const state = windowState();
  const full = env.POOLPANIC_FULLSCREEN === "1" || state.fullscreen;
  const { size } = full
    ? state.x === undefined
      ? screen.getPrimaryDisplay()
      : screen.getDisplayMatching({ x: state.x, y: state.y, width: state.width, height: state.height })
    : { size: state };
  win = new BrowserWindow({
    ...(state.x === undefined ? {} : { x: state.x, y: state.y }),
    width: state.width,
    height: state.height,
    // (a small screen, or a big scale factor: the least a window may be never exceeds the screen's work area)
    minWidth: Math.min(960, state.width),
    minHeight: Math.min(540, state.height),
    fullscreen: full,
    show: false,
    title: GAME.name,
    backgroundColor: "#103b48",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
      zoomFactor: lib.pageZoom(size.width, size.height), // (from the first picture on, for the window it opens as)
      backgroundThrottling: false, // the shift clock is the game's own, but the music and a screenshot tool should not stall
      devTools: DEV,
    },
  });
  if (state.maximized) win.maximize();
  win.once("ready-to-show", () => win.show());
  // (the page's Settings shows full screen as it is, also when F11 or Alt+Enter changed it)
  for (const event of ["enter-full-screen", "leave-full-screen"])
    win.on(event, () => win?.webContents?.send("desktop:fullscreen-changed", win.isFullScreen()));
  for (const event of ["resize", "enter-full-screen", "leave-full-screen", "maximize", "unmaximize"])
    win.on(event, fitPage);
  win.on("resize", debounce(rememberWindow, 400));
  win.on("move", debounce(rememberWindow, 400));
  win.on("close", (event) => {
    log("The window is being closed (its X, Alt+F4 or the pause menu's quit)");
    // (the X keeps the promise of QUIT about the last copy: the close waits for it, once, then goes on)
    if (!quitCleared) {
      event.preventDefault();
      leave("the window was closed");
    } else rememberWindow();
  });
  win.on("closed", () => (win = null));
  win.on("page-title-updated", (event) => event.preventDefault()); // the window is called by the game's name, whatever the page says

  // The game's own address only; links that leave it go to the browser, if they are ones the game uses.
  win.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(lib.GAME_ORIGIN + "/")) event.preventDefault();
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (lib.isSafeExternalUrl(url, HOSTS)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown") return;
    const fullscreen = input.key === "F11" || (input.alt && input.key === "Enter");
    if (fullscreen) {
      win.setFullScreen(!win.isFullScreen());
      event.preventDefault();
    } else if (DEV && input.control && input.shift && input.key.toLowerCase() === "i") {
      win.webContents.toggleDevTools();
    }
  });
  // A window that dies is reloaded, so the game's own crash dialog can say what happened; one that keeps dying is left alone.
  const gone = [];
  win.webContents.on("render-process-gone", (_event, details) => {
    log("The game's window process is gone:", details.reason);
    if (details.reason === "clean-exit" || !win || win.isDestroyed()) return;
    pageDied = details.reason; // (told to the page that takes its place: `desktop:boot`)
    const now = Date.now();
    gone.push(now);
    while (gone.length && now - gone[0] > 60000) gone.shift();
    if (gone.length <= 3) win.webContents.reload();
    else {
      log("It keeps stopping: not reloading it again.");
      dialog.showErrorBox(
        GAME.name,
        `The game's window keeps stopping (${details.reason}). Please start the game again; if it repeats, send the game's log (Help, then Open the game log).`,
      );
    }
  });
  let consoleLines = 0;
  win.webContents.on("console-message", (event, ...legacy) => {
    // (Electron passes the details on the event now; older ones passed them as arguments.)
    const level = event.level ?? legacy[0];
    const message = event.message ?? legacy[1];
    // Errors always (a few hundred at most: the app's log says what the page complained of); warnings only in a developer's build.
    if (["error", 3].includes(level) || (DEV && ["warning", 2].includes(level)))
      if (++consoleLines <= 300) log("console:", String(message).slice(0, 400));
  });
  win.webContents.on("did-finish-load", () => {
    log("The game's page has loaded");
    drawnAt = 0; // (a page started again may have lost it)
    fitPage();
  });
  win.webContents.on("did-fail-load", (_event, code, text, url, isMainFrame) =>
    log("The game's page failed to load:", code, text, url, isMainFrame ? "(main frame)" : ""),
  );
  win.webContents.on("unresponsive", () => log("The game's window is not responding"));
  win.webContents.on("responsive", () => log("The game's window responds again"));
  win.once("ready-to-show", () => log("The window is shown" + (win.isFullScreen() ? " (full screen)" : "")));

  win.loadURL(lib.GAME_ORIGIN + "/index.html" + QUERY);
}

function debounce(fn, ms) {
  let timer = null;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(fn, ms);
  };
}

// ---- messages from the game's window ------------------------------------------------------------------------------------
const trusted = (event) => {
  try {
    return (event.senderFrame?.url || "").startsWith(lib.GAME_ORIGIN + "/");
  } catch {
    return false;
  }
};
const on = (channel, handler) =>
  ipcMain.on(channel, (event, ...args) =>
    trusted(event) && (COOP || !channel.startsWith("steam:net"))
      ? handler(event, ...args)
      : (event.returnValue = null),
  );

// Why the page before this one died, when it did: a game stopped from outside (Steam's STOP, the task manager, a power cut) leaves the same trace in
// the page's own log as a crash, and only this tells them apart (dist/app.mjs, the launch after).
let pageDied = null;
on("desktop:boot", (event) => {
  const crashed = pageDied;
  pageDied = null;
  event.returnValue = {
    crashed,
    version: app.getVersion(),
    platform: process.platform,
    steam: steam.status(),
    ...mirror.boot(),
    tester: !!TESTER,
    support: SUPPORT,
    coop: COOP,
  };
});
on("desktop:save", (_event, values) => mirror.write(values));
on("desktop:save-now", (event, values) => {
  mirror.write(values);
  event.returnValue = true;
});
on("desktop:fullscreen", () => win?.setFullScreen(!win.isFullScreen()));
on(
  "desktop:is-fullscreen",
  (event) => (event.returnValue = !!win && !win.isDestroyed() && win.isFullScreen()),
);
on("desktop:quit", () => {
  // (the click on QUIT, in the app's log: read against the window's X, "The window is being closed"; the window goes out of sight at
  // once, so the seconds the page and the graphics process take to stop are not a game that seems to hang, 24 December 2026)
  log("Quit asked by the page");
  leave("QUIT");
});
on("desktop:flush-reply", (_event, values) => {
  if (values && typeof values === "object") mirror.write(values);
  flushWaiting?.();
});
on("desktop:open", (_event, url) => lib.isSafeExternalUrl(url, HOSTS) && shell.openExternal(url));
// A tester build posts the page's log to the report service (the window may only talk to its own files). The address is fixed here, not
// the page's to choose, and only the game's own window may ask; the answer is the service's own: {ok, status, body, retryAfter}.
ipcMain.handle("desktop:report", async (event, text) => {
  if (!TESTER || !trusted(event)) return { ok: false, status: 0, error: "not a tester build" };
  if (typeof text !== "string" || Buffer.byteLength(text) > lib.MAX_REPORT_BODY)
    return { ok: false, status: 413, error: "too big" };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await net.fetch(TESTER.reports, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: text,
      signal: controller.signal,
    });
    let body = null;
    try {
      body = await response.json();
    } catch {}
    const retryAfter = Number(response.headers.get("retry-after")) || 0;
    return { ok: response.ok, status: response.status, body, ...(retryAfter > 0 && { retryAfter }) };
  } catch (error) {
    return { ok: false, status: 0, error: error?.name === "AbortError" ? "timed out" : "no connection" };
  } finally {
    clearTimeout(timer);
  }
});
// Online co-op over Steam (steam.cjs createNet, the game's dist/steam-net.mjs): the lobby, the invite overlay, the messages. A Steam build has it only
// when steam.config.json says "coop": true (`npm run steam:coop -- on`): until co-op has been played over real Steam it is not offered, not even to a
// reviewer, and an invite or +connect_lobby is ignored. Tester builds and a source run always have it.
const coop = steam.net((type, ...args) => {
  try {
    if (win && !win.isDestroyed()) win.webContents.send("steam:net", type, ...args);
  } catch {}
});
// A friend's invite accepted while the game was closed (Steam starts it with +connect_lobby; while it runs, see second-instance).
let pendingLobby = COOP ? launchLobby(process.argv) : null;
const handle = (channel, fn) =>
  ipcMain.handle(channel, (event, ...args) =>
    trusted(event)
      ? !COOP && channel.startsWith("steam:net")
        ? { ok: false, error: "co-op is not in this build" }
        : fn(...args)
      : { ok: false, error: "not the game" },
  );
handle("steam:net-host", (data) => coop.host(data && typeof data === "object" ? data : {}));
handle("steam:net-join", (id) =>
  /^\d{5,20}$/.test(String(id)) ? coop.join(String(id)) : { ok: false, error: "bad lobby" },
);
handle("steam:net-info", () => coop.info());
handle("steam:net-pending", () => {
  const id = pendingLobby;
  pendingLobby = null;
  return id;
});
on("steam:net-send", (_event, to, msg) => coop.send(String(to), msg));
on("steam:net-leave", () => coop.leave());
on("steam:net-invite", () => coop.invite());
on("steam:net-joinable", (_event, joinable) => coop.setJoinable(!!joinable));
on("steam:unlock", (_event, id) => steam.unlock(id));
on("steam:stat", (_event, name, value) => steam.setStat(name, value));
on("steam:presence", (_event, text) => steam.richPresence(text));

// ---- starting ------------------------------------------------------------------------------------------------------------------
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'", // the page's import map and its boot guard are inline
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self'",
  "connect-src 'self' blob: data:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
].join("; ");

async function serve(request) {
  const file = lib.resolveGameFile(GAME_ROOT, request.url);
  if (!file) return new Response("Not found", { status: 404 });
  try {
    const response = await net.fetch(pathToFileURL(file).toString());
    if (!response.ok) return new Response("Not found", { status: 404 });
    const headers = new Headers({ "Content-Type": lib.mimeFor(file), "Cache-Control": "no-cache" });
    if (file.endsWith(".html")) headers.set("Content-Security-Policy", CSP);
    return new Response(response.body, { status: 200, headers });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

// ---- the test hook: CI's smoke test, in a build that does not go to Valve (never SHIPPING) --------------------------------------------
// POOLPANIC_SMOKE=<folder>: wait for the main menu, draw it, look at the window's settings, write smoke.json and the pictures, and quit. It reads
// the page and never changes it.
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function smoke(dir) {
  const out = { ok: false, build: BUILD, steam: steamLine, overlayForced: FORCE_OVERLAY };
  const run = (code) => win.webContents.executeJavaScript(code, true);
  const picture = async (name) => {
    const image = await win.webContents.capturePage();
    const size = image.getSize();
    const raw = image.toBitmap();
    const seen = new Set();
    for (let i = 0; i + 3 < raw.length; i += 4 * 211)
      seen.add((raw[i] >> 4) | ((raw[i + 1] >> 4) << 4) | ((raw[i + 2] >> 4) << 8));
    fs.writeFileSync(path.join(dir, name), image.toPNG());
    return { file: name, width: size.width, height: size.height, colours: seen.size };
  };
  try {
    fs.mkdirSync(dir, { recursive: true });
    const visible = (id) =>
      `(()=>{const e=document.getElementById(${JSON.stringify(id)});if(!e||e.hidden)return false;const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.visibility!=="hidden"&&c.display!=="none"})()`;
    const deadline = Date.now() + 100000;
    while (Date.now() < deadline && !out.menu) {
      await sleep(1000);
      try {
        out.menu = await run(visible("ts-settings"));
      } catch {}
    }
    if (!out.menu) throw new Error("the main menu never came");
    // What the last start's QUIT or X left in the page's storage (the leaving tests below, scripts/smoke.mjs --quit).
    out.quitProbe = await run('localStorage.getItem("pool-panic.free.v1")');
    const leaving = env.POOLPANIC_SMOKE_QUIT || "";
    if (leaving) {
      // Leave at once, as a player who finishes a shift and presses QUIT: a progress key changed, then QUIT (or the X) within a moment; "-hang": the page
      // is stuck in an endless loop as it happens. smoke.json is written first, the process is then left to end by itself.
      fs.writeFileSync(path.join(dir, "smoke.json"), JSON.stringify({ ...out, ok: true, leaving }, null, 2));
      const set = `localStorage.setItem("pool-panic.free.v1", JSON.stringify({ quitProbe: ${JSON.stringify(env.POOLPANIC_SMOKE_QUIT_VALUE || "x")} }));`;
      log("Smoke test: leaving by " + leaving);
      const quiet = (promise) => promise.catch(() => {});
      if (leaving === "quit") quiet(run(set + "window.desktop.quit()"));
      else if (leaving === "close") {
        await run(set);
        win.close();
      } else if (leaving === "quit-hang") quiet(run(set + "window.desktop.quit(); for (;;);"));
      else if (leaving === "close-hang") {
        quiet(run(set + "setTimeout(() => { for (;;); }, 0)"));
        await sleep(400);
        win.close();
      }
      return;
    }
    out.fullscreen = win.isFullScreen();
    // (drawing in software is slow: the stage's picture is waited for, up to a minute, until it holds more than a flat backdrop)
    for (let i = 0; i < 30; i++) {
      await sleep(2000);
      out.menuPicture = await picture("menu.png");
      if (out.menuPicture.colours >= 60) break;
    }
    out.devItem = await run(visible("ts-dev"));
    out.playtestButton = await run(visible("playtest"));
    await run('document.getElementById("ts-settings").click()');
    await sleep(1500);
    out.developerSettings = await run(visible("set-developer"));
    out.steamLine = await run('document.getElementById("set-steam")?.textContent||""');
    out.settingsPicture = await picture("settings.png");
    out.crashErrors =
      await run(`(()=>{try{const ids=JSON.parse(localStorage.getItem("pool-panic.crashlog.v1")||"[]");let n=0;
      for(const id of ids){const s=JSON.parse(localStorage.getItem("pool-panic.crashlog.v1."+id)||"{}");n+=(s.errors||[]).length}return n}catch(e){return -1}})()`);
    // The progress mirror: a changed save key must reach the file in the data folder (whatever that folder's path is made of).
    await run('localStorage.setItem("pool-panic.free.v1", JSON.stringify({ smokeProbe: Date.now() }))');
    await sleep(3500);
    out.saved = !!mirror.progressFile && readText(mirror.progressFile).includes("smokeProbe");
    out.ok = true;
  } catch (error) {
    out.error = String(error?.message || error);
  }
  fs.writeFileSync(path.join(dir, "smoke.json"), JSON.stringify(out, null, 2));
  log("Smoke test: " + (out.ok ? "ok" : "FAILED: " + out.error));
  setTimeout(() => app.exit(out.ok ? 0 : 3), 300);
}

if (UNSAVED_FROM) {
  log("The data folder cannot be written to: " + UNSAVED_FROM);
  const message = `${UNSAVED_FROM}\n\nYour progress cannot be saved. Check that the folder can be written to.`;
  if (!folderWritable(DATA)) {
    // (nowhere to play from either: say so, and leave after OK)
    dialog.showErrorBox(GAME.name, message);
    app.exit(1);
  } else
    dialog.showErrorBox(
      GAME.name,
      message + "\n\nThe game will start now, but your progress this time may be lost.",
    );
}
// The lock that keeps the game to one copy is a file in the data folder. Refused, either another copy holds it (its file is there: this copy
// leaves, as ever) or the folder would not give one (24 December 2026, the Windows tester: with an administrator's rights Node may write
// where Chromium may not, so the test above passes): then the player is told, instead of a game that closes without a word.
const lockHeld = () => {
  try {
    fs.lstatSync(path.join(DATA, process.platform === "win32" ? "lockfile" : "SingletonLock"));
    return true;
  } catch (error) {
    return error.code !== "ENOENT";
  }
};
const alone = !started.restart && app.requestSingleInstanceLock();
if (!started.restart && !alone && !lockHeld()) {
  log("The data folder gave no lock: " + DATA);
  dialog.showErrorBox(
    GAME.name,
    `${DATA}\n\nThe game could not start because it cannot use this folder. Check that the folder can be written to.`,
  );
  app.exit(1);
}
if (!alone) {
  app.quit();
} else {
  app.on("second-instance", (_event, argv) => {
    if (!win) return;
    // (launched again from a friend's invite: join their lobby in the window already open)
    const id = COOP ? launchLobby(argv) : null;
    if (id) win.webContents.send("steam:net", "join-request", id);
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.whenReady().then(() => {
    protocol.handle("app", serve);
    // Only what the game uses: going full screen, copying a crash report. A camera, a microphone or a location is never asked for.
    const allowed = new Set(["fullscreen", "clipboard-sanitized-write", "pointerLock"]);
    session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) =>
      callback(allowed.has(permission)),
    );
    session.defaultSession.setPermissionCheckHandler((_contents, permission) => allowed.has(permission));
    if (process.platform === "darwin") {
      Menu.setApplicationMenu(
        Menu.buildFromTemplate([{ role: "appMenu" }, { role: "editMenu" }, { role: "windowMenu" }]),
      );
    } else Menu.setApplicationMenu(null);
    createWindow();
    // Which card and driver the game draws with, and whether a second one exists: a player's report then says (the log's first lines
    // after the window opens). Asked once the graphics process is up; it never blocks the game.
    app
      .getGPUInfo("complete")
      .then((info) => log(lib.describeGpus(info)))
      .catch((error) => log("Graphics: the card could not be named (" + (error?.message || error) + ")"));
    if (SMOKE) win.webContents.once("did-finish-load", () => smoke(SMOKE));
    // Sleep and wake, and the graphics process: only the log (the page's own crash dialog says the rest).
    powerMonitor.on("suspend", () => log("The computer is going to sleep"));
    powerMonitor.on("resume", () => log("The computer woke up"));
    app.on("child-process-gone", (_event, details) =>
      log("A process of the app is gone:", details.type, details.reason),
    );
    app.on("activate", () => BrowserWindow.getAllWindows().length === 0 && createWindow());
  });
  app.on("window-all-closed", () => {
    app.quit();
    // A slow shutdown (a graphics process that will not stop, a machine that is busy) must never leave a game that was closed still running: the
    // progress was saved as the page went (preload.cjs, pagehide), so after three seconds the app leaves for good.
    setTimeout(() => {
      log("Quitting took more than 3 s: leaving now");
      app.exit(0);
    }, 3000).unref();
  });
  app.on("before-quit", (event) => {
    if (!quitCleared) {
      // (any other way to quit, a Mac's Cmd+Q: the same last copy first)
      event.preventDefault();
      leave("the app was asked to quit");
      return;
    }
    log("The app is quitting");
    rememberWindow();
  });
  app.on("will-quit", () => {
    log(
      "The app has quit" +
        (quitAskedAt ? " " + (Date.now() - quitAskedAt) + " ms after QUIT was asked (a clean end)" : ""),
    );
    // Everything is saved and closed: leave now. (On a machine with slow software drawing the graphics process held a finished app open for twelve
    // seconds after this point; a player who pressed the X should not see the game linger, and Steam shows it "running" until it is gone.)
    setImmediate(() => app.exit(0));
  });
}
