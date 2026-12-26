// The water of every pool (25 December 2026, the art pass: "water is the hero"): one surface shader, the light it throws on what lies
// under it (caustics), and the rings and wakes round whatever moves in it. Each pool is a row of `WATER_LOOKS` and, where its water
// has a shape of its own (the river's current, the wave machine, the sea), a few lines of GLSL it hands in.
//
// The surface sees what is behind it through the picture pipeline's copy of the scene (`w.picture.frame`, scene/picture.mjs): it
// bends it, takes colour out of it by the depth of water the eye looks through, and mirrors the room (`w.picture.probe`). Without the
// pipeline (Low quality, the checks) the same shader blends over the basin instead. Nothing here touches the simulation.
import { strip } from "./trial.mjs";
import * as THREE from "../assets/three.module.js";

// ---------------------------------------------------------------------------------------------------------------------------------
// The two pictures (tools/art/water-textures.py): the web of light, and the surface's slopes with a lace of foam. One of each for
// the whole game; a venue's world lists them among its textures, so they leave the graphics card with the venue.
function picture(name) {
  if (!globalThis.document?.createElementNS) return new THREE.Texture(); // (the checks have no pictures)
  const t = new THREE.TextureLoader().load(new URL(`../assets/water/${name}.webp`, import.meta.url).href);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
let pictures = null;
export function waterPictures() {
  return (pictures ||= { caustics: picture("caustics"), surface: picture("surface") });
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Caustics. `causticLight(p, t)` is the extra sunlight at a world point under water: 0 is none, above 0 a bright line, a little
// below 0 the darker water between lines. It is projected along the sun's refracted ray from the surface (uCausticSun), so a wall
// gets slanting ripples of light, never upright bars. Two copies of one picture move against each other; where both are bright is a
// knot of light, so no line is ever seen to repeat.
export const CAUSTIC_GLSL = `
uniform sampler2D tCaustic;
uniform vec4 uCausticSun; // x, z: metres the light moves sideways per metre of depth; y: the water's height; w: 1 / tile size
uniform float uRays; // how strong this pool's web is
// (on solid things the web is read inside a branch that most of the screen does not take, so its pixel's footprint is worked out
// outside and handed in: with the card's own, a driver may read the picture for every pixel after all)
#ifdef CAUSTIC_GRAD
vec2 causticDx = vec2(0.0), causticDy = vec2(0.0);
#define causticRead(uv, gx, gy, bias) textureGrad(tCaustic, uv, (gx) * exp2(bias), (gy) * exp2(bias))
#else
#define causticRead(uv, gx, gy, bias) texture2D(tCaustic, uv, bias)
#endif
vec3 causticLight(vec3 p, float t) {
  float down = max(uCausticSun.y - p.y, 0.0);
  vec2 q = (p.xz + uCausticSun.xz * down) * uCausticSun.w;
  q += 0.035 * vec2(sin(q.y * 4.3 + t * 0.53), sin(q.x * 3.7 - t * 0.41));
  float soft = min(down * 0.25, 0.8) - 0.55; // (a sharper mip than the card would take: fine lines, not soap)
  vec3 a = causticRead(q + vec2(t * 0.019, t * 0.013), causticDx, causticDy, soft).rgb;
#ifdef WATER_LITE
  vec3 b = a.gbr; // (water=lite: no second read of the web)
#else
  mat2 turn = mat2(0.968, 0.726, -0.726, 0.968); // (turned and 1.21 times as fine)
  vec3 b = causticRead(turn * q - vec2(t * 0.016, t * 0.021), turn * causticDx, turn * causticDy, soft).rgb;
#endif
  // one crisp web, its knots lit unevenly by the other layer, so that no line is seen to repeat
  vec3 c = a * (0.55 + 2.1 * b) + b * 0.12;
  // gathered in places: broad patches of bright web and patches nearly without
  vec2 w = p.xz * 0.62;
  float bunch = sin(w.x * 1.3 + sin(w.y * 0.9 + t * 0.21) * 1.7) + sin(w.y * 1.1 - sin(w.x * 0.7 - t * 0.17) * 1.9);
  c *= 0.3 + 1.3 * smoothstep(-0.9, 0.9, bunch);
  // (at the player's distance a third less contrast: a web, not a net)
  float fade = 1.0 - 0.12 * smoothstep(7.0, 20.0, distance(cameraPosition, p));
  return (c * (1.0 - down * 0.12) - 0.18) * fade * uRays;
}`;

// How the sun comes into the water, for the caustics: sideways metres per metre of depth.
const SUN_DRIFT = [0.62, -0.52];

// The uniforms a shader that includes CAUSTIC_GLSL needs (with `uTime` and `uCaustic`, the pool's own). One set per world.
export function causticUniforms(w) {
  const u = w.poolUniforms,
    pics = waterPictures();
  if (!u.tCaustic) {
    u.tCaustic = { value: pics.caustics };
    u.uCausticSun = { value: new THREE.Vector4(SUN_DRIFT[0], -0.25, SUN_DRIFT[1], 1 / 3.6) };
    u.uRays = { value: 1 };
    w.textures?.push(pics.caustics);
  }
  return {
    uTime: u.uTime,
    uCaustic: u.uCaustic,
    tCaustic: u.tCaustic,
    uCausticSun: u.uCausticSun,
    uRays: u.uRays,
  };
}

// Put the caustics on a lit material's shader: they are sunlight, so they multiply the direct light (bright in the sunny patches,
// faint in the shade) with a little of their own for the sky. `position` is a varying with the world position, `under` a GLSL
// expression from 0 to 1 that says where there is water. `color`, `extra` and `head` let a venue's shader add to it.
export function addCaustics(w, shader, { position, under = "1.0", strength = 1, ambient = 0.35 }) {
  Object.assign(shader.uniforms, causticUniforms(w));
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>\n#ifndef USE_CAUSTICS\n#define USE_CAUSTICS\n#define CAUSTIC_GRAD\nuniform float uTime;\nuniform float uCaustic;${CAUSTIC_GLSL}\n#endif`,
    )
    .replace(
      "#include <lights_fragment_end>",
      `#include <lights_fragment_end>
      {
        float wet = (${under}) * uCaustic * ${(strength * 1.3).toFixed(3)};
        vec3 px = dFdx(${position}), py = dFdy(${position});
        if (${strip.web ? "false && " : ""}wet > 0.001) {
          causticDx = (px.xz - uCausticSun.xz * px.y) * uCausticSun.w;
          causticDy = (py.xz - uCausticSun.xz * py.y) * uCausticSun.w;
          vec3 rays = causticLight(${position}, uTime) * wet;
          reflectedLight.directDiffuse *= max(vec3(0.0), 1.0 + rays * 2.6);
          reflectedLight.indirectDiffuse *= max(vec3(0.0), 1.0 + rays * ${ambient.toFixed(3)});
          reflectedLight.indirectDiffuse += diffuseColor.rgb * max(rays, vec3(0.0)) * ${(ambient * 0.25).toFixed(3)};
        }
      }`,
    );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Every pool's water. `absorb`: light lost per metre of water (red, green, blue). `haze`: how fast the water's own colour comes in
// with depth. `tint`: a multiplier on that colour (the look's shallow and deep colours). `swell`: height of the long slow waves (m).
// `ripple`: steepness of the small ones, `size`: metres a ripple tile covers, `speed` their pace. `reflect`, `glint`: the mirror and
// the sun's sparkle. `caustic`: the metres one caustic tile covers. `foam`: width of the line against walls (m). `murk`: how milky
// (nothing shows through at 1). `wake`: how strongly bodies disturb it.
const BASE = {
  absorb: [0.3, 0.055, 0.045],
  haze: 0.22,
  tint: [1, 1, 1],
  swell: 0.012,
  ripple: 0.044,
  size: 3.4,
  speed: 1,
  reflect: 1,
  glint: 1,
  caustic: 3.9,
  foam: 0.13,
  murk: 0,
  wake: 1,
  lift: 1, // how much brighter the floor seen through the water is than it is drawn (the light the water gathers)
  sun: null, // where the glitter's sun stands, when not the look's
  room: null,
  deepEnd: 0, // how much darker and bluer toward the pool's -z end, where the blocks are (a painted depth: the floor is flat)
  mirror: 1, // how strong the probe's picture of the room comes back
  maxMirror: 0.45, // the most of the surface the mirror takes, seen along it
  spark: 0, // glints of sun gathered toward the far end
  rays: 1, // the strength of the web of light
  glows: 0, // soft pools of coloured light on the bottom (the disco's)
  rim: 0, // how much lighter the water is toward its walls
  web: 0.3, // how much of the web of light is seen in the water apart from the sun (the floor's own caustics are the sun's)
  panes: 9,
};
export const WATER_LOOKS = {
  // `room`: what an indoor pool mirrors while there is no probe of the venue: [wall, windows, roof] in linear light, and how many
  // window panes go round. Outdoors the look's sky is mirrored.
  club: {
    mirror: 0.5,
    maxMirror: 0.4,
    spark: 1,
    absorb: [0.55, 0.06, 0.055],
    haze: 0.46,
    tint: [0.6, 0.95, 1.05],
    lift: 1.15,
    sun: [0.76, 0.6, -0.22],
    room: [
      [0.025, 0.11, 0.08],
      [0.72, 0.62, 0.47],
      [0.1, 0.07, 0.045],
    ],
    reflect: 0.85,
    web: 0.65,
    caustic: 2.8,
    deepEnd: 1,
    panes: 11,
  },
  resort: {
    spark: 1,
    deepEnd: 0.9,
    absorb: [0.62, 0.075, 0.055],
    haze: 0.42,
    tint: [0.6, 0.95, 1.05],
    caustic: 3.7,
    web: 0.85,
  },
  lagoon: {
    spark: 1,
    web: 0.85,
    deepEnd: 0.8,
    absorb: [0.55, 0.07, 0.1],
    haze: 0.36,
    tint: [1.0, 1.02, 0.9],
    reflect: 1.15,
  },
  aquatic: {
    spark: 1,
    deepEnd: 0.8,
    absorb: [0.7, 0.085, 0.07],
    haze: 0.42,
    tint: [0.6, 1.05, 1.0],
    lift: 1.1,
    ripple: 0.05,
    web: 0.75,
  },
  disco: {
    absorb: [0.62, 0.07, 0.075],
    haze: 0.34,
    tint: [0.7, 1.3, 0.95],
    reflect: 0.9,
    maxMirror: 0.24,
    glint: 0.5,
    web: 0.45,
    rays: 0.55,
    caustic: 3.0,
    glows: 1,
  },
  kids: { spark: 0.6, deepEnd: 0.35, web: 0.45, absorb: [0.4, 0.045, 0.045], haze: 0.24, swell: 0.01 },
  senior: {
    absorb: [0.85, 0.13, 0.2],
    haze: 0.62,
    lift: 0.85,
    web: 0.22,
    ripple: 0.038,
    speed: 0.7,
    reflect: 1.15,
  },
  arena: {
    spark: 1,
    deepEnd: 0.7,
    absorb: [0.55, 0.11, 0.04],
    haze: 0.34,
    web: 0.75,
    lift: 1.15,
    tint: [0.7, 0.85, 1.1],
    glint: 1.5,
  },
  dive: {
    absorb: [0.72, 0.068, 0.068],
    haze: 0.24,
    tint: [0.55, 1.18, 0.96],
    foam: 0.1,
    mirror: 0.7,
    maxMirror: 0.42,
    deepEnd: 0,
    rim: 0.45,
  },
  tub: { absorb: [0.3, 0.05, 0.05], haze: 0.35, size: 1.4, speed: 1.6, ripple: 0.09, caustic: 2 },
  // (the round hot tubs of the ship and of Senior Aqua Fit, scene/tub.mjs: milky enough that nothing under it shows)
  spa: {
    absorb: [0.3, 0.05, 0.05],
    haze: 0.35,
    size: 1.1,
    speed: 1.7,
    ripple: 0.11,
    caustic: 1.6,
    murk: 0.72,
    foam: 0.07,
  },
  river: {
    absorb: [1.1, 0.13, 0.17],
    haze: 0.62,
    tint: [0.45, 1.0, 0.92],
    size: 2.8,
    ripple: 0.06,
    foam: 0.2,
    web: 0.6,
    lift: 1.1,
    mirror: 0.6,
    maxMirror: 0.34,
  },
  wave: {
    absorb: [0.34, 0.07, 0.045],
    haze: 0.24,
    ripple: 0.07,
    size: 4.2,
    foam: 0.24,
    web: 0.14,
    caustic: 2.4,
    rays: 0.6,
  },
  beach: {
    absorb: [0.42, 0.06, 0.07],
    haze: 0.36,
    tint: [0.7, 1.15, 1.12],
    lift: 1.6,
    size: 4.6,
    ripple: 0.06,
    caustic: 3.2,
    foam: 0.05,
    mirror: 0.55,
    maxMirror: 0.2,
    web: 0.5,
    glint: 0.9,
    sun: [0.8, 0.5, -0.15],
  },
  roof: {
    absorb: [0.8, 0.1, 0.09],
    haze: 0.36,
    tint: [0.5, 1.0, 1.05],
    lift: 1.7,
    web: 0.9,
    reflect: 0.8,
    mirror: 0.55,
    maxMirror: 0.36,
    ripple: 0.032,
    speed: 0.8,
  },
  cruise: {
    spark: 0.8,
    absorb: [0.55, 0.06, 0.06],
    haze: 0.3,
    ripple: 0.055,
    glint: 1.4,
    mirror: 0.6,
    maxMirror: 0.4,
    deepEnd: 0.4,
  },
  onsen: {
    web: 0.6,
    absorb: [0.5, 0.16, 0.14],
    haze: 1.3,
    ripple: 0.04,
    speed: 0.6,
    murk: 0.62,
    reflect: 0.9,
    foam: 0.1,
  },
  menu: { absorb: [0.9, 0.5, 0.4], haze: 0.5, ripple: 0.03, speed: 0.6, reflect: 2.2 },
  // (the plant room's flood: murky, shallow, mirroring the room from its own probe: scene/leak-art.mjs)
  leak: {
    absorb: [0.4, 0.12, 0.1],
    haze: 0.3,
    size: 1.6,
    ripple: 0.06,
    speed: 1.3,
    reflect: 2.6,
    murk: 0.88,
    foam: 0.05,
  },
};
export const waterLook = (name) => ({ ...BASE, ...(WATER_LOOKS[name] || {}) });

// ---------------------------------------------------------------------------------------------------------------------------------
// Rings and wakes: a small height field over the pool's rectangle, stepped on the graphics card. Red is height, green its speed,
// blue foam. Whatever moves in the water pushes it (`gather`); the rain drops into it in a storm.
const SOURCES = 24;
const SIM_FRAGMENT = `
precision highp float;
uniform sampler2D tState;
uniform vec2 uTexel;
uniform vec2 uSpan;
uniform vec4 uSrc[${SOURCES}];
uniform float uFoamSrc[${SOURCES}];
uniform int uCount;
uniform float uRain;
uniform float uSeed;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.7, 289.3))) * 43758.5453); }
void main() {
  vec3 s = texture2D(tState, vUv).rgb;
  vec4 n = vec4(
    texture2D(tState, vUv - vec2(uTexel.x, 0.0)).r, texture2D(tState, vUv + vec2(uTexel.x, 0.0)).r,
    texture2D(tState, vUv - vec2(0.0, uTexel.y)).r, texture2D(tState, vUv + vec2(0.0, uTexel.y)).r);
  float h = s.r, v = s.g, foam = s.b;
  v += ((n.x + n.y + n.z + n.w) * 0.25 - h) * 0.7;
  v *= 0.988;
  h = mix(h + v, (n.x + n.y + n.z + n.w) * 0.25, 0.12) * 0.993; // (a little smoothing, or a push rings at every texel)
  vec2 m = vUv * uSpan;
  for (int i = 0; i < ${SOURCES}; i++) {
    if (i >= uCount) break;
    float d = length(m - uSrc[i].xy) / uSrc[i].z;
    if (d < 1.0) {
      float k = 0.5 + 0.5 * cos(d * 3.14159);
      h += uSrc[i].w * k;
      foam += uFoamSrc[i] * k;
    }
  }
  if (uRain > 0.0) {
    vec2 cell = floor(vUv / uTexel / 3.0);
    if (hash(cell + uSeed) > 1.0 - uRain * 0.004) h -= 0.012;
  }
  gl_FragColor = vec4(clamp(h, -0.4, 0.4), clamp(v, -0.2, 0.2), clamp(foam * 0.989 - 0.0008, 0.0, 1.0), 1.0);
}`;

class Ripples {
  constructor(rect, texels) {
    const span = new THREE.Vector2(rect.z, rect.w);
    const per = texels / Math.max(span.x, span.y);
    const wide = Math.max(32, Math.round(span.x * per)),
      tall = Math.max(32, Math.round(span.y * per));
    const make = () =>
      new THREE.WebGLRenderTarget(wide, tall, {
        type: THREE.HalfFloatType,
        depthBuffer: false,
        stencilBuffer: false,
      });
    this.a = make();
    this.b = make();
    this.uniforms = {
      tState: { value: null },
      uTexel: { value: new THREE.Vector2(1 / wide, 1 / tall) },
      uSpan: { value: span },
      uSrc: { value: Array.from({ length: SOURCES }, () => new THREE.Vector4(0, 0, 1, 0)) },
      uFoamSrc: { value: new Float32Array(SOURCES) },
      uCount: { value: 0 },
      uRain: { value: 0 },
      uSeed: { value: 0 },
    };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: SIM_FRAGMENT,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
    });
    // (numbers, not colours: the picture pipeline is to leave it be)
    this.material.userData.picturePass = true;
    this.scene = new THREE.Scene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.fresh = true;
  }
  // Push at a place (metres from the rectangle's corner).
  push(x, z, radius, height, foam = 0) {
    const i = this.uniforms.uCount.value;
    if (i >= SOURCES) return;
    this.uniforms.uSrc.value[i].set(x, z, radius, height);
    this.uniforms.uFoamSrc.value[i] = foam;
    this.uniforms.uCount.value = i + 1;
  }
  // Flat at once, whatever fell in (the shift's warm-up, the pool behind the menu): the frame drawn next shows still water.
  still(renderer) {
    const target = renderer.getRenderTarget();
    for (const t of [this.a, this.b]) {
      renderer.setRenderTarget(t);
      renderer.clear();
    }
    renderer.setRenderTarget(target);
    this.uniforms.uCount.value = 0;
    this.fresh = false;
  }
  step(renderer, times) {
    const target = renderer.getRenderTarget(),
      shadows = renderer.shadowMap.autoUpdate,
      reset = renderer.info.autoReset;
    renderer.shadowMap.autoUpdate = false;
    renderer.info.autoReset = false;
    if (this.fresh) {
      renderer.setRenderTarget(this.a);
      renderer.clear();
      renderer.setRenderTarget(this.b);
      renderer.clear();
      this.fresh = false;
    }
    for (let i = 0; i < times; i++) {
      this.uniforms.tState.value = this.a.texture;
      this.uniforms.uSeed.value = (this.uniforms.uSeed.value + 0.137) % 17;
      renderer.setRenderTarget(this.b);
      renderer.render(this.scene, this.camera);
      const t = this.a;
      this.a = this.b;
      this.b = t;
      this.uniforms.uCount.value = 0; // (a push is one step's: the next step only spreads it)
    }
    renderer.setRenderTarget(target);
    renderer.shadowMap.autoUpdate = shadows;
    renderer.info.autoReset = reset;
  }
  dispose() {
    this.a.dispose();
    this.b.dispose();
    this.material.dispose();
    this.quad.geometry.dispose();
  }
}

