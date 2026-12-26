// The plant room's things (the art pass, 26 December 2026): everything down there that is not the simulation's business. The plan
// (leak-plan.mjs) says where the coach can stand, the pole, the hammer and the crack; this file only dresses them. All the
// code-built shapes are merged into one mesh (the kit, leak-light.mjs), the models are one instanced mesh a part, the flood is the
// shared water (water.mjs) over a sunken floor, and the drips, steam, spray and lamp glows are three small shaders. Built with the
// venue, so nothing is made when a coach walks in.
import { THREE } from "./kit.mjs";
import { mergeGeometries } from "../assets/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "../assets/RoundedBoxGeometry.js";
import { createWater } from "./water.mjs";
import { propTemplate } from "./prop-models.mjs";
import { plantUniforms, kitMaterial, modelMaterial, WALL_LAMPS, KIND } from "./leak-light.mjs";
import {
  LEAK_BASE,
  ROOM,
  PLATFORMS,
  POLE,
  SPRAY,
  CRACK,
  UPPER_DOOR,
  LANDING,
  PLINTH,
  ISLAND,
  DRY,
  SHELL,
} from "../leak-plan.mjs";

const TANK = PLATFORMS.find((b) => b.kind === "tank");
// The room as drawn: a band beyond the plan's walls (`ROOM`, where the coach can go) on the far side, the right and the left past
// the stairs, full of machinery; the left wall at the stairs stays the plan's (the door is in it).
const VIS = { minX: -1, maxX: SHELL.farX, minZ: SHELL.leftZ, maxZ: SHELL.rightZ },
  STEP_X = SHELL.stairX;
const BENCH_TOP = 0.78; // (the workbench model's table, in front of its pegboard)
export const BENCH_BULB = [9.01, BENCH_TOP + 0.53, 1.07];
const SUNK = -0.34; // the floor under the flood (it comes up to 0 as the water drains: the coach stands on 0)
const WATER_Y = 0.065;

// Colours of the kit.
const YELLOW = 0xf0b21a,
  DARK = 0x20262a,
  IRON = 0x4a555c,
  RED = 0xb92a1c,
  ORANGE = 0xd06a14,
  COPPER = 0xb45f2a,
  BRASS = 0xc9a24a,
  TEAL = 0x2f6f74,
  SAGE = 0x567e5a,
  CONCRETE = 0x8e9295,
  WOOD = 0x8a5a2e;

// ---- the kit ------------------------------------------------------------------------------------------------------------------
const UP = new THREE.Vector3(0, 1, 0),
  _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _c = new THREE.Color();
function makeKit() {
  const parts = [],
    shapes = new Map();
  const shape = (key, make) => {
    if (!shapes.has(key)) shapes.set(key, make());
    return shapes.get(key);
  };
  const add = (geo, color, rough, kind, pos, quat = null, scale = null) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes))
      if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    _m.compose(new THREE.Vector3(...pos), quat || _q.identity(), scale || new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(_m);
    const n = g.attributes.position.count,
      col = new Float32Array(n * 3),
      surf = new Float32Array(n * 2);
    _c.set(color);
    for (let i = 0; i < n; i++) {
      col.set([_c.r, _c.g, _c.b], i * 3);
      surf.set([rough, kind], i * 2);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSurf", new THREE.BufferAttribute(surf, 2));
    parts.push(g);
  };
  const kit = {
    add,
    box(w, h, d, color, x, y, z, r = 0.04, kind = KIND.paint, rough = 0.5, ry = 0) {
      const R = Math.min(r, w / 2, h / 2, d / 2);
      const geo = shape(`b${w},${h},${d},${R}`, () =>
        R > 0 ? new RoundedBoxGeometry(w, h, d, 1, R) : new THREE.BoxGeometry(w, h, d),
      );
      add(geo, color, rough, kind, [x, y, z], new THREE.Quaternion().setFromAxisAngle(UP, ry));
    },
    cyl(r1, r2, h, color, x, y, z, kind = KIND.paint, rough = 0.4, seg = 14, rot = null) {
      const geo = shape(`c${r1},${r2},${h},${seg}`, () => new THREE.CylinderGeometry(r1, r2, h, seg));
      add(geo, color, rough, kind, [x, y, z], rot && new THREE.Quaternion().setFromEuler(_e.set(...rot)));
    },
    rod(a, b, r, color, kind = KIND.paint, rough = 0.35, seg = 10) {
      const va = new THREE.Vector3(...a),
        v = new THREE.Vector3(...b).sub(va),
        len = v.length();
      const geo = shape(
        `r${r},${len.toFixed(3)},${seg}`,
        () => new THREE.CylinderGeometry(r, r, len, seg, 1, true),
      );
      const mid = va.addScaledVector(v, 0.5);
      add(
        geo,
        color,
        rough,
        kind,
        [mid.x, mid.y, mid.z],
        new THREE.Quaternion().setFromUnitVectors(UP, v.normalize()),
      );
    },
    ball(r, color, x, y, z, kind = KIND.paint, rough = 0.35) {
      add(
        shape(`s${r}`, () => new THREE.SphereGeometry(r, 12, 8)),
        color,
        rough,
        kind,
        [x, y, z],
      );
    },
    torus(R, r, color, x, y, z, rot, kind = KIND.paint, rough = 0.35, seg = 18) {
      const geo = shape(`t${R},${r},${seg}`, () => new THREE.TorusGeometry(R, r, 6, seg));
      add(geo, color, rough, kind, [x, y, z], rot && new THREE.Quaternion().setFromEuler(_e.set(...rot)));
    },
    // a flange with its ring of bolts on a pipe running along `axis`
    flange(x, y, z, r, color, axis) {
      const rot = axis === "x" ? [0, 0, Math.PI / 2] : axis === "z" ? [Math.PI / 2, 0, 0] : [0, 0, 0];
      kit.cyl(r * 1.55, r * 1.55, r * 0.7, color, x, y, z, KIND.paint, 0.4, 14, rot);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2,
          u = Math.cos(a) * r * 1.28,
          v = Math.sin(a) * r * 1.28;
        const p = axis === "x" ? [x, y + u, z + v] : axis === "z" ? [x + u, y + v, z] : [x + u, y, z + v];
        kit.cyl(r * 0.16, r * 0.16, r * 1.0, IRON, p[0], p[1], p[2], KIND.steel, 0.3, 6, rot);
      }
    },
    // a red hand wheel facing along `axis`
    wheel(x, y, z, R, axis, color = RED) {
      const rot = axis === "x" ? [0, Math.PI / 2, 0] : axis === "y" ? [Math.PI / 2, 0, 0] : [0, 0, 0];
      kit.torus(R, R * 0.16, color, x, y, z, rot);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI,
          u = Math.cos(a) * R,
          v = Math.sin(a) * R;
        const d = axis === "x" ? [0, v, u] : axis === "y" ? [u, 0, v] : [u, v, 0];
        kit.rod([x - d[0], y - d[1], z - d[2]], [x + d[0], y + d[1], z + d[2]], R * 0.09, color);
      }
      kit.ball(R * 0.24, BRASS, x, y, z, KIND.steel, 0.25);
    },
    // a round brass gauge with its needle, looking along -x, or along +z or -z
    gauge(x, y, z, R, face, turn) {
      const nx = face === "x" ? -1 : 0,
        nz = face === "x" ? 0 : face === "+z" ? 1 : -1;
      const rot = face === "x" ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0];
      kit.cyl(R, R, 0.07, BRASS, x, y, z, KIND.steel, 0.25, 16, rot);
      kit.cyl(R * 0.8, R * 0.8, 0.02, 0xd8d2bd, x + nx * 0.04, y, z + nz * 0.04, KIND.paint, 0.2, 16, rot);
      const dx = Math.cos(turn) * R * 0.6,
        dy = Math.sin(turn) * R * 0.6;
      const tip = face === "x" ? [x + nx * 0.06, y + dy, z + dx] : [x + dx, y + dy, z + nz * 0.06];
      kit.rod([x + nx * 0.06, y, z + nz * 0.06], tip, R * 0.07, RED);
    },
    cable(points, r, color = 0x14181a) {
      const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
      add(new THREE.TubeGeometry(curve, points.length * 6, r, 5), color, 0.45, KIND.paint, [0, 0, 0]);
    },
    // a fat pipe through `points` with round elbows, flanges at its joints
    pipe(points, r, color, flanges = []) {
      for (let i = 0; i + 1 < points.length; i++)
        kit.rod(points[i], points[i + 1], r, color, KIND.paint, 0.32, 14);
      for (let i = 1; i + 1 < points.length; i++) kit.ball(r * 1.14, color, ...points[i]);
      for (const [x, y, z, axis] of flanges) kit.flange(x, y, z, r, color, axis);
    },
    mesh(material) {
      const geometry = mergeGeometries(parts);
      for (const g of parts) g.dispose();
      for (const g of shapes.values()) g.dispose();
      const m = new THREE.Mesh(geometry, material);
      m.receiveShadow = false;
      return m;
    },
  };
  return kit;
}

