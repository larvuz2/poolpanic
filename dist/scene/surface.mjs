// The surfaces of the dressed venues (the art pass, 25 December 2026; docs/art/LOOK.md): the painted library in assets/surfaces/
// (tools/art/surfaces/) and the shading that goes with it, added to MeshStandardMaterial through onBeforeCompile like the rest of a
// venue's shader (scene/dressed.mjs, scene/harbourside.mjs).
//
// - A tiled material (`tile_<set>` in a venue's model) takes a set from the library, mapped by the box it is in (up faces by x and z,
//   walls by their own two axes, in metres, so a narrowed pool keeps its tiles' size), with its own normal and roughness.
// - Every tile is a little its own (a hash of its cell shifts its value, hue and gloss), large soft variation over it, grime in the
//   corners (the vertex colours' baked occlusion), normals that fade to roughness at a distance.
// - On the floor (flat, at deck level): the venue's design, mosaic bands round the pool or along the walls and round medallions,
//   and the wet deck round the water: darker, deeper in colour, glossier, ragged, with shallow puddles that mirror the room.
// - Everything flat-coloured (matte, satin, gloss, metal, leaf) gets a fine brushed detail from one small picture, box mapped.
//
// A venue asks for it with a `design` (scene/surface-designs.mjs, VENUE_SURFACES, keyed by the venue's asset folder):
//   sets      { modelSet: librarySet }   a tile set not named keeps the model's own picture (with the variation above)
//   untint    { modelSet: "#hex" }       the model's own tint of a set (its vertex colour), divided out; other colours on it stay
//   bands     [{ around: "pool" | [cx, cz, halfX, halfZ], from, width, set }]   d = distance outside that rectangle (negative inside);
//             set 0 or 1 of `bandSets`, or 2 for a single line of the first set's top row; a band replaces the floor's colour, its
//             joints and its gloss. At most 4.
//   bandSets  [librarySet, librarySet]   textures for the bands (the long way of the picture runs along the band)
//   strips    [{ x, z, hx, hz, colour, alpha, soft, rough }]   painted or inlaid rectangles (a lane band, a brass line, with a
//             soft edge and low alpha a worn path). At most 14.
//   decals    { file, cols, rows, list: [{ x, z, w, h, cell, rot, rough }] }   pictures laid into the floor from one atlas:
//             `w` across the screen (along z), `h` up it (along x), `rot` quarter turns, cell counted left to right, top to
//             bottom; `span` cells wide for a long picture. At most 14.
//   wet       the deck round the water, all shapes added together:
//             { boxes: "pool" | [[cx, cz, halfX, halfZ]], ellipses: [[cx, cz, rx, rz]], segments: [[x0, z0, x1, z1, radius]],
//               shore: [x, halfZ] (water at greater x), spots: [[x, z, radius]] (wetter and more puddles: ladders, blocks),
//               min, max }   the ragged band reaches between `min` and `max` metres from the water
//   floorY    [low, high] the heights counted as the floor (default [-0.06, 0.09])
//   mirror    how much the whole floor mirrors the room (a black glass dance floor)
//   lights    { cell, share, colours: [4] }   squares of the floor lit from below, breathing to the beat
import { strip } from "./trial.mjs";
import { THREE } from "./kit.mjs";
import { VENUE_SURFACES } from "./surface-designs.mjs";

export const SURFACES_BASE = new URL("../assets/surfaces/", import.meta.url).href;

const MAX_BANDS = 4,
  MAX_STRIPS = 14,
  MAX_DECALS = 14;

// (the fine detail of the flat classes: metres it covers [u, v], the normal's strength, the value's, the roughness's)
export const DETAIL = {
  matte: [0.45, 0.45, 0.06, 0.018, 0.04],
  satin: [0.6, 0.6, 0.04, 0.012, 0.05],
  gloss: [0.9, 0.9, 0.025, 0.008, 0.04],
  metal: [0.9, 0.16, 0.035, 0.02, 0.06],
  leaf: [0.4, 0.4, 0.45, 0.12, 0.1],
  cut: [0.5, 0.5, 0, 0.06, 0.05],
};

export { VENUE_SURFACES };

let manifestLoad = null;
export const loadManifest = (base = SURFACES_BASE) =>
  (manifestLoad ||= fetch(base + "manifest.json").then((r) => r.json()));

// The pictures a design needs, as { textures: { "surf_quarry_c": texture, … }, info: each set's numbers }, to be kept with the
// venue's model (the textures are freed with it). `loader` is a THREE.TextureLoader.
// Every dressed venue takes the detail picture for its flat things, whether it has a design or not.
export async function loadSurfaces(design, loader, base = SURFACES_BASE) {
  design ||= {};
  const manifest = await loadManifest(base);
  const sets = [...new Set([...Object.values(design.sets || {}), ...(design.bandSets || [])])];
  const out = {},
    jobs = [];
  const get = (key, file, { srgb = false, repeat = true, aniso = 4 } = {}) =>
    jobs.push(
      loader.loadAsync(base + file).then((t) => {
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.anisotropy = aniso;
        if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
        out[key] = t;
      }),
    );
  for (const s of sets) {
    if (!manifest.sets[s]) throw new Error("no surface set " + s);
    get(`surf_${s}_c`, s + "_c.webp", { srgb: true, aniso: 8 });
    get(`surf_${s}_n`, s + "_n.webp");
    get(`surf_${s}_r`, s + "_r.webp");
  }
  get("surf_detail", manifest.detail);
  if (design.decals)
    get("surf_decals", design.decals.file + ".webp", { srgb: true, repeat: false, aniso: 8 });
  await Promise.all(jobs);
  return { textures: out, info: manifest.sets };
}

