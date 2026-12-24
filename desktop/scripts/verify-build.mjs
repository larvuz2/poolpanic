// Inspects a packed folder (what `npm run pack:win` leaves in out/win-unpacked) and prints a pass/fail table. Exits 1 when anything FAILS, so a build
// that is wrong never gets as far as an upload.
//   node scripts/verify-build.mjs <folder> [--review] [--allow-not-for-upload] [--dist <the game's source folder>] [--json]
// --review: the reviewers' variant is expected (context steam-review). --allow-not-for-upload: a build of our own marked NOT FOR UPLOAD passes the
// checks that only a real upload needs (the app id, the depot) and says so; without it such a build fails.
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { isDebugRuntime, isSystemDll, isVcRuntime, parsePE } from "./pe.mjs";
import { DEV_ONLY, TEST_APP_ID, isNote } from "./steam-lib.mjs";

const require = createRequire(import.meta.url);
const lib = require("../lib.cjs");
const here = dirname(fileURLToPath(import.meta.url));

// Files that may still name GitHub or Netlify in a Steam build, and why: dead for a player. Everything else that does is a FAIL.
export const URL_ALLOW = {
  "game/crashlog.mjs":
    "the issue link a developer's build offers (hidden and refused in a Steam build: dist/channel.mjs)",
  "lib.cjs":
    "the link hosts a tester or developer build may open (a Steam build passes only Steam's) and the tester's report address",
};
// Libraries and licence texts (three.js and its loaders, the fonts' licence): their own home pages, not ours.
const THIRD_PARTY =
  /^game\/assets\/(three\.module\.js|GLTFLoader\.js|BufferGeometryUtils\.js|SkeletonUtils\.js|RoundedBoxGeometry\.js|THREE-LICENSE\.txt|fonts\/LICENSE\.txt)$/;
const URL_PATTERN = /github\.com|githubusercontent|netlify\.(app|com)|netlify\/functions/i;
const SECRETS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "a private key"],
  [/\b(?:ghp|gho|ghs|ghu)_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}/, "a GitHub token"],
  [/\bsk-[A-Za-z0-9_-]{32,}|\bsk_live_[A-Za-z0-9]{16,}/, "an API key"],
  [/\bAKIA[0-9A-Z]{16}\b/, "an AWS key"],
  [/\bxox[baprs]-[A-Za-z0-9-]{10,}/, "a Slack token"],
  [
    /\b(?:FAL_KEY|MESHY_API_KEY|ELEVENLABS_API_KEY|TRIPO_API_KEY|STEAM_PASSWORD|NETLIFY_AUTH_TOKEN)\s*[=:]\s*["']?[A-Za-z0-9_:.-]{12,}/,
    "a key assigned in a file",
  ],
];
const TEXT = /\.(mjs|js|cjs|json|html|css|txt|vdf|yml|yaml|bat|cmd|sh)$/i;
const SECRET_FILES =
  /(^|[\\/])(\.env[^\\/]*|\.npmrc|id_rsa[^\\/]*|[^\\/]*\.pem|[^\\/]*\.p12|[^\\/]*\.pfx|credentials\.json|\.git)$/i;

const walk = (dir, out = []) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
};
const sha = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");
const mb = (n) => (n / 1048576).toFixed(1) + " MB";
const posix = (p) => p.split(sep).join("/");

