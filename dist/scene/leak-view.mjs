// The leak, drawn (5 December 2026, incidents/leak.mjs): the PLANT ROOM door on the Aquatic Centre's deck, the plant room under the
// pool (leak-plan.mjs: its stairs, its flooded floor and the dry spots in it, the workbench and the hammer, the overhead pipe, the
// leaking tank and its spray), the pool's water falling and coming back, and the swimmers in it with it. A pure view of the
// simulation: nothing here moves the shift.
//
// The room is built with the venue (only where the venue has a plant room), a few merged meshes (scene.mjs batchStatic, kept in the
// room's own batches so the room hides with them) round the asset agent's models (dist/assets/leak/, through prop-models.mjs: each
// stands in as a code-built box or cylinder until it is in, or for good with ?nomodels). No light of its own: the venue's own sun,
// fill and sky light reach it (it has no ceiling, and no wall on the camera's side, like a doll's house), and its lamps are
// glowing shapes. It is hidden unless a coach is down there. The water's streams and the tank's spray are shaders: nothing is made
// in a frame.
import { THREE } from "./kit.mjs";
import { propModel, loadProp, carriedModel, propTemplate } from "./prop-models.mjs";
import { mosaicTexture } from "./textures.mjs";
import {
  LEAK_BASE,
  ROOM,
  PLATFORMS,
  POLE,
  HAMMER,
  CRACK,
  SPRAY,
  UPPER_DOOR,
  SWING,
  LANDING,
  PLINTH,
  DRY,
  SHELL,
} from "../leak-plan.mjs";
import { waterDrop, LEAK_TUNING } from "../incidents/leak.mjs";

// The models of the room (prop-models.mjs PROP_FILES "leak-*"), loaded with the venue (app.mjs VENUE_LOADS).
export const LEAK_MODELS = [
  "leak-tank-leaking",
  "leak-tank",
  "leak-boiler",
  "leak-pump",
  "leak-workbench",
  "leak-crate",
  "leak-pallet",
  "leak-barrel",
  "leak-valve",
  "leak-door",
];
export const loadLeakModels = () => Promise.all(LEAK_MODELS.map((name) => loadProp(name)));

// What each kind of box in the plan is drawn as: its model, how it is turned (the models face +z: a turn of -π/2 faces the near
// side, -x), and the colour of its stand-in.
const KINDS = {
  // (a big platform is a few of them side by side, `tile` by `tile`, and `stack` high: pallets as they are, not one stretched)
  pallet: { model: "leak-pallet", color: 0xb88a52, tile: 2 },
  pallets: { model: "leak-pallet", color: 0xb88a52, tile: 2, stack: 2 },
  crate: { model: "leak-crate", color: 0xa8743f, tile: 2 },
  bench: { model: "leak-workbench", color: 0x6e5a44, turn: -Math.PI / 2 },
  tank: { model: "leak-tank-leaking", color: 0x8fa4b0, round: true, turn: -Math.PI / 2 },
  boiler: { model: "leak-boiler", color: 0xb5463a, round: true },
  pump: { model: "leak-pump", color: 0x3f6f9f },
  spare: { model: "leak-tank", color: 0x9aaab4, round: true },
  barrel: { model: "leak-barrel", color: 0x2f6aa8, round: true },
};
const CONCRETE = 0x8d9497,
  STEEL = 0x9aa6ad,
  PIPE = 0xc9762f,
  WATER_TINT = new THREE.Color(0x4fb3d9);

