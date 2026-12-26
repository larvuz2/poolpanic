// How the game's people take the light (the art pass, 25 December 2026; docs/art/LOOK.md "The people"): one addition to three's standard material for
// every character model, so all of them are still one draw call each and two programs between them (a person, and a coach's face).
//   - A model's third picture says in its blue channel what each part is made of (tools/art/people/paint.py): 1 skin, 0.66 cloth, 0.33 rubber, 0 hair
//     (red is its occlusion, green its roughness).
//   - Metal (a whistle): a rubber far glossier than rubber is, so it mirrors the sky.
//   - Skin: the light wraps a little past the terminator and warms there, as if some of it had gone in.
//   - Everyone: a soft rim of the sky's own colour (the hemisphere light's, so it follows the venue and dies with the power), which lifts people off
//     the floor at the player's distance. Cloth has a sheen of its own at grazing angles.
//   - Wet (`setWet`, 0 to 1): darker and glossy, with drops; for whoever has just been in the water (swimmer-models.mjs, coach-model.mjs).
//   - A coach's face: the whites of the eyes are wet and keep a catchlight.
// Models without `userData.skin` on their material (an old one, a stand-in) are left exactly as they are.
import { strip } from "./trial.mjs";
import * as THREE from "../assets/three.module.js";

export const SKIN_LOOK = { rim: 0.2, wrap: 0.5, sheen: 0.14 };

const VERTEX = `#include <begin_vertex>
vSkinAt = position;`;

const PARS = `
varying vec3 vSkinAt;
uniform float uWet;
float gSkin = 0.0;
float skinHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
`;

// after the roughness map: what the texel is, and what water does to it
const SURFACE = `#include <roughnessmap_fragment>
float skinCode = 0.66;
#ifdef USE_ROUGHNESSMAP
  skinCode = texture2D(roughnessMap, vRoughnessMapUv).b;
#endif
gSkin = smoothstep(0.8, 0.95, skinCode);
float gCloth = clamp(1.0 - abs(skinCode - 0.66) * 5.0, 0.0, 1.0);
float gDrop = 0.0;
float gSpot = 0.0;
// (metal is told by being far glossier than any rubber: a whistle)
float gMetal = clamp(1.0 - abs(skinCode - 0.33) * 5.0, 0.0, 1.0) * smoothstep(0.23, 0.19, roughnessFactor);
if (uWet > 0.01) {
  // Drops: beads of every size, never in rows, a small light on the shoulder of each; none where they would be less than a pixel or two.
  vec3 cell = vSkinAt * 46.0;
  vec3 at = floor(cell);
  vec3 dice = vec3(skinHash(at), skinHash(at + 17.31), skinHash(at + 41.77));
  float size = mix(0.13, 0.31, dice.y * dice.y);
  vec3 off = (fract(cell) - 0.5 - (dice.zxy - 0.5) * 0.38) / size * vec3(1.0, 0.75, 1.0);
  float seen = 1.0 - smoothstep(0.5, 1.3, length(fwidth(vSkinAt)) * 46.0 / size);
  gDrop = step(0.6, dice.x) * smoothstep(1.0, 0.72, length(off)) * seen * uWet;
  gSpot = gDrop * smoothstep(0.6, 0.25, length(off - vec3(-0.15, 0.4, 0.2)));
  diffuseColor.rgb *= 1.0 - uWet * (0.1 + 0.08 * gSkin + 0.2 * gCloth);
  roughnessFactor = mix(roughnessFactor, mix(0.24, 0.34, gCloth), uWet * 0.85);
  roughnessFactor = mix(roughnessFactor, 0.14, gDrop);
}
`;

// skin's wrapped light, added where three adds the direct diffuse (the light's colour already carries its shadow)
const DIFFUSE = "reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );";
const WRAP = `${DIFFUSE}
	float wrapped = saturate((dot(geometryNormal, directLight.direction) + ${SKIN_LOOK.wrap.toFixed(2)}) / ${(1 + SKIN_LOOK.wrap).toFixed(2)});
	reflectedLight.directDiffuse += directLight.color * max(wrapped - dotNL, 0.0) * gSkin * vec3(0.9, 0.5, 0.3) * BRDF_Lambert(material.diffuseColor);`;

const RIM = `#include <lights_fragment_end>
{
  vec3 sky = ambientLightColor + 0.35;
  float up = 0.5;
  #if NUM_HEMI_LIGHTS > 0
    sky = hemisphereLights[0].skyColor;
    up = dot(geometryNormal, hemisphereLights[0].direction) * 0.5 + 0.5;
  #endif
  float graze = 1.0 - saturate(dot(geometryNormal, geometryViewDir));
  float rim = graze * graze * graze * (0.25 + 0.75 * up);
  totalEmissiveRadiance += sky * rim * ${SKIN_LOOK.rim.toFixed(2)} * (diffuseColor.rgb * 0.75 + 0.25);
  totalEmissiveRadiance += sky * graze * graze * gCloth * ${SKIN_LOOK.sheen.toFixed(2)} * diffuseColor.rgb * (1.0 - uWet);
  totalEmissiveRadiance += sky * (gSpot * 0.5 + gDrop * 0.12 * graze);
}
`;