export function verify(
  folder,
  { review = false, allowNotForUpload = false, dist = join(here, "..", "..", "dist") } = {},
) {
  const rows = [];
  const add = (status, check, detail = "") => rows.push({ status, check, detail });
  const root = resolve(folder);
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    add("FAIL", "folder", `${root} is not a folder`);
    return { rows, ok: false, notes: [] };
  }
  const notes = [];

  // Where the app's own files are: resources/app (Windows, Linux), Contents/Resources/app (macOS), or the folder itself.
  const appDir = [join(root, "resources", "app"), join(root, "Contents", "Resources", "app"), root].find(
    (d) => existsSync(join(d, "main.cjs")),
  );
  if (!appDir) {
    add("FAIL", "the app's files", "no main.cjs: this is not a packed app folder");
    return { rows, ok: false, notes };
  }
  add("PASS", "the app's files", "at " + posix(relative(root, appDir) || "."));
  const game = join(appDir, "game");
  const files = walk(root);
  const rel = (f) => posix(relative(root, f));

  // ---- the build's stamp ---------------------------------------------------------------------------------------------------------------
  const build = lib.parseBuild(
    existsSync(join(game, "version.mjs")) ? readFileSync(join(game, "version.mjs"), "utf8") : "",
  );
  const channel = lib.channelOf(build?.context);
  const expect = review ? "steam-review" : "steam";
  if (!build) add("FAIL", "the build's stamp", "game/version.mjs has no BUILD");
  else if (build.context === expect)
    add(
      "PASS",
      "context",
      `"${build.context}"${review ? " (the reviewers' variant)" : " (the Steam release)"}, commit ${build.commit}, built ${build.built}`,
    );
  else
    add(
      "FAIL",
      "context",
      `"${build.context}", expected "${expect}"${build.context === "desktop-test" ? " (this is a tester build)" : ""}`,
    );
  const nfu = !!build?.notForUpload;
  if (nfu)
    add(
      allowNotForUpload ? "WARN" : "FAIL",
      "for upload",
      "this build is marked NOT FOR UPLOAD (our own test build)" +
        (allowNotForUpload ? ": the checks that need a real id are skipped" : ""),
    );
  else add("PASS", "for upload", "the stamp does not say NOT FOR UPLOAD");

  const pkg = (() => {
    try {
      return JSON.parse(readFileSync(join(appDir, "package.json"), "utf8"));
    } catch {
      return {};
    }
  })();
  add(
    /^1\.\d+\.\d+$/.test(pkg.version || "") ? "PASS" : "FAIL",
    "version",
    `package.json says ${pkg.version}` +
      (build?.version && build.version !== pkg.version ? `, the stamp says ${build.version}` : ""),
  );

  // ---- files that must not be there -------------------------------------------------------------------------------------------------------
  const tester = files.filter((f) => basename(f) === "tester.json");
  add(tester.length ? "FAIL" : "PASS", "no tester.json", tester.length ? tester.map(rel).join(", ") : "none");
  const appid = files.filter((f) => basename(f).toLowerCase() === "steam_appid.txt");
  add(
    appid.length ? "FAIL" : "PASS",
    "no steam_appid.txt",
    appid.length ? appid.map(rel).join(", ") + " (it makes Steam's relaunch check answer wrongly)" : "none",
  );
  const junk = files.filter((f) => /\.(pdb|map|ilk)$/i.test(f));
  add(
    junk.length ? "FAIL" : "PASS",
    "no .pdb or source maps",
    junk.length ? junk.slice(0, 5).map(rel).join(", ") : "none",
  );
  const notes_ = files.filter((f) => isNote(f) && f.startsWith(game));
  add(
    notes_.length ? "FAIL" : "PASS",
    "no working notes (.md) in the game",
    notes_.length ? notes_.slice(0, 5).map(rel).join(", ") : "none",
  );
  const secretFiles = files.filter((f) => SECRET_FILES.test(rel(f)) && !rel(f).includes("node_modules/"));
  add(
    secretFiles.length ? "FAIL" : "PASS",
    "no key or credential files",
    secretFiles.length ? secretFiles.map(rel).join(", ") : "none",
  );

  // ---- the Steam ids -----------------------------------------------------------------------------------------------------------------
  const steamConfig = (() => {
    try {
      return JSON.parse(readFileSync(join(appDir, "steam.config.json"), "utf8"));
    } catch {
      return null;
    }
  })();
  if (!steamConfig) add("FAIL", "steam.config.json", "missing or unreadable");
  else {
    const real =
      Number.isInteger(steamConfig.appId) && steamConfig.appId > 0 && steamConfig.appId !== TEST_APP_ID;
    const status = (ok) => (ok ? "PASS" : nfu && allowNotForUpload ? "SKIP" : "FAIL");
    add(
      status(real),
      "app id",
      real ? String(steamConfig.appId) : `${steamConfig.appId} is not this game's (480 is Valve's test app)`,
    );
    add(
      status(steamConfig.restartIfNeeded === true),
      "restartIfNeeded",
      String(steamConfig.restartIfNeeded) +
        (steamConfig.restartIfNeeded === true ? "" : ": Steam would not relaunch a game started outside it"),
    );
    const depots = steamConfig.depots || {};
    add(
      status(Number.isInteger(depots.windows) && depots.windows > 0),
      "Windows depot id",
      depots.windows ? String(depots.windows) : "not set",
    );
    add(
      "INFO",
      "co-op in this build",
      steamConfig.coop === true
        ? "ON: PLAY WITH FRIENDS is offered (it has to work, and be listed on the store page)"
        : "OFF: PLAY WITH FRIENDS is hidden and invites are ignored (npm run steam:coop -- on, to change)",
    );
  }

  // ---- the game's files, complete against dist/ -----------------------------------------------------------------------------------------
  if (existsSync(game) && existsSync(dist)) {
    const expected = new Map();
    for (const f of walk(dist)) {
      const r = posix(relative(dist, f));
      if (r.endsWith(".DS_Store") || isNote(f) || DEV_ONLY.some((d) => r === d || r.startsWith(d + "/")))
        continue;
      expected.set(r, f);
    }
    const present = new Map(walk(game).map((f) => [posix(relative(game, f)), f]));
    const missing = [],
      differ = [];
    for (const [r, f] of expected) {
      if (r === "version.mjs") continue;
      const got = present.get(r);
      if (!got) missing.push(r);
      else if (statSync(got).size !== statSync(f).size || sha(got) !== sha(f)) differ.push(r);
    }
    const extra = [...present.keys()].filter((r) => !expected.has(r) && r !== "tester.json");
    add(
      missing.length ? "FAIL" : "PASS",
      "the game's files are complete",
      missing.length
        ? `${missing.length} missing, e.g. ${missing.slice(0, 3).join(", ")}`
        : `${expected.size} files, every one of dist/ that is meant to ship`,
    );
    add(
      differ.length ? "FAIL" : "PASS",
      "and unchanged since the pack",
      differ.length
        ? `${differ.length} differ, e.g. ${differ.slice(0, 3).join(", ")}`
        : "same bytes as dist/",
    );
    if (extra.length) add("WARN", "files the game has and dist/ has not", extra.slice(0, 5).join(", "));
    const leftOut = walk(dist).filter(
      (f) => isNote(f) || DEV_ONLY.some((d) => posix(relative(dist, f)).startsWith(d + "/")),
    );
    if (leftOut.length)
      notes.push(
        `Left out on purpose: ${leftOut.length} files, ${mb(leftOut.reduce((n, f) => n + statSync(f).size, 0))} (dist/hunt/ and the .md notes).`,
      );
  } else
    add(
      "FAIL",
      "the game's files are complete",
      existsSync(game) ? `no source folder to compare with (${dist})` : "no game folder",
    );

  // ---- address scrub: nothing a player can reach points at GitHub or Netlify -------------------------------------------------------------
  const hits = [];
  const found = [];
  for (const f of files) {
    const r = rel(f);
    if (
      !TEXT.test(f) ||
      r.includes("node_modules/") ||
      r.includes("/locales/") ||
      statSync(f).size > 4 * 1048576
    )
      continue;
    let text = readFileSync(f, "utf8");
    const local = posix(relative(appDir, f));
    // (an address in a comment cannot be reached; and the libraries' own files name their home pages)
    if (/\.(mjs|js|cjs)$/i.test(f))
      text = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
    for (const [pattern, what] of SECRETS) if (pattern.test(text)) hits.push(`${local}: ${what}`);
    if (URL_PATTERN.test(text) && !THIRD_PARTY.test(local)) found.push(local);
  }
  add(
    hits.length ? "FAIL" : "PASS",
    "no secrets in the files",
    hits.length ? hits.slice(0, 5).join("; ") : "scanned every text file",
  );
  const bad = found.filter((f) => !URL_ALLOW[f]);
  add(
    bad.length ? "FAIL" : "PASS",
    "no GitHub or Netlify address in reach",
    bad.length
      ? bad.join(", ")
      : found.length
        ? `only in ${found.join(", ")} (${found.map((f) => URL_ALLOW[f]).join("; ")})`
        : "none",
  );

  // ---- the executable -------------------------------------------------------------------------------------------------------------------
  const name = lib.parseName(
    existsSync(join(game, "name.mjs")) ? readFileSync(join(game, "name.mjs"), "utf8") : "",
  );
  const exe = [
    join(root, name.slug + ".exe"),
    join(root, name.slug),
    join(root, "Contents", "MacOS", name.slug),
  ].find(existsSync);
  const windows = !!exe && exe.endsWith(".exe");
  if (!exe) add("FAIL", "the executable", `no ${name.slug}.exe or ${name.slug} at the folder's root`);
  else {
    add("PASS", "the executable", basename(exe) + " " + mb(statSync(exe).size));
    const bytes = readFileSync(exe);
    // Electron's fuses (a sentinel, a version, a count, then one character per fuse: 0 off, 1 on, r removed).
    const sentinel = bytes.indexOf("dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX");
    if (sentinel < 0) add("WARN", "Electron fuses", "not found in the executable");
    else {
      const at = sentinel + 32 + 2;
      const fuse = (i) => String.fromCharCode(bytes[at + i]);
      const state = { runAsNode: fuse(0), nodeOptions: fuse(2), inspect: fuse(3) };
      const off = Object.values(state).every((c) => c === "0");
      add(
        off ? "PASS" : "FAIL",
        "Electron fuses",
        off ? "run-as-node, NODE_OPTIONS and --inspect are off" : JSON.stringify(state) + " (0 is off)",
      );
    }
    if (windows) {
      const pe = parsePE(bytes);
      if (!pe) add("FAIL", "the executable is a Windows program", "not a PE file");
      else {
        const v = pe.version;
        add(pe.machine === 0x8664 ? "PASS" : "FAIL", "64-bit", "machine 0x" + pe.machine.toString(16));
        add(
          v.ProductName === name.name ? "PASS" : "FAIL",
          "exe name",
          `ProductName "${v.ProductName}"${v.ProductName === name.name ? "" : `, expected "${name.name}"`}`,
        );
        add(
          v.FileDescription && !/electron/i.test(v.FileDescription) ? "PASS" : "FAIL",
          "exe description",
          `"${v.FileDescription}"`,
        );
        add(
          v.FileVersion && v.FileVersion.startsWith(pkg.version || "?") ? "PASS" : "FAIL",
          "exe version",
          `FileVersion ${v.FileVersion}, package ${pkg.version}`,
        );
        add(v.LegalCopyright ? "PASS" : "WARN", "exe copyright", v.LegalCopyright || "empty");
        add(
          pe.iconGroups > 0 && pe.icons > 0 ? "PASS" : "FAIL",
          "exe icon",
          `${pe.iconGroups} icon group(s), ${pe.icons} picture(s)`,
        );
      }
    }
  }

  // ---- the Steam module ----------------------------------------------------------------------------------------------------------------
  const sw = join(appDir, "node_modules", "steamworks.js");
  if (windows) {
    const win64 = join(sw, "dist", "win64");
    const need = ["steam_api64.dll", "steamworksjs.win32-x64-msvc.node"];
    const lacking = need.filter((n) => !existsSync(join(win64, n)));
    add(
      lacking.length ? "FAIL" : "PASS",
      "Steam's DLL and the native module",
      lacking.length ? "missing: " + lacking.join(", ") : need.join(" + "),
    );
    const foreign = ["linux64", "osx"].filter((d) => existsSync(join(sw, "dist", d)));
    add(
      foreign.length ? "WARN" : "PASS",
      "no other system's Steam files",
      foreign.length ? foreign.join(", ") + " are still in the Windows folder" : "none",
    );
  } else if (existsSync(sw)) add("PASS", "the Steam module", "present");
  else add("FAIL", "the Steam module", "node_modules/steamworks.js is not packed");

  // ---- size ------------------------------------------------------------------------------------------------------------------------------
  const sizes = files.map((f) => [f, statSync(f).size]).sort((a, b) => b[1] - a[1]);
  const total = sizes.reduce((n, [, s]) => n + s, 0);
  add(
    total > 1.5 * 1073741824 ? "WARN" : "PASS",
    "total size",
    `${mb(total)} in ${files.length} files; largest ${sizes
      .slice(0, 3)
      .map(([f, s]) => basename(f) + " " + mb(s))
      .join(", ")}`,
  );
  const huge = sizes.filter(([, s]) => s > 400 * 1048576);
  add(
    huge.length ? "WARN" : "PASS",
    "no single huge file",
    huge.length
      ? huge.map(([f, s]) => basename(f) + " " + mb(s)).join(", ")
      : "none over 400 MB (Steam's advice: no giant executables)",
  );

  // ---- what every program in the Windows folder needs -------------------------------------------------------------------------------------
  const imports = [];
  let vcNeeded = false,
    debug = [];
  if (windows) {
    const localNames = new Set(files.map((f) => basename(f).toLowerCase()));
    for (const f of files.filter((x) => /\.(dll|node|exe)$/i.test(x))) {
      let pe;
      try {
        pe = parsePE(readFileSync(f));
      } catch {
        pe = null;
      }
      if (!pe) continue;
      const all = [...pe.imports.map((n) => [n, false]), ...pe.delay.map((n) => [n, true])];
      const outside = [];
      for (const [n, delayed] of all) {
        if (isDebugRuntime(n)) debug.push(`${rel(f)} needs ${n}`);
        if (isSystemDll(n) || localNames.has(n.toLowerCase())) continue;
        outside.push(n + (delayed ? " (loaded late)" : ""));
        if (isVcRuntime(n) && !delayed) vcNeeded = true;
        else if (isVcRuntime(n)) vcNeeded = true;
      }
      imports.push({ file: rel(f), total: all.length, outside });
    }
    add(
      debug.length ? "FAIL" : "PASS",
      "no debug runtimes",
      debug.length ? debug.slice(0, 3).join("; ") : "no …D.dll imports",
    );
    const odd = imports.flatMap((i) =>
      i.outside.filter((n) => !isVcRuntime(n)).map((n) => `${i.file}: ${n}`),
    );
    add(
      odd.length ? "WARN" : "PASS",
      "imports from outside Windows (other than Visual C++)",
      odd.length ? odd.slice(0, 6).join("; ") : "none",
    );
    if (vcNeeded)
      add(
        "ACTION",
        "Visual C++ Redistributable",
        "NEEDED: " +
          imports
            .filter((i) => i.outside.some(isVcRuntime))
            .map((i) => `${i.file} imports ${i.outside.filter(isVcRuntime).join(", ")}`)
            .join("; ") +
          '. Tick "Visual C++ Redist 2015-2022 x64" in Steamworks > Installation > Redistributables, or the Steam module fails to load on a clean machine and the game plays on without Steam, silently.',
      );
    else add("PASS", "Visual C++ Redistributable", "no program here imports the Visual C++ runtime");
  }

  const ok = !rows.some((r) => r.status === "FAIL");
  return { rows, ok, notes, imports, vcNeeded, build };
}