// ---- the room's shell and everything code-built in it ------------------------------------------------------------------------
function buildShell(kit) {
  const V = VIS,
    N = SHELL.nearX;
  const slab = (x0, x1, z0, z1, y, color, kind, rough) =>
    kit.box(x1 - x0, 0.1, z1 - z0, color, (x0 + x1) / 2, y - 0.05, (z0 + z1) / 2, 0, kind, rough);
  // the dry floor at the stairs' foot, and its step down into the flood
  slab(N, DRY.maxX, V.minZ, DRY.maxZ, 0, CONCRETE, KIND.concrete, 0.6);
  kit.box(
    DRY.maxX - N,
    0.34,
    0.12,
    0x5b5f62,
    (N + DRY.maxX) / 2,
    -0.17,
    DRY.maxZ - 0.06,
    0.02,
    KIND.concrete,
  );
  kit.box(
    0.12,
    0.34,
    DRY.maxZ - V.minZ,
    0x5b5f62,
    DRY.maxX - 0.06,
    -0.17,
    (V.minZ + DRY.maxZ) / 2,
    0.02,
    KIND.concrete,
  );
  // (a hazard strip along its edge: here the water starts)
  kit.box(DRY.maxX - 0.2, 0.012, 0.16, 0xffffff, DRY.maxX / 2, 0.004, DRY.maxZ - 0.14, 0, KIND.hazard);
  kit.box(
    0.16,
    0.012,
    DRY.maxZ - ROOM.minZ - 0.2,
    0xffffff,
    DRY.maxX - 0.14,
    0.004,
    (ROOM.minZ + DRY.maxZ) / 2,
    0,
    KIND.hazard,
  );
  // the walls: glazed tiles, dark at the top (the shader's), a plinth at the foot and a capping at the lit top
  const H = SHELL.tall;
  const wall = (len, x, z, ry) => {
    const g = new THREE.PlaneGeometry(len, H - SUNK);
    kit.add(
      g,
      0xffffff,
      0.3,
      KIND.tiles,
      [x, (H + SUNK) / 2, z],
      new THREE.Quaternion().setFromAxisAngle(UP, ry),
    );
    const nx = Math.sin(ry),
      nz = Math.cos(ry);
    kit.box(len, 0.14, 0.1, DARK, x + nx * 0.04, 4.75, z + nz * 0.04, 0.03, KIND.paint, 0.6, ry);
    g.dispose();
  };
  wall(V.maxZ - V.minZ, V.maxX, (V.minZ + V.maxZ) / 2, -Math.PI / 2);
  wall(V.maxX - N, (N + V.maxX) / 2, V.maxZ, Math.PI);
  wall(STEP_X - N, (N + STEP_X) / 2, ROOM.minZ, 0);
  wall(V.maxZ - V.minZ, N, (V.minZ + V.maxZ) / 2, Math.PI / 2);
  wall(V.maxX - STEP_X, (STEP_X + V.maxX) / 2, V.minZ, 0);
  wall(ROOM.minZ - V.minZ, STEP_X, (ROOM.minZ + V.minZ) / 2, -Math.PI / 2);
  // pilasters along the far wall and the right one, so no wall is one flat sheet
  for (const z of [-9, -4.4, 1.2, 6.4])
    kit.box(0.3, 4.75, 0.55, 0x39524c, V.maxX - 0.13, 2.37, z, 0.06, KIND.concrete);
  for (const x of [2, 6.6, 13.4])
    kit.box(0.55, 4.75, 0.3, 0x39524c, x, 2.37, V.maxZ - 0.13, 0.06, KIND.concrete);
  for (const x of [11.8, 17.8])
    kit.box(0.55, 4.75, 0.3, 0x39524c, x, 2.37, V.minZ + 0.13, 0.06, KIND.concrete);
}

// Stairs, landing, the island and the plinth: thick concrete with a worn edge, painted where the coach stands.
function buildStands(kit) {
  for (const b of PLATFORMS) {
    if (!["step", "landing", "plinth", "island"].includes(b.kind)) continue;
    const w = b.maxX - b.minX,
      d = b.maxZ - b.minZ,
      cx = (b.minX + b.maxX) / 2,
      cz = (b.minZ + b.maxZ) / 2,
      flat = b.kind === "plinth" || b.kind === "island";
    // (a darker body under a paler top slab that stands a little proud: the edge reads from above and from the side)
    kit.box(
      w - 0.05,
      b.top - 0.07 - SUNK,
      d - 0.05,
      0x6a6f72,
      cx,
      (b.top - 0.07 + SUNK) / 2,
      cz,
      0.03,
      KIND.concrete,
    );
    kit.box(w, 0.09, d, flat ? 0xb6b4ac : 0x9d9e9b, cx, b.top - 0.045, cz, 0.03, KIND.concrete);
    const y = b.top + 0.001;
    if (b.kind === "step") {
      kit.box(0.09, 0.03, d - 0.02, 0xffffff, b.minX + 0.045, y - 0.008, cz, 0.008, KIND.hazard);
    } else if (flat) {
      for (const [x, z, sx, sz] of [
        [b.minX + 0.11, cz, 0.18, d - 0.04],
        [b.maxX - 0.11, cz, 0.18, d - 0.04],
        [cx, b.minZ + 0.11, w - 0.4, 0.18],
        [cx, b.maxZ - 0.11, w - 0.4, 0.18],
      ])
        kit.box(sx, 0.008, sz, 0xffffff, x, y, z, 0, KIND.hazard);
      // corner bolts and a band of iron round the foot
      for (const x of [b.minX + 0.12, b.maxX - 0.12])
        for (const z of [b.minZ + 0.12, b.maxZ - 0.12])
          kit.cyl(0.055, 0.055, 0.03, IRON, x, y + 0.012, z, KIND.steel);
      kit.box(w + 0.03, 0.07, d + 0.03, IRON, cx, 0.02, cz, 0.02, KIND.steel);
    }
  }
  // a floor drain on the plinth and one on the island
  for (const [x, z, top] of [
    [PLINTH.minX + 0.7, PLINTH.maxZ - 0.75, PLINTH.top],
    [ISLAND.minX + 0.65, ISLAND.maxZ - 0.6, ISLAND.top],
  ]) {
    kit.box(0.5, 0.012, 0.5, 0x15191b, x, top + 0.003, z, 0, KIND.paint, 0.6);
    for (let i = -2; i <= 2; i++)
      kit.box(0.46, 0.018, 0.035, IRON, x, top + 0.009, z + i * 0.095, 0.005, KIND.steel);
  }
}

