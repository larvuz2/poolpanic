// The plant library (art pass, 26 December 2026): every tree, palm, hedge, flower and potted plant the venues may stand round
// their pools. A crown is "fluffy": a few hundred leaf-clump cards on a lumpy volume, their normals bent to the volume's, so the
// light rolls over the whole crown; palms, ferns and paddle leaves are real strips; trunks, pots and fruit are plain geometry with
// their colour in the vertices. The sixteen painted clumps are one atlas (dist/assets/plants/leaves.webp, tools/art/plants/).
//
// A venue plants like this (scene/splashpark.mjs, scene/diveclub.mjs):
//
//     plants.place(w, "umbrellaPine", [{ x, y, z, turn, scale, tint }, …]);   // as often as it likes
//     plants.build(w);                                                       // once: at most three draws for the whole garden
//
// The garden is merged, not instanced: a pool has a dozen species and a budget of twelve draws, and merged it takes three (the
// leaves, the solid parts, the glazed pots), each a shadow draw too. Everything is made while the venue is built, never in a
// shift, and leaves with the venue's scene (the atlas with the world's `textures`). Low and Medium get fewer, larger cards
// (gfx.mjs); Low and Medium have no antialiasing, so only Standard and up smooth the leaf edges by coverage.
import { THREE } from "./kit.mjs";

const TAU = Math.PI * 2;

// ---- the atlas ----------------------------------------------------------------------------------------------------------------
// (the cells in the order tools/art/plants/atlas.py lays them)
export const CELLS = {
  pine: 0,
  oak: 1,
  cypress: 2,
  box: 3,
  olive: 4,
  citrus: 5,
  bougainvillea: 6,
  blossom: 7,
  rose: 8,
  hydrangea: 9,
  monstera: 10,
  ivy: 11,
  flowers: 12,
  hibiscus: 13,
  maple: 14,
  cedar: 15,
};
export const ATLAS = "leaves.webp";
const BASE = "./assets/plants/";
let atlas = null,
  loading = null;
export const plantsReady = () => !!atlas;
// (for a room lit by its own lamps, which makes its own materials: Senior Aqua Fit's plant room)
export const plantAtlas = () => atlas;
// (for the checks, which have no pictures)
export function primePlants(texture) {
  atlas = texture;
}
// Fetch the atlas once; resolves to null when it cannot be had (the venue keeps its old planting).
export function loadPlants(base = BASE) {
  if (atlas) return Promise.resolve(atlas);
  loading ||= new THREE.TextureLoader()
    .loadAsync(base + ATLAS)
    .then((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      atlas = t;
      return t;
    })
    .catch((error) => {
      console.error("The plants' leaves did not load; the old planting stays.", error);
      loading = null;
      return null;
    });
  return loading;
}

// ---- making shapes ------------------------------------------------------------------------------------------------------------
function random(seed) {
  let a = seed * 2654435761 + 0x6d2b79f5;
  return () => {
    a = Math.imul(a ^ (a >>> 15), a | 1);
    a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  };
}
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const linear = (hex, k = 1) => {
  const c = new THREE.Color(hex);
  return [c.r * k, c.g * k, c.b * k];
};
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

const bucket = () => ({ p: [], n: [], u: [], c: [], s: [], i: [] });
// A plant as made once: leaf cards, solid parts and glazed parts.
class Plant {
  constructor() {
    this.leaf = bucket();
    this.solid = bucket();
    this.gloss = bucket();
  }
  vert(b, p, n, c, sway, u = 0, v = 0) {
    const g = this[b];
    g.p.push(p.x, p.y, p.z);
    g.n.push(n.x, n.y, n.z);
    g.c.push(c[0], c[1], c[2]);
    g.s.push(sway);
    if (b === "leaf") g.u.push(u, v);
    return g.p.length / 3 - 1;
  }
  tri(b, i, j, k) {
    this[b].i.push(i, j, k);
  }
  quad(b, i, j, k, l) {
    this[b].i.push(i, j, k, i, k, l);
  }
  get triangles() {
    return (this.leaf.i.length + this.solid.i.length + this.gloss.i.length) / 3;
  }
}

// One leaf-clump card: centred on `at`, facing `face`, `size` across, rolled `roll`. `normal(p)` gives each corner its bent
// normal, `colour(p)` its tint.
function card(P, cell, at, face, size, roll, normal, colour, sway = 0.02, sizeY = size) {
  const f = face.clone().normalize();
  let right = V().crossVectors(UP, f);
  if (right.lengthSq() < 0.02) right.set(1, 0, 0);
  right.normalize();
  const up = V().crossVectors(f, right).normalize();
  right.applyAxisAngle(f, roll);
  up.applyAxisAngle(f, roll);
  const u0 = (cell % 4) / 4,
    v0 = 1 - (Math.floor(cell / 4) + 1) / 4,
    ids = [];
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const p = at
      .clone()
      .addScaledVector(right, (a * size) / 2)
      .addScaledVector(up, (b * sizeY) / 2);
    ids.push(
      P.vert("leaf", p, normal(p), colour(p), sway, u0 + ((a + 1) / 2) * 0.25, v0 + ((b + 1) / 2) * 0.25),
    );
  }
  P.quad("leaf", ...ids);
}

// A tube through `points` with radius `radius(t)`: trunks, limbs, stems. `colour(t, i)`; `sway(t)`.
function tube(
  P,
  points,
  radius,
  sides,
  colour,
  { bucket: b = "solid", sway = () => 0, cap = false, steps = 0 } = {},
) {
  const curve = new THREE.CatmullRomCurve3(points),
    n = steps || Math.max(2, (points.length - 1) * 3),
    rings = [];
  let side = null;
  for (let k = 0; k <= n; k++) {
    const t = k / n,
      c = curve.getPoint(t),
      dir = curve.getTangent(t).normalize();
    side ||= Math.abs(dir.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
    const a = V().crossVectors(dir, side).normalize(),
      bb = V().crossVectors(dir, a).normalize();
    side = V().crossVectors(a, dir);
    const ring = [];
    for (let i = 0; i < sides; i++) {
      const w = (i / sides) * TAU,
        nn = a.clone().multiplyScalar(Math.cos(w)).addScaledVector(bb, Math.sin(w));
      ring.push(P.vert(b, c.clone().addScaledVector(nn, radius(t, w)), nn, colour(t, i), sway(t)));
    }
    rings.push(ring);
  }
  for (let k = 0; k < n; k++)
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      P.quad(b, rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]);
    }
  if (cap) {
    const c = curve.getPoint(1),
      top = P.vert(b, c, curve.getTangent(1), colour(1, 0), sway(1));
    for (let i = 0; i < sides; i++) P.tri(b, rings[n][i], rings[n][(i + 1) % sides], top);
  }
}

// A turned shape (pots, planters): profile [[radius, height]] bottom to top.
function lathe(P, profile, sides, at, colour, b = "solid") {
  const rings = profile.map(([r, y], k) => {
    const [r0, y0] = profile[Math.max(0, k - 1)],
      [r1, y1] = profile[Math.min(profile.length - 1, k + 1)];
    const ring = [];
    for (let i = 0; i < sides; i++) {
      const w = (i / sides) * TAU,
        nn = V(Math.cos(w) * (y1 - y0), r0 - r1, Math.sin(w) * (y1 - y0)).normalize();
      if (!nn.lengthSq()) nn.set(0, 1, 0);
      ring.push(P.vert(b, V(at.x + Math.cos(w) * r, at.y + y, at.z + Math.sin(w) * r), nn, colour(k, i), 0));
    }
    return ring;
  });
  for (let k = 0; k < rings.length - 1; k++)
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      P.quad(b, rings[k][i], rings[k + 1][i], rings[k + 1][j], rings[k][j]);
    }
}

// A round thing (fruit, a flower's heart, the dark middle of a crown).
const ICO = [0, 1].map((detail) => {
  const g = new THREE.IcosahedronGeometry(1, detail),
    p = g.attributes.position,
    out = [];
  for (let i = 0; i < p.count; i++) out.push(V().fromBufferAttribute(p, i));
  g.dispose();
  return out;
});
function ball(P, at, rx, ry, rz, colour, { detail = 0, bucket: b = "solid", sway = 0 } = {}) {
  const pts = ICO[detail];
  for (let i = 0; i < pts.length; i += 3) {
    const ids = [0, 1, 2].map((k) => {
      const d = pts[i + k];
      return P.vert(
        b,
        V(at.x + d.x * rx, at.y + d.y * ry, at.z + d.z * rz),
        V(d.x / rx, d.y / ry, d.z / rz).normalize(),
        colour(d),
        sway,
      );
    });
    P.tri(b, ...ids);
  }
}

// A leaf strip along a spine (palm leaflets, ferns, grass, paddle leaves): `width(t)`, folded along its middle by `fold`
// (radians), `side` across it. `colour(t)`, `sway(t)`.
function blade(P, spine, side, width, colour, sway, fold = 0.25) {
  const rows = [];
  for (let k = 0; k < spine.length; k++) {
    const t = k / (spine.length - 1),
      c = spine[k],
      dir = spine[Math.min(k + 1, spine.length - 1)].clone().sub(spine[Math.max(k - 1, 0)]),
      across = side.clone().addScaledVector(dir.normalize(), -side.dot(dir)).normalize(),
      nn = V().crossVectors(across, dir).normalize();
    if (nn.y < 0) nn.negate();
    const w = width(t);
    if (w < 1e-4) {
      const tip = P.vert("solid", c, nn, colour(t), sway(t));
      rows.push([tip, tip, tip]);
      continue;
    }
    const lift = nn.clone().multiplyScalar(Math.sin(fold) * w),
      a = across.clone().multiplyScalar(Math.cos(fold) * w);
    rows.push([
      // (darker edges, a pale midrib, streaked along the leaf: never one flat green)
      P.vert("solid", c.clone().sub(a).add(lift), nn, times(colour(t), k % 2 ? 0.66 : 0.84), sway(t)),
      P.vert("solid", c, nn, mix(times(colour(t), 1.35), [0.3, 0.34, 0.06], 0.3), sway(t)),
      P.vert("solid", c.clone().add(a).add(lift), nn, times(colour(t), k % 2 ? 0.92 : 0.72), sway(t)),
    ]);
  }
  for (let k = 0; k < rows.length - 1; k++) {
    const [a0, b0, c0] = rows[k],
      [a1, b1, c1] = rows[k + 1];
    if (a1 === b1) {
      P.tri("solid", a0, b0, a1);
      P.tri("solid", b0, c0, a1);
    } else if (a0 === b0) {
      P.tri("solid", a0, b1, a1);
      P.tri("solid", a0, c1, b1);
    } else {
      P.quad("solid", a0, b0, b1, a1);
      P.quad("solid", b0, c0, c1, b1);
    }
  }
}
// A spine from `at` heading `azim` at `pitch` above level, drooping by `droop` radians along `length`.
function arc(at, azim, pitch, length, droop, n) {
  const out = [at.clone()],
    dir = V(Math.cos(azim), 0, Math.sin(azim));
  let p = at.clone();
  for (let i = 1; i <= n; i++) {
    const th = pitch - droop * ((i - 0.5) / n) ** 1.3;
    p = p
      .clone()
      .addScaledVector(dir, (Math.cos(th) * length) / n)
      .addScaledVector(UP, (Math.sin(th) * length) / n);
    out.push(p);
  }
  return out;
}

