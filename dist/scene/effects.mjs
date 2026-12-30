// The effects (the art pass, 26 December 2026): every splash, puff, star and spark is a painted sprite from one atlas, drawn by two
// instanced meshes (one over the picture, one added to it, which the glow picks up) with fixed buffers: nothing is made in play. A
// particle is a plain record from a fixed pool (`w.particles` in flight, `w.particleSpare` waiting); a `sprite()` is drawn for one
// frame only, for what follows something (the dizzy stars). View code only: it reads the shift, never writes it, and rolls its own
// dice (Math.random).
import * as THREE from "../assets/three.module.js";

// The atlas's cells (tools/art/fx/build-atlas.py), 8 x 2; PAPER is drawn by the shader (a sheet of folded paper).
export const CELL = Object.freeze({
  drop: 0,
  bead: 1,
  sheet: 2,
  foam: 3,
  mist: 4,
  puff: 5,
  star: 6,
  twinkle: 7,
  heart: 8,
  sweat: 9,
  anger: 10,
  bubble: 11,
  crown: 12,
  ring: 13,
  splat: 14,
  glow: 15,
  paper: 16,
  hoop: 17,
});
// face: turned to the camera; stretch: along its own speed; flat: on the floor; stand: upright on its foot, turned to the camera.
export const MODE = Object.freeze({ face: 0, stretch: 1, flat: 2, stand: 3 });
export const CAPACITY = 900; // particles in flight
export const CLEAR_LENS = 4.5; // metres round an intro camera that confetti is not drawn in
const LAYER = 1200, // instances a layer draws (particles and the frame's sprites)
  STRIDE = 16;

let atlas = null;
export function atlasTexture() {
  if (atlas) return atlas;
  if (!globalThis.document?.createElementNS) return (atlas = new THREE.Texture()); // (the checks have no pictures)
  atlas = new THREE.TextureLoader().load(new URL("../assets/fx/atlas.webp", import.meta.url).href);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 2;
  return atlas;
}

const VERTEX = `
attribute vec3 aPos;
attribute vec4 aSize; // width, height, turn, softness (metres of depth it fades over where it meets things; 0 none)
attribute vec4 aDir;  // speed (stretch) x, y, z; cell + 32 * mode
attribute vec4 aColor;
varying vec2 vUv;
varying vec4 vColor;
varying float vCell, vSoft, vViewZ;
void main() {
  float mode = floor(aDir.w / 32.0 + 0.001);
  vCell = aDir.w - mode * 32.0;
  vUv = position.xy + 0.5;
  vColor = aColor;
  vSoft = aSize.w;
  float c = cos(aSize.z), s = sin(aSize.z);
  vec2 q = position.xy * aSize.xy;
  vec4 mv;
  if (mode > 2.5) { // stands on its foot, turned to the camera
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 p = aPos + right * q.x + vec3(0.0, (position.y + 0.5) * aSize.y, 0.0);
    mv = viewMatrix * vec4(p, 1.0);
  } else if (mode > 1.5) { // flat on the floor
    vec3 p = aPos + vec3(c * q.x + s * q.y, 0.0, s * q.x - c * q.y);
    mv = viewMatrix * vec4(p, 1.0);
  } else if (mode > 0.5) { // drawn out along its speed, its top trailing
    mv = viewMatrix * vec4(aPos, 1.0);
    vec2 d = (viewMatrix * vec4(aDir.xyz, 0.0)).xy;
    float len = length(d);
    vec2 u = len > 0.001 ? -d / len : vec2(0.0, 1.0);
    mv.xy += vec2(u.y, -u.x) * q.x + u * position.y * (aSize.y + len);
  } else {
    mv = viewMatrix * vec4(aPos, 1.0);
    mv.xy += vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  }
  vViewZ = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const FRAGMENT = `
uniform sampler2D tAtlas, tDepth;
uniform float uHasScene;
uniform vec2 uRes, uNearFar;
uniform vec3 uTint;
varying vec2 vUv;
varying vec4 vColor;
varying float vCell, vSoft, vViewZ;
void main() {
  float cell = floor(vCell + 0.5);
  vec4 tex;
  if (cell > 16.5) { // a ring of sound: a clean hoop broken in four
    vec2 q = vUv - 0.5;
    float d = length(q) * 2.0, a = atan(q.y, q.x);
    float band = 1.0 - smoothstep(0.035, 0.06, abs(d - 0.9));
    tex = vec4(vec3(1.0), band * smoothstep(-0.55, -0.25, cos(a * 4.0)));
  } else if (cell > 15.5) { // a piece of folded paper: a rounded square, one half turned away from the light
    vec2 q = abs(vUv - 0.5);
    float a = 1.0 - smoothstep(0.44, 0.5, max(q.x, q.y));
    float fold = vUv.x + (vUv.y - 0.5) * 0.35 > 0.5 ? 0.62 : 1.0;
    tex = vec4(vec3(fold), a);
  } else {
    vec2 at = vec2(mod(cell, 8.0) + vUv.x, floor(cell / 8.0) + 1.0 - vUv.y);
    tex = texture2D(tAtlas, vec2(at.x / 8.0, 1.0 - at.y / 2.0));
  }
  float alpha = tex.a * vColor.a;
  if (vSoft > 0.0 && uHasScene > 0.5) {
    float d = texture2D(tDepth, gl_FragCoord.xy / uRes).r;
    float z = uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x));
    alpha *= clamp((z - vViewZ) / vSoft + 0.15, 0.0, 1.0);
  }
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(vColor.rgb * tex.rgb * uTint, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// One layer: a quad drawn once for each instance, from one interleaved buffer.
function layer(w, additive, frame, tint) {
  const plane = new THREE.PlaneGeometry(1, 1),
    geometry = new THREE.InstancedBufferGeometry(),
    buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(LAYER * STRIDE), STRIDE);
  buffer.setUsage(THREE.DynamicDrawUsage);
  geometry.index = plane.index;
  geometry.setAttribute("position", plane.attributes.position);
  ["aPos", "aSize", "aDir", "aColor"].forEach((name, i) =>
    geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, i ? 4 : 3, [0, 4, 8, 12][i])),
  );
  geometry.instanceCount = 0;
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      tAtlas: { value: atlasTexture() },
      tDepth: frame?.tDepth || { value: null },
      uHasScene: frame?.uHasScene || { value: 0 },
      uRes: frame?.uRes || { value: new THREE.Vector2(1, 1) },
      uNearFar: frame?.uNearFar || { value: new THREE.Vector2(0.1, 180) },
      uTint: { value: tint },
    },
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  material.userData.sceneLinear = true;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = additive ? "fx-glow" : "fx";
  mesh.frustumCulled = false;
  mesh.renderOrder = additive ? 9 : 8; // (after the water and the glows on it)
  w.scene.add(mesh);
  return { geometry, buffer, data: buffer.array, n: 0, range: { start: 0, count: 0 } };
}

const blank = () => ({
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  gravity: 0,
  drag: 0,
  life: 0,
  max: 1,
  sx: 0.1,
  sy: 0.1,
  k0: 1,
  k1: 1,
  curve: 0,
  cell: 0,
  mode: 0,
  rot: 0,
  spin: 0,
  r: 1,
  g: 1,
  b: 1,
  a: 1,
  fadeIn: 0,
  fadeOut: 0.3,
  floor: -100,
  land: 0,
  stretch: 0,
  soft: 0,
  glow: false,
  sway: 0,
  delay: 0,
});
const FRESH = blank();
const tmp = new THREE.Color();

