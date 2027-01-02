// The Aquatic Centre's plant room, dressed (the art pass, 26 December 2026): the works under a competition pool: glazed teal
// and cream tiles, hazard paint, painted steel, orange and yellow pipes, caged lamps. It is also the default every room's dressing
// starts from (disco.mjs, senior.mjs: `{ ...AQUATIC, id, … }`). The hooks are written down at the top of scene/leak-art.mjs.
// Everything here reads the room's own plan (leak-plan.mjs), so a builder borrowed by another room builds in that room's places.
import { THREE } from "../kit.mjs";
import { KIND, HANGER } from "../leak-light.mjs";
import { ROOM, SHELL, LANDING, UPPER_DOOR } from "../../leak-plan.mjs";
import { VIS, SUNK, BENCH_TOP, STEP_X } from "../leak-room-frame.mjs";

const UP = new THREE.Vector3(0, 1, 0);

// The colours of everything code-built (vertex colours; the shader adds the grime, chips and tiles: leak-light.mjs).
const MACHINE = {
  YELLOW: 0xf0b21a,
  DARK: 0x20262a,
  IRON: 0x4a555c,
  RED: 0xb92a1c,
  ORANGE: 0xd06a14,
  COPPER: 0xb45f2a,
  BRASS: 0xc9a24a,
  TEAL: 0x2f6f74,
  SAGE: 0x567e5a,
  WOOD: 0x8a5a2e,
};
const COLOURS = {
  machine: MACHINE,
  floor: 0x8e9295, // the dry floor's concrete
  edge: 0x5b5f62, // its step down into the flood, and the kerb at the open side
  wall: 0xffffff, // (the tiles' own colours are the shader's: `tiles`)
  capping: MACHINE.DARK, // the rail along the top of the lit wall
  pilaster: 0x39524c,
  body: 0x6a6f72, // stairs, islands and plinth: their bodies,
  slab: 0xb6b4ac, // the paler top of an island or plinth,
  tread: 0x9d9e9b, // and of a stair
  iron: MACHINE.IRON,
  drain: 0x15191b,
  rail: MACHINE.YELLOW,
  pole: MACHINE.ORANGE,
  stripeA: 0xf6c21c,
  stripeB: 0x17191c,
  hanger: 0x6c767c,
  bed: 0x3b4b4c, // the floor under the flood
};

// [x, y, z] of the caged lamps on the walls (seen: `lamps` draws them).
const WALL_LAMPS = [
  [19.35, 3.1, -7.2],
  [19.35, 3.1, -1.4],
  [19.35, 3.1, 3.4],
  [19.35, 3.1, 8.2],
  [4.0, 3.1, 10.4],
  [11.6, 3.1, 10.4],
  [17.2, 3.1, 10.4],
  [9.0, 3.1, -10.4],
  [15.4, 3.1, -10.4],
];
// A caged lamp's light, set a little out from its wall: [x, y, z, reach, r, g, b].
export const wallLight = ([x, y, z]) => [
  x - (x > 19 ? 0.65 : 0),
  y,
  z - Math.sign(z) * (Math.abs(z) > 10 ? 0.65 : 0),
  4.6,
  3.4,
  1.85,
  0.62,
];
// The warm light that falls on the way (no lamp is drawn: it would stand in the camera's view).
const WAY_LIGHTS = [
  [1.6, 4.4, -7.0, 4.5, 0.9, 1.05, 1.25], // the door at the top of the stairs
  [5.0, 3.6, -6.0, 5.0, 1.05, 0.82, 0.55], // the dry floor before the pole
  [6.8, 3.8, 0.2, 5.2, 1.15, 0.88, 0.55], // the island
  [9.0, 1.9, 1.2, 2.4, 2.4, 1.5, 0.6], // the bench's own lamp
  [4.2, 3.6, 5.6, 5.0, 1.0, 0.8, 0.55], // the pallets
  [9.6, 3.6, 6.4, 4.5, 1.0, 0.8, 0.55], // the crate
  [13.4, 3.4, 5.0, 4.8, 1.25, 1.0, 0.75], // the plinth, and the crack
];

