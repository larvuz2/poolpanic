// The Wave Pool (17 October 2026): a retro-tropical surf park at the height of the day. A beach of golden sand runs down into the
// pool along the near side; the water is clear turquoise over the sand, a mosaic of aqua tiles further out and deep blue against
// the wave house, which fills the far side: a white stucco surf temple with five arched wave chambers at the waterline (the machine
// pushes every wave out of them, and they surge as it does), a terrace with a railing, a great painted mural of a curling wave
// above it, the WAVE POOL sign on its roof between two red-and-white lighthouse towers whose beacons turn and flash when a monster
// wave is coming, flags, and an LED board that says what the machine is doing. The waves themselves are the simulation's
// (waves.mjs): the water's surface is moved, every frame, by the crests the simulation has in the pool, so what is drawn is what
// hits the bathers; it shoals, steepens, breaks into white water and runs up the sand, and the bathers ride it (wave-view.mjs).
//
// Round it: a deck of cream coral stone, the lifeguard tower on the sand (a Tripo model with a life ring), beach umbrellas and deck
// chairs, towels, a sand castle and beach balls, the tube hut by the beach corner (its tubes are the ones the coach can hand out),
// the Surf Shack with surfboards (the dog treats are its), a surfboard rack by the gate, white stucco walls with coral caps and a
// surf gate, palms, and outside the walls the tropics. Pictures and models generated for it are in assets/wave and assets/props.
//
// Nothing here moves the simulation.
import { placeFill, placeRim } from "./effects.mjs";
import { THREE, COLORS, fetchPicture, letterPlate } from "./kit.mjs";
import { WAVE, depthAt, floorAt, surfaceAt, waveBoard } from "../waves.mjs";
import { grassTexture, plasterTexture } from "./textures.mjs";
import { rngOf, garland, wind } from "./geom.mjs";
import { createWater, addCaustics } from "./water.mjs";
import { swayPalm, finishPalms } from "./lagoon.mjs";
import {
  station,
  stationHit,
  rescueStations,
  sanitationCorner,
  fishNetHook,
  flashlightHolder,
  fuseBox,
  woodMaterial,
} from "./props.mjs";
import { kioskTreats } from "./resort.mjs";
import { tubeObject } from "./river-view.mjs";
import { propModel } from "./prop-models.mjs";
import { syncLostTubes, starShape } from "./wave-view.mjs";
import { FOAM_LACE_GLSL } from "./foam.mjs";
import { waveClubReady, buildWaveClub } from "./waveclub.mjs";

const TAU = Math.PI * 2;
const W = WAVE.water; // the water's surface at rest
const SAND_EDGE = -10.6; // where the sand meets the deck on the near side
const FAR = WAVE.halfX + 0.3; // the wave house's wall above the water
const ENDZ = WAVE.halfZ; // the pool's ends
const CORAL = 0xe2574a,
  CREAM = 0xfff1d8,
  STUCCO = 0xfaf3e6,
  TEAL = 0x1f9aa0,
  SEAFOAM = 0x8fd8c8,
  TEAK = 0xb57a43,
  SUN = 0xffc93c;
// The five wave chambers along the far wall (their middles along z) and how wide each is.
export const CHAMBERS = [-7.2, -3.6, 0, 3.6, 7.2];
const CHAMBER_W = 2.5;

export function buildWave(w, venue) {
  // (the surf park dressed for real once its model is in: scene/waveclub.mjs; the classic one till then, and with ?nomodels)
  if (waveClubReady()) return buildWaveClub(w, venue);
  const ctx = waveContext(w, venue);
  ground(ctx);
  deck(ctx);
  bed(ctx);
  basinWalls(ctx);
  water(ctx);
  waveHouse(ctx);
  walls(ctx);
  surfFacilities(ctx);
  outside(ctx);
  finishPalms(ctx);
  pickVolume(ctx);
  waveLife(w);
}

// The bather facilities are shared with the ocean beach. Its piers replace the park walls.
export function surfFacilities(ctx) {
  const { w, venue } = ctx;
  gate(ctx);
  beach(ctx);
  tubeHut(ctx);
  surfShack(ctx);
  surfRack(ctx);
  for (const f of venue.furniture) {
    if (f.kind === "palm") swayPalm(ctx, f.x, f.z, 4.9, f.x * 1.7 + f.z);
    if (f.kind === "umbrella") umbrella(ctx, f.x, f.z);
    if (f.kind === "deck-chair") deckChair(ctx, f.x, f.z, f.angle || 0);
    if (f.kind === "lifeguard-tower") lifeguardTower(ctx, f.x, f.z);
  }
  station(w, "chlorine", venue.stations.chlorine, COLORS.yellow, "WATER CARE", -Math.PI / 2);
  station(w, "relief", venue.stations.relief, 0xddf3d7, "EYE CARE", Math.PI);
  sanitationCorner(w, venue);
  rescueStations(w, venue);
  fishNetHook(w, venue.fixtures.fishNet);
  flashlightHolder(w, venue.fixtures.flashlight);
  fuseBox(w, venue.fixtures.fuseBox);
  kioskTreats(w, venue.fixtures.treats);
}

// What every build of the Wave Pool starts with: the group of what moves, the pool's uniforms, the scene's context.
export function waveContext(w, venue) {
  const live = new THREE.Group();
  live.name = "wave-live";
  w.scene.add(live);
  w.liveProps.push(live);
  w.poolUniforms = { uTime: { value: 0 }, uCaustic: { value: 1 } };
  return { w, venue, live, rand: rngOf(97), fronds: [] };
}

// Live: the lost tubes riding in, and spray along a crest the moment it breaks (app.mjs calls `waveBreak` on the event).
export function waveLife(w, spray = null) {
  w.lostTubes = new Map();
  starShape(w);
  w.updaters.push((time, dt, world, sim) => syncLostTubes(w, sim, time));
  w.waveBreak =
    spray ||
    ((e) => {
      const big = e.kind === "monster" ? 2.2 : e.kind === "big" ? 1.5 : 1;
      for (let z = -ENDZ + 0.8; z <= ENDZ - 0.8; z += 1.5 / big)
        w.splash(
          e.x - 0.25,
          W + (e.a || 0.3) * 0.8,
          z + (Math.random() - 0.5) * 0.8,
          Math.round(2 * big),
          true,
          0xf0ffff,
        );
    });
}

// ---- pictures ------------------------------------------------------------------------------------------------------------

// A picture from assets/wave: `apply(texture)` is called at once with a plain stand-in of `color`, and again with a fresh texture of
// the picture once it has loaded (a fresh one: an uploaded texture keeps its first size), so the scene never waits on it and a
// headless build keeps the stand-in. One request per file.
const pictures = new Map();
export function photo(w, file, color, apply, { repeat = [1, 1], wrap = THREE.RepeatWrapping } = {}) {
  const dress = (t) => {
    t.wrapS = t.wrapT = wrap;
    t.repeat.set(...repeat);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    w.textures.push(t);
    return t;
  };
  apply(dress(standIn(color)));
  if (typeof Image !== "function") return;
  if (!pictures.has(file))
    pictures.set(
      file,
      fetchPicture(new URL("../assets/wave/" + file, import.meta.url).href).catch((error) => {
        console.warn("The picture " + file + " did not load; its stand-in stays.", error);
        pictures.delete(file);
        return null;
      }),
    );
  const scene = w.scene;
  pictures.get(file).then((image) => {
    if (!image || w.scene !== scene) return; // (a world built again since: not for it)
    const t = new THREE.Texture(image);
    t.needsUpdate = true;
    apply(dress(t));
  });
}
// A flat stand-in texture of one colour (until the picture comes).
function standIn(color) {
  const c = new THREE.Color(color);
  const t = new THREE.DataTexture(
    new Uint8Array([Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255), 255]),
    1,
    1,
  );
  t.needsUpdate = true;
  return t;
}

// ---- ground, deck, sand and the basin ------------------------------------------------------------------------------------

// The tropics outside the walls: grass, with a hole where the room is.
function ground(ctx) {
  const { w, venue } = ctx,
    room = venue.room,
    tex = grassTexture({ base: "#5f9a45", seed: 9 });
  tex.repeat.set(1 / 3, 1 / 3);
  w.textures.push(tex);
  const shape = rect(-160, -160, 160, 160);
  shape.holes.push(rect(room.minX, room.minZ, room.maxX, room.maxZ));
  const m = flat(shape, new THREE.MeshStandardMaterial({ map: tex, color: 0xc8e2a0, roughness: 1 }));
  m.position.y = -0.03;
  w.scene.add(m);
}
// A rectangle as a shape in the ground plane (the shape's y is the world's -z: `flat` turns it down).
function rect(x0, z0, x1, z1) {
  const s = new THREE.Shape();
  s.moveTo(x0, -z0);
  s.lineTo(x1, -z0);
  s.lineTo(x1, -z1);
  s.lineTo(x0, -z1);
  s.closePath();
  return s;
}
function flat(shape, material) {
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position,
    uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i), pos.getZ(i));
  const m = new THREE.Mesh(geo, material);
  m.receiveShadow = true;
  return m;
}

