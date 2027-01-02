// The plant room's light (the art pass, 26 December 2026): the room is dark, and lit by painted lamps, not by three's lights. The
// venue's sun and sky are made for a bright hall 160 m away, so every material down here is a MeshStandardMaterial whose last step
// is replaced by `plantShade`: a cool ambient, a soft warm key from the camera's side, the caged lamps and the warm lamps over the
// coach's path, a cool shaft from the stairs' door, the red beacon at the leaking tank, the water's web of light on whatever stands
// near it, contact darkening at the water line and a soft blob under each coach. No new light in the scene, so nothing is compiled
// or paid for upstairs.
import { THREE } from "./kit.mjs";
import { waterPictures } from "./water.mjs";
import { LEAK_BASE } from "../leak-plan.mjs";

// (the lamps, their places and colours, are each room's dressing's: scene/leak-rooms/, `lights`)
export function plantUniforms(w, plan, dress) {
  const at = [],
    colour = [];
  for (const [x, y, z, reach, r, g, b] of dress.lights(plan)) {
    at.push(new THREE.Vector4(x + LEAK_BASE.x, y, z + LEAK_BASE.z, reach));
    colour.push(new THREE.Vector3(r, g, b));
  }
  const noise = noiseTexture();
  w.textures?.push(noise);
  return {
    // (the shader's own numbers: how many lamps, where the tank's red beacon glows)
    count: at.length,
    beacon: [plan.tank.minX - 0.6, 3.2, plan.tank.minZ - 0.4],
    uPlantAt: { value: at },
    uPlantColour: { value: colour },
    uPlantTime: { value: 0 },
    uPlantFlood: { value: 1 },
    uPlantRed: { value: 1 },
    // (x, z, feet, there) of each coach down here: his soft shadow on whatever is under him
    uPlantCoach: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
    tPlantNoise: { value: noise },
    tPlantProbe: { value: null },
    uPlantHasProbe: { value: 0 },
    tPlantWeb: { value: w.headless ? noise : waterPictures().caustics },
  };
}