// What one venue shares among its materials: the design's numbers as uniforms. `pool` is the basin's half sizes (the venue's, so
// a narrowed pool takes its wet deck and its bands with it).
// Where the deck is wet, worked out once for a floor into a small picture, so that a pixel reads it and does no more (26
// December 2026: looping over the shapes and making four noises for every pixel of the floor cost 2 to 4 ms a frame). Red: the
// distance to the water's shapes plus the ragged edge's noise (-2 to 6 m). Green: how wide the wet is there (its own noise, wider
// round a wet place; 0 to 4 m). Blue: the puddles' noise. Alpha: the ragged edge's noise alone, for a shore that moves.
const WET_SIZE = 512,
  WET_PAST = 4; // (the picture runs this far past the shapes: further out than any wet)
const cellHash = (x, y) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const noiseAt = (x, y) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j,
    a = u * u * (3 - 2 * u),
    b = v * v * (3 - 2 * v),
    low = cellHash(i, j) + (cellHash(i + 1, j) - cellHash(i, j)) * a,
    high = cellHash(i, j + 1) + (cellHash(i + 1, j + 1) - cellHash(i, j + 1)) * a;
  return low + (high - low) * b;
};
const step01 = (from, to, v) => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
function bakeWet(U, wet, pool) {
  const boxes = wet.boxes === "pool" ? [[0, 0, pool?.halfX ?? 0, pool?.halfZ ?? 0]] : wet.boxes || [],
    ellipses = wet.ellipses || [],
    segments = wet.segments || [],
    spots = wet.spots || [],
    ends = [
      ...boxes.map((b) => [b[0] - b[2], b[1] - b[3], b[0] + b[2], b[1] + b[3]]),
      ...ellipses.map((e) => [e[0] - e[2], e[1] - e[3], e[0] + e[2], e[1] + e[3]]),
      ...segments.map((g) => [
        Math.min(g[0], g[2]) - g[4],
        Math.min(g[1], g[3]) - g[4],
        Math.max(g[0], g[2]) + g[4],
        Math.max(g[1], g[3]) + g[4],
      ]),
    ];
  if (wet.shore) ends.push([wet.shore[0] - 2, -wet.shore[1] - 1.5, wet.shore[0] + 1, wet.shore[1] + 1.5]);
  if (!ends.length) return;
  const x0 = Math.min(...ends.map((e) => e[0])) - WET_PAST,
    z0 = Math.min(...ends.map((e) => e[1])) - WET_PAST,
    wide = Math.max(...ends.map((e) => e[2])) + WET_PAST - x0,
    deep = Math.max(...ends.map((e) => e[3])) + WET_PAST - z0,
    data = new Uint8Array(WET_SIZE * WET_SIZE * 4),
    byte = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
  const min = wet.min ?? 0.6,
    max = wet.max ?? 1.6;
  for (let j = 0, at = 0; j < WET_SIZE; j++) {
    const z = z0 + ((j + 0.5) / WET_SIZE) * deep;
    for (let i = 0; i < WET_SIZE; i++, at += 4) {
      const x = x0 + ((i + 0.5) / WET_SIZE) * wide;
      let d = 100,
        near = 0;
      for (const b of boxes) {
        const qx = Math.abs(x - b[0]) - b[2],
          qz = Math.abs(z - b[1]) - b[3];
        d = Math.min(d, Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0));
      }
      for (const e of ellipses)
        d = Math.min(d, (Math.hypot((x - e[0]) / e[2], (z - e[1]) / e[3]) - 1) * Math.min(e[2], e[3]));
      for (const g of segments) {
        const ax = g[2] - g[0],
          az = g[3] - g[1],
          px = x - g[0],
          pz = z - g[1],
          k = Math.min(1, Math.max(0, (px * ax + pz * az) / Math.max(ax * ax + az * az, 1e-4)));
        d = Math.min(d, Math.hypot(px - ax * k, pz - az * k) - g[4]);
      }
      for (const p of spots)
        near = Math.max(near, 1 - step01(0, 0.9, Math.max(0, Math.hypot(x - p[0], z - p[1]) - p[2])));
      const rag = (noiseAt(x * 1.7, z * 1.7) - 0.5) * 0.36 + (noiseAt(x * 4.2 + 4, z * 4.2 + 4) - 0.5) * 0.08;
      data[at] = byte((d + rag + 2) / 8);
      data[at + 1] = byte(
        (min + (max - min) * step01(0.2, 0.8, noiseAt(x * 0.5 + 3, z * 0.5 + 3)) + near * 0.55) / 4,
      );
      data[at + 2] = byte(
        noiseAt(x * 1.15 + 13, z * 1.15 + 13) * 0.72 + noiseAt(x * 3.1 + 2, z * 3.1 + 2) * 0.28 + near * 0.13,
      );
      data[at + 3] = byte((rag + 0.5) / 1);
    }
  }
  const map = new THREE.DataTexture(data, WET_SIZE, WET_SIZE);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  U.wetMap = map;
  U.wetRect.set(x0, z0, 1 / wide, 1 / deep);
}