// The deck: cream coral stone (assets/wave/coral-stone.jpg) everywhere but the sand and the water.
function deck(ctx) {
  const { w, venue } = ctx,
    room = venue.room;
  const material = new THREE.MeshStandardMaterial({ roughness: 0.86, color: 0xffffff });
  photo(w, "coral-stone.jpg", "#ecdcbf", (t) => (material.map = t), { repeat: [1 / 2.4, 1 / 2.0] });
  const shape = rect(room.minX, room.minZ, room.maxX, room.maxZ);
  shape.holes.push(rect(SAND_EDGE, -ENDZ - 0.35, FAR, ENDZ + 0.35));
  const top = flat(shape, material);
  top.position.y = -0.012;
  w.scene.add(top);
  w.deckTop = top;
  // A teak boardwalk edge between the sand and the stone, and the coping round the pool's two ends.
  const teak = woodMaterial(w, "#b9824a", 21);
  w.box(0.42, 0.08, ENDZ * 2 + 0.7, teak, SAND_EDGE - 0.21, 0.03, 0, 0.02);
  for (const s of [-1, 1]) {
    w.box(FAR - SAND_EDGE, 0.1, 0.4, 0xf3ead8, (FAR + SAND_EDGE) / 2, 0.04, s * (ENDZ + 0.17), 0.04);
    // A coral line on the coping, a hint of the beach club's stripes.
    w.box(FAR + WAVE.halfX, 0.012, 0.06, CORAL, (FAR - WAVE.halfX) / 2, 0.095, s * (ENDZ + 0.02), 0);
  }
}

// The pool's bed and the beach in one: sand from the deck down under the water to a metre's depth, then aqua mosaic tiles
// (assets/wave/floor.jpg) to the deep end, the two blended along a wavy line; wet sand darker; caustics under the water.
function bed(ctx) {
  const { w } = ctx,
    x0 = SAND_EDGE,
    x1 = WAVE.halfX,
    z0 = -ENDZ - 0.35,
    z1 = ENDZ + 0.35;
  const xs = [];
  for (let x = x0; x < -WAVE.halfX - 0.01; x += 0.25) xs.push(x);
  for (let x = -WAVE.halfX; x < x1; x += 0.2) xs.push(x);
  xs.push(x1);
  const nz = 24,
    positions = [],
    uvs = [],
    index = [];
  for (const x of xs)
    for (let j = 0; j <= nz; j++) {
      const z = z0 + ((z1 - z0) * j) / nz;
      positions.push(x, floorAt(x), z);
      uvs.push(x, z);
    }
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < nz; j++) {
      const a = i * (nz + 1) + j,
        b = a + nz + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ roughness: 0.9 }),
    sand = { value: null };
  photo(w, "floor.jpg", "#bfe9e6", (t) => (material.map = t), { repeat: [1 / 1.9, 1 / 1.9] });
  photo(w, "sand.jpg", "#e2bf74", (t) => (sand.value = t));
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSand = sand;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBed;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvBed = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBed;\nuniform sampler2D uSand;")
      .replace(
        "#include <map_fragment>",
        `vec4 tileC = texture2D(map, vMapUv);
        vec4 sandC = texture2D(uSand, vBed.xz * 0.36);
        float edge = vBed.x + sin(vBed.z * 1.3) * 0.22 + sin(vBed.z * 0.37 + 1.0) * 0.4;
        float k = smoothstep(-3.5, -2.6, edge);
        vec4 bedC = mix(sandC, tileC, k);
        float wet = 1.0 - smoothstep(${(W - 0.02).toFixed(3)}, ${(W + 0.12).toFixed(3)}, vBed.y);
        bedC.rgb *= mix(1.0, 0.8, wet * (1.0 - k));
        diffuseColor *= bedC;`,
      );
    addCaustics(w, shader, {
      position: "vBed",
      under: `smoothstep(${(W - 0.05).toFixed(3)}, ${(W - 0.4).toFixed(3)}, vBed.y) * mix(0.66, 1.0, smoothstep(-4.2, -1.2, vBed.x))`,
      strength: 0.75,
    });
  };
  material.customProgramCacheKey = () => "wave-bed";
  const m = new THREE.Mesh(geo, material);
  m.receiveShadow = true;
  w.scene.add(m);
}

