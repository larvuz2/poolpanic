// The hall behind the main menu, built (art pass, 26 December 2026). The painted far wall (assets/menu/hall-wall.webp) stays, as
// the creator likes it, and everything on it that the eye expects to stand out is now real: the windows are cut into the wall with
// deep reveals, moulded stone surrounds and thick sills, the brass door frame, the sign and the clock are moulded, the dado is
// bevelled tile by tile under two rails, and the bunting hangs off the wall and sways.
//
// The trick that keeps the painting's charm: the camera never moves, so every front face is placed where it projects exactly onto
// its own pixels of the painting and wears them. Only its sides, bevels and recesses are new. So all of it is given in the
// painting's pixels and a depth: `at(px, py, z)` is the point at depth z that the camera sees on that pixel, and `uvOf` reads the
// painting along the camera's ray. It is all one mesh and one material (a draw call), plus the door leaves.
import { THREE } from "./kit.mjs";

export const CAMERA = { x: 0, y: 2.6, z: 12.4 };
export const IMG = { w: 2048, h: 1152, floor: 1080 };
export const PX = 5.8 / IMG.h;
export const wx = (x) => (x - IMG.w / 2) * PX;
export const wy = (y) => (IMG.floor - y) * PX;
// The point at depth z that the camera sees on the painting's pixel (px, py).
export const at = (px, py, z = 0) => {
  const t = 1 - z / CAMERA.z;
  return [CAMERA.x + (wx(px) - CAMERA.x) * t, CAMERA.y + (wy(py) - CAMERA.y) * t, z];
};
// Where the camera's ray through a point meets the painting, as texture coordinates.
export const uvOf = ([x, y, z]) => {
  const t = CAMERA.z / (CAMERA.z - z),
    X = CAMERA.x + (x - CAMERA.x) * t,
    Y = CAMERA.y + (y - CAMERA.y) * t;
  return [(X / PX + IMG.w / 2) / IMG.w, 1 - (IMG.floor - Y / PX) / IMG.h];
};

