// Every static thing of a pool in one draw (the art pass, 26 December 2026): one file of shapes on one set of pictures
// (dist/assets/things/atlas.glb, tools/art/things/atlas.py), drawn as one BatchedMesh per pool, and every sign's lettering as one
// mesh on one picture. Each pool paints them its own way (PALETTES: the atlas's tint mask; what carries a meaning, a red cross or
// chlorine's yellow, is not masked), and they take the venue's lamps after dusk as its own model does (scene/dressed.mjs).
import { THREE, letterPlate } from "./kit.mjs";
import { inPart, partOf } from "./parts.mjs";

export const THINGS_FILE = "things/atlas.glb";

// One table: each pool's paint (the painted panels, teal as made), frame (the wood) and second cloth (the parasols' other
// panels). null keeps the thing as it was painted.
export const PALETTES = {
  club: [0x2f6b4f, null, 0xf2e6c8],
  resort: [0x2f66b4, null, 0xf4f4f0],
  lagoon: [0x2f7d52, 0xc7a15a, 0xf2e6c4],
  aquatic: [0x21417a, 0xe6e9ee, 0xc23340],
  disco: [0x23202e, 0xb8903c, 0xb8379a],
  kids: [0x74ccaa, 0xf3a57c, 0xf6e27a],
  senior: [0x1f6e58, 0xb8903c, 0xeae4d0],
  river: [0x55743a, 0x86582f, 0xc9b27a],
  wave: [0x2a9a98, 0xf0deb8, 0xe8705a],
  beach: [0x7aa3b6, 0xb3a288, 0xf0e6d0],
  roof: [0xc7a574, 0x98603a, 0xc99a34],
  cruise: [0x203c66, 0xe9ebee, 0xf4f4f0],
  onsen: [0x9c322c, 0x4a3226, 0xeadfc8],
  dive: [0x2f7d4e, 0xeeeade, 0xf4f4ee],
  arena: [0x7a1c30, 0xbd9642, 0xcfa94c],
};

let atlas = null,
  loading = null;
export const thingsReady = () => !!atlas;
const wanted = () => typeof Image === "function" && !globalThis.__poolTuning?.has?.("nomodels");
export function loadThings(base = new URL("../assets/", import.meta.url).href) {
  if (atlas) return Promise.resolve(atlas);
  loading ||= (async () => {
    const { GLTFLoader } = await import("../assets/GLTFLoader.js");
    return useThings((await new GLTFLoader().loadAsync(base + THINGS_FILE)).scene);
  })().catch((error) => {
    console.warn("The things did not load; the simple ones stay.", error);
    loading = null;
    return null;
  });
  return loading;
}
// (the loaded scene, or a check's parsed one)
export function useThings(scene) {
  const shapes = new Map();
  let material = null;
  for (const mesh of scene.children) {
    if (!mesh.isMesh) continue;
    mesh.geometry.computeBoundingBox();
    shapes.set(mesh.name, mesh.geometry);
    material ||= mesh.material;
  }
  atlas = { shapes, material };
  return atlas;
}
export const shapeOf = (name) => atlas?.shapes.get(name) || null;

// Do `place` now if the things are here; if they are on their way and `later` (nothing else stands there for good), when they
// arrive, unless the pool has gone meanwhile. True when done now.
export function whenThings(w, place, later = true) {
  if (atlas) return (place(), true);
  if (later && wanted()) {
    const pool = w.textures, // (a new list for each pool built)
      key = w.partKey; // (a station's: parts.mjs)
    loadThings().then((a) => a && w.textures === pool && inPart(w, key, place));
  }
  return false;
}