export class Effects {
  constructor(w) {
    this.w = w;
    this.tint = new THREE.Vector3(1, 1, 1);
    const frame = w.picture?.frame;
    this.layers = [layer(w, false, frame, this.tint), layer(w, true, frame, new THREE.Vector3(1, 1, 1))];
    w.particles ||= [];
    w.particleSpare ||= [];
    while (w.particleSpare.length + w.particles.length < CAPACITY) w.particleSpare.push(blank());
  }
  // How much of an effect this machine and this player want: fewer at Low and with Reduce motion.
  share() {
    const plan = globalThis.__poolGfx?.plan;
    return (plan && !plan.shadow ? 0.55 : 1) * (this.w.reducedMotion?.matches ? 0.6 : 1);
  }
  count(n) {
    return Math.max(1, Math.round(n * this.share()));
  }
  // A new particle, at rest and white; null when there are `limit` in flight already.
  spawn(cell, x, y, z, life, limit = CAPACITY) {
    const w = this.w;
    if (w.particles.length >= limit) return null;
    const p = w.particleSpare.pop();
    if (!p) return null;
    Object.assign(p, FRESH);
    p.cell = cell;
    p.x = x;
    p.y = y;
    p.z = z;
    p.life = p.max = life;
    w.particles.push(p);
    return p;
  }
  tone(p, hex, k = 1, a = 1) {
    tmp.setHex(hex);
    p.r = tmp.r * k;
    p.g = tmp.g * k;
    p.b = tmp.b * k;
    p.a = a;
    return p;
  }
  // Water takes the pool's own colour: white, leaning to the shallow water's.
  water(p, hex, lean, k = 1, a = 1) {
    this.tone(p, hex, k, a);
    const s = this.w.water?.material?.uniforms?.uShallow?.value;
    if (s) {
      const top = Math.max(s.x, s.y, s.z, 0.001);
      p.r += ((s.x / top) * k - p.r) * lean;
      p.g += ((s.y / top) * k - p.g) * lean;
      p.b += ((s.z / top) * k - p.b) * lean;
    }
    return p;
  }
  // Everything in the air goes back to the spare records: an intro cinematic starts with a clear room.
  clear() {
    const w = this.w;
    while (w.particles.length) w.particleSpare.push(w.particles.pop());
  }
  begin() {
    this.layers[0].n = this.layers[1].n = 0;
  }
  write(glow, x, y, z, sx, sy, rot, soft, dx, dy, dz, cell, mode, r, g, b, a) {
    const l = this.layers[glow ? 1 : 0];
    if (l.n >= LAYER) return;
    const d = l.data,
      o = l.n++ * STRIDE;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 4] = sx;
    d[o + 5] = sy;
    d[o + 6] = rot;
    d[o + 7] = soft;
    d[o + 8] = dx;
    d[o + 9] = dy;
    d[o + 10] = dz;
    d[o + 11] = cell + mode * 32;
    d[o + 12] = r;
    d[o + 13] = g;
    d[o + 14] = b;
    d[o + 15] = a;
  }
  // A sprite for this frame only, in a colour given as a hex number.
  sprite(cell, x, y, z, size, hex, alpha = 1, rot = 0, mode = 0, glow = false, k = 1, tall = size) {
    tmp.setHex(hex);
    this.write(
      glow,
      x,
      y,
      z,
      size,
      tall,
      rot,
      0,
      0,
      0,
      0,
      cell,
      mode,
      tmp.r * k,
      tmp.g * k,
      tmp.b * k,
      alpha,
    );
  }
  // Move the particles on and write them out.
  update(dt, time = 0) {
    const w = this.w,
      list = w.particles,
      // (a close camera is on: no paper within CLEAR_LENS of it, where one piece covers a face or the whole picture)
      lens = w.cinematic ? w.camera.position : null;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      if (p.delay > 0) {
        p.delay -= dt;
        continue;
      }
      p.life -= dt;
      if (p.drag) {
        const k = Math.max(0, 1 - p.drag * dt);
        p.vx *= k;
        p.vy *= k;
        p.vz *= k;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.spin * dt;
      if (p.y < p.floor && p.vy < 0) {
        if (p.land === 1) this.landDrop(p);
        else if (p.land === 2) this.landPaper(p);
        else p.life = 0;
      }
      if (p.life > 0) continue;
      list[i] = list[list.length - 1];
      list.pop();
      w.particleSpare.push(p);
    }
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p.delay > 0) continue;
      if (
        lens &&
        p.cell === CELL.paper &&
        (p.x - lens.x) ** 2 + (p.y - lens.y) ** 2 + (p.z - lens.z) ** 2 < CLEAR_LENS * CLEAR_LENS
      )
        continue;
      const t = 1 - p.life / p.max;
      let kx = p.k0 + (p.k1 - p.k0) * t,
        ky = kx;
      if (p.curve === 1) {
        // pops in past its size, settles, shrinks away
        const pop = t < 0.18 ? (t / 0.18) * 1.25 : t < 0.32 ? 1.25 - ((t - 0.18) / 0.14) * 0.25 : 1;
        kx = ky = pop * (t > 0.75 ? 1 - (t - 0.75) * 2.4 : 1);
      } else if (p.curve === 2)
        ky = Math.sin(Math.min(1, t * 1.05) * Math.PI) ** 0.65; // shoots up and falls
      else if (p.curve === 3) kx = ky = p.k0 + (p.k1 - p.k0) * (1 - (1 - t) * (1 - t)); // fast, then slow
      let a = p.a;
      if (p.fadeIn && t < p.fadeIn) a *= t / p.fadeIn;
      if (p.fadeOut && t > 1 - p.fadeOut) a *= (1 - t) / p.fadeOut;
      let sx = p.sx * kx;
      if (p.sway) sx *= 0.25 + 0.75 * Math.abs(Math.cos((p.max - p.life) * p.sway + p.rot)); // (paper turning)
      this.write(
        p.glow,
        p.x,
        p.y,
        p.z,
        sx,
        p.sy * ky,
        p.rot,
        p.soft,
        p.vx * p.stretch,
        p.vy * p.stretch,
        p.vz * p.stretch,
        p.cell,
        p.mode,
        p.r,
        p.g,
        p.b,
        a,
      );
    }
  }
  end() {
    for (const l of this.layers) {
      l.geometry.instanceCount = l.n;
      if (!l.n) continue;
      // (only the instances in flight are sent, not the whole 75 KB of the layer every frame; 26 December 2026)
      l.range.count = l.n * STRIDE;
      l.buffer.updateRanges.length = 0;
      l.buffer.updateRanges.push(l.range);
      l.buffer.needsUpdate = true;
    }
  }
  // The venue's light on everything that is not a light itself.
  light(level = 1) {
    const sun = this.w.sun?.color,
      k = Math.max(0.3, Math.min(1.25, level));
    if (sun) this.tint.set(0.8 + sun.r * 0.2, 0.8 + sun.g * 0.2, 0.8 + sun.b * 0.2).multiplyScalar(k);
    else this.tint.set(k, k, k);
  }
  overWater(x, z) {
    const P = this.w.venue?.pool;
    return !P || (x > P.minX && x < P.maxX && z > P.minZ && z < P.maxZ);
  }
  // A drop on the deck leaves a small dark mark for a moment.
  landDrop(p) {
    p.life = 0;
    if (Math.random() > 0.45 || this.overWater(p.x, p.z)) return;
    const m = this.spawn(CELL.splat, p.x, 0.018 + Math.random() * 0.004, p.z, 1.3 + Math.random(), 620);
    if (!m) return;
    m.mode = MODE.flat;
    m.sx = m.sy = p.sx * (1.6 + Math.random());
    m.rot = Math.random() * 6.28;
    this.tone(m, 0x12343c, 1, 0.22);
    m.fadeOut = 0.6;
  }
  // Paper comes to rest, lies a moment and goes.
  landPaper(p) {
    p.floor = -100;
    p.y = 0.03;
    p.vx = p.vy = p.vz = p.gravity = p.spin = p.sway = 0;
    p.mode = MODE.flat;
    p.life = Math.min(p.life, 1.2);
    p.fadeOut = 0.5;
  }

  // ---- water -----------------------------------------------------------------------------------------------------------------
  // Thick glossy drops thrown up and round, a few foam specks and a ring where they left.
  splash(x, y, z, n = 9, quiet = false, color = 0xc4f7e8) {
    const wet = y < 0.3 && this.overWater(x, z),
      base = y < 0.1 ? (wet ? -0.12 : 0.05) : y,
      drops = this.count(quiet ? Math.min(n + 1, 5) : Math.min(34, 3 + n * 0.9)),
      size = quiet ? 0.12 : 0.14 + Math.min(0.06, n * 0.0015),
      force = quiet ? 0.85 : 1 + Math.min(0.5, n * 0.012);
    for (let i = 0; i < drops; i++) {
      const bead = i % 3 === 2,
        p = this.spawn(bead ? CELL.bead : CELL.drop, x, base, z, 0.9, 480);
      if (!p) return;
      const a = Math.random() * 6.283,
        s = (0.35 + Math.random() * 1.15) * force;
      p.x += Math.cos(a) * 0.08;
      p.z += Math.sin(a) * 0.08;
      p.vx = Math.cos(a) * s;
      p.vz = Math.sin(a) * s;
      p.vy = (1.1 + Math.random() * 2) * force;
      p.gravity = 9;
      p.sx = size * (0.55 + Math.random() * 0.7) * (bead ? 0.7 : 1);
      p.sy = p.sx * (bead ? 1 : 1.35);
      p.mode = bead ? MODE.face : MODE.stretch;
      p.stretch = 0.035;
      p.floor = wet ? -0.14 : 0.03;
      p.land = wet ? 0 : 1;
      p.fadeOut = 0.15;
      this.water(p, color, 0.3, 1.12, 0.97);
    }
    if (!wet) return;
    const foam = this.spawn(CELL.foam, x, -0.1, z, quiet ? 0.45 : 0.8, 560);
    if (foam) {
      foam.mode = MODE.flat;
      foam.sx = foam.sy = quiet ? 0.55 : 0.85;
      foam.k0 = 0.45;
      foam.k1 = 1.25;
      foam.curve = 3;
      foam.rot = Math.random() * 6.28;
      this.water(foam, color, 0.1, 1.1, quiet ? 0.6 : 0.85);
      foam.fadeOut = 0.7;
    }
    if (quiet) return;
    this.wave(x, -0.11, z, 1.2, 0.6, color, 0.6);
    this.mist(x, 0.12, z, 0.7, 0.3, color);
  }
  wave(x, y, z, size, life, color, alpha, delay = 0) {
    const p = this.spawn(CELL.ring, x, y, z, life, 640);
    if (!p) return;
    p.mode = MODE.flat;
    p.sx = p.sy = size;
    p.k0 = 0.3;
    p.k1 = 1.25;
    p.curve = 3;
    p.rot = Math.random() * 6.28;
    p.fadeOut = 0.75;
    p.delay = delay;
    this.water(p, color, 0.18, 1.05, alpha);
  }
  mist(x, y, z, size, alpha, color, life = 0.7) {
    const p = this.spawn(CELL.mist, x, y, z, life, 640);
    if (!p) return;
    p.sx = size * 1.3;
    p.sy = size;
    p.k0 = 0.55;
    p.k1 = 1.5;
    p.curve = 3;
    p.vy = 0.45;
    p.soft = 0.5;
    p.fadeIn = 0.12;
    p.fadeOut = 0.8;
    this.water(p, color, 0.15, 1, alpha);
  }
  // A cannonball: a column that shoots up and collapses, a crown thrown out round it, a shower, mist and two rings.
  bigSplash(x, z, size = 1) {
    const slow = 0.55 + 0.45 * Math.min(1.6, size),
      s = Math.max(0.45, Math.min(1.8, size));
    for (let i = 0; i < 2; i++) {
      const col = this.spawn(i ? CELL.sheet : CELL.crown, x, -0.18, z, (0.62 + i * 0.12) * slow);
      if (!col) return;
      col.mode = MODE.stand;
      col.sx = (i ? 0.85 : 2.1) * s;
      col.sy = (i ? 2.3 : 1.25) * s;
      col.curve = 2;
      col.fadeOut = 0.45;
      col.soft = 0.12;
      this.water(col, 0xeafffa, i ? 0.28 : 0.4, 1.1, i ? 0.86 : 0.95);
    }
    const sheets = this.count(9 * s);
    for (let i = 0; i < sheets; i++) {
      const p = this.spawn(CELL.sheet, x, -0.1, z, (0.5 + Math.random() * 0.25) * slow);
      if (!p) break;
      const a = (i / sheets) * 6.283 + Math.random() * 0.4,
        v = (1.5 + Math.random() * 0.8) * s;
      p.x += Math.cos(a) * 0.3 * s;
      p.z += Math.sin(a) * 0.3 * s;
      p.vx = Math.cos(a) * v;
      p.vz = Math.sin(a) * v;
      p.vy = (2 + Math.random() * 1.4) * s;
      p.gravity = 8.5;
      p.sx = (0.26 + Math.random() * 0.14) * s;
      p.sy = p.sx * 1.9;
      p.mode = MODE.stretch;
      p.stretch = 0.07;
      p.k0 = 0.75;
      p.k1 = 1.15;
      p.floor = -0.2;
      p.soft = 0.1;
      this.water(p, 0xe2fdf6, 0.45, 1.05, 0.9);
    }
    const drops = this.count(34 * s);
    for (let i = 0; i < drops; i++) {
      const p = this.spawn(i % 3 === 2 ? CELL.bead : CELL.drop, x, -0.05, z, 1.6, 620);
      if (!p) break;
      const a = Math.random() * 6.283,
        v = (0.5 + Math.random() * 2.3) * s;
      p.vx = Math.cos(a) * v;
      p.vz = Math.sin(a) * v;
      p.vy = (2.2 + Math.random() * 3.6) * Math.sqrt(s);
      p.gravity = 8.2;
      p.sx = (0.08 + Math.random() * 0.13) * Math.sqrt(s);
      p.sy = p.sx * (i % 3 === 2 ? 1 : 1.4);
      p.mode = i % 3 === 2 ? MODE.face : MODE.stretch;
      p.stretch = 0.035;
      const out = !this.overWater(x + p.vx * 0.9, z + p.vz * 0.9);
      p.floor = out ? 0.03 : -0.14;
      p.land = out ? 1 : 0;
      p.delay = Math.random() * 0.08;
      this.water(p, 0xd8fbf2, 0.3, 1.14, 0.98);
    }
    for (let i = 0; i < 4; i++)
      this.mist(x + (i - 1.5) * 0.45 * s, 0.25 + (i % 2) * 0.4 * s, z, 1.2 * s, 0.24, 0xe8fff8, slow);
    for (let i = 0; i < 3; i++)
      this.wave(
        x,
        -0.11 + i * 0.002,
        z,
        (2.2 + i * 0.8) * s,
        0.75 * slow,
        0xf2fffb,
        i ? 0.34 : 0.6,
        i * 0.17,
      );
    const foam = this.spawn(CELL.foam, x, -0.095, z, 1.5 * slow);
    if (foam) {
      foam.mode = MODE.flat;
      foam.sx = foam.sy = 1.7 * s;
      foam.k0 = 0.5;
      foam.k1 = 1.2;
      foam.curve = 3;
      foam.fadeOut = 0.6;
      this.water(foam, 0xf6fffc, 0.15, 1.1, 0.85);
    }
  }
  // Bubbles that come up where somebody breathes out or goes under: they rise to the top, swell and pop.
  bubbles(x, y, z, n = 3, spread = 0.3) {
    for (let i = 0; i < n; i++) {
      const p = this.spawn(
        CELL.bubble,
        x + (Math.random() - 0.5) * spread,
        y,
        z + (Math.random() - 0.5) * spread,
        0.55 + Math.random() * 0.5,
        560,
      );
      if (!p) return;
      p.sx = p.sy = 0.07 + Math.random() * 0.1;
      p.curve = 1;
      p.vy = 0.1;
      p.delay = Math.random() * 0.4;
      p.fadeOut = 0.1;
      this.water(p, 0xffffff, 0.15, 1.15, 0.95);
    }
  }
  // One drip from somebody who is wet.
  drip(x, y, z) {
    const p = this.spawn(
      CELL.drop,
      x + (Math.random() - 0.5) * 0.4,
      y,
      z + (Math.random() - 0.5) * 0.4,
      1,
      420,
    );
    if (!p) return;
    p.sx = 0.06;
    p.sy = 0.09;
    p.gravity = 8;
    p.floor = this.overWater(x, z) ? -0.14 : 0.03;
    p.land = 1;
    p.fadeOut = 0;
    this.water(p, 0xd8fbf2, 0.3, 1.1, 0.95);
  }
  // ---- the floor -------------------------------------------------------------------------------------------------------------
  // Puffs of dust at a runner's heels, or where somebody pulls up short.
  dust(x, z, n = 3, size = 0.3, vx = 0, vz = 0) {
    for (let i = 0; i < this.count(n); i++) {
      const p = this.spawn(
        CELL.puff,
        x + (Math.random() - 0.5) * 0.3,
        0.12,
        z + (Math.random() - 0.5) * 0.3,
        0.4 + Math.random() * 0.25,
        560,
      );
      if (!p) return;
      p.vx = -vx * 0.15 + (Math.random() - 0.5) * 0.9;
      p.vz = -vz * 0.15 + (Math.random() - 0.5) * 0.9;
      p.vy = 0.35 + Math.random() * 0.4;
      p.drag = 3;
      p.sx = p.sy = size * (0.7 + Math.random() * 0.6);
      p.k0 = 0.5;
      p.k1 = 1.35;
      p.curve = 3;
      p.rot = (Math.random() - 0.5) * 0.8;
      p.soft = 0.25;
      p.fadeOut = 0.7;
      this.tone(p, 0xfff1d8, 0.92, 0.8);
    }
  }
  // Soap left behind by the mop: a patch of foam and a few bubbles that pop.
  soap(x, z, r = 0.6) {
    for (let i = 0; i < this.count(7); i++) {
      const a = Math.random() * 6.283,
        d = Math.sqrt(Math.random()) * r,
        p = this.spawn(
          i < 3 ? CELL.foam : CELL.bubble,
          x + Math.cos(a) * d,
          i < 3 ? 0.03 : 0.08,
          z + Math.sin(a) * d,
          1.4 + Math.random() * 1.4,
          620,
        );
      if (!p) return;
      p.mode = i < 3 ? MODE.flat : MODE.face;
      p.sx = p.sy = i < 3 ? r * (1.1 + Math.random() * 0.6) : 0.15 + Math.random() * 0.18;
      p.curve = i < 3 ? 0 : 1;
      p.rot = Math.random() * 6.28;
      p.vy = i < 3 ? 0 : 0.12;
      p.fadeOut = i < 3 ? 0.6 : 0.1;
      this.tone(p, 0xf4fdff, 1.1, i < 3 ? 0.75 : 0.9);
    }
    this.sparks(x, 0.3, z, 3, r * 0.6, 0xffffff);
  }
  // Streaks where feet shot away.
  skid(x, z, angle = 0) {
    for (let i = -1; i <= 1; i += 2) {
      const p = this.spawn(
        CELL.sheet,
        x + Math.cos(angle) * 0.17 * i,
        0.028,
        z - Math.sin(angle) * 0.17 * i,
        1.8,
        620,
      );
      if (!p) return;
      p.mode = MODE.flat;
      p.sx = 0.22;
      p.sy = 1.15;
      p.rot = -angle;
      p.fadeOut = 0.6;
      this.tone(p, 0xf0fbff, 1, 0.65);
    }
    this.dust(x, z, 3, 0.34);
  }
  // ---- feelings and rewards ----------------------------------------------------------------------------------------------------
  // Twinkles that hang and fade.
  sparks(x, y, z, n, spread, hex, k = 2) {
    for (let i = 0; i < n; i++) {
      const p = this.spawn(
        CELL.twinkle,
        x + (Math.random() - 0.5) * spread * 2,
        y + (Math.random() - 0.3) * spread,
        z + (Math.random() - 0.5) * spread * 2,
        0.45 + Math.random() * 0.4,
        640,
      );
      if (!p) return;
      p.glow = true;
      p.sx = p.sy = 0.16 + Math.random() * 0.2;
      p.curve = 1;
      p.delay = Math.random() * 0.35;
      p.vy = 0.25;
      this.tone(p, hex, k, 1);
    }
  }
  // First aid: a soft light, little stars that rise and twinkles round them.
  sparkle(x, z, n = 16) {
    const glow = this.spawn(CELL.glow, x, 0.9, z, 0.7);
    if (glow) {
      glow.glow = true;
      glow.sx = glow.sy = 1.6;
      glow.k0 = 0.4;
      glow.k1 = 1.2;
      glow.curve = 3;
      glow.fadeOut = 0.8;
      this.tone(glow, 0xfff0a0, 0.8, 0.5);
    }
    for (let i = 0; i < this.count(n * 0.5); i++) {
      const p = this.spawn(
        CELL.star,
        x + (Math.random() - 0.5) * 0.8,
        0.5 + Math.random() * 0.6,
        z + (Math.random() - 0.5) * 0.8,
        0.8 + Math.random() * 0.5,
        640,
      );
      if (!p) return;
      p.vx = (Math.random() - 0.5) * 0.7;
      p.vz = (Math.random() - 0.5) * 0.7;
      p.vy = 0.8 + Math.random() * 0.8;
      p.drag = 0.8;
      p.sx = p.sy = 0.13 + Math.random() * 0.12;
      p.curve = 1;
      p.spin = (Math.random() - 0.5) * 4;
      this.tone(p, i % 3 ? 0xffe25a : 0xffffff, 1.15, 1);
    }
    this.sparks(x, 0.9, z, this.count(n * 0.5), 0.6, 0xfff6c0);
  }
  // Hearts for a happy goodbye.
  hearts(x, y, z, n = 3) {
    for (let i = 0; i < n; i++) {
      const p = this.spawn(CELL.heart, x + (i - (n - 1) / 2) * 0.26, y + (i % 2) * 0.12, z, 1.1, 660);
      if (!p) return;
      p.vy = 0.65;
      p.vx = (i - (n - 1) / 2) * 0.2;
      p.drag = 0.7;
      p.sx = p.sy = 0.36 + (i === 1 ? 0.1 : 0);
      p.curve = 1;
      p.delay = i * 0.13;
      p.rot = -(i - (n - 1) / 2) * 0.22;
      this.tone(p, 0xff5578, 1.05, 1);
    }
  }
  // A cross guest: the puffed-up mark over the head.
  anger(x, y, z) {
    const p = this.spawn(CELL.anger, x + 0.24, y, z, 0.9, 660);
    if (!p) return;
    p.sx = p.sy = 0.48;
    p.curve = 1;
    p.vy = 0.12;
    p.rot = (Math.random() - 0.5) * 0.5;
    this.tone(p, 0xff3b30, 1.1, 1);
  }
  // A bead of sweat flicked off a busy head.
  sweat(x, y, z) {
    const side = Math.random() < 0.5 ? -1 : 1,
      p = this.spawn(CELL.sweat, x + side * 0.3, y, z, 0.7, 660);
    if (!p) return;
    p.vx = side * 0.7;
    p.vy = 0.9;
    p.gravity = 3.2;
    p.sx = 0.14;
    p.sy = 0.19;
    p.rot = -side * 0.7;
    p.curve = 1;
    this.tone(p, 0xbfe9ff, 1.15, 1);
  }
  // The whistle: rings of sound going out from the mouth.
  whistle(x, y, z) {
    for (let i = 0; i < 3; i++) {
      const p = this.spawn(CELL.hoop, x, y, z, 0.55);
      if (!p) return;
      p.sx = p.sy = 2.6;
      p.k0 = 0.2;
      p.k1 = 1;
      p.curve = 3;
      p.delay = i * 0.14;
      p.fadeOut = 0.8;
      p.rot = i * 0.5;
      this.tone(p, 0xfff3b0, 1.2, 0.85);
    }
  }
  // A high ten: a star of a clap over the hands.
  clap(x, y, z) {
    for (let i = 0; i < 8; i++) {
      const p = this.spawn(CELL.star, x, y, z, 0.6);
      if (!p) return;
      const a = (i / 8) * 6.283;
      p.vx = Math.cos(a) * 2.6;
      p.vy = Math.sin(a) * 2.6;
      p.drag = 5;
      p.sx = p.sy = 0.2;
      p.curve = 1;
      p.spin = 6;
      this.tone(p, i % 2 ? 0xffffff : 0xffd23f, 1.2, 1);
    }
    this.sparks(x, y, z, 6, 0.5, 0xfff6c0);
  }
  // A burst of folded paper (a save) from a spot.
  burst(x, z, big = true) {
    const n = this.count(big ? 60 : 30);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283,
        s = (big ? 2.4 : 1.6) * (0.35 + Math.random());
      const p = this.paper(x, 0.7, z, i, 2.2 + Math.random() * 0.8);
      if (!p) break;
      p.vx = Math.cos(a) * s;
      p.vz = Math.sin(a) * s;
      p.vy = 3.6 + Math.random() * 3.2;
    }
    this.sparks(x, 1.2, z, big ? 8 : 4, big ? 1.1 : 0.7, 0xfff6c0);
  }
  paper(x, y, z, i, life) {
    const p = this.spawn(CELL.paper, x, y, z, life);
    if (!p) return null;
    p.gravity = 6;
    p.drag = 1.5;
    p.sx = 0.17 + Math.random() * 0.07;
    p.sy = 0.25 + Math.random() * 0.08;
    p.rot = Math.random() * 6.28;
    p.spin = (Math.random() - 0.5) * 9;
    p.sway = this.w.reducedMotion?.matches ? 0 : 7 + Math.random() * 8;
    p.floor = 0.03;
    p.land = 2;
    p.fadeOut = 0.15;
    return this.tone(p, PAPERS[i % PAPERS.length], 1.05, 1);
  }
  // Paper raining over the whole pool (the win).
  confetti() {
    const n = this.count(170);
    for (let i = 0; i < n; i++) {
      const p = this.paper(
        (Math.random() - 0.5) * 14,
        5 + Math.random() * 5,
        (Math.random() - 0.5) * 14,
        i,
        3.6 + Math.random() * 1.6,
      );
      if (!p) return;
      p.vx = (Math.random() - 0.5) * 2.4;
      p.vz = (Math.random() - 0.5) * 2.4;
      p.vy = Math.random() * 1.5;
      p.gravity = 3.4;
      p.delay = Math.random() * 0.5;
    }
  }
  // Fireworks: shells that open high over the pool, long bright trails that droop, a flash and crackles.
  fireworks(x = 0, z = 0, bursts = 4) {
    for (let b = 0; b < bursts; b++) {
      const cx = x + (Math.random() - 0.5) * 14,
        cz = z + (Math.random() - 0.5) * 10,
        cy = 5 + Math.random() * 2.5,
        color = SHELLS[b % SHELLS.length],
        wait = b * 0.16;
      const flash = this.spawn(CELL.glow, cx, cy, cz, 0.45, 820);
      if (!flash) return;
      flash.glow = true;
      flash.sx = flash.sy = 4.2;
      flash.k0 = 0.4;
      flash.k1 = 1.3;
      flash.delay = wait;
      flash.fadeOut = 0.9;
      this.tone(flash, color, 1.1, 0.55);
      const rays = this.count(34);
      for (let i = 0; i < rays; i++) {
        const p = this.spawn(CELL.drop, cx, cy, cz, 0.95 + Math.random() * 0.5, 820);
        if (!p) return;
        const a = Math.random() * 6.283,
          e = Math.asin(Math.random() * 2 - 1),
          s = 3.8 + Math.random() * 2.4;
        p.vx = Math.cos(a) * Math.cos(e) * s;
        p.vy = Math.sin(e) * s;
        p.vz = Math.sin(a) * Math.cos(e) * s;
        p.drag = 2.1;
        p.gravity = 1.8;
        p.glow = true;
        p.mode = MODE.stretch;
        p.stretch = 0.2;
        p.sx = p.sy = 0.13;
        p.delay = wait;
        p.fadeOut = 0.45;
        this.tone(p, i % 7 === 0 ? 0xffffff : color, 3, 1);
      }
      this.sparks(cx, cy - 0.4, cz, this.count(7), 1.8, color, 3);
    }
  }
}
const PAPERS = [0xf45d4c, 0xffcf3a, 0x22b5b9, 0xffffff, 0xff7fb0, 0x7ddc5a],
  SHELLS = [0xffd23f, 0xff5c92, 0x55e6ff, 0x90ff5c, 0xc18bff];

