// The picture pipeline (scene/picture.mjs), what can be checked without a graphics card: the film curve and its inverse, the
// wrapping of display colours, each quality level's share of it in gfx.mjs, a grade for every pool, and what the world asks of it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CURVE,
  filmCurve,
  filmInverse,
  wrapShader,
  conversionFor,
  internal,
  floorLight,
  cssGrade,
  gradientLight,
  lightIsGood,
} from "./dist/scene/picture.mjs";
import { GRADES, BASE_GRADE, gradeFor } from "./dist/scene/grades.mjs";
import { QUALITY, graphicsPlan } from "./dist/gfx.mjs";
import { LOOK_DEFAULTS } from "./dist/look-tuner.mjs";
import { THREE } from "./dist/scene/kit.mjs";
import { overDeck } from "./dist/scene/skin.mjs";

// 1) The curve rises without a step, and what it is given is what it gives back.
let last = -1;
for (let x = 0; x <= 8; x += 0.002) {
  const y = filmCurve(x);
  assert.ok(y >= last - 1e-9 && y <= 1, "rising, never over white");
  assert.ok(last < 0 || y - last < 0.006, "no step");
  last = y;
}
const srgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
for (const c of [0.02, 0.1, 0.25, 0.5, 0.75, 0.9, 0.98])
  assert.ok(
    Math.abs(srgb(filmCurve(filmInverse(linear(c)))) - c) < 0.02,
    `a display colour of ${c} comes back`,
  );
assert.ok(filmInverse(1) < 4, "white is bright, never endless");

// 2) Which shaders are converted, and how.
const linearOut = "void main() { gl_FragColor = vec4(1.0); }",
  full = "void main() {\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
  unmapped = "void main() {\n#include <colorspace_fragment>\n}";