// The pool's one material: the atlas, the palette under its mask, the venue's lamps.
function material(w) {
  const source = atlas.material,
    m = new THREE.MeshStandardMaterial({
      map: source.map,
      normalMap: source.normalMap,
      roughnessMap: source.roughnessMap,
      aoMap: source.aoMap,
      aoMapIntensity: 0.6,
      roughness: 1,
      metalness: 0.06,
    });
  m.name = "things";
  w.textures?.push(source.map, source.normalMap, source.roughnessMap);
  const palette = PALETTES[w.venue?.id] || [null, null, null],
    lamps = w.thingLamps,
    lit = !!lamps?.lampCount.value;
  const U = {
    uPaint: { value: new THREE.Color(palette[0] ?? 0x2f8f90) },
    uFrame: { value: new THREE.Color(palette[1] ?? 0) },
    uCloth: { value: new THREE.Color(palette[2] ?? 0xf2e6c8) },
    uUse: { value: new THREE.Vector2(palette[0] === null ? 0 : 1, palette[1] === null ? 0 : 1) },
  };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    if (lit)
      Object.assign(shader.uniforms, {
        uLamps: lamps.lamps,
        uLampCount: lamps.lampCount,
        uLampColor: lamps.lampColor,
        uNight: lamps.night,
      });
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec3 _paint;
        attribute vec3 _frame;
        uniform vec3 uPaint;
        uniform vec3 uFrame;
        uniform vec2 uUse;
        varying vec3 vPaint;
        varying vec3 vFrame;
        ${lit ? "varying vec3 vThing;" : ""}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vPaint = mix(_paint, uPaint, uUse.x);
        vFrame = mix(_frame, uFrame, uUse.y);
        ${
          lit
            ? `vec4 at_ = vec4(transformed, 1.0);
        #ifdef USE_BATCHING
        at_ = batchingMatrix * at_;
        #endif
        vThing = at_.xyz;`
            : ""
        }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vPaint;
        varying vec3 vFrame;
        uniform vec3 uCloth;
        ${
          lit
            ? `varying vec3 vThing;
        uniform vec4 uLamps[24];
        uniform int uLampCount;
        uniform vec3 uLampColor;
        uniform float uNight;`
            : ""
        }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        float tint_ = texture2D(roughnessMap, vRoughnessMapUv).b;
        if (tint_ > 0.75) diffuseColor.rgb *= vPaint * 2.0;
        else if (tint_ > 0.38) diffuseColor.rgb *= vFrame * 2.0;
        else if (tint_ > 0.12) diffuseColor.rgb *= uCloth * 2.0;`,
      )
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        ${
          lit
            ? `if (uNight > 0.0) {
          vec3 facing_ = normalize(inverseTransformDirection(normal, viewMatrix));
          float glow = 0.0;
          for (int i = 0; i < 24; i++) {
            if (i >= uLampCount) break;
            vec3 d = uLamps[i].xyz - vThing;
            float dist2 = dot(d, d);
            glow += uLamps[i].w / (1.0 + dist2 * 0.9) * smoothstep(42.0, 4.0, dist2) * clamp(dot(facing_, normalize(d)) * 0.7 + 0.3, 0.0, 1.0);
          }
          reflectedLight.directDiffuse += diffuseColor.rgb * uLampColor * glow * uNight * 0.8;
        }`
            : ""
        }`,
      );
  };
  m.customProgramCacheKey = () => "things:" + lit;
  return m;
}

const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _up = new THREE.Vector3(0, 1, 0),
  _c = new THREE.Color();

function batchOf(w) {
  if (w.things && w.things.parent === w.scene) return w.things;
  let vertices = 0,
    indices = 0;
  for (const g of atlas.shapes.values()) {
    vertices += g.attributes.position.count;
    indices += g.index.count;
  }
  const batch = new THREE.BatchedMesh(96, vertices, indices, material(w));
  batch.name = "thing:batch";
  batch.userData.thing = true;
  batch.userData.ids = new Map([...atlas.shapes].map(([name, g]) => [name, batch.addGeometry(g)]));
  batch.castShadow = batch.receiveShadow = true;
  batch.sortObjects = false; // (all solid: no sorting every frame)
  w.scene.add(batch);
  (w.liveProps ||= []).push(batch);
  return (w.things = batch);
}

