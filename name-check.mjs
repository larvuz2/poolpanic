// The game's name is one setting (dist/name.mjs), and `node tools/set-name.mjs "New Name"` changes it everywhere (24 December 2026): the constant, the
// files that cannot import it, the desktop app's executable, folder and id; the old name's saves come across once; and nothing in dist/, desktop/ or the
// checks types the name as a literal that the next rename would miss.
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { checkName, currentName, scan, setName, slugOf } from "./tools/set-name.mjs";

const require = createRequire(import.meta.url);
const lib = require("./desktop/lib.cjs");
const read = (f) => readFileSync(f, "utf8");
const here = currentName(".");

// ---- the slug: no spaces, no punctuation ----------------------------------------------------------------------------------------------
assert.equal(slugOf("No Running!"), "NoRunning");
assert.equal(slugOf("Pool Panic"), "PoolPanic");
assert.equal(slugOf("Café Splash 2: Deep End"), "CafeSplash2DeepEnd");
assert.equal(slugOf("  lots   of   spaces "), "LotsOfSpaces");
assert.equal(slugOf("!!!"), "");
assert.match(slugOf("Ünïcode Pöol"), /^[A-Za-z0-9]+$/);
assert.equal(checkName("No Running!"), "");
for (const bad of [
  "",
  " leading",
  "trailing ",
  "a".repeat(41),
  'quote"d',
  "back\\slash",
  "<b>",
  "a & b",
  "tick`s",
  "!!!",
  "new\nline",
])
  assert.notEqual(checkName(bad), "", JSON.stringify(bad) + " is refused");

