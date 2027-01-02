// The Aqua Disco's plant room, its code-built things (2 January 2027, the creator's: "the interior should be like from the Aqua
// Disco… the same textures and materials and everything"): velvet walls over a mirror-mosaic dado between slim gold columns, black
// marble platforms with gold nosings and a row of small lit squares along every edge over the water, neon, the club's own sign, and
// its jokes. The pictures are the venue model's (discoClubModel), which are on the graphics card already and freed with the venue.
import { THREE } from "../kit.mjs";
import { mergeGeometries } from "../../assets/BufferGeometryUtils.js";
import { discoClubModel } from "../discoclub.mjs";
import { KIND } from "../leak-light.mjs";
import { ROOM, SHELL, LANDING, STEPS, UPPER_DOOR } from "../../leak-plan.mjs";
import { VIS, SUNK, STEP_X, BENCH_TOP, beaconAt } from "../leak-room-frame.mjs";
import {
  after,
  lightsMaterial,
  ballMaterial,
  bedMaterial,
  BALL,
  WALL_GLSL,
  MARBLE_GLSL,
} from "./disco-glow.mjs";
import { roomSigns, AT } from "./disco-signs.mjs";

// The club's colours (sRGB).
export const GOLD = 0xe6b24a,
  GOLD_DEEP = 0x9a6a22,
  BRONZE = 0x6a4a34,
  INK = 0x120a1c,
  PINK = 0xff2fae,
  CYAN = 0x20d8ff,
  VIOLET = 0x8a4cff,
  AMBER = 0xffb82e;
// How high the mirrors go on the stairs' wall (the door stands on the landing, 2.6 up).
const STAIR_DADO = 3.46;
const SQUARES = [PINK, CYAN, AMBER, VIOLET];

const pictures = () => discoClubModel()?.textures;

// ---- what the builders gather -------------------------------------------------------------------------------------------------
// Boxes of textured things, and the pieces of the one mesh that glows, gathered by the builders and made in `finish`.
const store = (ctx) => (ctx.disco ||= { marble: [], lights: [], walls: [], signs: [], balls: [] });
// A lettered plate of the room's picture, `ry` the way it faces; `round`: a dial, cut to a circle.
function plaque(ctx, name, width, height, x, y, z, ry, round = false) {
  const g = round ? new THREE.CircleGeometry(width / 2, 32) : new THREE.PlaneGeometry(width, height),
    uv = g.attributes.uv,
    [px, py, pw, ph] = AT[name];
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (px + uv.getX(i) * pw) / 1024, 1 - (py + (1 - uv.getY(i)) * ph) / 1024);
  g.rotateY(ry);
  g.translate(x, y, z);
  store(ctx).signs.push(g.index ? g.toNonIndexed() : g);
}
// A mirror ball: where it is kept for the one mesh of them.
function mirrorBall(ctx, r, x, y, z) {
  const g = new THREE.SphereGeometry(r, r > 0.5 ? 32 : 14, r > 0.5 ? 20 : 10).toNonIndexed();
  g.deleteAttribute("uv");
  const n = g.attributes.position.count,
    centre = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) centre.set([x, y, z], i * 3);
  g.translate(x, y, z);
  g.setAttribute("centre", new THREE.BufferAttribute(centre, 3));
  store(ctx).balls.push(g);
}

// A box (or any shape) with its pictures laid in metres from the room's own axes, `scale` metres to a repeat.
function metres(geo, scale) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position,
    n = g.attributes.normal,
    uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)),
      ay = Math.abs(n.getY(i)),
      az = Math.abs(n.getZ(i));
    if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) / scale, p.getZ(i) / scale);
    else if (ax >= az) uv.setXY(i, p.getZ(i) / scale, p.getY(i) / scale);
    else uv.setXY(i, p.getX(i) / scale, p.getY(i) / scale);
  }
  return g;
}
const marbleBox = (ctx, x0, x1, y0, y1, z0, z1) => {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  store(ctx).marble.push(metres(g, 2.4));
};

