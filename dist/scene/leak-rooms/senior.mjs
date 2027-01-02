// Senior Aqua Fit's plant room (2 January 2027; its plan: ../../leak-rooms/senior.mjs; the hooks: top of ../leak-art.mjs): the
// Victorian waterworks under the Palm House Baths, looked after by somebody's grandmother since 1926. Cream stucco over a dado of
// bottle-green tiles with the club's gold-diamond band and a brass rail, warm brick round the boilers, white fluted iron columns,
// a great fanlight with the garden in the late sun behind it, travertine-pale stands rimmed in green and gold mosaic, clear
// emerald water over the pool's own fan mosaic, ferns everywhere and brass and copper kept bright. Three things to find: knitted
// cosies on the pipes, a gauge that reads TOO HOT FOR GERALD, and a deck chair under QUIET PLEASE · NAP IN PROGRESS.
import { THREE } from "../kit.mjs";
import { mergeGeometries } from "../../assets/BufferGeometryUtils.js";
import AQUATIC from "./aquatic.mjs";
import { wayLights } from "./way-lights.mjs";
import { KIND } from "../leak-light.mjs";
import { ROOM, SHELL, LANDING, UPPER_DOOR } from "../../leak-plan.mjs";
import { VIS, SUNK, BENCH_TOP } from "../leak-room-frame.mjs";
import { seniorClubModel } from "../seniorclub.mjs";
import { plantDeckDoor, plantDoorLeaf } from "./senior-door.mjs";
import { makeStage, makeGreenery, makeSigns, column, bracket } from "./senior-kit.mjs";

const UP = new THREE.Vector3(0, 1, 0),
  FLAT = [Math.PI / 2, 0, 0];
const BRASS = 0xd9a83c,
  COPPER = 0xb8652f,
  WHITE = 0xf4ecd8,
  CREAM = 0xefe2c0,
  GREEN = 0x1f5a3d,
  RED = 0xc0301f,
  PALE = 0xeedfc0;
const STEP_X = SHELL.stairX;

const COLOURS = {
  ...AQUATIC.colours,
  machine: {
    ...AQUATIC.colours.machine,
    TEAL: GREEN,
    SAGE: GREEN,
    COPPER,
    BRASS,
    IRON: 0x9a7b35,
    RED,
    DARK: 0x173527,
    WOOD: 0x9a6234,
  },
  edge: PALE,
  iron: BRASS,
  rail: BRASS,
  pole: COPPER,
  stripeA: 0xffc414,
  stripeB: 0x16120e,
  hanger: BRASS,
  bed: 0x1f6a58,
};

// The opal globes on their brass arms: [x, y, z] on the wall behind each (the glass stands a little out).
const WALL_LAMPS = [
  [19.35, 2.75, -4.75],
  [19.35, 2.75, 4.0],
  [9.0, 2.9, -10.55],
  [15.6, 2.9, -10.55],
  [3.2, 3.9, -8.0],
  [-1.15, 4.2, -8.0],
  [4.6, 2.9, 10.55],
  [11.6, 2.9, 10.55],
  [17.6, 2.9, 10.55],
];
// (where the glass of each is: the halo the engine draws, and our globe)
const globeAt = ([x, y, z]) => (x > 19 ? [x - 0.15, y, z] : [x, y, z - Math.sign(z) * 0.2]);
const wallLight = (at) => {
  const [x, y, z] = globeAt(at);
  // (the lamp on the stairs' wall stands close to the coach's head: a gentler one)
  const k = at[2] === -8 ? 0.45 : 1;
  return [x - (x > 19 ? 0.4 : 0), y, z - (x > 19 ? 0 : Math.sign(z) * 0.5), 3.8, 1.2 * k, 0.82 * k, 0.4 * k];
};

// ---- the walls ----------------------------------------------------------------------------------------------------------------
const DADO = 1.38,
  BAND = 1.8,
  CORNICE = 4.75;
// The fanlights in the far wall: [z of the middle, half width, sill, where the arch springs].
const FANLIGHTS = [
  [-0.7, 2.6, 1.5, 2.05],
  [-7.3, 1.4, 1.95, 2.5],
  [8.6, 1.45, 1.95, 2.5],
];
const BRICK = [-4.25, 3.15];

function walls(ctx, stage) {
  const { kit } = ctx,
    V = VIS,
    N = SHELL.nearX,
    H = SHELL.tall;
  // one stretch: length, its middle, the way it faces (turned about y from +z), and what is above the dado
  const wall = (len, x, z, ry, upper = "stucco", top = CORNICE, dado = DADO) => {
    const band = dado + BAND - DADO;
    const nx = Math.sin(ry),
      nz = Math.cos(ry),
      q = new THREE.Quaternion().setFromAxisAngle(UP, ry);
    const tiles = new THREE.PlaneGeometry(len, dado - 0.16);
    kit.add(tiles, 0xffffff, 0.2, KIND.tiles, [x, (dado + 0.16) / 2, z], q);
    tiles.dispose();
    stage.wall("marble", len, SUNK, 0.16, x + nx * 0.02, z + nz * 0.02, ry);
    stage.band(len, (dado + band) / 2, BAND - DADO, x + nx * 0.012, z + nz * 0.012, ry);
    stage.wall(upper, len, band, H, x, z, ry);
    kit.box(len, 0.07, 0.07, BRASS, x + nx * 0.035, band + 0.03, z + nz * 0.035, 0.03, KIND.steel, 0.25, ry);
    kit.box(len, 0.05, 0.05, BRASS, x + nx * 0.03, dado - 0.01, z + nz * 0.03, 0.02, KIND.steel, 0.3, ry);
    kit.box(len, 0.05, 0.09, CREAM, x + nx * 0.04, 0.18, z + nz * 0.04, 0.02, KIND.concrete, 0.6, ry);
    // the cornice, with its brass line
    kit.box(len, 0.22, 0.2, CREAM, x + nx * 0.08, top, z + nz * 0.08, 0.05, KIND.paint, 0.6, ry);
    kit.box(len, 0.05, 0.05, BRASS, x + nx * 0.19, top - 0.06, z + nz * 0.19, 0.02, KIND.steel, 0.3, ry);
  };
  // the far wall: stucco, brick round the boilers, stucco
  const far = (z0, z1, upper) => wall(z1 - z0, V.maxX, (z0 + z1) / 2, -Math.PI / 2, upper);
  far(V.minZ, BRICK[0]);
  far(BRICK[0], BRICK[1], "brick");
  far(BRICK[1], V.maxZ);
  // (where the stucco has come away: ragged bits of brick beside the patch and in one more place)
  for (const [z, y, wide, high] of [
    [-4.4, 2.2, 0.3, 0.34],
    [-4.55, 3.3, 0.6, 0.22],
    [-4.35, 4.1, 0.2, 0.5],
    [3.35, 2.5, 0.4, 0.4],
    [3.28, 3.6, 0.26, 0.6],
    [5.5, 3.9, 0.7, 0.24],
    [5.65, 4.1, 0.4, 0.22],
  ])
    stage.wall("brick", wide, y, y + high, V.maxX - 0.006, z, -Math.PI / 2);
  wall(V.maxX - N, (N + V.maxX) / 2, V.maxZ, Math.PI);
  // (its cornice higher, over the door at the top of the stairs)
  wall(STEP_X - N, (N + STEP_X) / 2, ROOM.minZ, 0, "limewash", 5.9, LANDING.top + 1.45);
  wall(V.maxZ - V.minZ, N, (V.minZ + V.maxZ) / 2, Math.PI / 2);
  wall(V.maxX - STEP_X, (STEP_X + V.maxX) / 2, V.minZ, 0);
  wall(ROOM.minZ - V.minZ, STEP_X, (ROOM.minZ + V.minZ) / 2, -Math.PI / 2);
}

