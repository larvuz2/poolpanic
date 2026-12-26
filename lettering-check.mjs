// One sign painter for every pool (26 December 2026, scene/kit.mjs): every word the scene letters is in the game's own Barlow
// Condensed, never in Arial, Impact, Georgia or monospace by itself; the font is asked for before the first pool is built, and
// never keeps the game from starting; and fitted words stay inside their plate, measured with the real font files.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";

const runtime = process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const { createCanvas, GlobalFonts } = runtime
  ? await import(pathToFileURL(runtime + "/@napi-rs/canvas/index.js"))
  : await import("@napi-rs/canvas");
for (const weight of [600, 700, 800, 900])
  assert.ok(
    GlobalFonts.registerFromPath(`dist/assets/fonts/barlow-condensed-${weight}.woff2`, "Barlow Condensed"),
    "the game's own font, " + weight,
  );

// ---- no scene file letters in anything else ----------------------------------------------------------------------------------
const files = [
  "dist/scene.mjs",
  ...readdirSync("dist/scene")
    .filter((f) => f.endsWith(".mjs"))
    .map((f) => "dist/scene/" + f),
];
for (const file of files) {
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, i) => {
      if (!/(\.font\s*=|\bfont:)\s*["'`]/.test(line)) return;
      assert.match(line, /letterFont\(/, `${file}:${i + 1} letters in a font of its own: ${line.trim()}`);
    });
}

// ---- asked for first, and never in the way ------------------------------------------------------------------------------------
const app = readFileSync("dist/app.mjs", "utf8");
const asked = app.indexOf("loadLettering()"),
  waited = app.indexOf("await lettering"),
  built = app.indexOf("new PoolWorld(");
assert.ok(
  asked > 0 && waited > asked && built > waited,
  "the font is asked for, and in, before the first pool",
);

const { loadLettering, letterPlate, fitSize, LETTERS } = await import("./dist/scene/kit.mjs");
assert.match(LETTERS, /^"Barlow Condensed", .*sans-serif$/);
const wanted = [];
assert.equal(await loadLettering(500, { load: async (f) => (wanted.push(f), [{}]) }), true);
assert.equal(wanted.length, 4, "the four weights: " + wanted);
assert.equal(await loadLettering(500, { load: async () => [] }), false, "a font that is not there");
assert.equal(await loadLettering(500, { load: () => Promise.reject(new Error("no")) }), false);
const began = Date.now();
assert.equal(await loadLettering(60, { load: () => new Promise(() => {}) }), false, "one that never comes");
assert.ok(Date.now() - began < 1500, "the game starts all the same");

// ---- the fit: the ink, measured on the picture itself -------------------------------------------------------------------------
function ink(canvas) {
  const { width: w, height: h } = canvas,
    a = canvas.getContext("2d").getImageData(0, 0, w, h).data;
  let x0 = w,
    x1 = 0,
    y0 = h,
    y1 = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (a[(y * w + x) * 4 + 3] > 100)
        ((x0 = Math.min(x0, x)),
          (x1 = Math.max(x1, x + 1)),
          (y0 = Math.min(y0, y)),
          (y1 = Math.max(y1, y + 1)));
  return { x0, x1, y0, y1 };
}
const narrow = createCanvas(10, 10).getContext("2d");
narrow.font = '900 100px "Barlow Condensed"';
assert.ok(narrow.measureText("WAVE POOL").width < 480, "measured in the real font, not a stand-in");
for (const words of [
  "LIFE RING",
  "POOL SKIMMER",
  "CHAMPAGNE",
  "1",
  "⚡ FUSES",
  "◈ TEMPLE RAPIDS ◈",
  "▲ 57 · SKY POOL",
  "★★★",
  "SURF’S UP!",
])
  for (const [width, height] of [
    [360, 60],
    [120, 90],
    [500, 30],
  ]) {
    const canvas = createCanvas(600, 160),
      c = canvas.getContext("2d");
    const box = letterPlate(c, words, 300, 80, width, height);
    const seen = ink(canvas),
      what = `${words} in ${width} x ${height}: ${JSON.stringify(seen)}`;
    assert.ok(seen.x0 >= 300 - width / 2 - 2 && seen.x1 <= 300 + width / 2 + 2, "inside, across: " + what);
    assert.ok(
      seen.y0 >= 80 - height / 2 - 4 && seen.y1 <= 80 + height / 2 + 6,
      "inside, up and down: " + what,
    );
    assert.ok(Math.abs((seen.x0 + seen.x1) / 2 - 300) <= 3, "centred by its ink: " + what);
    assert.ok(box.width >= width - 8 || box.height >= height - 2, "as large as the plate allows: " + what);
  }
assert.ok(fitSize(narrow, "LIFE RING", 400, 60) > 0);

// ---- and every sign of every pool ---------------------------------------------------------------------------------------------
const said = [];
const make = () => {
  const canvas = createCanvas(64, 32),
    c = canvas.getContext("2d");
  for (const name of ["fillText", "strokeText"]) {
    const plain = c[name].bind(c);
    c[name] = (text, x, y, ...more) => {
      const m = c.measureText(text);
      said.push({
        text,
        font: c.font,
        left: x - m.actualBoundingBoxLeft,
        right: x + Math.min(m.actualBoundingBoxRight, m.width),
        top: y - m.actualBoundingBoxAscent,
        bottom: y + m.actualBoundingBoxDescent,
        turned: c.getTransform().b !== 0 || c.getTransform().e !== 0,
        canvas,
      });
      return plain(text, x, y, ...more);
    };
  }
  return canvas;
};
globalThis.document = { createElement: make };
globalThis.window = { matchMedia: () => ({ matches: false }) };
console.warn = console.log = console.error = () => {};
const { PoolWorld } = await import("./dist/scene.mjs");
const { VENUES } = await import("./dist/spatial.mjs");
let pools = 0,
  words = 0;
for (const id of Object.keys(VENUES)) {
  said.length = 0;
  new PoolWorld({ clientWidth: 1440, clientHeight: 900 }, () => {}, { headless: true, venue: VENUES[id] });
  pools++;
  words += said.length;
  for (const s of said) {
    assert.match(s.font, /Barlow Condensed/, `${id}: “${s.text}” is lettered in ${s.font}`);
    // (a symbol our font has no glyph for would be another machine's: it is painted instead, kit.mjs MARKS)
    assert.match(
      s.text,
      /^[\x20-\x7e\xa0-\xff–—‘’“”]*$/,
      `${id}: “${s.text}” has a letter our font does not`,
    );
    if (s.turned) continue; // (Karen's shouted letters, each turned about its own place)
    assert.ok(
      s.left >= -2 && s.right <= s.canvas.width + 2 && s.top >= -2 && s.bottom <= s.canvas.height + 2,
      `${id}: “${s.text}” spills off its picture (${[s.left, s.right, s.top, s.bottom].map(Math.round)} on ${s.canvas.width} x ${s.canvas.height})`,
    );
  }
}
assert.ok(words > 200, "the signs were seen: " + words);
process.stdout.write(
  `Lettering checks passed: every sign of ${pools} pools in Barlow Condensed (no Arial, Impact, Georgia or monospace of its own), the font asked for before the first pool and never in the way, and the fitted words inside their plates and centred, measured with the game's own font files.\n`,
);
