// The picture pipeline (the art pass, 25 December 2026, docs/art/LOOK.md). The scene is drawn into a half-float target with its
// depth (multisampled by quality), and one last full-screen pass puts it on the canvas: exposure, the film curve, the venue's
// grade (scene/grades.mjs), vignette, fine dithering, sRGB. Without it (`?nopost`, a headless world, a device with no float
// targets) the world draws straight to the canvas as before.
//
// What other code may use (the contract):
//   w.picture                 this object, or null on the direct path
//   w.picture.frame           shared uniforms that live as long as the world: tScene, tDepth (a copy of what was drawn so far),
//                             uHasScene (0 at Low and on the direct path), uRes (target pixels), uNearFar
//   w.picture.reads(mesh)     the mesh's shader reads tScene/tDepth: the copy is made before the first such mesh of a frame
//   material.userData.sceneLinear  a ShaderMaterial that writes scene-linear colour and ends with tonemapping_fragment and
//                             colorspace_fragment. Every other ShaderMaterial writes display colours, and is converted here (below)
//
// Display colours in a linear target. three.js tone maps and converts to sRGB only when it draws to the canvas, so a shader that
// writes finished colours (the sky, the water, the glows) would come out wrong. Their fragment shaders are wrapped as they are
// compiled: the colour is run backwards through the film curve and the exposure, so that the last pass brings it out as it was.
// The curve is made to be undone exactly (a toe, a straight middle and a shoulder, each of which has an inverse).

import { THREE } from "./kit.mjs";
import { gradeFor } from "./grades.mjs";

// The film curve: a power toe up to `m`, a straight line of slope `a`, then an exponential shoulder from the display value `y1`
// to white. Linear values in, linear display values out, the same for red, green and blue (which keeps reds red).
export const CURVE = Object.freeze({ m: 0.085, p: 1.42, a: 1.3, y1: 0.42, max: 0.99 });
const TM = (CURVE.a * CURVE.m) / CURVE.p, // the curve's value at m
  X1 = CURVE.m + (CURVE.y1 - TM) / CURVE.a; // where the shoulder starts
export function filmCurve(x) {
  const { m, p, a, y1 } = CURVE;
  if (x < m) return TM * Math.pow(Math.max(0, x) / m, p);
  if (x < X1) return TM + a * (x - m);
  return 1 - (1 - y1) * Math.exp((-a * (x - X1)) / (1 - y1));
}
export function filmInverse(d) {
  const { m, p, a, y1, max } = CURVE;
  d = Math.max(0, Math.min(max, d));
  if (d < TM) return m * Math.pow(d / TM, 1 / p);
  if (d < y1) return m + (d - TM) / a;
  return X1 - ((1 - y1) / a) * Math.log((1 - d) / (1 - y1));
}
const f = (n) => (Number.isInteger(n) ? n + ".0" : String(+n.toFixed(6)));
export const CURVE_GLSL = `
vec3 picCurve(vec3 x) {
  vec3 toe = ${f(TM)} * pow(max(x, vec3(0.0)) / ${f(CURVE.m)}, vec3(${f(CURVE.p)}));
  vec3 mid = ${f(TM)} + ${f(CURVE.a)} * (x - ${f(CURVE.m)});
  vec3 top = 1.0 - ${f(1 - CURVE.y1)} * exp(-${f(CURVE.a / (1 - CURVE.y1))} * (x - ${f(X1)}));
  return mix(mix(toe, mid, step(${f(CURVE.m)}, x)), top, step(${f(X1)}, x));
}
vec3 picUncurve(vec3 d) {
  d = clamp(d, 0.0, ${f(CURVE.max)});
  vec3 toe = ${f(CURVE.m)} * pow(d / ${f(TM)}, vec3(${f(1 / CURVE.p)}));
  vec3 mid = ${f(CURVE.m)} + (d - ${f(TM)}) / ${f(CURVE.a)};
  vec3 top = ${f(X1)} - ${f((1 - CURVE.y1) / CURVE.a)} * log((1.0 - d) / ${f(1 - CURVE.y1)});
  return mix(mix(toe, mid, step(${f(TM)}, d)), top, step(${f(CURVE.y1)}, d));
}`;

// A bad value (not a number, or endless) from one pixel of one material must never spread: through the glow's blur, the room's
// mips and filtering, or the water's copy, it would turn the whole picture black. Where a value can spread it is made black here
// (a selection, not arithmetic: nothing times a not-a-number is zero).
export const FINITE_GLSL = `vec3 picFinite(vec3 c) { return mix(vec3(0.0), c, lessThan(abs(c), vec3(60000.0))); }`;

// The look at a fresh environment light (26 December 2026: once, on a busy machine, a whole pool came out black, everything
// lit by it): the pixels of a small lit sphere (RGBA half floats) are good when every one is a number and they are not all black.
export function lightIsGood(pixels, from = (v) => THREE.DataUtils.fromHalfFloat(v)) {
  let most = 0;
  for (let i = 0; i < pixels.length; i += 4)
    for (let k = 0; k < 3; k++) {
      const v = from(pixels[i + k]);
      if (!Number.isFinite(v)) return false;
      if (v > most) most = v;
    }
  return most > 0.002;
}

// ---- display colours in a linear target -------------------------------------------------------------------------------------
// One value for every material that is converted: what a linear value is multiplied by before the curve (the exposure and the
// white balance of the frame being drawn).
export const inverseUniforms = { uPicScale: { value: new THREE.Vector3(1, 1, 1) } };
let active = false; // true once a pipeline exists: before that (and on the direct path) nothing is changed

const wantsToneMap = (material, source) =>
  material.toneMapped && source.includes("#include <tonemapping_fragment>");
// What a material needs: "" (it already writes linear light), "linear" (finished linear colour, never tone mapped: a background,
// toneMapped false) or "display" (a finished display colour).
// (three.js's own shaders that filter light into a target: what they write is light already, or numbers, never a colour to show)
const INTERNAL = new Set([
  "SphericalGaussianBlur",
  "EquirectangularToCubeUV",
  "CubemapToCubeUV",
  "CubemapFromEquirect",
]);
export const internal = (material) => INTERNAL.has(material.name) || !!material.defines?.VSM_SAMPLES;
export function conversionFor(material, source) {
  if (material.userData.sceneLinear || material.userData.picturePass || internal(material)) return "";
  if (material.isShaderMaterial) {
    if (!source.includes("#include <colorspace_fragment>")) return "display";
    return wantsToneMap(material, source) ? "" : "linear";
  }
  return material.toneMapped ? "" : "linear";
}
// The wrapper: main() becomes picMain(), and a new main() runs it and turns what it wrote back through the curve. Additive glows
// are worked out as they were on the canvas, where they were added to finished colours: what would have been added to a middling
// colour is added here.
// A see-through layer was mixed with finished colours on the canvas and is mixed with light here, which shows a pale one (steam,
// glass) thicker and a dark one (a shadow blob) thinner: its alpha is bent back, the more the further its colour is from middle.
const ALPHA = `gl_FragColor.a = pow(clamp(gl_FragColor.a, 0.0, 1.0),
    mix(0.65, 1.55, smoothstep(0.05, 0.85, dot(picC, vec3(0.2126, 0.7152, 0.0722)))));`;