// ---- the palm house's ironwork ---------------------------------------------------------------------------------------------------
// [x, z] of the columns along the walls, and the ways their brackets reach.
const COLUMNS = [
  [-0.2, -7.78, [], 5.75],
  [6.35, -8.5, [Math.PI, 0]],
  [11.9, -9.75, [Math.PI, 0]],
  [17.35, -8.55, [Math.PI, 0]],
  [19.15, -4.75, [Math.PI / 2, -Math.PI / 2]],
  [19.15, 4.0, [Math.PI / 2, -Math.PI / 2]],
  [6.6, 8.5, [Math.PI, 0]],
  [13.1, 8.6, [Math.PI, 0]],
];
// The dry floor at the stairs' foot: pale stone, a mosaic rim and a brass nosing where the water starts.
function dryFloor({ kit, plan }, stage) {
  const DRY = plan.dry,
    N = SHELL.nearX;
  stage.box("marble", N, DRY.maxX, -0.4, 0, VIS.minZ, DRY.maxZ);
  kit.box(DRY.maxX - N, 0.045, 0.05, BRASS, (N + DRY.maxX) / 2, -0.035, DRY.maxZ, 0.018, KIND.steel, 0.22);
  kit.box(
    0.05,
    0.045,
    DRY.maxZ - VIS.minZ,
    BRASS,
    DRY.maxX,
    -0.035,
    (VIS.minZ + DRY.maxZ) / 2,
    0.018,
    KIND.steel,
    0.22,
  );
  stage.rim(DRY.maxX / 2 - 0.15, 0.003, DRY.maxZ - 0.17, DRY.maxX - 0.3, 0.22, false);
  stage.rim(
    DRY.maxX - 0.17,
    0.004,
    (ROOM.minZ + DRY.maxZ) / 2 - 0.15,
    DRY.maxZ - ROOM.minZ - 0.3,
    0.22,
    true,
  );
  stage.band(DRY.maxX - 0.1, -0.2, 0.18, DRY.maxX / 2, DRY.maxZ + 0.004, 0);
}
function shell(ctx) {
  const stage = (ctx.stage ||= makeStage(ctx));
  walls(ctx, stage);
  dryFloor(ctx, stage);
  for (const [x, z, reach, top = CORNICE - 0.14] of COLUMNS) {
    column(ctx, stage, x, z, SUNK, top, 0.17);
    for (const turn of reach) bracket(ctx, x, CORNICE - 0.16, z, turn, 0.8);
  }
}

