// The glow on what a coach carries (29 November 2026, the creator: "let's add like a glow or something so we can emphasize more
// that they're items… sliders so I can move the parameters of the glow position or type… even with like colors"). Render only.
//
// Four layers, each on or off: a halo (a disc of light round the item, always facing the camera: soft, a ring or rays), a rim (the
// item's edges lit, an additive overlay on its own meshes), an outline (a solid line round it, its meshes drawn again a little
// bigger from the inside) and sparkles (stars twinkling round it). One colour and strength for all, a pulse; the halo's and the
// sparkles' middle can be moved off the item's. Sizes are in item sizes (its bulk: the mean of its two longest sides), so one look
// fits the goggles and the mop alike, held up or not.
//
// `GLOW` is the look the game draws, chosen by the creator in the Coach Carry Bench, which runs this very file (it takes three.js
// as an argument for that: the bench has its own copy). scene.mjs gives the item in the coach's hands a glow (`itemGlow`) when he
// picks it up, `update` pulses it each frame (numbers only: nothing is made or read from the page), `dispose` takes it off.
// (the creator's, saved in the Coach Carry Bench on 30 November 2026: a soft gold halo, the rim and sparkles, faint and pulsing)
export const GLOW = {
  halo: true,
  haloShape: "soft", // soft | ring | rays
  rim: true,
  outline: false,
  sparkles: true,
  color: "#ffd84d",
  strength: 0.2, // 0 to 2
  size: 1, // the halo, in item sizes
  x: 0, // the halo's and the sparkles' middle from the item's, in item sizes (x to the coach's left, y up, z forward)
  y: 0,
  z: -0.15,
  rimPower: 2.2, // 1 a wide soft rim, 6 a thin one
  outlineWidth: 0.03, // in item sizes
  sparkleCount: 6,
  spread: 0.75, // the sparkles' circle, in item sizes
  pulse: 0.35, // 0 steady, 1 from nothing to full
  speed: 1.2, // pulses a second
};
export const HALO_SHAPES = ["soft", "ring", "rays"];

// ---- pictures (drawn once, kept for every glow) -----------------------------------------------------------------------------
const pictures = new Map();
function picture(THREE, shape) {
  if (typeof document === "undefined") return null;
  let t = pictures.get(shape);
  if (t && t.THREE === THREE) return t.texture;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const g = canvas.getContext("2d");
  if (!g) return null;
  const c = 64;
  const radial = (stops) => {
    const r = g.createRadialGradient(c, c, 0, c, c, c);
    for (const [at, a] of stops) r.addColorStop(at, `rgba(255,255,255,${a})`);
    return r;
  };
  if (shape === "ring") {
    g.fillStyle = radial([
      [0, 0.12],
      [0.45, 0.08],
      [0.66, 1],
      [0.82, 0.25],
      [1, 0],
    ]);
    g.fillRect(0, 0, 128, 128);
  } else if (shape === "rays") {
    g.fillStyle = radial([
      [0, 1],
      [0.3, 0.45],
      [0.6, 0.08],
      [1, 0],
    ]);
    g.fillRect(0, 0, 128, 128);
    g.translate(c, c);
    for (let i = 0; i < 12; i++) {
      g.rotate((Math.PI * 2) / 12);
      const ray = g.createLinearGradient(0, 0, 0, -c);
      ray.addColorStop(0, "rgba(255,255,255,0.85)");
      ray.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = ray;
      g.beginPath();
      g.moveTo(-5, 0);
      g.lineTo(0, i % 2 ? -c * 0.7 : -c);
      g.lineTo(5, 0);
      g.fill();
    }
  } else if (shape === "star") {
    g.fillStyle = radial([
      [0, 1],
      [0.18, 0.7],
      [0.4, 0.05],
      [1, 0],
    ]);
    g.fillRect(0, 0, 128, 128);
    g.translate(c, c);
    g.fillStyle = "rgba(255,255,255,0.95)";
    for (let i = 0; i < 2; i++) {
      g.rotate(Math.PI / 2);
      g.beginPath();
      g.moveTo(0, -c);
      g.quadraticCurveTo(4, 0, 0, c);
      g.quadraticCurveTo(-4, 0, 0, -c);
      g.fill();
    }
  } else {
    g.fillStyle = radial([
      [0, 1],
      [0.35, 0.85],
      [0.65, 0.35],
      [1, 0],
    ]);
    g.fillRect(0, 0, 128, 128);
  }
  const texture = new THREE.CanvasTexture(canvas);
  pictures.set(shape, { THREE, texture });
  return texture;
}

