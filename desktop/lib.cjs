"use strict";
// The pure parts of the desktop shell, with no Electron in them so that desktop-check.mjs can load them: which file a game
// address means (and that nothing outside the game's folder can be asked for), what to serve it as, which of the game's saved
// keys are mirrored to a file Steam Cloud can sync, what such a file looks like, and which links may leave the game.
const path = require("node:path");

// The game is served from app://game/ (see main.cjs): module scripts, fetch, WebAudio and localStorage need a real origin, which
// file:// does not give.
const GAME_ORIGIN = "app://game";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
};

function mimeFor(file) {
  return TYPES[path.extname(String(file)).toLowerCase()] || "application/octet-stream";
}

// app://game/<path> to the file under `root` that it names, or null: another scheme or host, a path that climbs out of the
// folder (also written %2e%2e or with backslashes), a NUL, or something that is not a path at all.
function resolveGameFile(root, address) {
  let url;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  if (url.protocol !== "app:" || url.hostname !== "game") return null;
  let rel;
  try {
    rel = decodeURIComponent(url.pathname);
  } catch {
    return null;
  }
  if (rel.includes("\0") || rel.includes("\\")) return null;
  if (rel === "" || rel === "/") rel = "/index.html";
  const base = path.resolve(root);
  const file = path.resolve(base, "." + rel);
  const inside = path.relative(base, file);
  if (!inside || inside.startsWith("..") || path.isAbsolute(inside)) return null;
  return file;
}

// ---- the save mirror -----------------------------------------------------------------------------------------------------
// The game keeps its progress in localStorage, which in a desktop app is a LevelDB folder that Steam Cloud cannot sync. The
// preload copies these keys to plain JSON files every time they change, and puts them back before the game starts. The crash log
// and the hunt's state are left out: they describe a device, not a player.
// Two kinds of key, two kinds of file (Valve's Cloud rules: "avoid machine-specific configurations such as video settings", and the path must be
// "unique for the current Steam user"):
//   PROGRESS_KEYS  a player's: saves/<SteamID64>/progress.json (Steam's Auto-Cloud is pointed at saves/{64BitSteamID}), one folder per account
//   MACHINE_KEYS   this computer's, the same for every account on it: machine.json beside the saves folder, never in the Cloud
const PROGRESS_KEYS = [
  "pool-panic.records.v1",
  "pool-panic.story.v1",
  "pool-panic.map.v1",
  "pool-panic.seen.v1",
  "pool-panic.swimmers.v1",
  "pool-panic.coach.v1",
  "pool-panic.achievements.v1",
  "pool-panic.week.v1",
  "pool-panic.free.v1",
  "pool-panic.throwtip.v1",
];
const MACHINE_KEYS = [
  "pool-panic.settings.v1", // volumes, brightness, graphics quality, full screen…: what this computer and this person's ears and eyes like
  "pool-panic.gfxadvice.v1", // which lighter-graphics offers were made and answered (gfx.mjs lighterAdvice)
  "pool-panic.gfxauto.v1", // the level Auto measured for this computer's card and screen (gfx.mjs)
  "pool-panic.look.v1", // the Look tuner's values (look-tuner.mjs): an art pass
];
// Every key the mirror keeps: a new key of the game goes in one of the two lists above (desktop-check.mjs fails on one that is in neither).
const SAVE_KEYS = [...PROGRESS_KEYS, ...MACHINE_KEYS];
const OWNER_KEY = "pool-panic.owner.v1"; // whose progress the page's own storage holds (written by the preload; not a mirrored key)
const SAVE_VERSION = 1;
const MAX_VALUE = 256 * 1024; // a value larger than this is not one of the game's

// The file's text for the keys' current values (null: not set). `keys`: which kind of file (the progress file by default).
function buildSaveFile(values, now = Date.now(), keys = PROGRESS_KEYS) {
  const out = {};
  for (const key of keys) {
    const value = values?.[key];
    if (typeof value === "string" && value.length <= MAX_VALUE) out[key] = value;
  }
  return JSON.stringify({ version: SAVE_VERSION, savedAt: now, keys: out }, null, 2);
}

// The keys a file holds, or null if it is not one of ours. Anything that is not a saved key, or not a plain string, is dropped.
function readSaveFile(text, keys = PROGRESS_KEYS) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!data || data.version !== SAVE_VERSION || typeof data.keys !== "object" || !data.keys) return null;
  const out = {};
  for (const key of keys) {
    const value = data.keys[key];
    if (typeof value === "string" && value.length <= MAX_VALUE) out[key] = value;
  }
  return { savedAt: Number(data.savedAt) || 0, keys: out };
}

