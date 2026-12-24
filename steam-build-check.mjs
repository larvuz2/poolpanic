// The Steam build (24 December 2026): the release channel (dev mode, the DEV item, Developer settings, the Look tuner, playtest, reports, address switches
// and GitHub links all gone, whatever a save or an address says), the reviewers' variant, the co-op switch, the ids command, the guard, the verifier on a
// fake folder with each fault, the upload kit, the PE reader, the workflow and the packing settings. No Electron and no network.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parsePE, isSystemDll, isVcRuntime, isDebugRuntime } from "./desktop/scripts/pe.mjs";
import { verify } from "./desktop/scripts/verify-build.mjs";
import { uploadProblems, renderAppBuild, EXCLUDE } from "./desktop/scripts/steam-lib.mjs";

const require = createRequire(import.meta.url);
const lib = require("./desktop/lib.cjs");
const read = (f) => readFileSync(f, "utf8");
const tmp = (name) => mkdtempSync(join(tmpdir(), "pp-" + name + "-"));
const node = (...a) => spawnSync(process.execPath, a, { encoding: "utf8" });

// ---- the channel, decided in one place: dist/channel.mjs, dev.mjs -----------------------------------------------------------------------
{
  const dir = tmp("channel");
  for (const f of ["channel.mjs", "dev.mjs", "name.mjs"]) cpSync(join("dist", f), join(dir, f));
  const probe = async (context, location = null) => {
    const sub = join(dir, "c" + Math.random().toString(36).slice(2));
    mkdirSync(sub);
    for (const f of ["channel.mjs", "dev.mjs", "name.mjs"]) cpSync(join(dir, f), join(sub, f));
    writeFileSync(
      join(sub, "version.mjs"),
      `export const BUILD = ${JSON.stringify({ commit: "x", context })};\n`,
    );
    const saved = { location: globalThis.location, history: globalThis.history };
    const calls = [];
    if (location) {
      globalThis.location = location;
      globalThis.history = { replaceState: (...a) => calls.push(a) };
    }
    const channel = await import(pathToFileURL(join(sub, "channel.mjs")).href);
    const dev = await import(pathToFileURL(join(sub, "dev.mjs")).href);
    for (const k of ["location", "history"]) {
      if (saved[k] === undefined) delete globalThis[k];
      else globalThis[k] = saved[k];
    }
    return { channel, dev, calls };
  };
  const on = new URLSearchParams("dev=1");
  const off = new URLSearchParams("dev=0");

  const steam = await probe("steam", {
    search: "?debug&dev=1&playtest",
    hash: "#x",
    pathname: "/index.html",
  });
  assert.deepEqual(
    [steam.channel.CHANNEL, steam.channel.RELEASE, steam.channel.REVIEW, steam.channel.LOCKED],
    ["release", true, false, true],
  );
  assert.equal(steam.dev.DEV_DEFAULT, false, "a player starts with dev mode off");
  assert.equal(
    steam.dev.devOn({ dev: true }, on),
    false,
    "a saved dev: true and ?dev=1 change nothing in the release",
  );
  assert.equal(steam.dev.devOn({}), false);
  assert.equal(steam.calls.length, 1, "the address is scrubbed of its query and hash at once");
  assert.deepEqual(steam.calls[0], [null, "", "/index.html"]);

  const review = await probe("steam-review");
  assert.deepEqual([review.channel.CHANNEL, review.channel.LOCKED], ["review", true]);
  assert.equal(
    review.dev.devOn({}, off),
    true,
    "the reviewers' variant has the DEV menu on, whatever the address says",
  );
  assert.equal(review.dev.devOn({ dev: false }), true);

  for (const context of ["desktop-test", "deploy-preview", "production", "local", ""]) {
    const t = await probe(context, { search: "?debug", hash: "", pathname: "/" });
    assert.equal(t.channel.LOCKED, false, context + " is not locked");
    assert.equal(t.dev.DEV_DEFAULT, true, context + ": dev mode stays on by default for the creator's tests");
    assert.equal(t.dev.devOn({}), true);
    assert.equal(t.dev.devOn({ dev: false }), false, "and its switch still works");
    assert.equal(t.dev.devOn({ dev: false }, on), true, "and ?dev=1");
    assert.equal(t.calls.length, 0, "an address is left alone outside Steam");
  }
  assert.equal(steam.channel.channelOf("desktop-test"), "tester");
  // Co-op: a Steam build has it only when the desktop app says so; the others always.
  {
    const lockedCoop = async (flag) => {
      globalThis.desktop = { coop: flag };
      const s = await probe("steam");
      return s.channel.coopEnabled();
    };
    assert.equal(await lockedCoop(undefined), false, "co-op is hidden in a Steam build by default");
    assert.equal(await lockedCoop(false), false);
    assert.equal(await lockedCoop(true), true, "and shown when the config says so");
    delete globalThis.desktop;
    assert.equal(
      (await probe("desktop-test")).channel.coopEnabled(),
      true,
      "a tester build and the web keep co-op",
    );
    assert.equal((await probe("production")).channel.coopEnabled(), true);
  }
  assert.ok(!/https?:|@|github/i.test(steam.channel.SUPPORT_LINE), "no address in the support line");
  rmSync(dir, { recursive: true, force: true });
}