// The basin's walls: the two ends (following the floor down from the coping) and the far wall below the wave house, tiled, with
// a teal-and-coral band at the waterline.
function basinWalls(ctx) {
  const { w } = ctx;
  const tileMat = new THREE.MeshStandardMaterial({ roughness: 0.85, color: 0xe6fbff });
  photo(w, "floor.jpg", "#bfe9e6", (t) => (tileMat.map = t), { repeat: [1 / 1.9, 1 / 1.9] });
  // Ends: a strip from the coping down to the floor, all along the pool (and the sand).
  for (const s of [-1, 1]) {
    const positions = [],
      uvs = [],
      index = [];
    const xs = [];
    for (let x = SAND_EDGE; x <= WAVE.halfX + 0.001; x += 0.25) xs.push(Math.min(x, WAVE.halfX));
    xs.forEach((x, i) => {
      const y = floorAt(x);
      positions.push(x, 0.0, s * ENDZ, x, y - 0.02, s * ENDZ);
      uvs.push(x, 0, x, y);
      if (i) {
        const a = (i - 1) * 2;
        index.push(
          ...(s > 0 ? [a, a + 1, a + 2, a + 2, a + 1, a + 3] : [a, a + 2, a + 1, a + 2, a + 3, a + 1]),
        );
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, tileMat);
    m.receiveShadow = true;
    w.scene.add(m);
    // The waterline band: teal tiles with a coral stripe.
    w.box(WAVE.halfX * 2 + 0.3, 0.16, 0.02, TEAL, 0, W + 0.12, s * (ENDZ - 0.012), 0);
    w.box(WAVE.halfX * 2 + 0.3, 0.035, 0.022, CORAL, 0, W + 0.215, s * (ENDZ - 0.013), 0);
  }
}

// ---- the water -------------------------------------------------------------------------------------------------------------

// The surface: a fine grid over the whole basin and up the sand, moved in the vertex shader by the crests the simulation has in the
// pool (`uWaves`, up to eight: x, height, broken, foam), with the same profile as waves.mjs `waveProfile`, so a bather riding at
// `surfaceAt` sits on it. The colour follows the real depth over the floor (`floorAt`), clear over the sand; foam on breaking
// crests, white water behind them and a lacy line where the water meets the sand.
const MAX_WAVES = 8;
const GLSL_FLOOR = `
float depthAt(float x) {
  if (x <= ${(-WAVE.halfX).toFixed(3)}) return 0.0;
  if (x <= ${WAVE.shelf.toFixed(3)}) return (x + ${WAVE.halfX.toFixed(3)}) / ${(WAVE.shelf + WAVE.halfX).toFixed(3)} * ${WAVE.shelfDepth.toFixed(3)};
  return ${WAVE.shelfDepth.toFixed(3)} + (x - ${WAVE.shelf.toFixed(3)}) / ${(WAVE.halfX - WAVE.shelf).toFixed(3)} * ${(WAVE.deep - WAVE.shelfDepth).toFixed(3)};
}
float floorAt(float x) {
  if (x <= ${(-WAVE.halfX).toFixed(3)}) return min(0.0, ${W.toFixed(3)} + (${(-WAVE.halfX).toFixed(3)} - x) / ${(-WAVE.halfX - WAVE.sandTop).toFixed(3)} * ${(-W).toFixed(3)});
  return ${W.toFixed(3)} - depthAt(x);
}`;
const GLSL_WAVES = `
uniform vec4 uWaves[${MAX_WAVES}];
uniform float uCount;
uniform float uSwash;
uniform float uWetReach;
float profile(vec4 wv, float x) {
  float u = x - wv.x;
  float front = wv.z > 0.5 ? 0.32 : 0.55;
  float s = u < 0.0 ? exp(-(u / front) * (u / front)) : exp(-(u / 1.5) * (u / 1.5)) - 0.22 * exp(-((u - 2.4) / 1.1) * ((u - 2.4) / 1.1));
  return wv.y * s;
}
float ripple(vec2 p) {
  return sin(p.x * 1.9 + uTime * 1.3) * cos(p.y * 1.6 + uTime * 0.9) * 0.012
    + sin(p.x * 0.7 - p.y * 1.1 + uTime * 0.8) * 0.01
    + sin(p.y * 3.1 + p.x * 0.4 - uTime * 1.7) * 0.004;
}
float surface(vec2 p) {
  float h = ripple(p);
  #ifdef OPEN_SEA
    // Long swells offshore, short washes of foam that rise and fall at the tide line.
    h += 0.21 * smoothstep(6.0, 12.0, p.x) * sin(p.x * 1.12 + uTime * 2.4 + sin(p.y * 0.36));
    h += (1.0 - smoothstep(-7.6, -5.1, p.x)) * (0.035 + 0.065 * sin(uTime * 1.55 + sin(p.y * 0.72)));
  #else
    // The swash (26 December 2026; drawing only): past the pool's edge the water stands a little higher than the sand, unevenly
    // and never still, so its edge is a wandering line that runs up with each wave and slides back.
    float beach = 1.0 - smoothstep(-7.35, -6.65, p.x);
    h += beach * (0.022 + uSwash * (0.75 + 0.25 * sin(p.y * 0.8 + uTime * 0.6)) + 0.022 * sin(p.y * 0.55 + uTime * 0.9)
      + 0.022 * sin(p.y * 1.7 - uTime * 1.35 + 1.0) + 0.012 * sin(p.y * 4.1 + uTime * 0.7)
      + 0.016 * sin(uTime * 1.25 + sin(p.y * 0.35)));
  #endif
  for (int i = 0; i < ${MAX_WAVES}; i++) {
    if (float(i) >= uCount) break;
    vec4 wv = uWaves[i];
    // (the crest bends a little along the pool: never straight as a ruler)
    h += profile(wv, p.x + 0.07 * sin(p.y * 0.42 + wv.x * 0.6));
  }
  #ifdef OPEN_SEA
    // The piers shelter the sides. Breakers die down against their pilings.
    // (not up the sand: there the wash runs on under the jetties, or the edge steps like the corner of a box)
    h *= 1.0 - smoothstep(8.6, 9.4, abs(p.y)) * (1.0 - smoothstep(9.4, 11.0, p.x)) * smoothstep(-8.0, -5.5, p.x);
  #endif
  return h;
}
// How white the water is at p: a breaking crest's face, the white water rolling behind it, a whitecap on a wave about to break.
float foamAt(vec2 p) {
  float f = 0.0;
  for (int i = 0; i < ${MAX_WAVES}; i++) {
    if (float(i) >= uCount) break;
    vec4 wv = uWaves[i];
    float u = p.x + 0.07 * sin(p.y * 0.42 + wv.x * 0.6) - wv.x;
    if (wv.z > 0.5) {
      f += wv.w * exp(-((u + 0.05) / 0.35) * ((u + 0.05) / 0.35));
      f += wv.w * 0.75 * (u > 0.0 ? exp(-u / 1.4) : 0.0) * smoothstep(-0.2, 0.25, u);
      f += (1.0 - wv.w) * 0.35 * exp(-(u / 0.6) * (u / 0.6)) * step(0.02, wv.y);
    } else {
      float steep = clamp((wv.y / ${WAVE.show.toFixed(2)} / max(0.12, depthAt(wv.x)) - 0.36) * 9.0, 0.0, 1.0);
      f += steep * exp(-((u - 0.05) / 0.22) * ((u - 0.05) / 0.22));
    }
  }
  return f;
}`;
// The water itself is the shared one (scene/water.mjs); what is the wave machine's is its shape, its foam and, for the beach, the
// open sea's colour out past the swells.
const SHAPE =
  GLSL_FLOOR +
  GLSL_WAVES +
  `
void waterShape(inout vec3 p, inout vec2 slope, inout vec4 ex) {
  vec2 at = (modelMatrix * vec4(p, 1.0)).xz;
  float h = surface(at), e = 0.09;
  slope += vec2(surface(at + vec2(e, 0.0)) - surface(at - vec2(e, 0.0)), surface(at + vec2(0.0, e)) - surface(at - vec2(0.0, e))) / (2.0 * e);
  p.y += h;
  #ifndef OPEN_SEA
    // (on the beach the mesh lies on the sand where the water has left it, to draw the wet; its true depth goes on below)
    if (at.x < -6.6) p.y = max(p.y, floorAt(at.x) - (${W.toFixed(3)}) + 0.022);
  #endif
  float depth = ${W.toFixed(3)} + h - floorAt(at.x);
  float side = min(${ENDZ.toFixed(3)} - abs(at.y), ${WAVE.halfX.toFixed(3)} - at.x);
  #ifdef OPEN_SEA
    side = 99.0; // (the sea has no walls: beyond the ropes it goes on, and a negative distance to them read as foam everywhere)
  #endif
  ex = vec4(smoothstep(0.04, 0.32, h) * 0.7, foamAt(at), side, abs(depth) < 0.0005 ? 0.0005 : depth);
  // for the foam's own drawing: how far behind the nearest crest, how broken it is, how steep before breaking, its height
  // (and in vCrest that crest's own height, for the lip on it)
  {
    vWave = vec4(99.0, 0.0, 0.0, h);
    vCrest = 0.0;
    float best = 0.0;
    for (int i = 0; i < ${MAX_WAVES}; i++) {
      if (float(i) >= uCount) break;
      vec4 wv = uWaves[i];
      float u = at.x + 0.07 * sin(at.y * 0.42 + wv.x * 0.6) - wv.x;
      float near = exp(-abs(u) / 1.5) * (0.05 + wv.y);
      if (near <= best) continue;
      best = near;
      float steep = clamp((wv.y / ${WAVE.show.toFixed(2)} / max(0.12, depthAt(wv.x)) - 0.36) * 9.0, 0.0, 1.0);
      vWave.xyz = vec3(u, wv.z > 0.5 ? max(wv.w, 0.0) * step(0.02, wv.y) : 0.0, wv.z > 0.5 ? 0.0 : steep);
      vCrest = wv.y;
    }
  }
}`;
// (the wave's back keeps the sun off its rows: glints there stepped with the mesh like dashes)
const SLOPE = `
void waterSlope(inout vec2 slope) {
  #ifndef OPEN_SEA
    glintK = 1.0 - 0.92 * smoothstep(0.015, 0.08, vWave.w);
  #endif
}`;
const DRESS = `
void waterDress(inout vec3 col, inout float foam, inout float alpha, float down, float edge) {
  float depth = vEx.w;
  #ifndef OPEN_SEA
    if (depth < -0.002 && vWorld.x < -6.6) {
      // the sand the swash has left: darker, a little of the sky in it, drying from the top down
      float ragged = 0.22 * sin(vWorld.z * 1.7) + 0.12 * sin(vWorld.z * 4.1 + 1.0)
        + (texture2D(tSurface, vWorld.xz * 0.6).b - 0.4) * 0.45;
      float wet = 1.0 - smoothstep(uWetReach - 0.25, uWetReach + 0.05, ${(-WAVE.halfX).toFixed(3)} - vWorld.x + ragged);
      if (wet < 0.01) discard;
      col = vec3(0.09, 0.055, 0.035) * mix(0.2, 1.0, uLight) + vec3(0.1, 0.16, 0.2) * 0.25 * uLight;
      alpha = 0.52 * wet;
      foam = 0.0;
      return;
    }
  #endif
  if (depth < -0.005) discard; // (under the sand: the shoreline is where the water meets it)
  // (halfway between two crests one row of the mesh changes from the one to the other, and across it the distance to "the nearest"
  // runs through nought: a hairline of its lip was drawn along the whole pool there, 26 December 2026. There it is steeper than the
  // floor itself, which is how it is known)
  float whole = 1.0 - smoothstep(2.0, 4.0, length(vec2(dFdx(vWave.x), dFdy(vWave.x))) / max(1e-6, length(vec2(dFdx(vWorld.x), dFdy(vWorld.x)))));
  float t = uTime;
  vec2 p = vWorld.xz;
  float n1 = texture2D(tSurface, p * 0.23 + vec2(t * 0.035, t * 0.012)).b;
  float n2 = texture2D(tSurface, p * 0.61 - vec2(t * 0.05, 0.0)).b;
  #ifdef OPEN_SEA
    // thick lacy foam: the crests' and the white water's, broken up and drifting, and the line where the water meets the sand
    // (full of holes: the crest shows the turquoise water through its lace)
    float broken = min(vEx.y, 1.0);
    float n3 = texture2D(tSurface, p * 1.35 + vec2(t * 0.09, -t * 0.03)).b;
    // a crisp, thin rolling lip, and behind it lace full of holes, so that the water shows clear before and after
    foam += smoothstep(0.78, 0.98, broken + 0.12 * (n3 - 0.3)) * (0.65 + 0.35 * smoothstep(0.1, 0.6, n3));
    foam += smoothstep(0.25, 0.9, broken) * smoothstep(0.42, 0.75, n3 * 0.7 + n2 * 0.55 + 0.1 * n1) * 0.5;
    // a thin bright edge on the sand, lace just behind it
    float lacy = smoothstep(0.08, 0.55, texture2D(tSurface, p * 1.1 + vec2(t * 0.02, t * 0.06)).b);
    foam += 1.0 - smoothstep(0.012, 0.028 + 0.02 * n1, depth);
    foam += (1.0 - smoothstep(0.02, 0.13 + 0.08 * n1, depth)) * lacy * 0.9;
  #else
    // The breaker's own foam (26 December 2026): a thin bright lip, a face of tumbling clumps with holes over glassy water,
    // streaks down the back and a trail that comes apart in patches.
    foam = max(0.0, foam - vEx.y);
    float u = vWave.x, k = min(vWave.y * 1.25, 1.0) * whole;
    float clump = texture2D(tSurface, vec2(p.x * 0.55 + t * 0.12, p.y * 0.5)).b;
    float holes = texture2D(tSurface, vec2(p.x * 1.5 - t * 0.1, p.y * 1.35 + t * 0.07)).b;
    float uu = u + (clump - 0.5) * 0.34;
    if (k > 0.01 && u < 4.0) {
      float streak = texture2D(tSurface, vec2(p.x * 0.14 + t * 0.06, p.y * 1.7)).b;
      float lip = exp(-pow((uu + 0.13) / 0.065, 2.0));
      float tumble = exp(-pow((uu - 0.05) / (uu < 0.05 ? 0.22 : 0.5), 2.0)) * smoothstep(0.34, 0.6, clump * 0.55 + holes * 0.55);
      float back = smoothstep(0.1, 0.5, uu) * exp(-uu / 1.6) * smoothstep(0.5, 0.7, streak * 0.8 + holes * 0.4);
      float patches = smoothstep(0.3, 0.62, texture2D(tSurface, p * 0.21 + vec2(t * 0.03, 0.0)).b);
      // (the face under the lip is green glass; the foam's own shade between the clumps)
      col *= 1.0 - 0.3 * k * exp(-pow((uu + 0.45) / 0.2, 2.0));
      col = mix(col, vec3(0.3, 0.62, 0.66) * mix(0.2, 1.0, uLight), 0.5 * k * exp(-pow((uu - 0.1) / 0.35, 2.0)));
      foam += k * (lip * 1.1 + tumble * 0.95 + back * 0.7 * mix(1.0, patches, smoothstep(0.4, 1.4, uu)));
    }
    foam += whole * vWave.z * exp(-pow((uu - 0.03) / 0.09, 2.0)) * smoothstep(0.35, 0.6, holes);
    // The edge on the sand: a thin ragged lip, lace with the sand seen through it, and the last swash's thread behind.
    float d = depth + (texture2D(tSurface, p * 1.9 + vec2(0.0, t * 0.04)).b - 0.5) * 0.016;
    float lace2 = foamLace(p * 1.45 + vec2(t * 0.05, -t * 0.03), 0.72);
    foam += 1.0 - smoothstep(0.006, 0.018, d);
    foam += (1.0 - smoothstep(0.015, 0.08, d)) * lace2 * 0.85;
    foam += exp(-pow((d - 0.1 - 0.022 * sin(t * 1.1 + p.y * 0.9)) / 0.008, 2.0)) * lace2 * 0.5;
  #endif
  #ifdef OPEN_SEA
    float offshore = smoothstep(6.0, 29.0, p.x);
    col = mix(col, vec3(0.006, 0.23, 0.56) * mix(0.2, 1.0, uLight), offshore * 0.72);
    // whitecaps as they are painted: few, large and soft, in loose rows rolling in
    float row = sin(p.x * 0.62 + t * 0.7 + sin(p.y * 0.19) * 2.2);
    float patch1 = texture2D(tSurface, vec2(p.x * 0.05 + t * 0.008, p.y * 0.085)).b;
    foam += smoothstep(0.82, 1.0, row) * smoothstep(0.3, 0.75, patch1) * smoothstep(7.0, 11.0, p.x) * (0.45 + 0.3 * n1);
    float wash = 1.0 - smoothstep(0.03, 0.26, depth);
    foam += wash * wash * lacy * smoothstep(0.1, 0.6, n1 + n2 * 0.4) * 0.8;
    col = mix(col, vec3(0.49, 0.75, 0.87) * mix(0.2, 1.0, uLight), smoothstep(38.0, 112.0, length(p)));
    alpha = mix(alpha, 1.0, smoothstep(6.0, 12.0, p.x));
  #endif
  // The lip on a wave's crest (26 December 2026: seen from the water the crest was a ruled cut in a pane of glass): a thin
  // ragged thread of spray that comes and goes along it, lace trailing behind, and the thin water under it lit. As strong as the
  // wave is tall, nothing on a gentle swell; far off (the player's camera) much quieter.
  float tall = whole * smoothstep(0.22, 0.75, vCrest) * smoothstep(0.03, 0.16, vWave.w);
  if (tall > 0.0 && abs(vWave.x) < 1.2) {
    float torn = texture2D(tSurface, p * vec2(1.7, 0.9) + vec2(t * 0.11, t * 0.05)).b;
    float along = texture2D(tSurface, vec2(p.y * 0.17 + t * 0.03, vCrest * 0.7)).b;
    float u = vWave.x + (torn - 0.4) * 0.22 + 0.03 * sin(p.y * 7.0 + t * 2.3);
    float gaps = 0.08 + 0.92 * smoothstep(0.22, 0.55, along + 0.35 * sin(p.y * 2.3 - t * 1.1) * sin(p.y * 0.9 + t * 0.7));
    float near = mix(0.4, 1.0, 1.0 - smoothstep(9.0, 24.0, distance(cameraPosition, vWorld)));
    float lip = exp(-pow(u / (0.07 + 0.13 * torn), 2.0));
    float lace = smoothstep(0.02, 0.14, u) * exp(-max(u, 0.0) / 0.5) * foamLace(p * 1.6 + vec2(t * 0.09, 0.0), 0.68);
    col = mix(col, vec3(0.45, 0.8, 0.78) * mix(0.2, 1.0, uLight), 0.3 * tall * exp(-pow((vWave.x + 0.1) / 0.3, 2.0)));
    foam += tall * near * gaps * (lip * (0.7 + 0.7 * smoothstep(0.1, 0.55, torn)) + lace * 0.6);
  }
  // (the sea and the pool alike thin away to nothing at the sand's edge)
  alpha *= smoothstep(-0.005, 0.022, depth);
}`;

export function water(ctx, geometry = null) {
  const { w } = ctx,
    look = w.look.water,
    x0 = WAVE.sandTop - 0.2,
    x1 = WAVE.halfX,
    length = x1 - x0,
    width = ENDZ * 2;
  // (Fine along the waves' travel, where the crests are sharp; coarser along the pool.)
  const geo =
    geometry || new THREE.PlaneGeometry(length, width, Math.round(length / 0.12), Math.round(width / 0.3));
  if (!geometry) {
    geo.rotateX(-Math.PI / 2);
    geo.translate((x0 + x1) / 2, 0, 0);
  }
  const waves = Array.from({ length: MAX_WAVES }, () => new THREE.Vector4(0, 0, 0, 0));
  // how high the last wave has run up the sand (metres of water above rest): quickly up, slowly back
  const swash = (w.swash = { value: 0 }),
    wetReach = { value: 0.4 },
    NONE = [];
  w.water = createWater(w, geo, ctx.venue.ocean ? "beach" : "wave", {
    shallow: look.shallow,
    deep: look.deep,
    sky: look.sky,
    glint: look.glint,
    glow: look.glow || 0,
    clarity: look.clarity || 0,
    bed: W - WAVE.deep,
    level: W,
    // (at the beach the rings reach past the rope, where the reef shark comes from: scene/shark.mjs)
    rect: [x0, -ENDZ, length + (ctx.venue.ocean ? 3.6 : 0), width],
    defines: ctx.venue.ocean ? { OPEN_SEA: 1 } : {},
    vertexHead: "varying vec4 vWave;\nvarying float vCrest;",
    fragmentHead: "varying vec4 vWave;\nvarying float vCrest;\nuniform float uWetReach;" + FOAM_LACE_GLSL,
    shape: SHAPE,
    slope: SLOPE,
    dress: DRESS,
    uniforms: { uWaves: { value: waves }, uCount: { value: 0 }, uSwash: swash, uWetReach: wetReach },
    frustumCulled: false,
  });
  w.water.position.y = W;
  w.scene.add(w.water);
  w.poolLamps = null;
  // Every frame: the simulation's crests into the shader.
  w.updaters.push((time, dt, world, sim) => {
    const list = sim?.waves?.list || [],
      u = w.water.material.uniforms;
    let n = 0;
    for (const wave of list) {
      if (n >= MAX_WAVES) break;
      waves[n++].set(wave.x, wave.a * WAVE.show, wave.broken ? 1 : 0, wave.foam || 0);
    }
    u.uCount.value = n;
    const want = Math.min(0.11, Math.max(0, surfaceAt(sim?.waves?.list || NONE, -6.4)) * 0.6);
    swash.value += (want - swash.value) * Math.min(1, dt * (want > swash.value ? 5 : 0.6));
    // (how far up the sand is wet, in metres past the pool's edge: at once as far as the water runs, slowly back as it dries)
    const run = Math.min(1.7, swash.value * 9 + 0.5);
    wetReach.value = run > wetReach.value ? run : Math.max(run, wetReach.value - dt * 0.1);
  });
}

// ---- the wave house ------------------------------------------------------------------------------------------------------------

// The far side: the wall with the five chambers at the waterline, the stucco block over them with its terrace, the mural, the
// roof sign between the lighthouse towers, the LED board and the flags.
function waveHouse(ctx) {
  const { w, live } = ctx;
  const stucco = plasterTexture({ seed: 31, strength: 0.05 });
  w.textures.push(stucco);
  const white = new THREE.MeshStandardMaterial({ map: stucco, color: STUCCO, roughness: 0.92 });
  const front = FAR,
    back = 14.9,
    halfZ = 10.4;
  // The wall over the chambers, from below the water up to the terrace: pieces between the arches.
  const top = 2.7;
  const edges = [-halfZ, ...CHAMBERS.flatMap((z) => [z - CHAMBER_W / 2, z + CHAMBER_W / 2]), halfZ];
  for (let i = 0; i < edges.length; i += 2) {
    const z0 = edges[i],
      z1 = edges[i + 1];
    const piece = new THREE.Mesh(new THREE.BoxGeometry(0.9, top + 2.5, z1 - z0), white);
    piece.position.set(front + 0.45, (top - 2.5) / 2, (z0 + z1) / 2);
    piece.castShadow = piece.receiveShadow = true;
    w.scene.add(piece);
  }
  // Each chamber: an arch over the opening, a dark mouth, a grille, a coral keystone (and the water surging in it: `surges`).
  for (const z of CHAMBERS) {
    const archTop = 1.45;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.9, top - archTop, CHAMBER_W), white);
    lintel.position.set(front + 0.45, archTop + (top - archTop) / 2, z);
    lintel.castShadow = lintel.receiveShadow = true;
    w.scene.add(lintel);
    // The round of the arch: a half disc cut out of the lintel's underside, drawn as a ring of white.
    const arch = new THREE.Mesh(
      new THREE.RingGeometry(CHAMBER_W / 2 - 0.02, CHAMBER_W / 2 + 0.28, 24, 1, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: STUCCO, roughness: 0.9, side: THREE.DoubleSide }),
    );
    arch.rotation.y = -Math.PI / 2;
    arch.position.set(front - 0.005, archTop - CHAMBER_W / 2 + 0.1, z);
    w.scene.add(arch);
    w.box(0.12, 0.42, 0.32, CORAL, front - 0.02, archTop + 0.2, z, 0.03);
    // The mouth: deep blue-black, going back into the building.
    const mouth = new THREE.Mesh(
      new THREE.PlaneGeometry(CHAMBER_W, archTop + 2.4),
      new THREE.MeshBasicMaterial({ color: 0x062430 }),
    );
    mouth.rotation.y = -Math.PI / 2;
    mouth.position.set(front + 0.6, (archTop - 2.4) / 2 - 0.1, z);
    w.scene.add(mouth);
    // The grille: vertical bars in the opening, above and below the water.
    for (let k = -4; k <= 4; k++)
      w.box(
        0.06,
        archTop + 2.2,
        0.07,
        0x2b4f5c,
        front + 0.15,
        (archTop - 2.2) / 2 - 0.05,
        z + k * 0.27,
        0.01,
      );
    w.box(0.08, 0.08, CHAMBER_W, 0x2b4f5c, front + 0.15, archTop - 0.05, z, 0.01);
  }
  surges(
    ctx,
    CHAMBERS.map((z) => [front + 0.4, W, z]),
  );
  // The block over the chambers: the terrace's floor, its front a coral band with a row of portholes, the railing.
  const block = new THREE.Mesh(new THREE.BoxGeometry(back - front - 0.9, top, halfZ * 2), white);
  block.position.set((front + 0.9 + back) / 2, top / 2, 0);
  block.castShadow = block.receiveShadow = true;
  w.scene.add(block);
  w.box(0.12, 0.34, halfZ * 2, CORAL, front - 0.03, top - 0.2, 0, 0.02);
  w.box(1.2, 0.12, halfZ * 2 + 0.2, CREAM, front + 0.5, top + 0.04, 0, 0.03);
  for (let z = -halfZ + 0.6; z <= halfZ - 0.5; z += 0.9)
    w.cyl(0.03, 0.03, 0.9, 0xffffff, front + 0.05, top + 0.5, z, w.scene, 6);
  w.box(0.09, 0.07, halfZ * 2, 0xffffff, front + 0.05, top + 0.96, 0, 0.03);
  w.box(0.06, 0.05, halfZ * 2, TEAL, front + 0.05, top + 0.6, 0, 0.02);
  // The upper storey, set back: the mural (assets/wave/mural.jpg) on its face, framed in teal, with a striped awning over the terrace.
  const upFront = front + 1.6,
    upTop = 8.6,
    muralH = upTop - top - 0.6,
    muralW = Math.min(halfZ * 2 - 1.6, muralH * 2);
  const upper = new THREE.Mesh(new THREE.BoxGeometry(back - upFront, upTop - top, halfZ * 2 - 1.2), white);
  upper.position.set((upFront + back) / 2, (top + upTop) / 2, 0);
  upper.castShadow = upper.receiveShadow = true;
  w.scene.add(upper);
  const mural = new THREE.Mesh(
    new THREE.PlaneGeometry(muralW, muralH),
    new THREE.MeshStandardMaterial({ roughness: 0.85 }),
  );
  photo(w, "mural.jpg", "#3fb5b0", (t) => (mural.material.map = t), { wrap: THREE.ClampToEdgeWrapping });
  mural.rotation.y = -Math.PI / 2;
  mural.position.set(upFront - 0.012, top + 0.3 + muralH / 2, 0);
  mural.receiveShadow = true;
  w.scene.add(mural);
  for (const [dz, dy, len, horiz] of [
    [0, top + 0.3, muralW + 0.3, true],
    [0, top + 0.3 + muralH, muralW + 0.3, true],
    [-muralW / 2, top + 0.3 + muralH / 2, muralH, false],
    [muralW / 2, top + 0.3 + muralH / 2, muralH, false],
  ])
    w.box(0.1, horiz ? 0.16 : len, horiz ? len : 0.16, TEAL, upFront - 0.04, dy, dz, 0.03);
  awning(ctx, front + 0.2, upFront, top + 2.3, halfZ * 2 - 1.4);
  // The roof: a cornice, the sign, the flags.
  w.box(back - upFront + 0.4, 0.3, halfZ * 2 - 0.8, CREAM, (upFront + back) / 2, upTop + 0.15, 0, 0.06);
  w.box(0.1, 0.18, halfZ * 2 - 0.8, CORAL, upFront - 0.2, upTop + 0.08, 0, 0.02);
  roofSign(ctx, upFront + 0.6, upTop + 0.3);
  ledBoard(ctx, { x: front - 0.1, y: top - 0.95 });
  for (const s of [-1, 1]) lighthouse(ctx, front + 1.6, s * (halfZ + 0.35));
  const poles = [];
  for (let k = 0; k < 7; k++) {
    const z = -6.6 + k * 2.2;
    w.cyl(0.04, 0.05, 2.4, 0xe9e9e9, upFront + 1.6, upTop + 1.35, z, w.scene, 6);
    poles.push([upFront + 1.6, upTop + 2.3, z]);
  }
  flags(ctx, poles);
}