// ---- the fluffy crown ---------------------------------------------------------------------------------------------------------
// The colours a crown takes: warm and light on top, its own colour in the middle, blue-green shade below and inside. They
// multiply the painted clump.
const LEAF = { top: [1.4, 1.3, 0.72], mid: [0.82, 0.9, 0.86], low: [0.3, 0.47, 0.8] };

// `lumps`: [x, y, z, rx, ry, rz] masses. `count` cards of `size` over them, skipping what would be buried in another lump.
function crown(
  P,
  r,
  lumps,
  {
    cell,
    count,
    size,
    tones = LEAF,
    up = 0.35,
    loose = 0.12,
    core = null,
    sway = 0.03,
    roll = 0.9,
    jitter = 0.14,
  },
) {
  let y0 = 1e9,
    y1 = -1e9,
    area = 0;
  const mid = V();
  for (const [x, y, z, rx, ry, rz] of lumps) {
    y0 = Math.min(y0, y - ry);
    y1 = Math.max(y1, y + ry);
    const a = rx * rz + rx * ry + ry * rz;
    mid.addScaledVector(V(x, y, z), a);
    area += a;
  }
  mid.divideScalar(area);
  const buried = (p, me) =>
    lumps.some(
      (l) =>
        l !== me &&
        ((p.x - l[0]) / l[3]) ** 2 + ((p.y - l[1]) / l[4]) ** 2 + ((p.z - l[2]) / l[5]) ** 2 < 0.55,
    );
  for (const lump of lumps) {
    const [x, y, z, rx, ry, rz] = lump,
      c = V(x, y, z),
      n = Math.max(3, Math.round((count * (rx * rz + rx * ry + ry * rz)) / area)),
      turn = r() * TAU,
      shade = 1 + (r() - 0.5) * jitter * 2,
      warm = (r() - 0.5) * jitter;
    for (let i = 0; i < n; i++) {
      // a golden spiral over the lump, a little more on its upper half
      const yy = 1 - ((i + 0.5) / n) * 1.8,
        ring = Math.sqrt(Math.max(0, 1 - yy * yy)),
        a = turn + i * 2.39996,
        d = V(Math.cos(a) * ring, yy, Math.sin(a) * ring),
        far = 0.82 + r() * 0.2 + (r() < loose ? 0.22 + r() * 0.16 : 0),
        across = size * (0.8 + r() * 0.45),
        // (a card reaches half its painted clump past its middle, and may stand a third of it out of the crown: never a
        // tuft floating by itself over the tree, 27 December 2026)
        out = Math.min(far, 1 + (across * (0.33 - 0.45)) / Math.hypot(d.x * rx, d.y * ry, d.z * rz)),
        p = V(x + d.x * rx * out, y + d.y * ry * out, z + d.z * rz * out);
      if (buried(p, lump)) continue;
      const own = 1 + (r() - 0.5) * jitter * 2;
      card(
        P,
        cell,
        p,
        V(d.x + (r() - 0.5) * 0.8, d.y + up + (r() - 0.5) * 0.6, d.z + (r() - 0.5) * 0.8),
        across,
        (r() - 0.5) * roll * 2,
        (q) =>
          q
            .clone()
            .sub(c)
            .normalize()
            .multiplyScalar(0.55)
            .add(q.clone().sub(mid).normalize().multiplyScalar(0.45))
            .add(V(0, 0.28, 0))
            .normalize(),
        (q) => {
          const h = (q.y - y0) / Math.max(0.01, y1 - y0),
            local = (q.y - y) / ry,
            t = Math.max(0, Math.min(1, h * 0.6 + (local * 0.5 + 0.5) * 0.4)),
            col = t < 0.5 ? mix(tones.low, tones.mid, t * 2) : mix(tones.mid, tones.top, t * 2 - 1),
            // (cards deep in the crown, toward its middle, are darker)
            deep = Math.min(1, 0.56 + 0.44 * ((q.distanceTo(c) / Math.max(rx, rz)) * 1.05)),
            k = deep * shade * own;
          return [col[0] * k * (1 + warm), col[1] * k, col[2] * k * (1 - warm)];
        },
        sway,
      );
    }
    if (core)
      ball(P, c, rx * 0.56, ry * 0.52, rz * 0.56, (d) => times(core, 0.75 + 0.35 * Math.max(0, d.y)), {
        sway: sway * 0.5,
      });
  }
}

// A trunk from the ground to `top`, rough bark in its vertex colours and roots flaring at its foot.
function trunk(P, r, points, r0, r1, bark, { sides = 9, roots = 5 } = {}) {
  const light = linear(bark, 1.15),
    dark = linear(bark, 0.55),
    phase = r() * TAU;
  tube(
    P,
    points,
    (t, a) => {
      const flare =
        t < 0.14 ? (1 - t / 0.14) ** 2 * (0.55 + 0.45 * Math.max(0, Math.cos(a * roots + phase))) : 0;
      return (r0 + (r1 - r0) * t) * (1 + flare * 0.9 + 0.09 * Math.sin(a * 4 + t * 23 + phase));
    },
    sides,
    (t, i) => mix(dark, light, ((i * 7 + Math.floor(t * 17) * 3) % 5) / 4),
    { steps: Math.max(8, points.length * 4) },
  );
}

// A pot: terracotta (matte) or glazed (`glaze`), a rim, soil.
function pot(P, radius, height, colour, { glaze = false, sides = 16, at = V() } = {}) {
  const c = linear(colour),
    b = glaze ? "gloss" : "solid";
  lathe(
    P,
    [
      [radius * 0.62, 0],
      [radius * 0.72, 0.03],
      [radius * 0.98, height * 0.72],
      [radius, height * 0.86],
      [radius * 1.12, height * 0.88],
      [radius * 1.12, height],
      [radius * 0.9, height],
      [radius * 0.88, height * 0.86],
    ],
    sides,
    at,
    (k) => times(c, k === 2 || k === 3 ? 0.82 : k === 0 ? 0.6 : 1),
    b,
  );
  lathe(
    P,
    [
      [radius * 0.89, height * 0.89],
      [0.01, height * 0.93],
    ],
    sides,
    at,
    () => linear("#4a3424"),
  );
}

// ---- palms and paddle leaves --------------------------------------------------------------------------------------------------
function frond(P, r, at, azim, pitch, length, droop, k, green, sway) {
  const n = 9,
    spine = arc(at, azim, pitch, length, droop, n),
    curve = new THREE.CatmullRomCurve3(spine),
    base = linear(green);
  tube(
    P,
    spine.filter((_, i) => i % 3 === 0),
    (t) => 0.035 * (1 - t) + 0.008,
    3,
    () => times(base, 1.3),
    { sway: (t) => sway * t * t },
  );
  const leaflets = Math.round(19 * k),
    wide = length * 0.042 * (19 / leaflets);
  for (let i = 0; i < leaflets; i++) {
    const t = 0.1 + (0.9 * i) / leaflets,
      p = curve.getPoint(t),
      dir = curve.getTangent(t).normalize(),
      across = V().crossVectors(UP, dir).normalize(),
      reach = length * 0.25 * (0.45 + Math.sin(Math.min(1, t * 1.05) * Math.PI * 0.85 + 0.2) * 0.55),
      tone = times(base, 0.85 + 0.45 * r());
    for (const s of [-1, 1]) {
      const tip = p
          .clone()
          .addScaledVector(across, s * reach * 0.82)
          .addScaledVector(dir, reach * 0.55)
          .addScaledVector(UP, -reach * (0.18 + 0.35 * t)),
        half = p
          .clone()
          .lerp(tip, 0.5)
          .addScaledVector(UP, reach * 0.14);
      blade(
        P,
        [p, half, tip],
        dir,
        (u) => (u > 0.95 ? 0 : wide * (u < 0.2 ? 0.7 : 1)),
        (u) => mix(tone, [tone[0] * 1.3, tone[1] * 1.2, tone[2] * 0.8], u * 0.6),
        (u) => sway * t * t + sway * 0.4 * u,
        0,
      );
    }
  }
}

// A broad leaf on a stalk (banana, bird of paradise, aspidistra): the stalk from `from`, the blade arching on.
function paddle(P, r, from, azim, pitch, stalk, length, width, droop, green, sway) {
  const st = arc(from, azim, pitch, stalk, droop * 0.2, 2),
    base = linear(green),
    tone = 0.85 + 0.35 * r();
  if (stalk > 0.05)
    tube(
      P,
      st,
      () => 0.018,
      3,
      () => times(base, 0.9),
      { sway: (t) => sway * t * 0.5 },
    );
  const spine = arc(st[st.length - 1], azim, pitch - droop * 0.2, length, droop, 5);
  blade(
    P,
    spine,
    V(-Math.sin(azim), 0, Math.cos(azim)),
    (t) => (t > 0.97 ? 0 : width * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.1)) ** 0.7),
    (t) => times(base, tone * (0.75 + 0.5 * t)),
    (t) => sway * (0.3 + t * t),
    0.3,
  );
}

// ---- the species --------------------------------------------------------------------------------------------------------------
// Each: (P, r, k, o) where `k` is the detail (1 at High) and `o` the placement's own settings. Sizes in metres, the foot at 0.
const N = (count, k) => Math.max(3, Math.round(count * k));
const S = (size, k) => size / Math.sqrt(k);
const around = (r, n, radius, y, rx, ry, spreadY = 0.3) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU + r() * 0.7,
      d = radius * (0.75 + r() * 0.35),
      s = 0.8 + r() * 0.4;
    return [Math.cos(a) * d, y + (r() - 0.5) * spreadY * 2, Math.sin(a) * d, rx * s, ry * s, rx * s];
  });

function limbs(P, r, fork, lumps, radius, bark) {
  for (const [x, y, z] of lumps)
    trunk(
      P,
      r,
      [fork, V(x * 0.5, (fork.y + y) / 2 + 0.25, z * 0.5), V(x * 0.85, y, z * 0.85)],
      radius,
      radius * 0.35,
      bark,
      {
        sides: 5,
        roots: 0,
      },
    );
}

