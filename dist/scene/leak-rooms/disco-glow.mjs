// The shaders of the Aqua Disco's plant room (2 January 2027): the mirror ball's specks wandering over everything, the velvet and
// mirror-tile walls, the black marble, the lit squares and neon tubes (one mesh), the dance floor under the water and the ball
// itself. Everything that moves moves by the room's clock (`uPlantTime`): nothing is worked out on the processor.
import { THREE } from "../kit.mjs";
import { LEAK_BASE } from "../../leak-plan.mjs";

// Where the mirror ball hangs, in the room's frame.
export const BALL = { x: 17.0, y: 3.5, z: -1.15, r: 0.8 };

const v3 = (x, y, z) => `vec3(${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`;
export const HASH = `
float discoHash(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }`;
// The four colours of the club's floor (linear).
export const FOUR = `
vec3 discoColour(float h) {
  return h < 0.3 ? vec3(1.0, 0.03, 0.42) : h < 0.6 ? vec3(0.02, 0.68, 1.0) : h < 0.82 ? vec3(0.27, 0.08, 1.0) : vec3(1.0, 0.48, 0.03);
}`;
// The ball's specks on whatever is at `room`: sparse round spots on a slowly turning sphere of cells round it.
export const SPECKS = `
${HASH}
vec3 discoSpecks(vec3 room, float time) {
  vec3 d = room - ${v3(BALL.x, BALL.y, BALL.z)};
  float far = length(d);
  d /= max(far, 1e-3);
  vec2 g = vec2(fract(atan(d.z, d.x) / 6.2831853 + time * 0.012) * 52.0, asin(clamp(d.y, -1.0, 1.0)) * 11.0);
  vec2 c = floor(g);
  float h = discoHash(c);
  vec2 f = fract(g) - 0.5;
  float on = step(0.84, h) * (1.0 - smoothstep(0.12, 0.28, length(f)));
  vec3 tint = h > 0.93 ? vec3(0.35, 0.9, 1.0) : h > 0.86 ? vec3(1.0, 0.35, 0.8) : vec3(0.85, 0.75, 1.0);
  return tint * (on * clamp(1.5 - far / 14.0, 0.0, 1.0) * smoothstep(0.9, 1.8, far));
}`;

// Puts code of the room's own after the engine's light has been worked out (`outgoingLight`, with `plantN`, `plantShade` and the
// room's uniforms to hand). Call after `ctx.lit`.
export function after(material, key, glsl, uniforms = {}) {
  const base = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    base.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    const names = Object.entries(uniforms)
      .map(([name, u]) => `uniform ${u.value?.isTexture ? "sampler2D" : "float"} ${name};`)
      .join("\n");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${names}\n${SPECKS}`)
      .replace(
        "#include <opaque_fragment>",
        `{
  vec3 room = vPlantP - ${v3(LEAK_BASE.x, 0, LEAK_BASE.z)};
  ${glsl}
}
#include <opaque_fragment>`,
      );
  };
  const old = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => old() + "-disco-" + key;
  return material;
}