function buildRails(kit) {
  const post = (x, y, z, h) => {
    kit.rod([x, y, z], [x, y + h, z], 0.04, YELLOW);
    kit.cyl(0.08, 0.09, 0.05, IRON, x, y + 0.025, z, KIND.steel);
    kit.ball(0.06, YELLOW, x, y + h, z);
  };
  // the stairs', on their open side
  const RZ = LANDING.maxZ - 0.05,
    T = LANDING.top;
  kit.rod([0.3, T + 1, RZ], [2.0, T + 1, RZ], 0.045, YELLOW);
  kit.rod([2.0, T + 1, RZ], [5.6, 1.2, RZ], 0.045, YELLOW);
  for (const [x, y] of [
    [0.3, T],
    [2.0, T],
    [3.8, 1.4],
    [5.5, 0.2],
  ])
    post(x, y, RZ, 1.0);
  // along the plan's walls, where the band begins: the edge of where the coach goes, plainly a barrier
  for (const [a, b] of [
    [
      [ROOM.maxX + 0.05, ROOM.minZ],
      [ROOM.maxX + 0.05, TANK.minZ - 0.2],
    ],
    [
      [STEP_X, ROOM.minZ - 0.05],
      [ROOM.maxX + 0.05, ROOM.minZ - 0.05],
    ],
    [
      [3, ROOM.maxZ + 0.05],
      [ROOM.maxX + 0.05, ROOM.maxZ + 0.05],
    ],
  ]) {
    kit.rod([a[0], 1.0, a[1]], [b[0], 1.0, b[1]], 0.045, YELLOW);
    kit.rod([a[0], 0.55, a[1]], [b[0], 0.55, b[1]], 0.03, YELLOW);
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.7);
    for (let k = 0; k <= n; k++)
      post(a[0] + ((b[0] - a[0]) * k) / n, SUNK, a[1] + ((b[1] - a[1]) * k) / n, 1.0 - SUNK);
  }
}

// The bar the coach swings on: the plan's place and reach, banded yellow and black, hung at its near end so it is plainly a bar.
function buildPole(kit) {
  const { y, z } = POLE,
    x0 = POLE.minX - 0.4;
  kit.rod([x0, y, z], [ROOM.maxX, y, z], 0.085, ORANGE, KIND.paint, 0.3, 14);
  for (let x = POLE.minX - 0.15; x < POLE.maxX; x += 0.44) {
    kit.cyl(0.097, 0.097, 0.2, 0xf6c21c, x, y, z, KIND.paint, 0.3, 14, [0, 0, Math.PI / 2]);
    kit.cyl(0.095, 0.095, 0.2, 0x17191c, x + 0.22, y, z, KIND.paint, 0.35, 14, [0, 0, Math.PI / 2]);
  }
  for (const x of [POLE.minX - 0.3, POLE.maxX + 0.1, 13]) kit.flange(x, y, z, 0.095, IRON, "x");
  kit.ball(0.11, IRON, x0, y, z, KIND.steel);
  for (const x of [POLE.minX - 0.3, POLE.maxX + 0.1]) {
    kit.rod([x, y, z], [x, ROOM.wall + 1, z], 0.016, 0x6c767c, KIND.steel);
    kit.torus(0.13, 0.03, IRON, x, y, z, [0, Math.PI / 2, 0], KIND.steel);
  }
}

function buildPipes(kit) {
  const far = VIS.maxX - 0.3,
    right = VIS.maxZ - 0.3,
    left = VIS.minZ + 0.3;
  // long runs under the capping of each wall, jointed
  for (const [y, r, c] of [
    [4.45, 0.2, TEAL],
    [3.98, 0.11, COPPER],
  ]) {
    const fl = [];
    for (let z = VIS.minZ + 2; z < VIS.maxZ - 1; z += 3.4) fl.push([far, y, z, "z"]);
    kit.pipe(
      [
        [far, y, VIS.minZ],
        [far, y, VIS.maxZ],
      ],
      r,
      c,
      fl,
    );
    const fr = [];
    for (let x = 4.5; x < far - 1; x += 3.6) fr.push([x, y, right, "x"]);
    kit.pipe(
      [
        [VIS.minX + 3, y, right],
        [far, y, right],
      ],
      r,
      c,
      fr,
    );
    kit.pipe(
      [
        [STEP_X, y, left],
        [far, y, left],
      ],
      r,
      c,
      [
        [9.5, y, left, "x"],
        [14, y, left, "x"],
      ],
    );
  }
  for (let z = VIS.minZ + 1; z < VIS.maxZ; z += 2.3)
    kit.box(0.34, 0.09, 0.16, DARK, VIS.maxX - 0.17, 4.2, z, 0.02);
  // drops into the tanks, each with its valve wheel
  for (const [x, z, top, y] of [
    [18.4, -8.6, 3.4, 4.45],
    [18.4, -5.8, 3.0, 4.45],
    [18.5, 0.0, 2.6, 4.45],
    [18.5, 2.4, 2.6, 4.45],
  ]) {
    kit.pipe(
      [
        [far, y, z],
        [x, y, z],
        [x, top - 0.1, z],
      ],
      0.13,
      COPPER,
      [[x, (y + top) / 2, z, "y"]],
    );
    kit.wheel(x - 0.3, (y + top) / 2 + 0.25, z, 0.2, "x");
    kit.rod([x - 0.3, (y + top) / 2 + 0.25, z], [x, (y + top) / 2 + 0.25, z], 0.035, IRON);
  }
  for (const [x, top] of [
    [5.4, 3.0],
    [2.6, 2.4],
    [8.2, 2.6],
    [14.6, 3.0],
  ]) {
    kit.pipe(
      [
        [x, 3.98, right],
        [x, 3.98, 9.4],
        [x, top - 0.1, 9.4],
      ],
      0.11,
      COPPER,
    );
  }
  // the leaking tank's own feed: a fat pipe from the wall into its top, its big wheel
  const tx = (TANK.minX + TANK.maxX) / 2,
    tz = (TANK.minZ + TANK.maxZ) / 2;
  kit.pipe(
    [
      [far, 5.15, tz + 0.5],
      [tx, 5.15, tz + 0.5],
      [tx, TANK.top - 0.3, tz + 0.5],
    ],
    0.17,
    TEAL,
    [[17.6, 5.15, tz + 0.5, "x"]],
  );
  // standing pipes in the flood, near the far wall (where the old posts stood)
  for (const [x, z] of [
    [12.6, -3.6],
    [12.4, 1.8],
  ]) {
    kit.rod([x, SUNK, z], [x, ROOM.wall + 1, z], 0.14, SAGE, KIND.paint, 0.35, 14);
    for (const y of [0.22, 2.2, 4.4]) kit.flange(x, y, z, 0.14, SAGE, "y");
    kit.wheel(x - 0.32, 1.35, z, 0.22, "x");
    kit.rod([x - 0.32, 1.35, z], [x, 1.35, z], 0.04, IRON);
  }
  // cables in loops along the walls
  for (const [at, from, to] of [
    [(t) => [VIS.maxX - 0.08, t], VIS.minZ + 0.4, VIS.maxZ - 0.6],
    [(t) => [t, VIS.maxZ - 0.08], 0.5, VIS.maxX - 1],
  ]) {
    const pts = [];
    for (let t = from, k = 0; t < to; t += 0.9, k++) {
      const [x, z] = at(t);
      pts.push([x, k % 2 ? 3.35 : 3.62, z]);
    }
    kit.cable(pts, 0.028);
    kit.cable(
      pts.map(([x, y, z]) => [x, y + 0.11 + (y > 3.5 ? 0 : 0.08), z]),
      0.02,
      0x7a1b12,
    );
  }
  // the gauge board on the left wall, and gauges and wheels round the machines
  kit.box(2.0, 1.25, 0.14, 0x33454c, 13.6, 2.75, VIS.minZ + 0.1, 0.05);
  for (let i = 0; i < 4; i++) {
    kit.gauge(12.9 + i * 0.47, 3.02, VIS.minZ + 0.2, 0.18, "+z", 0.5 + i * 0.8);
    kit.ball(0.055, i % 2 ? 0x2fd05a : 0xe0412f, 12.9 + i * 0.47, 2.5, VIS.minZ + 0.19, KIND.glow, 1.6);
  }
  for (const [x, z, k] of [
    [19.35, -7.2, 0.4],
    [19.35, -3.0, 2.0],
  ])
    kit.gauge(x - 0.02, 1.95, z + 1.45, 0.24, "x", k);
  for (const [x, k] of [
    [3.8, 1],
    [10.0, 2.4],
    [15.9, 0.2],
  ]) {
    kit.gauge(x, 2.0, VIS.maxZ - 0.12, 0.26, "-z", k);
    kit.wheel(x + 0.75, 1.9, VIS.maxZ - 0.3, 0.3, "z");
  }
}

