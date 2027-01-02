// The plant room's camera (the leak, README "The leak": the camera): from every place the coach can stand, hop or swing in the room
// the picture's edges stay inside the room. A sweep over the plan (every reachable spot on a grid, standing, mid-jump, on the
// pipe, at rest and running every way, in three window shapes), each picture's edge sampled as rays and marched through the room's
// shell: a ray that comes to the floor or a wall is the room; one that leaves over a wall's top where there is no wall, or by the
// open side, is the void. Every room's plan (2 January 2027: three of them, dist/leak-rooms/). Also: the camera is never turned (screen up stays +x, so the controls mean the same), the coach at the
// door is in the left third of the picture with the room ahead of him, and it moves smoothly as he walks on. In the two newer
// rooms, from every take-off spot, standing still, the next landing spot is in the picture (their plans' `leans`).
//   node leak-camera-check.mjs           the check
//   node leak-camera-check.mjs --before  the same sweep of the camera and room as they were before 14 December 2026 (a report)
import assert from "node:assert/strict";
import {
  LEAK_BASE,
  ROOM,
  SHELL,
  BELOW_CAM,
  SPAWN,
  PLANS,
  groundAt,
  blockedAt,
  belowAhead,
  belowRig,
} from "./dist/leak-plan.mjs";

const OLD = process.argv.includes("--before");
// The room as it was drawn: the open side at x = -1 and the walls 6.4 m high, nothing above them (now they rise to 12 m, the last 1.5 dark).
const shell = OLD
  ? {
      nearX: -1,
      farX: SHELL.farX,
      leftZ: SHELL.leftZ,
      rightZ: SHELL.rightZ,
      stairX: SHELL.stairX,
      tall: ROOM.wall,
      open: true,
    }
  : { ...SHELL, lit: SHELL.tall - 1.5, open: false };
// The camera as it was: behind and above, never to his right (belowRig without the sidestep).
function rigOld(h, cx, cz, ax, az, out) {
  const rz = cz + az - LEAK_BASE.z,
    z = Math.max(ROOM.minZ + 1.2, Math.min(ROOM.maxZ - 1.2, rz)),
    x = Math.min(cx + ax, LEAK_BASE.x + ROOM.maxX - 1.5);
  out.lx = x + 0.9;
  out.ly = h + 0.8;
  out.lz = LEAK_BASE.z + z + (rz - z) * 0.6;
  out.px = x - 4.3;
  out.py = h + 4.1;
  out.pz = LEAK_BASE.z + z;
  return out;
}
let plan = PLANS.aquatic;
const rig = OLD ? rigOld : (h, cx, cz, ax, az, out) => belowRig(h, cx, cz, ax, az, out, plan);

// Whether a point (room frame) is inside the room's footprint: the box, less the corner left of the stairs' wall.
const inside = (x, z) =>
  x >= shell.nearX &&
  x <= shell.farX &&
  z >= shell.leftZ &&
  z <= shell.rightZ &&
  !(x < shell.stairX && z < ROOM.minZ);