// ---- the stands: pale stone, rimmed in green and gold mosaic, a brass nosing ------------------------------------------------------
function stands(ctx) {
  const { kit, plan } = ctx,
    stage = (ctx.stage ||= makeStage(ctx));
  for (const b of plan.platforms) {
    if (!["step", "landing", "plinth", "island"].includes(b.kind)) continue;
    const w = b.maxX - b.minX,
      d = b.maxZ - b.minZ,
      cx = (b.minX + b.maxX) / 2,
      cz = (b.minZ + b.maxZ) / 2,
      top = b.top;
    stage.box("marble", b.minX + 0.03, b.maxX - 0.03, SUNK, top - 0.08, b.minZ + 0.03, b.maxZ - 0.03);
    stage.box("marble", b.minX, b.maxX, top - 0.08, top, b.minZ, b.maxZ);
    const nose = (x, z, sx, sz) => kit.box(sx, 0.045, sz, BRASS, x, top - 0.04, z, 0.018, KIND.steel, 0.22);
    if (b.kind === "step") {
      nose(b.maxX, cz, 0.06, d);
      continue;
    }
    nose(b.maxX, cz, 0.05, d + 0.04);
    nose(b.minX, cz, 0.05, d + 0.04);
    nose(cx, b.minZ, w, 0.05);
    nose(cx, b.maxZ, w, 0.05);
    // the mosaic rim on top, and a strip of it round the sides under the slab
    const R = 0.22,
      y = top + 0.003;
    stage.rim(cx, y, b.minZ + 0.05 + R / 2, w - 0.1, R, false);
    stage.rim(cx, y, b.maxZ - 0.05 - R / 2, w - 0.1, R, false);
    stage.rim(b.minX + 0.05 + R / 2, y + 0.001, cz, d - 0.1 - R * 2, R, true);
    stage.rim(b.maxX - 0.05 - R / 2, y + 0.001, cz, d - 0.1 - R * 2, R, true);
    const side = top - 0.19;
    stage.band(w - 0.06, side, 0.16, cx, b.maxZ - 0.026, 0);
    stage.band(w - 0.06, side, 0.16, cx, b.minZ + 0.026, Math.PI);
    stage.band(d - 0.06, side, 0.16, b.minX + 0.026, cz, -Math.PI / 2);
    stage.band(d - 0.06, side, 0.16, b.maxX - 0.026, cz, Math.PI / 2);
  }
  // a brass drain on the plinth and on each island
  for (const b of plan.platforms) {
    if (b.kind !== "plinth" && b.kind !== "island") continue;
    const x = b.minX + 0.75,
      z = b.maxZ - 0.75;
    kit.box(0.46, 0.012, 0.46, 0x2a2418, x, b.top + 0.004, z, 0, KIND.paint, 0.6);
    for (let i = -2; i <= 2; i++)
      kit.box(0.42, 0.016, 0.032, BRASS, x, b.top + 0.009, z + i * 0.09, 0.006, KIND.steel, 0.25);
  }
  // the round mosaic set into the landing, where he stands when he comes in
  const { x, z } = { x: 1.15, z: -6.95 },
    y = LANDING.top;
  kit.cyl(0.56, 0.56, 0.012, 0xffffff, x, y + 0.004, z, KIND.tiles, 0.2, 40);
  for (const [r, t, colour] of [
    [0.58, 0.028, BRASS],
    [0.4, 0.014, BRASS],
    [0.17, 0.014, BRASS],
  ])
    kit.torus(r, t, colour, x, y + 0.008, z, FLAT, KIND.steel, 0.25, 40);
  const petal = new THREE.CircleGeometry(0.075, 4);
  petal.rotateX(-Math.PI / 2);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    kit.add(petal, BRASS, 0.3, KIND.steel, [x + Math.cos(a) * 0.29, y + 0.012, z + Math.sin(a) * 0.29]);
  }
  petal.dispose();
}