// The caged lamps on the walls, the lamp on the workbench, the beacon's foot, the way back's lamp.
function buildLamps(kit) {
  for (const [x, y, z] of WALL_LAMPS) {
    const far = x > 19,
      s = Math.sign(z);
    // (the plate on the wall, the glass, the cage round it)
    const back = far ? [x + 0.18, y, z] : [x, y, z + s * 0.14];
    const glass = far ? [x + 0.03, y, z] : [x, y, z - s * 0.01];
    if (far) kit.box(0.1, 0.55, 0.42, DARK, ...back, 0.04);
    else kit.box(0.42, 0.55, 0.1, DARK, ...back, 0.04);
    kit.add(new THREE.CapsuleGeometry(0.13, 0.16, 3, 10), 0xffc267, 2.6, KIND.glow, glass);
    for (const dy of [-0.11, 0.05])
      kit.torus(0.155, 0.018, IRON, glass[0], y + dy, glass[2], [Math.PI / 2, 0, 0], KIND.steel);
    kit.torus(0.2, 0.022, IRON, glass[0], y - 0.01, glass[2], far ? [0, Math.PI / 2, 0] : null, KIND.steel);
    kit.cyl(0.17, 0.2, 0.09, IRON, glass[0], y + 0.24, glass[2], KIND.steel);
  }
  // the bench's lamp: a bent arm from the bench's end, its brass shade looking down on the tools
  const bx = 9.2,
    bz = 1.3,
    by = BENCH_TOP;
  kit.cyl(0.1, 0.12, 0.05, BRASS, bx, by + 0.025, bz, KIND.steel, 0.3);
  kit.rod([bx, by, bz], [bx + 0.14, by + 0.45, bz + 0.02], 0.025, BRASS, KIND.steel);
  kit.rod([bx + 0.14, by + 0.45, bz + 0.02], [bx - 0.12, by + 0.66, bz - 0.18], 0.025, BRASS, KIND.steel);
  kit.ball(0.045, DARK, bx + 0.14, by + 0.45, bz + 0.02);
  kit.cyl(0.07, 0.17, 0.17, 0xd9901c, bx - 0.17, by + 0.6, bz - 0.22, KIND.paint, 0.25, 16, [-0.3, 0, -0.35]);
  kit.ball(0.075, 0xffd890, bx - 0.19, by + 0.53, bz - 0.23, KIND.glow, 3.5);
  // the lamp over the way back up
  kit.box(0.5, 0.16, 0.16, DARK, UPPER_DOOR.x, LANDING.top + 2.5, ROOM.minZ + 0.09, 0.04);
  kit.ball(0.09, 0x8dffa0, UPPER_DOOR.x - 0.14, LANDING.top + 2.5, ROOM.minZ + 0.2, KIND.glow, 2.2);
  kit.ball(0.09, 0x8dffa0, UPPER_DOOR.x + 0.14, LANDING.top + 2.5, ROOM.minZ + 0.2, KIND.glow, 2.2);
  // the beacon on a bracket beside the crack (its dome is its own mesh: it pulses)
  kit.rod([14.95, 3.05, TANK.minZ + 0.1], [14.6, 3.05, TANK.minZ - 0.25], 0.035, IRON);
  kit.cyl(0.15, 0.17, 0.1, DARK, 14.6, 3.08, TANK.minZ - 0.25, KIND.paint, 0.5);
}

// Odds and ends: a ladder, a toolbox, coiled hose, buckets, puddle drains: where the coach never goes.
function buildClutter(kit) {
  for (const dz of [-0.28, 0.28])
    kit.rod([19.2, SUNK, -1.2 - 2.4 + dz], [19.45, 4.3, -1.2 - 2.4 + dz], 0.035, YELLOW);
  for (let i = 0; i < 12; i++) {
    const y = 0.3 + i * 0.34;
    kit.rod([19.2 + i * 0.0182, y, -3.88], [19.2 + i * 0.0182, y, -3.32], 0.024, YELLOW);
  }
  for (let i = 0; i < 3; i++)
    kit.torus(0.34 - i * 0.02, 0.045, 0x1f6b3a, 11.2, 1.55 + i * 0.05, VIS.maxZ - 0.2 - i * 0.05, null);
  kit.box(0.8, 0.12, 0.14, IRON, 11.2, 1.9, VIS.maxZ - 0.14, 0.03, KIND.steel);
  // a red extinguisher on the stairs' wall, a first aid box
  kit.cyl(0.13, 0.13, 0.55, RED, 4.6, 2.4, ROOM.minZ + 0.18, KIND.paint, 0.2, 14);
  kit.ball(0.13, RED, 4.6, 2.67, ROOM.minZ + 0.18);
  kit.cyl(0.05, 0.05, 0.14, DARK, 4.6, 2.84, ROOM.minZ + 0.18);
  kit.box(0.5, 0.4, 0.16, 0xd8d4c4, 3.4, 2.7, ROOM.minZ + 0.1, 0.05);
  kit.box(0.26, 0.08, 0.02, RED, 3.4, 2.7, ROOM.minZ + 0.19, 0);
  kit.box(0.08, 0.26, 0.02, RED, 3.4, 2.7, ROOM.minZ + 0.19, 0);
  // planks and a mop left on the dry floor's far end
  kit.box(1.5, 0.06, 0.24, WOOD, 8.4, 0.04, ROOM.minZ - 1.2, 0.02, KIND.wood, 0.7, 0.2);
  kit.box(1.4, 0.06, 0.24, WOOD, 8.5, 0.11, ROOM.minZ - 1.0, 0.02, KIND.wood, 0.7, -0.15);
  kit.cyl(0.24, 0.2, 0.34, 0xd9a514, 6.9, 0.17, ROOM.minZ - 1.4, KIND.paint, 0.4);
}