// Which of the floor's bands, inlaid strips and decals are anywhere near each square of it, so that a pixel with none (most of
// the deck) is done after one look: bits 0-13 the strips, 14-17 the bands, and in the second number the decals. Made once for a
// floor, and again if the design is moved (the narrowed Community Pool).
const GRID = 20;
export function bakeMarks(U) {
  const items = [];
  const box = (x, z, hx, hz, word, bit, hole = null) => items.push({ x, z, hx, hz, word, bit, hole });
  U.bandRect.forEach((r, i) => {
    const span = U.bandSpan[i];
    if (span.y <= 0) return;
    const out = span.x + span.y;
    box(r.x, r.y, r.z + out, r.w + out, 0, 14 + i, [r.z + span.x, r.w + span.x]);
  });
  U.stripRect.forEach((r, i) => {
    const pad = U.stripFx[i].x + 0.6; // (its soft edge, its ragged one and a screen's footprint)
    if (r.z > 0) box(r.x, r.y, r.z + pad, r.w + pad, 0, i);
  });
  U.decalAt.forEach((d, i) => {
    if (d.z <= 0) return;
    const reach = Math.hypot(d.z, d.w);
    box(d.x, d.y, reach, reach, 1, i);
  });
  const marks = U.marks.fill(0);
  if (!items.length) return U.markRect.set(0, 0, 0, 0);
  const x0 = Math.min(...items.map((t) => t.x - t.hx)),
    z0 = Math.min(...items.map((t) => t.z - t.hz)),
    wide = (Math.max(...items.map((t) => t.x + t.hx)) - x0) / GRID,
    deep = (Math.max(...items.map((t) => t.z + t.hz)) - z0) / GRID;
  for (const t of items)
    for (let j = 0; j < GRID; j++)
      for (let i = 0; i < GRID; i++) {
        const ax = x0 + i * wide - t.x,
          az = z0 + j * deep - t.z,
          bx = ax + wide,
          bz = az + deep;
        if (bx < -t.hx || ax > t.hx || bz < -t.hz || az > t.hz) continue;
        // (a square wholly inside a band's ring has none of it)
        if (t.hole && ax > -t.hole[0] && bx < t.hole[0] && az > -t.hole[1] && bz < t.hole[1]) continue;
        marks[(j * GRID + i) * 2 + t.word] |= 1 << t.bit;
      }
  U.markRect.set(x0, z0, 1 / wide, 1 / deep);
}

export function surfaceUniforms(design, textures, info, pool, probe = null, time = null) {
  if (!design || !info) return null;
  const at = (around) => (around === "pool" ? [0, 0, pool?.halfX ?? 0, pool?.halfZ ?? 0] : [...around]);
  const vectors = (n, Type, ...init) => Array.from({ length: n }, () => new Type(...init));
  const wet = design.wet || null;
  const U = {
    bandRect: vectors(MAX_BANDS, THREE.Vector4),
    bandSpan: vectors(MAX_BANDS, THREE.Vector4, 0, -1, 1, 0),
    bandA: textures[`surf_${design.bandSets?.[0]}_c`] || null,
    bandAn: textures[`surf_${design.bandSets?.[0]}_n`] || null,
    bandB: textures[`surf_${design.bandSets?.[1]}_c`] || null,
    bandBn: textures[`surf_${design.bandSets?.[1]}_n`] || null,
    decals: textures.surf_decals || null,
    decalAt: vectors(MAX_DECALS, THREE.Vector4),
    decalCell: vectors(MAX_DECALS, THREE.Vector4),
    decalSpan: new Float32Array(MAX_DECALS).fill(1),
    decalGrid: new THREE.Vector2(design.decals?.cols || 1, design.decals?.rows || 1),
    stripRect: vectors(MAX_STRIPS, THREE.Vector4, 0, 0, -1, -1),
    stripColour: vectors(MAX_STRIPS, THREE.Vector4),
    stripFx: vectors(MAX_STRIPS, THREE.Vector2),
    marks: new Int32Array(GRID * GRID * 2), // (bakeMarks)
    markRect: new THREE.Vector4(),
    wetMap: null, // (bakeWet: where the deck is wet, worked out once)
    wetRect: new THREE.Vector4(0, 0, 0, 0), // (its ground: x and z of the low corner, one over its width and depth)
    wetShore: { value: new THREE.Vector3(1e4, 0, 0) }, // (x of the water's edge, its half length, how far up it reaches now)
    wetBand: { value: new THREE.Vector2(wet ? (wet.min ?? 0.6) : 0, wet ? (wet.max ?? 1.6) : 0) },
    probe,
    floorY: new THREE.Vector2(...(design.floorY || [-0.06, 0.09])),
    mirror: { value: design.mirror || 0 },
    lights: new THREE.Vector2(design.lights?.cell || 0, design.lights?.share || 0),
    lightColour: Array.from(
      { length: 4 },
      (_, i) => new THREE.Color(design.lights?.colours?.[i] ?? 0x000000),
    ),
    time: time || { value: 0 },
  };
  (design.bands || []).slice(0, MAX_BANDS).forEach((b, i) => {
    U.bandRect[i].set(...at(b.around));
    const band = info[design.bandSets[b.set === 2 ? 0 : b.set]];
    U.bandSpan[i].set(b.from, b.width, band.metres[0], b.set);
  });
  (design.decals?.list || []).slice(0, MAX_DECALS).forEach((d, i) => {
    U.decalAt[i].set(d.x, d.z, d.w / 2, d.h / 2);
    U.decalSpan[i] = d.span || 1;
    U.decalCell[i].set(
      d.cell % design.decals.cols,
      Math.floor(d.cell / design.decals.cols),
      ((d.rot || 0) * Math.PI) / 2,
      d.rough ?? 0.3,
    );
  });
  const colour = new THREE.Color();
  (design.strips || []).slice(0, MAX_STRIPS).forEach((p, i) => {
    colour.set(p.colour);
    U.stripRect[i].set(p.x, p.z, p.hx, p.hz);
    U.stripColour[i].set(colour.r, colour.g, colour.b, p.alpha ?? 1);
    U.stripFx[i].set(p.soft ?? 0.01, p.rough ?? -1);
  });
  if (wet) bakeWet(U, wet, pool);
  bakeMarks(U);
  if (wet?.shore) U.wetShore.value.set(wet.shore[0], wet.shore[1], 0);
  return U;
}