// A glowing piece: colour, (phase, step, kind) as lightsMaterial reads them.
const _tint = new THREE.Color();
export function glow(ctx, geo, hex, phase = 0, step = -1, kind = 1, strength = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute("uv");
  const n = g.attributes.position.count,
    tint = new Float32Array(n * 3),
    mark = new Float32Array(n * 3);
  _tint.set(hex).multiplyScalar(strength);
  for (let i = 0; i < n; i++) {
    tint.set([_tint.r, _tint.g, _tint.b], i * 3);
    mark.set([phase, step, kind], i * 3);
  }
  g.setAttribute("tint", new THREE.BufferAttribute(tint, 3));
  g.setAttribute("mark", new THREE.BufferAttribute(mark, 3));
  store(ctx).lights.push(g);
}
const glowBox = (ctx, w, h, d, x, y, z, hex, phase, step, kind, strength) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  glow(ctx, g, hex, phase, step, kind, strength);
};
const tube = (ctx, a, b, r, hex, strength = 1.25) => {
  const va = new THREE.Vector3(...a),
    v = new THREE.Vector3(...b).sub(va),
    len = v.length();
  const g = new THREE.CylinderGeometry(r, r, len, 8, 1, false);
  g.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize()),
  );
  g.translate(...va.addScaledVector(v, 0.5).toArray());
  glow(ctx, g, hex, a[0] + a[2], -1, 1, strength);
};

// A row of small lit squares from (x0, z0) to (x1, z1) at height y. `face`: "x" or "z", the way the squares look (on the side of a
// slab), or "up" (set in the top of it). `step`: which step of the way they edge.
function squares(ctx, x0, z0, x1, z1, y, face, step, size = 0.17) {
  const len = Math.hypot(x1 - x0, z1 - z0),
    n = Math.max(1, Math.floor(len / (size * 1.75))),
    gap = len / n;
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) * gap) / len,
      x = x0 + (x1 - x0) * t,
      z = z0 + (z1 - z0) * t,
      hex = SQUARES[(i + Math.abs(Math.round(x0 * 3 + z0 * 5))) % 4],
      phase = i * 0.55 + x0 + z0;
    if (face === "up") glowBox(ctx, size, 0.014, size, x, y, z, hex, phase, step, 0);
    else if (face === "x") glowBox(ctx, 0.03, size * 0.72, size, x, y, z, hex, phase, step, 0);
    else glowBox(ctx, size, size * 0.72, 0.03, x, y, z, hex, phase, step, 0);
  }
}