// Whether two sets of values would write the same file (the mirror only writes when something changed).
function sameValues(a, b, keys = SAVE_KEYS) {
  return keys.every((key) => (a?.[key] ?? null) === (b?.[key] ?? null));
}

// ---- one folder per Steam account ------------------------------------------------------------------------------------------------
// A Steam id is 17 digits (a 64-bit number, kept as text: it does not fit in a double). Anything else is no account.
const steamIdOf = (raw) => (/^\d{17}$/.test(String(raw ?? "")) ? String(raw) : null);

const LAST_ACCOUNT = "last-account.json"; // in the data folder, outside saves/: the account that played last on this machine

// The folder of the saves the app uses for this start, and what was moved into it.
//   Steam running (a valid id)   saves/<id>/
//   no Steam, an account played before   that account's folder (the player's own progress, whoever is at the machine)
//   no Steam, none before        saves/local/
// Nothing is lost on the way: the single saves/progress.json of earlier versions (and what the old name's folder brought) is MOVED, once, into the
// folder chosen, and saves/local/ is MOVED into the first Steam account that has no file of its own; a folder that already has its file keeps it.
// Returns { dir, kind: "steam"|"last"|"local", id, adopted: [text], problem: text|"" }; it never throws (a folder that cannot be made or written is
// said in `problem` and the page goes on with its own storage).
function chooseAccount({ steamId = null, dataDir, fs = require("node:fs") } = {}) {
  const saves = path.join(dataDir, "saves");
  const result = { dir: null, kind: "local", id: null, adopted: [], problem: "" };
  const lastFile = path.join(dataDir, LAST_ACCOUNT);
  const rememberedId = () => {
    try {
      return steamIdOf(JSON.parse(fs.readFileSync(lastFile, "utf8"))?.id);
    } catch {
      return null;
    }
  };
  const id = steamIdOf(steamId);
  try {
    if (id) {
      Object.assign(result, { kind: "steam", id, dir: path.join(saves, id) });
      try {
        if (rememberedId() !== id) fs.writeFileSync(lastFile, JSON.stringify({ id }));
      } catch {}
    } else {
      const last = rememberedId();
      if (last) Object.assign(result, { kind: "last", id: last, dir: path.join(saves, last) });
      else Object.assign(result, { kind: "local", dir: path.join(saves, "local") });
    }
    fs.mkdirSync(result.dir, { recursive: true });
    // Adoption: only into a folder with no progress file of its own.
    const files = ["progress.json", "progress.previous.json", "progress.damaged.json"];
    if (!files.some((name) => fs.existsSync(path.join(result.dir, name)))) {
      const moveSet = (from, label) => {
        let moved = false;
        for (const name of files) {
          const source = path.join(from, name);
          if (!fs.existsSync(source)) continue;
          fs.renameSync(source, path.join(result.dir, name));
          moved = true;
        }
        if (moved) result.adopted.push(label);
        return moved;
      };
      if (!moveSet(saves, "the single progress file of an earlier version")) {
        if (result.kind === "steam") {
          const local = path.join(saves, "local");
          if (moveSet(local, "the local folder (played without Steam)")) {
            try {
              fs.rmdirSync(local);
            } catch {}
          }
        }
      }
    }
  } catch (error) {
    result.problem = String(error?.message || error);
  }
  return result;
}

