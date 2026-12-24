#!/usr/bin/env node
// Builds the store texts for the chosen game name:  node marketing/steam/store/build.mjs "<name>" [options]
//   --out <dir>        where to write (default: marketing/steam/store/final)
//   --clip-ext <ext>   mp4 (default), webm or gif: the extension of the About section's clips
//   --exe <name>       the Windows executable (default NoRunning.exe: the name electron-builder.yml makes today)
//   --save <folder>    the saves folder under %APPDATA% (default NoRunning: desktop's userData folder today)
// Replaces {NAME}, {CLIP_EXT}, {EXE}, {SAVE_FOLDER}, {INSTALL_FOLDER}, {TAGS_LIST}, {ACHIEVEMENTS_TABLE}; leaves {STEAM_APP_IMAGE} (Steam's own)
// and the creator's placeholders (SUPPORT_EMAIL, DEVELOPER_NAME, APP_ID, DEPOT_ID, BETA_PASSWORD). Then checks every text against Valve's rules and
// exits 1 if anything fails. Only Node's own modules.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, existsSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const take = (flag, dflt) => {
  const i = args.indexOf(flag);
  if (i < 0) return dflt;
  const v = args[i + 1];
  args.splice(i, 2);
  return v ?? dflt;
};
const out = take("--out", join(here, "final"));
const clipExt = take("--clip-ext", "mp4");
const exe = take("--exe", "NoRunning.exe");
const save = take("--save", "NoRunning");
const name = args.find((a) => !a.startsWith("--"));
const fail = [];
const warn = [];
const bad = (where, msg) => fail.push(`${where}: ${msg}`);

if (!name) {
  console.error(
    'usage: node build.mjs "<game name>" [--out dir] [--clip-ext mp4|webm|gif] [--exe X.exe] [--save Folder]',
  );
  process.exit(2);
}
if (name.length < 3 || name.length > 40 || /[{}<>\[\]\n]/.test(name))
  bad("name", "3 to 40 characters, no brackets or line breaks");
if (/pool[\s-]*panic/i.test(name)) bad("name", "the old name is a live trademark: do not use it");
if (!["mp4", "webm", "gif"].includes(clipExt)) bad("--clip-ext", "mp4, webm or gif");
if (/pool\s*panic/i.test(exe + save))
  warn.push(
    "--exe/--save still say PoolPanic: fine if the desktop app still builds that way (check electron-builder.yml and main.cjs), but the exe shows in Task Manager",
  );

const slug = name.replace(/[^A-Za-z0-9]+/g, "");
const walk = (d) =>
  readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const src = join(here, "src");
const read = (f) => readFileSync(f, "utf8");

// The tags (per set) and the achievements table (from the file the game's own check keeps in step with the game).
const tagsOf = (set) =>
  read(join(src, set, "tags.txt"))
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
const tagsList = (set) =>
  tagsOf(set)
    .map((t, i) => `${i + 1}. ${t}`)
    .join("\n");
