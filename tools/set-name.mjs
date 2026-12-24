// Renames the game, everywhere a player or the desktop app sees the name, in one command (24 December 2026):
//   node tools/set-name.mjs "No Running!"          rename (idempotent: the same name again changes nothing)
//   node tools/set-name.mjs --list                 only list the places that still say a name (the current one's predecessor: --old "Pool Panic")
// The name lives in dist/name.mjs (GAME_NAME, GAME_SLUG, LEGACY_SLUGS); the code reads it from there. This rewrites that file and the few files that
// cannot import it (dist/index.html's title and labels, desktop/package.json, desktop/electron-builder.yml, desktop/lib.cjs's fallback, the desktop
// README's file names), derives the slug (the executable, the data folder and the app's id: no spaces or punctuation: "No Running!" -> NoRunning),
// remembers the old data folder (LEGACY_SLUGS: the desktop app copies its saves across, once) and then lists every place in dist/ or desktop/ that
// still says the old name to a player (name-check.mjs fails on any that is not known to be someone else's).
// Not touched: the save keys (pool-panic.*), the repository, the co-op protocol's ids, text baked into pictures (the logo is a picture), and the
// venues' signs (dist/scene/{aquatic,arena,club,disco}.mjs: another hand), which the list names as pending.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");

export function slugOf(name) {
  return String(name)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join("");
}
export function checkName(name) {
  const text = String(name ?? "");
  if (!text.trim() || text.trim() !== text) return "the name is empty or has spaces round it";
  if (text.length > 40) return "the name is longer than 40 characters";
  if (/["\\<>&`\u0000-\u001f]/.test(text))
    return 'the name may not contain " \\ < > & ` or control characters';
  if (!slugOf(text))
    return "the name needs at least one letter or digit (the executable and the data folder are named from them)";
  return "";
}

const read = (root, file) => readFileSync(join(root, file), "utf8");
const write = (root, file, text) => writeFileSync(join(root, file), text);

// The current name, slug and earlier slugs, from dist/name.mjs.
export function currentName(root = repo) {
  const text = read(root, "dist/name.mjs");
  const get = (key) => new RegExp(`export const ${key} = "((?:[^"\\\\]|\\\\.)*)"`).exec(text)?.[1];
  const legacy = /export const LEGACY_SLUGS = (\[[^\]]*\])/.exec(text);
  return {
    name: JSON.parse(`"${get("GAME_NAME")}"`),
    slug: get("GAME_SLUG"),
    legacy: legacy ? JSON.parse(legacy[1]) : [],
  };
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const htmlText = (s) => s.replace(/&/g, "&amp;");

// ---- the files that are rewritten ----------------------------------------------------------------------------------------------------
export function setName(name, root = repo) {
  const problem = checkName(name);
  if (problem) throw new Error(problem);
  const old = currentName(root);
  const slug = slugOf(name);
  const changed = [];
  const put = (file, next) => {
    if (read(root, file) !== next) {
      write(root, file, next);
      changed.push(file);
    }
  };

  // dist/name.mjs
  {
    const legacy = [...new Set([...old.legacy, ...(old.slug !== slug ? [old.slug] : [])])].filter(
      (s) => s !== slug,
    );
    let text = read(root, "dist/name.mjs");
    text = text
      .replace(
        /export const GAME_NAME = "(?:[^"\\]|\\.)*";/,
        `export const GAME_NAME = ${JSON.stringify(name)};`,
      )
      .replace(/export const GAME_SLUG = "[^"]*";/, `export const GAME_SLUG = ${JSON.stringify(slug)};`)
      .replace(
        /export const LEGACY_SLUGS = \[[^\]]*\];/,
        `export const LEGACY_SLUGS = [${legacy.map((l) => JSON.stringify(l)).join(", ")}];`,
      );
    put("dist/name.mjs", text);
  }

  // dist/index.html: the title, the labels and the eyebrows (not the logo's own lines: the picture and its alt are redrawn by hand)
  {
    let text = read(root, "dist/index.html");
    const from = [old.name, old.name.toUpperCase()],
      to = [htmlText(name), htmlText(name.toUpperCase())];
    text = text
      .split("\n")
      .map((line) =>
        /brand\/logo/.test(line)
          ? line
          : from.reduce((l, f, i) => l.split(f).join(to[i]).split(htmlText(f)).join(to[i]), line),
      )
      .join("\n");
    put("dist/index.html", text);
  }

  // desktop/package.json
  {
    const pkg = JSON.parse(read(root, "desktop/package.json"));
    pkg.productName = name;
    pkg.author = name;
    pkg.description = pkg.description.split(old.name).join(name);
    put("desktop/package.json", JSON.stringify(pkg, null, 2) + "\n");
  }

  // desktop/electron-builder.yml (quoted: a name with "!" or ":" is still one string)
  {
    let text = read(root, "desktop/electron-builder.yml");
    const q = JSON.stringify;
    text = text
      .replace(/^appId: .*$/m, `appId: com.${slug.toLowerCase()}.game`)
      .replace(/^productName: .*$/m, `productName: ${q(name)}`)
      .replace(/^executableName: .*$/m, `executableName: ${slug}`)
      .replace(/^copyright: .*$/m, `copyright: ${q("Copyright © 2026 " + name)}`);
    put("desktop/electron-builder.yml", text);
  }

  // desktop/lib.cjs: the fallback when a game folder has no name.mjs
  {
    const text = read(root, "desktop/lib.cjs").replace(
      /const DEFAULT_NAME = \{ name: "(?:[^"\\]|\\.)*", slug: "[^"]*", legacy: \[[^\]]*\] \};/,
      `const DEFAULT_NAME = { name: ${JSON.stringify(name)}, slug: ${JSON.stringify(slug)}, legacy: [${currentName(
        root,
      )
        .legacy.map((l) => JSON.stringify(l))
        .join(", ")}] };`,
    );
    put("desktop/lib.cjs", text);
  }

  // desktop/README.md: the executable, the folders and the name in its sentences (the tester downloads' zip names stay: the tester workflow makes them)
  {
    let text = read(root, "desktop/README.md");
    text = text.replace(new RegExp(`${escapeRe(old.slug)}(?![-\\w])`, "g"), slug);
    text = text.split(old.name).join(name);
    put("desktop/README.md", text);
  }
  return { old, name, slug, changed };
}

