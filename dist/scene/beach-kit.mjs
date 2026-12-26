// What Sharkfin Beach is built from (art pass, 26 December 2026): rounded boards and posts, rope, cloth and their painted
// surfaces, gathered into one mesh a material (`Bins`), so a jetty of two hundred boards is one draw. The surface pictures are the
// library's (assets/surfaces/), used for their grain only: a shape's own colour is its vertex colour, the picture's light and
// dark laid over it.
import { THREE, fetchPicture } from "./kit.mjs";
import { rngOf } from "./geom.mjs";

// ---- pictures ------------------------------------------------------------------------------------------------------------
const images = new Map();
// A picture of the library, or a flat stand-in until it is here (and for good in the checks). A fresh texture for each pool
// built, kept in `w.textures` so it goes with it.
export function surfaceMap(w, file, { srgb = true } = {}, apply) {
  const dress = (t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 4;
    w.textures.push(t);
    return t;
  };
  const flat = new THREE.DataTexture(
    new Uint8Array(srgb ? [128, 128, 128, 255] : [128, 128, 255, 255]),
    1,
    1,
  );
  flat.needsUpdate = true;
  apply(dress(flat));
  if (typeof Image !== "function" || globalThis.__poolTuning?.has?.("nomodels")) return;
  if (!images.has(file))
    images.set(
      file,
      fetchPicture(new URL("../assets/surfaces/" + file, import.meta.url).href).catch((error) => {
        console.warn("The picture " + file + " did not load.", error);
        images.delete(file);
        return null;
      }),
    );
  const scene = w.scene;
  images.get(file).then((image) => {
    if (!image || w.scene !== scene) return;
    const t = new THREE.Texture(image);
    t.needsUpdate = true;
    apply(dress(t));
  });
}

// ---- materials -------------------------------------------------------------------------------------------------------------
// A standard material whose colour is the vertex colour times the picture's light and dark: `mean` is the picture's own mean
// luminance (linear), `keep` how much of the picture's hue is kept.
export function grained(
  w,
  { set, mean, keep = 0.35, contrast = 1, roughness = 0.8, normal = 0.8, side = THREE.FrontSide },
) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, side });
  if (set) {
    surfaceMap(w, set + "_c.webp", {}, (t) => ((m.map = t), (m.needsUpdate = true)));
    surfaceMap(w, set + "_n.webp", { srgb: false }, (t) => ((m.normalMap = t), (m.needsUpdate = true)));
    m.normalScale.set(normal, normal);
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
          vec3 grainT = texture2D( map, vMapUv ).rgb;
          float grainL = dot(grainT, vec3(0.2126, 0.7152, 0.0722));
          vec3 grain = mix(vec3(grainL), grainT, ${keep.toFixed(2)});
          grain *= 1.0 / mix(${mean.toFixed(3)}, dot(grain, vec3(0.3333)) , ${(1 - contrast).toFixed(2)});
          diffuseColor.rgb *= mix(vec3(1.0), grain, step(0.01, grainL));
        #endif`,
      );
    };
    m.customProgramCacheKey = () => "beach-grain" + mean + keep + contrast;
  }
  return m;
}

// ---- shapes ---------------------------------------------------------------------------------------------------------------
// A box with its edges cut and smoothed (44 triangles): each face keeps its own normal at its corners, so the light rolls round
// the cut edges. Uv in metres, u along the longest side.
export function board(lx, ly, lz, c = Math.min(lx, ly, lz) * 0.22) {
  const h = [lx / 2, ly / 2, lz / 2],
    long = lx >= lz && lx >= ly ? 0 : lz >= ly ? 2 : 1;
  const pos = [],
    nor = [],
    uv = [],
    idx = [],
    face = [];
  for (let axis = 0; axis < 3; axis++)
    for (const s of [-1, 1]) {
      const [a, b] = [0, 1, 2].filter((k) => k !== axis),
        start = pos.length / 3,
        ids = {};
      for (const sa of [-1, 1])
        for (const sb of [-1, 1]) {
          const p = [0, 0, 0],
            n = [0, 0, 0];
          p[axis] = s * h[axis];
          p[a] = sa * (h[a] - c);
          p[b] = sb * (h[b] - c);
          n[axis] = s;
          ids[sa + "," + sb] = pos.length / 3;
          pos.push(...p);
          nor.push(...n);
          const u = long === a ? a : long === b ? b : a,
            v = u === a ? b : a;
          uv.push(p[u], p[v]);
        }
      face[axis * 2 + (s > 0 ? 1 : 0)] = ids;
      const q = [start, start + 1, start + 3, start + 2]; // (--, -+, ++, +-)
      tri(q[0], q[1], q[2]);
      tri(q[0], q[2], q[3]);
    }
  // (a triangle turned to face out, whatever order its corners came in)
  function tri(i, j, k) {
    const v = (n) => new THREE.Vector3(pos[n * 3], pos[n * 3 + 1], pos[n * 3 + 2]);
    const a = v(i),
      out = v(j).sub(a).cross(v(k).sub(a));
    if (out.dot(a.add(v(j)).add(v(k))) < 0) idx.push(i, k, j);
    else idx.push(i, j, k);
  }
  const at = (axis, s, other) => {
    const [a, b] = [0, 1, 2].filter((k) => k !== axis);
    return face[axis * 2 + (s > 0 ? 1 : 0)][other[a] + "," + other[b]];
  };
  // the twelve edges
  for (let along = 0; along < 3; along++) {
    const [a, b] = [0, 1, 2].filter((k) => k !== along);
    for (const sa of [-1, 1])
      for (const sb of [-1, 1]) {
        const o1 = { [along]: -1, [a]: sa, [b]: sb },
          o2 = { [along]: 1, [a]: sa, [b]: sb };
        const p = at(a, sa, o1),
          q = at(a, sa, o2),
          r = at(b, sb, o2),
          s = at(b, sb, o1);
        tri(p, q, r);
        tri(p, r, s);
      }
  }
  // the eight corners
  for (const x of [-1, 1])
    for (const y of [-1, 1])
      for (const z of [-1, 1]) {
        const o = [x, y, z];
        tri(at(0, x, o), at(1, y, o), at(2, z, o));
      }
  return make(pos, nor, uv, idx);
}