// What lies over the flood (dress.flood.glsl): the floor's lit squares glowing up through it (the same squares as the floor's
// own), a few large soft cells of light, and the neon drawn down it in long upright streaks (2 January 2027: the water is the
// room's star; before it read as dark blue with thin wiggling lines).
const NEONS = [
  [6.5, 3.2, -10.4, 1.0, 0.05, 0.45],
  [12.0, 3.4, -10.4, 0.04, 0.6, 1.0],
  [19.4, 3.0, -5.5, 1.0, 0.5, 0.08],
  [19.4, 2.6, 0.5, 1.0, 0.06, 0.55],
  [19.4, 2.6, 6.3, 0.05, 0.65, 1.0],
  [16.5, 3.2, 10.4, 1.0, 0.05, 0.5],
  [9.5, 3.2, 10.4, 1.0, 0.5, 0.08],
];
export const floodOwn = (U) => ({
  uniforms: { uPlantTime: U.uPlantTime },
  head: `
uniform float uPlantTime;
${HASH}
${FOUR}
float discoStreak(vec3 at, vec2 wob) {
  vec3 m = vec3(at.x, 2.0 * vWorld.y - at.y, at.z);
  vec3 ray = normalize(vWorld - cameraPosition);
  vec3 d = normalize(m - cameraPosition) - ray;
  vec2 flat_ = ray.xz / max(length(ray.xz), 1e-4);
  float across = d.x * flat_.y - d.z * flat_.x + wob.x;
  float along = d.y + wob.y * 0.4;
  return exp(-(across * across * 3200.0 + along * along * 14.0));
}`,
  body: `{
  vec2 q = (p + lean * 0.06 + wob * 0.8) / 0.72;
  vec2 cell = floor(q), f = fract(q);
  float h = discoHash(cell);
  float turn = floor(uPlantTime * 0.16 + h * 7.0);
  float lit = step(0.76, discoHash(cell + turn * 3.17));
  vec2 e = min(f, 1.0 - f) * 0.72;
  float pane = smoothstep(0.005, 0.1, min(e.x, e.y));
  vec3 hue = discoColour(discoHash(cell * 1.7 + turn));
  col += hue * lit * (0.05 + 0.4 * pane) * (0.75 + 0.25 * sin(uPlantTime * 2.1 + h * 6.28));
  float cells = textureLod(tCaustic, p / 13.0 + lean * 0.05 + vec2(0.007, 0.005) * t, 1.6).g;
  col += vec3(0.04, 0.3, 0.55) * smoothstep(0.32, 0.72, cells) * 0.5;
  vec2 bent = lean * vec2(0.03, 0.08);
  ${NEONS.map(
    ([x, y, z, r, g, b]) =>
      `col += vec3(${r.toFixed(2)}, ${g.toFixed(2)}, ${b.toFixed(2)}) * (0.75 * discoStreak(${v3(x + LEAK_BASE.x, y, z + LEAK_BASE.z)}, bent));`,
  ).join("\n  ")}
}`,
});

// The walls above the rail are buttoned velvet (the material's own picture); below it a dado of mirror mosaic whose tiles catch
// the coloured light, a few of them at a time.
export const WALL_GLSL = `
  vec2 q = vec2(abs(plantN.x) > 0.5 ? room.z : room.x, room.y);
  bool stair = abs(room.z + 8.0) < 0.3 && room.x < 6.2;
  if (room.y < (stair ? 3.46 : 1.86)) {
    vec2 uv = q / 1.5;
    vec3 tile = texture2D(tDiscoMirror, uv).rgb;
    vec2 cell = floor(uv * 20.0);
    float h = discoHash(cell);
    // (broad washes of the club's colours lie across the mirrors, and single tiles flash)
    float wash = sin(q.x * 0.8 + uPlantTime * 0.35) * 0.5 + sin(q.x * 0.31 - uPlantTime * 0.22 + q.y * 1.7) * 0.5;
    vec3 hue = mix(vec3(0.32, 0.04, 0.75), vec3(0.03, 0.34, 0.85), smoothstep(-0.5, 0.5, wash));
    hue = mix(hue, vec3(0.85, 0.05, 0.5), smoothstep(0.35, 0.85, sin(q.x * 0.47 + 2.0)));
    float lum = tile.g;
    vec3 c = plantShade(tile * vec3(0.3, 0.24, 0.55), vPlantP, plantN, 0.1, 0.5);
    c += hue * lum * lum * (0.1 + 0.55 * h * h * h);
    float flash = step(0.9, h) * pow(max(sin(uPlantTime * (0.6 + h) + h * 91.0), 0.0), 6.0);
    c += mix(vec3(1.0, 0.55, 0.2), vec3(0.7, 0.9, 1.0), step(0.95, h)) * flash * lum * 1.4;
    c *= 0.5 + 0.5 * smoothstep(0.0, 0.45, room.y);
    outgoingLight = c;
  }
  else {
    // (the velvet's own shade drawn deeper, its seams dark and its gold buttons bright, and the walls darker towards the top:
    // the near wall by the stairs most of all, which stood as a flat bright purple)
    #ifdef USE_MAP
    vec3 cloth = texture2D(map, vMapUv).rgb;
    outgoingLight *= 0.45 + 1.15 * cloth.g;
    outgoingLight += vec3(0.55, 0.3, 0.05) * smoothstep(0.015, 0.07, cloth.r - cloth.b);
    #endif
    outgoingLight *= mix(1.0, stair ? 0.45 : 0.68, smoothstep(2.9, 5.4, room.y));
  }
  outgoingLight += discoSpecks(room, uPlantTime) * (0.45 * (1.0 - smoothstep(4.4, 6.0, room.y)));`;