// ---- the builder ------------------------------------------------------------------------------------------------------
// Triangles gathered for one mesh. `kind`: 0 wears the painting, lit; 1 its own colour, lit; 2 the painting as it is (sky,
// glass lit from behind); 3 the flat wall behind it all (the doorway is cut out of it). `col` tints a painted face and is the
// colour of a plain one. `gloss` gives the glazed faces their spark; `sway` and `phase` move the bunting.
export class Builder {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.col = [];
    this.kind = [];
    this.move = []; // (sway, phase, gloss)
  }
  tri(a, b, c, o = {}) {
    const u = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      v = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]),
      n = u.cross(v);
    if (n.lengthSq() < 1e-12) return;
    n.normalize();
    const color = o.color ?? WHITE;
    [a, b, c].forEach((p, i) => {
      this.pos.push(...p);
      this.nor.push(n.x, n.y, n.z);
      this.uv.push(...(o.uv ? o.uv[i] : uvOf(p)));
      this.col.push(color.r, color.g, color.b);
      this.kind.push(o.kind ?? 0);
      this.move.push(o.sway ? o.sway[i] : 0, o.phase ?? 0, o.gloss ?? 0);
    });
  }
  // a, b, c, d anticlockwise as seen from the front
  quad(a, b, c, d, o = {}) {
    const pick = (i, j, k) => ({
      ...o,
      uv: o.uv && [o.uv[i], o.uv[j], o.uv[k]],
      sway: o.sway && [o.sway[i], o.sway[j], o.sway[k]],
    });
    this.tri(a, b, c, pick(0, 1, 2));
    this.tri(a, c, d, pick(0, 2, 3));
  }
  // A slab standing out of the wall between two depths, given by its front face in the painting's pixels, with a chamfer of
  // `bevel` pixels round the front. `side` is the colour of what the painting never showed.
  slab(x0, y0, x1, y1, z0, z1, { bevel = 3, side, front = {}, gloss = 0 } = {}) {
    const chamfer = Math.min((z1 - z0) * 0.8, bevel * PX),
      outer = [at(x0, y1, z1), at(x1, y1, z1), at(x1, y0, z1), at(x0, y0, z1)].map(([x, y]) => [
        x,
        y,
        z1 - chamfer,
      ]),
      inner = [
        at(x0 + bevel, y1 - bevel, z1),
        at(x1 - bevel, y1 - bevel, z1),
        at(x1 - bevel, y0 + bevel, z1),
        at(x0 + bevel, y0 + bevel, z1),
      ];
    const face = { gloss, ...front };
    this.quad(...inner, face);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.quad(outer[i], outer[j], inner[j], inner[i], face);
      if (z1 - chamfer > z0 + 1e-4) {
        const a = outer[i],
          b = outer[j];
        this.quad([a[0], a[1], z0], [b[0], b[1], z0], b, a, side ? { kind: 1, color: side } : face);
      }
    }
  }
  // A moulding between two outlines of the same number of points (both anticlockwise, in pixels): a front with a rounded inner
  // and outer edge at depth z1, walls back to z0 on both sides.
  moulding(outer, inner, z0, z1, { side, bevel = 0.3, closed = false, gloss = 0, front = {} } = {}) {
    const n = outer.length,
      mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
      lift = Math.min(0.03, (z1 - z0) * 0.6);
    const face = { gloss, ...front };
    const rings = [
      outer.map((p) => at(p[0], p[1], z1 - lift)),
      outer.map((p, i) => at(...mix(p, inner[i], bevel), z1)),
      outer.map((p, i) => at(...mix(p, inner[i], 1 - bevel), z1)),
      inner.map((p) => at(p[0], p[1], z1 - lift)),
    ];
    const back = (p) => [p[0], p[1], z0],
      plain = side ? { kind: 1, color: side, gloss } : face;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const j = (i + 1) % n;
      for (let r = 0; r < 3; r++) this.quad(rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i], face);
      this.quad(back(rings[0][i]), back(rings[0][j]), rings[0][j], rings[0][i], plain);
      this.quad(rings[3][i], rings[3][j], back(rings[3][j]), back(rings[3][i]), plain);
    }
  }
  // A flat shape at one depth (a fan from its middle).
  fan(points, z, o = {}) {
    const mid = points.reduce((s, p) => [s[0] + p[0] / points.length, s[1] + p[1] / points.length], [0, 0]);
    for (let i = 0; i < points.length; i++) {
      const a = points[i],
        b = points[(i + 1) % points.length];
      this.tri(at(...mid, z), at(...a, z), at(...b, z), o);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry(),
      set = (name, data, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    set("position", this.pos, 3);
    set("normal", this.nor, 3);
    set("uv", this.uv, 2);
    set("aColor", this.col, 3);
    set("aKind", this.kind, 1);
    set("aMove", this.move, 3);
    return g;
  }
}
const WHITE = new THREE.Color(1, 1, 1);

// An arched opening in the painting's pixels, anticlockwise on screen from the bottom left: up the right side... the outline of a
// window, its springing line a radius below its apex.
const arch = ({ x0, x1, apex, bottom }, steps = 20) => {
  const r = (x1 - x0) / 2,
    cx = (x0 + x1) / 2,
    cy = apex + r,
    out = [
      [x0, bottom],
      [x1, bottom],
    ];
  for (let i = 0; i <= steps; i++) {
    const a = (Math.PI * i) / steps;
    out.push([cx + r * Math.cos(a), cy - r * Math.sin(a)]);
  }
  return out;
};

// ---- the windows, measured on the painting ------------------------------------------------------------------------------
export const WINDOW_PARTS = [
  {
    outer: { x0: 118, x1: 446, apex: 336, bottom: 894 },
    mid: { x0: 141, x1: 431, apex: 357, bottom: 882 },
    glass: { x0: 163, x1: 416, apex: 377, bottom: 866 },
    sill: [103, 890, 453, 916],
    bar: [290, 544],
  },
  {
    outer: { x0: 1628, x1: 1947, apex: 337, bottom: 896 },
    mid: { x0: 1645, x1: 1928, apex: 357, bottom: 884 },
    glass: { x0: 1659, x1: 1906, apex: 377, bottom: 866 },
    sill: [1620, 892, 1957, 917],
    bar: [1772, 545],
  },
  {
    outer: { x0: 837, x1: 1209, apex: 29, bottom: 405 },
    mid: { x0: 862, x1: 1187, apex: 55, bottom: 402 },
    glass: { x0: 884, x1: 1161, apex: 80, bottom: 400 },
    sill: [825, 401, 1219, 427],
    bar: [1022, 215],
  },
];

const color = (hex) => new THREE.Color(hex);

// The bunting's flags: where each one's top edge starts and ends, its point, and its colour.
const ORANGE = "#d26a3c",
  TEAL = "#1d625f",
  YELLOW = "#d6a94e";
export const FLAGS = [
  [68, 144, 133, 158, 89, 252, ORANGE],
  [173, 167, 240, 178, 195, 281, TEAL],
  [292, 186, 358, 195, 315, 298, YELLOW],
  [408, 201, 478, 209, 437, 313, TEAL],
  [526, 212, 590, 217, 552, 319, ORANGE],
  [641, 219, 709, 222, 672, 331, TEAL],
  [757, 223, 822, 225, 791, 335, YELLOW],
  [1224, 225, 1292, 223, 1258, 338, TEAL],
  [1337, 221, 1405, 217, 1378, 331, TEAL],
  [1455, 214, 1519, 210, 1493, 318, ORANGE],
  [1568, 204, 1637, 198, 1609, 309, TEAL],
  [1690, 193, 1754, 186, 1732, 297, YELLOW],
  [1806, 177, 1876, 166, 1857, 280, TEAL],
  [1913, 160, 1975, 146, 1958, 255, ORANGE],
];
export const STRINGS = [
  [
    [48, 144],
    [260, 183],
    [480, 208],
    [660, 222],
    [838, 229],
  ],
  [
    [1212, 229],
    [1390, 219],
    [1590, 203],
    [1780, 182],
    [1997, 145],
  ],
];

// What is the bunting, for the shader's wave: its phase starts here (ten whole turns, so its swaying is as it was).
const BUNTING = Math.PI * 20;
function bunting(b) {
  const Z = 0.14;
  for (const line of STRINGS) {
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, c] = [line[i], line[i + 1]];
      // (cut fine, so a click's wave bends the string and does not kink it)
      for (let k = 0; k < 14; k++) {
        const p = [a[0] + ((c[0] - a[0]) * k) / 14, a[1] + ((c[1] - a[1]) * k) / 14],
          q = [a[0] + ((c[0] - a[0]) * (k + 1)) / 14, a[1] + ((c[1] - a[1]) * (k + 1)) / 14];
        b.quad(
          at(p[0], p[1] + 2.4, Z),
          at(q[0], q[1] + 2.4, Z),
          at(q[0], q[1] - 2.4, Z),
          at(p[0], p[1] - 2.4, Z),
          { kind: 1, color: color("#8a6630"), phase: BUNTING },
        );
      }
    }
  }
  // the brass knobs the strings are tied to: little domes
  for (const [px, py] of [
    [48, 144],
    [1997, 145],
  ]) {
    const ring = (r, n = 12) =>
      Array.from({ length: n }, (_, i) => [
        px + r * Math.cos((i / n) * Math.PI * 2),
        py - r * Math.sin((i / n) * Math.PI * 2),
      ]);
    b.moulding(ring(14), ring(6), 0, 0.17, {
      closed: true,
      side: color("#8c6a2c"),
      gloss: 1,
      front: { kind: 1, color: color("#c89a44"), gloss: 1 },
    });
    b.fan(ring(6), 0.15, { kind: 1, color: color("#dcb45a"), gloss: 1 });
  }
  FLAGS.forEach(([ax, ay, bx, by, cx, cy, hex], n) => {
    const c = color(hex),
      phase = n * 1.7 + BUNTING,
      // the cloth at u across and t down: its top sags a little, its sides draw in, and it hangs in a soft double wave
      p = (u, t, lift = 0) => {
        const top = [ax + (bx - ax) * u, ay + (by - ay) * u + Math.sin(Math.PI * u) * 4.5 * (1 - t)],
          waist = Math.sin(Math.PI * t) * 3 * (u - 0.5);
        return at(
          top[0] + (cx - top[0]) * t - waist,
          top[1] + (cy - top[1]) * t,
          Z + 0.014 + Math.sin(u * 7 + n) * 0.006 * t + lift,
        );
      },
      sway = (t) => 0.02 * t * t,
      piece = (u0, u1, t0, t1, tint, lift = 0) =>
        b.quad(p(u0, t1, lift), p(u1, t1, lift), p(u1, t0, lift), p(u0, t0, lift), {
          kind: 1,
          color: tint.isColor ? tint : c.clone().multiplyScalar(tint),
          sway: [sway(t1), sway(t1), sway(t0), sway(t0)],
          phase,
        });
    const ROWS = 6,
      COLS = 4;
    for (let k = 0; k < ROWS; k++)
      for (let i = 0; i < COLS; i++)
        piece(
          i / COLS,
          (i + 1) / COLS,
          (k / ROWS) * 0.99,
          ((k + 1) / ROWS) * 0.99,
          1.04 - 0.16 * (k / ROWS) + Math.sin(((i + 0.5) / COLS) * 7 + n) * 0.05,
        );
    // the hem sewn over the string, its stitches, and a row of them down each side
    piece(0, 1, -0.045, 0.085, 0.82, 0.006);
    const thread = c.clone().lerp(color("#f4e6c4"), 0.6);
    for (let i = 0; i < 8; i++) piece(0.06 + i * 0.115, 0.12 + i * 0.115, 0.05, 0.068, thread, 0.009);
    for (let k = 0; k < 7; k++) {
      const t = 0.13 + k * 0.105;
      piece(0.08, 0.115, t, t + 0.055, thread, 0.006);
      piece(0.885, 0.92, t, t + 0.055, thread, 0.006);
    }
  });
}