// ---- what still says a name to a player -----------------------------------------------------------------------------------------------
const PENDING_FILES = /^dist\/scene\/(aquatic|arena|club|disco)\.mjs$/; // the venues' signs (another hand)
const PENDING_LINE = /brand\/logo/; // the logo's picture and its alt text (another hand)
const walk = (dir, out = []) => {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (
        ["node_modules", "game", "assets", "hunt", "steam", "out", "godot"].includes(entry.name) ||
        entry.name.startsWith("out-")
      )
        continue;
      walk(full, out);
    } else out.push(full);
  }
  return out;
};
const stripComments = (file, text) =>
  /\.(mjs|js|cjs|css)$/.test(file)
    ? text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|\s)\/\/.*$/gm, "$1")
    : /\.html$/.test(file)
      ? text.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, " "))
      : /\.ya?ml$/.test(file)
        ? text.replace(/^\s*#.*$/gm, "")
        : text;

// Every line of dist/ and desktop/ (comments and the docs aside) that says `oldName` (or its slug, in the desktop app). `pending`: known to be someone else's.
export function scan(oldName, oldSlug, root = repo) {
  // (the repository's own checks too: a check that types the name breaks at the next rename)
  const checks = existsSync(root)
    ? readdirSync(root)
        .filter((f) => f.endsWith("-check.mjs"))
        .map((f) => join(root, f))
    : [];
  const files = [...walk(join(root, "dist")), ...walk(join(root, "desktop")), ...checks]
    .filter((f) => /\.(mjs|js|cjs|html|json|yml|css|vdf)$/.test(f) && !/package-lock\.json$/.test(f))
    .concat(
      existsSync(join(root, "desktop/steam"))
        ? walk(join(root, "desktop/steam")).filter((f) => f.endsWith(".vdf"))
        : [],
    );
  const upper = oldName.toUpperCase();
  const hits = [];
  for (const f of files) {
    const r = relative(root, f).split(sep).join("/");
    const text = stripComments(f, readFileSync(f, "utf8")).split("\n");
    text.forEach((line, i) => {
      const says =
        line.includes(oldName) ||
        line.includes(upper) ||
        (r.startsWith("desktop/") &&
          new RegExp(`\\b${escapeRe(oldSlug)}\\b`).test(line) &&
          oldSlug !== oldName);
      if (says && !/legacy/i.test(line))
        hits.push({
          file: r,
          line: i + 1,
          text: line.trim().slice(0, 140),
          pending: PENDING_FILES.test(r) || PENDING_LINE.test(line),
        });
    });
  }
  return hits;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const rootAt = args.indexOf("--root");
  const root = rootAt >= 0 ? args[rootAt + 1] : repo;
  const oldAt = args.indexOf("--old");
  const name = args.find(
    (a, i) => !a.startsWith("--") && !(rootAt >= 0 && i === rootAt + 1) && !(oldAt >= 0 && i === oldAt + 1),
  );
  try {
    let before = currentName(root);
    if (name !== undefined && !args.includes("--list")) {
      const result = setName(name, root);
      before = result.old;
      console.log(
        result.changed.length
          ? `The game is now called ${JSON.stringify(result.name)} (slug ${result.slug}). Changed: ${result.changed.join(", ")}`
          : `Nothing to change: the game is already called ${JSON.stringify(result.name)}.`,
      );
    }
    const oldName = oldAt >= 0 ? args[oldAt + 1] : before.name;
    const oldSlug = oldAt >= 0 ? args[oldAt + 1].replace(/\s+/g, "") : before.slug;
    const hits = oldName === currentName(root).name ? [] : scan(oldName, oldSlug, root);
    const mine = hits.filter((h) => !h.pending),
      pending = hits.filter((h) => h.pending);
    if (oldName === currentName(root).name && args.includes("--list"))
      console.log("(that is the current name: give --old <the earlier name> to list what still says it)");
    console.log(
      mine.length
        ? `\nStill says "${oldName}" to a player (${mine.length}):`
        : `\nNothing of ours still says "${oldName}".`,
    );
    for (const h of mine) console.log(`  ${h.file}:${h.line}  ${h.text}`);
    if (pending.length) {
      console.log(
        `\nPending, someone else's (${pending.length}): the venues' signs and the logo picture's lines`,
      );
      for (const h of pending) console.log(`  ${h.file}:${h.line}  ${h.text}`);
    }
    process.exit(mine.length ? 1 : 0);
  } catch (error) {
    console.error("\n" + error.message + "\n");
    process.exit(2);
  }
}