// ---- brass rails -----------------------------------------------------------------------------------------------------------------
function rails(ctx) {
  const { kit, tank } = ctx;
  const post = (x, y, z, h) => {
    kit.rod([x, y, z], [x, y + h, z], 0.035, BRASS, KIND.steel, 0.25);
    kit.cyl(0.075, 0.09, 0.07, BRASS, x, y + 0.035, z, KIND.steel, 0.25);
    kit.ball(0.065, BRASS, x, y + h + 0.02, z, KIND.steel, 0.2);
  };
  const RZ = LANDING.maxZ - 0.05,
    T = LANDING.top;
  kit.rod([0.3, T + 1, RZ], [2.0, T + 1, RZ], 0.045, BRASS, KIND.steel, 0.2);
  kit.rod([2.0, T + 1, RZ], [5.6, 1.2, RZ], 0.045, BRASS, KIND.steel, 0.2);
  for (const [x, y] of [
    [0.3, T],
    [2.0, T],
    [3.8, 1.4],
    [5.5, 0.2],
  ])
    post(x, y, RZ, 1.0);
  for (const [a, b] of [
    [
      [ROOM.maxX + 0.05, ROOM.minZ],
      [ROOM.maxX + 0.05, tank.minZ - 0.2],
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
    kit.rod([a[0], 1.0, a[1]], [b[0], 1.0, b[1]], 0.042, BRASS, KIND.steel, 0.2);
    kit.rod([a[0], 0.55, a[1]], [b[0], 0.55, b[1]], 0.026, BRASS, KIND.steel, 0.25);
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.7);
    for (let k = 0; k <= n; k++)
      post(a[0] + ((b[0] - a[0]) * k) / n, SUNK, a[1] + ((b[1] - a[1]) * k) / n, 1.0 - SUNK);
  }
}

// ---- copper and brass, and the columns that stand in the water -----------------------------------------------------------------------
// A knitted cosy round an upright pipe, in stripes, with its bobble.
function cosy(kit, x, y, z, r) {
  const wool = [0xb8322a, 0xf1e2bd, 0x2f7c76, 0xd99a22];
  for (let i = 0; i < 9; i++)
    kit.cyl(r + 0.045, r + 0.045, 0.085, wool[i % 4], x, y + i * 0.085, z, KIND.wood, 0.95, 20);
  for (const dy of [-0.05, 0.735]) kit.torus(r + 0.035, 0.032, 0xb8322a, x, y + dy, z, FLAT, KIND.wood, 0.95);
  for (const dz of [-0.04, 0.04]) kit.ball(0.065, 0xf1e2bd, x - r - 0.09, y + 0.72, z + dz, KIND.wood, 0.95);
}
function pipes(ctx) {
  const { kit, dress, tank: TANK } = ctx,
    stage = (ctx.stage ||= makeStage(ctx));
  const left = VIS.minZ + 0.28,
    right = VIS.maxZ - 0.28;
  for (const [y, r, colour, kind] of [
    [4.3, 0.1, COPPER, KIND.paint],
    [3.9, 0.065, BRASS, KIND.steel],
  ])
    for (const z of [left, right]) {
      kit.rod([STEP_X, y, z], [VIS.maxX, y, z], r, colour, kind, 0.22, 12);
      for (let x = 8; x < VIS.maxX; x += 3.1) kit.flange(x, y, z, r, BRASS, "x");
    }
  // risers out of the machines' heads
  const riser = (x, z, from, r = 0.11, wheel = false) => {
    kit.rod([x, from, z], [x, 7, z], r, COPPER, KIND.paint, 0.22, 14);
    kit.flange(x, from + 0.35, z, r, BRASS, "y");
    kit.flange(x, 4.3, z, r, BRASS, "y");
    if (wheel) {
      kit.wheel(x - 0.36, from + 0.75, z, 0.2, "x");
      kit.rod([x - 0.36, from + 0.75, z], [x, from + 0.75, z], 0.03, BRASS, KIND.steel);
    }
  };
  riser(18.4, -8.6, 3.2, 0.13, true);
  riser(18.4, -5.8, 2.8);
  riser(18.4, -3.0, 3.2, 0.13);
  riser(18.5, 0.0, 2.4, 0.09);
  riser(18.5, 2.4, 2.4, 0.09);
  riser(10.4, -9.3, 2.8, 0.11, true);
  riser(15.2, -9.3, 3.0);
  riser(18.6, 9.3, 3.0);
  riser(5.4, 9.4, 2.8, 0.11, true);
  riser(14.6, 9.4, 2.8);
  cosy(kit, 18.4, 3.25, -5.8, 0.11);
  cosy(kit, 15.2, 3.3, -9.3, 0.11);
  // the leaking tank's own feed, and its great wheel
  const tx = (TANK.minX + TANK.maxX) / 2,
    tz = (TANK.minZ + TANK.maxZ) / 2;
  kit.rod([tx, TANK.top - 0.3, tz + 0.5], [tx, 7, tz + 0.5], 0.17, COPPER, KIND.paint, 0.22, 14);
  kit.flange(tx, TANK.top + 0.1, tz + 0.5, 0.17, BRASS, "y");
  // the standing ones: white iron, a red wheel, a mosaic foot
  dress.posts.forEach(([x, z], i) => {
    column(ctx, stage, x, z, SUNK, 5.9, 0.14);
    kit.wheel(x - 0.3, 1.3, z, 0.22, "x");
    kit.rod([x - 0.3, 1.3, z], [x, 1.3, z], 0.035, BRASS, KIND.steel);
    if (i === 0) cosy(kit, x, 1.75, z, 0.135);
  });
  // two brass bands round each of the grey cylinders, as the conservatory keeps its own
  for (const [x, z, w, h] of AQUATIC.machines["leak-tank"].at)
    for (const up of [0.3, 0.68])
      kit.torus(w * 0.455, 0.045, BRASS, x, SUNK + h * up, z, FLAT, KIND.steel, 0.22, 24);
  // brass gauges on the walls
  for (const [x, k] of [
    [8.2, 1],
    [13.4, 2.4],
  ])
    kit.gauge(x, 2.35, VIS.minZ + 0.06, 0.24, "+z", k);
  kit.gauge(VIS.maxX - 0.08, 1.2, 3.6, 0.26, "x", 2);
}

// ---- the lamps ------------------------------------------------------------------------------------------------------------------------
function lamps(ctx) {
  const { kit, plan, tank: TANK } = ctx,
    bench = plan.bench;
  for (const at of WALL_LAMPS) {
    const [x, y, z] = globeAt(at),
      far = at[0] > 19;
    const back = far ? [at[0] + 0.22, y - 0.32, z] : [x, y - 0.32, at[2]];
    kit.rod(back, [x, y - 0.3, z], 0.028, BRASS, KIND.steel, 0.2);
    kit.cyl(
      0.1,
      0.1,
      0.05,
      BRASS,
      ...back,
      KIND.steel,
      0.2,
      14,
      far ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0],
    );
    kit.rod([x, y - 0.3, z], [x, y - 0.14, z], 0.028, BRASS, KIND.steel, 0.2);
    kit.cyl(0.12, 0.05, 0.09, BRASS, x, y - 0.17, z, KIND.steel, 0.2);
    kit.ball(0.17, 0xffe9bd, x, y, z, KIND.glow, 1.35);
    kit.cyl(0.04, 0.08, 0.06, BRASS, x, y + 0.18, z, KIND.steel, 0.2);
  }
  // the bench's lamp: a brass arm and a green glass shade
  const bx = bench.minX + 0.3,
    bz = bench.maxZ - 0.3,
    by = BENCH_TOP;
  kit.cyl(0.1, 0.12, 0.05, BRASS, bx, by + 0.025, bz, KIND.steel, 0.3);
  kit.rod([bx, by, bz], [bx + 0.14, by + 0.45, bz + 0.02], 0.025, BRASS, KIND.steel);
  kit.rod([bx + 0.14, by + 0.45, bz + 0.02], [bx - 0.12, by + 0.66, bz - 0.18], 0.025, BRASS, KIND.steel);
  kit.cyl(0.07, 0.17, 0.17, 0x1f7a4a, bx - 0.17, by + 0.6, bz - 0.22, KIND.paint, 0.2, 16, [-0.3, 0, -0.35]);
  kit.ball(0.075, 0xffd890, bx - 0.19, by + 0.53, bz - 0.23, KIND.glow, 3.0);
  // the beacon's bracket beside the crack (its dome is the engine's)
  const beacon = [TANK.minX - 0.4, 3.05, TANK.minZ - 0.25];
  kit.rod([TANK.minX - 0.05, 3.05, TANK.minZ + 0.1], beacon, 0.035, BRASS, KIND.steel);
  kit.cyl(0.15, 0.17, 0.1, 0x173527, beacon[0], 3.08, beacon[2], KIND.paint, 0.5);
}