// The water in the chambers (one at each of `at`, [x, y, z] at rest): it rises and falls as each wave is pushed out.
export function surges(ctx, at) {
  const { w, live } = ctx;
  const planes = at.map(([x, y, z]) => {
    const surge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.75, CHAMBER_W - 0.1),
      new THREE.MeshStandardMaterial({ color: 0x1d7f99, roughness: 0.2, transparent: true, opacity: 0.85 }),
    );
    surge.rotation.x = -Math.PI / 2;
    surge.position.set(x, y, z);
    live.add(surge);
    return surge;
  });
  let lastLaunched = -1;
  const pulse = new Float32Array(planes.length);
  w.updaters.push((time, dt, world, sim) => {
    const machine = sim?.waves;
    if (machine && machine.launched !== lastLaunched) {
      if (lastLaunched >= 0) for (let i = 0; i < pulse.length; i++) pulse[i] = 1;
      lastLaunched = machine.launched;
    }
    planes.forEach((s, i) => {
      pulse[i] = Math.max(0, pulse[i] - dt * 1.2);
      s.position.y = at[i][1] + Math.sin(pulse[i] * Math.PI) * 0.55 + Math.sin(time * 1.3 + i) * 0.03;
    });
  });
}

// Flags flying from poles, each from `at` ([x, y, z], its edge at the pole) out along +x, flapping.
export function flags(ctx, at) {
  const { w, live } = ctx;
  const flagGeo = new THREE.PlaneGeometry(0.9, 0.55, 6, 1);
  flagGeo.translate(0.45, 0, 0);
  const list = at.map(([x, y, z], k) => {
    const flag = new THREE.Mesh(
      flagGeo,
      new THREE.MeshStandardMaterial({ color: [CORAL, TEAL, SUN, CREAM][k % 4], side: THREE.DoubleSide }),
    );
    flag.position.set(x, y, z);
    flag.rotation.y = Math.PI / 2 + 0.6;
    live.add(flag);
    return flag;
  });
  w.updaters.push((time) => {
    list.forEach((f, i) => {
      f.rotation.y = Math.PI / 2 + 0.6 + Math.sin(time * 2.3 + i * 0.7) * 0.18;
    });
  });
}