// What shows on people and in the air because of how things stand, read off the shift each frame (never written): drips from
// whoever climbed out, bubbles from a swimmer in trouble, a cross guest's temper, a golden guest's glints, sweat over a busy
// coach, dust at a runner's heels, the foul cloud over a mess in the water, rain's splashes.
export function observeShift(fx, sim, time, dt) {
  const w = fx.w;
  if (w.noParticles || dt <= 0 || sim.status !== "playing") return;
  const often = (rate) => Math.random() < rate * dt * fx.share(),
    notes = (fx.notes ||= new WeakMap());
  for (const p of sim.people) {
    const g = w.people.get(p.id);
    if (!g || !g.visible) continue;
    let n = notes.get(p);
    if (!n) notes.set(p, (n = { wet: 0, cross: 1 + Math.random() * 2 }));
    const at = g.position;
    if (p.status === "exit" && (p.exitPhase === "climb" || p.exitPhase === "water")) n.wet = 4;
    else if (n.wet > 0) n.wet -= dt;
    if (n.wet > 0 && p.status !== "swim" && p.exitPhase !== "water" && often(5 * Math.min(1, n.wet / 2)))
      fx.drip(at.x, at.y + 0.5 + Math.random() * 0.7, at.z);
    if (p.status === "swim" && p.problem === "cramp" && often(3)) fx.bubbles(at.x, -0.07, at.z, 3, 0.7);
    if (p.status === "queue" && p.h < 28) {
      n.cross -= dt;
      if (n.cross <= 0) {
        n.cross = 2.2 + Math.random() * 2.5;
        fx.anger(at.x, at.y + 1.95, at.z);
      }
    }
    if (p.golden && p.status !== "gone" && often(2.4)) fx.sparks(at.x, at.y + 1.2, at.z, 1, 0.5, 0xffd23f);
  }
  const crew = sim.coaches || null;
  for (let i = 0; i < (crew ? crew.length : 1); i++) {
    const c = crew ? crew[i] : sim.coach;
    let n = notes.get(c);
    if (!n) notes.set(c, (n = { speed: 0, step: 0 }));
    const speed = Math.hypot(c.vx || 0, c.vz || 0),
      dry = !c.swimming && !c.waterTransition && (c.y || 0) < 0.1 && !c.below;
    if (dry && c.dashTime > 0 && often(16)) fx.dust(c.x, c.z, 1, 0.34, c.vx, c.vz);
    if (dry && n.speed > 3 && speed < 1) fx.dust(c.x, c.z, 4, 0.32);
    if (!c.swimming && (c.busy || c.massaging) && often(2.2)) fx.sweat(c.x, (c.y || 0) + 1.75, c.z);
    n.speed = speed;
  }
  for (const v of sim.visitors || [])
    if (v.type === "runner" && v.status === "running" && often(11)) {
      const g = w.incidentView.visitors.get(v.id);
      if (g) fx.dust(g.position.x, g.position.z, 1, 0.3);
    }
  const mess = sim.cleanup;
  if (mess?.stage === "floating" && often(5)) {
    // (comic, not foul: little clouds that wobble up and bubbles that pop, lemon for a wee, pea green for the other)
    const wee = mess.kind === "pee",
      y = (w.floatY ?? -0.15) + 0.2;
    if (Math.random() < 0.55) fx.bubbles(mess.x, y - 0.08, mess.z, 2, 1);
    else {
      const p = fx.spawn(
        CELL.puff,
        mess.x + (Math.random() - 0.5) * 0.7,
        y,
        mess.z + (Math.random() - 0.5) * 0.7,
        1.3,
        640,
      );
      if (p) {
        p.sx = p.sy = 0.24 + Math.random() * 0.16;
        p.vy = 0.55;
        p.vx = (Math.random() - 0.5) * 0.25;
        p.curve = 1;
        p.rot = (Math.random() - 0.5) * 0.8;
        fx.tone(p, wee ? 0xffe25c : 0x9cc24a, 1, 0.85);
      }
    }
  }
  const storm = w.ambience?.storm || 0;
  if (storm > 0.25 && often(60 * storm)) {
    const x = sim.coach.x + (Math.random() - 0.5) * 18,
      z = sim.coach.z + (Math.random() - 0.5) * 14,
      wet = fx.overWater(x, z);
    fx.wave(x, wet ? -0.11 : 0.025, z, wet ? 0.75 : 0.42, 0.45, 0xf4fdff, 0.85);
    if (Math.random() < 0.4) {
      const p = fx.spawn(CELL.drop, x, wet ? -0.1 : 0.05, z, 0.25, 560);
      if (p) {
        p.vy = 1.3;
        p.gravity = 9;
        p.sx = 0.05;
        p.sy = 0.08;
        fx.water(p, 0xe8fbff, 0.1, 1, 0.8);
      }
    }
  }
}