// 'floor', 'wall', 'dark' (a wall's dark top above the lit wall), or 'void' (over a wall's top, or out of the open side).
function march(px, py, pz, dx, dy, dz) {
  let x = px,
    y = py,
    z = pz,
    seenDark = false;
  for (let i = 0; i < 900; i++) {
    const nx = x + dx * 0.1,
      ny = y + dy * 0.1,
      nz = z + dz * 0.1;
    if (ny <= 0) return seenDark ? "floor" : "floor";
    if (!inside(nx, nz)) {
      if (shell.open && nx < shell.nearX) return "void";
      return ny <= shell.lit ? "wall" : ny <= shell.tall ? "dark" : "void";
    }
    if (ny > shell.tall) return "void";
    x = nx;
    y = ny;
    z = nz;
  }
  return "void";
}
function look(h, cx, cz, vx, vz, pole, aspect) {
  const { ax, az } = belowAhead(vx, vz, pole),
    o = rig(h, cx, cz, ax, az, {}),
    // (the camera's frame: forward, right, up)
    f = [o.lx - o.px, o.ly - o.py, o.lz - o.pz],
    fl = Math.hypot(...f);
  f[0] /= fl;
  f[1] /= fl;
  f[2] /= fl;
  // right = f × up(0,1,0) (three's lookAt: x of the camera)
  let r = [f[1] * 0 - f[2] * 1, f[2] * 0 - f[0] * 0, f[0] * 1 - f[1] * 0];
  r = [-f[2], 0, f[0]];
  const rl = Math.hypot(...r);
  r = r.map((v) => v / rl);
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  return { o, f, r, u, tv: Math.tan((BELOW_CAM.fov / 2) * (Math.PI / 180)), aspect };
}
const out = { floor: 0, wall: 0, dark: 0, void: 0 };
function sweep(label, spots, aspects) {
  const bad = [];
  let maxYaw = 0,
    worst = 0;
  for (const [h, cx, cz, vx, vz, pole] of spots)
    for (const aspect of aspects) {
      const L = look(h, cx, cz, vx, vz, pole, aspect),
        th = L.tv * aspect;
      maxYaw = Math.max(maxYaw, Math.abs(Math.atan2(L.f[2], L.f[0])));
      let voids = 0;
      // (the picture's edge: 24 rays along each side)
      for (let i = 0; i < 24 * 4; i++) {
        const t = ((i % 24) / 23) * 2 - 1,
          side = Math.floor(i / 24),
          nx = side === 0 ? -1 : side === 1 ? 1 : t,
          ny = side === 2 ? -1 : side === 3 ? 1 : t,
          d = [
            L.f[0] + nx * th * L.r[0] + ny * L.tv * L.u[0],
            L.f[1] + nx * th * L.r[1] + ny * L.tv * L.u[1],
            L.f[2] + nx * th * L.r[2] + ny * L.tv * L.u[2],
          ],
          dl = Math.hypot(...d),
          res = march(L.o.px - LEAK_BASE.x, L.o.py, L.o.pz - LEAK_BASE.z, d[0] / dl, d[1] / dl, d[2] / dl);
        out[res]++;
        if (res === "void") voids++;
      }
      if (voids) {
        worst = Math.max(worst, voids);
        if (bad.length < 3)
          bad.push(
            `${label} h=${h} at ${cx.toFixed(2)},${(cz - LEAK_BASE.z).toFixed(2)} v=${vx},${vz} aspect ${aspect.toFixed(2)}: ${voids} of 96 edge rays see the void`,
          );
      }
    }
  return { bad, maxYaw, worst };
}
for (plan of Object.values(PLANS)) {
  // Every reachable place: a grid over the plan, standing on what is there; on the pipe along it.
  const spots = [],
    jumps = [],
    pole = [];
  Object.assign(out, { floor: 0, wall: 0, dark: 0, void: 0 });
  for (let x = 0.3; x <= ROOM.maxX - 0.3; x += 0.7)
    for (let z = ROOM.minZ + 0.3; z <= ROOM.maxZ - 0.3; z += 0.7) {
      const g = groundAt(plan, x, z, 3);
      if (blockedAt(plan, x, z, g)) continue;
      for (const [vx, vz] of [
        [0, 0],
        [4.5, 0],
        [-4.5, 0],
        [0, 4.5],
        [0, -4.5],
        [4.5, 4.5],
        [-4.5, -4.5],
        [4.5, -4.5],
        [-4.5, 4.5],
      ]) {
        spots.push([g, x + LEAK_BASE.x, z + LEAK_BASE.z, vx, vz, false]);
        if (vx === 0 || vz === 0) jumps.push([g + 0.4, x + LEAK_BASE.x, z + LEAK_BASE.z, vx, vz, false]);
      }
    }
  // (on a pipe: hands on it, the swing's widest a little either side, the camera held at its own height)
  for (const P of plan.poles)
    for (let x = P.minX; x <= P.maxX; x += 0.5)
      for (const dz of [-1.4, 0, 1.4]) pole.push([1, x + LEAK_BASE.x, P.z + dz + LEAK_BASE.z, 0, 0, true]);
  const aspects = [4 / 3, 16 / 9, 16 / 10, 21 / 9];
  const a = sweep("standing", spots, aspects),
    b = sweep("jumping", jumps, aspects),
    c = sweep("on the pipe", pole, aspects);
  const places = spots.length + jumps.length + pole.length;
  console.log(
    `${plan.id}${OLD ? " (before)" : ""}: ${places} places x ${aspects.length} window shapes; picture-edge rays: ${out.floor} floor, ${out.wall} wall, ${out.dark} dark wall, ${out.void} void`,
  );
  for (const r of [a, b, c]) for (const m of r.bad) console.log("  " + m);
  console.log(
    `  steepest turn from +x: ${((Math.max(a.maxYaw, b.maxYaw, c.maxYaw) * 180) / Math.PI).toFixed(1)} degrees`,
  );
  if (OLD) continue;

  assert.equal(out.void, 0, "every picture's edge is the room");
  // 1) turned by no more than it was (the small yaw is the look at a coach past the camera's clamp, at the right wall)
  const yaw = (Math.max(a.maxYaw, b.maxYaw, c.maxYaw) * 180) / Math.PI;
  assert.ok(yaw < 12.5, `the camera turns ${yaw.toFixed(1)} degrees at most`);
  // 2) the first view: the coach on the landing is in the left third and the room is ahead of him
  for (const aspect of [16 / 9, 16 / 10, 4 / 3]) {
    const L = look(LEAD(), SPAWN.x + LEAK_BASE.x, SPAWN.z + LEAK_BASE.z, 0, 0, false, aspect),
      v = [SPAWN.x - L.o.px + LEAK_BASE.x, 1.0 + LANDING_TOP() - L.o.py, SPAWN.z - L.o.pz + LEAK_BASE.z],
      dep = v[0] * L.f[0] + v[1] * L.f[1] + v[2] * L.f[2],
      ndcX = (v[0] * L.r[0] + v[1] * L.r[1] + v[2] * L.r[2]) / dep / (L.tv * aspect);
    assert.ok(
      ndcX > -0.6 && ndcX < -0.2,
      `the coach at the door is in the left third (ndc ${ndcX.toFixed(2)}, aspect ${aspect.toFixed(2)})`,
    );
  }
  function LEAD() {
    return 2.6;
  }
  function LANDING_TOP() {
    return 2.6;
  }
  // 3) smooth: walking across the room, the camera never jumps more than the coach moved (a plan's lean slides it a little more)
  {
    const slide = plan.leans.reduce((m, l) => Math.max(m, (1.5 * Math.abs(l.dz)) / l.rz), 0);
    for (const x of [5, ...plan.leans.map((l) => l.x)]) {
      let prev = null,
        worst = 0;
      for (let z = ROOM.minZ + 0.3; z <= ROOM.maxZ - 0.3; z += 0.05) {
        const o = rig(0.3, x + LEAK_BASE.x, z + LEAK_BASE.z, 0, 0, {});
        if (prev) worst = Math.max(worst, Math.abs(o.pz - prev.pz), Math.abs(o.lz - prev.lz));
        prev = o;
      }
      assert.ok(
        worst <= 0.05 * (1.01 + slide) + 0.07,
        `${plan.id}: the sidestep is smooth (${worst.toFixed(3)} m per 5 cm at x ${x})`,
      );
    }
  }
  // 4) the shell is the shell the view draws (leak-view.mjs reads SHELL), and the plan's boxes are inside it
  for (const p of plan.platforms)
    assert.ok(
      p.minX >= shell.nearX && p.maxX <= shell.farX && p.minZ >= shell.leftZ && p.maxZ <= shell.rightZ,
    );
  // 5) from every take-off spot, standing still, where the jump sets him down is in the picture: well inside on a wide screen,
  // inside it at 4:3. (The Aquatic Centre's room, the first, has no leans and is left as it was; its pipe's landing is near the edge.)
  if (plan.id === "aquatic") continue;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)),
    inset = (b, p, m) => ({ x: cl(p.x, b.minX + m, b.maxX - m), z: cl(p.z, b.minZ + m, b.maxZ - m) });
  let prev = { ...plan.dry, top: 0 },
    widest = 0;
  for (const b of plan.way) {
    let from, to;
    if (b.via === "pole") {
      const P = plan.poles[b.pole],
        mid = (b.minZ + b.maxZ) / 2,
        dir = Math.sign(mid - P.z),
        x = cl((P.minX + P.maxX) / 2, Math.max(prev.minX, b.minX) + 0.3, Math.min(prev.maxX, b.maxX) - 0.3);
      from = { x, z: dir > 0 ? prev.maxZ - 0.3 : prev.minZ + 0.3 };
      // (where a pumped swing sets him down: the island's middle, no further than 5 m past the pipe)
      to = { x, z: P.z + dir * Math.min(Math.abs(mid - P.z), 5) };
    } else {
      to = inset(b, inset(prev, { x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 }, 0.35), 0.6);
      from = inset(prev, to, 0.35);
    }
    for (const [aspect, most] of [
      [16 / 9, 0.72],
      [4 / 3, 1],
    ]) {
      const L = look(prev.top, from.x + LEAK_BASE.x, from.z + LEAK_BASE.z, 0, 0, false, aspect),
        v = [to.x + LEAK_BASE.x - L.o.px, b.top - L.o.py, to.z + LEAK_BASE.z - L.o.pz],
        dep = v[0] * L.f[0] + v[1] * L.f[1] + v[2] * L.f[2],
        ndcX = (v[0] * L.r[0] + v[1] * L.r[1] + v[2] * L.r[2]) / dep / (L.tv * aspect);
      if (aspect > 1.5) widest = Math.max(widest, Math.abs(ndcX));
      assert.ok(
        Math.abs(ndcX) <= most,
        `${plan.id}: the landing on the ${b.kind} is in the picture (ndc ${ndcX.toFixed(2)}, aspect ${aspect.toFixed(2)})`,
      );
    }
    prev = b;
  }
  console.log(`  every next landing within ${widest.toFixed(2)} of half the width from its take-off at 16:9`);
}
console.log("leak-camera-check ok");