// ---- the walls ----------------------------------------------------------------------------------------------------------------
export function shell(ctx) {
  const { kit, plan } = ctx,
    V = VIS,
    N = SHELL.nearX,
    H = SHELL.tall;
  const wall = (x0, z0, x1, z1, ry) => {
    const len = Math.hypot(x1 - x0, z1 - z0),
      g = new THREE.PlaneGeometry(len, H - SUNK);
    g.rotateY(ry);
    g.translate((x0 + x1) / 2, (H + SUNK) / 2, (z0 + z1) / 2);
    store(ctx).walls.push(metres(g, 1));
    // the gold rail over the mirrors, the gold cornice under the dark, and a skirting at the water's line
    const nx = Math.sin(ry),
      nz = Math.cos(ry),
      cx = (x0 + x1) / 2,
      cz = (z0 + z1) / 2;
    // (on the stairs' wall the mirrors go up past the landing, so that the door stands in them)
    const rail = z0 === ROOM.minZ && z1 === ROOM.minZ ? STAIR_DADO + 0.04 : 1.9;
    for (const [y, h, d, color] of [
      [rail, 0.09, 0.12, GOLD],
      [rail + 0.12, 0.035, 0.07, GOLD_DEEP],
      [4.74, 0.16, 0.2, GOLD],
      [4.9, 0.05, 0.12, GOLD_DEEP],
      [0.1, 0.16, 0.08, GOLD_DEEP],
    ])
      kit.box(len, h, d, color, cx + (nx * d) / 2, y, cz + (nz * d) / 2, 0.02, KIND.steel, 0.25, ry);
  };
  wall(V.maxX, V.minZ, V.maxX, V.maxZ, -Math.PI / 2);
  wall(N, V.maxZ, V.maxX, V.maxZ, Math.PI);
  wall(N, ROOM.minZ, STEP_X, ROOM.minZ, 0);
  wall(N, V.minZ, N, V.maxZ, Math.PI / 2);
  wall(STEP_X, V.minZ, V.maxX, V.minZ, 0);
  wall(STEP_X, V.minZ, STEP_X, ROOM.minZ, -Math.PI / 2);

  // slim gold columns, free of the wall: a plinth, a fluted shaft, a stepped capital
  const column = (x, z, nx, nz) => {
    const px = x + nx * 0.2,
      pz = z + nz * 0.2;
    kit.box(
      nz ? 0.46 : 0.1,
      4.9,
      nz ? 0.1 : 0.46,
      GOLD_DEEP,
      x + nx * 0.06,
      2.3,
      z + nz * 0.06,
      0.02,
      KIND.steel,
    );
    kit.cyl(0.1, 0.1, 4.5, GOLD, px, 2.38, pz, KIND.steel, 0.22, 10);
    for (const [y, r, h] of [
      [0.16, 0.19, 0.32],
      [4.6, 0.14, 0.08],
      [4.7, 0.18, 0.08],
      [2.0, 0.13, 0.1],
    ])
      kit.cyl(r, r, h, GOLD, px, y, pz, KIND.steel, 0.22, 10);
  };
  for (const z of [-8.9, -3.0, 3.9, 8.9]) column(V.maxX, z, -1, 0);
  for (const x of [1.9, 7.0, 13.2, 18.2]) column(x, V.maxZ, 0, -1);
  column(3.15, ROOM.minZ, 0, 1);
  for (const x of [7.0, 13.0, 18.2]) column(x, V.minZ, 0, 1);
  // neon: pairs of upright tubes beside the columns, a long line under the cornice of each wall
  const far = V.maxX - 0.07,
    right = V.maxZ - 0.07,
    left = V.minZ + 0.07;
  for (const [x, hex] of [
    [7.55, PINK],
    [12.65, CYAN],
    [17.6, VIOLET],
  ]) {
    tube(ctx, [x, 2.2, left], [x, 4.45, left], 0.035, hex);
    tube(ctx, [x - 0.2, 2.2, left], [x - 0.2, 4.45, left], 0.022, hex, 0.8);
  }
  tube(ctx, [2.45, 2.2, ROOM.minZ + 0.07], [2.45, 4.45, ROOM.minZ + 0.07], 0.03, PINK);
  for (const [x, hex] of [
    [2.5, CYAN],
    [12.6, CYAN],
    [17.6, PINK],
  ]) {
    tube(ctx, [x, 2.2, right], [x, 4.45, right], 0.035, hex);
    tube(ctx, [x - 0.2, 2.2, right], [x - 0.2, 4.45, right], 0.022, hex, 0.8);
  }
  for (const [z0, z1, hex] of [
    [V.minZ + 0.4, -3.3, PINK],
    [-2.7, 3.6, CYAN],
    [4.2, V.maxZ - 0.4, VIOLET],
  ])
    tube(ctx, [far, 4.56, z0], [far, 4.56, z1], 0.035, hex);
  tube(ctx, [STEP_X + 0.4, 4.56, left], [V.maxX - 0.4, 4.56, left], 0.035, PINK);
  tube(ctx, [0, 4.56, right], [V.maxX - 0.4, 4.56, right], 0.035, CYAN);
  tube(ctx, [N + 0.4, 4.56, ROOM.minZ + 0.07], [STEP_X - 0.2, 4.56, ROOM.minZ + 0.07], 0.035, VIOLET);
  sign(ctx);
}

// AQUA DISCO in neon on the far wall between the boilers and the right corner, art-deco fans at its sides.
function sign(ctx) {
  const { kit } = ctx,
    x = VIS.maxX - 0.5,
    y = 2.58,
    z = 6.5;
  for (const s of [-1, 1]) {
    const zz = z + s * 2.0;
    for (let i = 0; i < 5; i++) {
      const a = 0.12 + i * 0.3,
        len = 0.76 - i * 0.07;
      kit.rod(
        [x, y - 0.55, zz],
        [x, y - 0.55 + Math.cos(a) * len, zz + s * Math.sin(a) * len],
        0.035,
        GOLD,
        KIND.steel,
        0.2,
      );
    }
    kit.cyl(0.14, 0.14, 0.06, GOLD, x, y - 0.55, zz, KIND.steel, 0.2, 14, [0, 0, Math.PI / 2]);
  }
  // (its frame: a neon line round the plate)
  const h = 0.72,
    half = 1.72;
  tube(ctx, [x, y + h, z - half], [x, y + h, z + half], 0.03, CYAN);
  tube(ctx, [x, y - h, z - half], [x, y - h, z + half], 0.03, PINK);
  for (const s of [-1, 1])
    tube(ctx, [x, y - h, z + s * half], [x, y + h, z + s * half], 0.03, s < 0 ? CYAN : PINK);
  plaque(ctx, "neon", half * 2 - 0.1, h * 2 - 0.1, x, y, z, -Math.PI / 2);
}