// What moves in this water: the guests, the coach, and whatever a venue lists in `w.floaters`. Each is remembered by its own object,
// so that a frame makes nothing new.
function watcher(w, mesh, ripples, rect) {
  const at = new THREE.Vector3(),
    inverse = new THREE.Matrix4(),
    seen = new WeakMap();
  let dt = 1 / 60,
    time = 0;
  const one = (object) => {
    if (!object || !object.visible) return;
    at.setFromMatrixPosition(object.matrixWorld).applyMatrix4(inverse);
    const x = at.x - rect.x,
      z = at.z - rect.y;
    let was = seen.get(object);
    if (!was) seen.set(object, (was = { x, y: at.y, z }));
    const inside = x > 0.05 && z > 0.05 && x < rect.z - 0.05 && z < rect.w - 0.05,
      dx = x - was.x,
      dz = z - was.z,
      fell = was.y - at.y;
    was.x = x;
    was.z = z;
    const above = was.y > 0.12;
    was.y = at.y;
    // (the surface lies at 0 in the water's own frame: a swimmer's root is a little under it)
    if (!inside || at.y > 0.12 || at.y < -1.5) return;
    if (above && fell > 0.02) return ripples.push(x, z, 0.85, -0.14, 0.9);
    // (something bigger than a swimmer says how much bigger with `userData.wake`: the reef shark's helper, scene/shark.mjs)
    const big = object.userData.wake || 1;
    const speed = Math.min(big > 1 ? 6 : 3, Math.hypot(dx, dz) / dt);
    if (big > 1 && speed > 0.08 && speed < 5.99) {
      // a broad V: foam piled at the bow, a trough off each shoulder, and the tail churning behind (heading is the way it goes)
      const k = w.water.userData.water.look.wake * big * Math.min(1.6, 0.6 + speed * 0.5),
        froth = 0.016 * big * Math.min(1.5, 0.3 + speed * 0.6),
        ux = dx / dt / speed,
        uz = dz / dt / speed;
      ripples.push(x + ux * 1.6, z + uz * 1.6, 0.45, 0.022 * k, froth);
      for (let side = -1; side <= 1; side += 2)
        ripples.push(
          x + ux * 0.45 - uz * side * 0.95,
          z + uz * 0.45 + ux * side * 0.95,
          0.36,
          -0.012 * k,
          froth * 0.7,
        );
      ripples.push(x - ux * 2.25, z - uz * 2.25, 0.55, 0.018 * Math.sin(time * 14) * k, froth * 1.6);
    } else if (speed > 0.08 && speed < 2.99 && big <= 1) {
      // a swimmer: a push ahead and a trough behind make the V of a wake, and the kick leaves foam
      const k = w.water.userData.water.look.wake;
      ripples.push(x + (dx / dt) * 0.18, z + (dz / dt) * 0.18, 0.38, 0.022 * speed * k);
      ripples.push(x - (dx / dt) * 0.3, z - (dz / dt) * 0.3, 0.42, -0.022 * speed * k, 0.075 * speed * k);
      if (speed > 0.35) {
        // the arms break the water ahead, first one side then the other, and the feet kick it up behind
        const ux = dx / dt / speed,
          uz = dz / dt / speed,
          arm = Math.sin(time * 7 + object.id) > 0 ? 0.3 : -0.3;
        ripples.push(x + ux * 0.45 - uz * arm, z + uz * 0.45 + ux * arm, 0.24, -0.02 * k, 0.16 * k);
        ripples.push(x - ux * 0.75, z - uz * 0.75, 0.3, 0.014 * Math.sin(time * 19) * k, 0.14 * k);
      }
    } else
      ripples.push(
        x,
        z,
        0.48 * big,
        Math.sin(time * 5.2 + x * 3 + z) * 0.006 * w.water.userData.water.look.wake * big,
        // (and the least froth round whoever stands or floats there)
        0.001,
      );
  };
  const guest = (group) => one(group);
  return (seconds, step) => {
    time = seconds;
    dt = Math.max(step, 1 / 120);
    inverse.copy(mesh.matrixWorld).invert();
    const floats = w.floaters;
    // (the big ones first: a step holds only so many pushes, and a crowd of swimmers must not crowd a shark's wake out)
    if (floats) for (let i = 0; i < floats.length; i++) if (floats[i].userData.wake > 1) one(floats[i]);
    w.people?.forEach(guest);
    one(w.coach);
    if (floats) for (let i = 0; i < floats.length; i++) if (!(floats[i].userData.wake > 1)) one(floats[i]);
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
const VERTEX_HEAD = `
uniform float uTime;
uniform float uSwell;
varying vec3 vWorld;
varying vec2 vLocal;
varying vec4 vEx;     // a venue's own: x crest, y foam, z metres to the nearest edge, w free
varying vec2 vSlope;
varying vec3 vAxisX;
varying vec3 vAxisY;
varying vec3 vAxisZ;
varying float vViewZ;
varying float vRise; // how far the surface stands over its rest here (a wave), metres`;
const VERTEX_MAIN = `
void main() {
  vec3 p = position;
  vec2 xz = (modelMatrix * vec4(position, 0.0)).xz + modelMatrix[3].xz;
  vec2 slope = vec2(0.0);
  vec4 ex = vec4(0.0, 0.0, 99.0, 0.0);
  float a = p.x * 1.9 + p.z * 0.7 + uTime * 1.25, b = p.z * 1.45 - p.x * 0.6 + uTime * 0.95;
  p.y += (sin(a) + sin(b)) * uSwell;
  slope += vec2(cos(a) * 1.9 - cos(b) * 0.6, cos(a) * 0.7 + cos(b) * 1.45) * uSwell;
  waterShape(p, slope, ex);
  vec4 world = modelMatrix * vec4(p, 1.0);
  vec4 view = viewMatrix * world;
  vWorld = world.xyz;
  vLocal = p.xz;
  vRise = p.y - position.y;
  vEx = ex;
  vSlope = slope;
  vAxisX = normalize(modelMatrix[0].xyz);
  vAxisY = normalize(modelMatrix[1].xyz);
  vAxisZ = normalize(modelMatrix[2].xyz);
  vViewZ = -view.z;
  gl_Position = projectionMatrix * view;
}`;

const FRAGMENT_HEAD = `
uniform float uTime, uDirty, uBrown, uYellow, uLight, uGlow, uClarity, uCaustic;
uniform float uHalfX, uHalfZ, uBed, uRipple, uSize, uSpeed, uReflect, uGlintK, uHaze, uFoamW, uMurk;
uniform float uHasScene, uHasProbe, uHasRipple;
uniform vec3 uSun, uShallow, uDeep, uSky, uGlint, uAbsorb, uTint;
uniform vec4 uRect;
uniform vec2 uRes, uNearFar, uSpread, uRippleTexel;
uniform sampler2D tSurface, tRipple, tScene, tDepth;
uniform samplerCube tProbe;
uniform vec3 uProbePos, uProbeMin, uProbeMax;
uniform vec3 uRoomLow, uRoomMid, uRoomTop, uGlitter;
uniform float uPanes, uIndoor, uLift, uWeb, uDeepEnd, uMirror, uMaxMirror, uSpark, uRim;
varying vec3 vWorld;
varying vec2 vLocal;
varying vec4 vEx;
varying vec2 vSlope;
varying vec3 vAxisX;
varying vec3 vAxisY;
varying vec3 vAxisZ;
varying float vViewZ;
varying float vRise; // how far the surface stands over its rest here (a wave), metres
float glintK = 1.0; // (a venue's slope hook may soften the sun's sparkle where its waves stand)
float body = 0.0; // 1 where what is seen through the surface is somebody (or a ladder, a rope), not the floor or a wall
vec3 toLinear(vec3 c) { return pow(c, vec3(2.2)); }
float linearDepth(float d) { return uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x)); }
// The copied depth at any point, mixed from the four texels round it: read nearest, a half-size copy steps a texel at a time, and
// the web of light on the floor, placed from it, comes out as zips. (The raw depth is mixed, which is exact across a flat face.)
float sceneDepth(vec2 uv) {
  ivec2 last = textureSize(tDepth, 0) - 1;
  vec2 p = uv * vec2(last + 1) - 0.5, f = fract(p);
  ivec2 i = ivec2(floor(p)), a = clamp(i, ivec2(0), last), b = clamp(i + 1, ivec2(0), last);
  vec4 d = vec4(texelFetch(tDepth, a, 0).r, texelFetch(tDepth, ivec2(b.x, a.y), 0).r,
    texelFetch(tDepth, ivec2(a.x, b.y), 0).r, texelFetch(tDepth, b, 0).r);
  float nearest = linearDepth(f.y < 0.5 ? (f.x < 0.5 ? d.x : d.y) : (f.x < 0.5 ? d.z : d.w));
  float from = linearDepth(min(min(d.x, d.y), min(d.z, d.w))), to = linearDepth(max(max(d.x, d.y), max(d.z, d.w)));
  // (across the edge of a body or a float a mix would be a place that is not there, and draw a fringe round it: nearest there)
  if (to - from > 0.04 * from + 0.1) return nearest;
  return linearDepth(mix(mix(d.x, d.y, f.x), mix(d.z, d.w, f.x), f.y));
}`;

const FRAGMENT_MAIN = `
void main() {
  float t = uTime * uSpeed;
  vec3 toEye = cameraPosition - vWorld;
  float far = length(toEye);
  vec3 V = toEye / far;
  float edge = vEx.z;
  if (uHalfX > 0.0) edge = min(edge, min(uHalfX - abs(vLocal.x), uHalfZ - abs(vLocal.y)));
  float foam = vEx.y;

  // The surface's slope: the long waves (vertex), two layers of ripples that cross, a fine one near the eye, and the rings.
  vec2 q = vLocal / uSize;
  waterFlow(q, t);
  vec3 s1 = texture2D(tSurface, q + vec2(0.031, 0.022) * t).rgb;
  vec3 s2 = texture2D(tSurface, mat2(0.6, 0.8, -0.8, 0.6) * q * 1.93 - vec2(0.047, -0.029) * t).rgb;
#ifdef WATER_LITE
  vec3 s3 = s1; // (water=lite: one ripple layer fewer)
#else
  vec3 s3 = texture2D(tSurface, mat2(0.28, -0.96, 0.96, 0.28) * q * 0.47 + vec2(-0.011, 0.017) * t).rgb;
#endif
  vec2 big = (s3.rg - 0.5) * 2.0, mid = (s1.rg - 0.5) * 2.0, small = (s2.rg - 0.5) * 2.0;
  float near = 1.0 - smoothstep(9.0, 34.0, far);
  vec2 slope = vSlope + (big * 0.9 + mid * (0.45 + 0.35 * near) + small * 0.55 * near) * uRipple;
  float wakeFoam = 0.0;
  if (uHasRipple > 0.5) {
    vec2 r = (vLocal - uRect.xy) / uRect.zw;
    vec3 c = texture2D(tRipple, r).rgb;
    float hx = texture2D(tRipple, r + vec2(uRippleTexel.x, 0.0)).r;
    float hz = texture2D(tRipple, r + vec2(0.0, uRippleTexel.y)).r;
    slope += vec2(hx - c.r, hz - c.r) / (uRippleTexel * uRect.zw) * 1.7;
    wakeFoam = c.b;
  }
  waterSlope(slope);
  vec3 N = normalize(vAxisY - slope.x * vAxisX - slope.y * vAxisZ);
  float NV = max(dot(N, V), 0.04);

  float dirt = max(max(uDirty, uBrown), uYellow);
  float clean = 1.0 - uBrown * 0.85;

  // What is behind the surface, bent; and how much water the eye looks through.
  float down, path, stands;
  vec3 behind = vec3(0.0);
  float lit = 1.0;
  if (uHasScene > 0.5) {
    vec2 uv = gl_FragCoord.xy / uRes;
    float z0 = sceneDepth(uv);
    // (the ripples bend what is behind, a wave's own slope hardly: or whoever stands by its face is drawn out along it like a tail)
    vec2 turn = slope - vSlope * 0.85;
    turn *= min(1.0, 0.25 / max(length(turn), 0.001));
    vec3 bend = (viewMatrix * vec4(normalize(vAxisY - turn.x * vAxisX - turn.y * vAxisZ) - vAxisY, 0.0)).xyz;
    vec2 off = bend.xy * clamp(z0 - vViewZ, 0.0, 1.4) * mix(0.55, 0.3, smoothstep(10.0, 26.0, far)) / max(vViewZ, 2.0);
    float z1 = sceneDepth(uv + off);
    // (what stands out of the water is not bent: something nearer than the surface, or behind it and higher than the water at rest)
    vec3 seen = (toEye / vViewZ - vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * off.x * 2.0 * uSpread.x
      - vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * off.y * 2.0 * uSpread.y) * -z1;
    if (z1 < vViewZ || dot(cameraPosition + seen - vWorld, vAxisY) + max(vRise, 0.0) * 1.2 > 0.03) { off = vec2(0.0); z1 = z0; }
    // (a little of the neighbours, near only: the floor's fine tiles shimmer once bent; far off it would smear the web of light)
    vec2 px = 1.1 / uRes;
    float blur = 0.22 * (1.0 - smoothstep(10.0, 24.0, far));
#ifdef WATER_LITE
    behind = texture2D(tScene, uv + off).rgb;
#else
    behind = texture2D(tScene, uv + off).rgb * (1.0 - 2.0 * blur);
    behind += (texture2D(tScene, uv + off + px).rgb + texture2D(tScene, uv + off - px).rgb) * blur;
#endif

    vec3 point = cameraPosition - toEye * (z1 / vViewZ);
    down = max(dot(vWorld - point, vAxisY), 0.0);
    // (the depth straight behind, not bent: the foam round whatever stands in the water sits where it stands)
    stands = max(dot(toEye, vAxisY), 0.0) * max(z0 - vViewZ, 0.0) / vViewZ;
    float floorAt = vEx.w != 0.0 ? vEx.w : vWorld.y - uBed;
    body = smoothstep(0.14, 0.3, floorAt - min(down, stands)) * smoothstep(0.04, 0.16, edge);
    // (the floor is brightened by the light the water gathers; skin and swimwear keep their own colours)
    // (a bad pixel behind must not spread through the water: not a number or endless is black)
    behind = mix(vec3(0.0), behind, lessThan(abs(behind), vec3(60000.0)));
    behind *= mix(uLift, 1.0, body);
    path = length(point - vWorld);
    // Light on bodies, ropes and ladders under the water (the floor and walls have it from their own materials).
    lit = smoothstep(0.02, 0.45, dot(behind, vec3(0.3, 0.6, 0.1)));
    if (down > 0.04) {
      vec3 rays = causticLight(point, uTime) * uCaustic * smoothstep(0.04, 0.25, down);
      // bodies, ropes and ladders have no caustics of their own; the floor and walls have the sun's, and a little is added for
      // the shade, so that the water never goes flat
      // (a sloping floor, the wave pool's and the beach's: calmer in the last shallows)
      if (vEx.w != 0.0) rays *= mix(0.66, 1.0, smoothstep(0.15, 0.7, down));
      behind *= 1.0 + rays * (body * 0.5 * lit + uWeb * 0.55 * (1.0 - body));
      behind += max(rays, vec3(0.0)) * mix(uShallow, vec3(1.0), 0.45) * uWeb * 0.45 * (1.0 - body);
    }
  } else {
    // (a venue whose floor slopes says how deep it is, ex.w; else the flat bed, shallower at the walls)
    down = vEx.w != 0.0 ? max(vEx.w, 0.0) : smoothstep(0.0, 0.9, edge) * max(vWorld.y - uBed, 0.3);
    path = down / max(V.y, 0.35);
    stands = 9.0;
  }

  // The water's own colour, and what it takes from the light that comes up through it.
  float deepEnd = uDeepEnd * smoothstep(0.35, 1.0, -vLocal.y / max(uHalfZ, 1.0) * 0.8 + 0.45);
  float reach = (path * 0.45 + down * 0.55) * (1.0 + deepEnd * 2.1);
  vec3 keeps = exp(-uAbsorb * reach * (1.0 + dirt * 3.0));
  vec3 own = toLinear(mix(uShallow, uDeep, smoothstep(0.15, 1.6, down))) * uTint;
  own = mix(own, vec3(0.13, 0.22, 0.04), uDirty);
  own = mix(own, vec3(0.12, 0.035, 0.006), uBrown * 0.95);
  own = mix(own, vec3(0.75, 0.55, 0.02), uYellow * 0.85);
  float haze = 1.0 - exp(-uHaze * reach * (1.0 + dirt * 5.0));
  haze = max(haze, max(uMurk, max(max(uDirty * 0.75, uBrown * 0.88), uYellow * 0.6)));
  haze *= 1.0 - uClarity * 0.45 * (1.0 - dirt);
  haze *= 1.0 - 0.82 * body * (1.0 - dirt); // (somebody standing in it is seen through clear water, a touch turquoise)
  vec3 col = behind * keeps * (1.0 - haze) + own * haze * (0.9 + 0.1 * (s3.b));
  float alpha = 1.0;

  // A slow, broad change of tone across the surface, so that no pool is one even sheet.
  vec2 wide = vLocal * 0.42;
  col *= 1.0 + 0.17 * sin(wide.x * 1.3 + sin(wide.y * 0.8 + t * 0.09) * 1.6) * sin(wide.y * 1.1 - t * 0.07 + sin(wide.x * 0.6))
    - 0.22 * deepEnd;

  // Lighter toward the walls (a very deep pool).
  col *= 1.0 + uRim * (1.0 - smoothstep(0.2, 3.0, edge)) * (1.0 - dirt);

  // Crests stand a little brighter.
  col += own * clamp(dot(slope, vec2(-0.6, 0.8)) * 1.4 + vEx.x * 0.6, -0.06, 0.35) * clean;

  // The room in the surface: the probe, its box put right so that windows and lamps stand where they are; else the look's sky.
  // (the mirror breaks up more than the light bends: a room seen in moving water is never one smooth veil)
  // A stylised mirror, seen along the water it is stretched into upright streaks: the slopes toward the eye count for much more.
  vec2 look = normalize(toEye.xz + vec2(1e-4));
  float along = dot(slope, look);
  vec2 torn = slope * 2.2 + look * along * 5.0;
  vec3 R = reflect(-V, normalize(vAxisY - (torn.x * vAxisX + torn.y * vAxisZ)));
  R.y = abs(R.y);
  vec3 mirrored = toLinear(uSky) * mix(vec3(0.85), vec3(0.45, 0.6, 0.95), smoothstep(0.05, 0.8, R.y));
  if (uIndoor > 0.5) {
    // the wall low down, a row of tall windows with their glazing bars above it, the roof overhead
    float round = atan(R.z, R.x) * uPanes / 6.2832;
    float pane = smoothstep(0.08, 0.2, 0.5 - abs(fract(round) - 0.5));
    float high = smoothstep(0.1, 0.17, R.y) * (1.0 - smoothstep(0.5, 0.64, R.y));
    mirrored = mix(uRoomLow, uRoomTop, smoothstep(0.1, 0.55, R.y));
    mirrored = mix(mirrored, uRoomMid, high * pane * (0.85 + 0.15 * step(0.12, abs(fract(R.y * 9.0) - 0.5))));
  }
  if (uHasProbe > 0.5) {
    vec3 inv = 1.0 / (R + vec3(1e-4));
    vec3 reachBox = max((uProbeMax - vWorld) * inv, (uProbeMin - vWorld) * inv);
    float hit = max(min(min(reachBox.x, reachBox.y), reachBox.z), 0.0);
    mirrored = min(textureCube(tProbe, vWorld + R * hit - uProbePos, 1.0).rgb, vec3(2.0)) * uMirror;
  }
  float fresnel = (0.028 + 0.97 * pow(1.0 - NV, 3.6)) * uReflect * clean;
  fresnel = clamp(fresnel, 0.0, uMaxMirror);
  // Seen from low down the pool keeps its own colour: the water's brightens, what is mirrored takes its tint, and the mirror
  // comes in streaks that never cover more than a little under half.
  float grazing = 1.0 - smoothstep(0.12, 0.6, max(dot(vAxisY, V), 0.0));
  col = mix(col, own * 1.2 + col * 0.25, grazing * 0.3 * (1.0 - dirt) * (1.0 - body));
  mirrored = mix(mirrored, mirrored * (own * 1.6 + 0.3) + own * 0.35, 0.55);
  fresnel = min(fresnel, uMaxMirror) * mix(1.0, smoothstep(-0.045, 0.035, along) * 1.25, grazing);
  col = mix(col, mirrored, min(fresnel, 0.45) * (1.0 - 0.65 * body));

  // The sun's glitter: small, soft, and only where the water below is in the light.
  vec3 H = normalize(normalize(uGlitter) + V);
  vec2 rough = slope + (small * 2.4 * near + mid) * uRipple;
  float g = max(dot(normalize(vAxisY - rough.x * vAxisX - rough.y * vAxisZ), H), 0.0);
  float glint = pow(g, 900.0) * 1.0 + pow(g, 120.0) * 0.09;
  glint *= (0.55 + 0.45 * near) * glintK; // (far off it would only twinkle)
  col += toLinear(uGlint) * glint * uGlintK * clean * (0.15 + 0.85 * lit);

  // Glints of sun gathered in two places toward the far end (the lap pools).
  if (uSpark > 0.0 && uHalfX > 0.0) {
    vec2 a = (vLocal - vec2(uHalfX * 0.62, uHalfZ * 0.6)) / vec2(2.1, 2.8);
    vec2 b = (vLocal - vec2(uHalfX * 0.35, uHalfZ * 0.86)) / vec2(1.6, 1.4);
    float cluster = exp(-dot(a, a)) + 0.7 * exp(-dot(b, b));
    // (crests drawn out across the view, soft at their edges, in a haze of light: sun on water, never scraps of paper)
    float crest = texture2D(tSurface, vec2(q.x * 2.6, q.y * 0.7) + vec2(0.05, 0.013) * t).g + s1.r - 1.0;
    float spark = smoothstep(0.1, 0.42, crest) * 0.8 + smoothstep(-0.3, 0.45, crest) * 0.16;
    col += toLinear(uGlint) * spark * cluster * uSpark * clean * uLight * (0.3 + 0.7 * lit) * (1.0 - dirt);
  }

  // Foam: a fine bright line where water meets wall, ladder, rock or body, lace where something has churned it.
  float lace = max(s2.b, s1.b * 0.8);
  // (never one hard pixel: at least two pixels wide, and then as much fainter as it is wider; far off it goes)
  float thin = max(uFoamW, fwidth(edge) * 2.0), afar = 1.0 - smoothstep(10.0, 16.0, far);
  float shore = 1.0 - smoothstep(0.0, thin, edge);
  foam += shore * (0.25 + 0.75 * smoothstep(0.1, 0.7, lace + shore * 0.35 - 0.2)) * uFoamW / thin * mix(0.35, 1.0, afar);
  float churned = smoothstep(0.02, 0.8, wakeFoam);
  foam += churned * (0.18 + 1.0 * smoothstep(0.15, 0.55, lace)) * (1.0 - 0.85 * body);
  if (uHasScene < 0.5) {
    alpha = clamp(mix(0.16, 0.62, smoothstep(0.0, 1.4, down)) + fresnel + glint + max(uMurk, dirt * 0.45), 0.0, 0.97);
    col = own * mix(1.0, 0.85, uClarity) + mirrored * fresnel + toLinear(uGlint) * glint * uGlintK * clean;
    alpha *= 1.0 - uClarity * 0.3 * (1.0 - dirt);
  }
  waterDress(col, foam, alpha, down, edge);
  // Round whoever stands in it: a thin broken line of light on the surface, two to four centimetres, never paint on the skin.
  if (uHasScene > 0.5) {
    float line = (1.0 - smoothstep(0.006, max(0.05, fwidth(stands) * 1.5), stands)) * step(0.0005, stands) * body * afar;
    float broken = smoothstep(0.25, 0.65, max(s2.b, s3.b * 0.9)); // (only here and there: never a belt)
    col = mix(col, vec3(0.8, 0.95, 0.96) * uLight, line * (0.01 + 0.1 * broken));
  }
  foam = clamp(foam, 0.0, 1.0);
  col = mix(col, vec3(0.83, 0.93, 0.93) * mix(1.0, 0.55, uBrown), foam * 0.85);
  alpha = max(alpha, foam * 0.85);

  // Lamps under the water along the long walls, lit in the evening (a blackout kills them).
  if (uGlow > 0.0 && uHalfX > 0.0) {
    float lamp = exp(-(uHalfX - abs(vLocal.x)) * 0.9) * (0.35 + 0.65 * pow(abs(sin(vLocal.y * 0.785398)), 8.0));
    col += vec3(0.06, 0.65, 1.0) * lamp * uGlow * 0.45 * (1.0 - uDirty * 0.6);
  }
  col *= mix(0.05, 1.0, uLight * uLight);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const NO_SHAPE = `void waterShape(inout vec3 p, inout vec2 slope, inout vec4 ex) {}`;
const NO_FLOW = `void waterFlow(inout vec2 q, float t) {}`;
const NO_SLOPE = `void waterSlope(inout vec2 slope) {}`;
const NO_DRESS = `void waterDress(inout vec3 col, inout float foam, inout float alpha, float down, float edge) {}`;
// The disco's light from within (25 December 2026): soft round pools of purple and pink drifting on the bottom, seen where the eye's
// line meets it, so they lie under the water and never float on it.
const GLOW_DRESS = `
void waterDress(inout vec3 col, inout float foam, inout float alpha, float down, float edge) {
  vec3 eye = normalize(cameraPosition - vWorld);
  vec2 at = vLocal - eye.xz / max(eye.y, 0.25) * min(down, 1.6);
  float t = uTime * 0.16;
  vec3 light = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    vec2 c = vec2(sin(t * (0.7 + k * 0.11) + k * 2.4) * uHalfX * 0.72, cos(t * (0.55 + k * 0.09) + k * 1.7) * uHalfZ * 0.78);
    vec2 d = (at - c) / 3.5;
    vec3 tint = mod(k, 3.0) < 0.5 ? vec3(0.75, 0.04, 0.55) : (mod(k, 3.0) < 1.5 ? vec3(0.3, 0.05, 0.85) : vec3(0.55, 0.02, 0.8));
    light += tint * exp(-dot(d, d) * 2.6); // (no rim: it melts away)
  }
  float clean = 1.0 - max(max(uDirty, uBrown), uYellow);
  col = col * (1.0 - min(light.r + light.b, 1.0) * 0.3 * clean) + light * 0.24 * clean * uLight;
  // and depth: deeper blue toward the foot of the walls and the middle of the bottom
  float foot = smoothstep(2.6, 0.2, min(uHalfX - abs(at.x), uHalfZ - abs(at.y)));
  float mid = 1.0 - smoothstep(0.1, 1.1, length(at / vec2(uHalfX, uHalfZ)));
  col *= mix(vec3(1.0), vec3(0.34, 0.45, 0.8), max(foot * 0.85, mid * 0.6) * clean);
}`;

// The surface's material. `colours` are the look's sRGB triples (the world's look writes them as the hour passes); `half` the half
// widths of a rectangular pool (null for another shape: give `ex.z`, the metres to the edge, in `shape`); `bed` the floor's height;
// `rect` [x, z, wide, long] the area the rings are kept for, in the mesh's own frame. A venue's GLSL: `vertexHead` and `shape`
// (the vertex hook, a `void waterShape(...)`), `fragmentHead`, `flow`, `slope`, `dress` (whole functions), `uniforms` for them.
export function waterMaterial(w, name, opts = {}) {
  const look = waterLook(name),
    pics = waterPictures(),
    frame = w.picture?.frame,
    probe = w.picture?.probe,
    { shallow = [0.2, 0.8, 0.84], deep = [0.09, 0.69, 0.79], sky = [0.7, 0.93, 0.95] } = opts,
    { glint = [1, 0.96, 0.86], glow = 0, clarity = 0, half = null, bed = -1.33, rect = null } = opts;
  w.poolUniforms ||= { uTime: { value: 0 }, uCaustic: { value: 1 } };
  const caustic = causticUniforms(w);
  caustic.uCausticSun.value.w = 1 / look.caustic;
  caustic.uCausticSun.value.y = opts.level ?? -0.25;
  caustic.uRays.value = look.rays;
  w.textures?.push(pics.surface);
  const area = rect || (half ? [-half[0], -half[1], half[0] * 2, half[1] * 2] : [-10, -10, 20, 20]);
  const vec = (v) => ({ value: new THREE.Vector3(...v) });
  const uniforms = {
    uTime: { value: 0 },
    uDirty: { value: 0 },
    uBrown: { value: 0 },
    uYellow: { value: 0 },
    uLight: { value: 1 },
    uGlow: { value: glow },
    uClarity: { value: clarity },
    uCaustic: caustic.uCaustic,
    tCaustic: caustic.tCaustic,
    uCausticSun: caustic.uCausticSun,
    uRays: caustic.uRays,
    uSun: vec([-0.35, 0.9, 0.3]),
    uRoomLow: vec(look.room?.[0] || [0, 0, 0]),
    uRoomMid: vec(look.room?.[1] || [0, 0, 0]),
    uRoomTop: vec(look.room?.[2] || [0, 0, 0]),
    uPanes: { value: look.panes },
    uIndoor: { value: look.room ? 1 : 0 },
    uLift: { value: look.lift },
    uWeb: { value: look.web },
    uSpark: { value: look.spark },
    uRim: { value: look.rim },
    uDeepEnd: { value: look.deepEnd },
    uMirror: { value: look.mirror },
    uMaxMirror: { value: look.maxMirror },
    uShallow: vec(shallow),
    uDeep: vec(deep),
    uSky: vec(sky),
    uGlint: vec(glint),
    uAbsorb: vec(look.absorb),
    uTint: vec(look.tint),
    uHaze: { value: look.haze },
    uSwell: { value: look.swell },
    uRipple: { value: look.ripple },
    uSize: { value: look.size },
    uSpeed: { value: look.speed },
    uReflect: { value: look.reflect },
    uGlintK: { value: look.glint },
    uFoamW: { value: look.foam },
    uMurk: { value: look.murk },
    uHalfX: { value: half ? half[0] : 0 },
    uHalfZ: { value: half ? half[1] : 0 },
    uBed: { value: bed },
    uRect: { value: new THREE.Vector4(...area) },
    tSurface: { value: pics.surface },
    tRipple: { value: null },
    uRippleTexel: { value: new THREE.Vector2(1 / 256, 1 / 256) },
    uHasRipple: { value: 0 },
    tScene: frame?.tScene || { value: null },
    tDepth: frame?.tDepth || { value: null },
    uHasScene: frame?.uHasScene || { value: 0 },
    uRes: frame?.uRes || { value: new THREE.Vector2(1, 1) },
    uNearFar: frame?.uNearFar || { value: new THREE.Vector2(0.1, 200) },
    uSpread: frame?.uSpread || { value: new THREE.Vector2(0.7, 0.4) },
    tProbe: probe?.tProbe || { value: null },
    uProbePos: probe?.uProbePos || vec([0, 3, 0]),
    uProbeMin: probe?.uProbeMin || vec([-20, -1, -20]),
    uProbeMax: probe?.uProbeMax || vec([20, 10, 20]),
    uHasProbe: probe?.uHasProbe || { value: 0 },
    ...(opts.uniforms || {}),
  };
  uniforms.uGlitter = look.sun ? vec(look.sun) : uniforms.uSun;
  const material = new THREE.ShaderMaterial({
    transparent: true,
    uniforms,
    // (the lighter water of the lower levels, or water=lite: gfx.mjs cheapOf)
    defines: { ...(opts.defines || {}), ...(w.cheap?.waterLite ? { WATER_LITE: "" } : {}) },
    vertexShader: [VERTEX_HEAD, opts.vertexHead || "", opts.shape || NO_SHAPE, VERTEX_MAIN].join("\n"),
    fragmentShader: [
      CAUSTIC_GLSL,
      FRAGMENT_HEAD,
      opts.fragmentHead || "",
      opts.flow || NO_FLOW,
      opts.slope || NO_SLOPE,
      opts.dress || (look.glows ? GLOW_DRESS : NO_DRESS),
      FRAGMENT_MAIN,
    ].join("\n"),
  });
  material.userData.sceneLinear = true;
  material.userData.water = { look, name, area };
  return material;
}

// How many texels the ring field has along the pool's longer side: none at Low (which draws no shadows), fewer at Medium.
function rippleTexels() {
  const shadow = globalThis.__poolGfx?.plan?.shadow ?? 2048;
  return !shadow ? 0 : shadow < 2048 ? 192 : shadow > 2048 ? 384 : 256;
}

// A water surface in the world: the mesh, told to the picture pipeline, with its rings and its yearly round of chores (the probe
// there or not, the glow of the clock, what moves in it).
export function createWater(w, geometry, name, opts = {}) {
  const material = waterMaterial(w, name, opts);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = -1; // (first of the see-through things: it composes what is behind it, the rest goes over it)
  mesh.userData.water = material.userData.water;
  mesh.frustumCulled = opts.frustumCulled ?? true;
  w.picture?.reads(mesh);
  if (opts.ripples !== false) addRipples(w, mesh, material, opts);
  return mesh;
}

function addRipples(w, mesh, material, opts) {
  const texels = rippleTexels();
  if (!texels || !w.renderer || !w.updaters) return;
  const u = material.uniforms,
    rect = u.uRect.value,
    ripples = new Ripples(rect, texels),
    look = watcher(w, mesh, ripples, rect);
  u.uRippleTexel.value.copy(ripples.uniforms.uTexel.value);
  u.tRipple.value = ripples.a.texture;
  u.uHasRipple.value = 1;
  mesh.userData.ripples = ripples;
  let last = null,
    owed = 0;
  w.updaters.push((time, dt, world, sim) => {
    const now = u.uTime.value;
    const gone = last === null ? 0 : Math.max(0, Math.min(0.1, now - last));
    last = now;
    if (gone <= 0 || !mesh.visible || w.noParticles) return;
    owed += gone * 60;
    const times = Math.min(3, Math.floor(owed));
    if (!times) return;
    owed = Math.min(owed - times, 1);
    look(now, times / 60);
    ripples.uniforms.uRain.value = w.ambience?.storm || 0;
    ripples.step(w.renderer, times);
    u.tRipple.value = ripples.a.texture;
  });
  w.waterTargets?.push(ripples); // (let go of with the venue: scene.mjs disposeUnseen)
}

// A splash at a world place, felt by whatever water lies there (the world's splashes call it).
export function splashWater(w, x, z, size = 1) {
  const mesh = w.water,
    ripples = mesh?.userData.ripples;
  if (!ripples) return;
  const rect = mesh.material.uniforms.uRect.value;
  const lx = x - mesh.position.x - rect.x,
    lz = z - mesh.position.z - rect.y;
  if (lx > 0 && lz > 0 && lx < rect.z && lz < rect.w)
    ripples.push(lx, lz, 0.4 + size * 0.35, -0.06 * Math.min(2.5, size), 0.35 * size);
}
