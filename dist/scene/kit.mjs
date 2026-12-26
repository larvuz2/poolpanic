// Shared low-poly building blocks. Geometries and materials are cached per world build so static batching
// stays effective and a venue switch can dispose everything it created.
import { markerRing } from "./effects.mjs";
import * as THREE from "../assets/three.module.js";
import { RoundedBoxGeometry } from "../assets/RoundedBoxGeometry.js";

export { THREE };
// three.js r170 asks a BatchedMesh for `colorTexture` when it checks whether a material's shader still fits it, but keeps it in
// `_colorsTexture`: the answer was never "the same", so every batch without colours of its own looked its shader up again at every
// draw (26 December 2026: two batches a pool, an object and a long string made and thrown away each time).
if (!("colorTexture" in THREE.BatchedMesh.prototype))
  Object.defineProperty(THREE.BatchedMesh.prototype, "colorTexture", {
    configurable: true,
    get() {
      return this._colorsTexture;
    },
  });
export const UP = new THREE.Vector3(0, 1, 0);
export const COLORS = {
  teal: 0x118c94,
  navy: 0x174958,
  cream: 0xe5c58b,
  tile: 0xc69870,
  coral: 0xee8864,
  yellow: 0xf4c849,
  blue: 0x529fd5,
  wood: 0xd9a166,
  green: 0x6cb980,
  red: 0xe0513f,
  white: 0xfff6e4,
};

export class SceneKit {
  resetKit() {
    this.materials = new Map();
    this.geometries = new Map();
    this.textures = [];
  }
  mat(color, extra = {}) {
    const key = JSON.stringify([color, extra]);
    if (!this.materials.has(key))
      this.materials.set(
        key,
        new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, ...extra }),
      );
    return this.materials.get(key);
  }
  geo(key, make) {
    if (!this.geometries.has(key)) this.geometries.set(key, make());
    return this.geometries.get(key);
  }
  mesh(geo, color, x = 0, y = 0, z = 0, parent = this.scene, extra = {}) {
    const m = new THREE.Mesh(geo, color?.isMaterial ? color : this.mat(color, extra));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  // (the shapes by themselves: the particles take them from the same cache, scene.mjs spawnParticle)
  boxShape(w, h, d, r = 0.07) {
    return this.geo("box:" + [w, h, d, r].join(","), () =>
      r
        ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2))
        : new THREE.BoxGeometry(w, h, d),
    );
  }
  box(w, h, d, color, x, y, z, r = 0.07, parent = this.scene) {
    return this.mesh(this.boxShape(w, h, d, r), color, x, y, z, parent);
  }
  ball(r, color, x, y, z, parent = this.scene, scale = null) {
    const m = this.mesh(
      this.geo("sphere:" + r, () => new THREE.SphereGeometry(r, 12, 8)),
      color,
      x,
      y,
      z,
      parent,
    );
    if (scale) m.scale.set(...scale);
    return m;
  }
  cyl(r1, r2, h, color, x, y, z, parent = this.scene, segments = 12) {
    const geometry = this.geo(
      "cyl:" + [r1, r2, h, segments].join(","),
      () => new THREE.CylinderGeometry(r1, r2, h, segments),
    );
    return this.mesh(geometry, color, x, y, z, parent);
  }
  rod(a, b, r, color, parent = this.scene) {
    const aa = new THREE.Vector3(...a),
      bb = new THREE.Vector3(...b),
      v = bb.clone().sub(aa),
      length = v.length();
    const geometry = this.geo(
      "rod:" + r + ":" + length.toFixed(3),
      () => new THREE.CylinderGeometry(r, r, length, 8),
    );
    const m = this.mesh(geometry, color, 0, 0, 0, parent);
    m.position.copy(aa.add(bb).multiplyScalar(0.5));
    m.quaternion.setFromUnitVectors(UP, v.normalize());
    return m;
  }
  torus(r, tube, color, parent = this.scene, arc = Math.PI * 2, radial = 8, tubular = 22) {
    const geometry = this.geo(
      "torus:" + [r, tube, arc, radial, tubular].join(","),
      () => new THREE.TorusGeometry(r, tube, radial, tubular, arc),
    );
    return this.mesh(geometry, color, 0, 0, 0, parent);
  }
  group(x = 0, y = 0, z = 0, parent = this.scene, rotationY = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotationY;
    parent.add(g);
    return g;
  }
  textPlane(text, w, h, bg, fg, x, y, z, parent = this.scene, font = 70) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(256, w * 100);
    canvas.height = Math.max(128, h * 120);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = fg;
    ctx.font = "900 " + font + "px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, canvas.width / 2, canvas.height / 2, canvas.width * 0.9);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    this.textures?.push(texture);
    const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
    // Rigid signs are printed on both faces: the Coach Cam walks round everything, so seen from behind the
    // lettering must read the right way round instead of mirrored.
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, gl_FrontFacing ? vMapUv : vec2( 1.0 - vMapUv.x, vMapUv.y ) );
          diffuseColor *= sampledDiffuseColor;
        #endif`,
      );
    };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  // A marker on the floor: a painted ring with a soft glow (scene/effects.mjs, 26 December 2026).
  ring(r, color, look) {
    return markerRing(this, r, color, look);
  }
  // Soft, unlit decal used for glows, blob shadows and light shafts.
  decal(texture, w, h, color, opacity, additive = false) {
    const m = new THREE.Mesh(
      this.geo("decal:" + w + "x" + h, () => new THREE.PlaneGeometry(w, h)), // (one shape for every decal of a size)
      new THREE.MeshBasicMaterial({
        map: texture,
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      }),
    );
    m.castShadow = false;
    m.receiveShadow = false;
    return m;
  }
}

