// The desktop shell for Steam (desktop/): which file a game address may mean (nothing outside the game's folder), what it is served as,
// which of the player's saved keys are mirrored to the file Steam Cloud syncs and what that file may hold, which links may leave the
// game, where a saved window may reappear, the Steam wrapper against a fake steamworks.js (it can never stop the game), and the
// settings that keep the window locked down and the uploads from going live by accident. Electron itself is not needed to run this.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./desktop/lib.cjs");
const { NAME, TEST_APP_ID, createSteam, readConfig, launchLobby } = require("./desktop/steam.cjs");
const read = (file) => readFileSync(file, "utf8");

// ---- which file an address means -------------------------------------------------------------------------------------------
{
  const root = "/srv/game";
  const at = (url) => lib.resolveGameFile(root, url);
  assert.equal(at("app://game/index.html"), "/srv/game/index.html");
  assert.equal(at("app://game/"), "/srv/game/index.html", "the front door");
  assert.equal(at("app://game"), "/srv/game/index.html");
  assert.equal(
    at("app://game/assets/fish.glb?v=2#x"),
    "/srv/game/assets/fish.glb",
    "a query or a fragment is not part of the file",
  );
  assert.equal(
    at("app://game/assets/fonts/dm-sans-variable.woff2"),
    "/srv/game/assets/fonts/dm-sans-variable.woff2",
  );
  assert.equal(
    at("app://game//etc/passwd"),
    "/srv/game/etc/passwd",
    "a second slash is still inside the game",
  );
  // The address parser itself folds `..` (also written %2e%2e) into the path before the file is looked for, so a climb stays inside the folder:
  for (const climbing of [
    "app://game/../secret",
    "app://game/assets/../../secret",
    "app://game/%2e%2e/secret",
    "app://game/assets/%2E%2E/%2E%2E/secret",
  ])
    assert.equal(at(climbing), "/srv/game/secret", `a climb stays in the folder: ${climbing}`);
  // What it does not fold is turned down here: an encoded slash that decodes into a climb, a backslash, a NUL, or another address.
  for (const evil of [
    "app://game/%2e%2e%2fsecret",
    "app://game/assets/%2e%2e%2f%2e%2e%2fsecret",
    "app://game/..%5Csecret",
    "app://game/a%00b",
    "app://game/%",
    "app://other/index.html",
    "app://game.evil.com/index.html",
    "file:///etc/passwd",
    "https://game/index.html",
    "not an address",
    "",
  ])
    assert.equal(at(evil), null, `not served: ${evil}`);
  assert.equal(lib.GAME_ORIGIN, "app://game");
}

// ---- what it is served as ---------------------------------------------------------------------------------------------------
{
  assert.match(
    lib.mimeFor("a/b/app.mjs"),
    /^text\/javascript/,
    "modules are scripts, or the browser refuses them",
  );
  assert.match(lib.mimeFor("GLTFLoader.js"), /^text\/javascript/);
  assert.match(lib.mimeFor("index.html"), /^text\/html/);
  assert.match(lib.mimeFor("style.css"), /^text\/css/);
  assert.equal(lib.mimeFor("fish.glb"), "model/gltf-binary");
  assert.equal(lib.mimeFor("dm-sans-variable.woff2"), "font/woff2");
  assert.equal(lib.mimeFor("KAREN.GLB"), "model/gltf-binary", "whatever the case");
  assert.equal(lib.mimeFor("mystery.bin"), "application/octet-stream");
  // Every kind of file the game ships has a type. What the game ships is what the repository tracks under dist/: a build machine can
  // put files of its own in that folder (Netlify's build left a .toml there, which broke this check once), and they are not the
  // game's. With no git (a source archive) there is nothing reliable to list, so only the fixed assertions above apply.
  const files = trackedGameFiles();
  if (files) {
    const shipped = new Map();
    for (const file of files) {
      const ext = extname(file).toLowerCase();
      shipped.set(ext, [...(shipped.get(ext) || []), file]);
    }
    assert.ok(shipped.has(".mjs") && shipped.has(".glb"), "the game's own files were found");
    for (const [ext, of] of shipped)
      if (ext && ![".md", ".txt"].includes(ext))
        assert.notEqual(
          lib.mimeFor("x" + ext),
          "application/octet-stream",
          `${ext} files are served as something (${of[0]})`,
        );
  }
}
function trackedGameFiles() {
  try {
    const listed = execFileSync("git", ["ls-files", "dist"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    })
      .split("\n")
      .filter(Boolean);
    return listed.length ? listed : null;
  } catch {
    return null;
  }
}

// ---- the save mirror ----------------------------------------------------------------------------------------------------------
{
  const values = {
    "pool-panic.records.v1": '{"unlocked":5}',
    "pool-panic.story.v1": '{"fund":120}',
    "pool-panic.achievements.v1": '["RESCUE"]',
    "pool-panic.crashlog.v1": "a device's black box: not a player's progress",
    "pool-panic.hunt.v1": "a crash hunt's state",
    "pool-panic.reports.v1": '{"device":"K7Q2M5XA","auto":true}', // the device code and whether reports go by themselves
    "pool-panic.playtest.v1": '{"on":true}', // whether this device is playtesting
    "pool-panic.playtest.seen.v1": '{"v":1,"levels":{}}', // what the playtest has covered
    "something.else": "x",
    "pool-panic.map.v1": 7, // not a string
    "pool-panic.seen.v1": "x".repeat(300 * 1024), // too big to be the game's
  };
  const text = lib.buildSaveFile(values, 1234);
  const file = JSON.parse(text);
  assert.equal(file.version, 1);
  assert.equal(file.savedAt, 1234);
  assert.deepEqual(
    Object.keys(file.keys).sort(),
    ["pool-panic.achievements.v1", "pool-panic.records.v1", "pool-panic.story.v1"],
    "progress and nothing about the device, nothing that is not a string, nothing absurd",
  );
  const back = lib.readSaveFile(text);
  assert.equal(back.savedAt, 1234);
  assert.equal(back.keys["pool-panic.records.v1"], '{"unlocked":5}', "what was written is what comes back");
  for (const key of lib.SAVE_KEYS) assert.match(key, /^pool-panic\.[a-z]+\.v1$/, key);
  assert.ok(
    !lib.SAVE_KEYS.some((k) => /crashlog|hunt|reports|playtest/.test(k)),
    "no device state in the mirror",
  );
  // The game's own keys are the ones mirrored: each is in the game's source.
  const sources = [
    "dist/app.mjs",
    "dist/scene/coach-model.mjs",
    "dist/scene/swimmer-models.mjs",
    "dist/story.mjs",
    "dist/week.mjs",
    "dist/free-ui.mjs",
    "dist/look-tuner.mjs",
    "dist/gfx.mjs",
  ]
    .map(read)
    .join("\n");
  for (const key of lib.SAVE_KEYS) assert.ok(sources.includes(key), `${key} is a key the game uses`);

  // A file is read with suspicion: damaged, from another program, or with extra keys.
  assert.equal(lib.readSaveFile("{not json"), null);
  assert.equal(lib.readSaveFile("null"), null);
  assert.equal(
    lib.readSaveFile(JSON.stringify({ version: 2, keys: {} })),
    null,
    "a version this one does not know",
  );
  assert.equal(lib.readSaveFile(JSON.stringify({ version: 1 })), null);
  const odd = lib.readSaveFile(
    JSON.stringify({
      version: 1,
      keys: { "pool-panic.records.v1": "ok", "pool-panic.crashlog.v1": "no", "pool-panic.map.v1": { a: 1 } },
    }),
  );
  assert.deepEqual(odd.keys, { "pool-panic.records.v1": "ok" }, "only the player's keys, only strings");
  assert.equal(odd.savedAt, 0);
  assert.ok(
    lib.sameValues({ "pool-panic.records.v1": "a" }, { "pool-panic.records.v1": "a", other: "b" }),
    "only saved keys count",
  );
  assert.ok(!lib.sameValues({ "pool-panic.records.v1": "a" }, {}), "a key that appeared");
  assert.ok(lib.sameValues({}, {}));
}