export function wrapShader(source, kind, additive, blended = false) {
  const toDisplay =
    kind === "display"
      ? "vec3 picC = gl_FragColor.rgb;"
      : kind === "linear"
        ? "vec3 picC = picSRGB(gl_FragColor.rgb);"
        : "vec3 picC = picSRGB(picCurve(gl_FragColor.rgb / picS));"; // (tone mapped built-ins: what the canvas showed)
  const back = additive
    ? `float picA = max(gl_FragColor.a, 0.004);
  vec3 picUnder = vec3(0.36);
  vec3 picOver = min(vec3(${f(CURVE.max)}), picUnder + clamp(picC, 0.0, 1.0) * picA);
  gl_FragColor.rgb = max(vec3(0.0), picUncurve(picLinear(picOver)) - picUncurve(picLinear(picUnder))) * picS / picA;`
    : kind === "toned"
      ? ""
      : "gl_FragColor.rgb = picUncurve(picLinear(clamp(picC, 0.0, 1.0))) * picS;";
  const at = source.lastIndexOf("void main()");
  return (
    "uniform vec3 uPicScale;\n" +
    CURVE_GLSL +
    `
vec3 picLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 picSRGB(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
` +
    source.slice(0, at) +
    "void picMain()" +
    source.slice(at + "void main()".length) +
    `
void main() {
  picMain();
  vec3 picS = uPicScale; // (1 / (exposure x white balance))
  ${toDisplay}
  ${back}
  ${blended ? ALPHA : ""}
}`
  );
}
// Put on every material once: three.js calls onBeforeCompile with the program's parameters, so the canvas's programs (and the
// direct path) are left alone and only those drawn into a linear target are converted. A material with its own onBeforeCompile
// (the venues' tiles, the signs) is a built-in, tone mapped material that writes linear light already.
let hooked = false;
function hookMaterials() {
  if (hooked) return;
  hooked = true;
  const proto = THREE.Material.prototype;
  proto.onBeforeCompile = function (shader) {
    if (!active || shader.outputColorSpace !== THREE.LinearSRGBColorSpace) return;
    if (this.userData.sceneLinear || this.userData.picturePass || internal(this)) return;
    const additive = this.blending === THREE.AdditiveBlending,
      blended = !additive && this.transparent && this.blending === THREE.NormalBlending;
    let kind = conversionFor(this, shader.fragmentShader);
    if (!kind && (additive || blended)) kind = "toned"; // (a tone mapped built-in: only its mixing is bent back)
    if (!kind) return;
    shader.fragmentShader = wrapShader(shader.fragmentShader, kind, additive, blended);
    shader.uniforms.uPicScale = inverseUniforms.uPicScale;
  };
  // (what changes the wrapping must change the program's key, or a shared program would be taken with the wrong one)
  proto.customProgramCacheKey = function () {
    return (
      this.onBeforeCompile.toString() +
      (this.toneMapped ? "" : "|flat") +
      (this.blending === THREE.AdditiveBlending ? "|add" : "") +
      (this.transparent ? "|see" : "") +
      (this.userData.sceneLinear ? "|lin" : "")
    );
  };
}

// pcf=5: the sun's soft shadow from nine reads in place of three.js's sixteen (and more), each weighted by where the pixel stands
// among them (a quadratic spline), so that an edge is a smooth ramp: no steps and no grain on sand or pale tiles, which five
// reads turned at random gave. Patched into its shader chunk before anything is compiled.
const SOFT_HEAD = "#elif defined( SHADOWMAP_TYPE_PCF_SOFT )";
export function cheapShadows(one = false) {
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment,
    from = chunk.indexOf(SOFT_HEAD),
    to = chunk.indexOf("#elif defined( SHADOWMAP_TYPE_VSM", from);
  if (from < 0 || to < 0) return false;
  THREE.ShaderChunk.shadowmap_pars_fragment =
    chunk.slice(0, from) +
    SOFT_HEAD +
    (one
      ? "\n\t\t\tshadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );\n\t\t"
      : `
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			vec2 t = shadowCoord.xy * shadowMapSize, f = fract( t ), mid = ( floor( t ) + 0.5 ) * texelSize;
			vec2 before = 0.5 * ( 1.0 - f ) * ( 1.0 - f ), after = 0.5 * f * f, here = 1.0 - before - after;
			vec3 wx = vec3( before.x, here.x, after.x ), wy = vec3( before.y, here.y, after.y );
			shadow = 0.0;
			for ( int j = 0; j < 3; j ++ ) for ( int i = 0; i < 3; i ++ )
				shadow += wx[ i ] * wy[ j ] * texture2DCompare( shadowMap, mid + vec2( float( i - 1 ), float( j - 1 ) ) * texelSize, shadowCoord.z );
		`) +
    chunk.slice(to);
  return true;
}

// ---- the shadow pass's weight -----------------------------------------------------------------------------------------------
// What never moves is drawn into the sun's shadow map once and kept; each frame it is copied in where the map would be wiped,
// and only what moves or stands on the deck is drawn over it. three.js wipes the map with renderer.clear() just after making it
// the target, so that call is answered by the copy.
export const stillCaster = (o) =>
  o.isMesh && !o.isSkinnedMesh && (o.userData.static === true || /^(S_|plants:)/.test(o.name));
// Casters too small or too flat to leave a shadow anyone sees (and the lane ropes' floats): no longer drawn into the map.
export function tidyShadows(scene, keep = () => false) {
  const size = new THREE.Vector3(),
    scale = new THREE.Vector3();
  scene.traverse((o) => {
    if (!o.isMesh || !o.castShadow || o.isSkinnedMesh || keep(o)) return;
    const g = o.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    g.boundingBox.getSize(size).multiply(o.getWorldScale(scale));
    // (flat only where it is small too: a roof or a sail is flat and wide, and its shadow is the pool's light)
    const wide = Math.max(size.x, size.z);
    if (Math.max(wide, size.y) < 0.45 || (size.y < 0.05 && wide < 1.5) || o.name === "lane-ropes")
      o.castShadow = false;
  });
}
export class StillShadows {
  constructor(renderer) {
    this.renderer = renderer;
    this.still = [];
    this.moving = [];
    this.light = this.scene = this.cache = this.key = null;
    this.clear = null;
    this.copy = (...args) => {
      const r = this.renderer;
      if (r.getRenderTarget() !== this.light.shadow.map) return this.clear.apply(r, args);
      this.blit(this.cache, this.light.shadow.map);
    };
  }
  // The venue's still casters, found once it is built.
  watch(scene, light) {
    this.drop();
    this.scene = scene;
    this.light = light;
    scene.traverse((o) => o.castShadow && stillCaster(o) && this.still.push(o));
  }
  blit(from, to) {
    const r = this.renderer,
      gl = r.getContext(),
      a = r.properties.get(from).__webglFramebuffer,
      b = r.properties.get(to).__webglFramebuffer,
      w = from.width,
      h = from.height;
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, a);
    r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    // (three.js remembers what is bound to read from but not that its own binding of a target changes it: left on one, the next copy from it
    // was skipped as already bound, and read from where it wrote)
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b);
  }
  // Draw a frame (`draw` renders the scene) with the kept shadows. A new venue, a sun that has moved or a map made anew bakes
  // them again (that one frame is drawn twice). `sliding`: the sun moves all the time, so nothing is kept.
  frame(draw, sliding = false) {
    const light = this.light,
      r = this.renderer,
      map = light?.shadow.map;
    if (!map || sliding || !this.still.length || !light.castShadow || r.shadowMap.type === THREE.VSMShadowMap)
      return draw();
    const p = light.position,
      t = light.target.position;
    let seen = 0;
    for (let i = 0; i < this.still.length; i++) if (this.still[i].visible) seen++;
    // (the key as numbers, nothing made in a frame)
    const k = p.x * 3 + p.y * 7 + p.z * 13 + t.x * 17 + t.y * 19 + t.z * 23 + seen * 1009;
    if (this.key !== k || this.from !== map) this.bake(draw, map, k);
    for (let i = 0; i < this.still.length; i++) this.still[i].castShadow = false;
    this.clear = r.clear;
    r.clear = this.copy;
    try {
      draw();
    } finally {
      r.clear = this.clear;
      for (let i = 0; i < this.still.length; i++) this.still[i].castShadow = true;
    }
  }
  bake(draw, map, key) {
    const r = this.renderer,
      others = [];
    this.scene.traverse((o) => {
      if (o.castShadow && o.isMesh && !this.still.includes(o)) {
        others.push(o);
        o.castShadow = false;
      }
    });
    r.shadowMap.needsUpdate = true;
    try {
      draw();
    } finally {
      for (const o of others) o.castShadow = true;
    }
    if (!this.cache || this.cache.width !== map.width || this.cache.height !== map.height) {
      this.cache?.dispose();
      this.cache = new THREE.WebGLRenderTarget(map.width, map.height, {
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
      });
      r.initRenderTarget(this.cache);
    }
    this.blit(map, this.cache);
    r.setRenderTarget(null);
    r.shadowMap.needsUpdate = true;
    this.key = key;
    this.from = map;
  }
  // The card has come back blank (a graphics context lost and given back): kept again from the same casters at the next frame.
  forget() {
    this.cache = this.key = this.from = null;
  }
  drop() {
    this.cache?.dispose();
    this.cache = this.key = this.from = this.light = this.scene = null;
    this.still.length = 0;
  }
}

