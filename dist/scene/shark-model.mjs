// The reef shark as a model (assets/models/shark.glb: tools/art/people/shark.py, from a Meshy mesh of a picture drawn like the coaches
// and the dog) in place of the shark of balls in shark.mjs, which stays while it has not loaded and with ?nomodels. One rigid mesh
// with no skeleton: it swims in the vertex shader, a wave running from the nose (still) back to the tail (swinging most), as the fish
// does (fish-model.mjs); its shadow bends with it. The file has the nose to +z, its waterline at y = 0 and its origin where the
// classic shark's root is, so it goes in that root unmoved. Loaded with Sharkfin Beach (beach-things.mjs `loadBeach`); the pool's
// teardown frees what went to the card (scene/kit.mjs disposeScene), as for every model.
import { THREE } from "./kit.mjs";

export const SHARK_FILE = "models/shark.glb";
const NOSE = 1.5,
  LENGTH = 3.63,
  SWING = 0.46, // metres the tail's tip goes to each side
  LAG = 2.8; // radians the wave takes from the nose to the tail

let template = null, // the file's one mesh
  loading = null,
  depth = null;
export const swim = { phase: { value: 0 }, amp: { value: 0 } }; // (one shark at a time)

export function loadShark(base = new URL("../assets/", import.meta.url).href) {
  if (template) return Promise.resolve(template);
  if (typeof Image !== "function" || globalThis.__poolTuning?.has?.("nomodels")) return Promise.resolve(null);
  loading ||= (async () => {
    const { GLTFLoader } = await import("../assets/GLTFLoader.js");
    const gltf = await new GLTFLoader().loadAsync(base + SHARK_FILE);
    return useSharkTemplate(gltf.scene);
  })().catch((error) => {
    console.warn("The shark's model did not load; the classic shark swims.", error);
    loading = null;
    return null;
  });
  return loading;
}

// The model's scene (the file's, or a stand-in in a check).
export function useSharkTemplate(scene) {
  template = null;
  scene?.traverse((o) => {
    if (o.isMesh) template ||= o;
  });
  return template;
}

function bend(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSwimPhase = swim.phase;
    shader.uniforms.uSwimAmp = swim.amp;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uSwimPhase;\nuniform float uSwimAmp;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float swimK = clamp((${NOSE.toFixed(2)} - position.z) / ${LENGTH.toFixed(2)}, 0.0, 1.0);
        transformed.x -= sin(uSwimPhase + (1.0 - swimK) * ${LAG.toFixed(2)}) * uSwimAmp * swimK * swimK;`,
      );
  };
  material.customProgramCacheKey = () => "shark-swim";
  return material;
}

// The model's mesh for one pool's shark, or null without the model.
export function sharkMesh() {
  if (!template) return null;
  const mesh = new THREE.Mesh(template.geometry, bend(template.material.clone()));
  mesh.name = "shark-model";
  mesh.customDepthMaterial = depth ||= bend(
    new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }),
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false; // (the wave moves the vertices out of their bounds)
  return mesh;
}

// The wave at `phase` (the tail is at its widest as sin(phase) is at 1 or -1).
export function swimShark(phase, size = 1) {
  swim.phase.value = phase;
  swim.amp.value = SWING * size;
}