const achFile = join(here, "../../../desktop/steam/achievements.md");
let ach = "";
const achRows = [];
if (existsSync(achFile)) {
  for (const line of read(achFile).split("\n")) {
    const c = line.split("|").map((s) => s.trim());
    if (c.length > 6 && /^`[A-Z_]+`$/.test(c[1]))
      achRows.push({ api: c[1].replace(/`/g, ""), nm: c[2], desc: c[3], hidden: c[4] });
  }
  ach =
    "| API Name | Display Name | Description | Hidden | Earned picture | Locked picture |\n| --- | --- | --- | --- | --- | --- |\n" +
    achRows
      .map(
        (a) =>
          `| \`${a.api}\` | ${a.nm} | ${a.desc} | ${a.hidden} | ach_${a.api}.jpg | ach_${a.api}_locked.jpg |`,
      )
      .join("\n");
  if (achRows.length !== 20)
    bad("achievements", `${achRows.length} rows in desktop/steam/achievements.md, expected 20`);
  for (const k of ["nm", "desc"])
    if (new Set(achRows.map((a) => a[k])).size !== achRows.length)
      bad("achievements", `a ${k} is not unique`);
} else bad("achievements", "desktop/steam/achievements.md not found");

const pick = (text, set) =>
  text
    .split("\n")
    .filter((l) => !l.startsWith(set === "single" ? "@coop " : "@single "))
    .map((l) => l.replace(/^@(single|coop) /, ""))
    .join("\n");
const fill = (text, set) =>
  pick(text, set)
    .replaceAll("{NAME}", name)
    .replaceAll("{CLIP_EXT}", clipExt)
    .replaceAll("{EXE}", exe)
    .replaceAll("{SAVE_FOLDER}", save)
    .replaceAll("{INSTALL_FOLDER}", slug)
    .replaceAll("{TAGS_LIST}", tagsList(set))
    .replaceAll("{ACHIEVEMENTS_TABLE}", ach);

const outputs = {}; // set -> { file -> text }
for (const set of ["single", "coop"]) {
  const o = (outputs[set] = {});
  for (const f of walk(join(src, "common"))) o[relative(join(src, "common"), f)] = fill(read(f), set);
  for (const f of walk(join(src, set))) {
    const rel = relative(join(src, set), f);
    if (/^short-\d\.txt$/.test(rel) || rel === "tags.txt") continue; // assembled below
    o[rel] = fill(read(f), set);
  }
  const shorts = [1, 2, 3].map((n) => fill(read(join(src, set, `short-${n}.txt`)), set).trim());
  o["short.txt"] = shorts[0] + "\n";
  o["short-options.txt"] = shorts
    .map((s, i) => `Option ${i + 1}${i ? "" : " (recommended)"}: ${s.length} characters\n${s}\n`)
    .join("\n");
  o["tags.txt"] = tagsOf(set).join("\n") + "\n";
  o["about.gif.bbcode"] = o["about.bbcode"].replaceAll(`.${clipExt}[/img]`, ".gif[/img]");
  if (clipExt === "gif") delete o["about.gif.bbcode"];
  o.__shorts = shorts;
}

// ---- the checks ----
const COOP =
  /co-?op|multiplayer|multi-player|friends?\b|online|crew|lobby|invite|host a shift|up to (two|three|2|3)\b|together|teammate/i;
const LINK = /https?:|www\.|\.(com|net|org|io|gg|tv|co\.uk)\b|\bdot\s?com\b|qr code/i;
const PRICE =
  /[$£€]\s?\d|\b\d+(\.\d\d)?\s?(usd|dollars|euros|pounds)\b|\bfree to play\b|\bon sale\b|\bdiscount\b|\bprice\b/i;
const TIME =
  /\b(january|february|march|april|june|july|august|september|october|november|december)\b|\b20[2-3]\d\b|coming soon|now available|available (now|on)|early access|pre-?order|launch(es|ing)?\b|release[sd]? (on|in|date)|next fest|this (summer|winter|year)|\bsoon\b/i;
const FOURTEEN = /\b14\b|fourteen/i;
const OTHER_GAMES =
  /overcooked|plateup|two point|diner dash|cooking mama|stardew|animal crossing|sims\b|steam deck verified|jaws|spongebob|baywatch/i;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/;
const PLACEHOLDER = /\{[A-Z_]+\}/g;
const STEAM_UI = /\b(add to wishlist|add to cart|buy now|wishlist now)\b/i;
const REVIEW_ASK = /(leave|write) (us )?a review|rate (us|this game)|please review/i;

for (const set of ["single", "coop"]) {
  const o = outputs[set];
  const isSingle = set === "single";
  const rules = (where, text, { desc = true, coop = isSingle } = {}) => {
    if ((desc ? LINK : /https?:|www\./i).test(text)) bad(where, "contains a link or implied URL");
    if (EMAIL.test(text)) bad(where, "contains an email address (use SUPPORT_EMAIL)");
    if (/[A-Za-z0-9_-]{32,}/.test(text.replace(/\{STEAM_APP_IMAGE\}[^\s\]]*/g, "")))
      bad(where, "looks like a token");
    if (/pool[\s-]+panic/i.test(text)) bad(where, 'the old name "Pool Panic" appears');
    if (desc && FOURTEEN.test(text)) bad(where, 'a stale "14" (there are 15 pools)');
    if (OTHER_GAMES.test(text)) bad(where, "names another game or product: " + text.match(OTHER_GAMES)[0]);
    if (desc && (STEAM_UI.test(text) || REVIEW_ASK.test(text)))
      bad(where, "mimics Steam's interface or asks for a review");
    if (desc && PRICE.test(text)) bad(where, "mentions a price: " + text.match(PRICE)[0]);
    if (desc && TIME.test(text)) bad(where, "time-based wording: " + text.match(TIME)[0]);
    if (coop && COOP.test(text)) bad(where, "co-op wording in the single-player set: " + text.match(COOP)[0]);
    const left = (text.replace(/\{STEAM_APP_IMAGE\}/g, "").match(PLACEHOLDER) || []).filter(
      (p) => p !== "{STEAM_APP_IMAGE}",
    );
    if (left.length) bad(where, "unfilled placeholder " + left[0]);
  };
  // the text fields that Valve reviews
  for (const [i, s] of o.__shorts.entries()) {
    const w = `${set}/short option ${i + 1}`;
    if (s.length > 300) bad(w, `${s.length} characters, the limit is 300`);
    if (/\n|\[|\]/.test(s)) bad(w, "plain text only: no line breaks or BBCode");
    if (!/no running/i.test(s) && i === 0) bad(w, "the recommended option should carry the name's joke");
    rules(w, s);
    if (!/15/.test(s) && i < 2) warn.push(`${w}: does not say 15 pools`);
  }
  const about = o["about.bbcode"];
  const w = `${set}/about.bbcode`;
  rules(w, about);
  if (about.length > 7500)
    bad(w, `${about.length} characters; keep under 7,500 (Steam's limit is about 8,000)`);
  for (const tag of ["b", "i", "h2", "list"]) {
    const op = (about.match(new RegExp(`\\[${tag}\\]`, "g")) || []).length;
    const cl = (about.match(new RegExp(`\\[/${tag}\\]`, "g")) || []).length;
    if (op !== cl) bad(w, `[${tag}] opened ${op}, closed ${cl}`);
  }
  const imgs = [...about.matchAll(/\[img\]\{STEAM_APP_IMAGE\}\/extras\/([\w.-]+)\[\/img\]/g)].map(
    (m) => m[1],
  );
  if ((about.match(/\[img\]/g) || []).length !== imgs.length)
    bad(w, "an [img] slot is not {STEAM_APP_IMAGE}/extras/<file>");
  if (imgs.length < 6 || imgs.length > 8) bad(w, `${imgs.length} image slots, expected 6 to 8`);
  if (new Set(imgs).size !== imgs.length) bad(w, "a clip is used twice");
  if (!/\b15\b/.test(about)) bad(w, "does not say 15 pools");
  if (!about.includes(name)) bad(w, "does not use the game's name");
  if (!isSingle && !COOP.test(about)) bad(w, "the co-op set does not mention co-op");
  const rn = o["reviewer-notes.txt"];
  rules(`${set}/reviewer-notes`, rn, { desc: false });
  if (!rn.includes("BETA_PASSWORD") || !rn.includes("SUPPORT_EMAIL"))
    bad(`${set}/reviewer-notes`, "lost a placeholder");
  if (rn.length > 3500) bad(`${set}/reviewer-notes`, "long: " + rn.length);
  const tags = tagsOf(set);
  if (tags.length > 20 || tags.length < 5) bad(`${set}/tags`, `${tags.length} tags (5 to 20)`);
  if (new Set(tags).size !== tags.length) bad(`${set}/tags`, "duplicate tag");
  if (isSingle && tags.some((t) => /co-?op|multiplayer/i.test(t)))
    bad(`${set}/tags`, "a co-op tag in the single-player set");
  if (!isSingle && !tags.some((t) => /co-?op/i.test(t))) bad(`${set}/tags`, "no co-op tag in the co-op set");
  if (tags.some((t) => /family friendly/i.test(t)))
    bad(`${set}/tags`, "Family Friendly contradicts the mature-content survey");
  // the other documents: the single set must not carry co-op wording except lines marked CO-OP SET ONLY
  for (const [f, text] of Object.entries(o)) {
    if (
      f.startsWith("__") ||
      f === "about.bbcode" ||
      f === "about.gif.bbcode" ||
      f === "reviewer-notes.txt" ||
      f === "short.txt" ||
      f === "short-options.txt"
    )
      continue;
    rules(`${set}/${f}`, text, { desc: false, coop: false });
    if (isSingle && /\.md$/.test(f)) {
      const lines = text.split("\n").filter((l) => COOP.test(l) && !/CO-OP SET ONLY/.test(l));
      // allow words that belong to Valve's own feature names or negatives in tables of things to leave empty
      const real = lines.filter(
        (l) =>
          !/leave empty|leave unticked|Steam Input|No chat|none|Online interactions|friends-only|Valve|Multiplayer|multiplayer|Remote Play|crew/i.test(
            l,
          ),
      );
      if (real.length) warn.push(`${set}/${f}: co-op wording to check: ${real[0].slice(0, 90)}`);
    }
  }
  if (!/ai-disclosure|AI/.test(o["ai-disclosure.md"] || "")) bad(set, "ai-disclosure.md missing");
  const aiText = (o["ai-disclosure.md"].match(/> ([\s\S]*?)\n\n\(About/) || [, ""])[1];
  if (aiText.length < 400)
    bad(`${set}/ai-disclosure`, "the paste-ready paragraph was not found or is too short");
}

if (fail.length) {
  console.error("\nFAILED:\n  - " + fail.join("\n  - ") + "\n");
  if (warn.length) console.error("warnings:\n  - " + warn.join("\n  - ") + "\n");
  process.exit(1);
}
for (const set of ["single", "coop"]) {
  for (const [f, text] of Object.entries(outputs[set])) {
    if (f.startsWith("__")) continue;
    const p = join(out, set, f);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, text);
  }
}
console.log(
  `Wrote ${out} for "${name}" (clips .${clipExt}). Single-player set: short ${outputs.single.__shorts[0].length} characters, about ${outputs.single["about.bbcode"].length}.`,
);
if (warn.length) console.log("warnings:\n  - " + warn.join("\n  - "));
