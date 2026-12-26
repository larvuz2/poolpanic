// What every venue's planting shares (art pass, 26 December 2026; scene/<venue>-planting.mjs, the library scene/plants.mjs): the
// placing, seeded so a pool looks the same every time, the model's own trees taken out, the ground's height under a place.
import { THREE } from "./kit.mjs";
import { plants, plantsReady, uproot, TRUNKS } from "./plants.mjs";

export { plantsReady, uproot, TRUNKS };

export const outside = (room, x, z, pad = 0.3) =>
  x < room.minX - pad || x > room.maxX + pad || z < room.minZ - pad || z > room.maxZ + pad;

export function planter(w, root, seed = 5) {
  let s = seed;
  const by = new Map(),
    r = () => (s = (s * 48271) % 2147483647) / 2147483647,
    put = (species, x, z, o = {}) => {
      if (!by.has(species)) by.set(species, []);
      by.get(species).push({ x, y: 0, z, turn: r() * Math.PI * 2, ...o });
    };
  return {
    r,
    put,
    // places along a line: `make(v, i)` every `step` or so from `from` to `to`
    row(from, to, step, make) {
      for (let v = from, i = 0; v <= to; v += step * (0.82 + r() * 0.36), i++) make(v, i);
    },
    done() {
      for (const [species, list] of by) plants.place(w, species, list);
      return plants.build(w, root);
    },
  };
}

// The height of the model's ground of the material class `match` at (x, z), else `fallback`.
export function groundOf(root, match, fallback) {
  const meshes = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => o.isMesh && match.test(o.material?.name || "") && meshes.push(o));
  const ray = new THREE.Raycaster(),
    down = new THREE.Vector3(0, -1, 0),
    at = new THREE.Vector3();
  return (x, z) => {
    ray.set(at.set(x, 8, z).applyMatrix4(root.matrixWorld), down);
    const hit = ray.intersectObjects(meshes, false)[0];
    return hit ? hit.point.y : fallback;
  };
}

// The palms a model keeps by its pool (`spots`: where they stand) were one flat dark brown (`brown`), pipes rather than trunks:
// their rings (the model's own shape swells and narrows up the trunk) are painted in the plant library's palm bark, a light ring
// and a darker one in turn (26 December 2026). `reach`: how far from the foot the trunk may lean; `foot`: no darker than this in
// its own shade. Once a shape, which a pool played again shares.
export function barkPalms(root, spots, brown, { reach = 2.4, foot = 0 } = {}) {
  const colour = new THREE.Color(),
    light = new THREE.Color("#bd9a72"),
    dark = new THREE.Color("#7d6044"),
    v = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const g = o.isMesh && o.geometry;
    if (!g?.attributes.color || g.userData.barked?.has(brown)) return;
    (g.userData.barked ||= new Set()).add(brown);
    const { position, color } = g.attributes;
    for (const f of spots) {
      const trunk = [],
        heights = [];
      for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld);
        if (Math.hypot(v.x - f.x, v.z - f.z) > reach) continue;
        if (colour.setRGB(color.getX(i), color.getY(i), color.getZ(i)).getHexString() !== brown) continue;
        trunk.push([i, v.y]);
        heights.push(v.y);
      }
      // (the model's rings: the heights its corners stand at, lowest first)
      const rings = [];
      for (const y of heights.sort((a, b) => a - b)) if (!(y - rings.at(-1) < 0.09)) rings.push(y);
      for (const [i, y] of trunk) {
        let k = 0;
        while (k + 1 < rings.length && rings[k + 1] <= y + 1e-4) k++;
        const c = k % 2 ? light : dark;
        color.setXYZ(i, c.r, c.g, c.b);
        if (foot && color.itemSize === 4) color.setW(i, Math.max(color.getW(i), foot));
      }
    }
    color.needsUpdate = true;
  });
}

// Takes a venue's lawn (the model's materials matching `match`) to the grass of the paintings: softer and warmer than the
// picture pipeline's neon, and with the mower's broad bands (`stripes`: their width in metres, along the world's z).
export function tuneGrass(root, match, { tint = [1, 1, 1], soften = 0, stripes = 0 } = {}) {
  const done = new Set();
  root.traverse((o) => {
    const m = o.isMesh && o.material;
    if (!m || done.has(m) || !match.test(m.name)) return;
    done.add(m);
    const before = m.onBeforeCompile,
      key = m.customProgramCacheKey();
    m.onBeforeCompile = (shader, renderer) => {
      before.call(m, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <lights_physical_fragment>",
        `{
          float grey = dot(diffuseColor.rgb, vec3(0.25, 0.65, 0.1));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(grey), ${soften.toFixed(2)}) * vec3(${tint.map((t) => t.toFixed(3))});
          ${
            stripes
              ? `float band = smoothstep(-0.25, 0.25, sin(vDressed.x * ${(Math.PI / stripes).toFixed(4)}));
          diffuseColor.rgb *= mix(vec3(0.74, 0.8, 0.78), vec3(1.2, 1.18, 1.02), band);`
              : ""
          }
        }
        #include <lights_physical_fragment>`,
      );
    };
    m.customProgramCacheKey = () => key + ":grass" + stripes + tint + soften;
  });
}