export const SPECIES = {
  // an Italian stone pine, about 9 m: a leaning bare trunk, limbs, flat cushions of needles that together make the umbrella
  umbrellaPine(P, r, k) {
    const lean = (r() - 0.5) * 1.6,
      fork = V(lean, 5.6, (r() - 0.5) * 0.6);
    trunk(P, r, [V(0, 0, 0), V(lean * 0.25, 2.6, 0), fork], 0.34, 0.2, "#8d6248");
    const lumps = [
      ...around(r, 5, 2.15, 7.55, 1.65, 0.8, 0.35).map((l) => [l[0] + lean, l[1], l[2], l[3], l[4], l[5]]),
      [lean, 8.25, 0, 2.2, 0.95, 2.2],
    ];
    for (const [x, y, z] of lumps.slice(0, 5))
      trunk(P, r, [fork, V((fork.x + x) / 2, 6.8, z / 2), V(x, y - 0.3, z)], 0.14, 0.05, "#8d6248", {
        sides: 5,
        roots: 0,
      });
    crown(P, r, lumps, {
      cell: CELLS.pine,
      count: N(300, k),
      size: S(1.05, k),
      up: 0.7,
      core: linear("#2a5433"),
    });
  },
  // a Mediterranean cypress, about 8 m: a flame of upward sprays
  cypress(P, r, k) {
    trunk(P, r, [V(), V(0, 1.0, 0)], 0.16, 0.12, "#6f4e38", { sides: 6 });
    const n = N(170, k),
      h = 7.4 + r(),
      w = 0.78 + r() * 0.12;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        a = i * 2.39996,
        rad = w * (0.45 + 0.75 * Math.sin(Math.min(1, t * 1.2 + 0.1) * Math.PI) ** 0.6) * (1 - t ** 3 * 0.85),
        out = 0.7 + r() * 0.3,
        p = V(Math.cos(a) * rad * out, 0.55 + t * h, Math.sin(a) * rad * out),
        face = V(Math.cos(a), 0.35, Math.sin(a)),
        tone = 0.8 + r() * 0.4,
        col = mix(LEAF.low, [1.35, 1.4, 0.95], Math.min(1, t * 0.7 + r() * 0.35));
      card(
        P,
        CELLS.cypress,
        p,
        face,
        S(0.85, k) * (1 - t * 0.35),
        (r() - 0.5) * 0.35,
        (q) => V(q.x, 0.3, q.z).normalize(),
        () => times(col, tone),
        0.015 + t * 0.03,
        S(1.15, k) * (1 - t * 0.35),
      );
    }
    tube(
      P,
      [V(0, 0.8, 0), V(0, h * 0.5, 0), V(0, h + 0.2, 0)],
      (t) => w * 0.62 * (1 - t) + 0.04,
      7,
      () => linear("#1f4636"),
    );
  },
  // an old olive in a glazed pot, about 2.4 m
  olivePot(P, r, k, o) {
    pot(P, 0.46, 0.66, o.pot || "#2b6fa8", { glaze: true });
    const fork = V((r() - 0.5) * 0.3, 1.35, (r() - 0.5) * 0.3);
    trunk(P, r, [V(0, 0.55, 0), V(0.12, 0.95, -0.06), fork], 0.12, 0.07, "#8a7560", { sides: 7, roots: 0 });
    const lumps = [...around(r, 4, 0.45, 1.85, 0.4, 0.34, 0.2), [0, 2.2, 0, 0.46, 0.38, 0.46]];
    limbs(P, r, fork, lumps.slice(0, 4), 0.05, "#8a7560");
    crown(P, r, lumps, {
      cell: CELLS.olive,
      count: N(80, k),
      size: S(0.42, k),
      tones: { low: [0.62, 0.75, 0.75], mid: [1.1, 1.15, 1.05], top: [1.55, 1.55, 1.25] },
      loose: 0.22,
    });
  },
  // a lemon tree in a pot, about 2.1 m
  lemonPot(P, r, k, o) {
    pot(P, 0.4, 0.58, o.pot || "#e3b23c", { glaze: true });
    trunk(P, r, [V(0, 0.5, 0), V(0.04, 0.9, 0.02), V(0, 1.25, 0)], 0.06, 0.05, "#7c6248", {
      sides: 6,
      roots: 0,
    });
    const lumps = [[0, 1.62, 0, 0.56, 0.52, 0.56], ...around(r, 3, 0.26, 1.55, 0.34, 0.3, 0.2)];
    crown(P, r, lumps, { cell: CELLS.citrus, count: N(75, k), size: S(0.42, k), core: linear("#2c5a2c") });
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + r(),
        y = 1.35 + r() * 0.65,
        d = 0.55 - Math.abs(y - 1.65) * 0.35;
      ball(P, V(Math.cos(a) * d, y, Math.sin(a) * d), 0.075, 0.095, 0.075, (q) =>
        times(linear("#ffd21f"), 0.9 + 0.35 * Math.max(0, q.y)),
      );
    }
  },
  // bougainvillea spilling down a wall: hung from y = 0 downwards, the wall behind at z = 0, facing +z. `width`, `drop`
  bougainvillea(P, r, k, o) {
    const width = o.width || 2.4,
      drop = o.drop || 1.8,
      n = N(Math.round(width * drop * 22), k);
    for (let i = 0; i < n; i++) {
      const u = r() - 0.5,
        v = r() ** 1.5,
        flower = o.cell ? CELLS[o.cell] : CELLS.bougainvillea,
        // (thinner and narrower as it falls)
        x = u * width * (1 - 0.45 * v * v) + Math.sin(v * 7 + u * 9) * 0.1,
        y = -v * drop * (1 - 0.5 * Math.abs(u)) + 0.1,
        z = 0.06 + (1 - v) * 0.3 * r() + 0.06 * r(),
        leafy = r() < 0.16,
        tone = 0.85 + r() * 0.35;
      card(
        P,
        leafy ? CELLS.ivy : flower,
        V(x, y, z),
        V((r() - 0.5) * 0.9, 0.25 + (r() - 0.5) * 0.7, 1),
        S(0.42, k) * (0.65 + r() * 0.8),
        (r() - 0.5) * 3,
        (q) => V((q.x / width) * 1.2, 0.55, 0.8).normalize(),
        (q) => times([1.05, 1, 1.05], tone * (q.z < 0.14 ? 0.72 : 1.08)),
        0.012 + v * 0.025,
      );
    }
    for (const u of [-0.3, 0.15, 0.38])
      tube(
        P,
        [
          V(u * width * 0.55, -drop * 0.55, 0.03),
          V(u * width * 0.8 + 0.12, -drop * 0.25, 0.05),
          V(u * width * 0.7, 0.05, 0.08),
        ],
        () => 0.025,
        4,
        () => linear("#6a5030"),
      );
  },
  // a coconut palm, about `height` m, its ringed trunk curving `lean` m toward +x
  coconutPalm(P, r, k, o) {
    const h = o.height || 7.5,
      lean = o.lean ?? 1.1,
      pts = [0, 0.33, 0.66, 1].map((t) => V(lean * t ** 1.7, h * t, 0)),
      bark = linear("#a98b68"),
      dark = linear("#6f583e");
    tube(
      P,
      pts,
      (t) => (0.24 - 0.11 * t + (t < 0.08 ? (0.08 - t) * 1.6 : 0)) * (1 + 0.14 * (((t * h * 4.2) % 1) - 0.5)),
      9,
      (t) => ((t * h * 4.2) % 1 < 0.22 ? dark : bark),
      { steps: Math.round(h * (o.far ? 3 : 6)), sway: (t) => 0.02 * t * t },
    );
    const top = V(lean, h, 0);
    ball(P, V(top.x, h + 0.05, 0), 0.26, 0.42, 0.26, (q) => times(linear("#8c7a3c"), 0.8 + 0.3 * q.y), {
      detail: 1,
    });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + r();
      ball(
        P,
        V(top.x + Math.cos(a) * 0.25, h - 0.18 - r() * 0.1, Math.sin(a) * 0.25),
        0.13,
        0.15,
        0.13,
        (q) => times(linear(i % 2 ? "#7c8a2c" : "#9a6a2a"), 0.85 + 0.3 * q.y),
      );
    }
    // (`far`: seen from afar only, two thirds of the fronds' leaflets, wider)
    const n = o.far ? 9 : 13;
    for (let i = 0; i < n; i++) {
      const young = i % 3 === 0;
      frond(
        P,
        r,
        V(top.x, h + 0.2, 0),
        (i / n) * TAU + r() * 0.35,
        young ? 0.75 + r() * 0.35 : 0.12 + r() * 0.35,
        (2.9 + r() * 0.7) * (young ? 0.8 : 1),
        young ? 0.9 : 1.35 + r() * 0.35,
        o.far ? k * 0.34 : k,
        young ? "#6e8c36" : "#3f6c30",
        0.14,
      );
    }
    // the old ones under the crown, hanging and yellowing
    for (let i = 0; i < (o.far ? 1 : 3); i++)
      frond(
        P,
        r,
        V(top.x, h - 0.05, 0),
        r() * TAU,
        -0.45 - r() * 0.3,
        2.3 + r() * 0.6,
        0.8,
        o.far ? k * 0.3 : k * 0.7,
        i ? "#8a7a30" : "#76602c",
        0.08,
      );
  },
  // a fan palm, about 2.6 m
  fanPalm(P, r, k, o) {
    const h = o.height || 1.9;
    trunk(P, r, [V(), V(0.05, h * 0.5, 0), V(0, h, 0)], 0.2, 0.15, "#7d6242", { sides: 8, roots: 0 });
    const fans = o.far ? 9 : 11;
    for (let i = 0; i < fans; i++) {
      const a = (i / fans) * TAU + r() * 0.4,
        // (the oldest two hang and have turned yellow)
        old = i === 2 || i === 7,
        pitch = old ? -0.55 : i % 3 === 0 ? 1.1 : 0.2 + r() * 0.6,
        stalk = arc(V(0, h, 0), a, pitch, 0.6, 0.2, 2),
        end = stalk[stalk.length - 1],
        green = linear(old ? "#8c7832" : "#4a7a36");
      tube(
        P,
        stalk,
        () => 0.025,
        3,
        () => times(green, 0.8),
        { sway: (t) => 0.05 * t },
      );
      const rays = Math.round((o.far ? 7 : 13) * k),
        tone = 0.8 + 0.4 * r();
      for (let j = 0; j < rays; j++) {
        const w = (j / (rays - 1) - 0.5) * 2.7,
          spine = arc(end, a + w, pitch * Math.cos(w) - 0.05, 0.95 - Math.abs(w) * 0.12, 0.85, 3);
        blade(
          P,
          spine,
          V(-Math.sin(a + w), 0, Math.cos(a + w)),
          (t) => (t > 0.95 ? 0 : 0.085 * (13 / rays) * Math.min(1, 0.35 + t * 2.2) * (1 - t * 0.55)),
          (t) => times(green, tone * (0.75 + 0.55 * t)),
          (t) => 0.05 + 0.06 * t * t,
          0.3,
        );
      }
    }
  },
  // a broad oak, about 6.5 m
  oak(P, r, k) {
    const fork = V((r() - 0.5) * 0.5, 2.4, (r() - 0.5) * 0.5);
    trunk(P, r, [V(), V((r() - 0.5) * 0.3, 1.2, 0), fork], 0.36, 0.24, "#7a5637");
    const lumps = [
      ...around(r, 5, 1.55, 4.05, 1.25, 1.0, 0.55),
      ...around(r, 3, 0.75, 5.1, 1.1, 0.9, 0.3),
      [0, 5.7, 0, 1.15, 0.9, 1.15],
    ];
    limbs(P, r, fork, lumps.slice(0, 5), 0.15, "#7a5637");
    crown(P, r, lumps, { cell: CELLS.oak, count: N(340, k), size: S(0.9, k), core: linear("#2b5530") });
  },
  // a round, playful tree heavy with blossom, about 4 m
  blossomTree(P, r, k, o) {
    trunk(P, r, [V(), V(0.1, 0.9, 0.05), V(0, 1.8, 0)], 0.22, 0.13, "#8a5c48");
    const lumps = [[0, 2.85, 0, 1.3, 1.15, 1.3], ...around(r, 4, 0.8, 2.6, 0.75, 0.65, 0.4)];
    limbs(P, r, V(0, 1.7, 0), lumps.slice(1), 0.08, "#8a5c48");
    crown(P, r, lumps, {
      cell: CELLS.blossom,
      count: N(170, k),
      size: S(0.66, k),
      tones: { low: [0.85, 0.66, 0.82], mid: [1.05, 1, 1.02], top: [1.25, 1.2, 1.15] },
      core: linear(o.core || "#b4607a"),
    });
  },
  // a clipped hedge `length` long (along x), `height`, `width`, its foot at 0; `roses`: bloom over it. A corner is two of them.
  hedge(P, r, k, o) {
    const length = o.length || 3,
      height = o.height || 1.05,
      width = o.width || 0.75,
      hx = length / 2,
      hz = width / 2,
      size = S(0.4, k);
    // the dark inside, a box with its shoulders rounded off
    const inner = linear("#234a2a");
    const n = Math.max(2, Math.round(length / 0.8));
    const profile = [
      [-hz + 0.08, 0],
      [-hz + 0.08, height - 0.22],
      [-hz + 0.22, height - 0.08],
      [hz - 0.22, height - 0.08],
      [hz - 0.08, height - 0.22],
      [hz - 0.08, 0],
    ];
    const rows = [];
    for (let i = 0; i <= n; i++) {
      const x = -hx + 0.06 + (i / n) * (length - 0.12);
      rows.push(
        profile.map(([z, y]) =>
          P.vert(
            "solid",
            V(x, y, z),
            V(0, y > height / 2 ? 1 : 0.25, z).normalize(),
            times(inner, 0.6 + y / height),
            0,
          ),
        ),
      );
    }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < profile.length - 1; j++)
        P.quad("solid", rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]);
    for (const e of [0, n]) {
      const q = rows[e];
      for (let j = 1; j < q.length - 1; j++) P.tri("solid", q[0], e ? q[j + 1] : q[j], e ? q[j] : q[j + 1]);
    }
    // (roses in a few thick bunches with bare green between, never an even sprinkle)
    const bunches = o.roses
      ? Array.from({ length: Math.round(length / 3 + r() * 0.6) }, () => (r() - 0.5) * (length - 0.5))
      : [];
    const rosy = (p) =>
      bunches.some((x, i) => Math.hypot(p.x - x, (p.y - height * (i % 2 ? 0.95 : 0.55)) * 0.8) < 0.45);
    // the shell of leaves: the faces and the clipped top
    const shell = (cell, p, face, normal, s, tone) =>
      card(
        P,
        cell,
        p,
        face,
        s,
        (r() - 0.5) * 2.5,
        () => normal,
        () => tone,
        0.006,
      );
    const cover = (w, h, at, out) => {
      const step = size * 0.56,
        cols = Math.max(1, Math.round(w / step)),
        lines = Math.max(1, Math.round(h / step));
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < lines; j++) {
          const u = (i + 0.5 + (r() - 0.5) * 0.6) / cols,
            v = (j + 0.5 + (r() - 0.5) * 0.6) / lines,
            { p, y } = at(u, v),
            top = y / height,
            tone = mix(
              times(LEAF.low, 0.85),
              top > 0.9 ? [0.7, 0.82, 0.64] : [0.46, 0.6, 0.66],
              Math.min(1, top * 1.1),
            ),
            loose = r() < 0.05 ? 0.05 : 0;
          p.addScaledVector(out, loose - 0.02 + r() * 0.04);
          shell(
            CELLS.box,
            p,
            out.clone().add(V((r() - 0.5) * 0.5, (r() - 0.5) * 0.5 + 0.25, (r() - 0.5) * 0.5)),
            out
              .clone()
              .add(V(0, 0.55, 0))
              .normalize(),
            size * (0.85 + r() * 0.35),
            times(tone, 0.85 + r() * 0.3),
          );
          if (rosy(p) && r() < 0.55 && top > 0.25)
            shell(
              CELLS.rose,
              p.clone().addScaledVector(out, 0.07),
              out.clone().add(V(0, 0.4, 0)),
              out
                .clone()
                .add(V(0, 0.6, 0))
                .normalize(),
              size * 0.8,
              [1.15, 1.1, 1.1],
            );
        }
    };
    cover(
      length,
      width,
      (u, v) => ({ p: V(-hx + u * length, height - 0.03, -hz + 0.1 + v * (width - 0.2)), y: height }),
      UP,
    );
    for (const s of [-1, 1])
      cover(
        length,
        height,
        (u, v) => ({ p: V(-hx + u * length, v * (height - 0.08) + 0.04, s * (hz - 0.04)), y: v * height }),
        V(0, 0, s),
      );
    for (const s of [-1, 1])
      cover(
        width,
        height,
        (u, v) => ({ p: V(s * (hx - 0.04), v * (height - 0.08) + 0.04, -hz + u * width), y: v * height }),
        V(s, 0, 0),
      );
  },
  // a clipped ball on a short stem in a white planter, about 1.5 m; `bare`: no pot, a bush on the ground
  topiaryBall(P, r, k, o) {
    const y = o.bare ? 0 : 0.42;
    if (!o.bare) {
      pot(P, 0.34, 0.45, o.pot || "#f4efe4", { glaze: true });
      trunk(P, r, [V(0, 0.38, 0), V(0, 0.85, 0)], 0.045, 0.04, "#7c6248", { sides: 6, roots: 0 });
    }
    const c = o.bare ? 0.42 : y + 0.72;
    crown(P, r, [[0, c, 0, 0.46, 0.45, 0.46]], {
      cell: CELLS.box,
      count: N(70, k),
      size: S(0.3, k),
      loose: 0,
      up: 0.1,
      core: linear("#27502b"),
      sway: 0.008,
      jitter: 0.08,
    });
  },
  // a clipped spiral in a pot, about 1.9 m
  topiarySpiral(P, r, k, o) {
    pot(P, 0.36, 0.48, o.pot || "#f4efe4", { glaze: true });
    const n = N(17, Math.max(0.8, k));
    tube(
      P,
      [V(0, 0.4, 0), V(0, 1.9, 0)],
      () => 0.04,
      5,
      () => linear("#6a5038"),
    );
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1),
        a = t * TAU * 2.6,
        rad = 0.26 * (1 - t * 0.8),
        size = 0.25 * (1 - t * 0.55);
      crown(P, r, [[Math.cos(a) * rad, 0.6 + t * 1.32, Math.sin(a) * rad, size, size * 0.85, size]], {
        cell: CELLS.box,
        count: N(11, k),
        size: S(0.2, k) * (1 - t * 0.3),
        loose: 0,
        core: linear("#27502b"),
        sway: 0.006,
        jitter: 0.06,
      });
    }
  },
  // a garden gate's arch, `width` across x, its posts `height` high: leaves and roses over the posts and the bow
  roseArch(P, r, k, o) {
    const half = (o.width || 1.9) / 2,
      h = o.height || 2.4,
      n = N(170, k),
      length = 2 * h + Math.PI * half;
    for (let i = 0; i < n; i++) {
      let d = ((i + r()) / n) * length,
        x = -half,
        y = d,
        out = V(-1, 0, 0);
      if (d > h + Math.PI * half) {
        x = half;
        y = length - d;
        out = V(1, 0, 0);
      } else if (d > h) {
        const a = Math.PI - (d - h) / half;
        x = Math.cos(a) * half;
        y = h + Math.sin(a) * half;
        out = V(Math.cos(a), Math.sin(a), 0);
      }
      // (thin low down the posts, heavy on the bow)
      if (y < h * 0.55 && r() < 0.45) continue;
      const rose = r() < 0.55,
        face = V((r() - 0.5) * 0.8, 0.3 + (r() - 0.5) * 0.6, r() < 0.5 ? -1 : 1),
        tone = 0.85 + r() * 0.35;
      card(
        P,
        rose ? CELLS.rose : CELLS.ivy,
        V(x + (r() - 0.5) * 0.22, y + (r() - 0.5) * 0.22, (r() - 0.5) * 0.4),
        face,
        S(0.34, k) * (0.7 + r() * 0.7),
        r() * TAU,
        () =>
          out
            .clone()
            .add(V(0, 0.6, 0))
            .normalize(),
        () => (rose ? times([1.12, 1.08, 1.08], tone) : times(LEAF.mid, tone)),
        0.01,
      );
    }
  },
  // a round bush of the wild sort, for filling ground far off: a few dozen cards
  shrub(P, r, k) {
    const lumps = [
      [0, 0.55, 0, 0.7, 0.6, 0.7],
      [0.5, 0.35, 0.2, 0.45, 0.4, 0.45],
    ];
    crown(P, r, lumps, { cell: CELLS.oak, count: N(26, k), size: S(0.72, k), core: linear("#2b5530") });
  },
  // a patch of daisies in the grass, about `spread` across
  daisies(P, r, k, o) {
    const white = linear("#fdfaf0"),
      heart = linear("#ffce2e");
    for (let i = 0; i < N(7, k); i++) {
      const x = (r() - 0.5) * (o.width || 0.9),
        z = (r() - 0.5) * (o.width || 0.9),
        y = 0.045 + r() * 0.03,
        size = 0.055 + r() * 0.025,
        c = P.vert("solid", V(x, y, z), UP, heart, 0),
        rim = [];
      for (let q = 0; q < 6; q++) {
        const a = (q / 6) * TAU;
        rim.push(P.vert("solid", V(x + Math.cos(a) * size, y - 0.008, z + Math.sin(a) * size), UP, white, 0));
      }
      for (let q = 0; q < 6; q++) P.tri("solid", c, rim[(q + 1) % 6], rim[q]);
    }
  },
  // an empty tub or pot, for something planted over it
  tub(P, r, k, o) {
    pot(P, o.width || 0.55, o.height || 0.6, o.pot || "#b4643e", { glaze: true, sides: 20 });
  },
  // a hanging basket: hung at y = 0 on a chain from `drop` above, ferns and ivy spilling over it
  basket(P, r, k, o) {
    const drop = o.drop || 1,
      wicker = linear("#8a6438");
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      tube(
        P,
        [V(Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24), V(0, drop, 0)],
        () => 0.008,
        3,
        () => linear("#b8912c"),
      );
    }
    lathe(
      P,
      [
        [0.05, -0.26],
        [0.2, -0.2],
        [0.28, -0.04],
        [0.29, 0.02],
      ],
      12,
      V(),
      (q) => times(wicker, q % 2 ? 0.8 : 1.1),
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + r() * 0.4;
      frond(P, r, V(0, 0.02, 0), a, 0.5 + r() * 0.5, 0.55 + r() * 0.25, 1.9, k * 0.45, "#4c9238", 0.04);
    }
    for (let i = 0; i < N(14, k); i++) {
      const a = r() * TAU,
        d = 0.2 + r() * 0.12;
      card(
        P,
        CELLS.ivy,
        V(Math.cos(a) * d, -0.05 - r() * 0.5, Math.sin(a) * d),
        V(Math.cos(a), 0.3, Math.sin(a)),
        0.24,
        r() * 2 - 1,
        () => V(Math.cos(a), 0.7, Math.sin(a)).normalize(),
        () => times(LEAF.mid, 0.9 + r() * 0.4),
        0.02,
      );
    }
  },
  // a long planter box, `length` along x, filled: `fill` "flowers", "grass" or "green"
  planterBox(P, r, k, o) {
    const hx = (o.length || 2) / 2,
      hz = 0.27,
      h = 0.55,
      face = linear(o.pot || "#f4efe4"),
      band = linear(o.band || "#1f3b66");
    const slab = (y0, y1, c, grow) => {
      const x = hx + grow,
        z = hz + grow,
        corners = [
          [-x, -z],
          [x, -z],
          [x, z],
          [-x, z],
        ];
      for (let i = 0; i < 4; i++) {
        const [ax, az] = corners[i],
          [bx, bz] = corners[(i + 1) % 4],
          n = V(bz - az, 0, ax - bx).normalize(),
          at = (px, py, pz) => P.vert("solid", V(px, py, pz), n, c, 0);
        P.quad("solid", at(ax, y0, az), at(ax, y1, az), at(bx, y1, bz), at(bx, y0, bz));
      }
      const top = corners.map(([px, pz]) => P.vert("solid", V(px, y1, pz), UP, times(c, 0.55), 0));
      P.quad("solid", top[0], top[3], top[2], top[1]);
    };
    slab(0, h * 0.72, face, 0);
    slab(h * 0.72, h * 0.84, band, 0.015);
    slab(h * 0.84, h, face, 0.03);
    const n = Math.max(2, Math.round((hx * 2) / 0.45));
    for (let i = 0; i < n; i++) {
      const x = -hx + ((i + 0.5) * hx * 2) / n;
      if (o.fill === "grass" || (o.fill !== "green" && i % 3 === 1)) {
        for (let q = 0; q < N(16, k); q++) {
          const a = q * 2.39996,
            tone = linear(q % 4 ? "#8fae4a" : "#d8c46c", 0.85 + r() * 0.35);
          blade(
            P,
            arc(V(x + (r() - 0.5) * 0.2, h, (r() - 0.5) * 0.2), a, 1.4 - r() * 0.4, 0.4 + r() * 0.35, 0.9, 3),
            V(-Math.sin(a), 0, Math.cos(a)),
            (t) => (t > 0.95 ? 0 : 0.016 * (1 - t * 0.7)),
            (t) => times(tone, 0.65 + 0.6 * t),
            (t) => 0.07 * t * t,
            0.3,
          );
        }
      } else
        crown(P, r, [[x, h + 0.16, 0, 0.3, 0.26, 0.26]], {
          cell: o.fill === "green" ? CELLS.box : i % 2 ? CELLS.hibiscus : CELLS.flowers,
          count: N(11, k),
          size: S(0.34, k),
          up: 0.7,
          core: linear("#27502b"),
          sway: 0.01,
        });
    }
  },
  roseBush(P, r, k) {
    const lumps = [[0, 0.45, 0, 0.45, 0.42, 0.45], ...around(r, 3, 0.3, 0.35, 0.28, 0.25, 0.1)];
    crown(P, r, lumps, {
      cell: CELLS.rose,
      count: N(36, k),
      size: S(0.42, k),
      up: 0.8,
      tones: { low: [0.6, 0.7, 0.8], mid: [1.05, 1.02, 1], top: [1.3, 1.2, 1.1] },
      core: linear("#27502b"),
    });
  },
  hydrangea(P, r, k) {
    const lumps = [[0, 0.45, 0, 0.55, 0.45, 0.55], ...around(r, 3, 0.35, 0.35, 0.32, 0.28, 0.08)];
    crown(P, r, lumps, {
      cell: CELLS.hydrangea,
      count: N(32, k),
      size: S(0.5, k),
      up: 0.9,
      roll: 0.5,
      tones: { low: [0.6, 0.72, 0.85], mid: [1, 1, 1.02], top: [1.2, 1.2, 1.15] },
      core: linear("#2a5630"),
    });
  },
  // a patch of flowers, `width` × `depth` (x, z), flowers or `cell` ("flowers", "rose", "hydrangea")
  flowerBed(P, r, k, o) {
    const w = o.width || 1.6,
      d = o.depth || 0.7,
      cell = CELLS[o.cell || "flowers"],
      n = N(Math.round(w * d * 17), k);
    for (let i = 0; i < n; i++) {
      const x = (r() - 0.5) * (w - 0.2),
        z = (r() - 0.5) * (d - 0.15),
        leaves = r() < 0.2,
        tone = 0.9 + r() * 0.25,
        y = 0.12 + r() * (leaves ? 0.1 : 0.22);
      card(
        P,
        leaves ? CELLS.box : cell,
        V(x, y, z),
        V((r() - 0.5) * 0.9, 1, (r() - 0.5) * 0.9),
        S(leaves ? 0.42 : 0.36, k) * (0.8 + r() * 0.45),
        r() * TAU,
        (q) => V((q.x - x) * 0.8, 1, (q.z - z) * 0.8).normalize(),
        () => (leaves ? times(LEAF.mid, tone) : times([1.08, 1.05, 1.02], tone)),
        0.012,
      );
    }
    for (let i = 0; i < N(Math.round(w * d * 5), k); i++)
      card(
        P,
        CELLS.box,
        V((r() - 0.5) * (w - 0.25), 0.12, (r() - 0.5) * (d - 0.2)),
        V(r() - 0.5, 0.5, r() - 0.5),
        S(0.36, k),
        r(),
        () => UP,
        () => LEAF.low,
        0.008,
      );
  },
  // a fern, fronds arching from the ground
  fern(P, r, k, o) {
    const n = o.far ? 8 : 11;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r() * 0.5,
        length = 0.65 + r() * 0.35,
        spine = arc(V(0, 0.05, 0), a, 1.1 - r() * 0.45, length, 1.9, 6),
        curve = new THREE.CatmullRomCurve3(spine),
        green = times(linear(i % 3 ? "#4c9a34" : "#78b43a"), 0.85 + r() * 0.35),
        leaflets = N(o.far ? 4 : 6, k);
      for (let j = 0; j < leaflets; j++) {
        const t = 0.12 + (0.86 * j) / leaflets,
          p = curve.getPoint(t),
          dir = curve.getTangent(t).normalize(),
          across = V().crossVectors(UP, dir).normalize();
        for (const s of [-1, 1]) {
          const tip = p
            .clone()
            .addScaledVector(across, s * 0.17 * (1 - t * 0.7))
            .addScaledVector(dir, 0.07)
            .addScaledVector(UP, -0.03);
          blade(
            P,
            [p, p.clone().lerp(tip, 0.5), tip],
            dir,
            (u) => (u > 0.9 ? 0 : 0.04 * (9 / leaflets)),
            () => green,
            () => 0.04 * t * t,
            0,
          );
        }
      }
      tube(
        P,
        [spine[0], spine[2], spine[4], spine[6]],
        () => 0.008,
        3,
        () => green,
        { sway: (t) => 0.04 * t * t },
      );
    }
  },
  // a monstera: great cut leaves on stalks; `potted` in terracotta
  monstera(P, r, k, o) {
    if (o.potted) pot(P, 0.34, 0.42, o.pot || "#b4643e");
    const base = o.potted ? 0.38 : 0,
      n = N(10, Math.max(0.8, k));
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + r() * 0.3,
        d = 0.2 + r() * 0.35,
        y = base + 0.3 + (i / n) * 0.75 + r() * 0.15,
        end = V(Math.cos(a) * d, y, Math.sin(a) * d),
        size = 0.55 + r() * 0.25,
        tone = 0.75 + r() * 0.45;
      tube(
        P,
        [V(0, base, 0), V(end.x * 0.3, y * 0.8, end.z * 0.3), end],
        () => 0.015,
        3,
        () => linear("#4f8a30"),
      );
      card(
        P,
        CELLS.monstera,
        end.clone().add(V(Math.cos(a) * size * 0.3, 0, Math.sin(a) * size * 0.3)),
        V(Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55),
        size,
        // (the leaf's tip away from the stalk)
        Math.PI / 2 - a + Math.PI / 2 + (r() - 0.5) * 0.5,
        (q) => V(q.x * 0.6, 1, q.z * 0.6).normalize(),
        () => times([1.05, 1.1, 0.95], tone),
        0.025,
      );
    }
  },
  // bird of paradise or (`banana`) a banana plant
  paradise(P, r, k, o) {
    const big = !!o.banana,
      n = big ? 11 : 13;
    if (big) trunk(P, r, [V(), V(0.04, 0.7, 0), V(0, 1.4, 0)], 0.13, 0.09, "#7f9a44", { sides: 7, roots: 0 });
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + r() * 0.3,
        inner = i / n;
      paddle(
        P,
        r,
        V(0, big ? 1.1 + inner * 0.5 : 0.02, 0),
        a,
        big ? 0.55 + inner * 0.7 : 0.85 + inner * 0.55,
        big ? 0.35 : 0.45 + r() * 0.5,
        big ? 1.5 : 0.6 + r() * 0.25,
        big ? 0.34 : 0.17,
        big ? 1.5 - inner * 0.8 : 0.9 - inner * 0.4,
        big ? "#5ca432" : "#3d8a48",
        0.08,
      );
    }
    if (!big)
      for (let i = 0; i < 4; i++) {
        const a = i * 1.9 + r(),
          head = V(Math.cos(a) * 0.3, 1.15 + r() * 0.25, Math.sin(a) * 0.3);
        tube(
          P,
          [V(), V(head.x * 0.4, head.y * 0.7, head.z * 0.4), head],
          () => 0.014,
          3,
          () => linear("#5a8a3a"),
        );
        for (let j = 0; j < 4; j++)
          blade(
            P,
            arc(head, a + (j - 1.5) * 0.35, 0.5 + j * 0.28, 0.26, 0.2, 2),
            V(-Math.sin(a), 0, Math.cos(a)),
            (t) => (t > 0.9 ? 0 : 0.035),
            () => linear(j === 1 ? "#3a4fd0" : "#ff8a14", 1.2),
            () => 0.03,
          );
      }
  },
  hibiscus(P, r, k) {
    const lumps = [[0, 0.7, 0, 0.6, 0.65, 0.6], ...around(r, 3, 0.4, 0.55, 0.36, 0.36, 0.2)];
    crown(P, r, lumps, {
      cell: CELLS.hibiscus,
      count: N(46, k),
      size: S(0.52, k),
      up: 0.6,
      core: linear("#245028"),
    });
  },
  // a clump of orchids: arching stems of round blooms over strap leaves
  orchid(P, r, k, o) {
    for (let i = 0; i < 7; i++)
      paddle(P, r, V(0, 0.02, 0), i * 2.4, 0.7, 0, 0.34, 0.05, 1.2, "#4f8a3c", 0.02);
    const colour = linear(o.colour || "#e86ac8", 1.15),
      white = linear("#fff2fa");
    for (let s = 0; s < 3; s++) {
      const a = s * 2.2 + r(),
        spine = arc(V(0, 0.05, 0), a, 1.35, 0.85 + r() * 0.2, 1.5, 6),
        curve = new THREE.CatmullRomCurve3(spine);
      tube(
        P,
        [spine[0], spine[2], spine[4], spine[6]],
        () => 0.009,
        3,
        () => linear("#6a9a40"),
        {
          sway: (t) => 0.04 * t,
        },
      );
      for (let j = 0; j < 7; j++) {
        const p = curve.getPoint(0.42 + j * 0.095);
        for (let q = 0; q < 5; q++)
          blade(
            P,
            arc(p, a + q * 1.2566, 0.35, 0.11, 0.3, 2),
            V(-Math.sin(a + q * 1.2566), 0, Math.cos(a + q * 1.2566)),
            (t) => (t > 0.9 ? 0 : 0.058),
            (t) => (t < 0.4 ? colour : mix(colour, white, s === 1 ? 0.8 : 0.3)),
            () => 0.035,
            0,
          );
        ball(P, p.clone().add(V(0, 0.02, 0)), 0.028, 0.028, 0.028, () => linear("#ffd838"));
      }
    }
  },
  // a hanging vine: strands of ivy from y = 0 down `drop`, over `width` (x). `roots`: a curtain of bare roots instead
  vine(P, r, k, o) {
    const width = o.width || 1.2,
      drop = o.drop || 1.8,
      strands = Math.max(2, Math.round(width * 6));
    for (let s = 0; s < strands; s++) {
      const x = (s / (strands - 1) - 0.5) * width + (r() - 0.5) * 0.15,
        len = drop * (0.45 + r() * 0.55),
        wig = (t) => V(x + Math.sin(t * 6 + s) * 0.07, -len * t, 0.06 + Math.sin(t * 4 + s * 2) * 0.05);
      tube(
        P,
        [0, 0.33, 0.66, 1].map(wig),
        (t) => (o.roots ? 0.03 : 0.01) * (1 - t * 0.6),
        4,
        () => linear(o.roots ? "#7a5c40" : "#5a7a30"),
        { sway: (t) => 0.05 * t },
      );
      if (o.roots) continue;
      const n = N(Math.round(len * 7), k);
      for (let i = 0; i < n; i++) {
        const t = (i + r() * 0.5) / n,
          p = wig(t).add(V((r() - 0.5) * 0.3, (r() - 0.5) * 0.12, r() * 0.08)),
          tone = 0.8 + r() * 0.45;
        card(
          P,
          CELLS.ivy,
          p,
          V((r() - 0.5) * 0.8, (r() - 0.5) * 0.6, 1),
          S(0.28, k) * (1.15 - t * 0.6) * (0.7 + r() * 0.6),
          (r() - 0.5) * 2.4,
          () => V(0, 0.55, 0.85).normalize(),
          () => times(LEAF.mid, tone * (1.15 - t * 0.2)),
          0.02 + 0.05 * t,
        );
      }
    }
  },
  // ivy flat on a wall (at z = 0, facing +z), `width` × `height` from the foot
  ivy(P, r, k, o) {
    const width = o.width || 1.6,
      height = o.height || 2,
      n = N(Math.round(width * height * 20), k);
    for (let i = 0; i < n; i++) {
      const u = r() - 0.5,
        v = r() ** 1.2,
        x = u * width * (1 - 0.6 * v * v) + Math.sin(v * 9) * 0.12,
        tone = 0.8 + r() * 0.45;
      card(
        P,
        CELLS.ivy,
        V(x, v * height, 0.03 + r() * 0.09),
        V((r() - 0.5) * 0.5, 0.2 + (r() - 0.5) * 0.5, 1),
        S(0.4, k) * (1.1 - v * 0.45) * (0.7 + r() * 0.6),
        (r() - 0.5) * 1.6,
        () => V(0, 0.55, 0.85).normalize(),
        () => times(LEAF.mid, tone),
        0.008,
      );
    }
  },
  bamboo(P, r, k, o) {
    const green = linear("#8fae3a");
    for (let c = 0; c < 7; c++) {
      const x = (r() - 0.5) * 0.9,
        z = (r() - 0.5) * 0.9,
        h = 2.6 + r() * 1.8,
        lx = x * 0.7 + (r() - 0.5) * 0.3,
        lz = z * 0.7 + (r() - 0.5) * 0.3,
        tone = 0.8 + r() * 0.4,
        at = (t) => V(x + lx * t * t, h * t, z + lz * t * t);
      tube(
        P,
        [0, 0.5, 1].map(at),
        (t) => 0.035 * (1 - t * 0.5) * (1 + ((t * h * 2.5) % 1 < 0.08 ? 0.5 : 0)),
        5,
        (t) => times(green, (t * h * 2.5) % 1 < 0.1 ? 0.55 : tone),
        { steps: Math.round(h * 5), sway: (t) => 0.09 * t * t },
      );
      if (o.snow)
        for (let i = 0; i < 4; i++) {
          const p = at(0.55 + i * 0.14 + r() * 0.05);
          p.add(V((r() - 0.5) * 0.4, 0.04, (r() - 0.5) * 0.4));
          ball(P, p, 0.2, 0.07, 0.18, () => linear("#eef4ff"));
        }
      const n = N(14, k);
      for (let i = 0; i < n; i++) {
        const t = 0.45 + (0.55 * i) / n,
          a = i * 2.4 + c;
        blade(
          P,
          arc(at(t), a, 0.35, 0.42 + r() * 0.15, 1.1, 3),
          V(-Math.sin(a), 0, Math.cos(a)),
          (u) => (u > 0.93 ? 0 : 0.05 * Math.min(1, 0.4 + u * 2) * (1 - u * 0.6)),
          (u) => times(linear("#5c9a2c"), tone * (0.85 + 0.45 * u)),
          () => 0.1 * t * t,
          0.2,
        );
      }
    }
  },
  beachGrass(P, r, k) {
    const n = N(34, k);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996,
        d = Math.sqrt(r()) * 0.22,
        length = 0.45 + r() * 0.55,
        tone = linear(r() < 0.3 ? "#d8c878" : "#98ae52", 0.85 + r() * 0.35);
      blade(
        P,
        arc(V(Math.cos(a) * d, 0, Math.sin(a) * d), a, 1.45 - r() * 0.45, length, 0.6 + r() * 0.8, 3),
        V(-Math.sin(a), 0, Math.cos(a)),
        (t) => (t > 0.95 ? 0 : 0.018 * (1 - t * 0.7)),
        (t) => times(tone, 0.6 + 0.65 * t),
        (t) => 0.09 * t * t,
        0.3,
      );
    }
  },
  // a potted kentia palm for indoors, about 2.2 m
  kentia(P, r, k, o) {
    pot(P, 0.36, 0.55, o.pot || "#e8e2d4", { glaze: true });
    const n = o.far ? 6 : 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r() * 0.6,
        stem = arc(V(0, 0.48, 0), a, 1.35, 0.7 + r() * 0.5, 0.2, 3);
      tube(
        P,
        stem,
        () => 0.018,
        3,
        () => linear("#5a8a34"),
        { sway: (t) => 0.02 * t },
      );
      frond(
        P,
        r,
        stem[3],
        a,
        0.75 + r() * 0.35,
        0.95 + r() * 0.3,
        1.5,
        k * (o.far ? 0.5 : 0.8),
        "#3c8438",
        0.05,
      );
    }
  },
  // a potted aspidistra, broad dark leaves, about 0.9 m
  aspidistra(P, r, k, o) {
    pot(P, 0.26, 0.34, o.pot || "#1f6f6a", { glaze: true });
    for (let i = 0; i < 16; i++)
      paddle(
        P,
        r,
        V(0, 0.3, 0),
        i * 2.39996,
        0.75 + (i / 16) * 0.7,
        0.08,
        0.42 + r() * 0.18,
        0.09,
        1.0 - i / 24,
        "#2f7a3a",
        0.02,
      );
  },
  // a small red Japanese maple, about 2.2 m
  redMaple(P, r, k) {
    const fork = V(0.05, 0.85, 0);
    trunk(P, r, [V(), V(-0.08, 0.45, 0.04), fork], 0.11, 0.08, "#6a4c3c", { sides: 7 });
    const lumps = [...around(r, 4, 0.65, 1.4, 0.55, 0.3, 0.25), [0, 1.85, 0, 0.7, 0.36, 0.7]];
    limbs(P, r, fork, lumps, 0.045, "#6a4c3c");
    crown(P, r, lumps, {
      cell: CELLS.maple,
      count: N(100, k),
      size: S(0.46, k),
      up: 0.9,
      tones: { low: [0.6, 0.45, 0.5], mid: [1.1, 1.05, 1], top: [1.45, 1.7, 1.15] },
      loose: 0.18,
    });
  },
  // a cedar heavy with snow, about 6 m, of four shapes (`variant`: tall and slim, broad, ragged, young and dense): whorls of
  // dark drooping boughs, a clump of snow on each with the needles showing round it, leaning `lean` radians-ish; `far`: fewer
  // boughs, darker and bluer
  snowyCedar(P, r, k, o) {
    const h = o.height || 6,
      far = !!o.far,
      shape = o.shape ?? 0,
      [wide, count, base, ragged] = [
        [0.2, 7, 1.0, 0.1],
        [0.33, 6, 0.8, 0.16],
        [0.27, 5, 1.5, 0.4],
        [0.25, 6, 0.55, 0.12],
      ][shape],
      tiers = far ? count - 2 : count,
      dark = linear(far ? "#13313f" : "#1b4a3e"),
      snow = linear(far ? "#a3bade" : "#f4f7ff"),
      lean = (o.lean ?? 0.04) * h,
      lx = Math.cos(shape * 2.1 + 0.6) * lean,
      lz = Math.sin(shape * 2.1 + 0.6) * lean,
      axis = (y) => V(lx * Math.max(0, y / h) ** 1.6, y, lz * Math.max(0, y / h) ** 1.6);
    trunk(P, r, [axis(0), axis(h * 0.3), axis(h * 0.62)], 0.19, 0.09, "#4a372c", {
      sides: far ? 5 : 7,
      roots: 0,
    });
    // a dark core up the middle, so the sky never shows through the trunk's line
    const cone = 7;
    for (let i = 0; i < cone; i++) {
      const a = (i / cone) * TAU,
        b = ((i + 1) / cone) * TAU,
        rad = h * wide * 0.42,
        y0 = base + 0.2;
      const at = (ang, y, d) => axis(y).add(V(Math.cos(ang) * d, 0, Math.sin(ang) * d));
      const ids = [at(a, y0, rad), at(b, y0, rad), axis(h * 0.96)].map((p) =>
        P.vert("solid", p, V(Math.cos(a), 0.5, Math.sin(a)).normalize(), times(dark, 0.6), 0),
      );
      P.tri("solid", ...ids);
    }
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers,
        step = (h - base - 0.4) / tiers,
        y = base + i * step + (r() - 0.5) * step * ragged,
        reach = h * wide * (1 - t * 0.82) * (0.94 + r() * 0.12),
        boughs = far ? 6 : Math.max(5, Math.round((8 - i * 0.4) * k)),
        turn = r() * TAU;
      for (let j = 0; j < boughs; j++) {
        const a = turn + (j / boughs) * TAU + (r() - 0.5) * 0.5,
          len = reach * (1 + (r() - 0.5) * ragged * 1.6),
          dir = V(Math.cos(a), 0, Math.sin(a)),
          side = V(-dir.z, 0, dir.x),
          root = axis(y + step * 0.95),
          droop = step * (0.35 + r() * 0.45),
          mid = axis(y).addScaledVector(dir, len * 0.62),
          tip = axis(y - droop * 0.5).addScaledVector(dir, len),
          w = len * (far ? 0.55 : 0.44),
          up = V(dir.x * 0.4, 0.9, dir.z * 0.4).normalize(),
          left = mid
            .clone()
            .addScaledVector(side, w)
            .add(V(0, -droop * 0.45, 0)),
          right = mid
            .clone()
            .addScaledVector(side, -w)
            .add(V(0, -droop * 0.45, 0)),
          v = (p, c) => P.vert("solid", p, up, c, 0.008);
        // the bough: a dark spray from the trunk out to its drooping tip
        const n0 = v(root, times(dark, 0.55)),
          n1 = v(left, dark),
          n2 = v(tip, times(dark, 1.5)),
          n3 = v(right, dark),
          n4 = v(mid.clone().add(V(0, 0.05, 0)), times(dark, 1.15));
        P.tri("solid", n0, n1, n4);
        P.tri("solid", n1, n2, n4);
        P.tri("solid", n4, n2, n3);
        P.tri("solid", n0, n4, n3);
        // the snow lying on it, bulging, short of the tips
        const lump = axis(y + 0.04).addScaledVector(dir, len * (0.5 + r() * 0.14));
        ball(
          P,
          lump,
          len * (0.34 + r() * 0.14) * (far ? 1.35 : 1.08),
          Math.min(far ? 0.42 : 0.32, 0.09 + len * 0.15),
          len * (0.32 + r() * 0.12) * (far ? 1.35 : 1.08),
          (d) => times(snow, d.y < 0 ? 0.55 : 0.8 + 0.25 * d.y),
          { detail: 0 },
        );
        if (!far && r() < 0.5 * k)
          card(
            P,
            CELLS.cedar,
            tip.clone().addScaledVector(dir, -len * 0.08),
            V(dir.x, 0.8, dir.z),
            Math.max(0.35, len * 0.5),
            (r() - 0.5) * 0.8,
            () => up,
            () => times([0.5, 0.7, 0.85], 0.85 + r() * 0.3),
            0.012,
          );
      }
    }
    ball(P, axis(h * 0.96), 0.09, 0.2, 0.09, () => snow);
  },
  // a window box or table trough of small flowers, `width` long; `herb`: a little pot of green instead
  windowBox(P, r, k, o) {
    const w = o.width || 0.9;
    if (o.herb) pot(P, 0.11, 0.17, o.pot || "#c9704a", { sides: 10 });
    else {
      const c = linear(o.pot || "#a55a38");
      for (const [y0, y1, d] of [
        [0, 0.17, 0.11],
        [0.17, 0.2, 0.13],
      ]) {
        const at = (x, y, z, n) => P.vert("solid", V(x, y, z), n, times(c, y1 > 0.18 ? 1.2 : 0.9), 0);
        for (const s of [-1, 1]) {
          const q = [
            at(-w / 2, y0, s * d, V(0, 0, s)),
            at(w / 2, y0, s * d, V(0, 0, s)),
            at(w / 2, y1, s * d, V(0, 0, s)),
            at(-w / 2, y1, s * d, V(0, 0, s)),
          ];
          P.quad("solid", ...(s > 0 ? q : q.reverse()));
          const e = [
            at((s * w) / 2, y0, -d, V(s, 0, 0)),
            at((s * w) / 2, y0, d, V(s, 0, 0)),
            at((s * w) / 2, y1, d, V(s, 0, 0)),
            at((s * w) / 2, y1, -d, V(s, 0, 0)),
          ];
          P.quad("solid", ...(s > 0 ? e.reverse() : e));
        }
      }
    }
    const n = o.herb ? 9 : N(Math.round(w * 17), k);
    for (let i = 0; i < n; i++) {
      const x = o.herb ? (r() - 0.5) * 0.1 : (r() - 0.5) * (w - 0.08),
        leaves = o.herb || r() < 0.25;
      card(
        P,
        leaves ? CELLS.box : CELLS[o.cell || "flowers"],
        V(x, 0.22 + r() * 0.1, (r() - 0.5) * 0.14),
        V((r() - 0.5) * 0.8, 0.8, (r() - 0.5) * 0.8 + 0.3),
        (o.herb ? 0.17 : 0.24) * (0.8 + r() * 0.5),
        r() * TAU,
        () => V(0, 1, 0.3).normalize(),
        () => [1.1, 1.08, 1],
        0.008,
      );
    }
  },
};