// A thing in the pool: its foot at x, z (y), turned (its front is +z turned so), `color` multiplying all of it (the fins).
// Returns the batch and its instance, for what hides one later.
export function placeThing(w, name, { x, y = 0, z, turn = 0, scale = 1, color = null }) {
  const batch = batchOf(w),
    id = batch.addInstance(batch.userData.ids.get(name));
  _s.setScalar(scale);
  batch.setMatrixAt(id, _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(_up, turn), _s));
  partOf(w)?.instances.push({ batch, id, m: null });
  if (color !== null) batch.setColorAt(id, _c.set(color).multiplyScalar(1.5)); // (its grey is mid-toned)
  return { batch, id };
}

// ---- the lettering ----------------------------------------------------------------------------------------------------------
const SIGNS = 24,
  SLOT_W = 512,
  SLOT_H = 128;
function signsOf(w) {
  if (w.signBoard && w.signBoard.mesh.parent === w.scene) return w.signBoard;
  const canvas = document.createElement("canvas");
  canvas.width = SLOT_W * 2;
  canvas.height = SLOT_H * (SIGNS / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  w.textures?.push(texture);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SIGNS * 4 * 3), 3));
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(SIGNS * 4 * 2), 2));
  const index = [];
  for (let i = 0; i < SIGNS; i++) index.push(...[0, 1, 2, 2, 1, 3].map((k) => i * 4 + k));
  g.setIndex(index);
  g.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
  mesh.name = "thing:signs";
  mesh.userData.thing = true;
  mesh.frustumCulled = false;
  w.scene.add(mesh);
  (w.liveProps ||= []).push(mesh);
  return (w.signBoard = { mesh, canvas, texture, count: 0 });
}
// A sign `width` by `height` at (x, y, z) of a thing standing at `place` {x, z, turn}, facing its front (and `face` turned on it).
export function placeSign(w, place, { x = 0, y, z, width, height, words, ink, face = 0, paper = "#f4ead0" }) {
  const board = signsOf(w),
    n = board.count++;
  if (n >= SIGNS) return;
  const ctx = board.canvas.getContext("2d"),
    cx = (n % 2) * SLOT_W,
    cy = Math.floor(n / 2) * SLOT_H,
    // (the slot is used in the sign's own shape, so the letters are never stretched)
    wide = Math.min(SLOT_W, SLOT_H * (width / height)),
    high = wide * (height / width);
  ctx.fillStyle = paper;
  ctx.fillRect(cx, cy, wide, high);
  ctx.fillStyle = ink;
  letterPlate(ctx, words, cx + wide / 2, cy + high / 2, wide * 0.9, high * 0.64);
  board.texture.needsUpdate = true;
  const position = board.mesh.geometry.attributes.position,
    uv = board.mesh.geometry.attributes.uv;
  _m.compose(_p.set(place.x, 0, place.z), _q.setFromAxisAngle(_up, place.turn || 0), _s.setScalar(1));
  const c = Math.cos(face),
    s = Math.sin(face);
  [
    [-0.5, 0.5],
    [-0.5, -0.5],
    [0.5, 0.5],
    [0.5, -0.5],
  ].forEach(([u, v], k) => {
    _p.set(x + u * width * c, y + v * height, z - u * width * s).applyMatrix4(_m);
    position.setXYZ(n * 4 + k, _p.x, _p.y, _p.z);
    uv.setXY(
      n * 4 + k,
      (cx + (u + 0.5) * wide) / board.canvas.width,
      1 - (cy + (0.5 - v) * high) / board.canvas.height,
    );
  });
  position.needsUpdate = uv.needsUpdate = true;
  board.mesh.geometry.setDrawRange(0, board.count * 6);
  partOf(w)?.signs.push({ n, p: null });
}