const STREAM_VERTEX = `
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
// Shallow running water over the floor: ripples carried along its flow, foam at its edges, fading out as the floor drains.
const STREAM_FRAGMENT = `
uniform float uTime;
uniform float uFlood;
uniform vec2 uFlow;
uniform vec2 uSize;
uniform vec3 uTint;
uniform vec4 uRim;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vec2 p = vWorld.xz - uFlow * uTime * 1.4;
  float r = sin(p.x * 3.1 + sin(p.y * 2.3) * 1.3) * sin(p.y * 2.7 - sin(p.x * 1.9) * 1.1);
  float r2 = sin(p.x * 7.3 - p.y * 5.1 + uTime * 2.0) * 0.5 + 0.5;
  // (the bright rim only on the sides that meet something dry: water against water has no seam)
  vec4 d = vec4(vUv.x * uSize.x, (1.0 - vUv.x) * uSize.x, (1.0 - vUv.y) * uSize.y, vUv.y * uSize.y) + (1.0 - uRim) * 1e3;
  float edge = 1.0 - smoothstep(0.0, 0.22, min(min(d.x, d.y), min(d.z, d.w)));
  vec3 c = uTint * (0.8 + r * 0.12) + vec3(0.9, 0.97, 1.0) * (pow(max(r, 0.0), 6.0) * 0.5 + r2 * 0.06 + edge * 0.35);
  gl_FragColor = vec4(c, (0.55 + edge * 0.25) * uFlood);
}`;
// The drain's whirlpool: spiral arms turning in to the middle, fading at the rim.
const SWIRL_FRAGMENT = `
uniform float uTime;
uniform float uOn;
varying vec2 vUv;
void main() {
  vec2 p = vUv - 0.5;
  float r = length(p) * 2.0;
  float a = atan(p.y, p.x);
  float arms = sin(a * 3.0 + r * 9.0 - uTime * 3.0);
  float s = smoothstep(0.55, 1.0, arms) * (1.0 - smoothstep(0.55, 1.0, r)) * smoothstep(0.02, 0.15, r);
  float eye = (1.0 - smoothstep(0.0, 0.16, r)) * 0.55;
  gl_FragColor = vec4(mix(vec3(0.85, 0.97, 1.0), vec3(0.02, 0.2, 0.28), eye), (s * 0.55 + eye) * uOn);
}`;
// The spray from the crack: drops on parabolas out to SPRAY, each its own phase; all in the vertex shader.
const SPRAY_VERTEX = `
uniform float uTime;
uniform float uOn;
uniform vec3 uFrom;
uniform vec3 uTo;
attribute vec3 seed;
varying float vLife;
void main() {
  float t = fract(uTime * (0.8 + seed.x * 0.6) + seed.y);
  // (most drops in the arc out to the splash; one in five bouncing up from it)
  float bounce = step(0.8, seed.z);
  vec3 to = uTo + vec3(seed.z - 0.5, 0.0, seed.x - 0.5) * 0.9;
  vec3 arc = mix(uFrom, to, t);
  arc.y = uFrom.y + (to.y - uFrom.y) * t + 2.2 * t * (1.0 - t) * (0.7 + seed.x * 0.5);
  vec3 hop = uTo + vec3((seed.x - 0.5) * 1.6 * t, 1.8 * t * (1.0 - t) * (0.5 + seed.y), (seed.y - 0.5) * 1.6 * t);
  vec3 p = mix(arc, hop, bounce);
  vLife = (1.0 - t * 0.6) * uOn;
  vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
  gl_PointSize = (110.0 + seed.y * 120.0) / -mv.z * uOn;
  gl_Position = projectionMatrix * mv;
}`;
const SPRAY_FRAGMENT = `
varying float vLife;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float a = smoothstep(0.5, 0.1, length(d)) * vLife;
  gl_FragColor = vec4(0.8, 0.93, 1.0, a * 0.8);
}`;

// A model fitted to a box of the plan (its own frame: `w` across x, `h` tall, `d` across z), on its stand-in until it is in.
function fitted(w, name, size, turn, standIn) {
  const g = propModel(name, {}, standIn);
  g.userData.fit = { size, turn, done: false };
  w.leakFits.push(g);
  fitNow(g);
  return g;
}
const _box = new THREE.Box3(),
  _size = new THREE.Vector3();
function fitNow(g) {
  const f = g.userData.fit,
    holder = g.getObjectByName("prop-model");
  if (f.done || !holder) return;
  f.done = true;
  holder.rotation.y = 0;
  holder.scale.set(1, 1, 1);
  holder.updateMatrixWorld(true);
  _box.setFromObject(holder);
  // (in the group's frame: the group's own place taken off)
  g.updateMatrixWorld(true);
  _box.applyMatrix4(new THREE.Matrix4().copy(g.matrixWorld).invert());
  _box.getSize(_size);
  // its own x and z are the plan's z and x when it is turned a quarter
  const quarter = Math.abs(Math.sin(f.turn || 0)) > 0.5,
    sx = (quarter ? f.size.d : f.size.w) / Math.max(1e-3, _size.x),
    sy = f.size.h / Math.max(1e-3, _size.y),
    sz = (quarter ? f.size.w : f.size.d) / Math.max(1e-3, _size.z);
  holder.scale.set(sx, sy, sz);
  holder.rotation.y = f.turn || 0;
  holder.position.y = -_box.min.y * sy;
}

// The deck's door and the plant room, built with the venue (scene.mjs build, before the static meshes are merged).
export function buildLeakRoom(w, venue) {
  w.leakRoom = null;
  w.leakDoor = null;
  w.leakFits = [];
  if (!venue.leak) return;
  buildDeckDoor(w, venue.leak.door);
  // (its meshes merge into batches of its own, hidden with it: `owner`, at the world's origin, as batchStatic puts every batch in
  // world space; the room inside it at its place)
  const owner = new THREE.Group();
  owner.name = "plant-room";
  owner.userData.batchOwner = true;
  w.scene.add(owner);
  const room = new THREE.Group();
  room.position.set(LEAK_BASE.x, 0, LEAK_BASE.z);
  owner.add(room);
  const live = new THREE.Group(); // (what moves or shows and hides: never merged)
  live.name = "plant-room-live";
  room.add(live);
  w.liveProps.push(live);
  const textures = roomTextures(w);
  // The floor and the walls (none on the camera's side, no ceiling: the camera looks in from above and behind). The walls stand
  // a band beyond where the coach can go (`ROOM`, the plan's): the band is full of machinery (`dressRoom`), so the room's edge is
  // the tanks, boilers and railings, never an invisible wall.
  // (the floor and the side walls run back to `SHELL.nearX`, behind the camera's farthest place: the room is never seen from
  // beyond its edge, and what a view over a wall's top meets is dark wall, never the void: leak-camera-check.mjs)
  const V = VIS,
    N = SHELL.nearX,
    W = V.maxX - N,
    D = V.maxZ - V.minZ;
  const floorMat = new THREE.MeshStandardMaterial({
    color: textures.floor ? 0xd6d8d6 : 0x7b8387,
    map: textures.floor,
    roughness: 0.85,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((N + V.maxX) / 2, 0, (V.minZ + V.maxZ) / 2);
  // (its picture keeps its scale: the plane is longer, the picture repeats the more)
  floor.geometry.attributes.uv.array.forEach(
    (v, i, a) => i % 2 === 0 && (a[i] = (v * W) / (V.maxX - V.minX)),
  );
  floor.receiveShadow = true;
  room.add(floor);
  const wallMat = new THREE.MeshStandardMaterial({
    color: textures.wall ? 0xe9ece6 : 0xd8ddd2,
    map: textures.wall,
    roughness: 0.9,
  });
  const topMat = new THREE.MeshStandardMaterial({ color: 0x252b2f, roughness: 0.95 });
  // (the walls rise to the shell's top, dark over their last 1.5 m: the camera on the landing stands above the plan's 6.4 m and
  // looks along the wall, so what is over it is wall too, never the void; the picture keeps its scale)
  const H = SHELL.tall - 1.5;
  const wall = (len, x, z, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, H), wallMat);
    m.position.set(x, H / 2, z);
    m.rotation.y = ry;
    m.receiveShadow = true;
    room.add(m);
    if (textures.wall)
      m.geometry.attributes.uv.array.forEach(
        (v, i, a) => (a[i] = i % 2 === 0 ? v * (len / 3) : (v * H) / ROOM.wall),
      );
    // (the top of the wall in shadow, where a ceiling would be: the room's edge darker than its middle)
    const t = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.5), topMat);
    t.position.set(x + Math.sin(ry) * 0.01, H + 0.75, z + Math.cos(ry) * 0.01);
    t.rotation.y = ry;
    room.add(t);
    return m;
  };
  wall(D, V.maxX, (V.minZ + V.maxZ) / 2, -Math.PI / 2); // the far wall
  wall(V.maxX - N, (N + V.maxX) / 2, V.maxZ, Math.PI); // the right wall
  wall(VIS_STEP - N, (N + VIS_STEP) / 2, ROOM.minZ, 0); // the left wall at the stairs
  wall(D, N, (V.minZ + V.maxZ) / 2, Math.PI / 2); // the back wall, behind the camera
  wall(V.maxX - VIS_STEP, (VIS_STEP + V.maxX) / 2, V.minZ, 0); // the left wall beyond them, set back
  wall(ROOM.minZ - V.minZ, VIS_STEP, (ROOM.minZ + V.minZ) / 2, -Math.PI / 2); // (the step between them)
  // A kerb along the open side, so the floor does not end in a knife edge.
  w.box(0.25, 0.35, D, CONCRETE, N + 0.12, 0.17, (V.minZ + V.maxZ) / 2, 0.03, room);
  // The boxes of the plan: stairs and landing in concrete, the dry spots and machines as their models.
  for (const b of PLATFORMS) {
    const cx = (b.minX + b.maxX) / 2,
      cz = (b.minZ + b.maxZ) / 2,
      bw = b.maxX - b.minX,
      bd = b.maxZ - b.minZ;
    if (b.kind === "step" || b.kind === "landing" || b.kind === "plinth" || b.kind === "island") {
      const pad = b.kind === "plinth" || b.kind === "island";
      w.box(bw, b.top, bd, pad ? 0x9aa0a2 : CONCRETE, cx, b.top / 2, cz, 0.02, room);
      // (a yellow nosing on every step; a hazard band round the plinth's top)
      if (b.kind === "step") w.box(0.08, 0.025, bd, 0xe8c23a, b.minX + 0.04, b.top + 0.003, cz, 0, room);
      if (pad)
        for (const [x, z, sx, sz] of [
          [b.minX + 0.08, cz, 0.16, bd],
          [cx, b.minZ + 0.08, bw, 0.16],
          [cx, b.maxZ - 0.08, bw, 0.16],
        ])
          w.box(sx, 0.02, sz, 0xe8c23a, x, b.top + 0.002, z, 0, room);
      continue;
    }
    const k = KINDS[b.kind];
    if (!k) continue;
    const n = k.tile || 1,
      up = k.stack || 1,
      tw = bw / n,
      td = bd / n,
      th = b.top / up;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        for (let l = 0; l < up; l++) {
          const size = { w: tw - (n > 1 ? 0.04 : 0), h: th, d: td - (n > 1 ? 0.04 : 0) };
          const g = fitted(
            w,
            k.model,
            size,
            (k.turn || 0) + (n > 1 ? ((i + j + l) % 2) * Math.PI : 0),
            (stand) => {
              if (k.round)
                w.cyl(Math.min(bw, bd) / 2, Math.min(bw, bd) / 2, b.top, k.color, 0, b.top / 2, 0, stand, 18);
              else w.box(size.w, th, size.d, k.color, 0, th / 2, 0, 0.03, stand);
            },
          );
          g.position.set(b.minX + tw * (i + 0.5), th * l, b.minZ + td * (j + 0.5));
          live.add(g);
        }
  }
  // The handrail of the stairs, on their open side.
  const rail = 0xe0b23a;
  const RZ = LANDING.maxZ - 0.05;
  w.rod([0.3, LANDING_TOP + 1, RZ], [2.0, LANDING_TOP + 1, RZ], 0.03, rail, room);
  w.rod([2.0, LANDING_TOP + 1, RZ], [5.6, 1.2, RZ], 0.03, rail, room);
  for (const [x, y] of [
    [0.3, LANDING_TOP],
    [2.0, LANDING_TOP],
    [3.8, 1.4],
    [5.5, 0.2],
  ])
    w.rod([x, y, RZ], [x, y + 1.0, RZ], 0.03, rail, room);
  // The door at the top of the stairs (the way back up), in the left wall.
  const upper = fitted(w, "leak-door", { w: 1.1, h: 2.2, d: 0.12 }, 0, (stand) => doorStandIn(w, stand));
  upper.position.set(UPPER_DOOR.x, LANDING_TOP, ROOM.minZ + 0.07);
  live.add(upper);
  const exitGlow = w.decal(w.glowMap, 1.8, 1.4, 0x9dff9a, 0, true);
  exitGlow.rotation.x = -Math.PI / 2;
  exitGlow.position.set(UPPER_DOOR.x, LANDING_TOP + 0.03, ROOM.minZ + 0.7);
  live.add(exitGlow);
  // The overhead pipe across the widest stream: out of the far wall, along x, and down to the floor at its near end.
  const p0 = [POLE.minX - 0.4, POLE.y, POLE.z],
    p1 = [ROOM.maxX, POLE.y, POLE.z];
  w.rod(p0, p1, 0.09, PIPE, room);
  // (hung from above at its near end, capped: a bar to swing on, plainly not a post)
  w.rod([POLE.minX - 0.3, POLE.y, POLE.z], [POLE.minX - 0.3, ROOM.wall, POLE.z], 0.03, 0x3a4248, room);
  w.cyl(0.13, 0.13, 0.12, 0x5c4a3a, POLE.minX - 0.4, POLE.y, POLE.z, room).rotation.z = Math.PI / 2;
  for (const x of [POLE.minX + 0.5, POLE.maxX - 0.3])
    w.cyl(0.13, 0.13, 0.1, 0x5c4a3a, x, POLE.y, POLE.z, room).rotation.z = Math.PI / 2;
  // (yellow and black hazard bands along the bar, and its shadow line on the water: the bar reads as a bar from behind)
  for (let x = POLE.minX - 0.2; x < POLE.maxX; x += 0.5)
    w.cyl(0.098, 0.098, 0.22, 0xf2c230, x, POLE.y, POLE.z, room, 10).rotation.z = Math.PI / 2;
  const line = w.decal(w.glowMap, POLE.maxX - POLE.minX + 1.2, 0.5, 0x06222c, 0.45);
  line.rotation.x = -Math.PI / 2;
  line.position.set((POLE.minX + POLE.maxX) / 2, 0.045, POLE.z);
  live.add(line);
  // More pipes along the walls and overhead, a run of ducts, the lamps (glowing shapes: no light of their own).
  for (const [y, z, r, c] of [
    [4.6, VIS.minZ + 0.3, 0.16, 0x6b8794],
    [5.1, VIS.minZ + 0.6, 0.1, PIPE],
    [4.2, VIS.maxZ - 1.4, 0.14, 0x4f7f5a],
    [5.4, VIS.maxZ - 1.8, 0.1, 0x6b8794],
  ])
    w.rod([z < 0 ? VIS_STEP : 4.5, y, z], [VIS.maxX, y, z], r, c, room); // (clear of the camera, behind the coach)
  for (const [x, z] of [
    [12.6, -3.6],
    [12.4, 1.8],
  ])
    w.rod([x, 0, z], [x, ROOM.wall, z], 0.12, 0x6b8794, room);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3cf });
  for (const [x, z] of [
    [3, -4.5],
    [3, 3],
    [7.5, -4.5],
    [7.5, 3.5],
    [11.5, -1],
    [12.5, 5.5],
    [16, -5],
    [16, 1],
  ]) {
    w.rod([x, 5.2, z], [x, ROOM.wall, z], 0.015, 0x333333, room);
    const shade = w.cyl(0.08, 0.38, 0.2, 0x2c3e46, x, 5.15, z, room, 16);
    shade.castShadow = false;
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.33, 18), lampMat);
    bulb.rotation.x = Math.PI / 2;
    bulb.position.set(x, 5.04, z);
    live.add(bulb);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: w.glowMap,
        color: 0xffd89a,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    glow.scale.setScalar(1.7);
    glow.position.set(x, 4.95, z);
    live.add(glow);
    const pool = w.decal(w.glowMap, 4.5, 4.5, 0xfff0c8, 0.16, true);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, 0.02, z);
    live.add(pool);
  }
  // A small sign by the door at the top of the stairs, and drains in the floor.
  if (!w.headless) {
    const sign = w.textPlane(
      "PLANT ROOM",
      0.9,
      0.26,
      "#1d3557",
      "#ffd34a",
      UPPER_DOOR.x,
      LANDING_TOP + 2.45,
      ROOM.minZ + 0.03,
      room,
      60,
    );
    sign.material.side = THREE.FrontSide;
  }
  w.box(0.6, 0.02, 2.6, 0x2a2f33, 13.6, 0.011, VIS.minZ + 0.6, 0, room);
  w.box(1.0, 0.02, 1.0, 0x2a2f33, 12.0, 0.011, 2.6, 0, room);
  dressRoom(w, room, live);
  // The streams, the spray, the hammers on the bench. The flood is drawn as a few patches that meet without a seam (the plan's
  // WATER: the first stream and the widest, as the dry floor leaves them), all flowing to the drain in the band on the left, and
  // on into the bands round the room; the leak running off the plinth beside the tank, a sheet over its edge, into the flood.
  // Each: its x and z, its height, its flow, and its rims (-x, +x, -z, +z: only where it meets something dry).
  const F = DRY,
    R = ROOM,
    down = [0, -1];
  const streams = [
    [R.minX, F.maxX, F.maxZ, R.maxZ, 0.035, down, [1, 0, 1, 0]],
    [F.maxX, R.maxX, R.minZ, F.maxZ, 0.035, down, [1, 0, 0, 0]],
    [F.maxX, R.maxX, F.maxZ, R.maxZ, 0.035, down, [0, 0, 0, 0]],
    [F.maxX, VIS.maxX, VIS.minZ, R.minZ, 0.035, down, [1, 0, 0, 0]],
    [R.minX, VIS.maxX, R.maxZ, VIS.maxZ, 0.035, down, [1, 0, 0, 0]],
    [R.maxX, VIS.maxX, R.minZ, R.maxZ, 0.035, down, [0, 0, 0, 0]],
    [PLINTH.minX, TANK.minX, TANK.maxZ + 0.2, TANK.maxZ + 0.55, PLINTH.top + 0.015, [-1, 0], [1, 1, 1, 1]],
  ].map(([x0, x1, z0, z1, y, flow, rim]) => {
    const u = {
      uTime: { value: 0 },
      uFlood: { value: 1 },
      uFlow: { value: new THREE.Vector2(...flow) },
      uSize: { value: new THREE.Vector2(x1 - x0, z1 - z0) },
      uTint: { value: WATER_TINT },
      uRim: { value: new THREE.Vector4(...rim) },
    };
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(x1 - x0, z1 - z0),
      new THREE.ShaderMaterial({
        uniforms: u,
        vertexShader: STREAM_VERTEX,
        fragmentShader: STREAM_FRAGMENT,
        transparent: true,
        depthWrite: false,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    m.renderOrder = 3;
    live.add(m);
    return { mesh: m, u };
  });
  const fall = w.decal(w.glowMap, 0.5, 0.45, 0xbfeaff, 0.75);
  fall.position.set(PLINTH.minX - 0.02, PLINTH.top / 2 + 0.02, TANK.maxZ + 0.38);
  fall.rotation.y = -Math.PI / 2;
  live.add(fall);
  const SPRAY_N = 320,
    seeds = new Float32Array(SPRAY_N * 3),
    positions = new Float32Array(SPRAY_N * 3);
  for (let i = 0; i < SPRAY_N * 3; i++) seeds[i] = (Math.sin(i * 91.7 + 3.1) * 43758.5453) % 1 || 0.5;
  for (let i = 0; i < SPRAY_N * 3; i++) seeds[i] = Math.abs(seeds[i]);
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  sprayGeo.setAttribute("seed", new THREE.BufferAttribute(seeds, 3));
  const sprayU = {
    uTime: { value: 0 },
    uOn: { value: 1 },
    uFrom: { value: new THREE.Vector3(CRACK.x - 0.05, CRACK.y, CRACK.z) },
    uTo: { value: new THREE.Vector3(SPRAY.x, 0.05, SPRAY.z) },
  };
  const spray = new THREE.Points(
    sprayGeo,
    new THREE.ShaderMaterial({
      uniforms: sprayU,
      vertexShader: SPRAY_VERTEX,
      fragmentShader: SPRAY_FRAGMENT,
      transparent: true,
      depthWrite: false,
    }),
  );
  spray.frustumCulled = false;
  live.add(spray);
  // a sheet of water down the tank's face under the crack, and the splash where the spray comes down
  const sheet = w.decal(w.glowMap, 0.7, 1.9, 0x9fe3ff, 0.6);
  sheet.position.set(CRACK.x - 0.03, CRACK.y - 0.55, CRACK.z);
  sheet.rotation.y = -Math.PI / 2;
  live.add(sheet);
  const splash = w.decal(w.glowMap, 1.8, 1.8, 0xe6f8ff, 0.5, true);
  splash.rotation.x = -Math.PI / 2;
  splash.position.set(SPRAY.x, 0.06, SPRAY.z);
  live.add(splash);
  const hammers = [];
  for (let i = 0; i < 3; i++) {
    const h = carriedModel("carry-hammer", hammerObject(w));
    h.rotation.set(0, 0, Math.PI / 2);
    h.position.set(HAMMER.x, HAMMER.y + 0.05, HAMMER.z + i * 0.32);
    live.add(h);
    hammers.push(h);
  }
  owner.visible = false;
  w.leakRoom = {
    room: owner,
    streams,
    spray,
    sprayU,
    sheet,
    splash,
    fall,
    hammers,
    exitGlow,
    shell: buildShell(w, venue),
  };
}
const LANDING_TOP = LANDING.top,
  TANK = PLATFORMS.find((b) => b.kind === "tank");

// The room as drawn: a band beyond the plan's walls (`ROOM`, where the coach can go) on the far side, the right and the left past
// the stairs, full of machinery; the left wall at the stairs stays the plan's (the door is in it).
const VIS = { minX: -1, maxX: SHELL.farX, minZ: SHELL.leftZ, maxZ: SHELL.rightZ },
  VIS_STEP = SHELL.stairX;
// The scenery in the band: each a model at a place (the room's frame), its size in the model's own frame (x across, y up, z its
// front-back), turned about y. View only: all of it is beyond the plan's walls, out of the coach's reach and out of the camera's
// way. Drawn as one instanced mesh per model part (a few draw calls for all of it); a model not in (?nomodels, a check) is a box or
// a drum in its place.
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
      [-0.2, 9.4, 1.6, 2.6, 1.6, 0],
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
      [0.9, 9.3, 0.9, 1.0, 0.9, Math.PI],
      [16.5, 9.2, 0.9, 1.0, 0.9, Math.PI],
    ],
  },
  "leak-barrel": {
    round: true,
    color: 0x2f6aa8,
    at: [
      [7.2, -8.8, 0.6, 0.95, 0.6, 0],
      [7.85, -9.3, 0.6, 0.95, 0.6, 1],
      [7.3, -9.8, 0.6, 0.95, 0.6, 2],
      [10.6, 8.9, 0.6, 0.95, 0.6, 0.4],
      [11.25, 9.4, 0.6, 0.95, 0.6, 1.3],
      [10.8, 10.0, 0.6, 0.95, 0.6, 2.2],
      [3.9, 9.9, 0.6, 0.95, 0.6, 0.7],
      [17.6, -1.4, 0.6, 0.95, 0.6, 0.9],
      [17.7, 7.4, 0.6, 0.95, 0.6, 0.2],
    ],
  },
  "leak-crate": {
    color: 0xa8743f,
    at: [
      [18.3, 6.4, 0.8, 0.8, 0.8, 0.2],
      [8.9, -9.5, 0.9, 0.9, 0.9, 0.5],
      [9.0, -9.5, 0.7, 0.7, 0.7, 0.2, 0.9],
      [12.6, 9.6, 0.9, 0.9, 0.9, 0],
      [12.6, 9.6, 0.8, 0.8, 0.8, 0.4, 0.9],
      [6.9, 9.9, 0.8, 0.8, 0.8, 0.9],
      [16.9, -9.6, 0.9, 0.9, 0.9, 0.3],
      [17.8, -10.0, 0.7, 0.7, 0.7, 1.1],
    ],
  },
  "leak-pallet": {
    color: 0xb88a52,
    at: [
      [18.8, -1.4, 1.2, 0.14, 1.0, 0],
      [18.8, -1.4, 1.2, 0.14, 1.0, 0.1, 0.14],
      [13.8, -9.8, 1.2, 0.14, 1.0, 0.3],
      [16.2, 10.0, 1.2, 0.14, 1.0, 0.2],
    ],
  },
  "leak-valve": {
    color: 0xc23a2a,
    at: [
      [19.3, -8.6, 0.45, 0.45, 0.45, -Math.PI / 2, 4.2],
      [19.3, -5.8, 0.45, 0.45, 0.45, -Math.PI / 2, 4.2],
      [19.3, 0.0, 0.45, 0.45, 0.45, -Math.PI / 2, 3.4],
      [5.4, 10.3, 0.45, 0.45, 0.45, Math.PI, 3.9],
      [10.4, -10.2, 0.45, 0.45, 0.45, 0, 3.8],
      [14.6, 10.3, 0.45, 0.45, 0.45, Math.PI, 3.8],
    ],
  },
};
const _m = new THREE.Matrix4(),
  _p = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _v = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _c = new THREE.Vector3(),
  _Y = new THREE.Vector3(0, 1, 0);
// Each entry of SCENERY as instances of its model's meshes (or of a stand-in); and round it the pipes, brackets, cables, the gauge
// panel and the railing along the plan's walls (merged with the room's other static meshes).
function dressRoom(w, room, live) {
  for (const [name, spec] of Object.entries(SCENERY)) {
    const t = propTemplate(name),
      parts = [];
    if (t) {
      t.scene.updateMatrixWorld(true);
      t.box.getSize(_s);
      t.box.getCenter(_c);
      t.scene.traverse((o) => o.isMesh && parts.push(o));
    }
    const standGeo = spec.round
      ? new THREE.CylinderGeometry(0.5, 0.5, 1, 18)
      : new THREE.BoxGeometry(1, 1, 1);
    standGeo.translate(0, 0.5, 0);
    const list = parts.length ? parts : [null];
    for (const part of list) {
      const mesh = new THREE.InstancedMesh(
        part ? part.geometry : standGeo,
        part ? part.material : w.mat(spec.color),
        spec.at.length,
      );
      spec.at.forEach(([x, z, sx, sy, sz, turn, y = 0], i) => {
        _p.compose(_v.set(x, y, z), _q.setFromAxisAngle(_Y, turn), _s.clone().set(1, 1, 1));
        if (part) {
          // (the model to its size, standing on the floor, centred over its place)
          _m.makeScale(sx / Math.max(1e-3, _s.x), sy / Math.max(1e-3, _s.y), sz / Math.max(1e-3, _s.z));
          _m.multiply(new THREE.Matrix4().makeTranslation(-_c.x, -t.box.min.y, -_c.z)).multiply(
            part.matrixWorld,
          );
        } else _m.makeScale(sx, sy, sz);
        mesh.setMatrixAt(i, _p.clone().multiply(_m));
      });
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      live.add(mesh);
    }
  }
  // the railing along the plan's walls where the band begins (the edge of where the coach goes, plainly a barrier)
  const rail = 0xe0b23a;
  for (const [a, b] of [
    [
      [ROOM.maxX + 0.05, 1.0, ROOM.minZ],
      [ROOM.maxX + 0.05, 1.0, TANK.minZ - 0.2],
    ],
    [
      [VIS_STEP, 1.0, ROOM.minZ - 0.05],
      [ROOM.maxX + 0.05, 1.0, ROOM.minZ - 0.05],
    ],
    [
      [3, 1.0, ROOM.maxZ + 0.05],
      [ROOM.maxX + 0.05, 1.0, ROOM.maxZ + 0.05],
    ],
  ]) {
    w.rod(a, b, 0.04, rail, room);
    w.rod([a[0], 0.5, a[2]], [b[0], 0.5, b[2]], 0.03, rail, room);
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]),
      n = Math.ceil(len / 1.6);
    for (let k = 0; k <= n; k++) {
      const x = a[0] + ((b[0] - a[0]) * k) / n,
        z = a[2] + ((b[2] - a[2]) * k) / n;
      w.rod([x, 0, z], [x, 1.0, z], 0.035, rail, room);
    }
  }
  // pipes along the far wall and the right wall, with brackets, dropping into the tanks' tops through valves, and on through the
  // walls; elbows where they turn
  const steel = 0x6b8794,
    copper = PIPE,
    green = 0x4f7f5a;
  for (const [y, r, c] of [
    [4.4, 0.16, steel],
    [5.0, 0.11, copper],
    [5.5, 0.09, green],
  ]) {
    w.rod([VIS.maxX - 0.25, y, VIS.minZ], [VIS.maxX - 0.25, y, VIS.maxZ], r, c, room);
    w.rod([VIS.minX + 3, y + 0.3, VIS.maxZ - 0.25], [VIS.maxX - 0.25, y + 0.3, VIS.maxZ - 0.25], r, c, room);
    for (let z = VIS.minZ + 1; z < VIS.maxZ; z += 2.2)
      w.box(0.3, 0.08, 0.12, 0x3a4248, VIS.maxX - 0.15, y - r - 0.04, z, 0, room);
    for (let x = VIS.minX + 4; x < VIS.maxX; x += 2.2)
      w.box(0.12, 0.08, 0.3, 0x3a4248, x, y + 0.3 - r - 0.04, VIS.maxZ - 0.15, 0, room);
  }
  for (const [x, z, top, y] of [
    [18.4, -8.6, 3.4, 4.4],
    [18.4, -5.8, 3.0, 4.4],
    [18.5, 0.0, 2.6, 4.4],
    [(TANK.minX + TANK.maxX) / 2, (TANK.minZ + TANK.maxZ) / 2, TANK.top, 5.0],
  ]) {
    w.rod([VIS.maxX - 0.25, y, z], [x, y, z], 0.1, steel, room);
    w.ball(0.15, steel, VIS.maxX - 0.25, y, z, room);
    w.ball(0.14, steel, x, y, z, room);
    w.rod([x, y, z], [x, top, z], 0.1, steel, room);
  }
  for (const [x, top, y] of [
    [5.4, 3.0, 5.3],
    [2.6, 2.4, 5.3],
    [8.2, 2.6, 5.3],
  ]) {
    w.rod([x, y, VIS.maxZ - 0.25], [x, y, 9.4], 0.1, copper, room);
    w.ball(0.14, copper, x, y, 9.4, room);
    w.rod([x, y, 9.4], [x, top, 9.4], 0.1, copper, room);
  }
  // cables in loops along the far wall, a gauge panel on the stairs' wall
  for (let z = VIS.minZ + 0.5; z < VIS.maxZ - 1; z += 1.8)
    for (let k = 0; k < 3; k++) {
      const z0 = z + k * 0.6,
        sag = k === 1 ? -0.18 : -0.1;
      w.rod(
        [VIS.maxX - 0.05, 3.6 + (k === 0 ? 0 : sag), z0],
        [VIS.maxX - 0.05, 3.6 + (k === 2 ? 0 : sag), z0 + 0.6],
        0.018,
        0x1d2124,
        room,
      );
    }
  const panel = 0x3d4a52;
  const PZ = VIS.minZ + 0.07,
    PX = 13.4;
  w.box(1.6, 1.1, 0.12, panel, PX, 3.0, PZ, 0.03, room);
  for (let i = 0; i < 4; i++) {
    const g = w.cyl(0.13, 0.13, 0.04, 0xf0eee6, PX - 0.55 + i * 0.37, 3.2, PZ + 0.08, room, 14);
    g.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 4; i++)
    w.box(0.1, 0.1, 0.04, i % 2 ? 0x3ad15a : 0xe04a3a, PX - 0.55 + i * 0.37, 2.75, PZ + 0.08, 0, room);
}

// The room's two pictures (the asset agent's: dist/assets/leak/wall.webp, floor.webp), freed with the venue (w.textures). None in a
// headless world: the stand-in colours.
function roomTextures(w) {
  if (w.headless || typeof Image === "undefined") return {};
  const loader = new THREE.TextureLoader(),
    load = (file, rx, ry) => {
      const t = loader.load(new URL("../assets/leak/" + file, import.meta.url).href);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      w.textures.push(t);
      return t;
    };
  return { floor: load("floor.webp", 6, 7), wall: load("wall.webp", 1, 1) };
}
// The hammer, code-built (the stand-in until its model is in: prop-models.mjs carry-hammer).
export function hammerObject(w) {
  const g = new THREE.Group();
  w.cyl(0.025, 0.03, 0.36, 0x8a5a2b, 0, 0.18, 0, g, 8);
  w.box(0.22, 0.08, 0.08, 0x5d666d, 0, 0.38, 0, 0.015, g);
  return g;
}
// A plain steel door with its plate (the model's stand-in).
function doorStandIn(w, g) {
  w.box(1.24, 2.3, 0.1, 0x4a5560, 0, 1.15, 0, 0.02, g);
  w.box(1.0, 2.1, 0.06, 0x7e8f9a, 0, 1.05, 0.05, 0.01, g);
  w.box(0.6, 0.18, 0.02, 0xffd34a, 0, 1.75, 0.09, 0.0, g);
  w.ball(0.05, 0xd0d4d6, 0.38, 1.05, 0.1, g);
}

// The PLANT ROOM door on the deck, in the far wall, and the glow on the floor before it while the pool leaks.
function buildDeckDoor(w, d) {
  const g = new THREE.Group();
  g.name = "plant-room-door";
  g.position.set(d.x + d.nx * 0.85, 0, d.z + d.nz * 0.85);
  g.rotation.y = Math.atan2(-d.nx, -d.nz); // (facing the hall)
  const leaf = fitted(w, "leak-door", { w: 1.05, h: 2.25, d: 0.14 }, 0, (stand) => doorStandIn(w, stand));
  g.add(leaf);
  // (a lamp over it that blinks while the pool leaks)
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xff9b2e }),
  );
  lamp.position.set(0.3, 2.45, 0.1);
  g.add(lamp);
  w.scene.add(g);
  w.liveProps.push(g);
  const glow = w.decal(w.glowMap, 2.6, 2.6, 0x7fd8ff, 0, true);
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(d.x - d.nx * 0.55, 0.05, d.z - d.nz * 0.55);
  w.scene.add(glow);
  w.leakDoor = { group: g, leaf, lamp, glow, open: 0 };
}

// A plain tiled lining for the basin (walls and floor, a little inside the model's), shown only while the water is down: the
// dressed hall's model is made for full water, so what lies under the water line is the game's.
function buildShell(w, venue) {
  const P = venue.pool;
  if (!P?.halfX) return null;
  const g = new THREE.Group();
  g.name = "leak-shell";
  // (white dry tiles with dark grout, so the band the water has left shows plainly from above; a dark line where the water stood,
  // and a wet band that follows the water down)
  const map = w.headless ? null : mosaicTexture({ base: "#f4fbfd", grout: "#7fa9b6", seed: 7, tiles: 6 });
  if (map) {
    map.repeat.set(6, 6);
    w.textures.push(map);
  }
  const tile = new THREE.MeshStandardMaterial({ color: map ? 0xffffff : 0xe8f5f9, map, roughness: 0.35 });
  const floorY = -1.42,
    top = -0.27,
    h = top - floorY,
    hx = P.halfX - 0.02,
    hz = P.halfZ - 0.02;
  const add = (geo, x, y, z, ry = 0, rx = 0) => {
    const m = new THREE.Mesh(geo, tile);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    m.receiveShadow = true;
    g.add(m);
  };
  add(new THREE.PlaneGeometry(hx * 2, hz * 2), 0, floorY + 0.005, 0, 0, -Math.PI / 2);
  add(new THREE.PlaneGeometry(hz * 2, h), -hx, floorY + h / 2, 0, Math.PI / 2);
  add(new THREE.PlaneGeometry(hz * 2, h), hx, floorY + h / 2, 0, -Math.PI / 2);
  add(new THREE.PlaneGeometry(hx * 2, h), 0, floorY + h / 2, -hz, 0);
  add(new THREE.PlaneGeometry(hx * 2, h), 0, floorY + h / 2, hz, Math.PI);
  const mark = new THREE.MeshBasicMaterial({ color: 0x23464f });
  for (const [x, z, ry, len] of [
    [-hx + 0.01, 0, Math.PI / 2, hz * 2],
    [hx - 0.01, 0, -Math.PI / 2, hz * 2],
    [0, -hz + 0.01, 0, hx * 2],
    [0, hz - 0.01, Math.PI, hx * 2],
  ]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.1), mark);
    m.position.set(x, top - 0.07, z);
    m.rotation.y = ry;
    g.add(m);
  }
  // the wet band just above the falling water, on all four walls (moved with it: syncLeak)
  const wetMat = new THREE.MeshBasicMaterial({
    color: 0x1f5866,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const wet = new THREE.Group();
  for (const [x, z, ry, len] of [
    [-hx + 0.015, 0, Math.PI / 2, hz * 2],
    [hx - 0.015, 0, -Math.PI / 2, hz * 2],
    [0, -hz + 0.015, 0, hx * 2],
    [0, hz - 0.015, Math.PI, hx * 2],
  ]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.32), wetMat);
    m.position.set(x, 0, z);
    m.rotation.y = ry;
    wet.add(m);
  }
  g.add(wet);
  g.userData.wet = wet;
  // the lane lines on its floor
  const line = new THREE.MeshBasicMaterial({ color: 0x0c2240 });
  for (const x of venue.lanes) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, hz * 2 - 2.6), line);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, floorY + 0.01, 0);
    g.add(m);
  }
  g.visible = false;
  w.scene.add(g);
  w.liveProps.push(g);
  // the drain's whirlpool on the surface while the pool empties (a shader: a slow spiral of white streaks)
  const swirlU = { uTime: { value: 0 }, uOn: { value: 0 } };
  const swirl = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.2),
    new THREE.ShaderMaterial({
      uniforms: swirlU,
      vertexShader: STREAM_VERTEX,
      fragmentShader: SWIRL_FRAGMENT,
      transparent: true,
      depthWrite: false,
    }),
  );
  swirl.rotation.x = -Math.PI / 2;
  swirl.position.set(0, -0.24, 0);
  swirl.renderOrder = 4;
  swirl.visible = false;
  w.scene.add(swirl);
  g.userData.swirl = swirl;
  g.userData.swirlU = swirlU;
  return g;
}

// ---- every frame (scene.mjs sync) ------------------------------------------------------------------------------------------------
export function syncLeak(w, sim, time, dt) {
  const L = sim.leak,
    r = w.leakRoom;
  for (let i = 0; i < w.leakFits.length; i++) if (!w.leakFits[i].userData.fit.done) fitNow(w.leakFits[i]);
  // The pool's water: down as it leaks, back up once fixed (and the lane ropes on it).
  const drop = waterDrop(sim);
  w.waterDrop = drop;
  if (w.water && sim.venue?.leak) {
    w.water.position.y = -0.25 - drop;
    // (dry: no sheet of water left, only the tiles, the ropes on them and the swimmers standing there)
    w.water.visible = drop < LEAK_TUNING.drop - 0.03;
  }
  if (w.laneRopes) w.laneRopes.position.y = -drop;
  if (r?.shell) {
    const sh = r.shell,
      waterY = -0.25 - drop;
    sh.visible = drop > 0.004;
    sh.userData.wet.position.y = waterY + 0.17;
    sh.userData.wet.visible = drop > 0.05;
    const draining = !!L && L.stage === "leaking" && L.level > 0.04,
      su = sh.userData.swirlU;
    su.uTime.value = time;
    su.uOn.value += ((draining ? 1 : 0) - su.uOn.value) * Math.min(1, dt * 2);
    sh.userData.swirl.visible = su.uOn.value > 0.01;
    sh.userData.swirl.position.set(0, waterY + 0.015, 1.5);
  }
  // The door on the deck: its glow and lamp while the pool leaks, open a moment as a coach goes through.
  const d = w.leakDoor;
  if (d) {
    const on = !!L && (L.stage === "leaking" || L.stage === "empty"),
      pulse = w.reducedMotion?.matches ? 0.6 : 0.5 + 0.5 * Math.sin(time * 5);
    if (d.transit > 0) d.transit -= dt;
    d.open += ((d.transit > 0 ? 1 : 0) - d.open) * Math.min(1, dt * 10);
    d.leaf.rotation.y = -d.open * 1.4;
    d.glow.material.opacity = on ? 0.25 + pulse * 0.35 : 0;
    d.lamp.visible = on && pulse > 0.45;
  }
  if (!r) return;
  const below = sim.coaches.some((c) => c.below);
  r.room.visible = below;
  if (!below) return;
  const flood = L ? L.flood : 0,
    on = !!L && (L.stage === "leaking" || L.stage === "empty");
  for (const s of r.streams) {
    s.u.uTime.value = time;
    s.u.uFlood.value = flood;
    s.mesh.visible = flood > 0.01;
  }
  r.sprayU.uTime.value = time;
  r.sprayU.uOn.value += ((on ? 1 : 0) - r.sprayU.uOn.value) * Math.min(1, dt * 4);
  r.spray.visible = r.sprayU.uOn.value > 0.01;
  r.sheet.visible = on;
  r.fall.visible = on || flood > 0.3;
  r.splash.visible = r.spray.visible;
  if (r.splash.visible) {
    const beat = w.reducedMotion?.matches ? 0.5 : 0.5 + 0.5 * Math.sin(time * 9);
    r.splash.material.opacity = (0.35 + beat * 0.3) * r.sprayU.uOn.value;
    r.splash.scale.setScalar(0.85 + beat * 0.3);
  }
  const left = L ? L.hammers : 1;
  r.hammers.forEach((h, i) => (h.visible = i < left && i < sim.coaches.length));
  const exit = sim.coach.below && sim.coach.ground >= LANDING_TOP - 0.01;
  r.exitGlow.material.opacity = exit ? 0.35 + 0.25 * Math.sin(time * 5) : 0;
}
// A coach went through a door (the app passes the `leak-door` event): the deck's door swings open a moment.
export function leakDoorTransit(w) {
  if (w.leakDoor) w.leakDoor.transit = 0.7;
}

// ---- the coach down there, and the swimmers in a pool losing its water -----------------------------------------------------------

// Where the coach group stands: on what he stands on (`ground`), or hanging from the pipe by his grip, the midpoint of his hands in
// the PoleHang clip (the clips agent's, per coach: metres from the model's origin, +z forward), turned about the pipe with the swing.
export const GRIPS = {
  waters: [-0.006, 1.732, 0.143],
  brooks: [-0.003, 1.448, 0.141],
  rivers: [-0.005, 1.475, 0.187],
  storm: [-0.009, 1.85, 0.214],
  fontaine: [-0.005, 1.541, 0.258],
  marsh: [-0.007, 1.713, 0.217],
};
export function poseCoachBelow(cg, c, look = "waters") {
  if (!c.below) return false;
  if (c.pole) {
    const a = c.pole.a,
      g = GRIPS[look] || GRIPS.waters,
      back = c.angle > Math.PI / 2 || c.angle < -Math.PI / 2,
      vx = back ? -g[0] : g[0],
      vy = g[1],
      vz = back ? -g[2] : g[2],
      // (the body along the line from the pipe to his feet: turned about x by the swing's angle, -a)
      cs = Math.cos(-a),
      sn = Math.sin(-a);
    cg.rotation.set(-a, back ? Math.PI : 0, 0, "XYZ");
    cg.position.set(c.x - vx, POLE.y - (vy * cs - vz * sn), LEAK_BASE.z + POLE.z - (vy * sn + vz * cs));
    return true;
  }
  cg.position.y = (c.ground || 0) + (c.y || 0);
  return false;
}
// A swimmer in the pool's water goes down with it; once it is dry they stand on its floor.
const FLOOR_FEET = -1.4;
export function swimmerDrop(w, p, g) {
  const drop = w.waterDrop || 0;
  if (!(drop > 0)) return;
  if (!(p.status === "swim" || p.status === "switch" || (p.status === "exit" && p.exitPhase === "water")))
    return;
  g.position.y = Math.max(FLOOR_FEET, g.position.y - drop);
}
// (the leak's sounds, the deck's door and the room in the warm-up: one of each)
export const LEAK_DROP = LEAK_TUNING.drop;