// Coral-and-cream striped awning over the terrace.
function awning(ctx, x0, x1, y, length) {
  const { w } = ctx;
  const n = Math.round(length / 0.8);
  for (let i = 0; i < n; i++) {
    const z = -length / 2 + (i + 0.5) * (length / n),
      m = new THREE.Mesh(
        new THREE.PlaneGeometry(x1 - x0 + 0.3, length / n),
        w.mat(i % 2 ? CREAM : CORAL, { side: THREE.DoubleSide, roughness: 0.8 }),
      );
    m.rotation.x = -Math.PI / 2;
    m.rotation.y = 0;
    m.position.set((x0 + x1) / 2, y, z);
    m.rotation.z = 0;
    // slope it down towards the pool
    m.rotateOnWorldAxis(new THREE.Vector3(0, 0, 1), -0.32);
    m.castShadow = true;
    w.scene.add(m);
  }
  for (let z = -length / 2; z <= length / 2 + 0.01; z += length / 6)
    w.cyl(0.035, 0.035, y - 2.7, 0xffffff, x0 + 0.05, 2.7 + (y - 2.7) / 2 - 0.15, z, w.scene, 6);
}

// The sign on the roof: WAVE POOL in big retro letters on a coral board edged with light bulbs, SURF'S UP! under it.
function roofSign(ctx, x, y) {
  const { w } = ctx;
  const canvas = typeof document !== "undefined" ? document.createElement("canvas") : null;
  const g = w.group(x, y, 0);
  w.box(0.25, 2.1, 9.4, CORAL, 0, 1.05, 0, 0.12, g);
  w.box(0.3, 0.12, 9.6, CREAM, 0, 0.04, 0, 0.04, g);
  for (const s of [-1, 1]) w.box(0.2, 1.6, 0.2, 0x8a5a33, 0.35, 0.8, s * 3.6, 0.03, g);
  if (canvas) {
    canvas.width = 1024;
    canvas.height = 240;
    const c = canvas.getContext("2d");
    c.fillStyle = "#e2574a";
    c.fillRect(0, 0, 1024, 240);
    c.fillStyle = "#ffc93c";
    letterPlate(c, "WAVE POOL", 512, 96, 940, 124, { outline: [["#174958", 0.09]] });
    c.fillStyle = "#fff1d8";
    letterPlate(c, "~  SURF’S UP!  ~", 512, 202, 760, 38, { weight: 800, spacing: 0.1 });
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    w.textures.push(t);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 2.06), new THREE.MeshBasicMaterial({ map: t }));
    face.rotation.y = -Math.PI / 2;
    face.position.set(-0.135, 1.05, 0);
    g.add(face);
  }
  signBulbs(ctx, [x - 0.16, y + 0.05, -4.6], [x - 0.16, y + 2.05, 4.6], 44);
}