// ---- landing, stairs, island, plinth and the dry floor: black marble, gold nosings, lit squares -------------------------------
export function stands(ctx) {
  const { kit, plan } = ctx,
    DRY = plan.dry,
    N = SHELL.nearX;
  const nose = (x0, z0, x1, z1, y) =>
    kit.box(
      Math.max(0.055, x1 - x0),
      0.05,
      Math.max(0.055, z1 - z0),
      GOLD,
      (x0 + x1) / 2,
      y - 0.018,
      (z0 + z1) / 2,
      0.015,
      KIND.steel,
      0.2,
    );
  // the dry floor at the stairs' foot, and its two edges over the water
  marbleBox(ctx, N, DRY.maxX, SUNK, 0, VIS.minZ, DRY.maxZ);
  nose(0, DRY.maxZ - 0.06, DRY.maxX, DRY.maxZ, 0);
  nose(DRY.maxX - 0.06, VIS.minZ, DRY.maxX, DRY.maxZ, 0);
  squares(ctx, 0, DRY.maxZ + 0.02, DRY.maxX, DRY.maxZ + 0.02, -0.11, "z", -1);
  squares(ctx, DRY.maxX + 0.02, VIS.minZ, DRY.maxX + 0.02, DRY.maxZ, -0.11, "x", -1);
  for (const b of plan.platforms) {
    if (!["step", "landing", "plinth", "island"].includes(b.kind)) continue;
    const flat = b.kind === "plinth" || b.kind === "island",
      step = plan.way.indexOf(b),
      { minX: x0, maxX: x1, minZ: z0, maxZ: z1, top: y } = b;
    marbleBox(ctx, x0, x1, SUNK, y, z0, z1);
    if (b.kind === "step") {
      nose(x0, z0, x0 + 0.06, z1, y);
      glowBox(
        ctx,
        0.14,
        0.07,
        0.03,
        (x0 + x1) / 2,
        y - 0.1,
        z1 + 0.016,
        SQUARES[STEPS.indexOf(b) % 4],
        STEPS.indexOf(b) * 0.55,
        -1,
        0,
      );
      continue;
    }
    nose(x0, z0, x1, z0 + 0.06, y);
    nose(x0, z1 - 0.06, x1, z1, y);
    nose(x0, z0, x0 + 0.06, z1, y);
    nose(x1 - 0.06, z0, x1, z1, y);
    const drop = y - 0.15;
    squares(ctx, x0 - 0.016, z0, x0 - 0.016, z1, drop, "x", step);
    squares(ctx, x0, z1 + 0.016, x1, z1 + 0.016, drop, "z", step);
    squares(ctx, x0, z0 - 0.016, x1, z0 - 0.016, drop, "z", step);
    if (flat) {
      // (and set in the top, in from the nosing)
      const m = 0.17;
      squares(ctx, x0 + m, z0 + m, x0 + m, z1 - m, y + 0.004, "up", step, 0.14);
      squares(ctx, x1 - m, z0 + m, x1 - m, z1 - m, y + 0.004, "up", step, 0.14);
      squares(ctx, x0 + 0.34, z0 + m, x1 - 0.34, z0 + m, y + 0.004, "up", step, 0.14);
      squares(ctx, x0 + 0.34, z1 - m, x1 - 0.34, z1 - m, y + 0.004, "up", step, 0.14);
      // a brass drain and the gold band round its foot
      kit.box(
        x1 - x0 + 0.04,
        0.05,
        z1 - z0 + 0.04,
        GOLD_DEEP,
        (x0 + x1) / 2,
        0.02,
        (z0 + z1) / 2,
        0.015,
        KIND.steel,
      );
    }
  }
  // (the pallets and the crate each float in a black frame of the floor's squares, at the water's line)
  plan.way.forEach((b, step) => {
    if (b.kind !== "pallets" && b.kind !== "crate") return;
    const m = 0.11,
      x0 = b.minX - m,
      x1 = b.maxX + m,
      z0 = b.minZ - m,
      z1 = b.maxZ + m,
      y = 0.085;
    for (const [w, d, x, z] of [
      [x1 - x0, 0.2, (x0 + x1) / 2, z0],
      [x1 - x0, 0.2, (x0 + x1) / 2, z1],
      [0.2, z1 - z0, x0, (z0 + z1) / 2],
      [0.2, z1 - z0, x1, (z0 + z1) / 2],
    ])
      kit.box(w, 0.12, d, INK, x, y - 0.06, z, 0.02, KIND.paint, 0.3);
    squares(ctx, x0, z0, x1, z0, y + 0.004, "up", step, 0.12);
    squares(ctx, x0, z1, x1, z1, y + 0.004, "up", step, 0.12);
    squares(ctx, x0, z0 + 0.14, x0, z1 - 0.14, y + 0.004, "up", step, 0.12);
    squares(ctx, x1, z0 + 0.14, x1, z1 - 0.14, y + 0.004, "up", step, 0.12);
  });
}