// ---- the models -------------------------------------------------------------------------------------------------------------
// What each kind of box in the plan is drawn as, and the machinery in the band: one instanced mesh for each model part. Each place
// is [x, y, z, w, h, d, turn]: the model fitted to w x h x d (its own frame), standing on y, centred, turned about y.
const PLATFORM_MODELS = {
  // (a big platform is a few of them side by side, `tile` by `tile`, and `stack` high: pallets as they are, not one stretched)
  pallet: { model: "leak-pallet", color: 0xb88a52, tile: 2, rough: 0.7 },
  pallets: { model: "leak-pallet", color: 0xb88a52, tile: 2, stack: 2, rough: 0.7 },
  crate: { model: "leak-crate", color: 0xa8743f, tile: 2, rough: 0.65 },
  bench: { model: "leak-workbench", color: 0x6e5a44, turn: -Math.PI / 2, rough: 0.5 },
  tank: { model: "leak-tank-leaking", color: 0x8fa4b0, round: true, turn: -Math.PI / 2 },
};
const SCENERY = {
  "leak-tank": {
    round: true,
    color: 0x9aaab4,
    at: [
      [18.4, -8.6, 2.2, 3.4, 2.2, 0],
      [18.4, -5.8, 2.0, 3.0, 2.0, 0.6],
      [18.4, -3.0, 2.2, 3.4, 2.2, 1.1],
      [18.6, 9.3, 1.8, 3.2, 1.8, 1.2],
      [5.4, 9.4, 2.0, 3.0, 2.0, 0.3],
      [14.6, 9.4, 1.8, 3.0, 1.8, 2.4],
      [10.4, -9.3, 1.8, 3.0, 1.8, 2.1],
      [15.2, -9.3, 2.0, 3.2, 2.0, 0.8],
    ],
  },
  "leak-boiler": {
    round: true,
    color: 0xb5463a,
    at: [
      [18.5, 0.0, 1.8, 2.6, 2.0, -Math.PI / 2],
      [18.5, 2.4, 1.8, 2.6, 2.0, -Math.PI / 2],
      [2.6, 9.4, 1.8, 2.4, 1.8, Math.PI],
      [8.2, 9.4, 1.8, 2.6, 1.8, Math.PI],
    ],
  },
  "leak-pump": {
    color: 0x3f6f9f,
    at: [
      [17.9, 4.2, 0.9, 1.0, 0.9, -Math.PI / 2],
      [17.9, 5.2, 0.9, 1.0, 0.9, -Math.PI / 2],
      [12.6, -9.2, 0.9, 1.0, 0.9, 0],
      [16.5, 9.2, 0.9, 1.0, 0.9, Math.PI],
    ],
  },
  "leak-barrel": {
    round: true,
    color: 0x2f6aa8,
    at: [
      [7.2, -8.8, 0.6, 0.95, 0.6, 0],
      [7.85, -9.3, 0.6, 0.95, 0.6, 1],
      [10.6, 8.9, 0.6, 0.95, 0.6, 0.4],
      [11.25, 9.4, 0.6, 0.95, 0.6, 1.3],
      [17.6, -1.4, 0.6, 0.95, 0.6, 0.9],
      [17.7, 7.4, 0.6, 0.95, 0.6, 0.2],
    ],
  },
  "leak-crate": {
    color: 0xa8743f,
    at: [
      [18.3, 6.4, 0.8, 0.8, 0.8, 0.2],
      [8.9, -9.5, 0.9, 0.9, 0.9, 0.5],
      [12.6, 9.6, 0.9, 0.9, 0.9, 0],
      [12.6, 9.6, 0.8, 0.8, 0.8, 0.4, 0.9],
      [6.9, 9.9, 0.8, 0.8, 0.8, 0.9],
      [16.9, -9.6, 0.9, 0.9, 0.9, 0.3],
    ],
  },
  "leak-pallet": {
    color: 0xb88a52,
    at: [
      [18.8, -1.4, 1.2, 0.14, 1.0, 0],
      [18.8, -1.4, 1.2, 0.14, 1.0, 0.1, 0.14],
    ],
  },
  "leak-valve": {
    color: 0xc23a2a,
    at: [
      [19.3, -5.8, 0.45, 0.45, 0.45, -Math.PI / 2, 3.4],
      [5.4, 10.3, 0.45, 0.45, 0.45, Math.PI, 3.1],
    ],
  },
};

function placements() {
  const by = new Map();
  const put = (name, spec, x, y, z, w, h, d, turn) => {
    if (!by.has(name)) by.set(name, { spec, list: [] });
    by.get(name).list.push([x, y, z, w, h, d, turn]);
  };
  for (const b of PLATFORMS) {
    const k = PLATFORM_MODELS[b.kind];
    if (!k) continue;
    const n = k.tile || 1,
      up = k.stack || 1,
      tw = (b.maxX - b.minX) / n,
      td = (b.maxZ - b.minZ) / n,
      th = b.top / up;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        for (let l = 0; l < up; l++) {
          const turn = (k.turn || 0) + (n > 1 ? ((i + j + l) % 2) * Math.PI : 0),
            quarter = Math.abs(Math.sin(turn)) > 0.5,
            w = tw - (n > 1 ? 0.04 : 0),
            d = td - (n > 1 ? 0.04 : 0);
          put(
            k.model,
            k,
            b.minX + tw * (i + 0.5),
            th * l,
            b.minZ + td * (j + 0.5),
            quarter ? d : w,
            th,
            quarter ? w : d,
            turn,
          );
        }
  }
  for (const [name, spec] of Object.entries(SCENERY))
    for (const [x, z, w, h, d, turn, y = 0] of spec.at) put(name, spec, x, y, z, w, h, d, turn);
  return by;
}
const _p = new THREE.Matrix4(),
  _size = new THREE.Vector3(),
  _mid = new THREE.Vector3();
function buildModels(w, live, U) {
  for (const [name, { spec, list }] of placements()) {
    const t = propTemplate(name),
      parts = [];
    if (t) {
      t.scene.updateMatrixWorld(true);
      t.box.getSize(_size);
      t.box.getCenter(_mid);
      t.scene.traverse((o) => o.isMesh && parts.push(o));
    }
    // (a model that is not in, ?nomodels or a check: a box or a drum in its place)
    const stand = spec.round ? new THREE.CylinderGeometry(0.5, 0.5, 1, 18) : new THREE.BoxGeometry(1, 1, 1);
    stand.translate(0, 0.5, 0);
    for (const part of parts.length ? parts : [null]) {
      const rough = spec.rough ?? 0.36;
      const source = part ? part.material : w.mat(spec.color);
      const mesh = new THREE.InstancedMesh(
        part ? part.geometry : stand,
        modelMaterial(source, U, rough),
        list.length,
      );
      list.forEach(([x, y, z, sx, sy, sz, turn], i) => {
        _p.compose(new THREE.Vector3(x, y, z), _q.setFromAxisAngle(UP, turn), new THREE.Vector3(1, 1, 1));
        if (part) {
          _m.makeScale(
            sx / Math.max(1e-3, _size.x),
            sy / Math.max(1e-3, _size.y),
            sz / Math.max(1e-3, _size.z),
          );
          _m.multiply(new THREE.Matrix4().makeTranslation(-_mid.x, -t.box.min.y, -_mid.z)).multiply(
            part.matrixWorld,
          );
        } else _m.makeScale(sx, sy, sz);
        mesh.setMatrixAt(i, _p.clone().multiply(_m));
      });
      mesh.castShadow = mesh.receiveShadow = false;
      mesh.computeBoundingSphere?.();
      live.add(mesh);
    }
    if (!t) continue;
    stand.dispose();
  }
  // the rubber duck, where nobody expects one
  const duck = propTemplate("duck");
  const float = new THREE.Group();
  float.name = "plant-duck";
  if (duck) {
    duck.scene.updateMatrixWorld(true);
    duck.box.getSize(_size);
    duck.box.getCenter(_mid);
    const k = 0.48 / Math.max(1e-3, _size.y);
    duck.scene.traverse((o) => {
      if (!o.isMesh) return;
      const skin = modelMaterial(o.material, U, 0.22);
      skin.color.setRGB(1.25, 1.35, 1.0);
      skin.emissive.setRGB(0.05, 0.035, 0);
      const m = new THREE.Mesh(o.geometry, skin);
      o.matrixWorld.decompose(m.position, m.quaternion, m.scale);
      const holder = new THREE.Group();
      holder.add(m);
      holder.scale.setScalar(k);
      holder.position.set(-_mid.x * k, -duck.box.min.y * k, -_mid.z * k);
      float.add(holder);
    });
  }
  float.position.set(8.7, 0, 4.1);
  live.add(float);
  return float;
}

