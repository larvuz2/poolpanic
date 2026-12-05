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
import { propModel, loadProp, carriedModel } from "./prop-models.mjs";
import {
  LEAK_BASE,
  ROOM,
  PLATFORMS,
  WATER,
  POLE,
  HAMMER,
  CRACK,
  SPRAY,
  UPPER_DOOR,
  SWING,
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
  pallet: { model: "leak-pallet", color: 0xb88a52 },
  crate: { model: "leak-crate", color: 0xa8743f },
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
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vec2 p = vWorld.xz - uFlow * uTime * 1.4;
  float r = sin(p.x * 3.1 + sin(p.y * 2.3) * 1.3) * sin(p.y * 2.7 - sin(p.x * 1.9) * 1.1);
  float r2 = sin(p.x * 7.3 - p.y * 5.1 + uTime * 2.0) * 0.5 + 0.5;
  vec2 e = min(vUv, 1.0 - vUv) * uSize;
  float edge = 1.0 - smoothstep(0.0, 0.22, min(e.x, e.y));
  vec3 c = uTint * (0.8 + r * 0.12) + vec3(0.9, 0.97, 1.0) * (pow(max(r, 0.0), 6.0) * 0.5 + r2 * 0.06 + edge * 0.35);
  gl_FragColor = vec4(c, (0.55 + edge * 0.25) * uFlood);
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
  float t = fract(uTime * (0.9 + seed.x * 0.5) + seed.y);
  vec3 to = uTo + vec3(seed.z - 0.5, 0.0, seed.x - 0.5) * 1.4;
  vec3 p = mix(uFrom, to, t);
  p.y = uFrom.y + (to.y - uFrom.y) * t + 1.6 * t * (1.0 - t) * (0.6 + seed.z);
  vLife = (1.0 - t) * uOn;
  vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
  gl_PointSize = (90.0 + seed.y * 90.0) / -mv.z * uOn;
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
  // The floor and three walls (none on the camera's side, no ceiling: the camera looks in from above and behind).
  const W = ROOM.maxX - ROOM.minX,
    D = ROOM.maxZ - ROOM.minZ;
  const floorMat = new THREE.MeshStandardMaterial({
    color: textures.floor ? 0xffffff : 0x7b8387,
    map: textures.floor,
    roughness: 0.85,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W + 1, D), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((ROOM.minX + ROOM.maxX) / 2 - 0.5, 0, 0);
  floor.receiveShadow = true;
  room.add(floor);
  const wallMat = new THREE.MeshStandardMaterial({
    color: textures.wall ? 0xffffff : 0xd8ddd2,
    map: textures.wall,
    roughness: 0.9,
  });
  const H = ROOM.wall;
  const wall = (len, x, z, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, H), wallMat);
    m.position.set(x, H / 2, z);
    m.rotation.y = ry;
    m.receiveShadow = true;
    room.add(m);
    if (textures.wall)
      m.geometry.attributes.uv.array.forEach((v, i, a) => i % 2 === 0 && (a[i] = v * (len / 3)));
    return m;
  };
  wall(D, ROOM.maxX, 0, -Math.PI / 2);
  wall(W + 1, (ROOM.minX + ROOM.maxX) / 2 - 0.5, ROOM.minZ, 0);
  wall(W + 1, (ROOM.minX + ROOM.maxX) / 2 - 0.5, ROOM.maxZ, Math.PI);
  // A kerb along the open side, so the floor does not end in a knife edge.
  w.box(0.25, 0.35, D, CONCRETE, ROOM.minX - 0.6, 0.17, 0, 0.03, room);
  // The boxes of the plan: stairs and landing in concrete, the dry spots and machines as their models.
  for (const b of PLATFORMS) {
    const cx = (b.minX + b.maxX) / 2,
      cz = (b.minZ + b.maxZ) / 2,
      bw = b.maxX - b.minX,
      bd = b.maxZ - b.minZ;
    if (b.kind === "step" || b.kind === "landing" || b.kind === "plinth") {
      w.box(bw, b.top, bd, b.kind === "plinth" ? 0x9aa0a2 : CONCRETE, cx, b.top / 2, cz, 0.02, room);
      // (a yellow nosing on every step; a hazard band round the plinth's top)
      if (b.kind === "step") w.box(0.08, 0.025, bd, 0xe8c23a, b.minX + 0.04, b.top + 0.003, cz, 0, room);
      if (b.kind === "plinth")
        for (const [x, z, sx, sz] of [
          [b.minX + 0.08, cz, 0.16, bd],
          [cx, b.minZ + 0.08, bw, 0.16],
        ])
          w.box(sx, 0.02, sz, 0xe8c23a, x, b.top + 0.002, z, 0, room);
      continue;
    }
    const k = KINDS[b.kind];
    if (!k) continue;
    const size = { w: bw, h: b.top, d: bd };
    const g = fitted(w, k.model, size, k.turn || 0, (stand) => {
      if (k.round)
        w.cyl(Math.min(bw, bd) / 2, Math.min(bw, bd) / 2, b.top, k.color, 0, b.top / 2, 0, stand, 18);
      else w.box(bw, b.top, bd, k.color, 0, b.top / 2, 0, 0.03, stand);
    });
    g.position.set(cx, 0, cz);
    live.add(g);
  }
  // The handrail of the stairs, on their open side.
  const rail = 0xe0b23a;
  w.rod([0.3, LANDING_TOP + 1, -4.95], [2.0, LANDING_TOP + 1, -4.95], 0.03, rail, room);
  w.rod([2.0, LANDING_TOP + 1, -4.95], [5.6, 1.2, -4.95], 0.03, rail, room);
  for (const [x, y] of [
    [0.3, LANDING_TOP],
    [2.0, LANDING_TOP],
    [3.8, 1.4],
    [5.5, 0.2],
  ])
    w.rod([x, y, -4.95], [x, y + 1.0, -4.95], 0.03, rail, room);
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
  // More pipes along the walls and overhead, a run of ducts, the lamps (glowing shapes: no light of their own).
  for (const [y, z, r, c] of [
    [4.6, -6.6, 0.16, 0x6b8794],
    [5.1, -6.2, 0.1, PIPE],
    [4.2, 6.6, 0.14, 0x4f7f5a],
    [5.4, 6.2, 0.1, 0x6b8794],
  ])
    w.rod([4.5, y, z], [ROOM.maxX, y, z], r, c, room); // (clear of the camera, behind the coach)
  for (const [x, z] of [
    [11.7, -3.5],
    [11.7, 2.5],
  ])
    w.rod([x, 0, z], [x, ROOM.wall, z], 0.12, 0x6b8794, room);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3cf });
  for (const [x, z] of [
    [3, -3.5],
    [3, 3.5],
    [8, -3.5],
    [8, 3.5],
    [10.5, 0],
  ]) {
    w.rod([x, 5.2, z], [x, ROOM.wall, z], 0.015, 0x333333, room);
    const shade = w.cyl(0.08, 0.38, 0.2, 0x2c3e46, x, 5.15, z, room, 16);
    shade.castShadow = false;
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.33, 18), lampMat);
    bulb.rotation.x = Math.PI / 2;
    bulb.position.set(x, 5.04, z);
    live.add(bulb);
    const pool = w.decal(w.glowMap, 4.5, 4.5, 0xfff0c8, 0.16, true);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, 0.02, z);
    live.add(pool);
  }
  // A sign over the stairs and a drain in the floor where the first stream runs out.
  if (!w.headless) {
    const sign = w.textPlane(
      "PLANT ROOM · STAFF ONLY",
      3.2,
      0.5,
      "#1d3557",
      "#ffd34a",
      3.6,
      4.1,
      ROOM.minZ + 0.05,
      room,
      54,
    );
    sign.material.side = THREE.FrontSide;
  }
  w.box(0.6, 0.02, 2.6, 0x2a2f33, 8.1, 0.011, ROOM.minZ + 0.3, 0, room);
  // The streams, the spray, the hammers on the bench.
  const streams = WATER.map((r) => {
    const u = {
      uTime: { value: 0 },
      uFlood: { value: 1 },
      uFlow: { value: new THREE.Vector2(r.name === "wide" ? -1 : 0, r.name === "wide" ? 0 : -1) },
      uSize: { value: new THREE.Vector2(r.maxX - r.minX, r.maxZ - r.minZ) },
      uTint: { value: WATER_TINT },
    };
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(r.maxX - r.minX, r.maxZ - r.minZ),
      new THREE.ShaderMaterial({
        uniforms: u,
        vertexShader: STREAM_VERTEX,
        fragmentShader: STREAM_FRAGMENT,
        transparent: true,
        depthWrite: false,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set((r.minX + r.maxX) / 2, 0.035, (r.minZ + r.maxZ) / 2);
    m.renderOrder = 3;
    live.add(m);
    return { mesh: m, u };
  });
  const N = 160,
    seeds = new Float32Array(N * 3),
    positions = new Float32Array(N * 3);
  for (let i = 0; i < N * 3; i++) seeds[i] = (Math.sin(i * 91.7 + 3.1) * 43758.5453) % 1 || 0.5;
  for (let i = 0; i < N * 3; i++) seeds[i] = Math.abs(seeds[i]);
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
  // a sheet of water down the tank's face under the crack
  const sheet = w.decal(w.glowMap, 0.5, 1.4, 0x9fe3ff, 0.55);
  sheet.position.set(CRACK.x - 0.03, CRACK.y - 0.55, CRACK.z);
  sheet.rotation.y = -Math.PI / 2;
  live.add(sheet);
  const hammers = [];
  for (let i = 0; i < 3; i++) {
    const h = carriedModel("carry-hammer", hammerObject(w));
    h.rotation.set(0, 0, Math.PI / 2);
    h.position.set(HAMMER.x, HAMMER.y + 0.05, HAMMER.z + i * 0.32);
    live.add(h);
    hammers.push(h);
  }
  owner.visible = false;
  w.leakRoom = { room: owner, streams, spray, sprayU, sheet, hammers, exitGlow, shell: buildShell(w, venue) };
}
const LANDING_TOP = PLATFORMS.find((b) => b.kind === "landing").top;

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
  // (pale dry tiles, so the band the water has left shows plainly from above; a dark line where the water stood)
  const tile = new THREE.MeshStandardMaterial({ color: 0xbfe2ee, roughness: 0.4 });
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
  const mark = new THREE.MeshBasicMaterial({ color: 0x4f7f8c });
  for (const [x, z, ry, len] of [
    [-hx + 0.01, 0, Math.PI / 2, hz * 2],
    [hx - 0.01, 0, -Math.PI / 2, hz * 2],
    [0, -hz + 0.01, 0, hx * 2],
    [0, hz - 0.01, Math.PI, hx * 2],
  ]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.07), mark);
    m.position.set(x, top - 0.06, z);
    m.rotation.y = ry;
    g.add(m);
  }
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
  if (r?.shell) r.shell.visible = drop > 0.004;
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