// ---- odds and ends, and the three things to find ------------------------------------------------------------------------------------
// A slat `w` x `h` x `d` leaning back by `tilt` about z (its top away from the camera).
function leaning(kit, w, h, d, colour, at, tilt, kind = KIND.wood, rough = 0.8) {
  const g = new THREE.BoxGeometry(w, h, d);
  kit.add(
    g,
    colour,
    rough,
    kind,
    at,
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), tilt),
  );
  g.dispose();
}
// The deck chair, its canvas striped, under its notice: beside the quietest boiler.
function deckChair(ctx, signs, x, z) {
  const { kit } = ctx,
    wood = 0x9a6234;
  for (const dz of [-0.36, 0.36]) {
    kit.rod([x - 0.45, SUNK, z + dz], [x + 0.55, 1.35, z + dz], 0.035, wood, KIND.wood, 0.6);
    kit.rod([x + 0.5, SUNK, z + dz], [x - 0.42, 0.5, z + dz], 0.035, wood, KIND.wood, 0.6);
    kit.rod([x - 0.55, 0.5, z + dz], [x + 0.2, 0.52, z + dz], 0.03, wood, KIND.wood, 0.6);
  }
  const stripes = [0x2f7c76, 0xf1e2bd, 0xc8402f, 0xf1e2bd, 0x2f7c76];
  stripes.forEach((colour, i) => {
    const dz = (i - 2) * 0.13;
    leaning(kit, 0.04, 0.95, 0.13, colour, [x + 0.2, 0.8, z + dz], -0.57);
    leaning(kit, 0.52, 0.035, 0.13, colour, [x - 0.22, 0.4, z + dz], 0.1);
  });
  // the notice on its brass stand
  if (!signs) return;
  const sx = x + 0.25,
    sz = z + 1.0;
  kit.rod([sx + 0.03, SUNK, sz], [sx + 0.03, 1.45, sz], 0.03, BRASS, KIND.steel, 0.25);
  const plate = signs.plate("nap", 1.15, 0.32);
  plate.rotateY(-Math.PI / 2);
  plate.translate(sx - 0.01, 1.65, sz);
  ctx.signMeshes.push(plate);
}
// Gerald's gauge, on its own stand behind the rail.
function geraldGauge(ctx, signs, x, y, z) {
  const { kit } = ctx;
  kit.rod([x + 0.1, SUNK, z], [x + 0.1, y, z], 0.05, COPPER, KIND.paint, 0.25);
  kit.cyl(0.56, 0.56, 0.12, BRASS, x + 0.07, y, z, KIND.steel, 0.2, 32, [0, 0, Math.PI / 2]);
  kit.torus(0.52, 0.045, BRASS, x, y, z, [0, Math.PI / 2, 0], KIND.steel, 0.18, 32);
  if (!signs) return;
  const face = signs.plate("gauge", 1.02, 1.02);
  face.rotateY(-Math.PI / 2);
  face.translate(x - 0.002, y, z);
  ctx.signMeshes.push(face);
}
// The door at the top of the stairs, as the one on the deck: bottle-green panels, a brass plate at its foot, a small window.
function upperDoor(ctx, signs) {
  const { kit } = ctx,
    x = UPPER_DOOR.x,
    y = LANDING.top,
    z = ROOM.minZ + 0.05;
  kit.box(1.05, 2.2, 0.08, GREEN, x, y + 1.1, z, 0.02, KIND.paint, 0.3);
  for (const [dy, high] of [
    [0.66, 0.6],
    [1.66, 0.74],
  ])
    for (const dx of [-0.24, 0.24])
      kit.box(0.36, high, 0.04, 0x26694a, x + dx, y + dy, z + 0.04, 0.02, KIND.paint, 0.3);
  kit.box(0.36, 0.5, 0.02, 0xd9b45a, x, y + 1.72, z + 0.068, 0.01, KIND.steel, 0.2);
  kit.box(0.28, 0.42, 0.02, 0xbfe0d2, x, y + 1.72, z + 0.08, 0.005, KIND.glow, 0.75);
  kit.box(0.92, 0.22, 0.02, BRASS, x, y + 0.17, z + 0.065, 0.005, KIND.steel, 0.25);
  kit.rod([x + 0.16, y + 1.1, z + 0.11], [x + 0.44, y + 1.1, z + 0.11], 0.03, BRASS, KIND.steel, 0.2);
  for (const dx of [-0.6, 0.6]) {
    kit.box(0.15, 2.3, 0.14, CREAM, x + dx, y + 1.15, z + 0.02, 0.03, KIND.paint, 0.5);
    kit.box(0.2, 0.12, 0.18, CREAM, x + dx, y + 2.34, z + 0.03, 0.03, KIND.paint, 0.5);
  }
  kit.box(1.44, 0.14, 0.2, CREAM, x, y + 2.47, z + 0.04, 0.04, KIND.paint, 0.5);
  if (!signs) return;
  const plate = signs.plate("plant", 1.1, 0.34);
  plate.translate(x, y + 2.75, z + 0.03);
  ctx.signMeshes.push(plate);
}
// A pale stone pedestal with a blue-and-white pot on it, and a fern in that.
function potted(ctx, green, x, z, y, { scale = 0.75, pot = "#eee8da", variant = 0 } = {}) {
  green.plant("tub", x, y, z, { width: 0.24, height: 0.34, pot });
  ctx.kit.torus(0.225, 0.028, 0x2b4f8c, x, y + 0.2, z, FLAT, KIND.paint, 0.25);
  green.plant("fern", x, y + 0.3, z, { scale, variant, turn: x + z });
}
function clutter(ctx) {
  const { kit, w } = ctx,
    stage = (ctx.stage ||= makeStage(ctx)),
    signs = (ctx.signs = makeSigns(w)),
    green = makeGreenery(ctx);
  ctx.signMeshes = [];
  upperDoor(ctx, signs);
  deckChair(ctx, signs, 13.5, -9.3);
  geraldGauge(ctx, signs, 17.45, 2.1, 4.95);
  // a pair of tartan slippers at the back of the landing, side by side, toes to the door
  for (const x of [0.4, 0.62]) {
    const y = LANDING.top,
      z = -7.66;
    kit.box(0.15, 0.035, 0.28, 0x3b2a22, x, y + 0.018, z, 0.015, KIND.paint, 0.8);
    kit.box(0.15, 0.09, 0.16, 0x8c2432, x, y + 0.075, z - 0.055, 0.045, KIND.wood, 0.95);
    kit.box(0.153, 0.094, 0.03, 0x2c5b49, x, y + 0.075, z - 0.045, 0.01, KIND.wood, 0.95);
    kit.ball(0.035, 0xf1e2bd, x, y + 0.125, z - 0.075, KIND.wood, 0.95);
  }
  // beside the door, a pot on a pedestal
  stage.box("marble", -1.08, -0.54, SUNK, LANDING.top - 0.55, -7.86, -7.32);
  kit.box(0.64, 0.08, 0.64, CREAM, -0.81, LANDING.top - 0.52, -7.59, 0.02, KIND.concrete);
  potted(ctx, green, -0.81, -7.59, LANDING.top - 0.48, { scale: 0.52 });
  // pots round the band, out of everyone's way
  for (const [x, z, scale, v] of [
    [6.5, -9.9, 1.3, 0],
    [8.6, -9.4, 1.0, 1],
    [16.9, -10.0, 1.2, 0],
    [18.9, 3.75, 0.9, 1],
    [18.9, 9.7, 1.3, 2],
    [16.2, 9.9, 1.0, 0],
    [10.6, 9.9, 1.1, 1],
    [7.4, 8.7, 0.9, 2],
    [0.6, 9.4, 1.2, 0],
  ]) {
    stage.box("marble", x - 0.26, x + 0.26, SUNK, 0.35, z - 0.26, z + 0.26);
    potted(ctx, green, x, z, 0.35, { scale, variant: v, pot: v === 1 ? "#1f6f6a" : "#eee8da" });
  }
  // hanging baskets from the iron, and the vine in the corner by the door
  for (const [x, z, y, v] of [
    [11.9, -9.35, 3.55, 2],
    [18.75, -4.75, 3.65, 0],
    [18.75, 4.0, 3.65, 1],
    [6.6, 8.1, 3.4, 2],
    [13.1, 8.2, 3.4, 0],
  ]) {
    green.plant("basket", x, y, z, { drop: 0.85, variant: v, scale: 1.05 });
    green.plant("fern", x, y - 0.05, z, { scale: 0.62, variant: v, turn: x });
  }
  // one fern on a brass arm to the right of the door at the top of the stairs
  kit.rod([2.45, 5.25, ROOM.minZ], [2.45, 5.25, -7.6], 0.025, BRASS, KIND.steel, 0.25);
  green.plant("basket", 2.45, 5.2, -7.6, { drop: 0.6, variant: 1, scale: 0.9 });
  green.plant("fern", 2.45, 5.15, -7.6, { scale: 0.55, variant: 1, turn: 1 });
  green.build();
}