const HEAD_VERTEX = `
varying vec3 vSurfP;
varying vec3 vSurfN;
varying vec3 vSurfW;
uniform mat4 uSurfFrame;`;

const HEAD = (o) => `
varying vec3 vSurfP;
varying vec3 vSurfN;
varying vec3 vSurfW;
float surfHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 surfHash3(vec2 p) {
  return fract(sin(vec3(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)), dot(p, vec2(419.2, 371.9)))) * 43758.5453);
}
float surfNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(surfHash(i), surfHash(i + vec2(1, 0)), f.x), mix(surfHash(i + vec2(0, 1)), surfHash(i + vec2(1, 1)), f.x), f.y);
}
${o.set ? "uniform sampler2D uSurfC;\nuniform sampler2D uSurfNm;\nuniform sampler2D uSurfR;\nuniform vec2 uSurfMetres;\nuniform vec2 uSurfGrid;\nuniform vec3 uSurfVar;\nuniform vec3 uSurfBase;" : ""}
${o.detail ? "uniform sampler2D uDetail;\nuniform vec4 uDetailScale;\nuniform float uDetailRough;" : ""}
${
  o.floor
    ? `uniform vec4 uBandRect[${MAX_BANDS}];
uniform vec4 uBandSpan[${MAX_BANDS}];
uniform sampler2D uBandA;
uniform sampler2D uBandAn;
uniform sampler2D uBandB;
uniform sampler2D uBandBn;
uniform vec4 uStripRect[${MAX_STRIPS}];
uniform vec4 uStripColour[${MAX_STRIPS}];
uniform vec2 uStripFx[${MAX_STRIPS}];
uniform ivec4 uMarks[${(GRID * GRID) / 2}];
uniform vec4 uMarkRect;
uniform sampler2D uWetMap;
uniform vec4 uWetRect;
uniform vec3 uWetShore;
uniform vec2 uWetBand;
uniform vec2 uFloorY;
uniform float uFloorMirror;
uniform vec2 uFloorLights;
uniform vec3 uLightColour[4];
uniform float uSurfTime;
uniform samplerCube tProbe;
uniform float uHasProbe;
uniform vec3 uProbePos, uProbeMin, uProbeMax;
${o.decals ? `uniform sampler2D uDecals;\nuniform vec4 uDecalAt[${MAX_DECALS}];\nuniform vec4 uDecalCell[${MAX_DECALS}];\nuniform float uDecalSpan[${MAX_DECALS}];\nuniform vec2 uDecalGrid;` : ""}`
    : ""
}`;

// (after the colour: the surface itself, its variation, the floor's design and the wet; leaves surfN in tangent space, surfT and
// surfB its axes in the venue's frame, surfRough and surfPuddle for the chunks further down)
const BODY = (o) => `
vec3 surfNw = normalize(vSurfN) * (gl_FrontFacing ? 1.0 : -1.0);
vec3 surfAbs = abs(surfNw);
vec3 surfP = vSurfP;
vec3 surfDx = dFdx(surfP), surfDy = dFdy(surfP);
vec3 surfT, surfB;
vec2 surfUv, surfUvx, surfUvy;
if (surfAbs.y >= max(surfAbs.x, surfAbs.z)) {
  surfT = vec3(1.0, 0.0, 0.0); surfB = vec3(0.0, 0.0, -1.0);
} else if (surfAbs.x >= surfAbs.z) {
  surfT = vec3(0.0, 0.0, surfNw.x > 0.0 ? -1.0 : 1.0); surfB = vec3(0.0, 1.0, 0.0);
} else {
  surfT = vec3(surfNw.z > 0.0 ? 1.0 : -1.0, 0.0, 0.0); surfB = vec3(0.0, 1.0, 0.0);
}
surfUv = vec2(dot(surfP, surfT), dot(surfP, surfB));
surfUvx = vec2(dot(surfDx, surfT), dot(surfDx, surfB));
surfUvy = vec2(dot(surfDy, surfT), dot(surfDy, surfB));
vec3 surfN = vec3(0.0, 0.0, 1.0);
float surfRough = -1.0; // (the set's own; else the material's)
float surfAdd = 0.0;    // (the detail's on top)
float surfPuddle = 0.0;
float surfWet = 0.0;
float surfAo = 1.0;
#ifdef USE_COLOR_ALPHA
  surfAo = vColor.a;
#endif
${
  o.set
    ? `{
  vec2 uv = surfUv / uSurfMetres;
  vec2 gx = surfUvx / uSurfMetres, gy = surfUvy / uSurfMetres;
  vec3 c = textureGrad(uSurfC, uv, gx, gy).rgb;
  surfN = ${o.nonormal ? "vec3(0.0, 0.0, 1.0)" : "textureGrad(uSurfNm, uv, gx, gy).xyz * 2.0 - 1.0"};
  surfRough = textureGrad(uSurfR, uv, gx, gy).g;
  // its own tile: value, hue and gloss by the cell's hash
  vec2 cell = floor(uv * uSurfGrid);
  vec3 h = surfHash3(mod(cell, 97.0) + 0.5);
  float own = step(0.5, uSurfGrid.x + uSurfGrid.y);
  c *= 1.0 + (h.x - 0.5) * 2.0 * uSurfVar.x * own;
  c *= 1.0 + vec3(1.0, 0.1, -1.0) * (h.y - 0.5) * 2.0 * uSurfVar.y * own;
  surfRough *= 1.0 + (h.z - 0.5) * 2.0 * uSurfVar.z * own;
  diffuseColor.rgb /= uSurfBase;
  diffuseColor.rgb *= c;
}`
    : ""
}
${
  o.detail
    ? `{
  vec2 uv = surfUv / uDetailScale.xy;
  vec2 gx = surfUvx / uDetailScale.xy, gy = surfUvy / uDetailScale.xy;
  vec3 d = textureGrad(uDetail, uv, gx, gy).xyz - 0.5;
  float soft = ${lite ? "0.0" : "textureGrad(uDetail, uv * 0.19 + 0.37, gx * 0.19, gy * 0.19).b - 0.5"};
  diffuseColor.rgb *= 1.0 + (d.z * 1.6 + soft * 3.0) * uDetailScale.w;
  surfN = normalize(vec3(d.xy * uDetailScale.z * 2.0, 1.0));
  surfAdd = -(d.z + soft) * uDetailRough * 3.0;
}`
    : ""
}
// large soft variation, so no set shows its repeat: in value, hardly in hue, never with an edge (a lighter, sun-bleached patch
// here and a slightly duller one there)
{
  vec2 q = surfP.xz + surfP.y * vec2(0.7, 0.4);
  float big = surfNoise(q * 0.19) * 0.65 + surfNoise(q * 0.47 + 9.0) * 0.35;
  diffuseColor.rgb *= mix(vec3(0.945, 0.944, 0.942), vec3(1.055, 1.054, 1.05), smoothstep(0.2, 0.8, big));
}
// grime where the baked occlusion says the corners are
diffuseColor.rgb *= mix(vec3(0.8, 0.72, 0.62), vec3(1.0), smoothstep(0.25, 0.95, surfAo));
${
  o.floor
    ? `float surfFloor = step(0.9, surfNw.y) * step(uFloorY.x, surfP.y) * step(surfP.y, uFloorY.y);