// ---- the page's gates, read from the source -----------------------------------------------------------------------------------------------
{
  const app = read("dist/app.mjs"),
    html = read("dist/index.html");
  assert.match(app, /import \{[^}]*LOCKED[^}]*\} from "\.\/channel\.mjs"/, "app.mjs reads the channel");
  assert.ok(
    app.indexOf('./channel.mjs"') < app.indexOf("./scene/prop-models.mjs"),
    "channel.mjs is the first import (the address is scrubbed first)",
  );
  assert.match(
    app,
    /const playtestWord = LOCKED\s*\? \{ on: false, said: false \}/,
    "no playtest in a Steam build, whatever the device stored",
  );
  assert.match(app, /e\.key === "F9" && devMode\(\) && !LOCKED/, "no Look tuner");
  assert.match(
    app,
    /devMode\(\) && !LOCKED && !testing \? lookTuner\.values/,
    "and its values are never applied",
  );
  assert.match(app, /"set-developer"\)\.hidden = LOCKED/, "no Developer section in Settings");
  assert.match(app, /"crash-issue"\)\.hidden = LOCKED/, "no Report on GitHub");
  assert.match(app, /how === "issue" && !LOCKED/, "and its action is refused too");
  assert.match(
    app,
    /"wk-coop"\)\.hidden = !coopEnabled\(\)/,
    "co-op is hidden in a Steam build until the config says so",
  );
  assert.match(app, /"sound-held",\s*!isDesktop\(\)/, "no 'Click anywhere for sound' in the desktop app");
  assert.ok(
    html.includes('id="set-developer"') &&
      html.includes('id="crash-note"') &&
      html.includes('id="set-steam"'),
  );
  assert.ok(
    !/github\.com|netlify/i.test(html.replace(/<!--[\s\S]*?-->/g, "")),
    "index.html names no GitHub or Netlify address",
  );
  assert.match(read("dist/dev.mjs"), /DEV_DEFAULT = !RELEASE/);
  assert.match(read("dist/title.mjs"), /DEV_DEFAULT/);
  assert.match(app, /Steam: connected as/);
  assert.match(app, /Steam: not connected/);
}