// ---- links and windows --------------------------------------------------------------------------------------------------------
{
  for (const ok of [
    "https://github.com/larvuz2/poolpanic/issues/new",
    "https://store.steampowered.com/app/480",
    "https://steamcommunity.com/app/480",
    "https://gist.github.com/x",
  ])
    assert.ok(lib.isSafeExternalUrl(ok), ok);
  for (const bad of [
    "http://github.com/x",
    "https://github.com.evil.example/x",
    "https://evilgithub.com/x",
    "https://example.com",
    "javascript:alert(1)",
    "file:///etc/passwd",
    "app://game/index.html",
    "github.com",
    "",
  ])
    assert.ok(!lib.isSafeExternalUrl(bad), bad);

  const screens = [
    { x: 0, y: 0, width: 1920, height: 1040 },
    { x: 1920, y: 0, width: 1280, height: 720 },
  ];
  const fit = (saved) => lib.fitWindow(saved, screens);
  assert.deepEqual(
    fit(null),
    { width: 1280, height: 720, maximized: false, fullscreen: false },
    "the first launch: 1280 x 720, wherever the system puts it",
  );
  assert.deepEqual(fit({ x: 100, y: 80, width: 1400, height: 900 }), {
    x: 100,
    y: 80,
    width: 1400,
    height: 900,
    maximized: false,
    fullscreen: false,
  });
  assert.equal(fit({ x: 2100, y: 50, width: 1000, height: 600 }).x, 2100, "on the second screen");
  assert.equal(
    fit({ x: 5000, y: 50, width: 1000, height: 600 }).x,
    undefined,
    "on a screen that has been unplugged: the system picks the place",
  );
  assert.equal(fit({ x: 100, y: 5000, width: 1000, height: 600 }).y, undefined, "or far below");
  assert.deepEqual(
    [fit({ width: 100, height: 50 }).width, fit({ width: 100, height: 50 }).height],
    [1280, 720],
    "a window too small to play in gets the default",
  );
  assert.equal(
    fit({ x: 0, y: 0, width: 9000, height: 9000 }).width,
    1920,
    "and one too big is cut to the first screen",
  );
  assert.ok(
    fit({ maximized: true, fullscreen: true }).maximized && fit({ fullscreen: true }).fullscreen,
    "the state of the window is kept",
  );
  assert.equal(lib.fitWindow(undefined, undefined).width, 1280, "no screens known at all");
}

// ---- Steam, against a fake steamworks.js --------------------------------------------------------------------------------------------
{
  const calls = [];
  const fake = (overrides = {}) => ({
    init: (id) => {
      calls.push(["init", id]);
      return {
        localplayer: { getName: () => "Coach", setRichPresence: (k, v) => calls.push(["presence", k, v]) },
        utils: { isSteamRunningOnSteamDeck: () => true },
        apps: { currentGameLanguage: () => "english" },
        achievement: {
          activate: (n) => (calls.push(["activate", n]), true),
          isActivated: (n) => n === "DONE",
        },
        stats: {
          setInt: (n, v) => (calls.push(["setInt", n, v]), true),
          store: () => (calls.push(["store"]), true),
        },
        overlay: { activateToStore: (id, flag) => calls.push(["store page", id, flag]) },
      };
    },
    restartAppIfNecessary: () => false,
    electronEnableSteamOverlay: () => calls.push(["overlay"]),
    ...overrides,
  });
  const make = (lib2, config = { enabled: true, appId: 480, restartIfNeeded: false }) => {
    const logs = [];
    return { steam: createSteam({ load: () => lib2, config, log: (m) => logs.push(m) }), logs };
  };

  {
    const { steam } = make(fake());
    assert.equal(steam.status().available, false, "not started yet");
    const status = steam.start();
    assert.deepEqual(status, {
      available: true,
      appId: 480,
      name: "Coach",
      deck: true,
      language: "english",
      reason: "",
    });
    assert.equal(steam.enableOverlay(), true);
    assert.equal(steam.unlock("RESCUE"), true);
    assert.equal(steam.unlock("bad name!"), false, "a name Steamworks cannot have is not sent");
    assert.equal(steam.unlock("A".repeat(80)), false);
    assert.equal(steam.isUnlocked("DONE"), true);
    assert.equal(steam.isUnlocked("OTHER"), false);
    assert.equal(steam.setStat("SHIFTS", 3.6), true);
    assert.equal(steam.setStat("SHIFTS", "lots"), false, "a stat is a number");
    assert.equal(steam.richPresence("Level 4 · The relay"), true);
    assert.equal(steam.openStore(), true);
    assert.deepEqual(
      calls,
      [
        ["init", 480],
        ["overlay"],
        ["activate", "RESCUE"],
        ["setInt", "SHIFTS", 4],
        ["store"],
        ["presence", "status", "Level 4 · The relay"],
        ["store page", 480, 0],
      ],
      "what Steam is asked, in order",
    );
    assert.ok(NAME.test("FISH_STOPPED") && NAME.test("ACH.1-b") && !NAME.test("a b") && !NAME.test(""));
  }
  {
    // No Steam client: playing on is the whole behaviour.
    const { steam, logs } = make(
      fake({
        init() {
          throw new Error("Steam is not running");
        },
      }),
    );
    const status = steam.start();
    assert.equal(status.available, false);
    assert.equal(status.reason, "Steam is not running");
    assert.equal(logs.length, 1, "it says so once");
    assert.equal(
      steam.unlock("RESCUE") ||
        steam.setStat("A", 1) ||
        steam.richPresence("x") ||
        steam.openStore() ||
        steam.enableOverlay(),
      false,
      "every call says no",
    );
  }
  {
    const { steam, logs } = make(null);
    steam.start();
    const missing = createSteam({
      load: () => {
        throw new Error("Cannot find module");
      },
      config: { enabled: true, appId: 480 },
      log: (m) => logs.push(m),
    });
    assert.equal(missing.start().reason, "steamworks.js is not installed", "a build without the module");
    assert.equal(missing.unlock("RESCUE"), false);
    const off = make(fake(), { enabled: false, appId: 480 });
    assert.equal(off.steam.start().reason, "turned off");
    assert.equal(off.steam.unlock("RESCUE"), false);
  }
  {
    // Steam relaunches a game that was started outside it.
    const { steam } = make(fake({ restartAppIfNecessary: (id) => id === 1234 }), {
      enabled: true,
      appId: 1234,
      restartIfNeeded: true,
    });
    assert.deepEqual(steam.start(), { restart: true });
    const normal = make(fake({ restartAppIfNecessary: () => true }), {
      enabled: true,
      appId: 480,
      restartIfNeeded: false,
    });
    assert.equal(normal.steam.start().available, true, "not asked while the id is Valve's test one");
  }
  {
    // A call that throws is a call that says no.
    const { steam } = make(
      fake({
        init: () => ({
          localplayer: {
            getName: () => "x",
            setRichPresence: () => {
              throw new Error("no");
            },
          },
          achievement: {
            activate: () => {
              throw new Error("unknown achievement");
            },
          },
          stats: {
            setInt: () => {
              throw new Error("no");
            },
            store: () => true,
          },
          overlay: {
            activateToStore: () => {
              throw new Error("no");
            },
          },
        }),
        electronEnableSteamOverlay: () => {
          throw new Error("no electron");
        },
      }),
    );
    assert.equal(steam.start().available, true, "a client with little of the API still starts");
    assert.equal(steam.unlock("ANYTHING"), false);
    assert.equal(steam.setStat("A", 1), false);
    assert.equal(steam.richPresence("x"), false);
    assert.equal(steam.openStore(), false);
    assert.equal(steam.enableOverlay(), false);
  }

  // The configuration file, and the environment over it.
  const dir = mkdtempSync(join(tmpdir(), "pp-steam-"));
  const file = join(dir, "steam.config.json");
  assert.deepEqual(
    readConfig(file, {}),
    { enabled: true, appId: TEST_APP_ID, restartIfNeeded: false },
    "no file: Valve's test app",
  );
  writeFileSync(file, JSON.stringify({ appId: 4242, restartIfNeeded: true }));
  assert.deepEqual(readConfig(file, {}), { enabled: true, appId: 4242, restartIfNeeded: true });
  assert.equal(readConfig(file, { POOLPANIC_STEAM_APPID: "777" }).appId, 777, "the environment wins");
  assert.equal(readConfig(file, { POOLPANIC_STEAM: "0" }).enabled, false, "and can turn Steam off");
  writeFileSync(file, JSON.stringify({ appId: "soon", enabled: false }));
  assert.deepEqual(
    readConfig(file, {}),
    { enabled: false, appId: TEST_APP_ID, restartIfNeeded: false },
    "a bad id is the test app",
  );
  writeFileSync(file, "{ broken");
  assert.equal(readConfig(file, {}).appId, TEST_APP_ID, "a broken file too");
  const shipped = JSON.parse(read("desktop/steam.config.json"));
  assert.ok(Number.isInteger(shipped.appId) && shipped.appId > 0, "the shipped config has an app id");
}