if (surfFloor > 0.5) {
  ivec2 surfMark = ivec2(0); // (bakeMarks: what of the design is near here; nothing, for most of the deck)
  {
    ivec2 cell = ivec2(floor((surfP.xz - uMarkRect.xy) * uMarkRect.zw));
    if (cell.x >= 0 && cell.y >= 0 && cell.x < ${GRID} && cell.y < ${GRID}) {
      int n = cell.y * ${GRID} + cell.x;
      ivec4 pair = uMarks[n / 2];
      surfMark = (n & 1) == 0 ? pair.xy : pair.zw;
    }
  }
  ${
    o.nodecals
      ? ""
      : `// the mosaic bands
  if ((surfMark.x >> 14) != 0) for (int i = 0; i < ${MAX_BANDS}; i++) {
    if (((surfMark.x >> (14 + i)) & 1) == 0) continue;
    vec4 rect = uBandRect[i], span = uBandSpan[i];
    vec2 q = abs(surfP.xz - rect.xy) - rect.zw;
    float d = max(q.x, q.y); // (square corners)
    float t = (d - span.x) / span.y;
    if (span.y <= 0.0 || t < 0.0 || t >= 1.0) continue;
    bool sideX = q.x > q.y;
    float along = sideX ? surfP.z : surfP.x;
    float out_ = sideX ? sign(surfP.x - rect.x) : sign(surfP.z - rect.y);
    vec2 uv = vec2(along / span.z, t);
    vec2 gx = vec2((sideX ? surfDx.z : surfDx.x) / span.z, (sideX ? surfDx.x : surfDx.z) * out_ / span.y);
    vec2 gy = vec2((sideX ? surfDy.z : surfDy.x) / span.z, (sideX ? surfDy.x : surfDy.z) * out_ / span.y);
    vec3 c;
    vec3 n;
    if (span.w > 1.5) uv.y = 1.0 - t / 6.0;
    if (span.w > 1.5) { gx.y /= 6.0; gy.y /= 6.0; }
    if (span.w < 0.5 || span.w > 1.5) {
      c = textureGrad(uBandA, uv, gx, gy).rgb;
      n = textureGrad(uBandAn, uv, gx, gy).xyz * 2.0 - 1.0;
    } else {
      c = textureGrad(uBandB, uv, gx, gy).rgb;
      n = textureGrad(uBandBn, uv, gx, gy).xyz * 2.0 - 1.0;
    }
    // (tangent along the band, the other axis outward)
    surfT = sideX ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
    surfB = sideX ? vec3(out_, 0.0, 0.0) : vec3(0.0, 0.0, out_);
    surfN = n;
    float luma = dot(c, vec3(0.3, 0.6, 0.1));
    surfRough = mix(0.34, 0.24, luma);
    float grime = 0.94 + 0.12 * surfNoise(surfP.xz * 2.1);
    diffuseColor.rgb = c * grime * mix(vec3(0.82, 0.76, 0.68), vec3(1.0), smoothstep(0.25, 0.95, surfAo));
    // a dark joint each side of the band
    float edge = min(t, 1.0 - t) * span.y;
    diffuseColor.rgb *= mix(0.55, 1.0, smoothstep(0.004, 0.022, edge));
  }
  // inlaid strips: lane bands, brass lines, worn paths
  if ((surfMark.x & 16383) != 0) for (int i = 0; i < ${MAX_STRIPS}; i++) {
    if (((surfMark.x >> i) & 1) == 0) continue;
    vec4 rect = uStripRect[i];
    if (rect.z <= 0.0) continue;
    vec2 q = abs(surfP.xz - rect.xy) - rect.zw;
    float soft = max(uStripFx[i].x, fwidth(surfP.x) + 0.002);
    float ragged = uStripFx[i].x > 0.05 ? (surfNoise(surfP.xz * 2.3) - 0.5) * uStripFx[i].x : 0.0;
    float k = (1.0 - smoothstep(-soft, soft, max(q.x, q.y) + ragged)) * uStripColour[i].a;
    if (k <= 0.0) continue;
    vec3 c = uStripColour[i].rgb * (0.9 + 0.2 * surfNoise(surfP.xz * 3.1 + 5.0));
    diffuseColor.rgb = mix(diffuseColor.rgb, c * mix(vec3(0.82, 0.76, 0.68), vec3(1.0), smoothstep(0.25, 0.95, surfAo)), k);
    if (uStripFx[i].y >= 0.0) {
      surfRough = mix(surfRough < 0.0 ? 0.6 : surfRough, uStripFx[i].y, k);
      surfN = mix(surfN, vec3(0.0, 0.0, 1.0), k);
    }
  }
  `
  }
  ${o.paint || ""}
  ${
    o.decals
      ? `if (surfMark.y != 0) for (int i = 0; i < ${MAX_DECALS}; i++) {
    if (((surfMark.y >> i) & 1) == 0) continue;
    vec4 at = uDecalAt[i];
    if (at.z <= 0.0) continue;
    vec4 cell = uDecalCell[i];
    float cs = cos(cell.z), sn = sin(cell.z);
    vec2 rel = surfP.xz - at.xy;
    // (across the screen is +z, up it +x)
    vec2 q = vec2(cs * rel.y - sn * rel.x, sn * rel.y + cs * rel.x) / at.zw;
    if (abs(q.x) >= 1.0 || abs(q.y) >= 1.0) continue;
    vec2 uv = q * 0.5 + 0.5;
    vec2 atlas = vec2((cell.x + uv.x * uDecalSpan[i]) / uDecalGrid.x, 1.0 - (cell.y + 1.0 - uv.y) / uDecalGrid.y);
    vec2 gx = vec2(cs * surfDx.z - sn * surfDx.x, sn * surfDx.z + cs * surfDx.x) / at.zw * 0.5 / uDecalGrid * vec2(uDecalSpan[i], 1.0);
    vec2 gy = vec2(cs * surfDy.z - sn * surfDy.x, sn * surfDy.z + cs * surfDy.x) / at.zw * 0.5 / uDecalGrid * vec2(uDecalSpan[i], 1.0);
    vec4 c = textureGrad(uDecals, atlas, gx, gy);
    float k = c.a;
    float shade = 0.92 + 0.16 * surfNoise(surfP.xz * 2.6 + 11.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, c.rgb * shade * mix(vec3(0.82, 0.76, 0.68), vec3(1.0), smoothstep(0.25, 0.95, surfAo)), k);
    surfRough = mix(surfRough < 0.0 ? 0.6 : surfRough, cell.w, k);
    surfN = mix(surfN, vec3(0.0, 0.0, 1.0), k * 0.6);
  }`
      : ""
  }
}
// The wet deck round the water: a darker, glossy, ragged band, and shallow puddles in it that mirror the room, a soft bright rim
// at their edge (the game's own wet spots, scene/wet-view.mjs, stay bluer, brighter and ringed).
// (a pixel off the wet's picture, or past the furthest the wet can reach, is left at once)
if (${o.nowet ? "false && " : ""}surfFloor > 0.5 && uWetBand.y > 0.0) {
  vec2 at = (surfP.xz - uWetRect.xy) * uWetRect.zw;
  if (at.x >= 0.0 && at.x <= 1.0 && at.y >= 0.0 && at.y <= 1.0) {
    vec4 w = textureLod(uWetMap, at, 0.0);
    float dr = w.r * 8.0 - 2.0;
    // a shore: the sand the water has just left, darker the nearer the edge, moving with the water's reach
    if (abs(surfP.z) < uWetShore.y + 1.5) dr = min(dr, uWetShore.x - surfP.x - uWetShore.z + w.a - 0.5);
    float width = w.g * 4.0;
    if (dr < width * 1.05 + 0.2) {
      surfWet = 1.0 - smoothstep(width - 0.18, width + 0.18, dr);
      surfPuddle = smoothstep(0.58, 0.74, w.b) * (1.0 - smoothstep(width * 0.75, width * 1.05, dr));
    }
  }
  float wet = max(surfWet, surfPuddle);
  float l = dot(diffuseColor.rgb, vec3(0.25, 0.65, 0.1));
  diffuseColor.rgb = mix(vec3(l), diffuseColor.rgb, 1.0 + 0.05 * wet) * (1.0 - 0.46 * wet - 0.16 * surfPuddle);
}`
    : ""
}`;