// ---- the room's shell and everything code-built in it ------------------------------------------------------------------------
function shell({ kit, plan, dress }) {
  const C = dress.colours,
    DRY = plan.dry,
    V = VIS,
    N = SHELL.nearX;
  const slab = (x0, x1, z0, z1, y, color, kind, rough) =>
    kit.box(x1 - x0, 0.1, z1 - z0, color, (x0 + x1) / 2, y - 0.05, (z0 + z1) / 2, 0, kind, rough);
  // the dry floor at the stairs' foot, and its step down into the flood
  slab(N, DRY.maxX, V.minZ, DRY.maxZ, 0, C.floor, KIND.concrete, 0.6);
  kit.box(DRY.maxX - N, 0.34, 0.12, C.edge, (N + DRY.maxX) / 2, -0.17, DRY.maxZ - 0.06, 0.02, KIND.concrete);
  kit.box(
    0.12,
    0.34,
    DRY.maxZ - V.minZ,
    C.edge,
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
      C.wall,
      0.3,
      KIND.tiles,
      [x, (H + SUNK) / 2, z],
      new THREE.Quaternion().setFromAxisAngle(UP, ry),
    );
    const nx = Math.sin(ry),
      nz = Math.cos(ry);
    kit.box(len, 0.14, 0.1, C.capping, x + nx * 0.04, 4.75, z + nz * 0.04, 0.03, KIND.paint, 0.6, ry);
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
    kit.box(0.3, 4.75, 0.55, C.pilaster, V.maxX - 0.13, 2.37, z, 0.06, KIND.concrete);
  for (const x of [2, 6.6, 13.4])
    kit.box(0.55, 4.75, 0.3, C.pilaster, x, 2.37, V.maxZ - 0.13, 0.06, KIND.concrete);
  for (const x of [11.8, 17.8])
    kit.box(0.55, 4.75, 0.3, C.pilaster, x, 2.37, V.minZ + 0.13, 0.06, KIND.concrete);
}

// Stairs, landing, the island and the plinth: thick concrete with a worn edge, painted where the coach stands.
function stands({ kit, plan, dress }) {
  const C = dress.colours;
  for (const b of plan.platforms) {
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
      C.body,
      cx,
      (b.top - 0.07 + SUNK) / 2,
      cz,
      0.03,
      KIND.concrete,
    );
    kit.box(w, 0.09, d, flat ? C.slab : C.tread, cx, b.top - 0.045, cz, 0.03, KIND.concrete);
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
          kit.cyl(0.055, 0.055, 0.03, C.iron, x, y + 0.012, z, KIND.steel);
      kit.box(w + 0.03, 0.07, d + 0.03, C.iron, cx, 0.02, cz, 0.02, KIND.steel);
    }
  }
  // a floor drain on the plinth and one on each island
  for (const b of plan.platforms) {
    if (b.kind !== "plinth" && b.kind !== "island") continue;
    const plinth = b.kind === "plinth",
      x = b.minX + (plinth ? 0.7 : 0.65),
      z = b.maxZ - (plinth ? 0.75 : 0.6),
      top = b.top;
    kit.box(0.5, 0.012, 0.5, C.drain, x, top + 0.003, z, 0, KIND.paint, 0.6);
    for (let i = -2; i <= 2; i++)
      kit.box(0.46, 0.018, 0.035, C.iron, x, top + 0.009, z + i * 0.095, 0.005, KIND.steel);
  }
}