function make(pos, nor, uv, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// A shape turned from a profile [[radius, height], …] bottom to top (posts, floats, pots); uv in metres.
export function turned(profile, segments = 10) {
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
  const p = g.attributes.position,
    uv = g.attributes.uv;
  const r = Math.max(...profile.map((q) => q[0]));
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getY(i), uv.getX(i) * r * Math.PI * 2);
  return g;
}

// A rope through `points`: a tube, uv in metres along it (the twist is in the picture, `ropeTexture`).
export function rope(points, radius, sides = 6, steps = 0) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const length = curve.getLength(),
    n = steps || Math.max(6, Math.round(length * 6));
  const g = new THREE.TubeGeometry(curve, n, radius, sides, false);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * length * 5, uv.getY(i));
  return g;
}
// A sag between two points.
export const sag = (a, b, drop, n = 6) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t),
      a[2] + (b[2] - a[2]) * t,
    ];
  });

export function ropeTexture(w) {
  const n = 32,
    data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      // (three strands, each lit along its middle, a dark groove between)
      const t = (((x / n) * 2 + (y / n) * 3) % 1) * Math.PI;
      const v = Math.round(105 + 150 * Math.sqrt(Math.sin(t)));
      data.set([v, v, v, 255], (y * n + x) * 4);
    }
  const t = new THREE.DataTexture(data, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  w.textures.push(t);
  return t;
}

// ---- gathering ----------------------------------------------------------------------------------------------------------
const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  V = new THREE.Vector3(),
  S = new THREE.Vector3(),
  C = new THREE.Color(),
  N = new THREE.Matrix3();

// Shapes gathered by material and part of the scene, then one mesh each.
export class Bins {
  constructor() {
    this.bins = new Map();
  }
  // `color` a hex or a function (x, y, z, colour) painting each vertex by its place in the world; `uv` an offset [u, v].
  add(key, geometry, { at = [0, 0, 0], rot = null, scale = null, color = 0xffffff, uv = null, matrix } = {}) {
    let bin = this.bins.get(key);
    if (!bin) this.bins.set(key, (bin = { pos: [], nor: [], uv: [], col: [], idx: [] }));
    if (matrix) M.copy(matrix);
    else {
      Q.setFromEuler(rot ? E.set(rot[0], rot[1], rot[2], "YXZ") : E.set(0, 0, 0));
      if (scale === null) S.set(1, 1, 1);
      else if (Array.isArray(scale)) S.fromArray(scale);
      else S.setScalar(scale);
      M.compose(V.fromArray(at), Q, S);
    }
    N.getNormalMatrix(M);
    const p = geometry.attributes.position,
      n = geometry.attributes.normal,
      t = geometry.attributes.uv,
      base = bin.pos.length / 3;
    const fixed = typeof color === "function" ? null : C.set(color).clone();
    for (let i = 0; i < p.count; i++) {
      V.fromBufferAttribute(p, i).applyMatrix4(M);
      bin.pos.push(V.x, V.y, V.z);
      const c = fixed || color(V.x, V.y, V.z, C);
      bin.col.push(c.r, c.g, c.b);
      V.fromBufferAttribute(n, i).applyMatrix3(N).normalize();
      bin.nor.push(V.x, V.y, V.z);
      bin.uv.push((t ? t.getX(i) : 0) + (uv?.[0] || 0), (t ? t.getY(i) : 0) + (uv?.[1] || 0));
    }
    const ix = geometry.index;
    if (ix) for (let i = 0; i < ix.count; i++) bin.idx.push(base + ix.getX(i));
    else for (let i = 0; i < p.count; i++) bin.idx.push(base + i);
  }
  // One mesh for the bin `key`, of `material`, into `parent`.
  mesh(key, material, parent, { cast = true, receive = true } = {}) {
    const bin = this.bins.get(key);
    if (!bin) return null;
    this.bins.delete(key);
    const g = make(bin.pos, bin.nor, bin.uv, bin.idx);
    g.setAttribute("color", new THREE.Float32BufferAttribute(bin.col, 3));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material);
    m.name = "beach:" + key;
    m.castShadow = cast;
    m.receiveShadow = receive;
    parent.add(m);
    return m;
  }
}

export const seeded = rngOf;