// ---- gold sconces, the bench's lamp, the beacon's foot, the way back ------------------------------------------------------------
export function lamps(ctx) {
  const { kit, plan, dress, tank } = ctx;
  for (const [x, y, z] of dress.wallLamps) {
    const far = x > 19,
      s = far ? 0 : Math.sign(z),
      nx = far ? -1 : 0,
      nz = -s,
      wx = far ? VIS.maxX : x,
      wz = far ? z : s > 0 ? VIS.maxZ : z < -9 ? VIS.minZ : ROOM.minZ;
    const px = wx + nx * 0.24,
      pz = wz + nz * 0.24;
    kit.box(
      far ? 0.08 : 0.24,
      0.72,
      far ? 0.24 : 0.08,
      GOLD,
      wx + nx * 0.05,
      y,
      wz + nz * 0.05,
      0.03,
      KIND.steel,
    );
    const shade = new THREE.CylinderGeometry(0.2, 0.09, 0.4, 8);
    shade.translate(px, y + 0.12, pz);
    glow(ctx, shade, 0xffc56a, x + z, -1, 1, 1.15);
    kit.cyl(0.215, 0.215, 0.04, GOLD, px, y + 0.33, pz, KIND.steel, 0.2, 8);
    kit.cyl(0.11, 0.05, 0.16, GOLD, px, y - 0.14, pz, KIND.steel, 0.2, 8);
    kit.rod([wx + nx * 0.06, y - 0.14, wz + nz * 0.06], [px, y - 0.14, pz], 0.03, GOLD, KIND.steel);
  }
  // the bench's lamp: a bent brass arm, its shade looking down on the tools
  const bench = plan.bench,
    bx = bench.minX + 0.3,
    bz = bench.maxZ - 0.3,
    by = BENCH_TOP;
  kit.cyl(0.1, 0.12, 0.05, GOLD, bx, by + 0.025, bz, KIND.steel, 0.3);
  kit.rod([bx, by, bz], [bx + 0.14, by + 0.45, bz + 0.02], 0.025, GOLD, KIND.steel);
  kit.rod([bx + 0.14, by + 0.45, bz + 0.02], [bx - 0.12, by + 0.66, bz - 0.18], 0.025, GOLD, KIND.steel);
  kit.cyl(0.07, 0.17, 0.17, GOLD, bx - 0.17, by + 0.6, bz - 0.22, KIND.steel, 0.25, 16, [-0.3, 0, -0.35]);
  kit.ball(0.075, 0xffd890, bx - 0.19, by + 0.53, bz - 0.23, KIND.glow, 3.5);
  // the two globes over the way back up
  for (const dx of [-0.62, 0.62]) {
    kit.cyl(0.07, 0.07, 0.08, GOLD, UPPER_DOOR.x + dx, LANDING.top + 1.72, ROOM.minZ + 0.14, KIND.steel);
    kit.ball(0.11, 0xffd9a0, UPPER_DOOR.x + dx, LANDING.top + 1.86, ROOM.minZ + 0.15, KIND.glow, 2.2);
  }
  // the beacon on a bracket beside the crack (its dome is the engine's: it pulses)
  const at = beaconAt(tank);
  kit.rod([tank.minX - 0.05, 3.05, tank.minZ + 0.1], [at[0], 3.05, at[2]], 0.035, GOLD, KIND.steel);
  kit.cyl(0.15, 0.17, 0.1, INK, at[0], 3.08, at[2], KIND.paint, 0.5);
}