// The planting's level of detail: Low has about half the cards, larger; Medium three quarters.
export function plantDetail() {
  const level = globalThis.__poolGfx?.plan?.level;
  return level === "low" ? 0.5 : level === "medium" ? 0.72 : 1;
}

// One plant as made: cached per species, variant and settings.
export function makePlant(species, variant = 0, o = {}, detail = 1) {
  const make = SPECIES[species];
  if (!make) throw new Error("no such plant: " + species);
  const P = new Plant();
  let seed = variant + 1;
  for (const c of species) seed = (seed * 31 + c.charCodeAt(0)) % 100003;
  make(P, random(seed), detail, o);
  return P;
}

// ---- the garden: every placement of a world, merged -----------------------------------------------------------------------------
const gardens = new WeakMap();
const SETTINGS = [
  "length",
  "height",
  "width",
  "drop",
  "depth",
  "cell",
  "roses",
  "pot",
  "potted",
  "banana",
  "bare",
  "colour",
  "roots",
  "far",
  "herb",
  "lean",
  "core",
  "snow",
  "shape",
  "fill",
  "band",
];

export const plants = {
  // Stand `species` at every place of `list`: {x, y, z, turn, scale, tint, variant} and the species' own settings.
  place(w, species, list) {
    let g = gardens.get(w.scene);
    if (!g) gardens.set(w.scene, (g = []));
    for (const at of list) g.push({ species, ...at });
  },
  // Make everything placed: at most three meshes. Returns the group (null when the atlas is not in). `root`: the dressed venue's
  // model (dressModel's), so the plants stand in its frame and take its lamps.
  build(w, root = null) {
    const list = gardens.get(w.scene);
    gardens.delete(w.scene);
    if (!list?.length || !atlas) return null;
    const detail = plantDetail(),
      cache = new Map();
    const made = list.map((at) => {
      const variant = at.variant ?? Math.abs(Math.round(at.x * 7 + at.z * 13)) % 3,
        o = {};
      for (const key of SETTINGS) if (at[key] !== undefined) o[key] = at[key];
      const key = at.species + ":" + variant + JSON.stringify(o);
      if (!cache.has(key)) cache.set(key, makePlant(at.species, variant, o, detail));
      return [cache.get(key), at];
    });
    const materials = plantMaterials(w, root?.userData.lamps),
      group = new THREE.Group();
    group.name = "plants";
    for (const name of ["leaf", "solid", "gloss"]) {
      const geometry = merge(made, name);
      if (!geometry) continue;
      const mesh = new THREE.Mesh(geometry, materials[name]);
      mesh.name = "plants:" + name;
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    w.textures?.push(atlas);
    w.scene.userData.planted = true; // (the coach's sky then keeps its own far palms away: scene/sky.mjs)
    (w.liveProps ||= []).push(group); // (merged already: never batched again by scene.mjs)
    (root?.parent || w.scene).add(group);
    return group;
  },
};

// Every placement's `name` part in one shape: normals and colours packed small (the colours at half, the shader doubles them).
function merge(made, name) {
  let vertices = 0,
    indices = 0;
  for (const [P] of made) {
    vertices += P[name].p.length / 3;
    indices += P[name].i.length;
  }
  if (!indices) return null;
  const position = new Float32Array(vertices * 3),
    normal = new Int8Array(vertices * 3),
    colour = new Uint8Array(vertices * 3),
    sway = new Uint8Array(vertices),
    uv = name === "leaf" ? new Float32Array(vertices * 2) : null,
    index = new Uint32Array(indices);
  let v = 0,
    i = 0;
  const byte = (x) => Math.max(0, Math.min(255, Math.round(x))),
    signed = (x) => Math.max(-127, Math.min(127, Math.round(x * 127)));
  for (const [P, at] of made) {
    const b = P[name],
      n = b.p.length / 3,
      c = Math.cos(at.turn || 0),
      s = Math.sin(at.turn || 0),
      k = at.scale || 1,
      tint = at.tint || [1, 1, 1];
    for (let j = 0; j < n; j++) {
      const x = b.p[j * 3] * k,
        z = b.p[j * 3 + 2] * k,
        nx = b.n[j * 3],
        nz = b.n[j * 3 + 2],
        o = (v + j) * 3;
      position[o] = at.x + x * c + z * s;
      position[o + 1] = (at.y || 0) + b.p[j * 3 + 1] * k;
      position[o + 2] = at.z - x * s + z * c;
      normal[o] = signed(nx * c + nz * s);
      normal[o + 1] = signed(b.n[j * 3 + 1]);
      normal[o + 2] = signed(-nx * s + nz * c);
      for (let q = 0; q < 3; q++) colour[o + q] = byte(b.c[j * 3 + q] * tint[q] * 127.5);
      sway[v + j] = byte(b.s[j] * 1000);
      if (uv) {
        uv[(v + j) * 2] = b.u[j * 2];
        uv[(v + j) * 2 + 1] = b.u[j * 2 + 1];
      }
    }
    for (let j = 0; j < b.i.length; j++) index[i + j] = v + b.i[j];
    v += n;
    i += b.i.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(normal, 3, true));
  g.setAttribute("color", new THREE.BufferAttribute(colour, 3, true));
  g.setAttribute("aSway", new THREE.BufferAttribute(sway, 1, true));
  if (uv) g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere();
  return g;
}

// The three materials of a world's garden: swaying in its wind, the leaves lit from their volume (never flipped on their backs),
// the sun coming through their shaded side (the sun as it is that moment: nothing glows once it is gone), and a dressed venue's
// lamps on them after dusk, warmest on what faces them (`lamps`: dressModel's, on the model's root).
function plantMaterials(w, lamps) {
  const smooth = !globalThis.__poolGfx?.plan?.flags?.includes("noaa"),
    // (the venue's lamps live in its own frame: the Cruise Ship's rolls)
    lit = !!lamps?.lampCount.value;
  const make = (name, options, { leaf = false, through = 0 } = {}) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...options });
    m.name = "plants:" + name;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = w.wind.uWindTime;
      shader.uniforms.uWindAmp = w.wind.uWindAmp;
      if (lit) {
        shader.uniforms.uLamps = lamps.lamps;
        shader.uniforms.uLampCount = lamps.lampCount;
        shader.uniforms.uLampColor = lamps.lampColor;
        shader.uniforms.uNight = lamps.night;
      }
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          attribute float aSway;
          uniform float uWindTime;
          uniform float uWindAmp;
          ${lit ? "varying vec3 vPlant;" : ""}`,
        )
        .replace("#include <color_vertex>", "#include <color_vertex>\nvColor.rgb *= 2.0;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float bend = aSway * 0.255 * uWindAmp;
          float phase = dot(position.xz, vec2(0.61, 0.83)) + position.y * 0.7;
          transformed.x += bend * (sin(uWindTime * 1.7 + phase) + 0.35 * sin(uWindTime * 4.3 + phase * 2.3));
          transformed.z += bend * 0.6 * sin(uWindTime * 1.3 + phase * 1.4);
          ${lit ? "vPlant = transformed;" : ""}`,
        );
      let fragment = shader.fragmentShader.replace(
        "#include <common>",
        lit
          ? `#include <common>
          varying vec3 vPlant;
          uniform vec4 uLamps[24];
          uniform int uLampCount;
          uniform vec3 uLampColor;
          uniform float uNight;`
          : "#include <common>",
      );
      // (the normals are the volume's: the same seen from either side of a card)
      fragment = fragment.replace(
        "#include <normal_fragment_begin>",
        // (corners' normals that cancel out mid-card would give not-a-number, which spreads through the room's light probe
        // and turns the whole picture black)
        THREE.ShaderChunk.normal_fragment_begin
          .replace("normal *= faceDirection;", "")
          .replace("normalize( vNormal )", "normalize( vNormal + vec3( 0.0, 0.0, 1e-4 ) )"),
      );
      if (leaf)
        fragment = fragment.replace(
          "#include <alphatest_fragment>",
          `// (far away the mips thin a leaf out: give back the coverage a level takes)
          vec2 texel = vMapUv * 2048.0;
          diffuseColor.a *= 1.0 + 0.22 * clamp(0.5 * log2(max(dot(dFdx(texel), dFdx(texel)), dot(dFdy(texel), dFdy(texel)))), 0.0, 3.0);
          // (a card seen edge on is a hard line across the crown: it goes)
          vec3 flat_ = cross(dFdx(vViewPosition), dFdy(vViewPosition));
          flat_ /= max(length(flat_), 1e-12);
          diffuseColor.a *= smoothstep(0.06, 0.24, abs(dot(flat_, normalize(vViewPosition))));
          #include <alphatest_fragment>`,
        );
      fragment = fragment.replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        ${
          through
            ? `#if NUM_DIR_LIGHTS > 0
        float behind = 1.0 - smoothstep(-0.45, 0.65, dot(normal, directionalLights[0].direction));
        totalEmissiveRadiance += diffuseColor.rgb * vec3(0.85, 1.0, 0.35) * directionalLights[0].color * behind * ${through.toFixed(3)};
        #endif`
            : ""
        }
        ${
          lit
            ? `if (uNight > 0.0) {
          vec3 facing_ = normalize(inverseTransformDirection(normal, viewMatrix));
          float glow = 0.0;
          for (int i = 0; i < 24; i++) {
            if (i >= uLampCount) break;
            vec3 d = uLamps[i].xyz - vPlant;
            float dist2 = dot(d, d);
            // (a leaf is thin: some of a lamp's light reaches it from behind too)
            glow += uLamps[i].w / (1.0 + dist2 * 0.9) * smoothstep(42.0, 4.0, dist2) * clamp(dot(facing_, normalize(d)) * 0.6 + 0.4, 0.0, 1.0);
          }
          reflectedLight.directDiffuse += diffuseColor.rgb * uLampColor * glow * uNight * 0.8;
        }`
            : ""
        }`,
      );
      shader.fragmentShader = fragment;
    };
    m.customProgramCacheKey = () => "plants:" + name + through + lit;
    return m;
  };
  return {
    leaf: make(
      "leaf",
      {
        map: atlas,
        side: THREE.DoubleSide,
        alphaTest: 0.45,
        alphaToCoverage: smooth,
        roughness: 0.85,
        envMapIntensity: 0.4,
      },
      { leaf: true, through: 0.04 },
    ),
    solid: make(
      "solid",
      { side: THREE.DoubleSide, roughness: 0.8, envMapIntensity: 0.45 },
      { through: 0.025 },
    ),
    gloss: make("gloss", { side: THREE.DoubleSide, roughness: 0.16, envMapIntensity: 1.1 }),
  };
}

// The vertex colours of the trunks, boots and coconuts the venue scripts' trees are made of (tools/venues/common/trees.py, and
// the Wave Pool's and Senior's own barks).
export const TRUNKS = new Set([
  "7a5a45",
  "a9876a",
  "7d6242",
  "705a2e",
  "8b6a4b",
  "6a492a",
  "6a5540",
  "6a4932",
  "9b8466",
  "7a5f3d",
  "7d654f",
]);
const className = (o) => (o.material?.name || "").replace(/^(H_|S_|dressed:)/, "").replace(/_n$/, "");

// The connected pieces of a dressed model's cut-outs and trees: {mesh, triangles (their places in the index), box, points}. A
// piece is what shares corners (to 5 cm).
export function pieces(root, test) {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert(),
    m = new THREE.Matrix4(),
    colour = new THREE.Color(),
    out = [];
  root.traverse((o) => {
    const g = o.isMesh && o.geometry;
    if (!g?.index) return;
    const cls = className(o),
      p = g.attributes.position,
      col = g.attributes.color,
      index = g.index.array;
    m.multiplyMatrices(toRoot, o.matrixWorld);
    const at = new Map(),
      parent = [],
      found = [];
    const find = (a) => {
      while (parent[a] !== a) a = parent[a] = parent[parent[a]];
      return a;
    };
    for (let t = 0; t + 2 < index.length; t += 3) {
      if (index[t] === index[t + 1] && index[t] === index[t + 2]) continue;
      let hex = "";
      if (col) hex = colour.setRGB(col.getX(index[t]), col.getY(index[t]), col.getZ(index[t])).getHexString();
      if (!test(cls, hex)) continue;
      const points = [0, 1, 2].map((k) =>
          V()
            .fromBufferAttribute(p, index[t + k])
            .applyMatrix4(m),
        ),
        i = found.length;
      found.push({ t, points, hex });
      parent.push(i);
      for (const q of points) {
        const key = Math.round(q.x * 20) + "," + Math.round(q.y * 20) + "," + Math.round(q.z * 20);
        if (at.has(key)) parent[find(i)] = find(at.get(key));
        else at.set(key, i);
      }
    }
    const whole = new Map();
    found.forEach((f, i) => {
      const r = find(i);
      let piece = whole.get(r);
      if (!piece) {
        piece = { mesh: o, cls, hex: f.hex, triangles: [], points: [], box: new THREE.Box3() };
        whole.set(r, piece);
        out.push(piece);
      }
      piece.triangles.push(f.t);
      for (const q of f.points) {
        piece.points.push(q);
        piece.box.expandByPoint(q);
      }
    });
  });
  return out;
}

const loose = (cls, hex) => cls === "cut" || TRUNKS.has(hex);
// What of a dressed model's cut-outs and trees holds on to nothing: a palm trunk with no crown at its top, and every frond card,
// boot or coconut that no chain of touching pieces brings down to the ground, a wall or a roof. (The old planting is taken out
// triangle by triangle; a crown reaching over a wall left its inner half in the air, 27 December 2026.)
export function adrift(root) {
  const all = pieces(root, loose),
    key = (x, y, z) => Math.floor(x / 0.22) + "," + Math.floor(y / 0.22) + "," + Math.floor(z / 0.22),
    hold = new Map(),
    cells = new Map();
  // (everything else high enough to hold something up: walls, rocks, roofs, posts)
  for (const piece of pieces(root, (cls, hex) => !loose(cls, hex)))
    for (const q of piece.points) if (q.y > 0.5) hold.set(key(q.x, q.y, q.z), true);
  for (const piece of all)
    for (const q of piece.points) {
      const k = key(q.x, q.y, q.z);
      if (!cells.has(k)) cells.set(k, new Set());
      cells.get(k).add(piece);
    }
  const around = (q, visit) => {
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (let c = -1; c <= 1; c++)
          if (visit(key(q.x + a * 0.22, q.y + b * 0.22, q.z + c * 0.22))) return true;
    return false;
  };
  // a palm's trunk with nothing on it goes first, so its boot and coconuts go with it
  const bare = new Set();
  for (const piece of all) {
    const s = piece.box.getSize(V());
    if (!TRUNKS.has(piece.hex) || piece.triangles.length < 30 || s.y < 3 || Math.max(s.x, s.z) > s.y)
      continue;
    const tip = piece.points.reduce((a, q) => (q.y > a.y ? q : a));
    const crowned = around(tip, (k) => [...(cells.get(k) || [])].some((other) => other.cls === "cut"));
    if (!crowned) bare.add(piece);
  }
  const held = new Set(),
    queue = [];
  for (const piece of all)
    if (
      !bare.has(piece) &&
      (piece.box.min.y < 1.2 || piece.points.some((q) => around(q, (k) => hold.has(k))))
    ) {
      held.add(piece);
      if (piece.cls !== "cut") queue.push(piece);
    }
  while (queue.length)
    for (const q of queue.pop().points)
      around(q, (k) => {
        for (const other of cells.get(k) || [])
          if (!held.has(other) && !bare.has(other)) {
            held.add(other);
            // (a frond holds nothing up: two crowns crossing would keep each other in the air)
            if (other.cls !== "cut") queue.push(other);
          }
        return false;
      });
  // (a single flat card, a liana or a tuft on a wall whose corners stand further apart than this looks, stays)
  return all.filter((piece) => !held.has(piece) && (piece.cls !== "cut" || piece.triangles.length > 2));
}

// Takes pieces (`pieces`, `adrift`) out of their shapes' indices.
export function drop(list) {
  const gone = new Map();
  for (const piece of list) {
    if (!gone.has(piece.mesh)) gone.set(piece.mesh, new Set());
    for (const t of piece.triangles) gone.get(piece.mesh).add(t);
  }
  for (const [mesh, set] of gone) {
    const index = mesh.geometry.index.array,
      keep = [];
    for (let t = 0; t + 2 < index.length; t += 3)
      if (!set.has(t)) keep.push(index[t], index[t + 1], index[t + 2]);
    mesh.geometry.setIndex(keep);
  }
}

// Takes the old planting out of a dressed venue's model: every triangle `test(cls, colour, x, y, z)` picks (the material's class,
// its vertex colour as "rrggbb", its middle in the game's frame) goes from the shape's index. Clones share their shape, so it is
// done once. Returns how many went.
export function uproot(root, test) {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert(),
    m = new THREE.Matrix4(),
    a = V(),
    b = V(),
    c = V(),
    colour = new THREE.Color();
  let gone = 0;
  root.traverse((o) => {
    const g = o.isMesh && o.geometry;
    if (!g?.index || g.userData.uprooted) return;
    g.userData.uprooted = true;
    const cls = (o.material?.name || "").replace(/^(H_|S_|dressed:)/, ""),
      p = g.attributes.position,
      col = g.attributes.color,
      index = g.index.array,
      keep = [];
    m.multiplyMatrices(toRoot, o.matrixWorld);
    for (let t = 0; t + 2 < index.length; t += 3) {
      a.fromBufferAttribute(p, index[t]).applyMatrix4(m);
      b.fromBufferAttribute(p, index[t + 1]).applyMatrix4(m);
      c.fromBufferAttribute(p, index[t + 2]).applyMatrix4(m);
      a.add(b).add(c).divideScalar(3);
      let hex = "";
      if (col) hex = colour.setRGB(col.getX(index[t]), col.getY(index[t]), col.getZ(index[t])).getHexString();
      if (test(cls, hex, a.x, a.y, a.z)) gone++;
      else keep.push(index[t], index[t + 1], index[t + 2]);
    }
    if (keep.length < index.length) g.setIndex(keep);
  });
  if (gone) drop(adrift(root));
  return gone;
}