function windows(b) {
  const stone = color("#a89b80"),
    reveal = color("#d9c39a");
  for (const w of WINDOW_PARTS) {
    const [o, m, g] = [arch(w.outer), arch(w.mid), arch(w.glass)];
    b.moulding(o, m, 0, 0.11, { side: stone, bevel: 0.28, closed: true });
    b.moulding(m, g, 0, 0.055, { side: reveal, bevel: 0.2, closed: true });
    // the reveal, deep into the wall, warm with the sunrise, and the sky and the town at the back of it
    for (let i = 0; i < g.length; i++) {
      const p = at(...g[i], 0.02),
        q = at(...g[(i + 1) % g.length], 0.02);
      b.quad(p, q, [q[0], q[1], -0.24], [p[0], p[1], -0.24], { kind: 1, color: reveal, gloss: 0.15 });
    }
    const { x0, x1, apex, bottom } = w.glass;
    b.quad(
      at(x0 - 14, bottom + 14, -0.24),
      at(x1 + 14, bottom + 14, -0.24),
      at(x1 + 14, apex - 14, -0.24),
      at(x0 - 14, apex - 14, -0.24),
      { kind: 2 },
    );
    // the glazing bars, standing in front of the sky
    const [bx, by] = w.bar;
    b.slab(bx - 8, apex, bx + 8, bottom, -0.2, -0.13, { bevel: 4, side: reveal });
    b.slab(x0, by - 8, x1, by + 8, -0.2, -0.125, { bevel: 4, side: reveal });
    // the sill, thick and rounded, on two courses
    const [sx0, sy0, sx1, sy1] = w.sill;
    b.slab(sx0, sy0, sx1, sy1, 0, 0.24, { bevel: 8, side: stone, gloss: 0.25 });
    b.slab(sx0 + 14, sy1 - 2, sx1 - 14, sy1 + 9, 0, 0.11, { bevel: 4, side: stone });
  }
}