// The mirror in the wet: the room's probe (else a soft sky) reflected off the flat water film, its box put right so windows and
// lamps stand where they are; stronger at a grazing angle and most in the puddles. The sun is left to the material's own light.
const MIRROR = `
float surfGlass = step(0.9, surfNw.y) * step(uFloorY.x, surfP.y) * step(surfP.y, uFloorY.y) * uFloorMirror;
if (surfWet + surfPuddle + surfGlass > 0.001) {
  vec3 V = normalize(cameraPosition - vSurfW);
  vec3 up = normalize(vec3((surfNoise(surfP.xz * 2.4 + 1.0) - 0.5) * 0.06, 1.0, (surfNoise(surfP.xz * 2.4 + 8.0) - 0.5) * 0.06));
  vec3 R = reflect(-V, up);
  vec3 seen = mix(vec3(0.55, 0.66, 0.82), vec3(0.95, 0.93, 0.88), smoothstep(0.1, 0.9, R.y));
  if (uHasProbe > 0.5) {
    vec3 inv = 1.0 / (R + vec3(1e-4));
    vec3 reach = max((uProbeMax - vSurfW) * inv, (uProbeMin - vSurfW) * inv);
    float hit = max(min(min(reach.x, reach.y), reach.z), 0.0);
    seen = min(textureCube(tProbe, vSurfW + R * hit - uProbePos, 0.6).rgb, vec3(2.2));
  }
  float fresnel = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
  float glaze = max(surfWet * (1.0 - surfPuddle) * (0.025 + 0.22 * fresnel), surfPuddle * (0.1 + 0.42 * fresnel));
  glaze = max(glaze, surfGlass * (0.4 + 0.6 * fresnel));
  // wet floor is never lighter than the floor round it (a pale patch reads as paint, not water): the mirror is capped by the
  // darkened floor's own light; only the room's very bright things (windows, lamps) glint in the puddles. A black glass floor
  // mirrors without the cap.
  vec3 under_ = outgoingLight;
  // (in a patch of sun the floor's own light drowns what the wet would mirror: without this the sunlit wet edge by a pool went a
  // pale lilac, the sky's colour laid over it)
  glaze *= 1.0 - 0.85 * smoothstep(0.12, 0.5, dot(under_, vec3(0.3, 0.6, 0.1))) * (1.0 - step(0.001, surfGlass));
  outgoingLight = mix(outgoingLight, seen, glaze);
  outgoingLight = mix(min(outgoingLight, under_ * 1.22 + 0.008), outgoingLight, step(0.001, surfGlass));
  float bright = smoothstep(1.2, 2.0, dot(seen, vec3(0.3, 0.6, 0.1)));
  outgoingLight += seen * bright * surfPuddle * 0.08;
}
// squares lit from below (a dance floor): their own colour, a soft middle, breathing to the beat in waves across the floor
if (uFloorLights.x > 0.0 && surfNw.y > 0.9 && surfP.y > uFloorY.x && surfP.y < uFloorY.y) {
  vec2 at = surfP.xz / uFloorLights.x;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
    vec2 cell = floor(at) + vec2(i, j);
    // (every other column, each column's lit tiles shifted by its own row: one in four, none touching another)
    vec2 two = floor(cell * 0.5);
    if (mod(cell.x, 2.0) > 0.5 || mod(cell.y + two.x, 2.0) > 0.5) continue;
    vec3 h = surfHash3(mod(cell, 61.0) + 3.7);
    if (h.x >= uFloorLights.y) continue;
    vec2 f = at - cell - 0.5;
    float out_ = length(max(abs(f) - 0.4, 0.0));
    float soft = (1.0 - smoothstep(0.0, 0.07, out_)) * (1.0 - 0.6 * length(f)) + 0.2 * exp(-out_ * 5.5) * (1.0 - smoothstep(0.3, 0.55, out_));
    float beat = 0.55 + 0.45 * pow(0.5 + 0.5 * cos(uSurfTime * 12.57 + step(0.5, h.z) * 3.14159), 4.0);
    float wave = 0.75 + 0.25 * sin(uSurfTime * 1.7 + cell.x * 0.7 + cell.y * 0.4);
    outgoingLight += uLightColour[int(mod(two.x + 2.0 * floor((cell.y + two.x) * 0.5) + step(0.7, h.y), 4.0))] * soft * beat * wave * 0.55;
  }
}`;

