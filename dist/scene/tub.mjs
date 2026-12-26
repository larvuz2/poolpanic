// A round hot tub's water (26 December 2026: the ship's was a flat turquoise disc with white hexagons on it): the shared water
// (scene/water.mjs, its `spa` look, with the foam line at the tub's side) and round soft bubbles that swell up out of it and pop.
// Two draw calls, as before; the bubbles move on the card, so a frame makes and writes nothing but the time.
import * as THREE from "../assets/three.module.js";
import { createWater } from "./water.mjs";
import { rngOf } from "./geom.mjs";

const SHAPE = `void waterShape(inout vec3 p, inout vec2 slope, inout vec4 ex) { ex.z = uR - length(p.xz); }`;

const BUBBLE_VERTEX = `
uniform float uTime;
attribute vec4 seed; // where in the tub (x, z), its moment, its size
varying vec2 vAt;
varying float vLife;
void main() {
  float k = fract(uTime * (0.35 + fract(seed.z * 7.3) * 0.4) + seed.z);
  float size = seed.w * (0.45 + 0.55 * smoothstep(0.0, 0.7, k)) * (1.0 + 0.5 * smoothstep(0.9, 1.0, k));
  vec3 c = vec3(seed.x + 0.025 * sin(uTime * 1.7 + seed.z * 40.0), size * 0.35 + k * k * 0.09, seed.y + 0.025 * cos(uTime * 1.3 + seed.z * 31.0));
  vec4 mv = modelViewMatrix * vec4(c, 1.0);
  mv.xy += position.xy * size;
  vAt = position.xy;
  vLife = smoothstep(0.0, 0.12, k) * (1.0 - smoothstep(0.88, 1.0, k));
  gl_Position = projectionMatrix * mv;
}`;
const BUBBLE_FRAGMENT = `
uniform float uLight;
varying vec2 vAt;
varying float vLife;
void main() {
  float r = length(vAt);
  float body = 1.0 - smoothstep(0.82, 1.0, r);
  // a thin bright skin, hardly anything inside, and the light's two marks on it
  float skin = smoothstep(0.5, 0.88, r) * body;
  float shine = 1.0 - smoothstep(0.1, 0.3, length(vAt - vec2(-0.34, 0.38)));
  float back = 1.0 - smoothstep(0.06, 0.2, length(vAt - vec2(0.36, -0.4)));
  float a = (body * 0.16 + skin * 0.6 + shine * 0.9 + back * 0.45) * vLife;
  if (a < 0.02) discard;
  vec3 c = mix(vec3(0.62, 0.9, 0.92), vec3(1.0), clamp(skin * 0.6 + shine + back, 0.0, 1.0));
  gl_FragColor = vec4(c * mix(0.1, 1.0, uLight), min(a, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// `x, z` its middle, `y` the water's height, `r` the water's radius.
// Added to `parent`; returns { water, bubbles }.
export function hotTubWater(w, parent, { x, z, y, r, shallow, deep, count = 56 }) {
  const rand = rngOf(19); // (its own dice: the venue's are not thrown)
  const geo = new THREE.CircleGeometry(r, 40);
  geo.rotateX(-Math.PI / 2);
  // (the web of light is the world's one: the pool's size and height of it are put back after the tub's water is made)
  w.poolUniforms ||= { uTime: { value: 0 }, uCaustic: { value: 1 } };
  const sun = w.poolUniforms.uCausticSun?.value.clone(),
    rays = w.poolUniforms.uRays?.value;
  const water = createWater(w, geo, "spa", {
    shallow,
    deep,
    // (the bed just under the surface: the shared water takes what stands well over its floor for a bather and clears round it,
    // and the dressed tubs' insides lie close under the water; with this it is one milky body with its web of light)
    bed: y - 0.1,
    ripples: false,
    vertexHead: "uniform float uR;",
    shape: SHAPE,
    uniforms: { uR: { value: r } },
  });
  if (sun) {
    w.poolUniforms.uCausticSun.value.copy(sun);
    w.poolUniforms.uRays.value = rays;
  }
  water.position.set(x, y, z);
  parent.add(water);

  const quad = new THREE.PlaneGeometry(2, 2),
    field = new THREE.InstancedBufferGeometry(),
    seeds = new Float32Array(count * 4);
  field.index = quad.index;
  field.setAttribute("position", quad.attributes.position);
  for (let i = 0; i < count; i++) {
    // (most of them gathered over the jets, round the side)
    const jet = i % 4 < 3,
      a = jet ? ((i % 5) / 5) * Math.PI * 2 + (rand() - 0.5) * 0.7 : rand() * Math.PI * 2,
      d = (jet ? 0.55 + rand() * 0.3 : Math.sqrt(rand()) * 0.8) * r;
    seeds.set([Math.cos(a) * d, Math.sin(a) * d, rand(), 0.02 + rand() * rand() * 0.045], i * 4);
  }
  field.setAttribute("seed", new THREE.InstancedBufferAttribute(seeds, 4));
  field.instanceCount = count;
  const uTime = { value: 0 },
    uLight = { value: 1 };
  const bubbles = new THREE.Mesh(
    field,
    new THREE.ShaderMaterial({
      uniforms: { uTime, uLight },
      vertexShader: BUBBLE_VERTEX,
      fragmentShader: BUBBLE_FRAGMENT,
      transparent: true,
      depthWrite: false,
    }),
  );
  bubbles.material.userData.sceneLinear = true;
  bubbles.position.set(x, y, z);
  bubbles.frustumCulled = false;
  parent.add(bubbles);
  w.updaters.push((time, dt, world) => {
    const t = world.reducedMotion?.matches ? 1.3 : time;
    water.material.uniforms.uTime.value = t;
    water.material.uniforms.uLight.value = world.water?.material.uniforms.uLight.value ?? 1;
    uTime.value = t;
    uLight.value = water.material.uniforms.uLight.value;
  });
  return { water, bubbles };
}