// The mirror itself (main.cjs uses it, desktop-check.mjs drives it with a temporary folder and a fake Steam): which folder, what a page is given to
// start from, and how a change is written. `readText` and the writes go through `fs`; `log` gets plain sentences (never the Steam id).
function createMirror({ dataDir, steamId = null, fs = require("node:fs"), log = () => {} }) {
  const account = chooseAccount({ steamId, dataDir, fs });
  const progressFile = account.dir ? path.join(account.dir, "progress.json") : null;
  const machineFile = path.join(dataDir, "machine.json");
  const owner = account.kind === "local" ? "local" : "steam:" + account.id;
  const older = (file) => file.replace(/\.json$/, ".previous.json");
  const damaged = (file) => file.replace(/\.json$/, ".damaged.json");
  const text = (file) => {
    try {
      return fs.readFileSync(file, "utf8");
    } catch {
      return "";
    }
  };
  log(
    "Saves: " +
      {
        steam: "this Steam account's folder",
        last: "the last account's folder (no Steam)",
        local: "the local folder",
      }[account.kind] +
      (account.adopted.length ? "; adopted " + account.adopted.join(" and ") : "") +
      (account.problem ? "; PROBLEM: " + account.problem : ""),
  );
  const pick = (file, keys, what) => {
    if (!file) return null;
    const picked = pickSaves([file, older(file)], (f) => fs.readFileSync(f, "utf8"), keys);
    if (picked?.older) log(`${what} could not be read: using the one before it, only for what is missing`);
    if (!picked && fs.existsSync(file))
      log(`${what} could not be read and there is no earlier one: starting from the browser's own storage`);
    return picked;
  };
  const lastWritten = new Map();
  // Written whole to a temporary file and renamed over the old one, with the one before kept beside it, so a crash or a power cut in the middle
  // leaves a good file. A file whose keys have not changed since it was last written is left alone. Never throws.
  const writeJson = (file, values, keys) => {
    if (!file) return false;
    if (lastWritten.has(file) && sameValues(lastWritten.get(file), values, keys)) return true;
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const temporary = file + ".tmp";
      fs.writeFileSync(temporary, buildSaveFile(values, Date.now(), keys));
      // The file before is kept only when it is a good one: a damaged file never replaces the copy that can still be read.
      if (readSaveFile(text(file), keys)) fs.copyFileSync(file, older(file));
      else if (fs.existsSync(file)) fs.copyFileSync(file, damaged(file));
      fs.renameSync(temporary, file);
      lastWritten.set(file, { ...values });
      return true;
    } catch (error) {
      log("A save file could not be written: " + path.basename(file) + " " + (error?.message || error));
      return false;
    }
  };
  return {
    account,
    owner,
    progressFile,
    machineFile,
    // What the page is given at its start.
    boot() {
      const saves = pick(progressFile, PROGRESS_KEYS, "The progress file"),
        machine = pick(machineFile, MACHINE_KEYS, "machine.json");
      return {
        progressKeys: PROGRESS_KEYS,
        machineKeys: MACHINE_KEYS,
        saveKeys: SAVE_KEYS,
        owner,
        ownerKey: OWNER_KEY,
        saves: saves?.keys || null,
        savesOlder: !!saves?.older,
        machine: machine?.keys || null,
        machineOlder: !!machine?.older,
      };
    },
    // A change from the page: the progress to this account's file, the machine's settings to machine.json.
    write(values) {
      const a = writeJson(progressFile, values, PROGRESS_KEYS),
        b = writeJson(machineFile, values, MACHINE_KEYS);
      return a && b;
    },
  };
}

// ---- links and windows ---------------------------------------------------------------------------------------------------
// Only https links leave the game, and only to a host the game links to (the crash dialog opens a GitHub issue; a store page
// or a support page can be added here).
const STEAM_HOSTS = ["store.steampowered.com", "steamcommunity.com"];
const LINK_HOSTS = ["github.com", ...STEAM_HOSTS];
// (a Steam build passes STEAM_HOSTS: it has no link to GitHub anywhere, dist/channel.mjs)
function isSafeExternalUrl(address, hosts = LINK_HOSTS) {
  try {
    const url = new URL(address);
    return (
      url.protocol === "https:" && hosts.some((h) => url.hostname === h || url.hostname.endsWith("." + h))
    );
  } catch {
    return false;
  }
}

// ---- the build's channel and the game's name ---------------------------------------------------------------------------------------
// What `desktop/scripts/prepare-game.mjs` stamped into game/version.mjs (`export const BUILD = {...};`), or null.
function parseBuild(text) {
  const match = /export const BUILD = (\{[^\n]*\});/.exec(String(text || ""));
  if (!match) return null;
  try {
    const build = JSON.parse(match[1]);
    return build && typeof build === "object" ? build : null;
  } catch {
    return null;
  }
}
// The same words dist/channel.mjs uses: steam = the release, steam-review = the reviewers' variant, desktop-test = a tester build.
function channelOf(context) {
  return { steam: "release", "steam-review": "review", "desktop-test": "tester" }[String(context)] || "web";
}
// A Steam build (release or reviewers'): nothing for the developer (no developer tools, no address switches, no reports, no environment overrides).
const isLocked = (build) => ["release", "review"].includes(channelOf(build?.context));
// One that may go to Valve: a locked build that is not marked "not for upload" (such a build keeps the test hooks, and never leaves this machine).
const isShipping = (build) => isLocked(build) && !build?.notForUpload;