// (the sky in a wet floor's own shine would lift it paler than the dry floor beside it)
const WET_SPECULAR = `
reflectedLight.indirectSpecular *= 1.0 - 0.95 * max(surfWet, surfPuddle);
reflectedLight.directSpecular *= 1.0 - 0.95 * max(surfWet, surfPuddle);`;

const ROUGH = `
if (surfRough >= 0.0) roughnessFactor = surfRough;
roughnessFactor = clamp(roughnessFactor + surfAdd, 0.04, 1.0);
roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.42, surfWet);
roughnessFactor = mix(roughnessFactor, 0.07, surfPuddle);`;

// (the normal map's tilt laid on the geometry's normal; at a distance the tilt fades and the surface goes rougher, so nothing
// shimmers)
const NORMAL = `
{
  float foot = max(length(surfUvx), length(surfUvy));
  float far = smoothstep(0.012, 0.06, foot);
  vec2 tilt = surfN.xy * (1.0 - 0.55 * far) * (1.0 - 0.94 * surfPuddle);
  normal = normalize(normal + (viewMatrix * vec4(surfT * tilt.x + surfB * tilt.y, 0.0)).xyz);
  vec3 nx = dFdx(normal), ny = dFdy(normal);
  roughnessFactor = sqrt(clamp(roughnessFactor * roughnessFactor + min(0.25 * (dot(nx, nx) + dot(ny, ny)), 0.16), 0.0016, 1.0));
}`;