// ---- odds and ends and the jokes, where the coach never goes -------------------------------------------------------------------
export function clutter(ctx) {
  const { kit, U } = ctx;
  // an extinguisher on the stairs' wall
  kit.cyl(0.13, 0.13, 0.55, 0xc02a24, 4.5, 2.5, ROOM.minZ + 0.2, KIND.paint, 0.2, 14);
  kit.ball(0.13, 0xc02a24, 4.5, 2.77, ROOM.minZ + 0.2);
  kit.cyl(0.05, 0.05, 0.14, INK, 4.5, 2.94, ROOM.minZ + 0.2);
  // the fuse box labelled BASS, with its padlock, and the conduit up from it
  const bass = [9.7, 1.65, VIS.minZ];
  kit.box(1.0, 1.15, 0.22, 0x6a2a86, bass[0], bass[1], bass[2] + 0.12, 0.06, KIND.paint, 0.35);
  kit.box(1.08, 0.08, 0.26, GOLD, bass[0], bass[1] + 0.6, bass[2] + 0.13, 0.02, KIND.steel);
  kit.box(0.16, 0.14, 0.07, GOLD, bass[0] + 0.3, bass[1] - 0.28, bass[2] + 0.27, 0.02, KIND.steel);
  kit.torus(0.06, 0.018, 0xd8d8e0, bass[0] + 0.3, bass[1] - 0.18, bass[2] + 0.27, null, KIND.steel);
  kit.rod(
    [bass[0] - 0.3, bass[1] + 0.6, bass[2] + 0.1],
    [bass[0] - 0.3, 4.3, bass[2] + 0.1],
    0.04,
    GOLD,
    KIND.steel,
  );
  plaque(ctx, "bass", 0.78, 0.34, bass[0], bass[1] + 0.2, bass[2] + 0.235, 0);
  // the sign over the way back up
  plaque(ctx, "door", 1.3, 0.65, UPPER_DOOR.x, LANDING.top + 2.82, ROOM.minZ + 0.1, 0);
  // the boiler's gauge: SLOW, GROOVY, TOO GROOVY
  const gauge = [VIS.maxX - 0.5, 3.05, 3.05];
  kit.cyl(0.64, 0.64, 0.12, GOLD, gauge[0] + 0.07, gauge[1], gauge[2], KIND.steel, 0.2, 24, [
    0,
    0,
    Math.PI / 2,
  ]);
  plaque(ctx, "gauge", 1.14, 1.14, gauge[0] - 0.005, gauge[1], gauge[2], -Math.PI / 2, true);
  // sequinned dance costumes drying on a hot pipe
  const rail = 2.75,
    rz = VIS.maxZ - 0.5;
  kit.rod([10.15, rail, rz], [12.65, rail, rz], 0.06, 0xc0703a, KIND.steel, 0.25);
  for (const x of [10.15, 12.65]) kit.rod([x, rail, rz], [x, rail, VIS.maxZ], 0.045, 0xc0703a, KIND.steel);
  for (const [x, hex, long] of [
    [10.55, PINK, 1.15],
    [11.2, 0xe8b828, 0.75],
    [11.82, CYAN, 1.3],
    [12.35, 0xa050ff, 0.85],
  ]) {
    kit.torus(0.07, 0.012, 0xd8d8e0, x, rail + 0.02, rz, null, KIND.steel);
    kit.rod([x - 0.23, rail - 0.16, rz], [x + 0.23, rail - 0.16, rz], 0.018, 0xd8d8e0, KIND.steel);
    // (a frock: a bodice and a flared skirt, flat as a washed thing hangs)
    for (const [top, bottom, h, y] of [
      [0.22, 0.14, long * 0.42, rail - 0.17 - long * 0.21],
      [0.14, 0.3, long * 0.58, rail - 0.17 - long * 0.71],
    ]) {
      const g = new THREE.CylinderGeometry(top, bottom, h, 9, 1);
      g.scale(1, 1, 0.28);
      g.translate(x, y, rz);
      glow(ctx, g, hex, x, -1, 2);
    }
  }
  // a crate of spare mirror balls in straw by the right wall
  const ball = [9.4, 0.5, VIS.maxZ - 0.9];
  kit.box(1.15, 0.5, 0.9, 0x8a5a2e, ball[0], 0.2, ball[2], 0.04, KIND.wood, 0.7);
  kit.box(1.02, 0.1, 0.78, 0xd8b060, ball[0], 0.46, ball[2], 0.03, KIND.paint, 0.9);
  for (const [dx, dz, r] of [
    [-0.3, 0.05, 0.25],
    [0.18, -0.1, 0.29],
    [0.36, 0.22, 0.17],
  ]) {
    mirrorBall(ctx, r, ball[0] + dx, 0.5 + r * 0.8, ball[2] + dz);
  }
}