// The doorway's frame in two steps, a ledge over it, and the sign.
function doorway(b) {
  const brass = color("#8d6b2e");
  const u = (x0, x1, top, bottom) => [
    [x1, bottom],
    [x1, top],
    [x0, top],
    [x0, bottom],
  ];
  b.moulding(u(756, 1289, 529, 1080), u(771, 1275, 545, 1080), 0, 0.15, {
    side: brass,
    bevel: 0.3,
    gloss: 1,
  });
  b.moulding(u(771, 1275, 545, 1080), u(786, 1260, 560, 1080), 0, 0.09, {
    side: brass,
    bevel: 0.3,
    gloss: 0.8,
  });
  b.slab(744, 519, 1301, 533, 0, 0.19, { bevel: 4, side: brass, gloss: 1 });
}
// The OPEN sign, a mesh of its own about the screw it hangs by (`pivot`, in the painting's pixels) so that it can swing
// (2 January 2027, menu-play.mjs); behind it the wall's shader shows plain tiles while it does (`uSignGone`).
export function signGeometry(pivot) {
  const b = new Builder();
  b.slab(920, 449, 1125, 505, 0, 0.07, { bevel: 7, side: color("#4a3c1e"), gloss: 0.6 });
  const g = b.geometry(),
    [x, y, z] = at(pivot[0], pivot[1], 0.07);
  g.translate(-x, -y, -z);
  return { geometry: g, position: [x, y, z] };
}