const shader = (over = {}) => ({ isShaderMaterial: true, toneMapped: true, userData: {}, ...over });
assert.equal(conversionFor(shader(), linearOut), "display");
assert.equal(conversionFor(shader(), full), "");
assert.equal(conversionFor(shader(), unmapped), "linear");
assert.equal(
  conversionFor(shader({ toneMapped: false }), full),
  "linear",
  "a background is never tone mapped",
);
assert.equal(conversionFor(shader({ userData: { sceneLinear: true } }), linearOut), "");
assert.equal(conversionFor({ toneMapped: false, userData: {} }, full), "linear");
assert.equal(conversionFor({ toneMapped: true, userData: {} }, full), "");
assert.ok(internal({ name: "SphericalGaussianBlur" }) && internal({ defines: { VSM_SAMPLES: 8 } }));
const wrapped = wrapShader("uniform float a;\nvoid main() { gl_FragColor = vec4(a); }", "display", false);
assert.match(wrapped, /void picMain\(\) \{ gl_FragColor/);
assert.equal(wrapped.split("void main()").length, 2, "one main");
assert.match(wrapped, /picUncurve\(picLinear/);
assert.match(wrapShader(linearOut, "toned", false, true), /gl_FragColor\.a = pow/);
assert.match(wrapShader(linearOut, "display", true), /picUnder/);

// 3) The levels: Low draws with one cheap last pass, a crashed device loses it a piece at a time.
for (const q of QUALITY) assert.ok(q.post, q.id + " has its share of the pipeline");
const low = graphicsPlan({ quality: "low" }).post;
assert.deepEqual([low.samples, low.ao, low.glow, low.copy, low.probe], [0, 0, 0, false, 0]);
const standard = graphicsPlan({ quality: "standard" }).post;
assert.ok(
  standard.aa === "fxaa" && standard.ao >= 8 && standard.glow === 4 && standard.copy && standard.probe,
);
assert.equal(graphicsPlan({ quality: "high" }).post.samples, 4);
assert.equal(graphicsPlan({ quality: "high", tier: 1 }).post.samples, 0);
assert.equal(graphicsPlan({ tier: 2 }).post.ao, 0);
assert.equal(graphicsPlan({ tier: 3 }).post.glow, 0);

// 4) A grade for every pool and the menu, each complete.
for (const id of [
  "club",
  "resort",
  "lagoon",
  "aquatic",
  "disco",
  "kids",
  "senior",
  "river",
  "wave",
  "beach",
  "roof",
  "cruise",
  "onsen",
  "dive",
  "arena",
  "menu",
  "plant",
]) {
  assert.ok(GRADES[id], "a grade for " + id);
  const g = gradeFor(id);
  for (const key of Object.keys(BASE_GRADE)) assert.ok(key in g, `${id}: ${key}`);
  assert.ok(g.exposure > 0.6 && g.exposure < 1.6, id + ": a trim, not a new light");
}

// 5) The probe's measure of a floor's light: an upper face lights it, a lower one does not.
const size = 8,
  face = (v) => Array.from({ length: size * size * 4 }, () => v),
  dark = face(0),
  lit = face(1),
  from = (v) => v;
assert.ok(floorLight([dark, dark, lit, dark, dark, dark], size, from)[0] > 0.4);
assert.equal(floorLight([dark, dark, dark, lit, dark, dark], size, from)[0], 0);
assert.ok(gradientLight(["#ffffff", "#000000"])[0] > 0.6);

// 6) The tuner's grade is nothing at its defaults.
const identity = cssGrade(LOOK_DEFAULTS).elements;
new THREE.Matrix4().elements.forEach((v, i) => assert.ok(Math.abs(identity[i] - v) < 1e-3, "element " + i));

// 7) A bad value spreads nowhere: wherever one could (the probe's cube before its mips and filtering, the glow's first step,
//    the last pass, the water's copy) it is made black.
const picture = readFileSync("dist/scene/picture.mjs", "utf8");
for (const name of ["CLEAN_FRAGMENT", "ROOM_FRAGMENT", "FIRST", "FINAL"]) {
  const at = picture.indexOf(`const ${name} = \``);
  assert.ok(
    at > 0 && picture.slice(at, picture.indexOf("`;", at + 20)).includes("picFinite("),
    `${name} is guarded`,
  );
}
assert.match(
  readFileSync("dist/scene/water.mjs", "utf8"),
  /behind = mix\(vec3\(0\.0\), behind, lessThan\(abs\(behind\)/,
);

// 8) A captured light is looked at before it is used: black, or not a number anywhere, and the plain one stands in.
const half = THREE.DataUtils.toHalfFloat,
  ball = (v) =>
    new Uint16Array([half(v), half(v), half(v), half(1), half(0.2), half(0.2), half(0.2), half(1)]);
assert.equal(lightIsGood(ball(0.5)), true);
assert.equal(lightIsGood(new Uint16Array(8)), false, "black");
assert.equal(lightIsGood(new Uint16Array([0x7e00, 0, 0, 0, half(1), 0, 0, 0])), false, "not a number");
assert.match(readFileSync("dist/scene.mjs", "utf8"), /this\.picture\.good\(light\.texture\)/);
assert.match(
  readFileSync("dist/app.mjs", "utf8"),
  /world\.onLight = \(text\) => crashlog\.crumb\("light", text\);/,
);

// 9) Wired in.
const scene = readFileSync("dist/scene.mjs", "utf8");
assert.match(scene, /antialias: !pipeline && !tuning\.has\("noaa"\)/);
assert.match(
  scene,
  /this\.picture\.compile\(this\.scene, this\.camera/,
  "the warm-up compiles for the pipeline's target",
);
assert.match(scene, /this\.captureRoom\(\)/);
assert.match(scene, /this\.picture\?\.dropRoom\(\)/, "the room is freed with its venue");

// 10) What pictures of a still pool never showed (a review of 26 December 2026).
// The ship leans and the light with it: the top of the light's picture must lean too, or the kept shadows lie turned on the deck.
assert.match(scene, /shadow\?\.camera\.up\.set\(0, Math\.cos\(lean\), Math\.sin\(lean\)\)/);
{
  const deck = new THREE.Scene(),
    light = new THREE.DirectionalLight(),
    seen = (lean) => {
      deck.rotation.x = lean;
      deck.updateMatrixWorld(true);
      light.shadow.camera.up.set(0, Math.cos(lean), Math.sin(lean));
      light.shadow.updateMatrices(light);
      // (a corner of a rail on the deck, where it falls in the light's picture)
      return new THREE.Vector3(7, 1, -9).applyMatrix4(deck.matrixWorld).applyMatrix4(light.shadow.matrix);
    };
  light.position.set(-14, 18, 9);
  deck.add(light, light.target);
  const level = seen(0);
  for (const lean of [0.03, -0.12, 0.25])
    assert.ok(seen(lean).distanceTo(level) < 1e-5, "the same place in the light's picture at every lean");
  // And a lean wets nobody: how high a body stands is measured on its own deck.
  const body = new THREE.Group();
  body.position.set(2, 0, 8);
  deck.add(body);
  deck.rotation.x = 0.14;
  deck.updateMatrixWorld(true);
  assert.ok(body.matrixWorld.elements[13] < -0.25, "low in the world");
  assert.ok(Math.abs(overDeck(body)) < 1e-9, "but on the deck");
  body.position.y = -1;
  deck.updateMatrixWorld(true);
  assert.ok(Math.abs(overDeck(body) + 1) < 1e-9);
}
// A graphics context lost and given back: what the card drew once is drawn again.
const pipeline = readFileSync("dist/scene/picture.mjs", "utf8");
assert.match(
  pipeline,
  /"webglcontextrestored", \(\) => \{\s*this\.shadows\.forget\(\);\s*this\.copyReady = false;/,
);
assert.match(scene, /"webglcontextrestored", \(\) => \(this\.cardBlank = true\)/);
assert.match(scene, /render\(\) \{\s*if \(this\.cardBlank\) this\.fillCard\(\);/);
// Nothing stays bound to be read from after a copy (three.js would skip the next binding of it).
assert.match(
  pipeline,
  /bindFramebuffer\(gl\.READ_FRAMEBUFFER, null\);\s*r\.state\.bindFramebuffer\(gl\.DRAW_FRAMEBUFFER, b\)/,
);
// The power goes out everywhere: light laid on floors, and whatever asks the world how much light is left.
assert.match(scene, /this\.dimmers\.push\(\(k\) => \(strength\.value = full/);
assert.match(
  readFileSync("dist/scene/incident-view.mjs", "utf8"),
  /w\.incidentLight = Math\.max\(0, Math\.min\(1, k\)\)/,
);

console.log(
  `Picture checks passed: the curve (white at ${CURVE.max}) and its inverse, display shaders wrapped, ${QUALITY.length} levels, a grade for every pool, the room's light and the warm-up wired.`,
);