// ---- pipes: copper and gold overhead, bronze standing pipes with red wheels ----------------------------------------------------
export function pipes(ctx) {
  const { kit, tank, dress } = ctx;
  const { COPPER, IRON } = dress.colours.machine;
  const far = VIS.maxX - 0.75,
    right = VIS.maxZ - 0.75,
    left = VIS.minZ + 0.75;
  const run = (a, b, r, color) => {
    kit.rod(a, b, r, color, KIND.steel, 0.22, 12);
  };
  run([far, 5.15, VIS.minZ], [far, 5.15, VIS.maxZ], 0.15, GOLD);
  run([VIS.minX + 3, 5.15, right], [far, 5.15, right], 0.15, GOLD);
  run([STEP_X, 5.15, left], [far, 5.15, left], 0.15, GOLD);
  // drops into the tanks, each with its red wheel
  for (const [x, z, top] of [
    [18.4, -8.6, 3.4],
    [18.4, -5.8, 3.0],
    [18.5, 0.0, 2.6],
    [18.5, 2.4, 2.6],
  ]) {
    run([far, 5.15, z], [x, 5.15, z], 0.1, COPPER);
    run([x, 5.15, z], [x, top - 0.1, z], 0.1, COPPER);
    kit.ball(0.12, COPPER, x, 5.15, z, KIND.steel);
    kit.flange(x, (5.15 + top) / 2, z, 0.1, GOLD, "y");
    kit.wheel(x - 0.28, (5.15 + top) / 2 + 0.3, z, 0.18, "x");
    kit.rod([x - 0.28, (5.15 + top) / 2 + 0.3, z], [x, (5.15 + top) / 2 + 0.3, z], 0.035, IRON);
  }
  // the leaking tank's own feed
  const tx = (tank.minX + tank.maxX) / 2,
    tz = (tank.minZ + tank.maxZ) / 2;
  run([far, 5.4, tz + 0.5], [tx, 5.4, tz + 0.5], 0.16, COPPER);
  run([tx, 5.4, tz + 0.5], [tx, tank.top - 0.3, tz + 0.5], 0.16, COPPER);
  kit.ball(0.19, COPPER, tx, 5.4, tz + 0.5, KIND.steel);
  for (const [x, z] of dress.posts) {
    kit.rod([x, SUNK, z], [x, ROOM.wall + 1, z], 0.14, BRONZE, KIND.steel, 0.3, 14);
    for (const y of [0.22, 2.2, 4.4]) kit.flange(x, y, z, 0.14, GOLD_DEEP, "y");
    kit.wheel(x - 0.32, 1.35, z, 0.22, "x");
    kit.rod([x - 0.32, 1.35, z], [x, 1.35, z], 0.04, IRON);
  }
}