// ---- the flood ----------------------------------------------------------------------------------------------------------------
const FLOOD_HEAD = `
uniform float uFloodK, uJet;
uniform vec4 uDry;`;
const vec = (x, y) => `vec2(${x.toFixed(2)}, ${y.toFixed(2)})`;
// The flood's own picture, in place of the pools' fine ripples (in this dim, shallow room their grain read as wet gravel, 26
// December 2026): a clear toy water drawn with a few big soft shapes. Deep teal; broad swells with a lit crescent on each; a few
// lines of the caustics' web; lighter in a halo round whatever stands in it, with a solid white rim there and a ripple leaving it;
// the lamps drawn down it in long soft streaks; rings and foam where the tank's jet lands; the dry floor left dry. Nothing fine:
// every picture is read at a soft level.
function floodDress(boxes, drums, lamps) {
  const box = boxes
    .map(([x0, x1, z0, z1]) => `d = min(d, floodBox(p, ${vec(x0, z0)}, ${vec(x1, z1)}));`)
    .concat(drums.map(([x, z, radius]) => `d = min(d, length(p - ${vec(x, z)}) - ${radius.toFixed(2)});`))
    .join("\n  ");
  const lamp = lamps
    .map(
      ([x, y, z, r, g, b]) =>
        `glow += vec3(${r}, ${g}, ${b}) * floodLamp(vec3(${(x + LEAK_BASE.x).toFixed(2)}, ${y.toFixed(2)}, ${(z + LEAK_BASE.z).toFixed(2)}), lampWob);`,
    )
    .join("\n  ");
  return `
// (metres to a box's side, below zero inside it)
float floodBox(vec2 p, vec2 from, vec2 to) {
  vec2 q = max(from - p, p - to);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
float floodLamp(vec3 at, vec2 wob) {
  vec3 m = vec3(at.x, 2.0 * vWorld.y - at.y, at.z);
  vec3 ray = normalize(vWorld - cameraPosition);
  vec3 to = normalize(m - cameraPosition);
  vec3 d = to - ray;
  // (stretched toward the eye into a long streak, bent by the swells)
  vec2 off = vec2(length(d.xz - ray.xz * dot(d.xz, ray.xz) / max(dot(ray.xz, ray.xz), 1e-4)), d.y) + wob;
  return exp(-(off.x * off.x * 600.0 + off.y * off.y * 45.0));
}
void waterDress(inout vec3 col, inout float foam, inout float alpha, float down, float edge) {
  vec2 p = vLocal;
  if (p.x < uDry.x && p.y < uDry.y) discard;
  float t = uTime;
  float d = min(min(${VIS.maxX.toFixed(2)} - p.x, p.y - (${VIS.minZ.toFixed(2)})), ${VIS.maxZ.toFixed(2)} - p.y);
  ${box}
  d = min(d, length(max(p - uDry.xy, 0.0)));
  // two broad swells drifting across each other, their height and their lean from the slopes' picture, read soft
  vec2 s1 = textureLod(tSurface, p / 6.4 + vec2(0.017, 0.009) * t, 2.6).rg - 0.5;
  vec2 s2 = textureLod(tSurface, mat2(0.6, 0.8, -0.8, 0.6) * p / 4.3 - vec2(0.021, -0.012) * t, 2.6).rg - 0.5;
  float h = s1.x + s2.y;
  vec2 lean = s1 + s2;
  // the wobble every drawn line shares
  float wob = 0.022 * sin(p.x * 4.1 + t * 1.9) * sin(p.y * 3.7 - t * 1.5) + 0.05 * (s2.x + s1.y);
  col = toLinear(vec3(0.02, 0.23, 0.29));
  col = mix(col, toLinear(vec3(0.008, 0.14, 0.22)), smoothstep(0.0, 0.3, -h));
  col = mix(col, toLinear(vec3(0.035, 0.31, 0.36)), smoothstep(0.02, 0.32, h));
  // shallower-looking round what stands in it, so that each dry spot sits in its own pale ring
  float near = 1.0 - smoothstep(0.05, 0.75, max(d, 0.0) + wob);
  col = mix(col, toLinear(vec3(0.06, 0.43, 0.45)), near * 0.7);
  // the lit crescent along each swell's shoulder
  float cres = 1.0 - smoothstep(0.008, 0.035, abs(h - 0.25));
  col = mix(col, toLinear(vec3(0.24, 0.62, 0.66)), cres * 0.55);
  // a few lines of the web of light, gathered in patches
  vec2 bend = lean * 0.2;
  float web = textureLod(tCaustic, p / 5.0 + bend + vec2(0.014, 0.01) * t, 1.0).g;
  float patches = smoothstep(-0.12, 0.2, textureLod(tSurface, p / 11.0 - 0.006 * t, 4.0).r - 0.5 + s2.x * 0.4);
  col += toLinear(vec3(0.3, 0.8, 0.74)) * smoothstep(0.3, 0.75, web) * (0.03 + 0.34 * patches + 0.16 * near);
  // the room, faintly and soft, more the flatter the eye looks along it
  vec3 V = normalize(cameraPosition - vWorld);
  if (uHasProbe > 0.5) {
    vec3 R = reflect(-V, normalize(vec3(lean.x * 0.5, 1.0, lean.y * 0.5)));
    col += min(textureCube(tProbe, R, 3.0).rgb, vec3(1.0)) * (0.03 + 0.4 * pow(1.0 - max(V.y, 0.0), 3.0));
  }
  // the lamps
  vec2 lampWob = lean * vec2(0.05, 0.085);
  vec3 glow = vec3(0.0);
  ${lamp}
  col += glow * (0.22 + 0.26 * smoothstep(-0.06, 0.14, h));
  // rings spreading from drips and whatever falls in (the water's own field of them), drawn as light and shade
  float froth = 0.0;
  if (uHasRipple > 0.5) {
    vec3 ring = texture2D(tRipple, (p - uRect.xy) / uRect.zw).rgb;
    col = mix(col, toLinear(vec3(0.5, 0.84, 0.86)), smoothstep(0.004, 0.022, ring.r) * 0.6);
    col *= 1.0 - 0.3 * smoothstep(0.004, 0.022, -ring.r);
    froth = smoothstep(0.12, 0.5, ring.b) * 0.7;
  }
  // the clean rim of foam, and a ripple that leaves it and fades
  float e = d + wob;
  // (foam, not a drawn border: its width wanders from a little to a hand's, with a few gaps, and it shifts; a band, never a slab
  // of white under a tank on its legs or between a pallet's slats)
  vec2 lap = textureLod(tSurface, p / 2.6 + vec2(0.031, -0.022) * t, 1.0).rg - 0.5;
  float reach = 0.045 + lap.x * 0.14;
  float rim = (1.0 - smoothstep(reach - 0.012, reach + 0.018, e)) * smoothstep(-0.11, -0.06, e);
  froth = max(froth, rim * smoothstep(-0.2, -0.08, lap.y));
  float go = fract(t * 0.42 + (s1.x + s1.y) * 0.6);
  froth = max(froth, (1.0 - smoothstep(0.01, 0.028, abs(e - 0.1 - go * 0.24 + lap.x * 0.1))) * (1.0 - go) * 0.75);
  // where the jet lands: a boil of foam, and rings running out from it
  if (uJet > 0.5) {
    float r = length(p - ${vec(SPRAY.x, SPRAY.z)}) + wob * 1.6;
    froth = max(froth, 1.0 - smoothstep(0.24, 0.5, r + 0.09 * sin(t * 11.0 + p.x * 9.0) * sin(t * 9.0 + p.y * 8.0)));
    for (int i = 0; i < 3; i++) {
      float f = fract(t * 0.75 + float(i) / 3.0);
      froth = max(froth, (1.0 - smoothstep(0.02, 0.06, abs(r - 0.4 - f * 1.3))) * (1.0 - f));
    }
  }
  foam = froth;
  alpha = 0.97 * uFloodK;
}`;
}
function buildFlood(w, live, probe) {
  const x0 = SHELL.nearX,
    x1 = VIS.maxX,
    z0 = VIS.minZ,
    z1 = VIS.maxZ;
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  geo.rotateX(-Math.PI / 2);
  geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const boxes = [
    ...[ISLAND, PLINTH, ...PLATFORMS.filter((b) => ["pallet", "pallets", "crate"].includes(b.kind))].map(
      (b) => [b.minX, b.maxX, b.minZ, b.maxZ],
    ),
    // (the boilers and the crates of the band stand square in it, as wide as their models)
    ...["leak-boiler", "leak-crate", "leak-pump"].flatMap((name) =>
      SCENERY[name].at
        .filter((m) => !m[6])
        .map(([x, z, wide, , deep, turn]) => {
          const c = Math.abs(Math.cos(turn)),
            n = Math.abs(Math.sin(turn)),
            hx = (c * wide + n * deep) * 0.47,
            hz = (n * wide + c * deep) * 0.47;
          return [x - hx, x + hx, z - hz, z + hz];
        }),
    ),
    [12.46, 12.74, -3.74, -3.46],
    [12.26, 12.54, 1.66, 1.94],
  ];
  const lamps = [
    ...WALL_LAMPS.filter((_, i) => i !== 1).map(([x, y, z]) => [x, y, z, 1.0, 0.55, 0.16]),
    [...BENCH_BULB, 1.0, 0.6, 0.2],
    [14.6, 3.2, TANK.minZ - 0.25, 1.0, 0.04, 0.02],
  ];
  const uniforms = {
    uFloodK: { value: 1 },
    uJet: { value: 1 },
    uDry: { value: new THREE.Vector4(DRY.maxX, DRY.maxZ, 0, 0) },
    ...probe,
  };
  // (the tanks and the barrels are round: [x, z, radius])
  const drums = [
    ...SCENERY["leak-tank"].at.map(([x, z, wide]) => [x, z, wide * 0.49]),
    ...SCENERY["leak-barrel"].at.map(([x, z, wide]) => [x, z, wide * 0.45]),
  ];
  const water = createWater(w, geo, "leak", {
    uniforms,
    fragmentHead: FLOOD_HEAD,
    dress: floodDress(boxes, drums, lamps),
    rect: [x0, z0, x1 - x0, z1 - z0],
    shallow: [0.08, 0.27, 0.3],
    deep: [0.055, 0.21, 0.26],
    sky: [0.1, 0.19, 0.24],
    glint: [1, 0.82, 0.55],
    bed: SUNK,
    level: WATER_Y,
  });
  water.name = "plant-flood";
  water.position.y = WATER_Y;
  water.material.depthWrite = false; // (the coach's ring on the flood shows through it)
  live.add(water);
  return water;
}