// Bulbs round a sign's board, chasing: `n` of them round the rectangle in the plane x = low[0] from (y, z) `low` to `high`, from
// its top left corner along the top, down, back along the bottom and up.
export function signBulbs(ctx, low, high, n = 44) {
  const { w, live } = ctx;
  const [x, y0, z0] = low,
    [, y1, z1] = high,
    W_ = z1 - z0,
    H_ = y1 - y0,
    per = 2 * (W_ + H_);
  const bulbs = [];
  const bulbGeo = new THREE.SphereGeometry(0.06, 8, 6);
  for (let i = 0; i < n; i++) {
    let d = (i / n) * per,
      z,
      yy;
    if (d < W_) {
      z = z0 + d;
      yy = y1;
    } else if ((d -= W_) < H_) {
      z = z1;
      yy = y1 - d;
    } else if ((d -= H_) < W_) {
      z = z1 - d;
      yy = y0;
    } else {
      z = z0;
      yy = y0 + (d - W_);
    }
    const b = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: 0xfff2b0 }));
    b.position.set(x, yy, z);
    live.add(b);
    bulbs.push(b);
  }
  w.updaters.push((time) => {
    bulbs.forEach((b, i) =>
      b.material.color.setHex(
        (Math.floor(time * 6) + i) % 4 === 0 && !w.reducedMotion?.matches ? 0xffffff : 0xffc35a,
      ),
    );
  });
}

// The LED board on the terrace's front: what the machine is doing, in amber dots (waves.mjs `waveBoard`), red when a monster is on
// its way. Redrawn only when the words change. Its face at (x, y, z), facing -x, `width` × `height`; `frame`: its own dark box.
export function ledBoard(ctx, { x, y, z = 0, width = 4.3, height = 0.74, frame = true }) {
  const { w } = ctx;
  if (typeof document === "undefined") return;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const c = canvas.getContext("2d");
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  w.textures.push(t);
  if (frame) w.box(0.16, height + 0.12, width + 0.3, 0x1b2b33, x + 0.09, y, z, 0.05);
  // (the words are drawn white and lit by the material, so a colour that flashes draws and sends nothing: 24 December 2026)
  const light = new THREE.MeshBasicMaterial({ map: t }),
    face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), light);
  face.rotation.y = -Math.PI / 2;
  face.position.set(x, y, z);
  w.scene.add(face);
  let said = "",
    lit = "";
  const draw = (text) => {
    c.fillStyle = "#0c1418";
    c.fillRect(0, 0, 512, 96);
    c.fillStyle = "#ffffff";
    letterPlate(c, text, 256, 48, 488, 58, { weight: 800, spacing: 0.06 });
    // the dots of an LED board
    c.fillStyle = "rgba(12,20,24,0.55)";
    for (let i = 0; i < 512; i += 6) c.fillRect(i, 0, 2, 96);
    for (let j = 0; j < 96; j += 6) c.fillRect(0, j, 512, 2);
    t.needsUpdate = true;
  };
  draw("WAVE POOL");
  light.color.set("#ffc35a");
  w.updaters.push((time, dt, world, sim) => {
    const b = waveBoard(sim?.waves);
    if (!b) return;
    const secs = b.seconds !== undefined ? " " + Math.max(0, Math.ceil(b.seconds)) : "";
    const text =
      b.state === "halted"
        ? "WAVES STOPPED"
        : b.state === "stopped"
          ? "WAVES OFF"
          : b.text + (b.state === "running" ? "" : secs);
    const color =
      b.state === "monster"
        ? Math.floor(time * 4) % 2 && !w.reducedMotion?.matches
          ? "#ff4b3a"
          : "#ffd0c8"
        : b.state === "running"
          ? "#7dffb4"
          : "#ffc35a";
    if (color !== lit) light.color.set((lit = color));
    if (text !== said) draw((said = text));
  });
}

// A red-and-white striped lighthouse tower at each end of the wave house, a lantern on top whose beacon turns and flashes red when a
// monster wave is coming (and amber with the horn).
function lighthouse(ctx, x, z) {
  const { w } = ctx;
  const g = w.group(x, 0, z);
  const bands = 7,
    height = 9.2;
  for (let i = 0; i < bands; i++) {
    const r0 = 1.25 - (i / bands) * 0.35,
      r1 = 1.25 - ((i + 1) / bands) * 0.35,
      h = height / bands;
    w.cyl(r1, r0, h, i % 2 ? CREAM : CORAL, 0, h * (i + 0.5), 0, g, 20);
  }
  w.cyl(1.15, 1.15, 0.18, 0x2b4f5c, 0, height + 0.09, 0, g, 20);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    w.cyl(0.025, 0.025, 0.5, 0xffffff, Math.cos(a) * 1.05, height + 0.43, Math.sin(a) * 1.05, g, 5);
  }
  w.cyl(0.62, 0.62, 0.9, 0xd8f4ff, 0, height + 0.65, 0, g, 16).material = new THREE.MeshStandardMaterial({
    color: 0xd8f4ff,
    transparent: true,
    opacity: 0.5,
    roughness: 0.1,
  });
  const cap = w.cyl(0.05, 0.75, 0.6, CORAL, 0, height + 1.4, 0, g, 16);
  cap.castShadow = true;
  w.ball(0.12, 0xffd34d, 0, height + 1.75, 0, g);
  // A horn speaker on the lantern gallery, facing the pool.
  const horn = w.cyl(0.08, 0.32, 0.5, 0x9aa6ab, -1.0, height - 0.3, 0, g, 10);
  horn.rotation.z = Math.PI / 2;
  beacon(ctx, x, height + 0.65, z);
}

// A lighthouse's beacon at (x, y, z): a lamp and a soft cone of light that turns, fast and red when a monster wave is coming,
// amber with the horn.
export function beacon(ctx, x, y, z) {
  const { w, live } = ctx;
  const beacon = new THREE.Group();
  beacon.position.set(x, y, z);
  live.add(beacon);
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe9a0 }),
  );
  beacon.add(lamp);
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(1.2, 7, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffd0a0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  beam.geometry.translate(0, -3.5, 0);
  beam.rotation.z = Math.PI / 2;
  beacon.add(beam);
  w.updaters.push((time, dt, world, sim) => {
    const st = sim?.waves;
    const alarm = st?.monster !== null && st?.monster !== undefined,
      horn = st?.state === "horn";
    beacon.rotation.y += dt * (alarm ? 6 : horn ? 3 : 0.6);
    const on = alarm ? 0.55 : horn ? 0.3 : 0;
    beam.material.opacity += (on - beam.material.opacity) * Math.min(1, dt * 6);
    const color = alarm
      ? Math.floor(time * 5) % 2 && !world.reducedMotion?.matches
        ? 0xff3b2a
        : 0xffb0a0
      : horn
        ? 0xffc35a
        : 0xffe9a0;
    lamp.material.color.setHex(color);
    beam.material.color.setHex(alarm ? 0xff5a40 : 0xffd0a0);
  });
}