// ---- the shafts of late sun from the side fanlights, well clear of the way --------------------------------------------------------
function sunShafts(ctx) {
  const pos = [],
    uv = [];
  for (const [z, to, wide] of [
    [-7.3, -9.6, 1.5],
    [8.6, 9.8, 1.6],
  ])
    for (const [dz, k] of [
      [0, 1],
      [0.5, 0.65],
    ]) {
      const a = [19.4, 3.4, z - wide * 0.4 * k + dz],
        b = [19.4, 3.4, z + wide * 0.4 * k + dz],
        c = [13.5 + dz * 3, SUNK, to + wide * k + dz],
        d = [13.5 + dz * 3, SUNK, to - wide * k + dz];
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
  float a = smoothstep(0.0, 0.35, vUv.x) * smoothstep(0.0, 0.35, 1.0 - vUv.x) * smoothstep(0.0, 0.5, vUv.y);
  gl_FragColor = vec4(1.0, 0.74, 0.36, a * 0.16);
}`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const shaft = new THREE.Mesh(geo, m);
  shaft.renderOrder = 7;
  ctx.live.add(shaft);
}

// ---- the fanlights: the garden in the late sun behind white iron glazing ------------------------------------------------------------
// The sky behind the garden, painted once: gold low down, a low sun, the shadows of two palms against the glass.
function skyPicture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  const sky = g.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, "#a9cbd2");
  sky.addColorStop(0.45, "#ffe6ac");
  sky.addColorStop(1, "#ffd07a");
  g.fillStyle = sky;
  g.fillRect(0, 0, 256, 256);
  const sun = g.createRadialGradient(150, 160, 4, 150, 160, 130);
  sun.addColorStop(0, "rgba(255,252,230,1)");
  sun.addColorStop(0.3, "rgba(255,236,170,0.75)");
  sun.addColorStop(1, "rgba(255,220,140,0)");
  g.fillStyle = sun;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "rgba(96,116,62,0.72)";
  g.lineCap = "round";
  for (const [x, y, size] of [
    [36, 110, 62],
    [230, 132, 52],
  ]) {
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(x - 6, 256);
    g.quadraticCurveTo(x - 10, 190, x, y);
    g.stroke();
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.9 + i * 0.2),
        ex = x + Math.cos(a) * size,
        ey = y + Math.sin(a) * size * 0.6 + 16;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo((x + ex) / 2, y - size * 0.5, ex, ey);
      g.stroke();
      // (leaflets hanging from each frond)
      for (let j = 1; j < 9; j++) {
        const t = j / 9,
          px = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * ((x + ex) / 2) + t * t * ex,
          py = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * (y - size * 0.5) + t * t * ey;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px + (ex - x) * 0.05, py + size * 0.22 * (1 - t * 0.6));
        g.stroke();
      }
    }
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
function fanlights(ctx) {
  const { kit, w, live } = ctx,
    X0 = VIS.maxX,
    faceBack = new THREE.Quaternion().setFromAxisAngle(UP, -Math.PI / 2);
  const skies = [],
    gardens = [];
  const horizon = seniorClubModel()?.textures?.horizon || null;
  for (const [z, R, sill, spring] of FANLIGHTS) {
    // the opening, its sill to the crown of its arch
    const shape = new THREE.Shape();
    shape.moveTo(-R, sill);
    shape.lineTo(R, sill);
    shape.lineTo(R, spring);
    shape.absarc(0, spring, R, 0, Math.PI, false);
    shape.lineTo(-R, sill);
    const sky = new THREE.ShapeGeometry(shape, 24),
      uv = sky.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (uv.getX(i) + R) / (2 * R), (uv.getY(i) - sill) / (spring + R - sill));
    sky.rotateY(-Math.PI / 2);
    sky.translate(X0 - 0.03, 0, z);
    skies.push(sky);
    // the garden along its foot: a piece of the venue's own horizon (the gazebo and the spire)
    const high = Math.min(1.5, spring - sill + R * 0.5),
      wide = (2 * R) / (high * 5.3),
      garden = new THREE.PlaneGeometry(2 * R, high),
      at = garden.attributes.uv;
    for (let i = 0; i < at.count; i++)
      at.setXY(i, 0.56 - wide / 2 + at.getX(i) * wide, 0.06 + at.getY(i) * 0.94);
    garden.rotateY(-Math.PI / 2);
    garden.translate(X0 - 0.045, sill + high / 2, z);
    gardens.push(garden);
    // the iron glazing
    const x = X0 - 0.08;
    const arc = (r, t, colour, kind = KIND.paint, dx = 0) => {
      const g = new THREE.TorusGeometry(r, t, 6, 28, Math.PI);
      kit.add(g, colour, 0.4, kind, [x + dx, spring, z], faceBack);
      g.dispose();
    };
    arc(R, 0.05, WHITE);
    arc(R * 0.66, 0.028, WHITE);
    arc(R * 0.3, 0.028, WHITE);
    for (let i = 1; i < 8; i++) {
      const a = (i / 8) * Math.PI;
      kit.rod(
        [x, spring + Math.sin(a) * R * 0.3, z + Math.cos(a) * R * 0.3],
        [x, spring + Math.sin(a) * R, z + Math.cos(a) * R],
        0.026,
        WHITE,
        KIND.paint,
        0.4,
        6,
      );
    }
    kit.box(0.09, 0.08, 2 * R, WHITE, x, spring, z, 0.02);
    const panes = Math.round(R / 0.42);
    for (let i = 0; i <= panes; i++) {
      const zz = z - R + (i / panes) * 2 * R;
      kit.rod([x, sill, zz], [x, spring, zz], i % panes ? 0.028 : 0.05, WHITE, KIND.paint, 0.4, 6);
    }
    // its stone surround and sill
    arc(R + 0.16, 0.13, CREAM, KIND.paint, 0.03);
    for (const side of [-1, 1])
      kit.box(0.2, spring - sill, 0.28, CREAM, x + 0.03, (sill + spring) / 2, z + side * (R + 0.15), 0.04);
    kit.box(0.34, 0.14, 2 * R + 0.7, CREAM, x - 0.06, sill - 0.06, z, 0.05);
    kit.box(0.24, 0.34, 0.24, CREAM, x - 0.02, spring + R + 0.16, z, 0.05);
  }
  if (w.headless) return;
  const add = (list, material) => {
    const g = mergeGeometries(list);
    for (const one of list) one.dispose();
    const mesh = new THREE.Mesh(g, material);
    live.add(mesh);
  };
  const picture = skyPicture();
  w.textures?.push(picture);
  const glow = new THREE.MeshBasicMaterial({ map: picture });
  glow.color.setRGB(1.12, 1.08, 1.0);
  add(skies, glow);
  if (horizon) {
    const green = new THREE.MeshBasicMaterial({ map: horizon, alphaTest: 0.5 });
    green.color.setRGB(1.15, 1.04, 0.72);
    add(gardens, green);
  } else for (const g of gardens) g.dispose();
}

function extra(ctx) {
  const stage = (ctx.stage ||= makeStage(ctx));
  fanlights(ctx);
  sunShafts(ctx);
  stage.build();
  if (ctx.signs && ctx.signMeshes.length) {
    const g = mergeGeometries(ctx.signMeshes);
    for (const one of ctx.signMeshes) one.dispose();
    ctx.live.add(new THREE.Mesh(g, ctx.lit(ctx.signs.material, "sign")));
  }
}

// The pool's own fan mosaic under the water, in emerald.
// The floor's mosaic as it looks through water: its picture drawn again a little blurred and half washed with its own mean
// colour, so the outlines of its scales are half as hard (made once as the room is built, and freed with the venue).
function softened(w, map) {
  const image = map?.image;
  if (!image || w.headless) return map;
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  g.drawImage(image, 0, 0, 1, 1);
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data;
  g.filter = "blur(2px)";
  g.drawImage(image, -8, -8, 528, 528);
  g.filter = "none";
  g.fillStyle = `rgba(${r}, ${gr}, ${b}, 0.5)`;
  g.fillRect(0, 0, 512, 512);
  const soft = new THREE.CanvasTexture(c);
  soft.colorSpace = THREE.SRGBColorSpace;
  soft.wrapS = soft.wrapT = THREE.RepeatWrapping;
  soft.flipY = map.flipY;
  soft.anisotropy = map.anisotropy;
  w.textures?.push(soft);
  return soft;
}
function bed(ctx) {
  const textures = seniorClubModel()?.textures,
    map = softened(ctx.w, textures?.fanmosaic || null),
    x0 = SHELL.nearX,
    wide = VIS.maxX - x0,
    deep = VIS.maxZ - VIS.minZ,
    REPEAT = 3.2;
  const g = new THREE.PlaneGeometry(wide, deep),
    uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getY(i) * deep) / REPEAT, (uv.getX(i) * wide) / REPEAT);
  g.rotateX(-Math.PI / 2);
  const material = new THREE.MeshStandardMaterial({
    color: map ? 0xa2e6ca : 0x2a846a,
    map,
    roughness: 0.4,
  });
  const mesh = new THREE.Mesh(g, ctx.lit(material, "bed"));
  mesh.position.set(x0 + wide / 2, 0, (VIS.minZ + VIS.maxZ) / 2);
  return mesh;
}

// The kit's surfaces here: enamel kept clean, pale stone, bottle-green tiles with a bevel, wool and wood.
const surfaces = () => `
{
  float kind = floor(vPlantSurf.y + 0.5);
  vec3 room = vPlantP - vec3(0.0, 0.0, 160.0);
  vec3 wn = plantN;
  vec3 an = abs(wn);
  vec2 q = an.y > 0.6 ? room.xz : (an.x > an.z ? room.zy : room.xy);
  vec4 n = texture2D(tPlantNoise, q * 0.11);
  vec4 m = texture2D(tPlantNoise, q * 0.63 + 0.37);
  if (kind == 0.0 || kind == 6.0) {
    plantAlbedo *= 0.9 + 0.18 * n.g + 0.06 * (m.a - 0.5);
  } else if (kind == 1.0) {
    plantAlbedo *= 0.9 + 0.16 * n.g + 0.08 * (m.a - 0.5);
  } else if (kind == 2.0) {
    // bottle-green glazed tiles, standing up, each its own shade, their edges turned to the light
    vec2 size = vec2(0.17, 0.305);
    vec2 t = vec2(q.x / size.x, (q.y - 0.16) / size.y);
    vec2 cell = floor(t), in2 = fract(t);
    float h = fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.5);
    vec2 e = min(in2, 1.0 - in2) * size;
    float joint = 1.0 - smoothstep(0.004, 0.01, min(e.x, e.y));
    vec3 tile = vec3(0.018, 0.15, 0.085) * (0.72 + 0.6 * h + 0.25 * (m.r - 0.5));
    plantRough = 0.08 + 0.12 * h;
    vec2 tilt = (1.0 - smoothstep(vec2(0.0), vec2(0.03), e)) * sign(in2 - 0.5);
    vec3 side = an.x > an.z ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
    if (an.y < 0.6) plantN = normalize(wn + side * tilt.x * 0.5 + vec3(0.0, 1.0, 0.0) * tilt.y * 0.5);
    plantAlbedo = mix(tile, vec3(0.32, 0.27, 0.16), joint);
    plantRough = mix(plantRough, 0.9, joint);
  } else if (kind == 4.0) {
    vec4 g = texture2D(tPlantNoise, vec2(q.x * 0.9, q.y * 0.09));
    plantAlbedo *= 0.82 + 0.4 * g.b;
  }
}
`;

export default {
  ...AQUATIC,
  id: "senior",
  colours: COLOURS,
  // Late golden afternoon: a warm key from the far fanlight, cream thrown back, green in the water.
  shade: {
    low: [0.25, 0.23, 0.18],
    high: [0.57, 0.52, 0.42],
    key: [0.56, 0.46, 0.3],
    shaft: [0.22, 0.16, 0.08],
    web: [0.75, 0.8, 0.35],
    rim: [0.09, 0.07, 0.03],
  },
  kit: surfaces,
  wallLamps: WALL_LAMPS,
  lights: (plan) => [
    ...WALL_LAMPS.map(wallLight),
    ...wayLights(plan),
    // (the great fanlight's glow on the far end)
    [17.4, 3.0, -0.7, 5.0, 1.5, 1.05, 0.5],
  ],
  posts: [
    [13.2, 2.4],
    [8.6, 5.6],
  ],
  duck: [8.4, 3.6],
  drips: [
    [13.2, 4.3, 2.4],
    [8.4, 4.3, 10.3],
    [3.2, 2.75, -2.8],
    [17.2, 5.0, 6.3],
    [12.6, 4.2, -3.8],
  ],
  puffs: (plan) => [
    [plan.spray.x, plan.spray.z, 0.15],
    [plan.tank.minX - 0.3, plan.tank.minZ, 2.6],
    [18.0, 1.2, 2.7],
    [18.6, -7.3, 1.9],
    [17.6, 8.6, 1.9],
  ],
  machines: {
    ...AQUATIC.machines,
    // (no blue barrels in a palm house; the deck chair has their corner)
    "leak-barrel": { ...AQUATIC.machines["leak-barrel"], at: [] },
    "leak-crate": {
      ...AQUATIC.machines["leak-crate"],
      at: AQUATIC.machines["leak-crate"].at.filter(([x]) => x > 12),
    },
  },
  flood: {
    look: "leak",
    shallow: [0.07, 0.42, 0.34],
    deep: [0.015, 0.23, 0.21],
    sky: [0.4, 0.34, 0.2],
    glint: [1, 0.86, 0.5],
    base: [0.012, 0.3, 0.25],
    low: [0.005, 0.18, 0.18],
    high: [0.025, 0.42, 0.33],
    near: [0.09, 0.52, 0.4],
    crescent: [0.25, 0.62, 0.42],
    web: [0.86, 0.82, 0.42],
    ring: [0.62, 0.86, 0.7],
    alpha: 0.72,
    veil: 0.93,
    // long upright reflections of the white columns and the red boilers, and the late sun lying on the water in broad patches
    streaks: [
      [19.1, 2.4, -4.75, 0.36, 0.33, 0.24, 1200, 10],
      [19.1, 2.4, 4.0, 0.36, 0.33, 0.24, 1200, 10],
      [13.2, 2.2, 2.4, 0.28, 0.25, 0.18, 1600, 11],
      [12.8, 2.6, -9.5, 0.28, 0.25, 0.18, 1200, 10],
      [18.4, 1.4, 0.0, 0.42, 0.07, 0.03, 220, 14],
      [18.4, 1.4, 2.4, 0.42, 0.07, 0.03, 220, 14],
      [19.5, 3.0, -0.7, 0.3, 0.2, 0.05, 45, 40],
      [19.5, 2.8, -7.3, 0.24, 0.16, 0.04, 70, 40],
      [19.5, 2.8, 8.6, 0.24, 0.16, 0.04, 70, 40],
    ],
    lamps: () => [
      [19.5, 2.6, -0.7, 1.0, 0.72, 0.3],
      [19.5, 2.8, -7.3, 0.8, 0.55, 0.22],
      [19.5, 2.8, 8.6, 0.8, 0.55, 0.22],
      [19.2, 2.75, 4.0, 0.9, 0.62, 0.24],
      [19.2, 2.75, -4.75, 0.9, 0.62, 0.24],
    ],
  },
  shaft: [1.0, 0.78, 0.45],
  bed,
  shell,
  stands,
  rails,
  pipes,
  lamps,
  clutter,
  extra,
  door: {
    ...AQUATIC.door,
    // (its own room has no emergency lamp over the upper door)
    halo: null,
    // (flat against the wall, just proud of its dado)
    set: 0.78,
    surround: plantDeckDoor,
    leaf: plantDoorLeaf,
    lampAt: [0, 3.16, 0.1],
    ownUpper: true,
    upperSign: null,
  },
  // (no lining: the conservatory's own pool has its mosaic floor)
  basin: { ...AQUATIC.basin, lining: false },
};