function rails({ kit, tank, dress }) {
  const C = dress.colours;
  const post = (x, y, z, h) => {
    kit.rod([x, y, z], [x, y + h, z], 0.04, C.rail);
    kit.cyl(0.08, 0.09, 0.05, C.iron, x, y + 0.025, z, KIND.steel);
    kit.ball(0.06, C.rail, x, y + h, z);
  };
  // the stairs', on their open side
  const RZ = LANDING.maxZ - 0.05,
    T = LANDING.top;
  kit.rod([0.3, T + 1, RZ], [2.0, T + 1, RZ], 0.045, C.rail);
  kit.rod([2.0, T + 1, RZ], [5.6, 1.2, RZ], 0.045, C.rail);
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
      [ROOM.maxX + 0.05, tank.minZ - 0.2],
    ],
    // (past a tank that stands on the left, the far wall goes on)
    ...(ROOM.maxZ - tank.maxZ > 2
      ? [
          [
            [ROOM.maxX + 0.05, tank.maxZ + 0.2],
            [ROOM.maxX + 0.05, ROOM.maxZ],
          ],
        ]
      : []),
    [
      [STEP_X, ROOM.minZ - 0.05],
      [ROOM.maxX + 0.05, ROOM.minZ - 0.05],
    ],
    [
      [3, ROOM.maxZ + 0.05],
      [ROOM.maxX + 0.05, ROOM.maxZ + 0.05],
    ],
  ]) {
    kit.rod([a[0], 1.0, a[1]], [b[0], 1.0, b[1]], 0.045, C.rail);
    kit.rod([a[0], 0.55, a[1]], [b[0], 0.55, b[1]], 0.03, C.rail);
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.7);
    for (let k = 0; k <= n; k++)
      post(a[0] + ((b[0] - a[0]) * k) / n, SUNK, a[1] + ((b[1] - a[1]) * k) / n, 1.0 - SUNK);
  }
}

// The bars the coach swings on: the plan's places and reaches, banded, hung at their ends so each is plainly a bar.
function poles({ kit, plan, dress }) {
  const C = dress.colours;
  for (const pole of plan.poles) {
    const { y, z } = pole,
      x0 = pole.minX - 0.4;
    kit.rod([x0, y, z], [pole.to, y, z], 0.085, C.pole, KIND.paint, 0.3, 14);
    for (let x = pole.minX - 0.15; x < pole.maxX; x += 0.44) {
      kit.cyl(0.097, 0.097, 0.2, C.stripeA, x, y, z, KIND.paint, 0.3, 14, [0, 0, Math.PI / 2]);
      kit.cyl(0.095, 0.095, 0.2, C.stripeB, x + 0.22, y, z, KIND.paint, 0.35, 14, [0, 0, Math.PI / 2]);
    }
    for (const x of [pole.minX - 0.3, pole.maxX + 0.1, ...pole.joints])
      kit.flange(x, y, z, 0.095, C.iron, "x");
    kit.ball(0.11, C.iron, x0, y, z, KIND.steel);
    for (const x of [pole.minX - 0.3, pole.maxX + 0.1]) {
      kit.rod([x, y, z], [x, ROOM.wall + 1, z], HANGER.r, C.hanger, KIND.hanger);
      kit.torus(0.13, 0.03, C.iron, x, y, z, [0, Math.PI / 2, 0], KIND.steel);
    }
  }
}