// ---- the walls, the gate ---------------------------------------------------------------------------------------------------

// White stucco walls with coral caps round the deck; low on the near side so the camera sees in; the far side is the wave house.
function walls(ctx) {
  const { w, venue } = ctx,
    room = venue.room,
    door = venue.arrival,
    half = door.doorX * 2 + 0.02;
  const wall = (x0, z0, x1, z1, h) => {
    const len = Math.hypot(x1 - x0, z1 - z0),
      along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    w.box(along ? len : 0.3, h, along ? 0.3 : len, STUCCO, (x0 + x1) / 2, h / 2, (z0 + z1) / 2, 0.05);
    w.box(
      along ? len + 0.1 : 0.42,
      0.1,
      along ? 0.42 : len + 0.1,
      CORAL,
      (x0 + x1) / 2,
      h + 0.05,
      (z0 + z1) / 2,
      0.03,
    );
  };
  // The near side (screen bottom): low.
  wall(room.minX + 0.15, room.minZ, room.minX + 0.15, room.maxZ, 0.55);
  // The gate's wall (left), either side of the gate.
  wall(room.minX, room.minZ + 0.15, -half - 0.4, room.minZ + 0.15, 1.3);
  wall(half + 0.4, room.minZ + 0.15, room.maxX, room.minZ + 0.15, 1.3);
  // The right end.
  wall(room.minX, room.maxZ - 0.15, room.maxX, room.maxZ - 0.15, 1.3);
}

// The surf gate: two pillars with surfboards standing against them, a thatched arch with SURF GATE, and two slatted leaves that
// swing open (scene.mjs drives `lockerDoors`).
function gate(ctx) {
  const { w, venue } = ctx,
    room = venue.room,
    door = venue.arrival,
    half = door.doorX * 2 + 0.02,
    z = room.minZ + 0.05;
  for (const s of [-1, 1]) {
    const x = s * (half + 0.25);
    w.box(0.5, 3.0, 0.5, STUCCO, x, 1.5, z, 0.06);
    w.box(0.6, 0.12, 0.6, CORAL, x, 3.06, z, 0.03);
    w.ball(0.2, SUN, x, 3.3, z);
  }
  w.box(half * 2 + 1.1, 0.7, 0.18, TEAL, 0, 3.4, z + 0.05, 0.08);
  w.textPlane("SURF GATE", half * 2 + 0.9, 0.55, "#1f9aa0", "#fff1d8", 0, 3.4, z + 0.16, w.scene, 60);
  const wood = woodMaterial(w, "#c9935a", 13);
  for (const side of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.position.set(side * half, 0, z + 0.06);
    w.scene.add(hinge);
    for (let i = 0; i < 5; i++) {
      const x = -side * (0.14 + i * ((half - 0.22) / 4));
      w.box(0.16, 1.4, 0.05, wood, x, 0.8, 0.02, 0.02, hinge);
    }
    w.box(half - 0.05, 0.08, 0.07, CORAL, (-side * half) / 2, 1.42, 0.05, 0.02, hinge);
    w.lockerDoors.push({ side, hinge });
  }
}

// ---- the beach --------------------------------------------------------------------------------------------------------------

// Towels where the bathers rest (venue.rescue and the towel spots, wave-pool.mjs), a sand castle, beach balls, starfish and shells,
// and a string of pennants from the lifeguard tower to the wave house's ends.
function beach(ctx) {
  const { w, venue, rand } = ctx;
  const towelColors = [
    [CORAL, CREAM],
    [TEAL, 0xffffff],
    [SUN, CORAL],
    [0x6b8cff, 0xffffff],
    [SEAFOAM, TEAL],
  ];
  // Towels along the top of the beach (the resting spots): striped rectangles.
  const towelAt = [-6.8, -4.4, 2.6, 4.8, 7.0];
  towelAt.forEach((z, i) => {
    const g = w.group(-9.75, 0.012, z, w.scene, (rand() - 0.5) * 0.3);
    const [a, b] = towelColors[i % towelColors.length];
    for (let k = 0; k < 5; k++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 1.5), w.mat(k % 2 ? b : a, { roughness: 1 }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(-0.36 + k * 0.18, 0, 0);
      m.receiveShadow = true;
      g.add(m);
    }
  });
  // A sand castle with a tiny flag, by the corner.
  const castle = w.group(-9.9, 0, -8.9);
  const sand = 0xe0c07c;
  w.cyl(0.42, 0.5, 0.32, sand, 0, 0.16, 0, castle, 10);
  for (const [dx, dz] of [
    [-0.32, -0.32],
    [0.32, -0.32],
    [-0.32, 0.32],
    [0.32, 0.32],
  ]) {
    w.cyl(0.13, 0.15, 0.5, sand, dx, 0.25, dz, castle, 8);
    w.cyl(0.02, 0.14, 0.12, sand, dx, 0.56, dz, castle, 8);
  }
  w.cyl(0.18, 0.22, 0.55, sand, 0, 0.55, 0, castle, 8);
  w.rod([0, 0.8, 0], [0, 1.15, 0], 0.01, 0x8a5a33, castle);
  w.box(0.16, 0.1, 0.01, CORAL, 0.08, 1.1, 0, 0, castle);
  w.cyl(0.08, 0.06, 0.18, SUN, 0.5, 0.09, 0.4, castle, 8); // a bucket
  // Beach balls.
  for (const [x, z] of [
    [-10.2, -1.4],
    [-12.4, 8.6],
  ])
    beachBall(w, x, z);
  // Starfish and shells on the sand.
  for (let i = 0; i < 14; i++) {
    const x = -8.4 - rand() * 2,
      z = (rand() - 0.5) * 18;
    if (Math.abs(z - 2) < 1.5) continue;
    if (i % 3 === 0) starfish(w, x, z, rand() * TAU);
    else w.ball(0.05 + rand() * 0.03, i % 2 ? 0xfff0e0 : 0xf6c6b0, x, 0.02, z, w.scene, [1, 0.45, 1.2]);
  }
  if (!venue.ocean) pennants(ctx);
}

// Pennants from the lifeguard tower's roof out to the walls (flapping in the wind), from the roof's height `top`.
export function pennants(ctx, top = 3.7) {
  const { w, venue } = ctx;
  const tower = venue.furniture.find((f) => f.kind === "lifeguard-tower");
  if (tower)
    for (const to of [
      [-14.8, 2.6, -9.6],
      [-14.8, 2.6, 9.6],
    ]) {
      const { flags, line } = garland([tower.x - 0.2, top, tower.z], to, {
        count: 12,
        size: 0.42,
        sag: 0.5,
        colors: [CORAL, SUN, TEAL, CREAM],
        seed: to[2] > 0 ? 3 : 5,
      });
      const m = new THREE.Mesh(
        flags,
        wind(
          new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }),
          w.wind,
          {
            amp: 0.12,
            speed: 2.6,
          },
        ),
      );
      m.castShadow = true;
      ctx.live.add(m);
      ctx.live.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(line),
          new THREE.LineBasicMaterial({ color: 0xfff6e4 }),
        ),
      );
    }
}
function beachBall(w, x, z) {
  const ball = w.group(x, 0.3, z);
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 12, 8, (i * Math.PI) / 3, Math.PI / 3),
      w.mat([CORAL, 0xfff4dc, 0x3593c1, 0xfff4dc, SUN, 0xfff4dc][i], { roughness: 0.4 }),
    );
    seg.castShadow = true;
    ball.add(seg);
  }
}
function starfish(w, x, z, turn) {
  const g = w.group(x, 0.025, z, w.scene, turn);
  for (let k = 0; k < 5; k++) {
    const arm = w.box(0.06, 0.03, 0.22, 0xf08a5d, 0, 0, 0.11, 0.015, g);
    arm.position.set(Math.sin((k / 5) * TAU) * 0.1, 0, Math.cos((k / 5) * TAU) * 0.1);
    arm.rotation.y = (k / 5) * TAU;
  }
}