// ---- the passes ----------------------------------------------------------------------------------------------------------------
const VERTEX = `varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// Depth to view space, for a perspective camera (uProj: P[0], P[5], P[8], P[9]).
const VIEW = `
uniform sampler2D tDepth;
uniform vec2 uNearFar;
uniform vec4 uProj;
float picZ(float d) { return uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x)); }
vec3 picView(vec2 uv, float z) { return vec3((uv * 2.0 - 1.0 + uProj.zw) / uProj.xy * z, -z); }
// (at the middle of the depth's own texel, or half-size pixels between two texels would see steps that are not there)
uniform vec2 uTexel; // one texel of the depth
vec2 picSnap(vec2 uv) { return (floor(uv / uTexel) + 0.5) * uTexel; }
vec3 picAt(vec2 uv) { uv = picSnap(uv); return picView(uv, picZ(texture2D(tDepth, uv).r)); }`;

// Soft contact shadows, at half size: how much of the half-sphere over each pixel is taken up by what is near, at two scales
// (a wide one for soft corners, a tight one for what stands on something), turned by a different angle at every pixel and
// smoothed afterwards. Red: how open (1 = nothing near). Green: the pixel's distance, for the smoothing and the enlarging.
const AO = `
#define TAPS __TAPS__
__VIEW__
uniform float uHeight;      // half the picture's height in pixels of the depth
uniform vec2 uRadius;       // metres: wide, tight
uniform float uKeepSky;     // 1: leave what has no surface untouched (the hands, over the world's own)
varying vec2 vUv;
void main() {
  vec2 uv = picSnap(vUv);
  float d = texture2D(tDepth, uv).r;
  if (d >= 0.99999) { gl_FragColor = vec4(1.0, 1000.0, 0.0, 1.0); return; }
  float z = picZ(d);
  vec3 p = picView(uv, z);
  // the surface's own direction, from the nearer neighbour on each side, so that an edge does not bend it
  vec3 l = picAt(uv - vec2(uTexel.x, 0.0)), r = picAt(uv + vec2(uTexel.x, 0.0));
  vec3 b = picAt(uv - vec2(0.0, uTexel.y)), t = picAt(uv + vec2(0.0, uTexel.y));
  vec3 dx = abs(r.z - p.z) < abs(p.z - l.z) ? r - p : p - l;
  vec3 dy = abs(t.z - p.z) < abs(p.z - b.z) ? t - p : p - b;
  vec3 n = normalize(cross(dx, dy));
  float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  float open = 0.0;
  float sum[2];
  sum[0] = 0.0;
  sum[1] = 0.0;
  for (int i = 0; i < TAPS; i++) {
    int k = i - (i / 2) * 2; // (by turns, wide and tight)
    float radius = k == 0 ? uRadius.x : uRadius.y;
    float reach = clamp(radius * uProj.y * uHeight / z, 2.0, 90.0); // in pixels
    float along = (float(i) + 0.5) / float(TAPS);
    float angle = spin + float(i) * 2.39996;
    vec2 at = uv + vec2(cos(angle), sin(angle)) * reach * sqrt(along) * uTexel;
    vec3 v = picAt(at) - p;
    float len = max(length(v), 1e-4);
    // (and only what stands a good finger's width out of the surface: a shallow fold in a low-polygon arm or leg is no
    // contact, and darkened, facet by facet, it read as wood grain on Karen's raised arm)
    float lift = max(dot(n, v / len) - 0.12 - 0.0012 * z / radius, 0.0) * smoothstep(0.008, 0.024, dot(n, v));
    // (only what is within reach: a person in front of a far floor casts nothing on it)
    float near = clamp(1.0 - (len * len) / (radius * radius * 2.2), 0.0, 1.0);
    sum[k] += lift * near;
  }
  float half_ = float(TAPS) * 0.5;
  float wide = clamp(1.0 - sum[0] / half_ * 2.0, 0.0, 1.0);
  float tight = clamp(1.0 - sum[1] / half_ * 2.6, 0.0, 1.0);
  open = wide * tight;
  open = mix(open, 1.0, smoothstep(45.0, 80.0, z));
  gl_FragColor = vec4(open, z, 0.0, 1.0);
}`;

// The contact shadows smoothed, one way then the other, never across a step in distance.
const BLUR = `
uniform sampler2D tAo;
uniform vec2 uStep;
varying vec2 vUv;
void main() {
  vec2 c = texture2D(tAo, vUv).rg;
  float sum = c.r, weight = 1.0;
#ifdef QUICK
  // (two reads a side, each between two texels: the same reach for a little over half the reads)
  for (int i = 1; i <= 2; i++) {
    float g = 1.0 - (float(i) * 2.0 - 0.5) * 0.19;
    vec2 o = uStep * (float(i) * 2.0 - 0.5), a = texture2D(tAo, vUv + o).rg, b = texture2D(tAo, vUv - o).rg;
#else
  for (int i = 1; i <= 4; i++) {
    float g = 1.0 - float(i) * 0.19;
    vec2 a = texture2D(tAo, vUv + uStep * float(i)).rg, b = texture2D(tAo, vUv - uStep * float(i)).rg;
#endif
    float wa = g * max(0.0, 1.0 - abs(a.g - c.g) / (0.02 * c.g + 0.04)),
      wb = g * max(0.0, 1.0 - abs(b.g - c.g) / (0.02 * c.g + 0.04));
    sum += a.r * wa + b.r * wb;
    weight += wa + wb;
  }
  gl_FragColor = vec4(sum / weight, c.g, 0.0, 1.0);
}`;

// The glow's first step down: thirteen taps, averaged so that one bright pixel cannot flicker (Karis), and only what is over the
// threshold after exposure, with a soft knee under it.
const FIRST = `
${FINITE_GLSL}
uniform sampler2D tScene, tHands;
uniform float uHandsOn, uExposure, uThreshold;
uniform vec2 uTexel;
varying vec2 vUv;
vec3 at(vec2 o) {
  vec2 uv = vUv + o * uTexel;
  vec3 c = texture2D(tScene, uv).rgb;
  if (uHandsOn > 0.5) { vec4 h = texture2D(tHands, uv); c = c * (1.0 - h.a) + h.rgb; }
  return max(picFinite(c), 0.0);
}
vec4 group(vec3 a, vec3 b, vec3 c, vec3 d, float w) {
  vec3 m = (a + b + c + d) * 0.25 * uExposure;
  float k = w / (1.0 + dot(m, vec3(0.2126, 0.7152, 0.0722)));
  return vec4(m * k, k);
}
#ifdef QUARTER
void main() {
  // (four bilinear reads, each the middle of four texels: the sixteen under a quarter-size pixel)
  vec3 a = at(vec2(-1.0, 1.0)), b = at(vec2(1.0, 1.0)), c = at(vec2(-1.0, -1.0)), d = at(vec2(1.0, -1.0));
  vec4 s = group(a, a, b, b, 0.5) + group(c, c, d, d, 0.5);
  vec3 v = s.rgb / s.a;
  float peak = max(v.r, max(v.g, v.b)), knee = uThreshold * 0.5;
  float soft = clamp(peak - uThreshold + knee, 0.0, 2.0 * knee);
  soft = soft * soft / (4.0 * knee + 1e-4);
  gl_FragColor = vec4(min(v * max(soft, peak - uThreshold) / max(peak, 1e-4), vec3(2.5)), 1.0);
}
#else
void main() {
  vec3 a = at(vec2(-2.0, 2.0)), b = at(vec2(0.0, 2.0)), c = at(vec2(2.0, 2.0)), d = at(vec2(-2.0, 0.0)), e = at(vec2(0.0)),
    f = at(vec2(2.0, 0.0)), g = at(vec2(-2.0, -2.0)), h = at(vec2(0.0, -2.0)), i = at(vec2(2.0, -2.0)), j = at(vec2(-1.0, 1.0)),
    k = at(vec2(1.0, 1.0)), l = at(vec2(-1.0, -1.0)), m = at(vec2(1.0, -1.0));
  vec4 s = group(j, k, l, m, 0.5) + group(a, b, d, e, 0.125) + group(b, c, e, f, 0.125) + group(d, e, g, h, 0.125) +
    group(e, f, h, i, 0.125);
  vec3 v = s.rgb / s.a;
  float peak = max(v.r, max(v.g, v.b)), knee = uThreshold * 0.5;
  float soft = clamp(peak - uThreshold + knee, 0.0, 2.0 * knee);
  soft = soft * soft / (4.0 * knee + 1e-4);
  // (no more than this goes into the glow: a sun's glance on a glazed tile must sparkle, not burn a patch of the deck white)
  gl_FragColor = vec4(min(v * max(soft, peak - uThreshold) / max(peak, 1e-4), vec3(2.5)), 1.0);
}
#endif`;
const DOWN = `
uniform sampler2D tMap;
uniform vec2 uTexel;
varying vec2 vUv;
vec3 at(float x, float y) { return texture2D(tMap, vUv + vec2(x, y) * uTexel).rgb; }
void main() {
#ifdef QUICK
  // (five reads, for the thirteen)
  gl_FragColor = vec4((at(0.0, 0.0) * 4.0 + at(-1.0, -1.0) + at(1.0, -1.0) + at(-1.0, 1.0) + at(1.0, 1.0)) / 8.0, 1.0);
  return;
#endif
  vec3 s = at(0.0, 0.0) * 0.125 + (at(-2.0, 2.0) + at(2.0, 2.0) + at(-2.0, -2.0) + at(2.0, -2.0)) * 0.03125 +
    (at(0.0, 2.0) + at(-2.0, 0.0) + at(2.0, 0.0) + at(0.0, -2.0)) * 0.0625 +
    (at(-1.0, 1.0) + at(1.0, 1.0) + at(-1.0, -1.0) + at(1.0, -1.0)) * 0.125;
  gl_FragColor = vec4(s, 1.0);
}`;
const UP = `
uniform sampler2D tMap;
uniform vec2 uTexel;
varying vec2 vUv;
vec3 at(float x, float y) { return texture2D(tMap, vUv + vec2(x, y) * uTexel).rgb; }
void main() {
#ifdef QUICK
  gl_FragColor = vec4((at(-0.75, -0.75) + at(0.75, -0.75) + at(-0.75, 0.75) + at(0.75, 0.75)) * 0.25, 1.0);
  return;
#endif
  vec3 s = at(0.0, 0.0) * 4.0 + (at(-1.0, 0.0) + at(1.0, 0.0) + at(0.0, -1.0) + at(0.0, 1.0)) * 2.0 +
    at(-1.0, -1.0) + at(1.0, -1.0) + at(-1.0, 1.0) + at(1.0, 1.0);
  gl_FragColor = vec4(s / 16.0, 1.0);
}`;

const FINAL = `
uniform sampler2D tScene, tHands, tAo, tHandAo, tGlow, tDepth, tHandDepth;
uniform float uHandsOn, uAoOn, uAo, uGlow;
uniform vec3 uAoTint;
uniform vec2 uAoTexel, uNearFar, uHandNearFar;
uniform vec3 uWb;
uniform vec3 uShadows, uHighlights;
uniform float uContrast, uSaturation, uVibrance, uVignette, uExposure, uTime;
uniform int uCurve;
uniform mat4 uCss;
varying vec2 vUv;
#include <common>
#include <tonemapping_pars_fragment>
${CURVE_GLSL}
vec3 picSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
${FINITE_GLSL}
// The half-size contact shadows at a full-size pixel: of the four round it, those at its own distance count.
float openAt(sampler2D ao, sampler2D depth, vec2 nearFar) {
  float d = texture2D(depth, vUv).r;
  if (d >= 0.99999) return 1.0;
  float z = nearFar.x * nearFar.y / (nearFar.y - d * (nearFar.y - nearFar.x));
  vec2 at = vUv / uAoTexel - 0.5, base = floor(at), t = at - base;
  float sum = 0.0, weight = 0.0;
  for (int j = 0; j < 2; j++)
    for (int i = 0; i < 2; i++) {
      vec2 s = texture2D(ao, (base + vec2(float(i), float(j)) + 0.5) * uAoTexel).rg;
      float w = mix(1.0 - t.x, t.x, float(i)) * mix(1.0 - t.y, t.y, float(j)) + 0.001;
      w /= 1.0 + 80.0 * abs(s.g - z) / z;
      sum += s.r * w;
      weight += w;
    }
  return sum / weight;
}
// Shade: mostly the ambient light is lost where something is near, so a sunlit pixel keeps most of its light; what is lost goes
// towards the grade's own dark, never grey.
vec3 shade(vec3 c, float open) {
  float lit = smoothstep(0.25, 1.1, dot(c, vec3(0.2126, 0.7152, 0.0722)) * uExposure);
  float k = clamp((1.0 - open) * uAo * (1.0 - 0.6 * lit), 0.0, 1.0);
  return c * mix(vec3(1.0), uAoTint, k);
}
#ifdef FXAA
// FXAA in the last pass itself (aa=fxaa): the edge's direction from the lightness round the pixel (of light brought to a finished
// picture's range), and along it two or four reads mixed; where the picture is drawn smaller than the screen it is sharpened too.
uniform vec2 uTexel;
uniform float uSharpen;
float picLuma(vec3 c) { float l = dot(c, vec3(0.299, 0.587, 0.114)) * uExposure; return l / (1.0 + l); }
vec3 sceneAt(vec2 uv) { return max(picFinite(texture2D(tScene, uv).rgb), 0.0); }
vec3 sceneSmooth() {
  vec3 m = sceneAt(vUv), a_ = sceneAt(vUv + vec2(-1.0, 1.0) * uTexel), b_ = sceneAt(vUv + vec2(1.0, 1.0) * uTexel),
    c_ = sceneAt(vUv + vec2(-1.0, -1.0) * uTexel), d_ = sceneAt(vUv + vec2(1.0, -1.0) * uTexel);
  float lm = picLuma(m), nw = picLuma(a_), ne = picLuma(b_), sw = picLuma(c_), se = picLuma(d_);
  float lo = min(lm, min(min(nw, ne), min(sw, se))), hi = max(lm, max(max(nw, ne), max(sw, se)));
  // (light sources and glints, brighter than white, are left as they are: mixed along a line, a bulb comes out a dark star)
  if (lm > 0.5) return m;
  if (hi - lo <= max(0.0312, hi * 0.08)) return uSharpen > 0.0 ? max(m + (m - (a_ + b_ + c_ + d_) * 0.25) * uSharpen, 0.0) : m;
  vec2 dir = vec2((sw + se) - (nw + ne), (nw + sw) - (ne + se));
  float less = max((nw + ne + sw + se) * 0.03125, 0.0078125);
  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + less), -8.0, 8.0) * uTexel;
  vec3 a = 0.5 * (sceneAt(vUv + dir * (1.0 / 3.0 - 0.5)) + sceneAt(vUv + dir * (2.0 / 3.0 - 0.5)));
  vec3 b = a * 0.5 + 0.25 * (sceneAt(vUv - dir * 0.5) + sceneAt(vUv + dir * 0.5));
  float lb = picLuma(b);
  return lb < lo || lb > hi ? a : b;
}
#endif
void main() {
#ifdef FXAA
  vec3 c = sceneSmooth();
#else
  vec3 c = max(picFinite(texture2D(tScene, vUv).rgb), 0.0);
#endif
  if (uAoOn > 0.5) c = shade(c, openAt(tAo, tDepth, uNearFar));
  if (uHandsOn > 0.5) {
    vec4 h = texture2D(tHands, vUv);
    vec3 hand = max(picFinite(h.rgb), 0.0);
    if (uAoOn > 0.5 && h.a > 0.0) hand = shade(hand / h.a, openAt(tHandAo, tHandDepth, uHandNearFar)) * h.a;
    c = c * (1.0 - h.a) + hand;
  }
  vec3 glow = uGlow > 0.0 ? texture2D(tGlow, vUv).rgb * uGlow : vec3(0.0);
  vec3 x = (c * uExposure + glow) * uWb;
  // (and the brightest is folded softly under the curve's white, so that a large highlight keeps its shape)
  if (uCurve == 0) {
    vec3 over = max(x - 1.0, 0.0);
    c = picCurve(x - over + over / (1.0 + 3.0 * over));
  }
  else {
    // (the Look tuner's other curves, three.js's own, which take the exposure as a uniform)
    x = x / max(uExposure, 1e-4);
    if (uCurve == 1) c = ACESFilmicToneMapping(x);
    else if (uCurve == 2) c = NeutralToneMapping(x);
    else if (uCurve == 3) c = AgXToneMapping(x);
    else if (uCurve == 4) c = ReinhardToneMapping(x);
    else if (uCurve == 5) c = CineonToneMapping(x);
    else c = LinearToneMapping(x);
  }
  c = picSRGB(clamp(c, 0.0, 1.0));
  // the grade, in display colours
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  c = mix(vec3(l), c, uSaturation * (1.0 + uVibrance * (1.0 - sat)));
  c = (c - 0.5) * uContrast + 0.5;
  c += uShadows * (1.0 - smoothstep(0.0, 0.6, l));
  c *= mix(vec3(1.0), uHighlights, smoothstep(0.45, 1.0, l));
  c = clamp((uCss * vec4(clamp(c, 0.0, 1.0), 1.0)).rgb, 0.0, 1.0);
  vec2 q = vUv - 0.5;
  c *= 1.0 - uVignette * smoothstep(0.18, 0.62, dot(q, q) * 1.7);
  // (a fine dither, so that skies and floors do not band)
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uTime, vec2(0.06711056, 0.00583715))));
  gl_FragColor = vec4(c + (n - 0.5) / 255.0, 1.0);
}`;

const CURVES = { film: 0, aces: 1, neutral: 2, agx: 3, reinhard: 4, cineon: 5, linear: 6 };

// The Look tuner's colour grade (brightness, contrast, saturation, warm tint, hue) as one matrix on the finished colour, the same
// arithmetic as the CSS filters it uses on the direct path (look-tuner.mjs gradeFilter).
export function cssGrade(L, into = new THREE.Matrix4()) {
  const m = new THREE.Matrix4(),
    s = L.saturation ?? 1,
    c = L.contrast ?? 1,
    b = L.brightness ?? 1,
    t = L.tint ?? 0,
    h = ((L.hue ?? 0) * Math.PI) / 180,
    cos = Math.cos(h),
    sin = Math.sin(h);
  into.set(
    0.213 + 0.787 * s,
    0.715 - 0.715 * s,
    0.072 - 0.072 * s,
    0,
    0.213 - 0.213 * s,
    0.715 + 0.285 * s,
    0.072 - 0.072 * s,
    0,
    0.213 - 0.213 * s,
    0.715 - 0.715 * s,
    0.072 + 0.928 * s,
    0,
    0,
    0,
    0,
    1,
  );
  into.premultiply(m.set(c, 0, 0, (1 - c) / 2, 0, c, 0, (1 - c) / 2, 0, 0, c, (1 - c) / 2, 0, 0, 0, 1));
  into.premultiply(m.makeScale(b, b, b));
  const k = 1 - t;
  into.premultiply(
    m.set(
      0.393 + 0.607 * k,
      0.769 - 0.769 * k,
      0.189 - 0.189 * k,
      0,
      0.349 - 0.349 * k,
      0.686 + 0.314 * k,
      0.168 - 0.168 * k,
      0,
      0.272 - 0.272 * k,
      0.534 - 0.534 * k,
      0.131 + 0.869 * k,
      0,
      0,
      0,
      0,
      1,
    ),
  );
  into.premultiply(
    m.set(
      0.213 + cos * 0.787 - sin * 0.213,
      0.715 - cos * 0.715 - sin * 0.715,
      0.072 - cos * 0.072 + sin * 0.928,
      0,
      0.213 - cos * 0.213 + sin * 0.143,
      0.715 + cos * 0.285 + sin * 0.14,
      0.072 - cos * 0.072 - sin * 0.283,
      0,
      0.213 - cos * 0.213 - sin * 0.787,
      0.715 - cos * 0.715 + sin * 0.715,
      0.072 + cos * 0.928 + sin * 0.072,
      0,
      0,
      0,
      0,
      1,
    ),
  );
  return into;
}

export const DEFAULT_POST = Object.freeze({ samples: 4, ao: 10, glow: 5, copy: true, probe: 256 });

// The light the gradient ball the venues' `env` strengths were chosen with (scene.mjs buildEnvironment) lays on a floor, red,
// green and blue: its sky and middle as a surface facing up takes them, and its one bright panel. A captured room is brought to
// the same, so `env` means what it did; a little of the room's own tint is kept, the rest of its colour would tint it twice.
const ROOM_TINT = 0.3;
export function gradientLight([top, mid]) {
  const t = new THREE.Color(top),
    m = new THREE.Color(mid),
    panel = 0.03;
  return ["r", "g", "b"].map((k) => (t[k] * 2) / 3 + m[k] / 3 + panel);
}
// What a floor takes from the pixels of a cube's six faces (RGBA half floats, `size` square): each weighted by how much of the
// upper half of the sky it fills, as a surface facing up sees it.
export function floorLight(faces, size, from = (v) => THREE.DataUtils.fromHalfFloat(v)) {
  const sum = [0, 0, 0];
  let weights = 0;
  const step = Math.max(1, Math.floor(size / 24));
  faces.forEach((pixels, face) => {
    for (let row = step >> 1; row < size; row += step)
      for (let col = step >> 1; col < size; col += step) {
        const u = (2 * (col + 0.5)) / size - 1,
          v = (2 * (row + 0.5)) / size - 1,
          len = Math.sqrt(1 + u * u + v * v);
        // (GL's cube faces: +y looks up, -y down, and on the four sides the first row is the top)
        const up = face === 2 ? 1 / len : face === 3 ? -1 / len : -v / len;
        if (up <= 0) continue;
        const w = up / (len * len * len),
          i = (row * size + col) * 4;
        // (a lamp seen close must not stand for the room)
        for (let k = 0; k < 3; k++) sum[k] += w * Math.min(6, from(pixels[i + k]) || 0);
        weights += w;
      }
  });
  return sum.map((v) => v / (weights || 1));
}
// The sky behind everything while the room is caught (where nothing else is, a reflection must find a sky, not an empty
// white): the look's own colours, from the top down to the horizon and below. It writes display colours, as the sky does.
export function skyDome(stops) {
  const at = stops.map(([, c]) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace)),
    top = at[0],
    low = at[at.length - 1],
    mid = at.length > 2 ? at[1] : top.clone().lerp(low, 0.5);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(300, 24, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uTop: { value: top }, uMid: { value: mid }, uLow: { value: low } },
      vertexShader:
        "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 uTop, uMid, uLow; varying vec3 vDir;
void main() {
  float y = clamp(normalize(vDir).y, 0.0, 1.0);
  gl_FragColor = vec4(y > 0.3 ? mix(uMid, uTop, (y - 0.3) / 0.7) : mix(uLow, uMid, y / 0.3), 1.0);
}`,
    }),
  );
  dome.renderOrder = -10;
  return dome;
}
// Soft patches of sunlight through a hall's windows, laid on its floor: a window of two by three panes, sheared as the sun
// falls, added to what is there (the shader writes display colours). `list`: [x, z, width, length, turn] in metres and radians.
export function sunPatches(list, strength = 0.22) {
  const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uStrength: { value: strength } },
      vertexShader:
        "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform float uStrength; varying vec2 vUv;
float pane(float x, float n) { float f = fract(x * n); return smoothstep(0.02, 0.16, f) * (1.0 - smoothstep(0.84, 0.98, f)); }
void main() {
  float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x) * smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.6, vUv.y);
  gl_FragColor = vec4(1.0, 0.86, 0.62, uStrength * edge * pane(vUv.x, 2.0) * pane(vUv.y, 3.0));
}`,
    }),
    group = new THREE.Group();
  group.name = "sun-patches";
  group.userData.glow = { strength: material.uniforms.uStrength, full: strength }; // (dimmed with the power: scene.mjs `layLight`)
  for (const [x, z, width, length, turn] of list) {
    const shape = new THREE.PlaneGeometry(width, length).rotateX(-Math.PI / 2);
    // (the far end leans over, as a low sun throws a window)
    const at = shape.attributes.position;
    for (let i = 0; i < at.count; i++) at.setX(i, at.getX(i) + at.getZ(i) * 0.35);
    const m = new THREE.Mesh(shape, material);
    m.position.set(x, 0.022, z);
    m.rotation.y = turn;
    m.renderOrder = 2;
    group.add(m);
  }
  return group;
}