// ---- shaders -----------------------------------------------------------------------------------------------------------------
const RIM_VERTEX = `
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const RIM_FRAGMENT = `
uniform vec3 color;
uniform float strength;
uniform float power;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  float edge = 1.0 - clamp(abs(dot(normalize(vNormal), normalize(vView))), 0.0, 1.0);
  gl_FragColor = vec4(color * pow(edge, power) * strength, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const LINE_VERTEX = `
uniform float width;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normalize(normal) * width, 1.0);
}`;
const LINE_FRAGMENT = `
uniform vec3 color;
uniform float strength;
void main() {
  gl_FragColor = vec4(color * strength, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// The item's solid parts (not a glow, not a decal: no depth of their own), measured in the item's own frame.
function solidParts(THREE, item) {
  item.updateWorldMatrix(true, true);
  const inverse = new THREE.Matrix4().copy(item.matrixWorld).invert(),
    box = new THREE.Box3(),
    part = new THREE.Box3(),
    m = new THREE.Matrix4(),
    meshes = [];
  item.traverseVisible((o) => {
    if (!o.isMesh || o.userData.glow || o.material?.depthWrite === false || !o.geometry?.attributes.normal)
      return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    m.multiplyMatrices(inverse, o.matrixWorld);
    box.union(part.copy(o.geometry.boundingBox).applyMatrix4(m));
    meshes.push({ mesh: o, scale: new THREE.Vector3().setFromMatrixScale(m) });
  });
  return { box, meshes };
}
// (prop-models.mjs groups whose model is still on its way: the glow is made again on the model when it is in)
function waitingModels(item) {
  const out = [];
  item.traverse((o) => {
    if (o.userData.prop && !o.getObjectByName("prop-model")) out.push(o);
  });
  return out;
}
const hasModel = (group) => {
  for (const c of group.children) if (c.name === "prop-model") return true;
  return false;
};

// A glow for `item` (a group as scene.mjs carryObject makes it), in the look `look`. Null when it has nothing solid to glow round.
export function itemGlow(THREE, item, look = GLOW) {
  const glow = {
    group: new THREE.Group(),
    look,
    added: [],
    materials: [],
    sparkles: [],
    halo: null,
    rim: null,
    lines: [],
    waiting: [],
    centre: new THREE.Vector3(),
    span: 1,
    update(time) {
      updateGlow(this, time);
    },
    dispose() {
      clear(this);
      this.group.removeFromParent();
    },
  };
  glow.group.name = "item-glow";
  glow.group.userData.glow = true;
  glow.item = item;
  glow.THREE = THREE;
  item.add(glow.group);
  if (!build(THREE, glow, item)) {
    glow.dispose();
    return null;
  }
  return glow;
}
function clear(glow) {
  for (const o of glow.added) o.removeFromParent();
  for (const m of glow.materials) m.dispose();
  glow.group.clear();
  glow.added.length = glow.materials.length = glow.sparkles.length = glow.lines.length = 0;
  glow.halo = glow.rim = null;
}
function build(THREE, glow, item) {
  const look = glow.look;
  const { box, meshes } = solidParts(THREE, item);
  if (box.isEmpty()) return false;
  glow.waiting = waitingModels(item);
  // (its bulk: the two longest sides' mean, so a pole's glow is not as long as the pole)
  const size = box.getSize(new THREE.Vector3()),
    [longest, next] = [size.x, size.y, size.z].sort((a, b) => b - a),
    span = Math.sqrt(longest * next) || 1;
  glow.span = span;
  box.getCenter(glow.centre);
  glow.centre.x += (look.x || 0) * span;
  glow.centre.y += (look.y || 0) * span;
  glow.centre.z += (look.z || 0) * span;
  const color = new THREE.Color(look.color);
  if (look.halo) {
    const map = picture(THREE, HALO_SHAPES.includes(look.haloShape) ? look.haloShape : "soft");
    if (map) {
      const material = new THREE.SpriteMaterial({
        map,
        color,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      glow.materials.push(material);
      const halo = new THREE.Sprite(material);
      halo.userData.glow = true;
      halo.position.copy(glow.centre);
      halo.scale.setScalar(span * look.size);
      halo.raycast = () => {};
      glow.group.add(halo);
      glow.halo = halo;
    }
  }
  if (look.rim) {
    glow.rim = new THREE.ShaderMaterial({
      uniforms: {
        color: { value: color.clone() },
        strength: { value: 1 },
        power: { value: look.rimPower },
      },
      vertexShader: RIM_VERTEX,
      fragmentShader: RIM_FRAGMENT,
      transparent: true,
      depthWrite: false,
      depthFunc: THREE.LessEqualDepth,
      blending: THREE.AdditiveBlending,
    });
    glow.materials.push(glow.rim);
  }
  for (const { mesh, scale } of meshes) {
    if (glow.rim) {
      const rim = new THREE.Mesh(mesh.geometry, glow.rim);
      rim.userData.glow = true;
      rim.raycast = () => {};
      mesh.add(rim);
      glow.added.push(rim);
    }
    if (look.outline) {
      // (the width in the mesh's own units: a quantized model's are not metres)
      const k = Math.max(scale.x, scale.y, scale.z) || 1;
      const line = new THREE.ShaderMaterial({
        uniforms: {
          color: { value: color.clone() },
          strength: { value: 1 },
          width: { value: ((look.outlineWidth || 0) * span) / k },
        },
        vertexShader: LINE_VERTEX,
        fragmentShader: LINE_FRAGMENT,
        side: THREE.BackSide,
      });
      glow.materials.push(line);
      glow.lines.push(line);
      const hull = new THREE.Mesh(mesh.geometry, line);
      hull.userData.glow = true;
      hull.castShadow = hull.receiveShadow = false;
      hull.raycast = () => {};
      mesh.add(hull);
      glow.added.push(hull);
    }
  }
  if (look.sparkles) {
    const map = picture(THREE, "star");
    if (map) {
      const material = new THREE.SpriteMaterial({
        map,
        color,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      glow.materials.push(material);
      const count = Math.max(1, Math.min(16, Math.round(look.sparkleCount || 6)));
      for (let i = 0; i < count; i++) {
        const s = new THREE.Sprite(material);
        s.userData.glow = true;
        s.raycast = () => {};
        glow.group.add(s);
        glow.sparkles.push(s);
      }
    }
  }
  return true;
}
function updateGlow(glow, time) {
  if (glow.waiting.length) {
    let arrived = false;
    for (const g of glow.waiting) if (hasModel(g)) arrived = true;
    if (arrived) {
      clear(glow);
      build(glow.THREE, glow, glow.item);
    }
  }
  const look = glow.look,
    beat = 1 - (look.pulse || 0) * (0.5 - 0.5 * Math.cos(time * (look.speed || 0) * Math.PI * 2)),
    strength = look.strength ?? 1;
  if (glow.halo) glow.halo.material.opacity = Math.min(1, strength * beat);
  if (glow.rim) glow.rim.uniforms.strength.value = 1.6 * strength * beat;
  for (const line of glow.lines)
    line.uniforms.strength.value = Math.min(1.5, strength * (0.75 + 0.25 * beat));
  const n = glow.sparkles.length,
    radius = (look.spread || 0) * glow.span,
    c = glow.centre;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + time * 0.7,
      twinkle = 0.5 + 0.5 * Math.sin(time * 4.3 + i * 2.17);
    glow.sparkles[i].position.set(
      c.x + Math.cos(a) * radius,
      c.y + Math.sin(a * 2 + i) * radius * 0.25,
      c.z + Math.sin(a) * radius * 0.6,
    );
    glow.sparkles[i].scale.setScalar(glow.span * 0.22 * (0.15 + 0.85 * twinkle) * Math.min(1.5, strength));
  }
}