// ---- tester builds: the only build that posts anything --------------------------------------------------------------------------
{
  const ok = "https://poolpanic.netlify.app/api/report";
  // The addresses a report may go to: https and the report path, nothing else in it; this machine's own fake service only when asked.
  assert.equal(lib.isReportUrl(ok), true);
  assert.equal(lib.isReportUrl("https://deploy-preview-21--poolpanic.netlify.app/api/report"), true);
  for (const bad of [
    "http://poolpanic.netlify.app/api/report",
    "https://poolpanic.netlify.app/api/report?x=1",
    "https://poolpanic.netlify.app/api/report#x",
    "https://poolpanic.netlify.app/other",
    "https://user:pass@poolpanic.netlify.app/api/report",
    "ftp://poolpanic.netlify.app/api/report",
    "/api/report",
    "",
    null,
  ])
    assert.equal(lib.isReportUrl(bad), false, `${bad} is not a report address`);
  assert.equal(lib.isReportUrl("http://localhost:8123/api/report"), false, "no http by default");
  assert.equal(
    lib.isReportUrl("http://localhost:8123/api/report", { allowLocal: true }),
    true,
    "a developer's own service",
  );
  assert.equal(lib.isReportUrl("http://127.0.0.1:8123/api/report", { allowLocal: true }), true);
  assert.equal(
    lib.isReportUrl("http://example.com/api/report", { allowLocal: true }),
    false,
    "and only this machine",
  );
  assert.equal(lib.MAX_REPORT_BODY, 262144, "the service's own limit");
  assert.ok(
    read("netlify/functions/report.mjs").includes("const MAX_BODY = 262144"),
    "and it is still the service's limit",
  );

  // What a tester.json says: its own address, a query of plain words, nothing it may not say.
  assert.deepEqual(lib.readTester("{}"), { reports: ok, query: "playtest" });
  assert.deepEqual(lib.readTester(JSON.stringify({ reports: ok, query: "playtest&debug" })), {
    reports: ok,
    query: "playtest&debug",
  });
  assert.equal(
    lib.readTester(JSON.stringify({ reports: "https://evil.example/steal" })).reports,
    ok,
    "an address that is not allowed is the project's own",
  );
  assert.equal(
    lib.readTester(JSON.stringify({ reports: "http://localhost:9/api/report" })).reports,
    ok,
    "a packed app never posts to http",
  );
  assert.equal(
    lib.readTester(JSON.stringify({ reports: "http://localhost:9/api/report" }), { allowLocal: true })
      .reports,
    "http://localhost:9/api/report",
    "an unpacked one may, for a fake service",
  );
  assert.equal(
    lib.readTester(JSON.stringify({ query: "a b<script>" })).query,
    "playtest",
    "a query of anything but plain words is the plain one",
  );
  assert.equal(lib.readTester("{ broken"), null, "a damaged file is not a tester build");
  assert.equal(lib.readTester("[]"), null);
  assert.equal(lib.readTester("7"), null);
  assert.equal(lib.readTester(""), null);

  // The main process posts only for a tester build, only for the game's own window, to the fixed address, and the page gets the way to post
  // only from a tester build; the window's own rules (it may talk to itself only) do not change.
  const main = read("desktop/main.cjs"),
    preload = read("desktop/preload.cjs");
  const handler = main.slice(
    main.indexOf('ipcMain.handle("desktop:report"'),
    main.indexOf('on("steam:unlock"'),
  );
  assert.ok(handler.length > 200, "the report handler is there");
  for (const needed of [
    "!TESTER",
    "trusted(event)",
    "lib.MAX_REPORT_BODY",
    "TESTER.reports",
    "net.fetch",
    'method: "POST"',
    "AbortController",
  ])
    assert.ok(handler.includes(needed), `the report handler has ${needed}`);
  assert.ok(
    !/event\.sender|args\[|url\b/.test(handler.replace("TESTER.reports", "")),
    "and the address is not the page's to choose",
  );
  assert.ok(main.includes("tester: !!TESTER"), "the page is told whether it is a tester build");
  {
    const choice = main.slice(main.indexOf("const TESTER = (() => {"), main.indexOf("const QUERY"));
    assert.ok(
      /if \(DEV && \(process\.argv\.includes\("--tester"\)/.test(choice) &&
        choice.includes("POOLPANIC_REPORTS"),
      "the flag and the environment variables only work from the source, never in a packed app",
    );
    assert.ok(choice.includes("allowLocal: DEV"), "and a packed app never posts to a local address");
  }
  assert.ok(main.includes('"tester.json"'), "a tester.json beside the game makes a tester build");
  assert.ok(
    /connect-src 'self' blob: data:/.test(main),
    "the page itself still connects only to its own files",
  );
  assert.ok(
    preload.includes("...(boot.tester &&") && preload.includes('invoke("desktop:report"'),
    "only a tester build's page gets sendReport",
  );
  assert.ok(
    !/invoke\("desktop:report"[^)]*\)[^;]*\n[^;]*sendReport/.test(preload) &&
      preload.split("desktop:report").length === 2,
    "through one channel",
  );

  // The build script writes tester.json only when asked, and the packer takes the whole game folder with it.
  const prepare = read("desktop/scripts/prepare-game.mjs");
  assert.ok(
    prepare.includes('"--tester"') && prepare.includes("tester.json") && prepare.includes('"desktop-test"'),
    "prepare-game makes a tester build when asked",
  );
  assert.ok(
    /if \(tester\)\s*\n?\s*writeFileSync\(\s*join\(target, "tester.json"\)/.test(prepare),
    "and only then",
  );
  const pkg = JSON.parse(read("desktop/package.json"));
  assert.ok(pkg.scripts["start:tester"].includes("--tester"), "npm run start:tester");
  for (const system of ["win", "mac", "linux"]) {
    assert.ok(
      pkg.scripts["pack:tester:" + system].includes("prepare:game -- --tester"),
      `pack:tester:${system} writes tester.json`,
    );
    assert.ok(
      !pkg.scripts["pack:" + system].includes("--tester"),
      `and pack:${system}, the Steam one, does not`,
    );
  }
  assert.ok(
    read("desktop/electron-builder.yml").includes("game/**/*"),
    "tester.json is packed with the game",
  );
  assert.ok(
    read(".gitignore").includes("desktop/game/"),
    "and is never committed (the game folder is made by the build)",
  );
}

// ---- the CI that makes the downloads: tester builds only, and only its release job may write -------------------------------------
{
  const whole = read(".github/workflows/desktop-test-build.yml");
  const flow = whole
    .split("\n")
    .filter((line) => !line.trim().startsWith("#"))
    .join("\n"); // (the comments may say what the workflow is not)
  assert.match(flow, /^name: Desktop test builds$/m);
  assert.ok(
    /branches: \[main, "claude\/\*\*"\]/.test(flow) &&
      flow.includes('"dist/**"') &&
      flow.includes('"desktop/**"'),
    "on a push to main or a working branch that changes the game or the app",
  );
  assert.ok(flow.includes("workflow_dispatch:"), "and by hand");
  // Only tester builds: the Steam build is made by hand on each system, never by CI, so no CI file ever reaches a depot by accident.
  const scripts = [...flow.matchAll(/script: "([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(scripts.sort(), ["pack:tester:linux", "pack:tester:mac", "pack:tester:win"]);
  assert.ok(!/npm run pack:(win|mac|linux)\b/.test(flow), "CI never packs the Steam build");
  assert.ok(
    !/steamcmd|SteamPipe|app_build|STEAM_|secrets\./i.test(flow),
    "and has no Steam upload and no secret",
  );
  // Read-only unless it is the release job, which is the only one that may write.
  assert.match(flow, /^permissions:\n  contents: read$/m, "read-only by default");
  assert.equal((flow.match(/contents: write/g) || []).length, 1, "one place that writes");
  const release = flow.slice(flow.indexOf("  release:"));
  assert.ok(release.includes("contents: write") && release.includes("needs: pack"), "the release job");
  assert.ok(
    release.includes("desktop-latest") && release.includes("--prerelease"),
    "one rolling pre-release, never a real release",
  );
  assert.ok(!release.includes("ref_name }}\n"), "(the branch name only goes into the notes)");
  // GitHub without a Mac machine does not hold back Windows: the page keeps the Mac zips it has, and says which build they are.
  assert.ok(release.includes("if: ${{ !cancelled() }}"), "also when a pack is missing");
  assert.match(release, /test -f zips\/PoolPanic-windows-x64\.zip && test -f zips\/PoolPanic-linux-x64\.zip/);
  assert.match(
    release,
    /gh release download desktop-latest --pattern 'PoolPanic-mac-\*\.zip' --dir zips[\s\S]*gh release delete desktop-latest/,
    "the Mac's zips are fetched before the page is replaced",
  );
  assert.ok(
    !/gh release download desktop-latest[^\n]*\|\|/.test(release) &&
      release.includes("grep -q 'HTTP 404' why.txt"),
    "and when they cannot be, or GitHub does not answer, the page stays as it is",
  );
  // The files a tester is told to download are the files the build makes.
  for (const file of [
    "PoolPanic-windows-x64.zip",
    "PoolPanic-mac-apple-silicon.zip",
    "PoolPanic-mac-intel.zip",
    "PoolPanic-linux-x64.zip",
  ])
    assert.ok(flow.includes(file), `${file} is made and offered`);
  assert.ok(
    flow.includes("codesign --force --deep --sign -"),
    "the Mac builds are signed ad hoc (Apple Silicon will not run an unsigned program)",
  );
  assert.ok(
    read("desktop/README.md").includes("desktop-latest"),
    "desktop/README.md says where the downloads are",
  );
}

// ---- the settings that keep it safe ---------------------------------------------------------------------------------------------
{
  const main = read("desktop/main.cjs");
  for (const setting of [
    "contextIsolation: true",
    "sandbox: true",
    "nodeIntegration: false",
    "registerSchemesAsPrivileged",
    "will-navigate",
    "setWindowOpenHandler",
    "setPermissionRequestHandler",
    "requestSingleInstanceLock",
  ])
    assert.ok(main.includes(setting), `main.cjs has ${setting}`);
  assert.ok(
    !/webSecurity:\s*false|allowRunningInsecureContent|nodeIntegration:\s*true|contextIsolation:\s*false/.test(
      main,
    ),
    "and nothing that turns the protection off",
  );
  assert.match(main, /app:\/\/|GAME_ORIGIN/, "the game is served from its own address");
  assert.ok(
    (main.includes("lib.SAVE_KEYS") || main.includes("mirror.boot()")) && main.includes("steam.status()"),
    "and tells the page what it may know",
  );
  const preload = read("desktop/preload.cjs");
  assert.ok(
    preload.includes("contextBridge.exposeInMainWorld") &&
      !preload.includes('require("fs")') &&
      !preload.includes('require("node:fs")'),
    "the page gets one frozen object, not Node",
  );
  assert.ok(
    !/ipcRenderer\s*[,}]\s*$/m.test(preload.split("exposeInMainWorld")[1] || ""),
    "and not ipcRenderer itself",
  );

  const pkg = JSON.parse(read("desktop/package.json"));
  assert.equal(pkg.main, "main.cjs");
  assert.ok(
    !/[\^~]/.test(
      pkg.devDependencies.electron +
        pkg.devDependencies["electron-builder"] +
        pkg.dependencies["steamworks.js"],
    ),
    "versions are pinned: a Steam build does not change under you",
  );
  const builder = read("desktop/electron-builder.yml");
  assert.match(builder, /^asar: false$/m, "plain files, which Steam can patch by the file");
  assert.equal(
    [...builder.matchAll(/target: (\w+)/g)].every((m) => m[1] === "dir"),
    true,
    "Steam gets folders, not installers",
  );
  assert.match(
    builder,
    new RegExp('executableName: "?' + lib.parseName(read("dist/name.mjs")).slug + "\\b"),
    "an executable with no space in its name, for the launch options",
  );
  for (const file of ["main.cjs", "preload.cjs", "lib.cjs", "steam.cjs", "steam.config.json"])
    assert.ok(builder.includes("- " + file), `${file} is packed`);

  const vdf = read("desktop/steam/app_build.vdf");
  assert.match(vdf, /"SetLive" ""/, "an upload never goes live by itself");
  assert.ok(
    vdf.includes("YOUR_APP_ID") && vdf.includes("YOUR_DEPOT_ID_WINDOWS"),
    "ids are filled in by whoever has them",
  );
  assert.ok(!/"SetLive" "default"/.test(vdf));
  const ignore = read(".gitignore");
  for (const path of ["desktop/node_modules/", "desktop/game/", "desktop/out", "desktop/steam/output/"])
    assert.ok(ignore.includes(path), `${path} is not committed`);
  assert.ok(
    read("dist/style.css").startsWith("/* The two typefaces are bundled"),
    "the game's fonts are its own files: it looks right with no network",
  );
  assert.ok(
    !/fonts\.googleapis|fonts\.gstatic/.test(read("dist/style.css") + read("dist/index.html")),
    "and asks nobody for them",
  );
}

// ---- a damaged progress file: the one before it, used only for what is missing --------------------------------------------------------------------------
{
  const good = lib.buildSaveFile({ "pool-panic.week.v1": '{"week":2}' });
  const older = lib.buildSaveFile({
    "pool-panic.week.v1": '{"week":1}',
    "pool-panic.coach.v1": '{"gear":1}',
  });
  const files = { "p.json": good, "prev.json": older };
  const reader =
    (damaged = []) =>
    (file) => {
      if (damaged.includes(file) || !(file in files)) throw new Error("unreadable");
      return files[file];
    };
  let picked = lib.pickSaves(["p.json", "prev.json"], reader());
  assert.deepEqual(
    [picked.older, picked.keys["pool-panic.week.v1"]],
    [false, '{"week":2}'],
    "a good file wins",
  );
  picked = lib.pickSaves(["p.json", "prev.json"], reader(["p.json"]));
  assert.equal(picked.older, true, "a damaged file: the one before it, marked older");
  assert.equal(picked.keys["pool-panic.coach.v1"], '{"gear":1}');
  files["p.json"] = "{ broken";
  assert.equal(
    lib.pickSaves(["p.json", "prev.json"], reader()).older,
    true,
    "also when it parses as nothing",
  );
  assert.equal(
    lib.pickSaves(["p.json", "prev.json"], reader(["p.json", "prev.json"])),
    null,
    "both gone: the browser's own storage",
  );
  // (what the page does with them is driven below, with the preload itself in a fake window)
  assert.match(
    read("desktop/preload.cjs"),
    /if \(older && localStorage\.getItem\(key\) !== null\) continue;/,
  );
}

// ---- one folder per Steam account, this machine's settings in one file ---------------------------------------------------------------------------------
{
  const fsx = require("node:fs");
  const vm = require("node:vm");
  const A = "76561198000000001",
    B = "76561198000000002";
  const fakeLib = (id) => ({
    init: () => ({
      localplayer: { getName: () => "Player", getSteamId: () => ({ steamId64: BigInt(id) }) },
      utils: { isSteamRunningOnSteamDeck: () => false },
      apps: { currentGameLanguage: () => "english" },
    }),
    restartAppIfNecessary: () => false,
  });
  const steamId = (id, enabled = true) => {
    const steam = createSteam({
      load: () => fakeLib(id),
      config: { enabled, appId: 5, restartIfNeeded: false },
    });
    steam.start();
    return steam.steamId();
  };
  const noSteam = () => {
    const steam = createSteam({
      load: () => {
        throw new Error("no module");
      },
      config: { enabled: true, appId: 5, restartIfNeeded: false },
    });
    steam.start();
    return steam.steamId();
  };
  // The id: a BigInt from steamworks.js, kept as text; only 17 digits count.
  assert.equal(steamId(A), A);
  assert.equal(steamId("1234567890123456"), null, "16 digits are not a Steam id");
  assert.equal(steamId("123456789012345678"), null, "18 digits neither");
  assert.equal(steamId(A, false), null, "Steam turned off: no account");
  assert.equal(noSteam(), null, "Steam did not start: no account");
  assert.equal(lib.steamIdOf(A), A);
  for (const bad of ["", "abc", "7656119800000000x", null, undefined, 1.5, "../../evil1234567"])
    assert.equal(lib.steamIdOf(bad), null, String(bad));

  const fresh = () => mkdtempSync(join(tmpdir(), "pp-acct-"));
  const exists = (...p) => fsx.existsSync(join(...p));
  const logs = () => {
    const lines = [];
    const log = (t) => lines.push(t);
    log.lines = lines;
    return log;
  };
  const SET = (week, volume) => ({
    "pool-panic.week.v1": JSON.stringify({ week }),
    "pool-panic.settings.v1": JSON.stringify({ master: volume }),
    "pool-panic.look.v1": '{"v":1}',
  });

  // The preload, run for real in a fake window: `owner` is what the page's own storage already says, `store` what it holds.
  const page = (boot, store) => {
    const items = new Map(Object.entries(store));
    const local = {
      getItem: (k) => (items.has(k) ? items.get(k) : null),
      setItem: (k, v) => items.set(k, String(v)),
      removeItem: (k) => items.delete(k),
    };
    const sent = [];
    const hello = {
      version: "1",
      platform: "win32",
      steam: { available: false },
      tester: false,
      support: "",
      coop: false,
      ...boot,
    };
    const ticks = [],
      given = {};
    const sandbox = {
      require: (name) =>
        name === "electron"
          ? {
              contextBridge: { exposeInMainWorld: (name, api) => (given[name] = api) },
              ipcRenderer: {
                sendSync: (channel, values) =>
                  channel === "desktop:boot" ? hello : (sent.push(values), true),
                send: (channel, values) => sent.push(values),
                invoke() {},
                on() {},
              },
            }
          : {},
      localStorage: local,
      window: { addEventListener() {} },
      setInterval: (fn) => ticks.push(fn),
    };
    vm.runInNewContext(read("desktop/preload.cjs"), sandbox);
    return { items, local, sent, given, look: () => ticks.forEach((t) => t()) };
  };
  // The interface grows with a window bigger than 1920 × 1080, and never shrinks in a smaller one.
  for (const [w, h, zoom] of [
    [1280, 720, 1],
    [1920, 1080, 1],
    [1920, 1200, 1],
    [2560, 1080, 1],
    [2560, 1440, 1.33],
    [2560, 1600, 1.33],
    [3440, 1440, 1.33],
    [3840, 2160, 2],
    [7680, 4320, 4],
    [20000, 12000, 4],
    [0, 0, 1],
  ])
    assert.equal(lib.pageZoom(w, h), zoom, `${w} x ${h}`);
  assert.match(read("desktop/main.cjs"), /zoomFactor: lib\.pageZoom\(size\.width, size\.height\)/);
  assert.match(
    read("desktop/main.cjs"),
    /\["resize", "enter-full-screen", "leave-full-screen", "maximize", "unmaximize"\]\)\s*win\.on\(event, fitPage\);/,
    "looked at again whenever the window changes",
  );
  // The page is told why the one before it died, once (a game that was only stopped is not offered a crash report: dist/app.mjs).
  {
    const boot = lib.createMirror({ dataDir: fresh(), steamId: A, log: logs() }).boot();
    assert.equal(page(boot, {}).given.desktop.crashed, null, "an ordinary start");
    assert.equal(page({ ...boot, crashed: "oom" }, {}).given.desktop.crashed, "oom", "after its page died");
  }
  assert.match(
    read("desktop/main.cjs"),
    /const crashed = pageDied;\s*pageDied = null;\s*event\.returnValue = \{\s*crashed,/,
    "told once, then forgotten",
  );
  assert.match(read("desktop/main.cjs"), /pageDied = details\.reason;/);
  const owned = (m, items) => ({ ...items });

  // 1. Two accounts, one after the other, on one machine (and one Windows user): never each other's progress, always the same machine settings.
  {
    const dir = fresh();
    const m1 = lib.createMirror({ dataDir: dir, steamId: A, log: logs() });
    let p = page(m1.boot(), {});
    assert.equal(p.items.get("pool-panic.week.v1"), undefined, "a first start has nothing");
    // A plays: the page's keys change, the mirror writes them.
    m1.write(SET(3, 80));
    assert.ok(exists(dir, "saves", A, "progress.json"), "A's progress is in A's folder");
    assert.ok(exists(dir, "machine.json"), "the settings are in machine.json");
    assert.ok(
      !exists(dir, "saves", A, "machine.json") &&
        !JSON.stringify(JSON.parse(read(join(dir, "saves", A, "progress.json")))).includes("settings"),
      "no setting in the Cloud's folder",
    );
    const storeAfterA = { ...Object.fromEntries(p.items), ...SET(3, 80) }; // (the page's storage as A left it, owner marker included)
    // B starts: another account, the page's storage still holds A's run.
    const m2 = lib.createMirror({ dataDir: dir, steamId: B, log: logs() });
    p = page(m2.boot(), storeAfterA);
    assert.equal(p.items.get("pool-panic.week.v1"), undefined, "B does not continue A's run");
    assert.equal(
      JSON.parse(p.items.get("pool-panic.settings.v1")).master,
      80,
      "…but has the machine's volume",
    );
    m2.write({ ...Object.fromEntries(p.items), "pool-panic.week.v1": '{"week":1}' });
    assert.ok(exists(dir, "saves", B, "progress.json"));
    assert.equal(
      JSON.parse(read(join(dir, "saves", A, "progress.json"))).keys["pool-panic.week.v1"],
      '{"week":3}',
      "A's file is untouched",
    );
    // A comes back: A's own run, B's nothing; the same volume.
    const m3 = lib.createMirror({ dataDir: dir, steamId: A, log: logs() });
    p = page(m3.boot(), Object.fromEntries(p.items));
    assert.equal(p.items.get("pool-panic.week.v1"), '{"week":3}', "A gets A's run back");
    assert.equal(JSON.parse(p.items.get("pool-panic.settings.v1")).master, 80);
    // The same account again: the page's storage stays as it is, the file is the truth.
    p = page(m3.boot(), { ...Object.fromEntries(p.items), "pool-panic.week.v1": '{"week":2}' });
    assert.equal(p.items.get("pool-panic.week.v1"), '{"week":3}', "the file wins for the same account");
  }

  // 2. The old single file is adopted once, and only once (a second account cannot take it as well).
  {
    const dir = fresh();
    fsx.mkdirSync(join(dir, "saves"), { recursive: true });
    fsx.writeFileSync(
      join(dir, "saves", "progress.json"),
      lib.buildSaveFile({ "pool-panic.week.v1": '{"week":7}' }),
    );
    fsx.writeFileSync(
      join(dir, "saves", "progress.previous.json"),
      lib.buildSaveFile({ "pool-panic.week.v1": '{"week":6}' }),
    );
    const log1 = logs();
    const m1 = lib.createMirror({ dataDir: dir, steamId: A, log: log1 });
    assert.equal(m1.boot().saves["pool-panic.week.v1"], '{"week":7}', "the first account has the old file");
    assert.ok(
      !exists(dir, "saves", "progress.json") && !exists(dir, "saves", "progress.previous.json"),
      "it was moved, not copied",
    );
    assert.ok(exists(dir, "saves", A, "progress.previous.json"), "with its earlier copy");
    assert.ok(
      log1.lines.some((l) => /Saves: this Steam account's folder; adopted the single progress file/.test(l)),
    );
    assert.ok(!log1.lines.some((l) => l.includes(A)), "the log never names the id");
    const m2 = lib.createMirror({ dataDir: dir, steamId: B, log: logs() });
    assert.equal(m2.boot().saves, null, "a second account takes nothing");
    assert.equal(m1.account.adopted.length, 1);
    assert.equal(
      lib.createMirror({ dataDir: dir, steamId: A, log: logs() }).account.adopted.length,
      0,
      "and the first is not adopted twice",
    );
    // A file the account already has always wins over an old one.
    fsx.writeFileSync(
      join(dir, "saves", "progress.json"),
      lib.buildSaveFile({ "pool-panic.week.v1": '{"week":99}' }),
    );
    const m3 = lib.createMirror({ dataDir: dir, steamId: A, log: logs() });
    assert.equal(m3.boot().saves["pool-panic.week.v1"], '{"week":7}', "the account's own file wins");
    assert.ok(exists(dir, "saves", "progress.json"), "(and the old file stays where it was)");
  }

  // 3. No Steam after Steam: the account that played last. Steam after local: the local folder is adopted by the first account.
  {
    const dir = fresh();
    const withoutSteam = lib.createMirror({ dataDir: dir, steamId: null, log: logs() });
    assert.equal(withoutSteam.account.kind, "local");
    withoutSteam.write(SET(4, 50));
    assert.ok(exists(dir, "saves", "local", "progress.json"));
    const log = logs();
    const first = lib.createMirror({ dataDir: dir, steamId: A, log });
    assert.equal(
      first.boot().saves["pool-panic.week.v1"],
      '{"week":4}',
      "Steam after local: the first account adopts what was played without it",
    );
    assert.ok(!exists(dir, "saves", "local"), "(the local folder moved in)");
    assert.ok(log.lines.some((l) => /adopted the local folder/.test(l)));
    first.write(SET(5, 50));
    const second = lib.createMirror({ dataDir: dir, steamId: B, log: logs() });
    assert.equal(second.boot().saves, null, "a second account does not get the local run");
    second.write(SET(1, 50));
    // Steam gone: the account that played last (B), whoever sits at the machine.
    const log2 = logs();
    const off = lib.createMirror({ dataDir: dir, steamId: null, log: log2 });
    assert.equal(off.account.kind, "last");
    assert.equal(off.boot().saves["pool-panic.week.v1"], '{"week":1}');
    assert.equal(off.owner, "steam:" + B, "the page's storage keeps its owner: nothing is wiped");
    assert.ok(log2.lines.some((l) => /the last account's folder \(no Steam\)/.test(l)));
    assert.equal(JSON.parse(read(join(dir, "last-account.json"))).id, B);
    assert.ok(
      !exists(dir, "saves", "last-account.json"),
      "remembered outside saves/, never in the Cloud's folder",
    );
    // A damaged id remembered is no account.
    fsx.writeFileSync(join(dir, "last-account.json"), '{"id":"12345"}');
    assert.equal(lib.createMirror({ dataDir: dir, steamId: null, log: logs() }).account.kind, "local");
  }

  // 4. A damaged file: the one before it, used only where the page has nothing; the damaged one is kept aside, never over the good copy.
  {
    const dir = fresh();
    const m1 = lib.createMirror({ dataDir: dir, steamId: A, log: logs() });
    m1.write({ "pool-panic.week.v1": '{"week":1}' });
    m1.write({ "pool-panic.week.v1": '{"week":2}' });
    fsx.writeFileSync(join(dir, "saves", A, "progress.json"), "{ broken");
    const log = logs();
    const m2 = lib.createMirror({ dataDir: dir, steamId: A, log });
    const boot = m2.boot();
    assert.deepEqual([boot.savesOlder, boot.saves["pool-panic.week.v1"]], [true, '{"week":1}']);
    assert.ok(log.lines.some((l) => /could not be read: using the one before it/.test(l)));
    // the page already holds newer values: the older copy fills only what is missing
    const p = page(boot, { "pool-panic.owner.v1": "steam:" + A, "pool-panic.week.v1": '{"week":5}' });
    assert.equal(p.items.get("pool-panic.week.v1"), '{"week":5}', "an older copy never overwrites");
    m2.write({ "pool-panic.week.v1": '{"week":6}' });
    assert.ok(exists(dir, "saves", A, "progress.damaged.json"), "the damaged file is kept aside");
    assert.equal(
      lib.readSaveFile(read(join(dir, "saves", A, "progress.previous.json"))).keys["pool-panic.week.v1"],
      '{"week":1}',
      "and does not replace the good earlier copy",
    );
    // a damaged machine file the same way
    fsx.writeFileSync(join(dir, "machine.json"), "nope");
    const damagedMachine = lib.createMirror({ dataDir: dir, steamId: A, log: logs() }).boot();
    assert.equal(
      damagedMachine.machineOlder,
      true,
      "the earlier machine.json is used, only for what is missing",
    );
    fsx.rmSync(join(dir, "machine.previous.json"));
    assert.equal(
      lib.createMirror({ dataDir: dir, steamId: A, log: logs() }).boot().machine,
      null,
      "and with no earlier one, the page's own storage",
    );
  }

  // 5. A folder that cannot be written: nothing throws, the problem is said, the page plays from its own storage.
  {
    const dir = fresh();
    fsx.writeFileSync(join(dir, "saves"), "a file where the folder should be");
    const log = logs();
    const m = lib.createMirror({ dataDir: dir, steamId: A, log });
    assert.ok(m.account.problem, "the problem is said");
    assert.ok(log.lines.some((l) => /PROBLEM/.test(l)));
    assert.doesNotThrow(() => m.boot());
    assert.doesNotThrow(() => m.write(SET(1, 50)));
    assert.equal(m.boot().saves, null);
    // the settings still reach machine.json (the data folder itself is writable)
    assert.ok(exists(dir, "machine.json"));
    // an id that is not 17 digits is no account at all: the local folder
    assert.equal(lib.createMirror({ dataDir: fresh(), steamId: "1234", log: logs() }).account.kind, "local");
  }

  // 6. The page: a storage with no owner yet (an install from before accounts) is this account's; another owner's progress goes; the settings stay.
  {
    const dir = fresh();
    const m = lib.createMirror({ dataDir: dir, steamId: A, log: logs() });
    let p = page(m.boot(), SET(9, 30));
    assert.equal(p.items.get("pool-panic.week.v1"), '{"week":9}', "an old install keeps its progress");
    assert.equal(p.items.get("pool-panic.owner.v1"), "steam:" + A);
    p.look();
    assert.ok(
      p.sent.some((v) => v && v["pool-panic.week.v1"]),
      "and the first look makes the files from it",
    );
  }

  // 7. Every key of the game is in one of the two lists, or is known to be this device's: a forgotten one fails here.
  {
    const deviceKeys = new Set([
      "pool-panic.crashlog.v1",
      "pool-panic.hunt.v1",
      "pool-panic.reports.v1",
      "pool-panic.playtest.v1",
      "pool-panic.playtest.seen.v1",
      "pool-panic.gfx.v1", // the crash tier: a device
      "pool-panic.devmenu.v1", // the DEV menu's last difficulty: a developer's
      "pool-panic.owner.v1", // the preload's own mark
    ]);
    const files = [];
    const walk = (d) => {
      for (const e of fsx.readdirSync(d, { withFileTypes: true })) {
        if (e.isDirectory()) walk(join(d, e.name));
        else if (/\.mjs$/.test(e.name)) files.push(join(d, e.name));
      }
    };
    walk("dist");
    const used = new Set();
    for (const f of files)
      for (const m of read(f).matchAll(/pool-panic\.[a-z]+(?:\.[a-z]+)?\.v\d+/g)) used.add(m[0]);
    const forgotten = [...used].filter(
      (k) => !lib.SAVE_KEYS.includes(k) && !deviceKeys.has(k) && !k.startsWith("pool-panic.hunt."),
    );
    assert.deepEqual(
      forgotten,
      [],
      "a key of the game that is in neither list of desktop/lib.cjs nor known to be the device's",
    );
    assert.deepEqual(
      lib.PROGRESS_KEYS.filter((k) => lib.MACHINE_KEYS.includes(k)),
      [],
      "no key in both",
    );
    assert.ok(
      lib.MACHINE_KEYS.includes("pool-panic.settings.v1") &&
        !lib.PROGRESS_KEYS.includes("pool-panic.settings.v1"),
      "video and sound settings are the machine's",
    );
  }
  // The Cloud's path in the docs.
  assert.match(read("desktop/README.md"), /NoRunning\/saves\/\{64BitSteamID\}/);
}

// ---- leaving: QUIT and the X keep the last copy of the progress, and the process is gone in time; the graphics card's way out ---------------------------------
{
  const main = read("desktop/main.cjs"),
    preload = read("desktop/preload.cjs"),
    readme = read("desktop/README.md");
  // (driven for real by `node desktop/scripts/smoke.mjs <packed folder> --quit`: a key changed, QUIT or the X within a moment, started again, the key is
  // there; a page in an endless loop, out of sight in two seconds and gone soon after; the CI workflow does it on Windows)
  assert.match(main, /async function leave\(why\)/);
  assert.match(main, /on\("desktop:quit", \(\) => \{[^}]*leave\("QUIT"\)/s, "QUIT goes through `leave`");
  assert.match(
    main,
    /win\.on\("close", \(event\) => \{[\s\S]{0,400}event\.preventDefault\(\);\s*leave\(/,
    "so does the window's X",
  );
  assert.match(main, /app\.on\("before-quit", \(event\) => \{[\s\S]{0,200}leave\(/, "and any other way out");
  assert.match(main, /askPageToSave\(1000\)/, "the page is waited for about a second");
  assert.match(
    main,
    /setTimeout\(\(\) => \{[\s\S]{0,200}Quit ended the hard way[\s\S]{0,200}app\.exit\(0\);\s*\}, 4000\)/,
    "a hard end four seconds after the ask, said in the log",
  );
  assert.ok(
    main.indexOf("askPageToSave(1000)") < main.indexOf("rememberWindow();\n  quitCleared = true") &&
      main.indexOf("rememberWindow();\n  quitCleared = true") < main.indexOf("win.hide()"),
    "the last copy, then the window's place, then out of sight",
  );
  assert.match(
    main,
    /process\.platform === "darwin" && win\.isFullScreen\(\)\)\) \{[^}]*setBackgroundThrottling\(true\);\s*\} catch \{\}\s*win\.hide\(\);/,
    "a Mac's full-screen window is not hidden; any other stops drawing as it goes out of sight",
  );
  assert.match(
    preload,
    /ipcRenderer\.on\("desktop:flush", \(\) => ipcRenderer\.send\("desktop:flush-reply", snapshot\(\)\)\)/,
    "the page answers with what it holds now",
  );
  assert.match(
    main,
    /on\("desktop:flush-reply", \(_event, values\) => \{[\s\S]{0,200}mirror\.write\(values\)/,
  );
  // The graphics card: `--gpu=default` or `--gpu=low`, in every build.
  assert.equal(lib.gpuArgument(["app", "--gpu=low"]), "low");
  assert.equal(lib.gpuArgument(["--GPU=Default"]), "default");
  assert.equal(lib.gpuArgument(["--gpu=high", "--gpu", "low", "gpu=low"]), "", "only the two words");
  assert.deepEqual(lib.gpuSwitches("win32", {}, ["--gpu=default"]), []);
  assert.deepEqual(lib.gpuSwitches("win32", {}, ["--gpu=low"]), [
    ["force_low_power_gpu"],
    ["force-low-power-gpu"],
  ]);
  assert.ok(
    lib.gpuSwitches("win32", {}, ["--gpu=bogus"]).some(([n]) => n === "force_high_performance_gpu"),
    "the default stays",
  );
  assert.deepEqual(
    lib.gpuSwitches("win32", {}, ["--gpu=default"]),
    lib.gpuSwitches("win32", { POOLPANIC_GPU: "default" }),
  );
  assert.match(
    main,
    /lib\.gpuSwitches\(process\.platform, LOCKED \? \{\} : env, process\.argv\)/,
    "the release reads the argument, not the environment",
  );
  assert.match(main, /Graphics card choice: /, "and says what it chose");
  assert.match(readme, /--gpu=default/, "support has the line");
}

// ---- the page's young memory: one `js-flags` switch, in every build -------------------------------------------------------------------------------------
{
  const main = read("desktop/main.cjs");
  assert.match(
    main,
    /appendSwitch\("js-flags", "--min-semi-space-size=32 --max-semi-space-size=64"\)/,
    "a bigger young generation: about 5 minor collections in 24 s of play instead of about 70 (Chromium's own trace, scripts/smoke.mjs-style run in the notes)",
  );
  assert.match(main, /SHIPPING \|\| env\.POOLPANIC_GC_DEFAULT !== "1"/, "a Steam build cannot turn it off");
  for (const file of ["main.cjs", "lib.cjs", "steam.cjs", "preload.cjs"])
    assert.equal(
      (read("desktop/" + file).match(/["']js-flags["']/g) || []).length,
      file === "main.cjs" ? 1 : 0,
      `${file}: nothing else sets js-flags (a second one replaces the first)`,
    );
  assert.ok(main.indexOf('"js-flags"') < main.indexOf("whenReady()"), "set before the app is ready");
}

// ---- every script parses ---------------------------------------------------------------------------------------------------------
// Electron is not here to start the app, so at least a slipped brace in main.cjs or preload.cjs cannot get through.
{
  const parses = (file) => {
    try {
      execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
      return true;
    } catch {
      return false;
    }
  };
  const broken = join(mkdtempSync(join(tmpdir(), "pp-parse-")), "broken.cjs");
  writeFileSync(broken, "if (true) {\n  console.log(1);\n");
  assert.equal(parses(broken), false, "the check can tell a script that does not parse");
  for (const file of ["main.cjs", "preload.cjs", "lib.cjs", "steam.cjs", "scripts/prepare-game.mjs"])
    assert.ok(parses("desktop/" + file), `desktop/${file} parses`);
}

// ---- co-op over Steam (steam.cjs createNet): a lobby, the overlay's invite, P2P only with the lobby's members ----------------------
{
  const calls = [],
    handlers = {},
    inbox = [];
  const ME = 76561190000000001n,
    FRIEND = 76561190000000002n,
    STRANGER = 76561190000000003n;
  const lobby = {
    id: 109775240000000001n,
    members: [ME],
    getMembers() {
      return this.members.map((steamId64) => ({ steamId64 }));
    },
    getOwner: () => ({ steamId64: ME }),
    setData: (k, v) => (calls.push(["data", k, v]), true),
    getFullData: () => ({ game: "pool-panic" }),
    openInviteDialog: () => calls.push(["invite"]),
    setJoinable: () => true,
    leave: () => calls.push(["leave"]),
  };
  const client = {
    localplayer: {
      getName: () => "Coach",
      getSteamId: () => ({ steamId64: ME }),
      setRichPresence: (k, v) => calls.push(["presence", k, v]),
    },
    utils: { isSteamRunningOnSteamDeck: () => false },
    apps: { currentGameLanguage: () => "english" },
    matchmaking: {
      createLobby: async (type, max) => (calls.push(["create", type, max]), lobby),
      joinLobby: async (id) => (calls.push(["join", String(id)]), lobby),
    },
    networking: {
      sendP2PPacket: (to, type, data) => (
        calls.push(["send", String(to), type, JSON.parse(data.toString())]),
        true
      ),
      isP2PPacketAvailable: () => (inbox.length ? inbox[0].data.length : 0),
      readP2PPacket: () => {
        const p = inbox.shift();
        return { data: p.data, size: p.data.length, steamId: { steamId64: p.from } };
      },
      acceptP2PSession: (id) => calls.push(["accept", String(id)]),
    },
    callback: {
      SteamCallback: {
        LobbyChatUpdate: 5,
        P2PSessionRequest: 6,
        P2PSessionConnectFail: 7,
        GameLobbyJoinRequested: 8,
      },
      register: (kind, fn) => ((handlers[kind] = fn), { disconnect() {} }),
    },
  };
  const steam = createSteam({
    load: () => ({ init: () => client, restartAppIfNecessary: () => false, electronEnableSteamOverlay() {} }),
    config: { enabled: true, appId: 480, restartIfNeeded: false },
  });
  steam.start();
  const events = [];
  const net = steam.net((type, ...args) => events.push([type, ...args]));
  const hosted = await net.host({ game: "pool-panic", protocol: 1 });
  assert.ok(
    hosted.ok && hosted.lobby === String(lobby.id) && hosted.self === String(ME),
    "a lobby, its id as text",
  );
  assert.deepEqual(calls[0], ["create", 1, 3], "friends only, three at most");
  assert.ok(
    calls.some((c) => c[0] === "presence" && c[1] === "connect" && c[2] === "+connect_lobby " + lobby.id),
    "Join Game in the friends list leads to it",
  );
  assert.equal(net.send(String(FRIEND), { t: "hello" }), false, "nothing to someone outside the lobby");
  lobby.members.push(FRIEND);
  assert.equal(net.send(String(FRIEND), { t: "hello" }), true);
  assert.deepEqual(calls.at(-1), ["send", String(FRIEND), 2, { t: "hello" }], "reliable, as JSON");
  handlers[6]({ remote: STRANGER });
  handlers[6]({ remote: FRIEND });
  assert.deepEqual(
    calls.filter((c) => c[0] === "accept"),
    [["accept", String(FRIEND)]],
    "a P2P session only with a member",
  );
  inbox.push({ from: STRANGER, data: Buffer.from(JSON.stringify({ t: "in" })) });
  inbox.push({ from: FRIEND, data: Buffer.from(JSON.stringify({ t: "in", name: "jump" })) });
  inbox.push({ from: FRIEND, data: Buffer.from("not json") });
  await new Promise((r) => setTimeout(r, 30));
  assert.deepEqual(
    events.filter((e) => e[0] === "message"),
    [["message", String(FRIEND), { t: "in", name: "jump" }]],
    "messages from members only, and only whole ones",
  );
  handlers[8]({ lobby_steam_id: 4242n, friend_steam_id: FRIEND });
  handlers[5]({ lobby: lobby.id, user_changed: FRIEND, member_state_change: 1 });
  assert.deepEqual(events.slice(-2), [
    ["join-request", "4242"],
    ["left", String(FRIEND)],
  ]);
  assert.equal(net.invite(), true);
  assert.ok(
    calls.some((c) => c[0] === "invite"),
    "the overlay's invite",
  );
  net.leave();
  assert.deepEqual(
    calls.slice(-2),
    [["leave"], ["presence", "connect", ""]],
    "left, and no Join Game any more",
  );
  assert.equal(launchLobby(["app", "+connect_lobby", "109775240000000001"]), "109775240000000001");
  assert.equal(launchLobby(["app", "+connect_lobby", "1; rm"]), null, "only a number");
  const off = createSteam({ load: () => ({}), config: { enabled: false, appId: 480 } });
  off.start();
  assert.equal((await off.net(() => {}).host()).ok, false, "no Steam, no lobby");
  net.stop?.();
}

// A data folder that cannot be written no longer ends the app without a word (24 December 2026): the folder is tried first, the
// player is told in a system message, and the game goes on from a temporary folder (or leaves after OK when that fails too).
{
  const main = read("desktop/main.cjs");
  assert.match(main, /const folderWritable = \(dir\) => \{/);
  assert.ok(
    main.indexOf("const UNSAVED_FROM") < main.indexOf("lib.createMirror("),
    "tried before anything is written",
  );
  assert.match(main, /Your progress cannot be saved\. Check that the folder can be written to\./);
  assert.match(
    main,
    /but your progress this time may be lost\./,
    "the words are true: the temporary folder is read again while it is there, and it is not a save",
  );
  assert.match(
    main,
    /dialog\.showErrorBox\(GAME\.name, message\);\s*app\.exit\(1\)/,
    "no folder at all: OK, then out",
  );
  assert.ok(
    main.indexOf("if (UNSAVED_FROM) {") < main.indexOf("app.requestSingleInstanceLock()"),
    "told before the instance lock can end the app",
  );
  // (and a folder that lets Node write but refuses Chromium its lock: said, never a silent end; another copy running still ends this one quietly)
  {
    const lines = main.slice(main.indexOf("const lockHeld = "), main.indexOf("const alone = "));
    const held = (code) =>
      new Function("fs", "path", "process", "DATA", lines + "return lockHeld();")(
        {
          lstatSync() {
            if (code) throw Object.assign(new Error(code), { code });
          },
        },
        { join: (...parts) => parts.join("/") },
        { platform: "win32" },
        "/data",
      );
    assert.equal(held(null), true, "its lock file is there: another copy is running");
    assert.equal(held("ENOENT"), false, "no lock file: the folder refused it");
    assert.equal(held("EPERM"), true, "not known: leave quietly, as before");
    assert.match(
      main,
      /if \(!started\.restart && !alone && !lockHeld\(\)\) \{[\s\S]*?showErrorBox\([\s\S]*?app\.exit\(1\)/,
    );
  }
  // QUIT in the log at the click, and the window gone from sight at once
  assert.match(main, /on\("desktop:quit", \(\) => \{[\s\S]*?log\("Quit asked by the page"\)/);
  assert.match(main, /win\.hide\(\)/);
}

console.log(
  "Desktop checks passed: files served only from the game's folder with the right types, the CI that makes the test downloads (tester builds only, one place that writes), tester builds (the only build that posts, to a fixed address, from the game's own window, never from a packed Steam build), the progress mirror (player keys only, damaged files refused), links and windows, the Steam wrapper against a fake steamworks.js (it never stops the game), co-op over Steam (a friends-only lobby of three, Join Game, the invite overlay, P2P with the lobby's members only), the locked-down window and upload settings, and every desktop script parsing.",
);