// The game's name, from game/name.mjs (dist/name.mjs, which `node tools/set-name.mjs` rewrites): what the window, the data folder, the app's
// id and the error boxes use. The slug has no spaces or punctuation.
const DEFAULT_NAME = { name: "No Running!", slug: "NoRunning", legacy: ["PoolPanic"] };
function parseName(text) {
  const t = String(text || "");
  const str = (key) => new RegExp("export const " + key + ' = "((?:[^"\\\\]|\\\\.)*)"').exec(t);
  const name = str("GAME_NAME"),
    slug = str("GAME_SLUG");
  const legacy = /export const LEGACY_SLUGS = (\[[^\]]*\])/.exec(t);
  let old = [];
  try {
    old = legacy ? JSON.parse(legacy[1]) : [];
  } catch {}
  const ok = (v) => typeof v === "string" && /^[A-Za-z0-9]{1,40}$/.test(v);
  return {
    name: name ? JSON.parse('"' + name[1] + '"') : DEFAULT_NAME.name,
    slug: slug && ok(slug[1]) ? slug[1] : DEFAULT_NAME.slug,
    legacy: Array.isArray(old) ? old.filter(ok) : [],
  };
}

// The progress to start from: the file, or, when the file is damaged, the one before it. `older` says it is the one before: it is older than what the
// browser's own storage may already hold, so the page uses it only to fill keys that are missing, never to overwrite a value.
// `read(file)` gives a file's text (or throws).
function pickSaves(files, read, keys = PROGRESS_KEYS) {
  for (const [index, file] of files.entries()) {
    try {
      const saved = readSaveFile(read(file), keys);
      if (saved) return { keys: saved.keys, older: index > 0, file };
    } catch {}
  }
  return null;
}

// A game that was renamed has a new data folder. On the first start under the new name (no such folder yet), the saves of the earlier name's folder are
// copied across, once (the old folder stays as it was). Returns the earlier slug that was copied, or "".
function migrateSaves(appData, slug, legacy, fs = require("node:fs")) {
  const target = path.join(appData, slug);
  try {
    // (the new name's folder may already be there, made empty by the writability test at the start: only a folder that has saves of its own stops the copy)
    if (fs.existsSync(path.join(target, "saves"))) return "";
    for (const old of legacy || []) {
      const from = path.join(appData, old);
      if (old === slug || !fs.existsSync(path.join(from, "saves"))) continue;
      fs.mkdirSync(target, { recursive: true });
      fs.cpSync(path.join(from, "saves"), path.join(target, "saves"), { recursive: true });
      if (fs.existsSync(path.join(from, "window.json")))
        fs.copyFileSync(path.join(from, "window.json"), path.join(target, "window.json"));
      return old;
    }
  } catch {}
  return "";
}

// How many times as big the page is drawn in a window of `width` × `height` (in the system's units, so after Windows' or the Mac's own scaling). The
// interface is laid out for a window of 1920 × 1080: on a bigger one, a 1440p or 4K screen at 100%, it grows with it as a game's does (at 4K the day's
// card was a stamp in the middle of the screen, its small words 2 mm high: 24 December 2026). Never smaller: a small window has layouts of its own.
function pageZoom(width, height) {
  const k = Math.min(width / 1920, height / 1080);
  return k > 1 ? Math.min(4, Math.round(k * 100) / 100) : 1;
}

// A saved window put back on a screen that exists now (a monitor may have been unplugged since): `displays` are the work areas
// [{x, y, width, height}]. A window that is entirely off every screen goes to the middle of the first one.
function fitWindow(saved, displays, defaults = { width: 1280, height: 720 }) {
  const first = displays?.[0] || { x: 0, y: 0, width: 1920, height: 1080 };
  const size = (v, fallback, min) => (Number.isFinite(v) && v >= min ? Math.round(v) : fallback);
  const width = Math.min(size(saved?.width, defaults.width, 640), first.width);
  const height = Math.min(size(saved?.height, defaults.height, 360), first.height);
  const out = { width, height, maximized: !!saved?.maximized, fullscreen: !!saved?.fullscreen };
  const visible = (d) =>
    Number.isFinite(saved?.x) &&
    Number.isFinite(saved?.y) &&
    saved.x + width > d.x + 40 &&
    saved.x < d.x + d.width - 40 &&
    saved.y >= d.y - 8 &&
    saved.y < d.y + d.height - 40;
  if ((displays || []).some(visible)) {
    out.x = Math.round(saved.x);
    out.y = Math.round(saved.y);
  }
  return out;
}

// ---- tester builds ---------------------------------------------------------------------------------------------------------------
// A tester build (the creator's own Mac and Windows machines, from the downloads CI makes) has playtest mode on and may post the game's log
// to the report service, which the locked-down window cannot do by itself: the main process posts it for the page. A file beside the game
// says so, `tester.json`: {"reports": "https://…/api/report", "query": "playtest"}. The Steam build has no such file and never posts anything.
const REPORT_PATH = "/api/report";
const DEFAULT_REPORTS = "https://poolpanic.netlify.app" + REPORT_PATH;
const MAX_REPORT_BODY = 262144; // what the report service takes in one post (netlify/functions/report.mjs)