// Polished black marble: it takes the room's picture at a glance and the ball's specks.
export const MARBLE_GLSL = `
  vec3 view = normalize(cameraPosition - vPlantP);
  if (uPlantHasProbe > 0.5 && plantN.y > 0.6) {
    vec3 back = reflect(-view, vec3(0.0, 1.0, 0.0));
    float glance = 0.05 + 0.5 * pow(1.0 - max(view.y, 0.0), 3.0);
    outgoingLight += min(textureCube(tPlantProbe, back, 1.5).rgb, vec3(1.2)) * glance * 0.6;
  }
  outgoingLight += discoSpecks(room, uPlantTime) * 0.16;`;

// ---- the lit squares, the neon and the sequins: one mesh -----------------------------------------------------------------------
// Each piece carries its colour and (phase, step of the way it edges or -1, kind): 0 a square of the dance floor, lit one after
// another and brightest on the two steps that matter next; 1 a neon tube or a lamp's shade; 2 a sequin costume.
const LIGHT_VERTEX = `
attribute vec3 tint;
attribute vec3 mark;
varying vec3 vTint;
varying vec3 vMark;
varying vec3 vRoom;
void main() {
  vTint = tint;
  vMark = mark;
  vec4 p = modelMatrix * vec4(position, 1.0);
  vRoom = p.xyz - ${v3(LEAK_BASE.x, 0, LEAK_BASE.z)};
  gl_Position = projectionMatrix * viewMatrix * p;
}`;
const LIGHT_FRAGMENT = `
uniform float uPlantTime, uDiscoStep;
varying vec3 vTint;
varying vec3 vMark;
varying vec3 vRoom;
${HASH}
void main() {
  float kind = vMark.z, k = 1.0;
  vec3 c = vTint;
  if (kind < 0.5) {
    float wave = 0.5 + 0.5 * sin(uPlantTime * 2.6 - vMark.x);
    k = 0.4 + 0.55 * wave * wave;
    float next = vMark.y - uDiscoStep;
    if (vMark.y >= 0.0 && next > 0.5 && next < 2.5) k = 1.15 + 0.5 * wave;
    c *= k;
  } else if (kind < 1.5) {
    c *= 1.0 + 0.08 * sin(uPlantTime * 3.1 + vMark.x);
  } else {
    vec2 cell = floor(vec2(vRoom.x + vRoom.z, vRoom.y) * 28.0);
    float h = discoHash(cell);
    c = c * (0.16 + 0.22 * h) + step(0.9, h) * pow(max(sin(uPlantTime * 2.0 + h * 97.0), 0.0), 8.0) * vec3(1.2);
  }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function lightsMaterial(U) {
  return new THREE.ShaderMaterial({
    uniforms: { uPlantTime: U.uPlantTime, uDiscoStep: U.uDiscoStep },
    vertexShader: LIGHT_VERTEX,
    fragmentShader: LIGHT_FRAGMENT,
  });
}

// ---- the dance floor under the water (and under the coach once it is dry) ------------------------------------------------------
const BED_VERTEX = `
varying vec3 vRoom;
void main() {
  vec4 p = modelMatrix * vec4(position, 1.0);
  vRoom = p.xyz - ${v3(LEAK_BASE.x, 0, LEAK_BASE.z)};
  gl_Position = projectionMatrix * viewMatrix * p;
}`;
const BED_FRAGMENT = `
uniform float uPlantTime;
uniform sampler2D tGlass;
uniform float uHasGlass;
varying vec3 vRoom;
${FOUR}
${SPECKS}
void main() {
  vec2 q = vRoom.xz / 0.72;
  vec2 cell = floor(q), f = fract(q);
  vec2 e = min(f, 1.0 - f) * 0.72;
  float h = discoHash(cell);
  vec3 c = uHasGlass > 0.5 ? texture2D(tGlass, vRoom.xz / 2.88).rgb * 0.75 : vec3(0.012, 0.01, 0.028);
  // (one square in four or five lit from below, each breathing to a slow beat and now and then moving on)
  float turn = floor(uPlantTime * 0.16 + h * 7.0);
  float lit = step(0.76, discoHash(cell + turn * 3.17));
  float beat = 0.65 + 0.35 * sin(uPlantTime * 2.1 + h * 6.28);
  float pane = smoothstep(0.015, 0.09, min(e.x, e.y));
  vec3 hue = discoColour(discoHash(cell * 1.7 + turn));
  c = mix(c, hue * (0.44 * beat) * (0.72 + 0.28 * smoothstep(0.0, 0.34, min(e.x, e.y))), lit * pane);
  c += hue * lit * 0.08;
  // the gold joints
  c = mix(c, vec3(0.16, 0.09, 0.02), 1.0 - smoothstep(0.008, 0.02, min(e.x, e.y)));
  c += discoSpecks(vRoom, uPlantTime) * 0.3;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function bedMaterial(U, glass) {
  return new THREE.ShaderMaterial({
    uniforms: { uPlantTime: U.uPlantTime, tGlass: { value: glass }, uHasGlass: { value: glass ? 1 : 0 } },
    vertexShader: BED_VERTEX,
    fragmentShader: BED_FRAGMENT,
  });
}

// ---- the mirror ball ----------------------------------------------------------------------------------------------------------
// (every mirror ball of the room in one mesh, each with its own middle)
const BALL_VERTEX = `
attribute vec3 centre;
varying vec3 vP;
varying vec3 vWorld;
void main() {
  vP = position - centre;
  vec4 p = modelMatrix * vec4(position, 1.0);
  vWorld = p.xyz;
  gl_Position = projectionMatrix * viewMatrix * p;
}`;
const BALL_FRAGMENT = `
uniform float uPlantTime;
varying vec3 vP;
varying vec3 vWorld;
${HASH}
${FOUR}
void main() {
  vec3 n = normalize(vP);
  vec2 g = vec2(fract(atan(n.z, n.x) / 6.2831853 + uPlantTime * 0.03) * 44.0, acos(clamp(n.y, -1.0, 1.0)) * 7.0);
  vec2 cell = floor(g), f = fract(g);
  float h = discoHash(cell);
  vec3 view = normalize(cameraPosition - vWorld);
  float lamp = max(dot(n, normalize(vec3(-0.6, 0.55, 0.4))), 0.0);
  // (each little mirror a shade of its own, some of them the room's colours, a few flashing)
  vec3 c = mix(vec3(0.09, 0.08, 0.2), vec3(0.75, 0.72, 0.95), h * h) * (0.35 + 0.75 * lamp);
  c = mix(c, discoColour(fract(h * 7.0)) * 0.7, step(0.68, fract(h * 13.0)) * 0.75);
  c += step(0.86, fract(h * 29.0)) * pow(max(sin(uPlantTime * 2.4 + h * 113.0), 0.0), 5.0) * vec3(1.6);
  vec2 e = min(f, 1.0 - f);
  c *= 0.25 + 0.75 * smoothstep(0.04, 0.14, min(e.x, e.y));
  c += vec3(0.35, 0.12, 0.6) * pow(1.0 - max(dot(n, view), 0.0), 3.0);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function ballMaterial(U) {
  return new THREE.ShaderMaterial({
    uniforms: { uPlantTime: U.uPlantTime },
    vertexShader: BALL_VERTEX,
    fragmentShader: BALL_FRAGMENT,
  });
}
