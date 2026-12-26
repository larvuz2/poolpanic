// The surface library and its shading (art pass, 25 December 2026; scene/surface.mjs, tools/art/surfaces/): the manifest matches the
// files and their sizes, every set a venue's design asks for exists, what a design asks for stays within its limits, and the library
// stays small (to download and on the graphics card).
import assert from "node:assert/strict";
import { readFileSync, statSync, readdirSync } from "node:fs";
import * as THREE from "./dist/assets/three.module.js";
import { DETAIL, VENUE_SURFACES, surfaceShader, surfaceUniforms } from "./dist/scene/surface.mjs";

const DIR = "dist/assets/surfaces/";
const manifest = JSON.parse(readFileSync(DIR + "manifest.json", "utf8"));
assert.equal(manifest.detail, "detail.webp");

// (a WebP's size in pixels, from its header)
function webpSize(file) {
  const b = readFileSync(file);
  assert.equal(b.toString("latin1", 8, 12), "WEBP", file);
  const kind = b.toString("latin1", 12, 16);
  if (kind === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (kind === "VP8L") {
    const n = b.readUInt32LE(21);
    return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1];
  }
  assert.equal(kind, "VP8X", file);
  return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
}
const power = (n) => n > 0 && (n & (n - 1)) === 0;
const card = {}; // bytes on the graphics card, with mipmaps
const onCard = (file, most = 1024) => {
  // (an atlas of decals may be 2048: eight pictures of 512)
  const [w, h] = webpSize(DIR + file);
  assert.ok(power(w) && power(h), `${file} is ${w}x${h}: powers of two`);
  assert.ok(Math.max(w, h) <= most, `${file} is at most ${most}`);
  return (w * h * 4 * 4) / 3;
};

const listed = new Set(["manifest.json", manifest.detail]);
for (const [name, s] of Object.entries(manifest.sets)) {
  assert.deepEqual(webpSize(`${DIR}${name}_c.webp`), s.size, name);
  assert.ok(s.metres[0] > 0 && s.metres[1] > 0 && s.grid.length === 2 && s.var.length === 3, name);
  assert.ok(s.rough[0] <= s.rough[1] && s.rough[0] >= 0.02 && s.rough[1] <= 1, name);
  card[name] = ["c", "n", "r"].reduce((sum, k) => {
    listed.add(`${name}_${k}.webp`);
    return sum + onCard(`${name}_${k}.webp`);
  }, 0);
}

for (const [venue, d] of Object.entries(VENUE_SURFACES)) {
  const used = new Set([...Object.values(d.sets || {}), ...(d.bandSets || [])]);
  for (const s of used) assert.ok(manifest.sets[s], `${venue}: no set ${s}`);
  assert.ok((d.bands || []).length <= 4, venue + ": at most 4 bands");
  for (const b of d.bands || []) assert.ok(b.width > 0 && [0, 1, 2].includes(b.set), venue);
  assert.ok((d.strips || []).length <= 14, venue + ": at most 14 strips");
  assert.ok((d.decals?.list || []).length <= 14, venue + ": at most 14 decals");
  for (const c of d.decals?.list || []) assert.ok(c.cell < d.decals.cols * d.decals.rows, venue);
  const wet = d.wet || {};
  assert.ok((wet.spots || []).length <= 10, venue + ": at most 10 wet spots");
  assert.ok((wet.ellipses || []).length <= 5 && (wet.segments || []).length <= 14, venue);
  let bytes = [...used].reduce((sum, s) => sum + card[s], 0) + onCard(manifest.detail);
  if (d.decals) {
    listed.add(d.decals.file + ".webp");
    bytes += onCard(d.decals.file + ".webp", 2048);
  }
  console.log(`  ${venue}: ${used.size} sets, ${(bytes / 1e6).toFixed(0)} MB on the card`);
  assert.ok(bytes < 90e6, venue + ": a pool's surfaces stay under 90 MB on the card");
}
for (const d of Object.values(DETAIL)) assert.equal(d.length, 5);
// each design's numbers come out, and every place the surface is added to still exists in three's shader
for (const [venue, d] of Object.entries(VENUE_SURFACES)) {
  const U = surfaceUniforms(d, {}, manifest.sets, { halfX: 5, halfZ: 8.3 });
  assert.ok(U && U.wetBand.value.y > 0, venue);
  const shader = {
    uniforms: {},
    vertexShader: THREE.ShaderLib.physical.vertexShader,
    fragmentShader: THREE.ShaderLib.physical.fragmentShader,
  };
  surfaceShader(shader, { U, detail: DETAIL.satin, texture: new THREE.Texture(), paint: "// paint" });
  for (const mark of ["// paint", "surfRough", "surfWet", "outgoingLight = mix", "normal + (viewMatrix"])
    assert.ok(shader.fragmentShader.includes(mark), `${venue}: the shader lost ${mark}`);
  assert.ok(shader.vertexShader.includes("vSurfP ="), venue);
}

let total = 0;
for (const f of readdirSync(DIR)) {
  assert.ok(listed.has(f) || /^decals_/.test(f), `${f} is in no set of the manifest`);
  total += statSync(DIR + f).size;
}
assert.ok(total < 14e6, "the library stays under 14 MB");
console.log(`surfaces: ${Object.keys(manifest.sets).length} sets, ${(total / 1e6).toFixed(1)} MB: ok`);