// A picture fetched once, for the caches that keep them from pool to pool. Its handlers are let go of when it is in, and they are made here, where
// there is nothing else to see: one made in a builder kept everything that builder's function could see, the old pool's whole scene too
// (24 December 2026).
// (how many pictures and files have come in: the room's light is taken again when some came after it, scene.mjs)
export const arrivals = { n: 0 };
{
  const manager = THREE.DefaultLoadingManager,
    end = manager.itemEnd;
  manager.itemEnd = (url) => {
    arrivals.n++;
    end(url);
  };
}
export const fetchPicture = (url) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      image.onload = image.onerror = null;
      arrivals.n++;
      resolve(image);
    };
    image.onerror = (error) => {
      image.onload = image.onerror = null;
      reject(error);
    };
    image.src = url;
  });

// Free GPU resources of a retired world build.
export function disposeScene(scene) {
  const seen = new Set();
  scene.traverse((o) => {
    if (o.isInstancedMesh || o.isBatchedMesh) o.dispose(); // its instance buffers (spectators, marquee bulbs, palms) are not the geometry's
    // A light that casts shadows has a map of its own on the card, a picture and its depth: 32 MB for the sun's 2048, 128 MB at High and Ultra. Every
    // pool has its own sun, and none was let go of: an hour of play filled the card (24 December 2026).
    if (o.isLight) o.dispose?.();
    // a character's bones go to the GPU as a small picture of their own (the officials, the figures): made again if drawn again
    if (o.isSkinnedMesh) o.skeleton?.dispose();
    if (o.geometry && !seen.has(o.geometry)) {
      seen.add(o.geometry);
      o.geometry.dispose();
    }
    const materials = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of materials) {
      if (seen.has(m)) continue;
      seen.add(m);
      // Every picture the material holds, not only its colour map: the dressed venues' normal and AO maps stayed on the GPU
      // when the venue was taken down, about 65 MB a venue visited (3 November 2026). A picture freed here is sent again if it
      // is drawn again; a render target's own is left to its target.
      const free = (t) => {
        // (nor a depth picture: the water's uniforms hold the picture pipeline's copy of the depth, which is the pipeline's to
        // free; disposed here it was gone from the card and the next pool's water saw no floor, 25 December 2026)
        if (t?.isTexture && !t.isRenderTargetTexture && !t.isDepthTexture && !seen.has(t)) {
          seen.add(t);
          t.dispose();
        }
      };
      for (const key of Object.keys(m)) free(m[key]);
      for (const u of Object.values(m.uniforms || {})) free(u?.value);
      m.dispose();
    }
  });
}