function clock(b) {
  const ring = (r, n = 40) =>
    Array.from({ length: n }, (_, i) => [
      1448 + r * Math.cos((i / n) * Math.PI * 2),
      545 - r * Math.sin((i / n) * Math.PI * 2),
    ]);
  b.moulding(ring(97), ring(82), 0, 0.14, {
    side: color("#8d6b2e"),
    bevel: 0.35,
    closed: true,
    gloss: 1,
  });
  b.fan(ring(84), 0.075, { gloss: 0.35 });
}

// The dado: each glazed tile bevelled where the painting has it, a skirting under them and two rails over them; and the ledge
// under the arched frieze at the top.
export const DADO = {
  rows: [827, 871, 916, 963, 1008, 1049],
  sides: [
    { x0: 0, x1: 754, phase: 21, pitch: 63.5 },
    { x0: 1291, x1: 2048, phase: 1327, pitch: 58.5 },
  ],
};
function dado(b) {
  const sills = WINDOW_PARTS.slice(0, 2).map((w) => w.sill);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const s of DADO.sides)
    for (let r = 0; r + 1 < DADO.rows.length; r++) {
      const y0 = DADO.rows[r],
        y1 = DADO.rows[r + 1],
        phase = s.phase + (r % 2 ? s.pitch / 2 : 0);
      for (let k = Math.floor((s.x0 - phase) / s.pitch); phase + k * s.pitch < s.x1; k++) {
        const x0 = Math.max(s.x0, phase + k * s.pitch),
          x1 = Math.min(s.x1, phase + (k + 1) * s.pitch);
        if (x1 - x0 < 8) continue;
        // (cut round the windows' frames and sills)
        let spans = [[x0, x1]];
        for (const [a, , c, d] of sills)
          if (y0 < d + 8)
            spans = spans.flatMap(([p, q]) =>
              [
                [p, Math.min(q, a + 12)],
                [Math.max(p, c - 6), q],
              ].filter(([m, n]) => n - m > 6),
            );
        for (const [p, q] of spans) {
          const v = 0.9 + random() * 0.2;
          b.slab(p + 1.2, y0 + 1.2, q - 1.2, y1 - 1.2, 0, 0.028, {
            bevel: 4.5,
            front: { color: new THREE.Color(v, v, v) },
            gloss: 0.7 + random() * 0.3,
          });
        }
      }
    }
  for (const [x0, x1] of [
    [0, 754],
    [1291, 2048],
  ])
    b.slab(x0, 1050, x1, 1081, 0, 0.06, { bevel: 5, side: color("#0d2a2a"), gloss: 0.4 });
  for (const [x0, x1] of [
    [0, 117],
    [446, 754],
    [1291, 1629],
    [1946, 2048],
  ]) {
    b.slab(x0, 754, x1, 767, 0, 0.05, { bevel: 4, side: color("#9b8c68"), gloss: 0.5 });
    b.slab(x0, 815, x1, 827, 0, 0.042, { bevel: 4, side: color("#9b8c68"), gloss: 0.5 });
  }
  for (const [x0, x1] of [
    [0, 838],
    [1208, 2048],
  ])
    b.slab(x0, 100, x1, 116, 0, 0.12, { bevel: 5, side: color("#173c3a"), gloss: 0.5 });
}