// ---- the desktop shell's own gates, read from the source ----------------------------------------------------------------------------------
{
  const main = read("desktop/main.cjs");
  assert.match(
    main,
    /context: app\.isPackaged \? "steam" : "local"/,
    "a packaged app whose stamp cannot be read is locked",
  );
  assert.match(main, /desktop:fullscreen-changed/, "the page hears of F11");
  assert.match(main, /The app has quit/, "the app logs when it quits");
  assert.match(
    main,
    /Quitting took more than 3 s: leaving now/,
    "a slow shutdown never leaves a closed game running",
  );
  assert.match(
    main,
    /const DEV = !LOCKED && /,
    "no developer tools in a Steam build, whatever POOLPANIC_DEV says",
  );
  assert.match(main, /const QUERY = LOCKED\s*\? ""/, "no POOLPANIC_QUERY in a Steam build");
  assert.match(
    main,
    /if \(LOCKED\) return null;/,
    "and no tester mode: a tester.json beside a Steam build is ignored",
  );
  assert.match(
    main,
    /readConfig\(path\.join\(__dirname, "steam\.config\.json"\), SHIPPING \? \{\} : env\)/,
    "the environment cannot change the app id of a shipping build",
  );
  assert.match(
    main,
    /SMOKE = !SHIPPING && env\.POOLPANIC_SMOKE/,
    "the test hook exists only in a build that does not go to Valve",
  );
  assert.match(main, /FORCE_OVERLAY = !SHIPPING && /);
  assert.match(main, /HOSTS = LOCKED \? lib\.STEAM_HOSTS/, "a Steam build opens no link to GitHub");
  assert.match(
    main,
    /if \(!saved \|\| typeof saved !== "object"\) state\.fullscreen = true/,
    "the first start is full screen",
  );
  assert.match(main, /app\.on\("window-all-closed", \(\) => \{\s*app\.quit\(\);/, "closing the window quits");
  assert.match(
    main,
    /on\("desktop:quit", \(\) => \{[\s\S]*?leave\("QUIT"\);\s*\}\)/,
    "and the page's QUIT works",
  );
  assert.match(
    main,
    /COOP \? launchLobby\(process\.argv\) : null/,
    "an invite is ignored while co-op is off",
  );
  assert.ok(!/webSecurity:\s*false|nodeIntegration:\s*true/.test(main));
  assert.match(
    main,
    /if \(!TESTER \|\| !trusted\(event\)\) return \{ ok: false/,
    "nothing is posted by a build that is not a tester's",
  );
  assert.match(
    read("desktop/preload.cjs"),
    /\.\.\.\(boot\.tester && \{ sendReport/,
    "the page of a Steam build has no sendReport",
  );
  for (const file of ["main.cjs", "preload.cjs", "steam.cjs", "lib.cjs"]) {
    const calls = [
      ...read("desktop/" + file).matchAll(
        /\bnet\.fetch\(|[^.\w]fetch\(|XMLHttpRequest|http\.request|https\.request/g,
      ),
    ];
    assert.equal(
      calls.length,
      file === "main.cjs" ? 2 : 0,
      `${file}: network calls are the report post and the game's own file server only`,
    );
  }
  assert.match(main, /net\.fetch\(TESTER\.reports/, "the one post is the tester's");
  assert.match(main, /net\.fetch\(pathToFileURL\(file\)/, "and the other reads the game's own files");
  assert.ok(
    !/navigator\.sendBeacon|new WebSocket|new EventSource/.test(read("dist/app.mjs")),
    "no beacon, socket or event source in the game",
  );
  assert.ok(
    !lib.SAVE_KEYS.includes("pool-panic.crashlog.v1") && !lib.SAVE_KEYS.includes("pool-panic.reports.v1"),
    "the crash log and the device code never reach the save file",
  );
}

// ---- lib.cjs: the channel's words, the name, the first-start copy -----------------------------------------------------------------------
{
  assert.deepEqual(
    lib.parseBuild('// x\nexport const BUILD = {"commit":"a","context":"steam","notForUpload":true};\n'),
    { commit: "a", context: "steam", notForUpload: true },
  );
  assert.equal(lib.parseBuild("nonsense"), null);
  assert.equal(lib.parseBuild("export const BUILD = {oops};"), null);
  assert.equal(lib.isLocked({ context: "steam" }), true);
  assert.equal(lib.isLocked({ context: "steam-review" }), true);
  assert.equal(lib.isLocked({ context: "desktop-test" }), false);
  assert.equal(lib.isLocked(null), false);
  assert.equal(lib.isShipping({ context: "steam" }), true);
  assert.equal(
    lib.isShipping({ context: "steam", notForUpload: true }),
    false,
    "a not-for-upload build keeps its test hooks",
  );
  assert.equal(lib.isSafeExternalUrl("https://github.com/x/y/issues/new"), true, "(a tester build)");
  assert.equal(
    lib.isSafeExternalUrl("https://github.com/x/y", lib.STEAM_HOSTS),
    false,
    "a Steam build opens no GitHub link",
  );
  assert.equal(lib.isSafeExternalUrl("https://store.steampowered.com/app/1", lib.STEAM_HOSTS), true);
  const name = lib.parseName(read("dist/name.mjs"));
  assert.ok(name.name && /^[A-Za-z0-9]+$/.test(name.slug), JSON.stringify(name));
  assert.deepEqual(
    lib.parseName(
      'export const GAME_NAME = "A \\"B\\"!";\nexport const GAME_SLUG = "AB";\nexport const LEGACY_SLUGS = ["Old"];',
    ),
    { name: 'A "B"!', slug: "AB", legacy: ["Old"] },
  );
  assert.equal(lib.parseName("").slug, lib.DEFAULT_NAME.slug, "a game folder with no name file still starts");
  assert.equal(
    lib.parseName('export const GAME_SLUG = "../evil";').slug,
    lib.DEFAULT_NAME.slug,
    "a slug is only letters and digits",
  );
  const appData = tmp("appdata");
  mkdirSync(join(appData, "OldName", "saves"), { recursive: true });
  writeFileSync(join(appData, "OldName", "saves", "progress.json"), "{}");
  assert.equal(lib.migrateSaves(appData, "NewName", ["OldName"]), "OldName");
  assert.ok(existsSync(join(appData, "NewName", "saves", "progress.json")), "copied");
  assert.ok(existsSync(join(appData, "OldName", "saves", "progress.json")), "and the old one is still there");
  writeFileSync(join(appData, "NewName", "saves", "progress.json"), '{"newer":1}');
  assert.equal(
    lib.migrateSaves(appData, "NewName", ["OldName"]),
    "",
    "never again: the new folder exists now",
  );
  assert.equal(
    read(join(appData, "NewName", "saves", "progress.json")),
    '{"newer":1}',
    "and never over newer saves",
  );
  // The new name's folder made empty first (the writability test at start-up does that): the copy still happens.
  mkdirSync(join(appData, "Empty"), { recursive: true });
  assert.equal(
    lib.migrateSaves(appData, "Empty", ["OldName"]),
    "OldName",
    "an empty new folder does not stop the copy",
  );
  assert.equal(lib.migrateSaves(appData, "Else", ["Nothing"]), "", "no old folder: nothing to copy");
  assert.equal(lib.migrateSaves(appData, "Same", ["Same"]), "");
}

// ---- the ids command, the guard, the co-op switch -----------------------------------------------------------------------------------------
{
  const root = tmp("ids");
  mkdirSync(join(root, "steam"));
  writeFileSync(join(root, "steam.config.json"), JSON.stringify({ appId: 480, restartIfNeeded: false }));
  const ids = (...a) => node("desktop/scripts/steam-ids.mjs", "--root", root, ...a);
  const config = () => JSON.parse(read(join(root, "steam.config.json")));

  assert.notEqual(ids().status, 0, "no ids given: refused");
  assert.notEqual(ids("--app", "480", "--win", "481").status, 0, "480 is Valve's test app: refused");
  assert.notEqual(ids("--app", "abc", "--win", "1").status, 0);
  assert.notEqual(
    ids("--app", "100", "--win", "100").status,
    0,
    "an app and its depot are different numbers",
  );
  assert.equal(config().appId, 480, "a refused command changes nothing");

  const done = ids("--app", "1234560", "--win", "1234561", "--support", "Ask in the Steam Discussions");
  assert.equal(done.status, 0, done.stderr);
  assert.deepEqual(config(), {
    appId: 1234560,
    restartIfNeeded: true,
    depots: { windows: 1234561 },
    support: "Ask in the Steam Discussions",
  });
  const vdf = read(join(root, "steam", "app_build.vdf")),
    review = read(join(root, "steam", "app_build_review.vdf"));
  assert.match(vdf, /"AppID" "1234560"/);
  assert.match(vdf, /"1234561"\s*\n\s*\{/, "the Windows depot");
  assert.match(vdf, /"ContentRoot" "\.\.\\out\\"/);
  assert.match(review, /"ContentRoot" "\.\.\\out-review\\"/, "the reviewers' variant is packed elsewhere");
  assert.match(vdf, /"LocalPath" "win-unpacked\\\*"/);
  assert.match(vdf, /"SetLive" ""/, "an upload never goes live by itself");
  assert.match(vdf, /"Desc" "RELEASE 1\.0\.0"/);
  assert.match(review, /"Desc" "REVIEWERS ONLY - never set live on default \(has the DEV menu\)"/);
  for (const x of ["*.pdb", "*.map", "steam_appid.txt", "tester.json"])
    assert.ok(vdf.includes(`"FileExclusion" "${x}"`), x + " is excluded from the depot");
  assert.ok(
    !/linux-unpacked|mac-arm64|YOUR_/.test(vdf),
    "Windows only: the other depots are left out until their ids are given",
  );
  assert.ok(EXCLUDE.includes("*.pdb"));
  ids("--app", "1234560", "--win", "1234561", "--linux", "1234562", "--mac", "1234563");
  const more = read(join(root, "steam", "app_build.vdf"));
  assert.ok(
    more.includes("linux-unpacked") &&
      more.includes("mac-arm64") &&
      more.includes('"1234562"') &&
      more.includes('"1234563"'),
  );
  assert.notEqual(
    ids("--app", "1234560", "--win", "1234561", "--linux", "1234561").status,
    0,
    "two depots may not share an id",
  );
  assert.equal(config().depots.linux, 1234562, "(and the refused call changed nothing)");
  assert.match(ids("--status").stdout, /may go to Valve/);
  assert.deepEqual(uploadProblems({ appId: 1234560, restartIfNeeded: true, depots: { windows: 5 } }), []);
  assert.ok(
    uploadProblems({ appId: 480, restartIfNeeded: false, depots: {} }).length >= 3,
    "480, no relaunch, no depot",
  );
  assert.ok(
    uploadProblems({ appId: 77, restartIfNeeded: true, depots: {} }).some((p) => /windows depot/.test(p)),
  );
  assert.ok(
    uploadProblems({ appId: 77, restartIfNeeded: true, depots: { windows: 5 } }, "linux").some((p) =>
      /linux depot/.test(p),
    ),
  );
  const guard = spawnSync(process.execPath, ["desktop/scripts/prepare-game.mjs"], {
    encoding: "utf8",
    env: { ...process.env, POOLPANIC_STEAM_CONFIG: join(tmp("guard"), "none.json") },
  });
  assert.equal(guard.status, 1, "a release build with no real app id is refused");
  assert.match(guard.stderr, /not allowed to be made for upload/);
  assert.match(guard.stderr, /--not-for-upload/, "and it names the way to make a build of our own");
  assert.match(
    read("desktop/scripts/pack.mjs"),
    /out-NOT-FOR-UPLOAD/,
    "a not-for-upload build is packed where app_build.vdf never looks",
  );
  const coop = (...a) => node("desktop/scripts/steam-coop.mjs", "--root", root, ...a);
  assert.match(coop().stdout, /OFF/, "off by default");
  assert.match(coop("on").stdout, /ON/);
  assert.equal(config().coop, true);
  assert.equal(config().depots.windows, 1234561, "(the other ids are kept)");
  coop("off");
  assert.equal(config().coop, false);
  assert.notEqual(coop("maybe").status, 0);
  const shipped = JSON.parse(read("desktop/steam.config.json"));
  assert.ok(shipped.coop !== true, "co-op is not on in the committed config until the creator's test passes");
  assert.match(read("desktop/steam/app_build.vdf"), /"SetLive" ""/);
  assert.match(read("desktop/steam/app_build_review.vdf"), /out-review/);
  assert.equal(
    renderAppBuild({
      appId: 5,
      desc: "d",
      contentRoot: "../c",
      buildOutput: "o",
      depots: [{ id: 6, map: ["*"] }],
      sep: "/",
    }).includes('"ContentRoot" "../c/"'),
    true,
  );
}

// ---- the PE reader ---------------------------------------------------------------------------------------------------------------------------
// A small Windows program made here: a PE32+ file with an import table, a version block and icons (and the fuse sentinel Electron's fuses leave).
function makePE({
  imports = ["KERNEL32.dll"],
  delay = [],
  version = {},
  icons = 1,
  fuses = "00000000",
} = {}) {
  const align = (n, a = 0x200) => Math.ceil(n / a) * a;
  const cstr = (s) => Buffer.concat([Buffer.from(s, "latin1"), Buffer.from([0])]);
  const base = 0x400;
  const descSize = (imports.length + 1) * 20,
    dSize = (delay.length + 1) * 32;
  const idata = Buffer.alloc(descSize + dSize);
  const strings = [];
  let at = base + descSize + dSize;
  imports.forEach((n, i) => {
    idata.writeUInt32LE(0x1000, i * 20);
    idata.writeUInt32LE(at, i * 20 + 12);
    const s = cstr(n);
    strings.push(s);
    at += s.length;
  });
  delay.forEach((n, i) => {
    idata.writeUInt32LE(1, descSize + i * 32);
    idata.writeUInt32LE(at, descSize + i * 32 + 4);
    const s = cstr(n);
    strings.push(s);
    at += s.length;
  });
  const idataAll = Buffer.concat([idata, ...strings]);
  const rsrcAt = base + align(idataAll.length);
  const verText = Buffer.from(
    "\u0000\u0000StringFileInfo\u0000" +
      Object.entries(version)
        .map(([k, v]) => `${k}\u0000\u0000${v}\u0000`)
        .join(""),
    "utf16le",
  );
  const types = [];
  if (Object.keys(version).length) types.push([16, [verText]]);
  if (icons)
    types.push([14, [Buffer.alloc(20, 7)]], [3, Array.from({ length: icons }, () => Buffer.alloc(32, 9))]);
  const dirSize = (n) => 16 + n * 8;
  let cursor = dirSize(types.length);
  const plans = types.map(([id, list]) => {
    const typeDir = cursor;
    cursor += dirSize(list.length);
    const langs = list.map(() => {
      const d = cursor;
      cursor += dirSize(1);
      return d;
    });
    return { id, list, typeDir, langs };
  });
  for (const t of plans) t.entries = t.list.map(() => (cursor += 16) - 16);
  let dataAt = cursor;
  const rsrc = Buffer.alloc(
    cursor + types.reduce((n, [, l]) => n + l.reduce((m, b) => m + b.length, 0), 0) + 4,
  );
  rsrc.writeUInt16LE(types.length, 14);
  plans.forEach((t, ti) => {
    rsrc.writeUInt32LE(t.id, 16 + ti * 8);
    rsrc.writeUInt32LE((0x80000000 | t.typeDir) >>> 0, 16 + ti * 8 + 4);
    rsrc.writeUInt16LE(t.list.length, t.typeDir + 14);
    t.list.forEach((data, i) => {
      rsrc.writeUInt32LE(i + 1, t.typeDir + 16 + i * 8);
      rsrc.writeUInt32LE((0x80000000 | t.langs[i]) >>> 0, t.typeDir + 16 + i * 8 + 4);
      rsrc.writeUInt16LE(1, t.langs[i] + 14);
      rsrc.writeUInt32LE(1033, t.langs[i] + 16);
      rsrc.writeUInt32LE(t.entries[i], t.langs[i] + 20);
      rsrc.writeUInt32LE(rsrcAt + dataAt, t.entries[i]);
      rsrc.writeUInt32LE(data.length, t.entries[i] + 4);
      data.copy(rsrc, dataAt);
      dataAt += data.length;
    });
  });
  const sectionsStart = 0x40 + 4 + 20 + 240;
  const head = Buffer.alloc(0x400);
  head.write("MZ");
  head.writeUInt32LE(0x40, 0x3c);
  head.write("PE\0\0", 0x40, "latin1");
  head.writeUInt16LE(0x8664, 0x44);
  head.writeUInt16LE(2, 0x46);
  head.writeUInt16LE(240, 0x54);
  head.writeUInt16LE(0x20b, 0x58);
  const dirs = 0x58 + 112;
  head.writeUInt32LE(base, dirs + 8);
  head.writeUInt32LE(idataAll.length, dirs + 12);
  head.writeUInt32LE(rsrcAt, dirs + 16);
  head.writeUInt32LE(rsrc.length, dirs + 20);
  head.writeUInt32LE(delay.length ? base + descSize : 0, dirs + 13 * 8);
  const section = (i, name, size, va) => {
    const s = sectionsStart + i * 40;
    head.write(name, s, "latin1");
    head.writeUInt32LE(size, s + 8);
    head.writeUInt32LE(va, s + 12);
    head.writeUInt32LE(align(size), s + 16);
    head.writeUInt32LE(va, s + 20);
  };
  section(0, ".idata", idataAll.length, base);
  section(1, ".rsrc", rsrc.length, rsrcAt);
  const pad = (b) => Buffer.concat([b, Buffer.alloc(align(b.length) - b.length)]);
  const sentinel = Buffer.concat([
    Buffer.from("dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX"),
    Buffer.from([1, fuses.length]),
    Buffer.from(fuses),
  ]);
  return Buffer.concat([head, pad(idataAll), pad(rsrc), sentinel]);
}
{
  const vc = makePE({
    imports: ["KERNEL32.dll", "VCRUNTIME140.dll", "api-ms-win-crt-runtime-l1-1-0.dll"],
    delay: ["MSVCP140.dll"],
    version: { ProductName: "Some Game", FileVersion: "1.0.0" },
    icons: 2,
  });
  const pe = parsePE(vc);
  assert.deepEqual(pe.imports, ["KERNEL32.dll", "VCRUNTIME140.dll", "api-ms-win-crt-runtime-l1-1-0.dll"]);
  assert.deepEqual(pe.delay, ["MSVCP140.dll"]);
  assert.equal(pe.version.ProductName, "Some Game");
  assert.equal(pe.version.FileVersion, "1.0.0");
  assert.deepEqual([pe.icons, pe.iconGroups], [2, 1]);
  assert.equal(pe.machine, 0x8664);
  assert.equal(parsePE(Buffer.from("not a program at all".repeat(30))), null);
  assert.equal(isSystemDll("KERNEL32.dll"), true);
  assert.equal(
    isSystemDll("api-ms-win-crt-heap-l1-1-0.dll"),
    true,
    "the Universal CRT is part of Windows 10 and 11",
  );
  assert.equal(isSystemDll("VCRUNTIME140.dll"), false);
  assert.equal(isVcRuntime("VCRUNTIME140.dll"), true);
  assert.equal(isVcRuntime("MSVCP140_1.dll"), true);
  assert.equal(isVcRuntime("kernel32.dll"), false);
  assert.equal(isDebugRuntime("MSVCP140D.dll"), true);
  assert.equal(isDebugRuntime("MSVCP140.dll"), false);
  // The real thing, when the Steam module is installed here: the answer the creator needs.
  const real = "desktop/node_modules/steamworks.js/dist/win64/steamworksjs.win32-x64-msvc.node";
  if (existsSync(real)) {
    const native = parsePE(readFileSync(real));
    assert.ok(
      native.imports.some(isVcRuntime),
      "steamworks.js's Windows module imports the Visual C++ runtime (the redistributable has to be ticked in Steamworks)",
    );
    assert.ok(!native.imports.some((n) => /^msvcp/i.test(n)), "…and only VCRUNTIME140, not the C++ library");
  }
}

// ---- the verifier, on a fake folder with each fault ---------------------------------------------------------------------------------------
const NAME = lib.parseName(read("dist/name.mjs"));
const GOOD_VERSION = {
  ProductName: NAME.name,
  FileDescription: "A game",
  FileVersion: "1.0.0.0",
  LegalCopyright: "(c)",
};
function fakeApp({
  context = "steam",
  nfu = false,
  config = { appId: 1234560, restartIfNeeded: true, depots: { windows: 1234561 } },
  mutate,
} = {}) {
  const root = tmp("fake");
  const dist = join(root, "dist"),
    out = join(root, "out");
  mkdirSync(join(dist, "assets"), { recursive: true });
  mkdirSync(join(dist, "hunt"));
  writeFileSync(join(dist, "index.html"), "<title>x</title>");
  writeFileSync(join(dist, "app.mjs"), "export const x = 1;\n");
  writeFileSync(join(dist, "name.mjs"), read("dist/name.mjs"));
  writeFileSync(join(dist, "version.mjs"), 'export const BUILD = {"commit":"dev","context":"local"};\n');
  writeFileSync(join(dist, "assets", "a.glb"), "glb");
  writeFileSync(join(dist, "assets", "NOTES.md"), "working notes");
  writeFileSync(join(dist, "hunt", "lunch.json"), "{}");
  const app = join(out, "resources", "app"),
    game = join(app, "game");
  cpSync(dist, game, { recursive: true });
  rmSync(join(game, "hunt"), { recursive: true });
  rmSync(join(game, "assets", "NOTES.md"));
  writeFileSync(
    join(game, "version.mjs"),
    `export const BUILD = ${JSON.stringify({ commit: "abc1234", context, built: "x", version: "1.0.0", ...(nfu && { notForUpload: true }) })};\n`,
  );
  for (const f of ["main.cjs", "preload.cjs", "steam.cjs"]) writeFileSync(join(app, f), "// " + f + "\n");
  writeFileSync(join(app, "lib.cjs"), "const x = 'https://github.com/a/b'; // the tester's\n");
  writeFileSync(join(app, "package.json"), JSON.stringify({ name: "x", version: "1.0.0" }));
  writeFileSync(join(app, "steam.config.json"), JSON.stringify(config));
  const win64 = join(app, "node_modules", "steamworks.js", "dist", "win64");
  mkdirSync(win64, { recursive: true });
  writeFileSync(join(win64, "steam_api64.dll"), makePE({ imports: ["KERNEL32.dll", "ADVAPI32.dll"] }));
  writeFileSync(
    join(win64, "steamworksjs.win32-x64-msvc.node"),
    makePE({
      imports: ["KERNEL32.dll", "steam_api64.dll", "VCRUNTIME140.dll", "api-ms-win-crt-heap-l1-1-0.dll"],
    }),
  );
  writeFileSync(
    join(out, NAME.slug + ".exe"),
    makePE({ imports: ["KERNEL32.dll", "USER32.dll"], version: GOOD_VERSION, icons: 3 }),
  );
  mutate?.({ out, app, game, dist, win64 });
  return { out, dist };
}
const run = (options) => {
  const { out, dist } = fakeApp(options);
  return verify(out, { dist, review: options?.review, allowNotForUpload: options?.allow });
};
const failed = (r) => r.rows.filter((x) => x.status === "FAIL").map((x) => x.check);
{
  const good = run();
  assert.deepEqual(failed(good), [], JSON.stringify(good.rows.filter((r) => r.status !== "PASS")));
  assert.equal(good.ok, true);
  assert.ok(
    good.rows.some(
      (r) =>
        r.check === "Visual C++ Redistributable" && r.status === "ACTION" && /VCRUNTIME140/.test(r.detail),
    ),
    "the redistributable is named, loudly, with the file that needs it",
  );
  assert.equal(good.vcNeeded, true);
  assert.ok(good.imports.find((i) => i.file.endsWith(".node")).outside.includes("VCRUNTIME140.dll"));
  assert.ok(
    !good.imports.find((i) => i.file.endsWith(".node")).outside.includes("api-ms-win-crt-heap-l1-1-0.dll"),
    "the Universal CRT is Windows's own",
  );
  assert.ok(
    good.rows.some((r) => r.check === "co-op in this build" && /OFF/.test(r.detail)),
    "the verifier says which way co-op is",
  );
  assert.ok(good.rows.some((r) => r.check === "Electron fuses" && r.status === "PASS"));
  assert.ok(
    good.notes.some((n) => /Left out on purpose: 2 files/.test(n)),
    "dist/hunt and the .md notes are left out on purpose",
  );
  assert.equal(
    run({ config: { appId: 1234560, restartIfNeeded: true, depots: { windows: 1 }, coop: true } })
      .rows.find((r) => r.check === "co-op in this build")
      .detail.startsWith("ON"),
    true,
  );

  const exeWith = (version, icons = 1, fuses) => ({
    mutate: ({ out }) =>
      writeFileSync(join(out, NAME.slug + ".exe"), makePE({ version, icons, ...(fuses && { fuses }) })),
  });
  const faults = {
    "no tester.json": {
      mutate: ({ game }) => writeFileSync(join(game, "tester.json"), "{}"),
      expect: "no tester.json",
    },
    "no steam_appid.txt": {
      mutate: ({ out }) => writeFileSync(join(out, "steam_appid.txt"), "480"),
      expect: "no steam_appid.txt",
    },
    "app id": { config: { appId: 480, restartIfNeeded: true, depots: { windows: 5 } }, expect: "app id" },
    restartIfNeeded: {
      config: { appId: 5, restartIfNeeded: false, depots: { windows: 6 } },
      expect: "restartIfNeeded",
    },
    "Windows depot id": {
      config: { appId: 5, restartIfNeeded: true, depots: {} },
      expect: "Windows depot id",
    },
    context: { context: "desktop-test", expect: "context" },
    "for upload": { nfu: true, expect: "for upload" },
    "the game's files are complete": {
      mutate: ({ game }) => rmSync(join(game, "assets", "a.glb")),
      expect: "the game's files are complete",
    },
    "and unchanged since the pack": {
      mutate: ({ game }) => writeFileSync(join(game, "assets", "a.glb"), "xxx!"),
      expect: "and unchanged since the pack",
    },
    "no .pdb or source maps": {
      mutate: ({ out }) => writeFileSync(join(out, "x.pdb"), "p"),
      expect: "no .pdb or source maps",
    },
    "no working notes (.md) in the game": {
      mutate: ({ game }) => writeFileSync(join(game, "assets", "NOTES.md"), "n"),
      expect: "no working notes (.md) in the game",
    },
    "no key or credential files": {
      mutate: ({ app }) => writeFileSync(join(app, ".env"), "A=1"),
      expect: "no key or credential files",
    },
    "exe name": {
      ...exeWith({ ...GOOD_VERSION, ProductName: "Electron", FileDescription: "Electron" }),
      expect: "exe name",
    },
    "exe icon": { ...exeWith(GOOD_VERSION, 0), expect: "exe icon" },
    "exe version": { ...exeWith({ ...GOOD_VERSION, FileVersion: "0.1.0" }), expect: "exe version" },
    "Electron fuses": { ...exeWith(GOOD_VERSION, 1, "10000000"), expect: "Electron fuses" },
    "no debug runtimes": {
      mutate: ({ win64 }) =>
        writeFileSync(
          join(win64, "steamworksjs.win32-x64-msvc.node"),
          makePE({ imports: ["KERNEL32.dll", "MSVCP140D.dll"] }),
        ),
      expect: "no debug runtimes",
    },
    "Steam's DLL and the native module": {
      mutate: ({ win64 }) => rmSync(join(win64, "steam_api64.dll")),
      expect: "Steam's DLL and the native module",
    },
    "the executable": {
      mutate: ({ out }) => rmSync(join(out, NAME.slug + ".exe")),
      expect: "the executable",
    },
  };
  for (const [what, spec] of Object.entries(faults)) {
    const { expect, ...options } = spec;
    const { out, dist } = fakeApp(options);
    const result = verify(out, { dist });
    assert.ok(
      failed(result).includes(expect),
      `${what}: expected "${expect}" to fail, failed: ${failed(result)}`,
    );
    assert.equal(result.ok, false, what);
  }
  // A secret or an address in the packed game (the source is kept in step, so only that fault fails).
  for (const [what, text, expect] of [
    ["a token", 'export const key = "ghp_' + "a".repeat(36) + '";\n', "no secrets in the files"],
    ["a private key", "-----BEGIN RSA PRIVATE KEY-----\n", "no secrets in the files"],
    [
      "a GitHub address",
      'export const u = "https://github.com/x/y/issues";\n',
      "no GitHub or Netlify address in reach",
    ],
    [
      "a Netlify address",
      'export const u = "https://poolpanic.netlify.app/api/report";\n',
      "no GitHub or Netlify address in reach",
    ],
  ]) {
    const { out, dist } = fakeApp({
      mutate: ({ game, dist }) => (
        writeFileSync(join(game, "app.mjs"), text),
        writeFileSync(join(dist, "app.mjs"), text)
      ),
    });
    assert.ok(failed(verify(out, { dist })).includes(expect), what);
  }
  // …but an address in a comment cannot be reached.
  {
    const text = "// see https://github.com/x/y\nexport const x = 1;\n";
    const { out, dist } = fakeApp({
      mutate: ({ game, dist }) => (
        writeFileSync(join(game, "app.mjs"), text),
        writeFileSync(join(dist, "app.mjs"), text)
      ),
    });
    assert.equal(verify(out, { dist }).ok, true, "a comment is not an address in reach");
  }
  const nfu = run({ nfu: true, config: { appId: 480, restartIfNeeded: false }, allow: true });
  assert.equal(nfu.ok, true, JSON.stringify(failed(nfu)));
  assert.ok(nfu.rows.some((r) => r.status === "SKIP" && r.check === "app id"));
  assert.equal(run({ nfu: true }).ok, false, "a not-for-upload build fails without the flag");
  assert.equal(run({ context: "steam-review", review: true }).ok, true);
  assert.ok(failed(run({ context: "steam", review: true })).includes("context"));
  assert.ok(
    failed(run({ context: "steam-review" })).includes("context"),
    "the release must not be the reviewers' variant",
  );
  assert.equal(verify(join(tmpdir(), "no-such-folder-here")).ok, false);
}

// ---- the upload kit -----------------------------------------------------------------------------------------------------------------------
{
  const { out, dist } = fakeApp();
  const kit = join(tmp("kit"), "k");
  const made = node("desktop/scripts/make-upload.mjs", out, "--to", kit, "--dist", dist);
  assert.equal(made.status, 0, made.stdout + made.stderr);
  assert.ok(
    existsSync(join(kit, "content", NAME.slug + ".exe")),
    "the game's files are in content/, the .exe at its root",
  );
  assert.ok(
    !existsSync(join(kit, "content", "upload")),
    "and upload/ is beside it, never inside the depot's files",
  );
  const bat = readFileSync(join(kit, "upload", "UPLOAD.bat"), "latin1");
  assert.ok(bat.includes("\r\n") && !/[^\r]\n/.test(bat), "a batch file with Windows line ends");
  assert.ok(!/[^\x09\x0a\x0d\x20-\x7e]/.test(bat), "plain ASCII: cmd reads it whatever the code page");
  assert.ok(
    bat.includes("https://steamcdn-a.akamaihd.net/client/installer/steamcmd.zip"),
    "Valve's own steamcmd, downloaded if missing",
  );
  assert.ok(bat.includes("+run_app_build") && bat.includes("+login"), "uploads with steamcmd");
  assert.ok(
    !/enabledelayedexpansion/i.test(bat),
    "no delayed expansion: an exclamation mark in a name is just text",
  );
  assert.ok(
    !/\+login[^\n]*(password|%PASS)/i.test(bat) && !/set \/p [^\n]*pass/i.test(bat),
    "the password is never asked, kept or passed here: steamcmd asks for it",
  );
  assert.match(bat, /partner\.steamgames\.com\/apps\/builds\/1234560/, "it says where to click next");
  assert.match(bat, /NOTHING IS LIVE YET/);
  // A folder like O'Brien & Co (test) é! must not break it: the folder goes through the environment, never into a quoted string.
  assert.ok(
    bat.includes('set "KIT=%~dp0"') && bat.includes("$env:KIT"),
    "the kit's folder reaches PowerShell through the environment",
  );
  assert.ok(
    !/'[^'\n]*%~dp0|%~dp0[^'\n]*'/.test(
      bat
        .split("\r\n")
        .filter((l) => /powershell/i.test(l))
        .join("\n"),
    ),
    "no path inside PowerShell's quotes",
  );
  assert.ok(
    !/steamcmdsteamcmd/.test(bat) && /steamcmd\\steamcmd\.exe/.test(bat),
    "every path to steamcmd.exe keeps its backslash",
  );
  assert.ok((bat.match(/steamcmd\\steamcmd\.exe/g) || []).length >= 6, "…in every line that names it");
  assert.ok(!/Expand-Archive/.test(bat), "no Expand-Archive (it breaks under a PowerShell 7 parent)");
  assert.ok(
    bat.includes('set "PSModulePath="') && bat.includes("tar -xf") && bat.includes("ExtractToDirectory"),
    "tar, then .NET, to unpack steamcmd",
  );
  assert.ok(
    bat.includes(":nonascii") && bat.includes("[^\\x20-\\x7E]") && bat.includes("CANNOT HANDLE"),
    "a path steamcmd cannot run from is refused in plain words",
  );
  assert.ok(
    bat.includes("STEP 1 OF 2 FAILED") && bat.includes("STEP 2 OF 2 FAILED"),
    "it says which step failed",
  );
  assert.ok(
    bat.includes("-selftest") && bat.includes('"%KIT%steamcmd\\steamcmd.exe" +quit'),
    "a self-test that fetches and starts steamcmd without logging in",
  );
  assert.ok(
    bat.includes("[A-Za-z0-9_]+$") && bat.includes("Read-Host"),
    "the account name is checked: letters, digits, underscore",
  );
  assert.ok(
    bat.includes("Successfully finished") && bat.includes("steamcmd-log.txt"),
    "success is claimed only when steamcmd says so, and its log is kept",
  );
  assert.ok(
    /\+login %STEAMUSER% \+quit/.test(bat),
    "the login is one interactive call (nothing captured: the prompts stay visible)…",
  );
  assert.ok(
    /\+run_app_build "%KIT%%SCRIPT%" \+quit > "%KIT%steamcmd-log\.txt"/.test(bat),
    "…and the build another, whose output is logged",
  );
  assert.ok(
    bat.includes("Edit App Metadata") && bat.includes("depot id"),
    "the three usual causes are named",
  );
  const script = readFileSync(join(kit, "upload", "app_build.vdf"), "latin1");
  assert.match(script, /"Desc" "RELEASE 1\.0\.0 abc1234"/, "the release's build description");
  assert.match(script, /"ContentRoot" "\.\.\\content\\"/);
  assert.match(script, /"1234561"/);
  assert.match(script, /"SetLive" ""/);
  assert.match(script, /"Preview" "0"/);
  assert.match(
    readFileSync(join(kit, "upload", "app_build_preview.vdf"), "latin1"),
    /"Preview" "1"/,
    "a preview that uploads nothing",
  );
  assert.ok(existsSync(join(kit, "upload", "UPLOAD-PREVIEW.bat")));
  {
    const rev = fakeApp({ context: "steam-review" });
    const revKit = join(tmp("kit"), "k");
    const made2 = node(
      "desktop/scripts/make-upload.mjs",
      rev.out,
      "--review",
      "--to",
      revKit,
      "--dist",
      rev.dist,
    );
    assert.equal(made2.status, 0, made2.stdout + made2.stderr);
    assert.match(
      readFileSync(join(revKit, "upload", "app_build.vdf"), "latin1"),
      /"Desc" "REVIEWERS ONLY - never set live on default \(has the DEV menu\)"/,
      "the reviewers' build says so in Steamworks",
    );
  }
  const own = fakeApp({ nfu: true, config: { appId: 480, restartIfNeeded: false } });
  const ownKit = join(tmp("kit"), "k");
  const ownMade = node(
    "desktop/scripts/make-upload.mjs",
    own.out,
    "--to",
    ownKit,
    "--dist",
    own.dist,
    "--allow-not-for-upload",
  );
  assert.equal(ownMade.status, 0, ownMade.stdout + ownMade.stderr);
  assert.ok(
    !existsSync(join(ownKit, "upload", "UPLOAD.bat")) &&
      existsSync(join(ownKit, "upload", "NOT-FOR-UPLOAD.txt")),
    "no UPLOAD.bat in a not-for-upload kit",
  );
  const broken = fakeApp({ mutate: ({ game }) => writeFileSync(join(game, "tester.json"), "{}") });
  const refused = node(
    "desktop/scripts/make-upload.mjs",
    broken.out,
    "--to",
    join(tmp("kit"), "k"),
    "--dist",
    broken.dist,
  );
  assert.equal(refused.status, 1, "a build that fails the check is never put in a kit");
}

// ---- the packing settings and the workflow ----------------------------------------------------------------------------------------------------
{
  const pkg = JSON.parse(read("desktop/package.json"));
  assert.equal(pkg.version, "1.0.0");
  assert.equal(JSON.parse(read("desktop/package-lock.json")).version, "1.0.0");
  for (const s of [
    "pack:win",
    "pack:review:win",
    "pack:linux",
    "pack:mac",
    "steam:ids",
    "steam:verify",
    "steam:coop",
    "steam:upload-kit",
  ])
    assert.ok(pkg.scripts[s], s);
  assert.match(pkg.scripts["pack:win"], /pack\.mjs win$/);
  assert.match(pkg.scripts["pack:review:win"], /--review/);
  const yml = read("desktop/electron-builder.yml");
  for (const f of ["runAsNode", "enableNodeOptionsEnvironmentVariable", "enableNodeCliInspectArguments"])
    assert.match(yml, new RegExp(`${f}: false`), f + " is off");
  assert.match(yml, new RegExp(`executableName: ${NAME.slug}\\b`));
  assert.match(yml, /copyright: ".*2026/);
  assert.match(
    yml,
    /!node_modules\/steamworks\.js\/dist\/linux64\/\*\*/,
    "the Windows build leaves the Linux and Mac Steam files out",
  );
  const prepare = read("desktop/scripts/prepare-game.mjs");
  assert.match(prepare, /DEV_ONLY/);
  assert.match(prepare, /isNote\(file\)/, "the .md working notes stay out of a Steam package");
  assert.match(read("desktop/scripts/steam-lib.mjs"), /DEV_ONLY = \["hunt"\]/);
  assert.match(read(".gitignore"), /desktop\/out/, "packed folders never reach git");

  const code = read(".github/workflows/steam-build.yml")
    .split("\n")
    .filter((l) => !l.trim().startsWith("#"))
    .join("\n");
  assert.match(code, /^name: Steam build \(Windows\)$/m);
  assert.ok(
    code.includes("workflow_dispatch:") && /branches: \[main, "claude\/\*\*"\]/.test(code),
    "by hand and on pushes to main and claude/**",
  );
  assert.ok(
    code.includes('"desktop/**"') && code.includes('".github/workflows/steam-build.yml"'),
    "that touch desktop/** or the workflow",
  );
  assert.match(code, /runs-on: windows-latest/);
  assert.match(code, /^permissions:\n  contents: read$/m, "read-only");
  assert.ok(!/contents: write/.test(code), "it never writes to the repository");
  for (const needle of [
    "npm ci",
    "pack:win",
    "pack:review:win",
    "verify-build.mjs",
    "smoke.mjs",
    "--overlay",
    "--light",
    "--migrate",
    "--spaces",
    "--selftest-kit",
    "continue-on-error: true",
    "UPLOAD.bat -selftest",
    "make-upload.mjs",
    "NOT-FOR-UPLOAD",
    "upload-artifact",
  ])
    assert.ok(code.includes(needle), needle);
  assert.ok(!/SetLive/.test(code), "the workflow never sets a build live");
  assert.deepEqual(
    [...new Set([...code.matchAll(/secrets\.([A-Z_]+)/g)].map((m) => m[1]))].sort(),
    ["STEAM_BUILD_USER", "STEAM_CONFIG_VDF"],
    "the only secrets are the optional upload's",
  );
  for (const line of code.split("\n"))
    if (/run:|npm run|node /.test(line))
      assert.ok(!/\$\{\{\s*inputs\./.test(line), "an input pasted into a command: " + line);
  assert.match(
    code,
    /if: github\.event_name == 'workflow_dispatch' && inputs\.upload/,
    "the upload is optional and by hand",
  );
  assert.ok(
    read(".github/workflows/desktop-test-build.yml").includes("pack:tester:win"),
    "the tester workflow is still there",
  );
}
console.log(
  "Steam build checks passed: the release channel (dev mode, DEV item, Developer settings, Look tuner, playtest, reports, address switches and GitHub links gone, whatever a save or an address says), the reviewers' variant, the co-op switch, the ids command and the guard, the packed-folder verifier against every fault, the upload kit, the Windows import reader and the workflow.",
);