// Adds the surface to a venue material's shader (called at the end of its onBeforeCompile).
//   set      { c, n, r, info }     a library set for this material
//   detail   [u, v, normal, value, rough] (DETAIL) for a flat-coloured class
//   U        surfaceUniforms(), for the floor's design and the wet; null for none
//   texture  the detail picture
//   frame    a uniform holding the venue's own frame (the cruise ship's), else the world's
//   paint    GLSL laid on the floor after the design and before the wet (the model's painted words)
// (surf=lite, a trial's switch: the detail's second, broad read is dropped: scene.mjs, tuning.mjs)
let lite = false;
export const liteSurface = (on) => (lite = !!on);

export function surfaceShader(
  shader,
  { set = null, detail = null, U = null, texture = null, frame = null, paint = "" },
) {
  if (strip.surf) set = detail = null; // (a trial: trial.mjs)
  const o = {
    set: !!set,
    detail: !!detail && !!texture,
    floor: !!U,
    decals: !!U?.decals && !strip.decals,
    nodecals: strip.decals,
    nowet: strip.wet,
    nonormal: strip.normal,
    paint,
  };
  if (set) {
    shader.uniforms.uSurfC = { value: set.c };
    shader.uniforms.uSurfNm = { value: set.n };
    shader.uniforms.uSurfR = { value: set.r };
    shader.uniforms.uSurfMetres = { value: new THREE.Vector2(...set.info.metres) };
    shader.uniforms.uSurfGrid = {
      value: new THREE.Vector2(set.info.grid[0] || 0, set.info.grid[1] || 0),
    };
    shader.uniforms.uSurfVar = { value: new THREE.Vector3(...set.info.var) };
    shader.uniforms.uSurfBase = { value: new THREE.Color(set.untint || 0xffffff) };
  }
  if (o.detail) {
    shader.uniforms.uDetail = { value: texture };
    shader.uniforms.uDetailScale = { value: new THREE.Vector4(detail[0], detail[1], detail[2], detail[3]) };
    shader.uniforms.uDetailRough = { value: detail[4] };
  }
  if (U) {
    const p = U.probe;
    Object.assign(shader.uniforms, {
      uBandRect: { value: U.bandRect },
      uBandSpan: { value: U.bandSpan },
      uBandA: { value: U.bandA },
      uBandAn: { value: U.bandAn },
      uBandB: { value: U.bandB },
      uBandBn: { value: U.bandBn },
      uStripRect: { value: U.stripRect },
      uStripColour: { value: U.stripColour },
      uStripFx: { value: U.stripFx },
      uMarks: { value: U.marks },
      uMarkRect: { value: U.markRect },
      uWetMap: { value: U.wetMap },
      uWetRect: { value: U.wetRect },
      uWetShore: U.wetShore,
      uWetBand: U.wetBand,
      uFloorY: { value: U.floorY },
      uFloorMirror: U.mirror,
      uFloorLights: { value: U.lights },
      uLightColour: { value: U.lightColour },
      uSurfTime: U.time,
      // (the picture pipeline's own uniforms: its probe arrives at the warm-up)
      tProbe: p?.tProbe || { value: null },
      uHasProbe: p?.uHasProbe || { value: 0 },
      uProbePos: p?.uProbePos || { value: new THREE.Vector3(0, 3, 0) },
      uProbeMin: p?.uProbeMin || { value: new THREE.Vector3(-20, -1, -20) },
      uProbeMax: p?.uProbeMax || { value: new THREE.Vector3(20, 10, 20) },
    });
    if (U.decals)
      Object.assign(shader.uniforms, {
        uDecals: { value: U.decals },
        uDecalAt: { value: U.decalAt },
        uDecalCell: { value: U.decalCell },
        uDecalGrid: { value: U.decalGrid },
        uDecalSpan: { value: U.decalSpan },
      });
  }
  shader.uniforms.uSurfFrame = frame || { value: new THREE.Matrix4() };
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>" + HEAD_VERTEX)
    .replace(
      "#include <project_vertex>",
      `#include <project_vertex>
  vec4 surfWorld = vec4(transformed, 1.0);
  vec3 surfNormal = objectNormal;
  #ifdef USE_INSTANCING
    surfWorld = instanceMatrix * surfWorld;
    surfNormal = mat3(instanceMatrix) * surfNormal;
  #endif
  vSurfP = (uSurfFrame * modelMatrix * surfWorld).xyz;
  vSurfW = (modelMatrix * surfWorld).xyz;
  vSurfN = mat3(uSurfFrame * modelMatrix) * surfNormal;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>" + HEAD(o))
    .replace("#include <color_fragment>", "#include <color_fragment>\n" + BODY(o))
    .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n" + ROUGH)
    .replace(
      "#include <normal_fragment_maps>",
      "#include <normal_fragment_maps>\n" + (strip.normal ? "" : NORMAL),
    )
    .replace(
      "#include <lights_fragment_end>",
      // (the sun's own mirror image on a wet or glazed floor is held back: it burnt a white patch into the deck; the room's reflections stay)
      "#include <lights_fragment_end>\nreflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(0.55));" +
        (o.floor ? WET_SPECULAR : ""),
    )
    .replace(
      "#include <opaque_fragment>",
      (o.floor && !strip.wet ? MIRROR : "") + "\n#include <opaque_fragment>",
    );
}
// (the program's name: materials of one variant share one program)
export const surfaceKey = ({ set, detail, U }) =>
  (set ? "s" : "") + (detail ? "d" : "") + (U ? "f" + (U.decals ? "m" : "") : "");