// Everything on the wall but the door leaves: one geometry. With the flat wall itself, holes cut where the windows are.
export function hallGeometry() {
  const b = new Builder();
  const shape = new THREE.Shape(
    [
      [0, IMG.h],
      [IMG.w, IMG.h],
      [IMG.w, 0],
      [0, 0],
    ].map(([x, y]) => new THREE.Vector2(wx(x), wy(y))),
  );
  for (const w of WINDOW_PARTS)
    shape.holes.push(new THREE.Path(arch(w.glass).map(([x, y]) => new THREE.Vector2(wx(x), wy(y)))));
  const flat = new THREE.ShapeGeometry(shape),
    p = flat.attributes.position,
    index = flat.index.array;
  for (let i = 0; i < index.length; i += 3)
    b.tri(...[0, 1, 2].map((k) => [p.getX(index[i + k]), p.getY(index[i + k]), 0]), { kind: 3 });
  flat.dispose();
  windows(b);
  doorway(b);
  clock(b);
  dado(b);
  bunting(b);
  return b.geometry();
}

// One door leaf, about its hinge: the painting on both faces, brass round its edges, and a raised bead round its glass.
export function leafGeometry(from, to, hinge, top, bottom, glass) {
  const b = new Builder(),
    brass = color("#9a7a3a"),
    z0 = -0.013,
    z1 = 0.037;
  const [a, c] = [at(from, bottom, z1), at(to, top, z1)],
    front = [a, [c[0], a[1], z1], c, [a[0], c[1], z1]],
    back = front.map(([x, y]) => [x, y, z0]),
    uvs = [
      [from, bottom],
      [to, bottom],
      [to, top],
      [from, top],
    ].map(([x, y]) => [x / IMG.w, 1 - y / IMG.h]);
  b.quad(...front, { uv: uvs });
  b.quad(back[1], back[0], back[3], back[2], { uv: [uvs[1], uvs[0], uvs[3], uvs[2]] });
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    b.quad(back[i], back[j], front[j], front[i], { kind: 1, color: brass, gloss: 1 });
  }
  const [gx0, gy0, gx1, gy1] = glass,
    rect = (d) => [
      [gx0 - d, gy1 + d],
      [gx1 + d, gy1 + d],
      [gx1 + d, gy0 - d],
      [gx0 - d, gy0 - d],
    ];
  b.moulding(rect(9), rect(0), z1 - 0.004, z1 + 0.032, {
    closed: true,
    side: brass,
    bevel: 0.3,
    gloss: 1,
  });
  // (the kick plate)
  b.slab(from + 12, gy1 + 16, to - 12, bottom - 10, z1 - 0.004, z1 + 0.016, {
    bevel: 5,
    side: brass,
    gloss: 1,
  });
  const g = b.geometry();
  g.translate(-wx(hinge), 0, 0);
  return g;
}