// ---- markers on the floor -------------------------------------------------------------------------------------------------------
// A painted ring that is part of the floor: a brushed band, not quite round, a thin dark edge so it reads on pale tiles, a soft
// light inside and round it, breathing slowly. `material.color` and `material.opacity` work as on any material.
const MARK_VERTEX = `
varying vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const MARK_FRAGMENT = `
uniform vec3 uColor;
uniform float uAlpha, uTime, uRadius, uWidth, uFill;
varying vec2 vAt;
void main() {
  float a = atan(vAt.y, vAt.x), d = length(vAt);
  float wob = sin(a * 3.0 + uTime * 0.7) * 0.010 + sin(a * 7.0 - uTime * 0.4) * 0.006;
  float r = uRadius + wob;
  float brush = uWidth * (0.82 + 0.18 * sin(a * 2.0 - uTime * 1.3) + 0.08 * sin(a * 17.0));
  float x = abs(d - r - uWidth * 0.5) - brush * 0.5;
  float soft = fwidth(d) * 0.9;
  float band = 1.0 - smoothstep(-soft, soft, x);
  float edge = (1.0 - smoothstep(0.012, 0.012 + soft + 0.02, x)) * (1.0 - band);
  float breathe = 0.85 + 0.15 * sin(uTime * 3.1);
  float halo = exp(-max(x, 0.0) * 11.0) * 0.34 * breathe;
  float fill = smoothstep(r * 0.25, r, d) * step(d, r) * uFill * breathe;
  float light = max(halo, fill);
  // (a sheen that travels round, like wet paint in the sun)
  float glint = pow(max(0.0, sin(a - uTime * 1.6)), 14.0) * band;
  vec3 col = mix(uColor, vec3(1.0), glint * 0.65);
  float alpha = band + (1.0 - band) * max(light, edge * 0.42);
  col = mix(col, vec3(0.02, 0.07, 0.09), (1.0 - band) * edge * step(light, edge * 0.42));
  alpha *= uAlpha;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// The soft upright light round somebody chosen: thin streaks that climb and fade, open at the top.
const RISE_VERTEX = `
varying vec2 vUv;
varying float vFace;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vFace = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
  gl_Position = projectionMatrix * mv;
}`;
const RISE_FRAGMENT = `
uniform vec3 uColor;
uniform float uAlpha, uTime;
varying vec2 vUv;
varying float vFace;
void main() {
  float u = vUv.x * 6.2831853;
  float streak = 0.55 + 0.45 * sin(u * 9.0 + sin(u * 4.0 + uTime) * 2.0) * sin(vUv.y * 7.0 - uTime * 4.0 + sin(u * 5.0) * 3.0);
  float up = pow(1.0 - vUv.y, 1.7) * smoothstep(0.0, 0.06, vUv.y);
  float alpha = up * streak * (0.3 + 0.7 * vFace) * uAlpha;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(uColor * 1.15, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// A shader material that answers to `color` and `opacity` like the flat ones it replaces.
function tinted(vertexShader, fragmentShader, color, opacity, extra = {}, settings = {}) {
  const uniforms = {
    uColor: { value: new THREE.Color(color) },
    uAlpha: { value: opacity },
    uTime: { value: 0 },
    ...extra,
  };
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    ...settings,
  });
  material.color = uniforms.uColor.value;
  Object.defineProperty(material, "opacity", {
    get: () => uniforms.uAlpha.value,
    set: (v) => (uniforms.uAlpha.value = v),
    configurable: true,
  });
  material.userData.sceneLinear = true;
  return material;
}
const clock = (mesh) => {
  mesh.onBeforeRender = () => (mesh.material.uniforms.uTime.value = performance.now() / 1000);
  return mesh;
};

// A ring of inner radius `r` (metres) lying on the floor.
export function markerRing(w, r, color, { width = 0.07, fill = 0.1, opacity = 0.95 } = {}) {
  // (the plane is made to size, so that whoever uses a ring scales it from 1)
  const span = (r + width + 0.3) * 2,
    geometry = w.geo("mark:" + span, () => new THREE.PlaneGeometry(span, span)),
    material = tinted(MARK_VERTEX, MARK_FRAGMENT, color, opacity, {
      uRadius: { value: r },
      uWidth: { value: width },
      uFill: { value: fill },
    });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 7; // (after the water, like the glows on it)
  return clock(mesh);
}

// The upright shimmer, `r` wide and 1 m high from its foot, standing along the y axis.
export function riseColumn(w, r, color, opacity = 0.6) {
  const geometry = w.geo("rise:" + r, () =>
      new THREE.CylinderGeometry(r * 0.92, r, 1, 40, 1, true).translate(0, 0.5, 0),
    ),
    // (its far half only: the light stands behind them, so it never bleaches the one it is there to show, 26 December 2026)
    material = tinted(RISE_VERTEX, RISE_FRAGMENT, color, opacity, {}, { side: THREE.BackSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 8;
  return clock(mesh);
}

// ---- the places to click -----------------------------------------------------------------------------------------------------------
// Where a waiting guest can be sent: light, not paint. A golden edge lies along the inside of the place, brighter at the wall the
// guest jumps in from, with slow sparkles running round it under the mouse; inside, the water is only a little brighter and keeps
// its colour. Each has `material.color` and `material.opacity`, which the world drives (scene.mjs).
const PLACE_VERTEX = `
attribute vec2 edge; // across (0 at the outer line, 1 inward), metres along
varying vec2 vEdge;
varying vec3 vAt;
void main() {
  vEdge = edge;
  vec4 p = modelMatrix * vec4(position, 1.0);
  vAt = p.xyz;
  gl_Position = projectionMatrix * viewMatrix * p;
}`;
const FILL_FRAGMENT = `
uniform vec3 uColor, uBox;
uniform float uAlpha, uTime, uEnd;
varying vec3 vAt;
void main() {
  if (uAlpha < 0.002) discard;
  // (a rectangle's light thins out to its edges: where no lane rope bounds it, the disco's zones, it was a pane of glass laid on the water)
  vec2 inside = uBox.y > 0.0 ? uBox.yz - abs(vAt.xz - vec2(uBox.x, 0.0)) : vec2(9.0);
  vec2 soft = smoothstep(vec2(0.0), min(vec2(1.1), uBox.y > 0.0 ? uBox.yz * 0.55 : vec2(1.0)), inside);
  float breathe = 0.85 + 0.15 * sin(uTime * 2.2);
  float shimmer = sin(vAt.x * 2.3 + vAt.z * 1.1 + uTime * 0.9) * sin(vAt.z * 1.7 - uTime * 0.7);
  float near = 1.0 + 1.6 * (1.0 - smoothstep(uEnd, uEnd + 4.0, vAt.z));
  // (added light: green and blue with a little gold, so turquoise stays turquoise)
  vec3 light = mix(vec3(0.1, 0.22, 0.17), uColor * 0.22, 0.3);
  gl_FragColor = vec4(light * uAlpha * soft.x * soft.y * breathe * near * (1.0 + 0.25 * shimmer), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const RIM_FRAGMENT = `
uniform vec3 uColor;
uniform float uAlpha, uTime, uEnd;
varying vec2 vEdge;
varying vec3 vAt;
void main() {
  float x = vEdge.x, s = vEdge.y;
  float near = 1.0 - smoothstep(uEnd, uEnd + 2.6, vAt.z);
  float breathe = 0.82 + 0.18 * sin(uTime * 2.2);
  float hot = step(0.7, uAlpha); // (under the mouse)
  float core = 1.0 - smoothstep(0.24 + 0.14 * hot, 0.38 + 0.16 * hot, x);
  float soft = pow(max(0.0, 1.0 - x), 1.8) * (0.65 + 0.35 * near);
  float alpha = clamp(max(core * (0.95 + 0.3 * near), soft * (0.75 + 0.2 * hot) * breathe) * (0.6 + uAlpha), 0.0, 1.0) * smoothstep(0.0, 0.05, x);
  vec3 col = uColor * (1.1 + core * (0.55 * near + 0.5 * hot + 0.15 * sin(s * 2.1 - uTime * 2.0)));
  // under the mouse: sparkles that travel along the edge
  float run = fract(s / 2.4 - uTime * 0.28);
  float dx = (run - 0.5) * 2.4, dy = (x - 0.16) * 0.34;
  float star = exp(-(dx * dx + dy * dy) * 260.0) + exp(-dx * dx * 55.0 - dy * dy * 5000.0) + exp(-dx * dx * 5000.0 - dy * dy * 90.0);
  col = mix(col, vec3(2.4, 2.1, 1.3), clamp(star * hot, 0.0, 1.0));
  alpha = max(alpha, clamp(star * hot, 0.0, 1.0));
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// The soft light over a place (any flat shape). `end` is the z of the wall the guest jumps in from (none: -1000). `box`: a rectangle's
// middle x and its half sizes in x and z, its light thinning out to them; none, and the shape is lit to its edge.
export function placeFill(w, geometry, end = -1000, box = null) {
  const material = tinted(
    PLACE_VERTEX,
    FILL_FRAGMENT,
    0xffd84a,
    0,
    { uEnd: { value: end }, uBox: { value: new THREE.Vector3(...(box || [0, 0, 0])) } },
    { blending: THREE.AdditiveBlending, side: THREE.DoubleSide },
  );
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 6; // (after the water, which would paint over it)
  return clock(mesh);
}

// The golden edge inside closed outlines (each a list of points {x, y, z}), `width` metres wide.
export function placeRim(w, loops, width = 0.36, end = -1000) {
  const position = [],
    edge = [],
    index = [];
  for (const loop of loops) {
    const n = loop.length;
    let area = 0;
    for (let i = 0; i < n; i++) {
      const a = loop[i],
        b = loop[(i + 1) % n];
      area += a.x * b.z - b.x * a.z;
    }
    const turn = area > 0 ? 1 : -1, // (so that the normals point inward whichever way the outline runs)
      base = position.length / 3;
    let along = 0;
    for (let i = 0; i <= n; i++) {
      const p = loop[i % n],
        before = loop[(i + n - 1) % n],
        after = loop[(i + 1) % n];
      const a = Math.hypot(p.x - before.x, p.z - before.z) || 1,
        b = Math.hypot(after.x - p.x, after.z - p.z) || 1,
        ux = -(p.z - before.z) / a,
        uz = (p.x - before.x) / a,
        vx = -(after.z - p.z) / b,
        vz = (after.x - p.x) / b;
      let mx = ux + vx,
        mz = uz + vz;
      const m = Math.hypot(mx, mz) || 1;
      mx /= m;
      mz /= m;
      const reach = (width / Math.max(0.5, mx * ux + mz * uz)) * turn;
      if (i) along += Math.hypot(p.x - loop[i - 1].x, p.z - loop[i - 1].z);
      position.push(p.x, p.y, p.z, p.x + mx * reach, p.y, p.z + mz * reach);
      edge.push(0, along, 1, along);
      if (i < n) {
        const k = base + i * 2;
        index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("edge", new THREE.Float32BufferAttribute(edge, 2));
  geometry.setIndex(index);
  const material = tinted(
    PLACE_VERTEX,
    RIM_FRAGMENT,
    0xffb400,
    1,
    { uEnd: { value: end } },
    { side: THREE.DoubleSide },
  );
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 7;
  return clock(mesh);
}

// ---- puddles -------------------------------------------------------------------------------------------------------------------
// A puddle (26 December 2026: it read as a slab of clear plastic with a white outline): flat water on the floor. The floor under
// it is darker, more so round its edge, with a breath of damp outside; the sky lies in it, slid about, more toward its far side;
// a soft bright rim, full only on the side the light catches; a few drops round it. Still a job to see from across the pool: the sky
// and the rim breathe. One material for every puddle (its shape comes from where it lies); premultiplied, so it darkens and
// shines at once.
const PUDDLE_VERTEX = `
varying vec2 vAt;
varying vec2 vSeed;
varying vec2 vAlong, vX, vZ;
void main() {
  vAt = position.xz * 1.35;
  vSeed = modelMatrix[3].xz;
  // the world's x and z, as steps in the puddle's own plane (it lies turned)
  vec3 ex = normalize(modelMatrix[0].xyz), ez = normalize(modelMatrix[2].xyz);
  vX = ex.xz;
  vZ = ez.xz;
  vAlong = vX * vAt.x + vZ * vAt.y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position * vec3(1.35, 1.0, 1.35), 1.0);
}`;
const PUDDLE_FRAGMENT = `
uniform float uTime, uPulse;
uniform vec3 uTint;
varying vec2 vAt, vSeed, vAlong, vX, vZ;
float shape(vec2 p) { // how far inside the puddle's edge (negative outside)
  float a = atan(p.y, p.x), s = vSeed.x * 3.1 + vSeed.y * 5.7;
  float r = 0.84 + 0.12 * sin(a * 3.0 + s) + 0.08 * sin(a * 5.0 - s * 1.7) + 0.035 * sin(a * 9.0 + s * 2.0);
  float d = r - length(p);
  // drops flung round it
  for (int i = 0; i < 4; i++) {
    float t = s + float(i) * 1.7;
    vec2 b = vec2(cos(t), sin(t)) * (1.1 + 0.07 * sin(t * 3.0));
    d = max(d, 0.085 - 0.012 * float(i) - length(p - b));
  }
  return d;
}
void main() {
  float d = shape(vAt), e = 0.02;
  // which way the edge faces, turned into the world
  vec2 g = vec2(shape(vAt + vec2(e, 0.0)) - shape(vAt - vec2(e, 0.0)), shape(vAt + vec2(0.0, e)) - shape(vAt - vec2(0.0, e)));
  vec2 away = -normalize(vX * g.x + vZ * g.y + 1e-5);
  float inside = smoothstep(-0.018, 0.022, d);
  float edge = 1.0 - smoothstep(0.0, 0.2, d);
  float rim = smoothstep(-0.01, 0.02, d) * (1.0 - smoothstep(0.025, 0.08, d));
  // (the light is over the far right: the edge that faces it shines, the other none)
  // (a third of it all the way round: on a patterned border the coach must still see there is something to mop)
  float lit = 0.34 + 0.66 * smoothstep(0.45, 1.0, dot(away, normalize(vec2(0.8, -0.35))));
  float slide = 0.5 + 0.5 * sin(vAlong.x * 2.3 + vAlong.y * 3.1 + sin(vAlong.y * 2.7 - uTime * 0.6) * 1.6);
  float far_ = smoothstep(-0.8, 0.9, vAlong.x);
  float sky = (0.085 + 0.15 * far_ * far_ + 0.08 * smoothstep(0.6, 0.95, slide)) * (0.85 + 0.3 * uPulse);
  vec3 col = vec3(0.24, 0.58, 1.0) * sky * inside;
  col += vec3(0.85, 0.93, 1.0) * rim * lit * (0.75 + 0.25 * uPulse);
  // two small glints
  vec2 q = vAlong + 0.03 * vec2(sin(uTime * 1.7 + vSeed.x), cos(uTime * 1.3 + vSeed.y));
  float g1 = 1.0 - smoothstep(0.04, 0.085, length((q - vec2(0.3, -0.22)) * vec2(0.6, 1.5)));
  float g2 = 1.0 - smoothstep(0.02, 0.045, length(q - vec2(0.06, -0.38)));
  col += vec3(1.3) * max(g1, g2) * inside;
  float dark = inside * (0.6 + 0.2 * edge);
  float damp = (1.0 - inside) * smoothstep(-0.16, -0.02, d) * 0.16;
  float alpha = max(dark, damp);
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(col * uTint, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// One puddle of radius 1 lying flat (scale it); `w.puddleKit` holds the shared shape and material.
export function puddleMesh(w) {
  const geometry = w.geo("puddle", () => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2));
  if (!w.puddleMaterial || w.puddleMaterialFor !== w.scene) {
    w.puddleMaterialFor = w.scene;
    w.puddleMaterial = new THREE.ShaderMaterial({
      vertexShader: PUDDLE_VERTEX,
      fragmentShader: PUDDLE_FRAGMENT,
      uniforms: { uTime: { value: 0 }, uPulse: { value: 0 }, uTint: { value: new THREE.Vector3(1, 1, 1) } },
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    w.puddleMaterial.userData.sceneLinear = true;
  }
  const mesh = new THREE.Mesh(geometry, w.puddleMaterial);
  mesh.renderOrder = 2;
  mesh.onBeforeRender = () => {
    const u = mesh.material.uniforms,
      t = performance.now() / 1000;
    u.uTime.value = w.reducedMotion?.matches ? 0 : t;
    u.uPulse.value = w.reducedMotion?.matches ? 0.5 : 0.5 + 0.5 * Math.sin(t * 4);
    if (w.fx) u.uTint.value.copy(w.fx.tint);
  };
  return mesh;
}