const colour = {
  INFO: "\x1b[36m",
  PASS: "\x1b[32m",
  FAIL: "\x1b[31m",
  WARN: "\x1b[33m",
  ACTION: "\x1b[35m",
  SKIP: "\x1b[90m",
};
export function print(result, { colours = process.stdout.isTTY } = {}) {
  const w = Math.max(...result.rows.map((r) => r.check.length));
  for (const r of result.rows) {
    const tag = r.status.padEnd(6);
    console.log(
      `${colours ? (colour[r.status] || "") + tag + "\x1b[0m" : tag} ${r.check.padEnd(w)}  ${r.detail}`,
    );
  }
  for (const n of result.notes || []) console.log("note: " + n);
  if (result.imports?.length) {
    console.log("\nWhat each program here imports that is not part of Windows (every .exe, .dll and .node):");
    const list = result.imports.filter((i) => i.outside.length);
    if (!list.length) console.log("  nothing: every import is part of Windows or sits beside the program");
    for (const i of list) console.log(`  ${i.file}: ${i.outside.join(", ")}`);
    console.log(`  (${result.imports.length} programs read)`);
  }
  if (result.vcNeeded)
    console.log(
      '\n!! ACTION IN STEAMWORKS: this build needs the Visual C++ Redistributable.\n!! Steamworks > your app > SteamPipe/Installation > Redistributables > tick "Visual C++ 2015-2022 x64". Valve\'s reviewers use clean machines.',
    );
  console.log(result.ok ? "\nRESULT: PASS" : "\nRESULT: FAIL");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const folder = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--dist");
  if (!folder) {
    console.error(
      "Usage: node scripts/verify-build.mjs <packed folder> [--review] [--allow-not-for-upload] [--dist <dir>] [--json]",
    );
    process.exit(2);
  }
  const dist = args.includes("--dist") ? resolve(args[args.indexOf("--dist") + 1]) : undefined;
  const result = verify(folder, {
    review: args.includes("--review"),
    allowNotForUpload: args.includes("--allow-not-for-upload"),
    ...(dist && { dist }),
  });
  if (args.includes("--json")) console.log(JSON.stringify(result, null, 2));
  else print(result);
  process.exit(result.ok ? 0 : 1);
}