// Soft warm pools of light on a floor, beside lamps and lanterns: round, fading out, added to what is there. `list`: [x, z, r].
export function floorGlows(list, color = "#ffb060", strength = 0.3) {
  const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace) },
        uStrength: { value: strength },
      },
      vertexShader:
        "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 uColor; uniform float uStrength; varying vec2 vUv;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float a = (1.0 - smoothstep(0.0, 1.0, d));
  gl_FragColor = vec4(uColor, uStrength * a * a);
}`,
    }),
    group = new THREE.Group();
  group.name = "floor-glows";
  group.userData.glow = { strength: material.uniforms.uStrength, full: strength };
  for (const [x, z, r] of list) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), material);
    m.position.set(x, 0.03, z);
    m.renderOrder = 2;
    group.add(m);
  }
  return group;
}

const CLEAN_FRAGMENT = `${FINITE_GLSL}
uniform samplerCube tRoom; varying vec3 vDir;
void main() { gl_FragColor = vec4(min(picFinite(textureCube(tRoom, vDir).rgb), vec3(64.0)), 1.0); }`;

// The room as it lights: what was caught, brought up (no more than `ROOM_GAIN` times, or a dark hall's lamps would blaze in every
// tile), and the gradient ball making up whatever light is still missing.
const ROOM_GAIN = 2.2;
const ROOM_FRAGMENT = `${FINITE_GLSL}
uniform samplerCube tRoom; uniform vec3 uGain, uFill, uTop, uMid, uBottom; varying vec3 vDir;
void main() {
  float y = normalize(vDir).y;
  vec3 ball = y > 0.0 ? mix(uMid, uTop, y) : mix(uMid, uBottom, min(1.0, -2.0 * y));
  gl_FragColor = vec4(min(picFinite(textureCube(tRoom, vDir).rgb) * uGain, vec3(24.0)) + ball * uFill, 1.0);
}`;

// Can this renderer draw half-float targets? (Nearly every device that can run WebGL 2.)
export const pictureSupported = (renderer) =>
  !!renderer?.extensions?.has?.("EXT_color_buffer_float") ||
  !!renderer?.extensions?.has?.("EXT_color_buffer_half_float");

export class Picture {
  // `post` returns the quality's settings (gfx.mjs `post`); `noaa` is the address's or the crash tier's. `cheap` are the
  // cheaper ways a trial's address switches on (tuning.mjs), to be measured on a real card:
  //   r11    the scene, its copy and the glow's chain as R11F_G11F_B10F (half the bytes; no alpha needed)
  //   aa     2 or 4 samples in place of the level's, or "fxaa": none, and edges smoothed by one more pass at the end
  //   split  the solid things drawn and resolved once, the water and see-through things then drawn into the resolved picture,
  //          the water reading a half-size copy (no resolve in the middle of a multisampled pass)
  constructor(renderer, { post = () => DEFAULT_POST, noaa = false, cheap = {} } = {}) {
    this.cheap = cheap;
    this.sharpen = 0; // (set by the world when it draws fewer pixels than the screen has)
    this.renderer = renderer;
    this.post = post;
    this.noaa = noaa;
    active = true;
    hookMaterials();
    this.empty = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.empty.needsUpdate = true;
    this.shadows = new StillShadows(renderer);
    // (a lost and restored graphics context comes back blank: the kept shadows and the water's copy are made again; the room's own light and
    // reflections by the world, scene.mjs `fillCard`)
    renderer.domElement?.addEventListener?.("webglcontextrestored", () => {
      this.shadows.forget();
      this.copyReady = false;
    });
    this.frame = {
      tScene: { value: this.empty },
      tDepth: { value: this.empty },
      uHasScene: { value: 0 },
      uRes: { value: new THREE.Vector2(1, 1) },
      uNearFar: { value: new THREE.Vector2(0.1, 180) },
      uSpread: { value: new THREE.Vector2(0.7, 0.4) }, // (how far right and up the picture's edge lies, a metre ahead of the camera)
    };
    // The room as seen from the pool's middle (for reflections), with the box its walls make, for the parallax of them.
    this.noRoom = new THREE.WebGLCubeRenderTarget(1);
    this.probe = {
      tProbe: { value: this.noRoom.texture },
      uHasProbe: { value: 0 },
      uProbePos: { value: new THREE.Vector3(0, 1.6, 0) },
      uProbeMin: { value: new THREE.Vector3(-30, 0, -30) },
      uProbeMax: { value: new THREE.Vector3(30, 20, 30) },
    };
    this.room = null;
    this.size = new THREE.Vector2();
    this.clearColor = new THREE.Color();
    this.target = null;
    this.copy = null;
    this.copied = false;
    this.curve = "film";
    this.css = new THREE.Matrix4();
    this.plain = new THREE.Matrix4(); // (the menu's stage is never graded by the tuner)
    this.grade = gradeFor("club");
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(this.triangle(), null);
    this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene();
    this.quadScene.add(this.quad);
    this.ao = null; // (half size: two to smooth between, and one for the hands)
    this.hands = null; // (made the first time the Coach Cam draws)
    this.glow = [];
    this.tune = { ao: 1, glow: 1, shade: 0, light: 0 };
    this.handNearFar = new THREE.Vector2(0.1, 180);
    this.aoPasses = new Map(); // (by the number of taps)
    this.splitSamples = 0;
    const quick = cheap.glow4 ? "#define QUICK\n" : ""; // (Medium's and Standard's shorter passes)
    this.blur = this.pass(quick + BLUR, { tAo: { value: null }, uStep: { value: new THREE.Vector2() } });
    this.first = this.pass((cheap.glow4 ? "#define QUARTER\n" : "") + FIRST, {
      tScene: { value: null },
      tHands: { value: this.empty },
      uHandsOn: { value: 0 },
      uExposure: { value: 1 },
      uThreshold: { value: 1.35 },
      uTexel: { value: new THREE.Vector2() },
    });
    this.down = this.pass(quick + DOWN, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.up = this.pass(quick + UP, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.up.blending = THREE.AdditiveBlending;
    this.up.transparent = true;
    this.final = this.pass((cheap.aa === "fxaa" ? "#define FXAA\n" : "") + FINAL, {
      uTexel: { value: new THREE.Vector2() },
      uSharpen: { value: 0 },
      tScene: { value: null },
      tHands: { value: this.empty },
      tAo: { value: this.empty },
      tHandAo: { value: this.empty },
      tGlow: { value: this.empty },
      tDepth: { value: this.empty },
      tHandDepth: { value: this.empty },
      uHandsOn: { value: 0 },
      uAoOn: { value: 0 },
      uAo: { value: 1 },
      uAoTint: { value: new THREE.Vector3(0.2, 0.14, 0.28) },
      uAoTexel: { value: new THREE.Vector2(1, 1) },
      uNearFar: { value: new THREE.Vector2(0.1, 180) },
      uHandNearFar: { value: this.handNearFar },
      uGlow: { value: 0 },
      uWb: { value: new THREE.Vector3(1, 1, 1) },
      uShadows: { value: new THREE.Vector3() },
      uHighlights: { value: new THREE.Vector3(1, 1, 1) },
      uContrast: { value: 1 },
      uSaturation: { value: 1 },
      uVibrance: { value: 0 },
      uVignette: { value: 0 },
      uExposure: { value: 1 },
      toneMappingExposure: { value: 1 },
      uCurve: { value: 0 },
      uCss: { value: this.css },
      uTime: { value: 0 },
    });
  }
  // The Look tuner's knobs for the curve, the grade and the effects (dev mode): leant on until they are given again.
  lean(L) {
    this.curve = L.tone ?? "film";
    cssGrade(L, this.css);
    this.tune.ao = L.occlusion ?? 1;
    this.tune.glow = L.bloom ?? 1;
    this.tune.shade = L.shadeWarm ?? 0;
    this.tune.light = L.lightWarm ?? 0;
  }
  triangle() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    return g;
  }
  pass(fragment, uniforms) {
    const m = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: fragment,
      uniforms,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    m.userData.picturePass = true;
    return m;
  }
  draw(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.camera);
  }
  settings() {
    const s = this.post() || DEFAULT_POST;
    return this.noaa ? { ...s, samples: 0 } : s;
  }
  // The scene target's samples: none with the crash tier's or the address's noaa or with fxaa, else the switch's or the level's.
  samplesFor(post) {
    if (this.noaa || this.cheap.aa === "fxaa" || this.cheap.aa === "0") return 0;
    return this.cheap.aa ? Number(this.cheap.aa) : post.samples;
  }
  copySize(w, h) {
    return this.cheap.split ? [Math.ceil(w / 2), Math.ceil(h / 2)] : [w, h];
  }
  // The type of a colour target of the scene, the copy and the glow.
  colour(more = {}) {
    return this.cheap.r11
      ? { type: THREE.HalfFloatType, format: THREE.RGBFormat, internalFormat: "R11F_G11F_B10F", ...more }
      : { type: THREE.HalfFloatType, ...more };
  }
  // The targets, made or made again when the drawing surface or the quality changes.
  ensure() {
    const r = this.renderer;
    r.getDrawingBufferSize(this.size);
    const w = Math.max(1, this.size.x),
      h = Math.max(1, this.size.y),
      post = this.post() || DEFAULT_POST,
      samples = this.samplesFor(post);
    if (this.target && this.target.samples !== samples) this.dropTargets();
    if (!this.target) {
      this.target = this.sceneTarget(w, h, samples);
      this.frame.uRes.value.set(w, h);
    } else if (this.target.width !== w || this.target.height !== h) {
      this.target.setSize(w, h);
      this.copy?.setSize(...this.copySize(w, h));
      this.hands?.setSize(w, h);
      this.copyReady = false;
      this.frame.uRes.value.set(w, h);
    }
    if (!post.copy && this.copy) this.dropCopy();
    // (glow=4: four levels from a quarter down)
    this.ensureEffects(w, h, this.cheap.glow4 ? { ...post, glow: Math.min(post.glow, 4) } : post);
    return post;
  }
  // The half-size targets of the contact shadows and the glow's chain, made again only when the surface or the quality changes.
  ensureEffects(w, h, post) {
    const key = `${w}x${h}|${post.ao > 0}|${post.glow}`;
    if (key === this.effectsKey) return;
    this.effectsKey = key;
    this.dropEffects();
    const half = (n) => Math.max(1, Math.round(n / 2));
    if (post.ao > 0) {
      const one = () =>
        new THREE.WebGLRenderTarget(half(w), half(h), {
          type: THREE.HalfFloatType,
          format: THREE.RGFormat,
          depthBuffer: false,
        });
      this.ao = { a: one(), b: one(), hands: null, make: one };
    }
    // (the glow's chain starts at half size, or at quarter size where there are fewer levels)
    let gw = post.glow >= 5 ? half(w) : half(half(w)),
      gh = post.glow >= 5 ? half(h) : half(half(h));
    for (let i = 0; i < post.glow && Math.min(gw, gh) >= 4; i++, gw = half(gw), gh = half(gh))
      this.glow.push(new THREE.WebGLRenderTarget(gw, gh, this.colour({ depthBuffer: false })));
  }
  dropEffects() {
    this.ao?.a.dispose();
    this.ao?.b.dispose();
    this.ao?.hands?.dispose();
    this.ao = null;
    for (const t of this.glow) t.dispose();
    this.glow = [];
  }
  sceneTarget(w, h, samples, options = this.colour()) {
    return new THREE.WebGLRenderTarget(w, h, {
      ...options,
      samples,
      depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType),
    });
  }
  dropCopy() {
    this.copy?.depthTexture?.dispose();
    this.copy?.dispose();
    this.copy = null;
    this.frame.tScene.value = this.frame.tDepth.value = this.empty;
  }
  dropHands() {
    this.hands?.depthTexture?.dispose();
    this.hands?.dispose();
    this.hands = null;
  }
  dropTargets() {
    this.dropCopy();
    this.dropHands();
    this.target?.depthTexture?.dispose();
    this.target?.dispose();
    this.target = null;
  }
  // A mesh whose shader reads what is behind it (the water).
  reads(mesh) {
    if (mesh.userData.picReads) return mesh;
    mesh.userData.picReads = true;
    const before = mesh.onBeforeRender;
    mesh.onBeforeRender = (...args) => {
      this.copyScene();
      before.apply(mesh, args);
    };
    return mesh;
  }
  // What has been drawn so far, colour and depth, copied for the shaders that read it: straight from the multisampled
  // framebuffer (which resolves it), and the framebuffer three.js was drawing into put back as it left it. With `split` the
  // multisampled picture is resolved here for good: what follows (the water and the see-through things) is drawn into the
  // resolved picture, and the copy is at half size.
  copyScene() {
    const r = this.renderer;
    if (this.copied || !this.copy || r.getRenderTarget() !== this.target) return;
    this.copied = true;
    const gl = r.getContext(),
      from = r.properties.get(this.target),
      to = r.properties.get(this.copy),
      multi = this.target.samples > 0,
      drawn = multi ? from.__webglMultisampledFramebuffer : from.__webglFramebuffer,
      w = this.target.width,
      h = this.target.height,
      both = gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT;
    if (this.cheap.split) {
      const flat = from.__webglFramebuffer;
      if (multi) {
        r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, drawn);
        r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat);
        gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, both, gl.NEAREST);
        this.splitSamples = this.target.samples;
        this.target.samples = 0; // (three.js must not resolve over what is drawn from here on; put back after the frame)
      }
      r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, flat);
      r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.__webglFramebuffer);
      const [cw, ch] = [this.copy.width, this.copy.height];
      gl.blitFramebuffer(0, 0, w, h, 0, 0, cw, ch, gl.COLOR_BUFFER_BIT, gl.LINEAR);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, cw, ch, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, flat);
      r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat);
    } else {
      r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, drawn);
      r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.__webglFramebuffer);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, both, gl.NEAREST);
      r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, drawn);
      r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, drawn);
    }
    this.frame.uHasScene.value = 1;
  }
  // After the scene is drawn: the target as it was.
  unsplit() {
    if (this.splitSamples) this.target.samples = this.splitSamples;
    this.splitSamples = 0;
  }
  // Before a frame: the targets, the grade, and what the converted shaders must undo.
  prepare(camera, venue) {
    const post = this.ensure(),
      r = this.renderer;
    if (post.copy && !this.copy) {
      const [w, h] = this.copySize(this.target.width, this.target.height);
      this.copy = this.sceneTarget(w, h, 0);
      this.copy.depthTexture.minFilter = this.copy.depthTexture.magFilter = THREE.NearestFilter;
      this.copyReady = false;
    }
    if (this.copy && !this.copyReady) {
      r.initRenderTarget(this.copy);
      this.copyReady = true;
      this.frame.tScene.value = this.copy.texture;
      this.frame.tDepth.value = this.copy.depthTexture;
    }
    this.copied = false;
    this.frame.uHasScene.value = 0;
    this.frame.uNearFar.value.set(camera.near, camera.far);
    const lens = camera.projectionMatrix.elements;
    this.frame.uSpread.value.set(1 / lens[0], 1 / lens[5]);
    if (venue !== this.venueId) {
      this.venueId = venue;
      this.grade = gradeFor(venue);
    }
    const g = this.grade,
      e = r.toneMappingExposure * g.exposure;
    inverseUniforms.uPicScale.value.set(1 / (e * g.wb[0]), 1 / (e * g.wb[1]), 1 / (e * g.wb[2]));
    return post;
  }
  // The soft contact shadows of what `depth` holds, seen by `camera`, into `into` (through `between`, smoothed both ways).
  occlude(depth, camera, taps, into, between) {
    let m = this.aoPasses.get(taps);
    if (!m) {
      m = this.pass(AO.replace("__VIEW__", VIEW).replace("__TAPS__", String(taps)), {
        tDepth: { value: null },
        uNearFar: { value: new THREE.Vector2() },
        uProj: { value: new THREE.Vector4() },
        uTexel: { value: new THREE.Vector2() },
        uHeight: { value: 1 },
        uRadius: { value: new THREE.Vector2() },
        uKeepSky: { value: 0 },
      });
      this.aoPasses.set(taps, m);
    }
    const u = m.uniforms,
      e = camera.projectionMatrix.elements,
      w = this.target.width,
      h = this.target.height;
    u.tDepth.value = depth;
    u.uNearFar.value.set(camera.near, camera.far);
    u.uProj.value.set(e[0], e[5], e[8], e[9]);
    u.uTexel.value.set(1 / w, 1 / h);
    u.uHeight.value = h / 2;
    u.uRadius.value.set(0.75, 0.14);
    this.draw(m, into);
    const b = this.blur.uniforms;
    b.tAo.value = into.texture;
    b.uStep.value.set(1 / into.width, 0);
    this.draw(this.blur, between);
    b.tAo.value = between.texture;
    b.uStep.value.set(0, 1 / into.height);
    this.draw(this.blur, into);
  }
  // The glow of the highlights: down the chain, then back up it, each level added onto the one above.
  bloom(exposure, threshold) {
    const chain = this.glow,
      f = this.first.uniforms;
    f.tScene.value = this.target.texture;
    f.tHands.value = this.final.uniforms.tHands.value;
    f.uHandsOn.value = this.final.uniforms.uHandsOn.value;
    f.uExposure.value = exposure;
    f.uThreshold.value = threshold;
    // (at quarter size the four reads are two full texels apart, each between four)
    const shrink = !this.cheap.glow4 && chain[0].width * 3 < this.target.width ? 2 : 1;
    f.uTexel.value.set(shrink / this.target.width, shrink / this.target.height);
    this.draw(this.first, chain[0]);
    const d = this.down.uniforms;
    for (let i = 1; i < chain.length; i++) {
      d.tMap.value = chain[i - 1].texture;
      d.uTexel.value.set(1 / chain[i - 1].width, 1 / chain[i - 1].height);
      this.draw(this.down, chain[i]);
    }
    const u = this.up.uniforms,
      r = this.renderer,
      auto = r.autoClear;
    r.autoClear = false;
    for (let i = chain.length - 1; i > 0; i--) {
      u.tMap.value = chain[i].texture;
      u.uTexel.value.set(1 / chain[i].width, 1 / chain[i].height);
      this.draw(this.up, chain[i - 1]);
    }
    r.autoClear = auto;
  }
  // The Coach Cam's hands, into their own target (clear where there is nothing), with their own depth.
  drawHands(hands) {
    const r = this.renderer;
    if (!this.hands) {
      this.hands = this.sceneTarget(this.target.width, this.target.height, this.noaa ? 0 : 2, {
        type: THREE.HalfFloatType, // (the hands keep their alpha)
      });
    }
    const color = r.getClearColor(this.clearColor),
      alpha = r.getClearAlpha(),
      auto = r.autoClear;
    r.setRenderTarget(this.hands);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.autoClear = false;
    hands.draw(r);
    r.autoClear = auto;
    r.setClearColor(color, alpha);
  }
  // The last pass, from the drawn scene to the canvas.
  present() {
    const g = this.grade,
      u = this.final.uniforms,
      r = this.renderer;
    const menu = this.venueId === "menu";
    u.uCss.value = menu ? this.plain : this.css;
    u.tScene.value = this.target.texture;
    u.uWb.value.fromArray(g.wb);
    const warm = this.tune.shade * 0.05,
      bright = this.tune.light * 0.1;
    u.uShadows.value.fromArray(g.shadows);
    u.uShadows.value.x += warm;
    u.uShadows.value.z -= warm;
    u.uHighlights.value.fromArray(g.highlights);
    u.uHighlights.value.x *= 1 + bright;
    u.uHighlights.value.z *= 1 - bright;
    u.uContrast.value = g.contrast;
    u.uSaturation.value = g.saturation;
    u.uVibrance.value = g.vibrance;
    u.uVignette.value = g.vignette;
    u.uExposure.value = r.toneMappingExposure * g.exposure;
    u.toneMappingExposure.value = u.uExposure.value;
    u.uCurve.value = menu ? 0 : (CURVES[this.curve] ?? 0);
    u.uTime.value = (u.uTime.value + 7) % 640;
    u.uAoOn.value = this.occluding ? 1 : 0;
    u.tAo.value = this.ao?.a.texture || this.empty;
    u.tDepth.value = this.target.depthTexture;
    u.uAo.value = g.ao * this.tune.ao;
    u.uAoTint.value.fromArray(g.aoTint);
    if (this.ao) u.uAoTexel.value.set(1 / this.ao.a.width, 1 / this.ao.a.height);
    const glow = this.glow.length ? g.glow * this.tune.glow : 0;
    if (glow > 0) this.bloom(u.uExposure.value, g.threshold);
    u.uGlow.value = glow / Math.max(1, this.glow.length * 0.6);
    u.tGlow.value = glow > 0 ? this.glow[0].texture : this.empty;
    u.uTexel.value.set(1 / this.target.width, 1 / this.target.height);
    u.uSharpen.value = this.sharpen;
    this.draw(this.final, null);
  }
  // One frame: the scene, its contact shadows, then anything drawn over it with its own depth (`hands`: { draw(renderer),
  // camera }, the Coach Cam's), and the last pass.
  render(scene, camera, { venue = "club", hands = null } = {}) {
    const r = this.renderer,
      post = this.prepare(camera, venue),
      u = this.final.uniforms;
    r.setRenderTarget(this.target);
    r.render(scene, camera);
    this.unsplit();
    u.uNearFar.value.set(camera.near, camera.far);
    this.occluding = !!this.ao && this.grade.ao * this.tune.ao > 0; // (no passes for no shadow)
    if (this.occluding) this.occlude(this.target.depthTexture, camera, post.ao, this.ao.a, this.ao.b);
    u.uHandsOn.value = hands ? 1 : 0;
    if (hands) {
      this.drawHands(hands);
      u.tHands.value = this.hands.texture;
      u.tHandDepth.value = this.hands.depthTexture;
      this.handNearFar.set(hands.camera.near, hands.camera.far);
      if (this.occluding) {
        this.ao.hands ||= this.ao.make();
        this.occlude(this.hands.depthTexture, hands.camera, post.ao, this.ao.hands, this.ao.b);
        u.tHandAo.value = this.ao.hands.texture;
      }
    } else u.tHands.value = u.tHandDepth.value = u.tHandAo.value = this.empty;
    this.present();
  }
  // Every program of this scene, compiled for the target it is drawn into (the warm-up).
  compile(scene, camera, venue, how) {
    const r = this.renderer;
    this.prepare(camera, venue);
    const before = r.getRenderTarget();
    r.setRenderTarget(this.target);
    try {
      return how ? how() : r.compile(scene, camera);
    } finally {
      r.setRenderTarget(before);
    }
  }
  // Capture the room and make of it the light `env` strengths are used with (`colors`: the venue's gradient ball): a PMREM target.
  // The probe's cube (with its mips) stays for the water; `position` is where it was taken, `box` the walls ({ min, max }).
  capture(scene, { position, box, size, colors }) {
    const r = this.renderer;
    this.dropRoom();
    // (caught as it comes into `raw`; the probe's own cube, whose mips and filtering spread a bad value, is made from it clean)
    const cube = (this.room = new THREE.WebGLCubeRenderTarget(size, {
        type: THREE.HalfFloatType,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
      })),
      raw = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType });
    const eye = new THREE.CubeCamera(0.1, 500, raw),
      before = r.getRenderTarget();
    eye.position.copy(position);
    eye.updateMatrixWorld(true);
    r.shadowMap.needsUpdate = true;
    eye.update(r, scene);
    {
      const clean = new THREE.Scene(),
        shape = new THREE.BoxGeometry(10, 10, 10),
        paint = new THREE.ShaderMaterial({
          side: THREE.BackSide,
          depthWrite: false,
          uniforms: { tRoom: { value: raw.texture } },
          vertexShader:
            "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: CLEAN_FRAGMENT,
        });
      paint.userData.sceneLinear = true;
      clean.add(new THREE.Mesh(shape, paint));
      new THREE.CubeCamera(0.1, 50, cube).update(r, clean);
      shape.dispose();
      paint.dispose();
      raw.dispose();
    }
    const faces = [];
    for (let face = 0; face < 6; face++) {
      const pixels = new Uint16Array(size * size * 4);
      r.readRenderTargetPixels(cube, 0, 0, size, size, pixels, face);
      faces.push(pixels);
    }
    // bring what was caught to the light the venue's `env` was chosen with
    const got = floorLight(faces, size),
      lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2],
      want = gradientLight(colors),
      level = lum(want) / Math.max(1e-3, lum(got)),
      gain = got.map((v, k) => {
        const own = want[k] / Math.max(1e-3, v);
        return Math.min(ROOM_GAIN, level + (own - level) * (1 - ROOM_TINT));
      }),
      fill = got.map((v, k) => Math.max(0, 1 - (gain[k] * v) / Math.max(1e-3, want[k]))),
      [top, mid, bottom] = colors.map((c) => ({ value: new THREE.Color(c) }));
    const room = new THREE.Scene(),
      shape = new THREE.BoxGeometry(10, 10, 10),
      paint = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: {
          tRoom: { value: cube.texture },
          uGain: { value: new THREE.Vector3(...gain) },
          uFill: { value: new THREE.Vector3(...fill) },
          uTop: top,
          uMid: mid,
          uBottom: bottom,
        },
        vertexShader:
          "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: ROOM_FRAGMENT,
        depthWrite: false,
      });
    paint.userData.sceneLinear = true;
    room.add(new THREE.Mesh(shape, paint));
    const pmrem = new THREE.PMREMGenerator(r),
      light = pmrem.fromScene(room, 0.02);
    pmrem.dispose();
    shape.dispose();
    paint.dispose();
    r.setRenderTarget(before);
    r.shadowMap.needsUpdate = true;
    this.probe.tProbe.value = cube.texture;
    this.probe.uHasProbe.value = 1;
    this.probe.uProbePos.value.copy(position);
    this.probe.uProbeMin.value.copy(box.min);
    this.probe.uProbeMax.value.copy(box.max);
    this.probed = { gain, fill, mean: got };
    return light;
  }
  // Is this environment light any good? A small sphere of plain standard material, lit by nothing else, drawn and read back.
  good(texture) {
    const r = this.renderer;
    if (!this.proof) {
      const scene = new THREE.Scene(),
        ball = new THREE.Mesh(
          new THREE.SphereGeometry(1, 20, 14),
          new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.55 }),
        ),
        camera = new THREE.OrthographicCamera(-0.9, 0.9, 0.9, -0.9, 0.1, 10);
      camera.position.set(0, 0.6, 3);
      camera.lookAt(0, 0, 0);
      scene.add(ball);
      this.proof = {
        scene,
        ball,
        camera,
        target: new THREE.WebGLRenderTarget(12, 12, { type: THREE.HalfFloatType }),
        pixels: new Uint16Array(12 * 12 * 4),
      };
    }
    const { scene, camera, target, pixels } = this.proof,
      before = r.getRenderTarget();
    scene.environment = texture;
    r.setRenderTarget(target);
    r.clear();
    r.render(scene, camera);
    r.readRenderTargetPixels(target, 0, 0, 12, 12, pixels);
    r.setRenderTarget(before);
    scene.environment = null;
    // (the corners are the background: only what the ball covers is looked at, the middle of the picture)
    return lightIsGood(pixels.subarray(12 * 4 * 3, 12 * 4 * 9));
  }
  dropRoom() {
    this.room?.dispose();
    this.room = null;
    this.probe.tProbe.value = this.noRoom.texture;
    this.probe.uHasProbe.value = 0;
  }
  dispose() {
    this.dropTargets();
    this.dropRoom();
    this.shadows.drop();
    this.noRoom.dispose();
    this.dropEffects();
    this.proof?.target.dispose();
    this.proof?.ball.geometry.dispose();
    this.proof?.ball.material.dispose();
    for (const m of [this.blur, this.first, this.down, this.up, ...this.aoPasses.values()]) m.dispose();
    this.final.dispose();
    this.quad.geometry.dispose();
    this.empty.dispose();
  }
}