const EYES = `#include <roughnessmap_fragment>
float gWhite = 0.0;
#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
  gWhite = smoothstep(0.55, 0.75, dot(vColor.rgb, vec3(0.333)));
#endif
roughnessFactor = mix(roughnessFactor, 0.12, gWhite);
`;
// (a catchlight that sits up and to one side of every eye, wherever the sun is)
const GLINT = `#include <lights_fragment_end>
totalEmissiveRadiance += vec3(1.0, 0.98, 0.95) * gWhite * smoothstep(0.982, 0.996, dot(geometryNormal, normalize(vec3(0.28, 0.42, 0.86)))) * 0.9;
`;

function addSkin(shader, wet) {
  shader.uniforms.uWet = wet;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vSkinAt;")
    .replace("#include <begin_vertex>", VERTEX);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\n" + PARS)
    .replace("#include <roughnessmap_fragment>", SURFACE)
    .replace(
      "#include <metalnessmap_fragment>",
      "#include <metalnessmap_fragment>\nmetalnessFactor = max(metalnessFactor, gMetal);",
    )
    .replace(
      "#include <lights_physical_pars_fragment>",
      strip.skin
        ? THREE.ShaderChunk.lights_physical_pars_fragment
        : THREE.ShaderChunk.lights_physical_pars_fragment.replace(DIFFUSE, WRAP),
    )
    .replace("#include <lights_fragment_end>", strip.skin ? "#include <lights_fragment_end>" : RIM);
}
function addEyes(shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <roughnessmap_fragment>", EYES)
    .replace("#include <lights_fragment_end>", GLINT);
}

// Puts the look on one material (its own `uWet`). A material's clone does not carry it (three copies no hooks): dress the clone too.
// `wet` is the uniform it shares with another copy of the same person's material, else it gets its own.
export function dressMaterial(material, wet = { value: 0 }) {
  if (material.name === "CoachFace") {
    material.onBeforeCompile = addEyes;
    material.customProgramCacheKey = () => "pool-panic-eyes";
  } else if (material.userData.skin) {
    material.userData.wet = wet;
    material.onBeforeCompile = (shader) => addSkin(shader, wet);
    material.customProgramCacheKey = () => "pool-panic-skin";
  }
  return material;
}
export function dressSkin(model) {
  model.traverse((o) => {
    if (o.isMesh) for (const m of [].concat(o.material)) dressMaterial(m);
  });
  return model;
}
// A copy of a dressed material that keeps the look (a tint for a queasy guest, a child's colours, one person's wetness).
export function cloneSkin(material, wet) {
  const copy = material.clone();
  copy.userData = { ...copy.userData }; // (three's copy goes through JSON: the uniform's holder is made again below)
  delete copy.userData.wet;
  return dressMaterial(copy, wet);
}
// One person's own materials, so that they alone can be wet (made once, when the model is put on them; the program and pictures are shared).
export function ownSkin(model) {
  model.traverse((o) => {
    if (o.isMesh && !Array.isArray(o.material) && o.material.userData.skin)
      o.material = cloneSkin(o.material);
  });
  return model;
}
// The materials of a person that can be wet (their own, after `ownSkin`).
export function skinMaterials(model) {
  const list = [];
  model.traverse((o) => o.isMesh && o.material?.userData?.wet && list.push(o.material));
  return list;
}

// How wet a person is: at once in the water, dry again over about twenty seconds. `height` is where their feet are (the deck is 0).
export const DRY_SECONDS = 22;
// How high a body stands over the deck it is on: a ship's deck leans (the whole scene turns, scene/cruise.mjs), and a height in the world
// had everybody on its low side taken for swimmers (26 December 2026).
export function overDeck(top) {
  const at = top.matrixWorld.elements;
  let o = top;
  while (o.parent) o = o.parent;
  const lean = o.rotation.x;
  return lean ? at[13] * Math.cos(lean) + at[14] * Math.sin(lean) : at[13];
}
export function wetness(now, dt, inWater) {
  return inWater ? 1 : Math.max(0, now - dt / DRY_SECONDS);
}
export function setWet(materials, value) {
  if (!materials) return;
  for (let i = 0; i < materials.length; i++) {
    const wet = materials[i].userData.wet;
    if (wet) wet.value = value;
  }
}