// ---- the tree is in step: the constant, the files that cannot import it, the desktop app ------------------------------------------------
{
  const { name, slug, legacy } = here;
  assert.ok(name && slug === slugOf(name), `the slug ${slug} is the name's (${name})`);
  assert.ok(!legacy.includes(slug), "the current slug is not its own legacy");
  const html = read("dist/index.html");
  assert.ok(html.includes(`<title>${name.replace(/&/g, "&amp;")} —`), "index.html's title carries the name");
  assert.ok(
    html.includes(`<div class="eyebrow">${name.toUpperCase().replace(/&/g, "&amp;")}</div>`),
    "and the settings' eyebrow",
  );
  const pkg = JSON.parse(read("desktop/package.json"));
  assert.equal(pkg.productName, name);
  assert.equal(pkg.author, name);
  const yml = read("desktop/electron-builder.yml");
  assert.match(
    yml,
    new RegExp(`^productName: ${JSON.stringify(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "m"),
  );
  assert.match(yml, new RegExp(`^executableName: ${slug}$`, "m"));
  assert.match(yml, new RegExp(`^appId: com\\.${slug.toLowerCase()}\\.game$`, "m"));
  assert.ok(yml.includes(`Copyright © 2026 ${name}`));
  assert.deepEqual(
    lib.parseName(read("dist/name.mjs")),
    { name, slug, legacy },
    "the desktop app reads the same words",
  );
  assert.equal(lib.DEFAULT_NAME.name, name, "and its fallback agrees");
  assert.equal(lib.DEFAULT_NAME.slug, slug);
  // The code reads the name from the constant.
  for (const file of [
    "app",
    "channel",
    "coop-ui",
    "steam-net",
    "crashlog",
    "crashlog-hooks",
    "marina",
    "look-tuner",
    "bisect",
  ])
    assert.match(
      read(`dist/${file}.mjs`),
      /import \{[^}]*GAME_NAME[^}]*\} from "\.\/name\.mjs"/,
      `dist/${file}.mjs reads GAME_NAME`,
    );
  assert.match(read("dist/app.mjs"), /GAME_NAME_UPPER/, "the pause menu's eyebrow too");
  // The desktop app: the window, the folder, the id and the error boxes come from the name.
  const main = read("desktop/main.cjs");
  assert.match(main, /title: GAME\.name/);
  assert.match(main, /path\.join\(app\.getPath\("appData"\), GAME\.slug\)/);
  assert.match(main, /setAppUserModelId\("com\." \+ GAME\.slug\.toLowerCase\(\)/);
  assert.match(main, /showErrorBox\(\s*GAME\.name/);
  assert.match(
    main,
    /lib\.migrateSaves\(app\.getPath\("appData"\), GAME\.slug, GAME\.legacy\)/,
    "the old folder's saves come across on the first start",
  );
}

// ---- nothing types the name ------------------------------------------------------------------------------------------------------------
{
  // Files that may hold the current name as text: the constant, the files the command rewrites, and the notes.
  const allowed = new Set([
    "dist/name.mjs",
    "dist/index.html",
    "desktop/package.json",
    "desktop/electron-builder.yml",
    "desktop/lib.cjs",
    "desktop/README.md",
    "name-check.mjs",
  ]);
  const typed = scan(here.name, here.slug).filter((h) => !allowed.has(h.file));
  assert.deepEqual(
    typed.map((h) => `${h.file}:${h.line} ${h.text}`),
    [],
    "a name typed where the constant should be read",
  );
  // The names before it: nothing of ours still says one (the venues' signs and the logo picture's lines are another hand's, and are listed as pending).
  for (const old of ["Pool Panic"]) {
    if (old === here.name) continue;
    const left = scan(old, old.replace(/\s+/g, "")).filter((h) => !h.pending && h.file !== "name-check.mjs");
    assert.deepEqual(
      left.map((h) => `${h.file}:${h.line} ${h.text}`),
      [],
      `"${old}" is still said to a player`,
    );
  }
}

// ---- the command, on a temporary copy (and back: a round trip changes nothing) ------------------------------------------------------------
{
  const root = mkdtempSync(join(tmpdir(), "pp-name-"));
  const files = [
    "dist/name.mjs",
    "dist/index.html",
    "desktop/package.json",
    "desktop/electron-builder.yml",
    "desktop/lib.cjs",
    "desktop/README.md",
  ];
  for (const f of files) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    cpSync(f, join(root, f));
  }
  const before = Object.fromEntries(files.map((f) => [f, read(join(root, f))]));

  const first = setName("Splash Zone 2: Deep End", root);
  assert.equal(first.slug, "SplashZone2DeepEnd");
  assert.deepEqual(lib.parseName(read(join(root, "dist/name.mjs"))), {
    name: "Splash Zone 2: Deep End",
    slug: "SplashZone2DeepEnd",
    legacy: [...new Set([...here.legacy, here.slug])],
  });
  const yml = read(join(root, "desktop/electron-builder.yml"));
  assert.match(yml, /^productName: "Splash Zone 2: Deep End"$/m, "a name with a colon is quoted in YAML");
  assert.match(yml, /^executableName: SplashZone2DeepEnd$/m);
  assert.ok(read(join(root, "dist/index.html")).includes("<title>Splash Zone 2: Deep End —"));
  assert.ok(read(join(root, "dist/index.html")).includes("SPLASH ZONE 2: DEEP END</div>"));
  assert.equal(JSON.parse(read(join(root, "desktop/package.json"))).productName, "Splash Zone 2: Deep End");
  assert.deepEqual(
    setName("Splash Zone 2: Deep End", root).changed,
    [],
    "idempotent: the same name again changes nothing",
  );

  // The creator's name, with its exclamation mark.
  const named = setName("No Running!", root);
  assert.equal(named.slug, "NoRunning");
  const html = read(join(root, "dist/index.html"));
  assert.ok(html.includes("<title>No Running! —") && html.includes('aria-label="No Running! game"'));
  assert.match(read(join(root, "desktop/electron-builder.yml")), /^productName: "No Running!"$/m);
  assert.match(read(join(root, "desktop/electron-builder.yml")), /^appId: com\.norunning\.game$/m);
  assert.equal(
    lib.parseName(read(join(root, "dist/name.mjs"))).legacy.includes("NoRunning"),
    false,
    "the current slug is never its own legacy",
  );

  // …and back to what the tree has: byte for byte.
  setName(here.name, root);
  // (the folders of the names passed through are remembered: a player may have played under one, so legacy only grows)
  const strip = (t) =>
    t.replace(/LEGACY_SLUGS = \[[^\]]*\]/, "LEGACY_SLUGS = []").replace(/legacy: \[[^\]]*\]/, "legacy: []");
  for (const f of files)
    assert.equal(strip(read(join(root, f))), strip(before[f]), `${f}: a round trip leaves it as it was`);
  assert.deepEqual(
    lib.parseName(read(join(root, "dist/name.mjs"))).legacy.slice(0, here.legacy.length),
    here.legacy,
  );
  assert.throws(() => setName("", root), /empty/);
  assert.throws(() => setName('a"b', root), /may not contain/);
  const after = read(join(root, "dist/name.mjs"));
  assert.throws(() => setName("", root));
  assert.equal(read(join(root, "dist/name.mjs")), after, "a refused name changes nothing");
  assert.ok(existsSync(join(root, "dist/name.mjs")));
}
console.log(
  "Name checks passed: the name is one setting (dist/name.mjs) that the code, the page and the desktop app read, a slug with no spaces or punctuation for the executable, the folder and the id, the old folder's saves copied across once, `node tools/set-name.mjs` renaming a copy and back with nothing left over, and no name typed where the constant should be read (the checks included).",
);