// Tiling value noise, four different octaves in its four channels: concrete, grime, chips and the tiles' variation read it.
function noiseTexture(size = 256) {
  const data = new Uint8Array(size * size * 4);
  const hash = (x, y, s) => {
    const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const value = (x, y, cells, s) => {
    const fx = (x / size) * cells,
      fy = (y / size) * cells,
      ix = Math.floor(fx),
      iy = Math.floor(fy),
      ux = (fx - ix) ** 2 * (3 - 2 * (fx - ix)),
      uy = (fy - iy) ** 2 * (3 - 2 * (fy - iy)),
      at = (i, j) => hash((ix + i) % cells, (iy + j) % cells, s),
      a = at(0, 0) + (at(1, 0) - at(0, 0)) * ux,
      b = at(0, 1) + (at(1, 1) - at(0, 1)) * ux;
    return a + (b - a) * uy;
  };
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      for (let c = 0; c < 4; c++) {
        const cells = [4, 9, 23, 64][c];
        data[(y * size + x) * 4 + c] =
          255 * (value(x, y, cells, c) * 0.65 + value(x, y, cells * 3, c + 7) * 0.35);
      }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const f = (n) => n.toFixed(3);
const vec3 = (c) => `vec3(${c.join(", ")})`;
const head = (count, beacon, S) => `
uniform vec4 uPlantAt[${count}];
uniform vec3 uPlantColour[${count}];
uniform float uPlantTime, uPlantFlood, uPlantRed;
uniform vec4 uPlantCoach[3];
uniform sampler2D tPlantNoise, tPlantWeb;
uniform samplerCube tPlantProbe;
uniform float uPlantHasProbe;
varying vec3 vPlantP;
#ifdef PLANT_KIT
varying vec2 vPlantSurf;
#endif

vec3 plantShade(vec3 albedo, vec3 P, vec3 N, float rough, float metal) {
  vec3 room = P - vec3(${f(LEAK_BASE.x)}, 0.0, ${f(LEAK_BASE.z)});
  vec3 V = normalize(cameraPosition - P);
  float up = N.y * 0.5 + 0.5;
  vec3 light = mix(${vec3(S.low)}, ${vec3(S.high)}, up);
  // a soft key from the camera's side and above: every round thing has a lit side and a cool side
  light += ${vec3(S.key)} * max(dot(N, vec3(-0.53, 0.72, 0.44)), 0.0);
  vec3 spec = vec3(0.0);
  float gloss = (1.0 - rough) * (1.0 - rough);
  float power = mix(90.0, 6.0, rough);
  for (int i = 0; i < ${count}; i++) {
    vec3 d = uPlantAt[i].xyz - P;
    float r2 = dot(d, d), R = uPlantAt[i].w;
    float fall = clamp(1.0 - r2 / (R * R), 0.0, 1.0);
    if (fall <= 0.0) continue;
    fall = fall * fall / (1.0 + r2 * 0.16);
    vec3 L = d * inversesqrt(r2 + 1e-4);
    float facing = max((dot(N, L) + 0.2) / 1.2, 0.0);
    light += uPlantColour[i] * (fall * facing);
    spec += uPlantColour[i] * (fall * pow(max(dot(N, normalize(L + V)), 0.0), power) * step(0.0, dot(N, L)));
  }
  // the cool shaft that falls from the door at the top of the stairs, down the stairs to the floor
  vec2 across = vec2(room.z + 7.0 - max(0.0, 3.0 - room.y) * 0.15, room.x - 1.3 - max(0.0, 4.2 - room.y) * 0.9);
  light += ${vec3(S.shaft)} * exp(-dot(across * vec2(0.8, 0.55), across * vec2(0.8, 0.55))) * (0.35 + 0.65 * max(N.y, 0.0));
  // the beacon's red on the tank and round it
  vec3 rd = vec3(${beacon.map(f).join(", ")}) - room;
  float rf = clamp(1.0 - dot(rd, rd) / 13.0, 0.0, 1.0);
  light += vec3(1.5, 0.05, 0.03) * (rf * rf * uPlantRed * max((dot(N, normalize(rd)) + 0.5) / 1.5, 0.0));
  // the water's web of light, thrown up onto what stands in it
  float low = clamp(1.0 - room.y / 2.6, 0.0, 1.0) * uPlantFlood * (1.0 - max(N.y, 0.0));
  if (low > 0.0) {
    vec2 q = vec2(room.x + room.z, room.y * 1.6) * 0.23;
    float a = texture2D(tPlantWeb, q + vec2(uPlantTime * 0.021, uPlantTime * 0.013)).r;
    float b = texture2D(tPlantWeb, q * 0.83 - vec2(uPlantTime * 0.017, -uPlantTime * 0.019)).r;
    light += ${vec3(S.web)} * (min(a, b) * low * low * 1.3);
  }
  vec3 c = albedo * light * (1.0 - metal * 0.35) + spec * (gloss * 1.6 + 0.02) * mix(vec3(1.0), albedo * 2.0, metal);
  // a cool edge of light on what turns away
  c += ${vec3(S.rim)} * pow(1.0 - max(dot(N, V), 0.0), 4.0) * (0.25 + gloss);
  // darker where things meet the water and the floor, and up where a ceiling would be
  float wall = 1.0 - max(N.y, 0.0);
  c *= 1.0 - wall * 0.5 * (1.0 - smoothstep(0.02, 0.5, room.y));
  c *= 1.0 - 0.8 * smoothstep(4.6, 8.5, room.y);
  // each coach's soft shadow on what is under him
  if (N.y > 0.6)
    for (int i = 0; i < 3; i++) {
      vec4 k = uPlantCoach[i];
      if (k.w < 0.5) continue;
      float above = k.z - P.y;
      if (above < -0.08) continue;
      float d = length(P.xz - k.xy);
      c *= 1.0 - 0.6 * (1.0 - smoothstep(0.08, 0.5 + above * 0.12, d)) / (1.0 + above * 0.6);
    }
  return c;
}
`;

// The kit: every code-built thing of the room in one mesh, each vertex its colour and (roughness, kind). `hanger` is steel too: the
// upright rods a pipe hangs by, which thin away to nothing where they would hang right before the camera, across the coach.
export const KIND = { paint: 0, concrete: 1, tiles: 2, hazard: 3, wood: 4, glow: 5, steel: 6, hanger: 6.25 };
export const HANGER = { r: 0.016, gone: 1.9, whole: 2.7 }; // its radius; metres from the camera, seen from above
const hangers = `
  if (aSurf.y > 6.1 && aSurf.y < 6.4) {
    float near = distance((modelMatrix * vec4(transformed, 1.0)).xz, cameraPosition.xz);
    transformed -= normal * ${HANGER.r} * (1.0 - smoothstep(${HANGER.gone}, ${HANGER.whole}, near));
  }
`;
const kitSurfaces = (T) => `
{
  float kind = floor(vPlantSurf.y + 0.5);
  vec3 room = vPlantP - vec3(${f(LEAK_BASE.x)}, 0.0, ${f(LEAK_BASE.z)});
  vec3 wn = plantN;
  vec3 an = abs(wn);
  vec2 q = an.y > 0.6 ? room.xz : (an.x > an.z ? room.zy : room.xy);
  vec4 n = texture2D(tPlantNoise, q * 0.11);
  vec4 m = texture2D(tPlantNoise, q * 0.63 + 0.37);
  if (kind == 0.0 || kind == 6.0) {
    // painted metal: its tone wanders, grime runs down it, the paint is chipped to rust here and there
    plantAlbedo *= 0.82 + 0.34 * n.g;
    float chip = smoothstep(0.7, 0.76, m.g * 0.55 + n.b * 0.45);
    plantAlbedo = mix(plantAlbedo, vec3(0.16, 0.055, 0.02), chip * (kind == 0.0 ? 0.85 : 0.5));
    plantRough = mix(plantRough, 0.8, chip);
  } else if (kind == 1.0) {
    // wet concrete: mottled and stained, cracked, with puddles that mirror the lamps
    vec4 big = texture2D(tPlantNoise, q * 0.29 + 0.13);
    plantAlbedo *= 0.78 + 0.36 * n.g + 0.2 * (m.a - 0.5);
    plantAlbedo *= vec3(1.06, 0.99, 0.89);
    float stain = smoothstep(0.54, 0.66, big.g * 0.7 + m.g * 0.3);
    plantAlbedo = mix(plantAlbedo, plantAlbedo * vec3(0.66, 0.58, 0.46), stain * 0.6);
    vec2 bent = q + (vec2(m.r, m.g) - 0.5) * 0.22;
    float crack = (1.0 - smoothstep(0.002, 0.011, abs(texture2D(tPlantNoise, bent * 0.21).r - 0.5))) * smoothstep(0.42, 0.6, n.a * 0.4 + big.r * 0.6);
    plantAlbedo *= 1.0 - 0.65 * crack;
    plantAlbedo *= 1.0 + 0.5 * step(0.77, m.a) - 0.35 * step(m.a, 0.23);
    float puddle = smoothstep(0.57, 0.6, big.r * 0.75 + n.r * 0.25) * step(0.6, an.y);
    plantAlbedo *= 1.0 - 0.34 * puddle;
    plantRough = mix(0.72, 0.04, puddle);
    plantWet = puddle;
  } else if (kind == 2.0) {
    // glazed brick tiles: a teal dado, a red rail, a hazard band, cream above, grime at the water's line and in runs
    vec2 size = vec2(0.46, 0.23);
    float row = floor(q.y / size.y);
    vec2 t = vec2(q.x / size.x + 0.5 * mod(row, 2.0), q.y / size.y);
    vec2 cell = floor(t), in2 = fract(t);
    float h = fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.5);
    vec2 e = min(in2, 1.0 - in2) * size;
    float joint = 1.0 - smoothstep(0.006, 0.014, min(e.x, e.y));
    vec3 dado = ${vec3(T.dado)}, cream = ${vec3(T.cream)};
    vec3 tile = room.y < 1.38 ? dado : cream;
    tile *= 0.8 + 0.38 * h + 0.12 * (m.r - 0.5);
    if (h > 0.93) tile = mix(tile, dado * 1.7, 0.45);
    plantRough = 0.16 + 0.2 * h;
    // (the bevel: each tile's edges turn a little, so the lamps catch them)
    vec2 tilt = (1.0 - smoothstep(vec2(0.0), vec2(0.035), e)) * sign(in2 - 0.5);
    vec3 side = an.x > an.z ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
    plantN = normalize(wn + side * tilt.x * 0.55 + vec3(0.0, 1.0, 0.0) * tilt.y * 0.55);
    plantAlbedo = mix(tile, ${vec3(T.grout)}, joint);
    plantRough = mix(plantRough, 0.9, joint);
    if (abs(room.y - 1.43) < 0.055) { plantAlbedo = ${vec3(T.rail)} * (0.8 + 0.4 * n.g); plantRough = 0.2; plantN = wn; }
    if (abs(room.y - 1.665) < 0.175) {
      float s = step(0.5, fract((q.x + q.y) * 1.7));
      plantAlbedo = mix(${vec3(T.stripeDark)}, ${vec3(T.stripeLight)}, s) * (0.7 + 0.6 * m.g);
      plantAlbedo = mix(plantAlbedo, cream * 0.7, smoothstep(0.66, 0.74, m.b * 0.6 + n.a * 0.4));
      plantRough = 0.45;
      plantN = wn;
    }
    // (rust and dirt running down from above, green scum where the water laps)
    vec4 run = texture2D(tPlantNoise, vec2(q.x * 0.42, q.y * 0.028));
    float streak = smoothstep(0.55, 0.85, run.g) * smoothstep(0.4, 4.0, room.y);
    plantAlbedo = mix(plantAlbedo, vec3(0.09, 0.04, 0.015), streak * 0.6);
    float scum = 1.0 - smoothstep(0.12, 0.3 + 0.25 * n.b, room.y);
    plantAlbedo = mix(plantAlbedo, ${vec3(T.scum)}, scum * 0.85);
    plantAlbedo *= 0.8 + 0.4 * n.r;
  } else if (kind == 3.0) {
    // old yellow and black paint on the edges of where the coach stands: faded, scuffed, chipped to the concrete
    float s = step(0.5, fract((room.x + room.z + room.y) * 2.2));
    plantAlbedo = mix(vec3(0.025, 0.025, 0.027), vec3(0.82, 0.49, 0.015), s) * (0.75 + 0.45 * m.g);
    vec4 chips = texture2D(tPlantNoise, q * 1.9);
    float worn = max(smoothstep(0.6, 0.66, m.b * 0.55 + chips.g * 0.45), smoothstep(0.66, 0.72, n.a * 0.6 + chips.b * 0.4));
    plantAlbedo = mix(plantAlbedo, vec3(0.19, 0.18, 0.16) * (0.7 + 0.6 * chips.r), worn * 0.9);
  } else if (kind == 4.0) {
    vec4 g = texture2D(tPlantNoise, vec2(q.x * 0.9, q.y * 0.09));
    plantAlbedo *= 0.65 + 0.7 * g.b;
  }
}
`;

// `style`: "kit" (the code-built mesh), "model" (a prop model, its daylight paint toned down) or "lit" (a dressing's own
// material, as it is).
function patch(material, U, dress, style, key = "") {
  const kit = style === "kit";
  material.onBeforeCompile = (shader) => {
    const { count, beacon, ...uniforms } = U;
    Object.assign(shader.uniforms, uniforms);
    const define = kit ? "#define PLANT_KIT\n" : "";
    shader.vertexShader =
      define +
      (kit ? "attribute vec2 aSurf;\nvarying vec2 vPlantSurf;\n" : "") +
      "varying vec3 vPlantP;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `${kit ? hangers : ""}
  #include <project_vertex>
  vec4 plantAt = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  plantAt = instanceMatrix * plantAt;
  #endif
  vPlantP = (modelMatrix * plantAt).xyz;` + (kit ? "\n  vPlantSurf = aSurf;" : ""),
      );
    shader.fragmentShader =
      define +
      shader.fragmentShader
        .replace("#include <common>", "#include <common>\n" + head(count, beacon, dress.shade))
        .replace(
          "#include <opaque_fragment>",
          `vec3 plantN = inverseTransformDirection(normal, viewMatrix);
  vec3 plantAlbedo = diffuseColor.rgb;
  float plantRough = roughnessFactor;
  float plantWet = 0.0;
  ${
    kit
      ? "plantRough = vPlantSurf.x;\n" +
        (dress.kit ? dress.kit(kitSurfaces(dress.tiles)) : kitSurfaces(dress.tiles)) +
        `
  float plantKind = floor(vPlantSurf.y + 0.5);
  outgoingLight = plantKind == 5.0
    ? diffuseColor.rgb * vPlantSurf.x
    : plantShade(plantAlbedo, vPlantP, plantN, plantRough, plantKind == 6.0 ? 0.8 : 0.0);
  if (plantWet > 0.0 && uPlantHasProbe > 0.5) {
    vec3 V = normalize(cameraPosition - vPlantP);
    vec3 R = reflect(-V, vec3(0.0, 1.0, 0.0));
    float fresnel = 0.1 + 0.9 * pow(1.0 - max(V.y, 0.0), 3.0);
    outgoingLight += min(textureCube(tPlantProbe, R, 1.0).rgb, vec3(1.5)) * fresnel * plantWet * 0.8;
  }`
      : style === "lit"
        ? `outgoingLight = plantShade(plantAlbedo, vPlantP, plantN, plantRough, metalnessFactor) + totalEmissiveRadiance;`
        : `// (the models' colour was painted for daylight: a little deeper down here, and glossy enamel)
  float grey = dot(plantAlbedo, vec3(0.3, 0.6, 0.1));
  plantAlbedo = mix(vec3(grey), plantAlbedo, 0.9);
  {
    float blue = smoothstep(1.25, 2.0, diffuseColor.b / max(diffuseColor.r, 0.004));
    plantAlbedo = mix(plantAlbedo, vec3(grey) * vec3(0.78, 0.98, 1.2), blue * 0.55);
    vec3 r = vPlantP - vec3(0.0, 0.0, 160.0);
    vec4 run = texture2D(tPlantNoise, vec2((r.x + r.z) * 0.55, r.y * 0.07));
    vec4 spot = texture2D(tPlantNoise, vec2(r.x - r.z, r.y * 1.3) * 0.23);
    float rust = max(smoothstep(0.69, 0.84, run.b) * smoothstep(0.45, 0.75, spot.g), smoothstep(0.79, 0.86, spot.b));
    rust *= blue * step(r.y, 3.6);
    plantAlbedo = mix(plantAlbedo, vec3(0.17, 0.058, 0.016) * (0.6 + 0.9 * spot.a), rust * 0.85);
    plantRough = mix(plantRough, 0.85, rust);
    plantAlbedo *= 0.85 + 0.3 * spot.r;
  }
  outgoingLight = plantShade(plantAlbedo, vPlantP, plantN, plantRough, 0.0) + totalEmissiveRadiance;`
  }
  #include <opaque_fragment>`,
        );
  };
  material.customProgramCacheKey = () => `plant-${style}-${dress.id}-${U.count}-${key}`;
  return material;
}

export const kitMaterial = (U, dress) =>
  patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), U, dress, "kit");
// A model's own material, lit as the room is. `rough`: enamelled tanks shine, wood and rubber do not.
export function modelMaterial(source, U, rough = 0.42, dress) {
  const m = source.clone();
  m.roughness = rough;
  m.metalness = 0;
  m.roughnessMap = m.metalnessMap = null;
  return patch(m, U, dress, "model");
}
// A dressing's own material (textured walls, floors), lit by the room's lamps as it is. Materials whose shaders differ by
// more than their settings pass a `key`.
export const litMaterial = (material, U, dress, key = "") => patch(material, U, dress, "lit", key);