// An address the app may post a report to: https and the report path, nothing else in it (a developer's own fake service on this machine
// may be http://localhost when `allowLocal` says so, which only an unpacked app does).
function isReportUrl(address, { allowLocal = false } = {}) {
  let url;
  try {
    url = new URL(address);
  } catch {
    return false;
  }
  if (url.username || url.password || url.search || url.hash || url.pathname !== REPORT_PATH) return false;
  if (url.protocol === "https:") return true;
  return allowLocal && url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
}

// What a tester.json says, or null when it is not one (a file that cannot be read is not a tester build, so a damaged Steam build never posts by
// accident). A report address that is not allowed becomes the project's own, and the query is only letters, digits and `= & . - _`.
function readTester(text, { allowLocal = false } = {}) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  return {
    reports:
      typeof data.reports === "string" && isReportUrl(data.reports, { allowLocal })
        ? data.reports
        : DEFAULT_REPORTS,
    query: typeof data.query === "string" && /^[\w=&.-]{0,200}$/.test(data.query) ? data.query : "playtest",
  };
}

// Which graphics card Chromium draws with (24 December 2026). A Windows laptop with two cards (a weak one built in and a strong one
// beside it) runs a Chromium app on the weak one unless told: the page's `powerPreference: "high-performance"` is only a request,
// and Windows' own per-program setting may outrank it. Electron's `force_high_performance_gpu` (Electron's list of command-line
// switches: "force using discrete GPU when there are multiple GPUs available"; Chromium's own spelling `force-high-performance-gpu`
// is in the same binary) is a no-op with one card. Windows only: a Mac's game stays on what the system picks (an Apple chip has
// one, and an Intel Mac's discrete card is already asked for by the page), Linux's drivers choose by their own variables.
// `POOLPANIC_GPU=default` leaves it to the system (a test, or a player whose discrete card misbehaves); `low` asks for the built-in one.
function gpuSwitches(platform, env = {}, argv = []) {
  const choice = gpuArgument(argv) || String(env.POOLPANIC_GPU || "").toLowerCase();
  if (choice === "default") return [];
  if (choice === "low") return [["force_low_power_gpu"], ["force-low-power-gpu"]];
  if (platform !== "win32") return [];
  return [["force_high_performance_gpu"], ["force-high-performance-gpu"]];
}

// `--gpu=default` or `--gpu=low` on the command line (what Steam's launch options pass; the release reads it too): "default" or "low", else "".
function gpuArgument(argv = []) {
  const found = (argv || []).map((a) => /^--gpu=(default|low)$/i.exec(String(a))).find(Boolean);
  return found ? found[1].toLowerCase() : "";
}

// One line for the log from what `app.getGPUInfo("complete")` says: the card in use, its driver, and whether a second one exists.
function describeGpus(info) {
  const list = Array.isArray(info?.gpuDevice) ? info.gpuDevice : [];
  if (!list.length)
    return (
      "Graphics: no card reported" +
      (info?.auxAttributes?.glRenderer ? " (" + info.auxAttributes.glRenderer + ")" : "")
    );
  const name = (g) =>
    [g.vendorString || "vendor " + g.vendorId, g.deviceString || "device " + g.deviceId].join(" ").trim() +
    (g.driverVersion ? ", driver " + [g.driverVendor, g.driverVersion].filter(Boolean).join(" ") : "");
  const active = list.find((g) => g.active) || list[0];
  const others = list.filter((g) => g !== active);
  let text = "Graphics: drawing with " + name(active);
  if (info?.auxAttributes?.glRenderer) text += " [" + info.auxAttributes.glRenderer + "]";
  if (others.length) text += "; a second card exists: " + others.map(name).join("; ");
  return text;
}

module.exports = {
  gpuSwitches,
  gpuArgument,
  describeGpus,
  DEFAULT_NAME,
  STEAM_HOSTS,
  channelOf,
  isLocked,
  isShipping,
  migrateSaves,
  pickSaves,
  parseBuild,
  parseName,
  DEFAULT_REPORTS,
  MAX_REPORT_BODY,
  isReportUrl,
  readTester,
  GAME_ORIGIN,
  PROGRESS_KEYS,
  MACHINE_KEYS,
  SAVE_KEYS,
  OWNER_KEY,
  steamIdOf,
  chooseAccount,
  createMirror,
  SAVE_VERSION,
  buildSaveFile,
  fitWindow,
  pageZoom,
  isSafeExternalUrl,
  mimeFor,
  readSaveFile,
  resolveGameFile,
  sameValues,
};