// ---- drips, steam, the lamps' halos -----------------------------------------------------------------------------------------
// One cloud of points for everything soft in the air: `kind` 0 a halo that stays, 1 a puff of steam rising, 2 a drop falling.
const AIR_VERTEX = `
uniform float uTime, uPx, uRed;
attribute vec4 what; // kind, size in metres, phase, height it travels
attribute vec3 tint;
varying vec4 vTint;
varying float vKind;
void main() {
  vec3 p = position;
  float k = what.x, a = 1.0, size = what.y;
  vKind = k;
  if (k > 1.5) {
    float t = fract(uTime * 0.55 + what.z);
    float fall = min(t / 0.6, 1.0);
    p.y -= what.w * fall * fall;
    a = step(t, 0.6) * 0.85;
  } else if (k > 0.5) {
    float t = fract(uTime * 0.16 + what.z);
    p.y += t * what.w;
    p.x += sin(t * 5.0 + what.z * 20.0) * 0.18;
    p.z += cos(t * 4.0 + what.z * 31.0) * 0.14;
    size *= 0.5 + t;
    if (what.w < 0.6) t = fract(uTime * 1.3 + what.z);
    a = sin(t * 3.14159) * (what.w < 0.6 ? 0.7 : 0.17);
    if (what.w < 0.6) p.y += t * 0.3;
  } else if (what.z > 0.5) a = uRed;
  vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = size * uPx / max(-mv.z, 0.3);
  vTint = vec4(tint, a);
}`;
const AIR_FRAGMENT = `
varying vec4 vTint;
varying float vKind;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d) * 2.0;
  float a;
  if (vKind > 1.5) a = 1.0 - smoothstep(0.5, 1.0, length(d * vec2(3.2, 1.3)) * 2.0);
  else if (vKind > 0.5) a = pow(max(1.0 - r, 0.0), 1.5);
  else a = pow(max(1.0 - r, 0.0), 2.6) * 0.55;
  gl_FragColor = vec4(vTint.rgb, a * vTint.a);
}`;
export const DRIPS = [
  [12.6, 4.3, -3.6],
  [8.4, 4.3, 10.3],
  [3.2, 2.75, -2.8],
  [17.2, 5.0, 6.3],
  [12.4, 4.2, 1.8],
];
function buildAir(live) {
  const points = [];
  const add = (x, y, z, kind, size, phase, travel, r, g, b) =>
    points.push([x, y, z, kind, size, phase, travel, r, g, b]);
  for (const [x, y, z] of WALL_LAMPS)
    add(x - (x > 19 ? 0.15 : 0), y, z - (x > 19 ? 0 : Math.sign(z) * 0.2), 0, 1.5, 0, 0, 1, 0.62, 0.22);
  add(...BENCH_BULB, 0, 0.9, 0, 0, 1, 0.66, 0.26);
  add(14.6, 3.2, TANK.minZ - 0.25, 0, 2.6, 1, 0, 1, 0.1, 0.05);
  add(CRACK.x - 0.12, 2.5, CRACK.z - 0.1, 0, 0.8, 1, 0, 1, 0.22, 0.05); // (the crack glows as it bursts: the job to do)
  add(UPPER_DOOR.x, LANDING.top + 2.5, ROOM.minZ + 0.25, 0, 1.0, 0, 0, 0.35, 1, 0.45);
  for (let i = 0; i < 40; i++) {
    const s = (i * 0.6180339) % 1,
      s2 = (i * 0.4142135) % 1;
    const [cx, cz, y] = [
      [SPRAY.x, SPRAY.z, 0.15],
      [14.7, 4.6, 2.6],
      [17.8, 1.2, 2.7],
      [2.6, 9.0, 2.5],
    ][i % 4];
    add(cx + (s - 0.5) * 0.7, y, cz + (s2 - 0.5) * 0.7, 1, 0.8 + s * 0.5, s2, 1.3, 0.62, 0.72, 0.8);
  }
  for (let i = 0; i < 26; i++) {
    const a = i * 2.399,
      r = 0.05 + 0.4 * Math.sqrt(i / 26),
      s = (i * 0.618) % 1;
    add(
      SPRAY.x + Math.cos(a) * r,
      0.08,
      SPRAY.z + Math.sin(a) * r,
      1,
      i % 3 ? 0.36 : 1.05,
      s,
      0.5,
      0.74,
      0.82,
      0.83,
    );
  }
  DRIPS.forEach(([x, y, z], i) => add(x, y, z, 2, 0.11, (i * 0.37) % 1, y - 0.08, 0.7, 0.92, 1));
  const geo = new THREE.BufferGeometry();
  const col = (from, n) =>
    new THREE.BufferAttribute(new Float32Array(points.flatMap((p) => p.slice(from, from + n))), n);
  geo.setAttribute("position", col(0, 3));
  geo.setAttribute("what", col(3, 4));
  geo.setAttribute("tint", col(7, 3));
  const u = { uTime: { value: 0 }, uPx: { value: 900 }, uRed: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: AIR_VERTEX,
    fragmentShader: AIR_FRAGMENT,
    transparent: true,
    depthWrite: false,
  });
  const cloud = new THREE.Points(geo, material);
  cloud.frustumCulled = false;
  cloud.renderOrder = 6;
  live.add(cloud);
  return u;
}
// The shaft of light from the door at the top of the stairs: three soft sheets slanting down.
function buildShaft(live) {
  const pos = [],
    uv = [];
  const top = LANDING.top + 2.3;
  for (const [dx, spread] of [
    [0, 1],
    [0.3, 0.7],
    [-0.25, 0.55],
  ]) {
    const a = [0.75 + dx, top, -7.85],
      b = [1.55 + dx, top, -7.85],
      c = [3.6 + dx + spread, 0.05, -5.6 + spread],
      d = [1.6 + dx - spread * 0.3, 0.05, -5.9 + spread * 0.4];
    for (const [p, t] of [
      [a, [0, 1]],
      [d, [0, 0]],
      [c, [1, 0]],
      [a, [0, 1]],
      [c, [1, 0]],
      [b, [1, 1]],
    ]) {
      pos.push(...p);
      uv.push(...t);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const m = new THREE.ShaderMaterial({
    vertexShader:
      "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vUv;
void main() {
  float a = smoothstep(0.0, 0.35, vUv.x) * smoothstep(0.0, 0.35, 1.0 - vUv.x) * smoothstep(0.0, 0.45, vUv.y);
  gl_FragColor = vec4(0.62, 0.78, 1.0, a * 0.13);
}`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const shaft = new THREE.Mesh(geo, m);
  shaft.renderOrder = 7;
  live.add(shaft);
}

// The room, dressed: `room` stands at the plan's place, `live` is its child that is never merged.
export function buildPlantArt(w, room, live) {
  const U = plantUniforms(w);
  const kit = makeKit();
  buildShell(kit);
  buildStands(kit);
  buildRails(kit);
  buildPole(kit);
  buildPipes(kit);
  buildLamps(kit);
  buildClutter(kit);
  // a kerb along the open side, so the floor does not end in a knife edge
  kit.box(
    0.3,
    0.4,
    VIS.maxZ - VIS.minZ,
    0x5b5f62,
    SHELL.nearX + 0.15,
    0.1,
    (VIS.minZ + VIS.maxZ) / 2,
    0.05,
    KIND.concrete,
  );
  const still = kit.mesh(kitMaterial(U));
  still.name = "plant-kit";
  live.add(still);
  // the floor under the flood, which comes up to where the coach stands as the water drains
  const low = makeKit();
  const bed = new THREE.PlaneGeometry(VIS.maxX - SHELL.nearX, VIS.maxZ - VIS.minZ);
  bed.rotateX(-Math.PI / 2);
  low.add(bed, 0x3b4b4c, 0.6, KIND.concrete, [(SHELL.nearX + VIS.maxX) / 2, 0, (VIS.minZ + VIS.maxZ) / 2]);
  bed.dispose();
  const floor = low.mesh(still.material);
  floor.name = "plant-floor";
  floor.position.y = SUNK;
  live.add(floor);
  const duck = buildModels(w, live, U);
  const probe = {
    tProbe: { value: null },
    uHasProbe: { value: 0 },
    uProbePos: { value: new THREE.Vector3(LEAK_BASE.x + 8, 1.4, LEAK_BASE.z) },
    uProbeMin: { value: new THREE.Vector3(LEAK_BASE.x + SHELL.nearX, -0.3, LEAK_BASE.z + VIS.minZ) },
    uProbeMax: { value: new THREE.Vector3(LEAK_BASE.x + VIS.maxX, SHELL.tall, LEAK_BASE.z + VIS.maxZ) },
  };
  const flood = buildFlood(w, live, probe);
  const air = buildAir(live);
  buildShaft(live);
  // the beacon's dome
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xff2a1a }),
  );
  beacon.position.set(14.6, 3.12, TANK.minZ - 0.25);
  live.add(beacon);
  return {
    U,
    floor,
    flood,
    air,
    beacon,
    duck,
    drip: 0,
    capture: (world, again = false) => capture(world, room, flood, probe, U, again),
  };
}

// The flood's mirror: the room seen once from its middle, at the shift's warm-up (with the room shown for it), kept and freed with
// the venue. None at Low: the water then mirrors its plain sky.
function capture(w, room, flood, probe, U, again) {
  const size = w.picture?.settings().probe;
  if (!size || (probe.tProbe.value && !again) || !w.renderer) return;
  const target = new THREE.WebGLCubeRenderTarget(128, {
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const camera = new THREE.CubeCamera(0.2, 40, target);
  camera.position.copy(probe.uProbePos.value);
  const owner = room.parent,
    was = [owner.visible, flood.visible];
  owner.visible = true;
  flood.visible = false;
  owner.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  camera.update(w.renderer, w.scene);
  [owner.visible, flood.visible] = was;
  probe.tProbe.value = target.texture;
  probe.uHasProbe.value = 1;
  U.tPlantProbe.value = target.texture;
  U.uPlantHasProbe.value = 1;
  w.waterTargets?.push(target);
}

const RED_ON = new THREE.Color(5, 0.25, 0.1),
  RED_OFF = new THREE.Color(0.35, 0.02, 0.01);
// Every frame a coach is down there: the flood's level and its rings, the coaches' shadows, the beacon, the duck. Nothing made.
export function syncPlantArt(w, art, sim, time, leaking, flood) {
  const U = art.U;
  U.uPlantTime.value = time;
  U.uPlantFlood.value = flood;
  const calm = !!w.reducedMotion?.matches;
  const red = leaking ? (calm ? 0.8 : 0.45 + 0.55 * Math.max(0, Math.sin(time * 4.5))) : 0;
  U.uPlantRed.value = red;
  art.air.uRed.value = red;
  art.air.uTime.value = time;
  art.air.uPx.value = w.renderer ? (w.renderer.domElement.height / 2) * 2.14 : 900; // (1 / tan(25°), the plant camera's)
  art.beacon.material.color.copy(RED_OFF).lerp(RED_ON, red);
  const coaches = U.uPlantCoach.value;
  for (let i = 0; i < coaches.length; i++) {
    const c = sim.coaches[i];
    if (c && c.below) coaches[i].set(c.x, c.z, (c.ground || 0) + (c.y || 0), 1);
    else coaches[i].w = 0;
  }
  art.floor.position.y = SUNK * flood - 0.002;
  const water = art.flood;
  water.visible = flood > 0.02;
  water.position.y = WATER_Y * flood + SUNK * 0.15 * (1 - flood);
  water.material.uniforms.uFloodK.value = Math.min(1, flood * 1.4);
  water.material.uniforms.uTime.value = time;
  water.material.uniforms.uJet.value = leaking ? 1 : 0;
  const duck = art.duck;
  duck.position.y =
    Math.max(art.floor.position.y, water.position.y - 0.1) + (calm ? 0 : Math.sin(time * 1.9) * 0.018);
  duck.rotation.y = -2.3 + Math.sin(time * 0.37) * 0.5;
  duck.rotation.z = calm ? 0 : Math.sin(time * 1.3) * 0.06;
  // rings: where the drops land, round the duck, and where the jet comes down
  const ripples = water.userData.ripples;
  if (!ripples || !water.visible) return;
  const rect = water.material.uniforms.uRect.value;
  const push = (x, z, r, h, foam) => ripples.push(x - rect.x, z - rect.y, r, h, foam);
  const beat = Math.floor(time * 3);
  if (beat !== art.drip) {
    art.drip = beat;
    const d = DRIPS[beat % DRIPS.length];
    push(d[0], d[2], 0.2, -0.06, 0.1);
    push(duck.position.x, duck.position.z, 0.3, -0.008, 0);
    if (leaking)
      push(SPRAY.x + ((beat * 0.37) % 0.6) - 0.3, SPRAY.z + ((beat * 0.61) % 0.6) - 0.3, 0.45, -0.07, 0.8);
  }
}