// ---- the mirror ball, the glowing mesh, the textured things --------------------------------------------------------------------
export function extra(ctx) {
  const { live, kit, w, U, dress, plan } = ctx,
    T = pictures(),
    S = store(ctx);
  // the ball on its chain, over the water near the far wall
  mirrorBall(ctx, BALL.r, BALL.x, BALL.y, BALL.z);
  const balls = new THREE.Mesh(mergeGeometries(S.balls), ballMaterial(U));
  balls.name = "plant-disco-balls";
  live.add(balls);
  const words = roomSigns(w);
  if (words) {
    const signs = new THREE.Mesh(
      mergeGeometries(S.signs),
      new THREE.MeshBasicMaterial({ map: words, transparent: true, color: 0xf4eef4 }),
    );
    signs.name = "plant-disco-signs";
    live.add(signs);
  }
  kit.rod([BALL.x, BALL.y + BALL.r, BALL.z], [BALL.x, ROOM.wall + 2, BALL.z], 0.03, GOLD, KIND.steel);
  kit.cyl(0.18, 0.18, 0.16, GOLD, BALL.x, BALL.y + BALL.r, BALL.z, KIND.steel, 0.2);

  // which step of the way the coach is on: its next two glow brightest (dress.sync)
  U.uDiscoStep = { value: -1 };
  const lights = new THREE.Mesh(mergeGeometries(S.lights), lightsMaterial(U));
  lights.name = "plant-disco-lights";
  live.add(lights);

  const marble = new THREE.MeshStandardMaterial({
    color: T ? 0xffffff : 0x2a2434,
    map: T?.surf_marble_black_c || null,
    normalMap: T?.surf_marble_black_n || null,
    roughness: 0.14,
  });
  // (black with gold veins: the picture's pale veins warmed and lifted)
  if (T) marble.color.setRGB(2.7, 2.0, 1.25);
  after(ctx.lit(marble, "marble"), "marble", MARBLE_GLSL);
  const slabs = new THREE.Mesh(mergeGeometries(S.marble), marble);
  slabs.name = "plant-disco-marble";
  live.add(slabs);

  const velvet = new THREE.MeshStandardMaterial({ color: 0x57188a, roughness: 0.82 });
  if (T?.quilt) {
    // (the quilting is 0.9 m to a repeat in the club; the walls' pictures are laid a metre to a metre)
    velvet.map = repeated(w, T.quilt, 1 / 1.75);
    velvet.normalMap = repeated(w, T.quilt_n, 1 / 1.75);
    velvet.normalScale.set(1.4, 1.4);
    velvet.color.set(0x5c1b8a);
  }
  after(ctx.lit(velvet, "velvet"), "velvet", WALL_GLSL, {
    tDiscoMirror: { value: T?.mirrortile || blank(w) },
  });
  const walls = new THREE.Mesh(mergeGeometries(S.walls), velvet);
  walls.name = "plant-disco-walls";
  live.add(walls);
  for (const list of Object.values(S)) for (const g of list) g.dispose();
  live.userData.disco = { step: -1, glasses: glasses(ctx) };
}
// A venue picture laid at another scale: a second view of the same picture on the graphics card, freed with the venue.
function repeated(w, texture, k) {
  const t = texture.clone();
  t.repeat.set(k, k);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  w.textures?.push(t);
  return t;
}
function blank(w) {
  const t = new THREE.DataTexture(new Uint8Array([140, 140, 150, 255]), 1, 1);
  t.needsUpdate = true;
  w.textures?.push(t);
  return t;
}

// The rubber duck's sunglasses (they follow it about: dress.sync): one mesh.
function glasses({ live, dress }) {
  const parts = [],
    colour = new THREE.Color();
  const add = (geo, hex, x, z) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute("uv");
    g.translate(x, 0, z);
    colour.set(hex);
    const n = g.attributes.position.count,
      c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.set([colour.r, colour.g, colour.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    parts.push(g);
  };
  // (the duck is 0.48 m tall and looks along +z of its own: its eyes about two thirds up)
  for (const x of [-0.068, 0.068]) {
    add(new THREE.CircleGeometry(0.06, 12), 0x0a0610, x, 0.002);
    add(new THREE.RingGeometry(0.06, 0.08, 12), PINK, x, 0.003);
  }
  add(new THREE.BoxGeometry(0.05, 0.016, 0.01), PINK, 0, 0);
  const g = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshBasicMaterial({ vertexColors: true }));
  for (const p of parts) p.dispose();
  g.name = "plant-duck-shades";
  g.visible = !!dress.duck;
  live.add(g);
  return g;
}

// ---- the floor under the flood ---------------------------------------------------------------------------------------------------
export function bed(ctx) {
  const T = pictures(),
    geo = new THREE.PlaneGeometry(VIS.maxX - SHELL.nearX, VIS.maxZ - VIS.minZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate((SHELL.nearX + VIS.maxX) / 2, 0, (VIS.minZ + VIS.maxZ) / 2);
  return new THREE.Mesh(geo, bedMaterial(ctx.U, T?.surf_disco_glass_c || null));
}

// ---- every frame a coach is down: nothing made -----------------------------------------------------------------------------------
export function sync(w, art, sim) {
  const live = art.floor.parent,
    D = live.userData.disco;
  if (!D) return;
  const plan = art.plan,
    c = sim.coach;
  if (c.below) {
    const x = c.x,
      z = c.z - 160;
    if (x < plan.dry.maxX && z < plan.dry.maxZ) D.step = -1;
    else if ((c.ground || 0) > 0.2)
      for (let i = 0; i < plan.way.length; i++) {
        const b = plan.way[i];
        if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) D.step = i;
      }
  }
  art.U.uDiscoStep.value = D.step;
  const duck = art.duck,
    shades = D.glasses;
  if (!shades.visible) return;
  const a = duck.rotation.y;
  shades.position.set(
    duck.position.x + Math.sin(a) * 0.16,
    duck.position.y + 0.385,
    duck.position.z + Math.cos(a) * 0.16,
  );
  shades.rotation.y = a;
}
