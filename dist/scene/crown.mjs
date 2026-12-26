// The VIP's crown: a band of gold that rises to five points, a ball on each, a red velvet cap inside and round gems on the band. Two draws,
// their shapes shared by every VIP and made with the shift's warm-up (26 December 2026; a cylinder, five cones and a ball before: seven).
import { THREE } from "./kit.mjs";
import { mergeGeos, paint } from "./geom.mjs";

const POINTS = 5,
  R = 0.25, // the band's radius at its base, on a head of 0.34 (the group is scaled to the head: swimmer-models.mjs)
  THICK = 0.022,
  TIP = 0.25;
const FULL = Math.PI * 2;
const place = (geo, a, r, y, scale = 1) =>
  geo.scale(scale, scale, scale).translate(Math.sin(a) * r, y, Math.cos(a) * r);
const wide = (y) => R + y * 0.14; // (it opens a little toward the top)
// How high the band stands at an angle: a point at the front and four more, the valleys between them low.
function rise(a) {
  const f = (a / FULL) * POINTS;
  return 0.105 + (TIP - 0.105) * Math.pow(1 - Math.abs(f - Math.round(f)) * 2, 1.3);
}
function band() {
  const N = 80,
    at = [],
    normal = [],
    colour = [],
    index = [];
  // rows round it: up the outside, over the rim, down the inside (each face with corners of its own, so the rim stays crisp)
  const rows = [
    [0, 0, 1, 0, 0.86],
    [0, 1, 1, 0, 1.1],
    [0, 1, 0, 1, 1.2],
    [THICK, 1, 0, 1, 1.2],
    [THICK, 1, -1, 0, 0.8],
    [THICK, 0, -1, 0, 0.55],
  ];
  for (const [inside, top, out, up, shade] of rows)
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * FULL,
        y = top * rise(a),
        r = wide(y) - inside;
      at.push(Math.sin(a) * r, y, Math.cos(a) * r);
      normal.push(Math.sin(a) * out, up, Math.cos(a) * out);
      colour.push(shade, shade, shade * 0.96);
    }
  for (const row of [0, 2, 4])
    for (let i = 0; i < N; i++) {
      const p = row * (N + 1) + i,
        q = p + N + 1;
      index.push(p, p + 1, q, p + 1, q + 1, q);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  g.setIndex(index);
  return g;
}
function gold() {
  const parts = [band()];
  for (const [y, tube] of [
    [0.014, 0.02],
    [0.094, 0.009],
  ])
    parts.push(new THREE.TorusGeometry(wide(y) + 0.002, tube, 6, 40).rotateX(Math.PI / 2).translate(0, y, 0));
  for (let i = 0; i < POINTS; i++)
    parts.push(
      place(new THREE.SphereGeometry(0.034, 10, 7), (i / POINTS) * FULL, wide(TIP) - THICK / 2, TIP + 0.016),
    );
  return mergeGeos(parts, ["position", "normal", "color"]);
}
const GEMS = [0xe0263e, 0x2f8fe8, 0x20b07c, 0xe0263e, 0x8a4be0];
function trimmings() {
  const parts = [
    paint(
      new THREE.SphereGeometry(R - THICK, 20, 7, 0, FULL, 0, Math.PI / 2)
        .scale(1, 0.66, 1)
        .translate(0, 0.012, 0),
      (x, y) => new THREE.Color(0xa81432).multiplyScalar(0.55 + 3 * Math.max(0, y)),
    ),
  ];
  for (let i = 0; i < POINTS; i++) {
    const a = (i / POINTS) * FULL,
      half = a + FULL / POINTS / 2;
    parts.push(paint(place(new THREE.SphereGeometry(0.027, 10, 7), a, wide(0.054) - 0.004, 0.054), GEMS[i]));
    parts.push(
      paint(place(new THREE.SphereGeometry(0.016, 8, 6), half, wide(0.054) - 0.002, 0.054), 0xfff4e2),
    );
  }
  return mergeGeos(parts, ["position", "normal", "color"]);
}
// `y`: where its base is, in the swimmer's own measure. Worn a little to one side, as anybody who swims in a crown would.
export function vipCrown(w, y) {
  const crown = new THREE.Group(),
    worn = new THREE.Group();
  worn.position.y = y;
  worn.rotation.set(-0.05, 0, 0.08);
  crown.add(worn);
  w.mesh(
    w.geo("vip-crown", gold),
    w.mat(0xffc93c, { roughness: 0.26, metalness: 0.45, emissive: 0x5e3d00, vertexColors: true }),
    0,
    0,
    0,
    worn,
  );
  w.mesh(
    w.geo("vip-crown-gems", trimmings),
    w.mat(0xffffff, { roughness: 0.28, vertexColors: true }),
    0,
    0,
    0,
    worn,
  );
  return crown;
}