// The lifeguard tower: the Tripo model (assets/props), a simple tower of posts and a hut until it loads.
function lifeguardTower(ctx, x, z) {
  const { w } = ctx;
  const g = propModel("lifeguard-tower", { height: 3.9 }, (stand) => {
    for (const [dx, dz] of [
      [-0.55, -0.55],
      [0.55, -0.55],
      [-0.55, 0.55],
      [0.55, 0.55],
    ])
      w.box(0.12, 2.2, 0.12, TEAK, dx, 1.1, dz, 0.02, stand);
    w.box(1.4, 0.9, 1.4, 0xffffff, 0, 2.65, 0, 0.06, stand);
    w.box(1.6, 0.12, 1.6, CORAL, 0, 3.15, 0, 0.04, stand);
  });
  g.position.set(x, 0, z);
  // (The model's front, with its red cross, to the pool.)
  g.rotation.y = Math.PI / 2;
  w.scene.add(g);
}
function umbrella(ctx, x, z) {
  const { w } = ctx;
  const g = propModel("beach-umbrella", { height: 2.5 }, (stand) => {
    w.cyl(0.03, 0.03, 2.2, 0xffffff, 0, 1.1, 0, stand, 6);
    w.cyl(0.02, 1.1, 0.45, CORAL, 0, 2.2, 0, stand, 12);
  });
  g.position.set(x, 0, z);
  g.rotation.y = x + z;
  w.scene.add(g);
}
export function deckChair(ctx, x, z, angle) {
  const { w } = ctx;
  const g = propModel("deck-chair", { height: 0.95 }, (stand) => {
    w.box(0.6, 0.06, 1.0, TEAK, 0, 0.35, 0, 0.02, stand);
    w.box(0.6, 0.6, 0.06, CORAL, 0, 0.62, -0.42, 0.02, stand).rotation.x = -0.4;
  });
  g.position.set(x, 0, z);
  g.rotation.y = angle;
  w.scene.add(g);
}

// The tube hut by the beach corner: a little cabana with a thatched roof and a TUBES sign, the tubes stacked in front of it (one shown
// for each tube in the hut: `finPairs`).
function tubeHut(ctx) {
  const { w, venue } = ctx,
    p = venue.stations.fins,
    f = venue.furniture.find((x) => x.kind === "tube-hut") || { hx: 0.75, hz: 1.05 },
    g = w.group(p.x, 0, p.z),
    wood = woodMaterial(w, "#a8743f", 7);
  for (const [dx, dz] of [
    [-f.hx, -f.hz],
    [f.hx, -f.hz],
    [-f.hx, f.hz],
    [f.hx, f.hz],
  ])
    w.box(0.12, 2.3, 0.12, wood, dx, 1.15, dz, 0.02, g);
  w.box(f.hx * 2 + 0.2, 0.12, f.hz * 2 + 0.2, wood, 0, 0.06, 0, 0.02, g);
  // A striped canopy.
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(f.hx * 2 + 0.6, (f.hz * 2 + 0.6) / 6),
      w.mat(i % 2 ? CREAM : TEAL, { side: THREE.DoubleSide, roughness: 0.8 }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, 2.32, -f.hz - 0.3 + ((i + 0.5) * (f.hz * 2 + 0.6)) / 6);
    m.castShadow = true;
    g.add(m);
  }
  tubeStack(w, venue, { x: p.x + 0.15, y: 0.2, z: p.z });
  const sign = w.textPlane("TUBES", 1.3, 0.4, "#1f9aa0", "#ffc93c", f.hx + 0.08, 1.85, 0, g, 56);
  sign.rotation.y = Math.PI / 2;
}

// The tube hut's tubes, stacked from `foot` (one for each tube in the hut: `finPairs`, hidden as they are taken), its hit box and
// label.
export function tubeStack(w, venue, foot) {
  const p = venue.stations.fins,
    count = venue.tubes ?? 5,
    g = w.group(foot.x, foot.y, foot.z);
  w.finPairs = [];
  for (let i = 0; i < count; i++) {
    const tube = tubeObject(w, i, 0.8);
    tube.position.set(0, i * 0.25, ((i % 2) - 0.5) * 0.12);
    g.add(tube);
    w.finPairs.push(tube);
  }
  stationHit(w, { kind: "station", item: "fins" }, p, 2.4, 2.4, Math.PI / 2);
  w.labels.push({ text: "E · TUBE HUT", x: p.x, y: 2.8, z: p.z });
}

// The Surf Shack at the right end of the beach: a counter under a thatched roof, SURF SHACK on a board, surfboards against it.
function surfShack(ctx) {
  const { w, venue } = ctx,
    f = venue.furniture.find((x) => x.kind === "surf-shack");
  if (!f) return;
  const g = w.group(f.x, 0, f.z),
    wood = woodMaterial(w, "#b9824a", 17);
  w.box(f.hx * 2, 1.05, f.hz * 2, wood, 0, 0.52, 0, 0.05, g);
  w.box(f.hx * 2 + 0.2, 0.1, f.hz * 2 + 0.25, CREAM, 0, 1.08, 0, 0.03, g);
  for (const [dx, dz] of [
    [-f.hx, -f.hz],
    [f.hx, -f.hz],
    [-f.hx, f.hz],
    [f.hx, f.hz],
  ])
    w.box(0.1, 2.4, 0.1, wood, dx, 1.2, dz, 0.02, g);
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.hypot(f.hx, f.hz) + 0.6, 1.0, 4, 1),
    w.mat(0xd2a25c, { roughness: 1 }),
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 2.85;
  roof.castShadow = true;
  g.add(roof);
  const sign = w.textPlane("SURF SHACK", 2.2, 0.42, "#e2574a", "#fff1d8", f.hx + 0.06, 1.95, 0, g, 56);
  sign.rotation.y = Math.PI / 2;
  // Two surfboards leaning on its side.
  for (const [dz, turn] of [
    [-f.hz - 0.25, 0.25],
    [-f.hz - 0.55, -0.15],
  ]) {
    const b = propModel("surfboard", { height: 2.0 }, (stand) =>
      w.box(0.5, 2.0, 0.08, CORAL, 0, 1.0, 0, 0.2, stand),
    );
    b.position.set(0.3, 0, dz);
    b.rotation.set(0, turn, 0.12);
    g.add(b);
  }
}

// A rack of surfboards standing by the gate.
function surfRack(ctx) {
  const { w, venue } = ctx,
    f = venue.furniture.find((x) => x.kind === "surf-rack");
  if (!f) return;
  const g = w.group(f.x, 0, f.z),
    wood = woodMaterial(w, "#8f5e33", 5);
  w.box(f.hx * 2, 0.12, 0.5, wood, 0, 0.3, 0, 0.03, g);
  w.box(f.hx * 2, 0.08, 0.08, wood, 0, 1.25, 0.18, 0.02, g);
  for (const dx of [-f.hx, f.hx]) w.box(0.1, 1.3, 0.1, wood, dx, 0.65, 0.18, 0.02, g);
  for (let i = 0; i < 4; i++) {
    const b = propModel("surfboard", { height: 1.95 }, (stand) =>
      w.box(0.5, 1.95, 0.08, [CORAL, TEAL, SUN, CREAM][i], 0, 0.98, 0, 0.2, stand),
    );
    b.position.set(-f.hx + 0.35 + i * ((f.hx * 2 - 0.7) / 3), 0.05, -0.02);
    b.rotation.set(-0.12, Math.PI / 2 + (i - 1.5) * 0.08, 0);
    g.add(b);
  }
}

// ---- outside the walls ------------------------------------------------------------------------------------------------------

function outside(ctx) {
  const { venue, rand } = ctx,
    room = venue.room;
  // Palms along the walls, outside, and a few clumps of bushes.
  for (let i = 0; i < 9; i++)
    swayPalm(ctx, room.minX - 2.5 - rand() * 3, -14 + i * 3.4, 5 + rand() * 1.5, i * 2.1);
  for (let i = 0; i < 6; i++)
    swayPalm(ctx, -12 + i * 5, room.maxZ + 2.5 + rand() * 2, 5 + rand(), i * 3.3 + 1);
  for (let i = 0; i < 6; i++)
    swayPalm(ctx, -12 + i * 5.2, room.minZ - 2.5 - rand() * 2, 5 + rand(), i * 1.7 + 2);
  for (let i = 0; i < 5; i++)
    swayPalm(ctx, room.maxX + 1.5 + rand() * 3, -12 + i * 6, 6 + rand() * 1.5, i * 2.9);
}

// ---- picking ---------------------------------------------------------------------------------------------------------------------

// The water is the one "lane": an invisible plane for clicks, and a highlight with a rim for the guidance (scene.mjs drives them
// as `riverHighlight` and `riverRim`, as for the Lazy River's water).
export function pickVolume(ctx) {
  const { w } = ctx,
    sizeX = WAVE.halfX * 2,
    sizeZ = ENDZ * 2;
  const pick = new THREE.Mesh(
    new THREE.PlaneGeometry(sizeX, sizeZ),
    new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }),
  );
  pick.rotation.x = -Math.PI / 2;
  pick.position.set(0, -0.12, 0);
  pick.userData = { kind: "lane", lane: 0 };
  w.scene.add(pick);
  w.clickables.push(pick);
  const glow = placeFill(w, new THREE.PlaneGeometry(sizeX - 0.2, sizeZ - 0.2).rotateX(-Math.PI / 2), -1000, [
    0,
    sizeX / 2 - 0.1,
    sizeZ / 2 - 0.1,
  ]);
  glow.position.set(0, -0.1, 0);
  w.scene.add(glow);
  w.riverHighlight = glow;
  const x = WAVE.halfX - 0.1,
    z = ENDZ - 0.1;
  w.riverRim = placeRim(
    w,
    [
      [
        [-x, -z],
        [x, -z],
        [x, z],
        [-x, z],
      ].map(([a, b]) => ({ x: a, y: -0.08, z: b })),
    ],
    0.4,
  );
  w.scene.add(w.riverRim);
}

export { depthAt };