function pipes({ kit, tank: TANK, dress }) {
  const { TEAL, COPPER, SAGE, DARK, IRON } = dress.colours.machine;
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
  for (const [x, z] of dress.posts) {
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
function lamps({ kit, plan, tank: TANK, dress }) {
  const { DARK, IRON, BRASS } = dress.colours.machine,
    bench = plan.bench,
    BEACON = [TANK.minX - 0.4, 3.05, TANK.minZ - 0.25];
  for (const [x, y, z] of dress.wallLamps) {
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
  const bx = bench.minX + 0.3,
    bz = bench.maxZ - 0.3,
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
  kit.rod([TANK.minX - 0.05, 3.05, TANK.minZ + 0.1], BEACON, 0.035, IRON);
  kit.cyl(0.15, 0.17, 0.1, DARK, BEACON[0], 3.08, BEACON[2], KIND.paint, 0.5);
}

// Odds and ends: a ladder, a toolbox, coiled hose, buckets, puddle drains: where the coach never goes.
function clutter({ kit, dress }) {
  const { YELLOW, IRON, RED, DARK, WOOD } = dress.colours.machine;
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

// The dressing itself.
export default {
  id: "aquatic",
  // Extra prop models (prop-models.mjs names) this room needs beyond leak-view.mjs's LEAK_MODELS.
  models: [],
  colours: COLOURS,
  // The glazed brick of the walls, as the shader draws it (linear colours).
  tiles: {
    dado: [0.028, 0.165, 0.135],
    cream: [0.3, 0.29, 0.22],
    rail: [0.3, 0.045, 0.025],
    grout: [0.055, 0.06, 0.05],
    stripeDark: [0.018, 0.018, 0.02],
    stripeLight: [0.72, 0.42, 0.015],
    scum: [0.02, 0.045, 0.025],
  },
  // The room's air: ambient light below and above, the key from the camera's side, the shaft from the stairs' door, the water's web
  // of light on what stands in it (linear colours).
  shade: {
    low: [0.11, 0.155, 0.2],
    high: [0.24, 0.3, 0.38],
    key: [0.42, 0.37, 0.32],
    shaft: [0.45, 0.66, 0.95],
    web: [0.22, 0.75, 0.8],
    rim: [0.05, 0.11, 0.17],
  },
  wallLamps: WALL_LAMPS,
  // Every light: [x, y, z, reach, r, g, b] in the room's frame.
  lights: () => [...WALL_LAMPS.map(wallLight), ...WAY_LIGHTS],
  // The standing pipes in the flood, [x, z] (they stand in the water: clear of every spot on the way).
  posts: [
    [12.6, -3.6],
    [12.4, 1.8],
  ],
  platforms: PLATFORM_MODELS,
  machines: SCENERY,
  duck: [8.7, 4.1],
  // Where drops fall from, [x, y, z].
  drips: [
    [12.6, 4.3, -3.6],
    [8.4, 4.3, 10.3],
    [3.2, 2.75, -2.8],
    [17.2, 5.0, 6.3],
    [12.4, 4.2, 1.8],
  ],
  // Where steam rises besides the spray's own, [x, z, y].
  puffs: (plan) => [
    [plan.spray.x, plan.spray.z, 0.15],
    [plan.tank.minX - 0.3, plan.tank.minZ, 2.6],
    [17.8, 1.2, 2.7],
    [2.6, 9.0, 2.5],
  ],
  // The flood: the water's settings (water.mjs, the look `look`), its drawn picture's colours (sRGB) and how much shows through.
  flood: {
    look: "leak",
    shallow: [0.08, 0.27, 0.3],
    deep: [0.055, 0.21, 0.26],
    sky: [0.1, 0.19, 0.24],
    glint: [1, 0.82, 0.55],
    base: [0.02, 0.23, 0.29],
    low: [0.008, 0.14, 0.22],
    high: [0.035, 0.31, 0.36],
    near: [0.06, 0.43, 0.45],
    crescent: [0.24, 0.62, 0.66],
    web: [0.3, 0.8, 0.74],
    ring: [0.5, 0.84, 0.86],
    alpha: 0.97,
  },
  shell,
  stands,
  rails,
  poles,
  pipes,
  lamps,
  clutter,
  // The door on the deck (leak-view.mjs): how far behind the spot the coach walks to it stands, its steel frame's colours and the
  // two pipes beside it, its signs, and `surround` to build something else round it (`(w, group) => {}`).
  door: {
    set: 0.85,
    frame: 0x2f3b42,
    sill: 0x6c767c,
    stripes: [0xf0b21a, 0x1b1d20],
    pipes: [0xb45f2a, 0x2f6f74],
    collar: 0x4a555c,
    sign: { text: "PLANT ▼", ink: "#0d2036", plate: "#ffd34a" },
    upperSign: { text: "PLANT ROOM", ink: "#0d2036", plate: "#d9a91c" },
    surround: null,
  },
  // The pool's dry basin while the water is down (leak-view.mjs `buildBasin`): a tiled lining, or `lining: false` where the venue's
  // own model has its floor.
  basin: {
    lining: true,
    tile: { base: "#f4fbfd", grout: "#7fa9b6" },
    plain: 0xe8f5f9,
    mark: 0x23464f,
    wet: 0x1f5866,
    lines: 0x0c2240,
  },
};