// ---- the shader ---------------------------------------------------------------------------------------------------------
// The painting as it is where it is bright (the windows, the doors' glow), shaded where it is not: warmer and brighter round the
// doors (more so as they open), dimmer high up and at the corners. The built faces are lit from above by the same morning, so a
// sill's top catches it and its underside is dark, and the glazed ones spark.
const VERTEX = /* glsl */ `
  attribute vec3 aColor;
  attribute float aKind;
  attribute vec3 aMove;
  uniform float uTime;
  uniform float uLeaf;
  uniform vec3 uWave; // a click's wave along the bunting: where it began (x), its age, its height (menu-play.mjs)
  varying vec2 vUv;
  varying vec3 vWorld;
  varying vec3 vNormal2;
  varying vec3 vColor;
  varying float vKind;
  varying float vGloss;
  void main() {
    vUv = uv;
    vColor = aColor;
    vKind = aKind;
    vGloss = aMove.z;
    vec4 w = modelMatrix * vec4(position, 1.0);
    float s = aMove.x * sin(uTime * 1.25 + aMove.y + w.x * 0.9);
    w.z += abs(s) * 0.8 + s * 0.3;
    w.x += s * 0.6;
    if (uWave.z > 0.0 && aMove.y > 50.0) {
      float d = abs(w.x - uWave.x) - uWave.y * 2.6;
      // (held at the strings' ends)
      float pin = smoothstep(0.93, 1.5, abs(w.x)) * (1.0 - smoothstep(4.4, 4.92, abs(w.x)));
      float wave = uWave.z * exp(-d * d * 2.2) * sin(d * 4.2 - 1.2) * pin;
      w.y += wave;
      w.z += abs(wave) * 0.9;
    }
    vWorld = w.xyz;
    vNormal2 = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const FRAGMENT = /* glsl */ `
  uniform sampler2D map;
  uniform float uOpen;
  uniform float uDim;
  uniform float uLeaf; // 0: the wall, with the doorway cut out; 1: a door leaf, its glass frosted
  uniform sampler2D tMask; // the guests from the camera, black on white
  uniform mat4 uMaskView; // the camera that drew it
  uniform vec2 uMaskTexel;
  uniform float uMasked; // 0 until there are guests to draw
  uniform float uTime;
  uniform float uSignGone; // 1 while the OPEN sign hangs from one screw: the wall behind it is plain tile
  varying vec2 vUv;
  varying vec3 vWorld;
  varying vec3 vNormal2;
  varying vec3 vColor;
  varying float vKind;
  varying float vGloss;
  float box(vec2 p, vec4 r, float soft) {
    vec2 a = smoothstep(r.xy, r.xy + soft, p) * (1.0 - smoothstep(r.zw - soft, r.zw, p));
    return a.x * a.y;
  }
  // the soft shadow under something that stands out from the wall: (x0, x1, its underside's height) in metres
  float under(float x0, float x1, float y, float reach) {
    float below = y - vWorld.y;
    float a = smoothstep(-0.02, 0.02, below) * (1.0 - smoothstep(reach * 0.35, reach, below));
    return a * smoothstep(x0 - 0.05, x0 + 0.08, vWorld.x) * (1.0 - smoothstep(x1 - 0.08, x1 + 0.05, vWorld.x));
  }
  void main() {
    vec2 px = vec2(vUv.x * 2048.0, (1.0 - vUv.y) * 1152.0);
    if (vKind > 2.5 && uLeaf < 0.5 && px.x > 786.0 && px.x < 1260.0 && px.y > 560.0 && px.y < 1080.0) discard;
    bool plain = vKind > 0.5 && vKind < 1.5;
    // (the painted sign, taken off the flat wall: the tiles four along to the left of it)
    float gone = vKind > 2.5 ? uSignGone * step(916.0, px.x) * step(px.x, 1130.0) * step(442.0, px.y) * step(px.y, 512.0) : 0.0;
    vec2 uv = vUv - vec2(gone * 232.0 / 2048.0, 0.0);
    vec3 painted = texture2D(map, uv).rgb;
    // (the painted tile joints and mouldings a touch crisper)
    painted = max(painted + (painted - texture2D(map, uv, 2.5).rgb) * 0.45, 0.0);
    vec3 tex = plain ? vColor : painted * vColor;
    float lum = dot(tex, vec3(0.299, 0.587, 0.114));
    float side = pow(clamp(abs(vWorld.x) / 5.4, 0.0, 1.0), 1.8);
    float high = clamp((vWorld.y - 3.0) / 2.6, 0.0, 1.0);
    float shade = 1.18 - 0.42 * side - 0.24 * high;
    vec2 d = vec2(vWorld.x / 2.6, (vWorld.y - 1.2) / 2.2);
    float halo = exp(-dot(d, d));
    shade += halo * (0.16 + 0.4 * uOpen);
    // the windows' own glow on the wall round them
    vec2 wl = vec2(abs(vWorld.x) - 3.75, (vWorld.y - 2.2) * 0.62);
    float glow = exp(-dot(wl, wl) * 1.6);
    shade += glow * 0.16;
    // the relief: light from above and a little from the front
    vec3 n = normalize(vNormal2);
    if (dot(n, cameraPosition - vWorld) < 0.0) n = -n;
    vec3 sun = normalize(vec3(-0.18, 0.78, 0.6));
    float relief = clamp(1.0 + 1.05 * (dot(n, sun) - 0.6), 0.34, 1.75);
    shade *= relief;
    // contact with the floor, and under the sills, the ledge and the sign
    float ao = mix(0.55, 1.0, smoothstep(0.0, 0.42, vWorld.y));
    if (vWorld.z < 0.03) {
      ao *= 1.0 - 0.42 * max(max(under(-4.64, -2.87, 0.83, 0.34), under(3.0, 4.69, 0.83, 0.34)), under(-1.0, 1.0, 3.29, 0.3));
      ao *= 1.0 - 0.3 * max(under(-1.44, 1.3, 2.75, 0.2), under(-0.52, 0.42, 2.9, 0.18) * (1.0 - uSignGone));
      vec2 c = vec2(vWorld.x - 2.17 + 0.05, vWorld.y - 2.7 + 0.11);
      ao *= 1.0 - 0.3 * (1.0 - smoothstep(0.4, 0.62, length(c)));
    }
    shade *= ao * uDim;
    vec3 warm = vec3(1.0, 0.84, 0.62);
    vec3 lit = tex * shade * mix(vec3(1.0), warm, clamp(halo * (0.45 + 0.35 * uOpen) + glow * 0.65 + 0.34, 0.0, 1.0));
    vec3 color = plain ? lit : mix(lit, tex * (0.94 + 0.18 * uOpen) * relief, smoothstep(0.62, 0.86, lum));
    if (vKind > 1.5 && vKind < 2.5) color = tex * (1.04 + 0.1 * uOpen) * uDim;
    // the glazed faces' spark, from the doors' light below and the windows
    if (vGloss > 0.0) {
      vec3 v = normalize(cameraPosition - vWorld);
      vec3 r = reflect(-v, n);
      float spark = pow(max(dot(r, normalize(vec3(-vWorld.x * 0.25, 0.65, 0.76))), 0.0), 24.0);
      spark += 0.5 * pow(max(dot(r, normalize(vec3(-vWorld.x * 0.5, -0.05, 0.86))), 0.0), 40.0);
      color += warm * spark * vGloss * (0.05 + 0.1 * halo + 0.06 * glow) * uDim;
    }
    if (uLeaf > 0.5 && vKind < 0.5) {
      // Frosted glass lit from behind by the morning: the mask read where this point of the glass is on the screen, blurred
      // over a ring of taps, dark where a guest stands. Its colours are the painting's: a warm cream, more orange low down,
      // and the shadows a deep brown.
      float glass = max(box(px, vec4(805.0, 580.0, 1002.0, 1030.0), 3.0), box(px, vec4(1042.0, 580.0, 1238.0, 1030.0), 3.0));
      if (glass > 0.0) {
        vec4 clip = uMaskView * vec4(vWorld, 1.0);
        vec2 suv = clip.xy / clip.w * 0.5 + 0.5;
        float m = 0.0;
        for (int i = 0; i < 12; i++) {
          float a = float(i) * 2.399963;
          float r = (0.35 + float(i) / 12.0) * 2.2;
          m += texture2D(tMask, suv + vec2(cos(a), sin(a)) * r * uMaskTexel).r;
        }
        m = mix(1.0, m / 12.0, uMasked * (1.0 - smoothstep(0.0, 0.3, uOpen)));
        float h = clamp((px.y - 580.0) / 450.0, 0.0, 1.0);
        vec3 light = mix(vec3(0.97, 0.88, 0.63), vec3(0.9, 0.62, 0.3), h);
        vec3 shadow = light * vec3(0.27, 0.19, 0.16);
        float grain = fract(sin(dot(floor(px * 1.5), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
        vec3 g = mix(shadow, light, smoothstep(0.18, 0.88, m)) * (1.0 + 0.05 * grain) * (1.0 + 0.1 * uOpen) * uDim;
        // (a slant of shine across the pane)
        g += vec3(0.07, 0.06, 0.045) * smoothstep(34.0, 0.0, abs(px.x + px.y * 0.42 - (px.x < 1023.0 ? 1245.0 : 1540.0)));
        color = mix(color, g, glass);
      }
    }
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;
export const hallMaterial = (uniforms, leaf) =>
  new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uLeaf: { value: leaf ? 1 : 0 } },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: THREE.DoubleSide,
  });
