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
import { mergeGeometries } from "../assets/BufferGeometryUtils.js";
import { propModel, loadProp, carriedModel } from "./prop-models.mjs";
import { buildPlantArt, syncPlantArt, DRESSINGS } from "./leak-art.mjs";
import { mosaicTexture } from "./textures.mjs";
import { leakPlan, LEAK_BASE, ROOM, UPPER_DOOR, LANDING } from "../leak-plan.mjs";
import { waterDrop, roomJob, LEAK_TUNING } from "../incidents/leak.mjs";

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
  "duck",
];
export const loadLeakModels = () =>
  Promise.all(
    [...new Set([...LEAK_MODELS, ...Object.values(DRESSINGS).flatMap((d) => d.models)])].map((name) =>
      loadProp(name),
    ),
  );

const STREAM_VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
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
  float bounce = step(0.66, seed.z);
  vec3 to = uTo + vec3(seed.z - 0.5, 0.0, seed.x - 0.5) * 0.9;
  vec3 arc = mix(uFrom, to, t);
  arc.y = uFrom.y + (to.y - uFrom.y) * t + 2.2 * t * (1.0 - t) * (0.7 + seed.x * 0.5);
  vec3 hop = uTo + vec3((seed.x - 0.5) * 1.6 * t, 1.8 * t * (1.0 - t) * (0.5 + seed.y), (seed.y - 0.5) * 1.6 * t);
  vec3 p = mix(arc, hop, bounce);
  p += (vec3(seed.z, seed.x, seed.y) - vec3(0.5, 0.5, 0.5)) * 0.5 * t * (1.0 - bounce);
  vLife = (1.0 - t * 0.6) * uOn;
  vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
  gl_PointSize = (45.0 + seed.y * seed.y * 110.0) / -mv.z * uOn;
  gl_Position = projectionMatrix * mv;
}`;
const JET_VERTEX = `
uniform float uTime;
varying vec2 vUv;
varying float vFacing;
void main() {
  vUv = uv;
  // thick where it bursts out, thinning and wavering on the way down (the tube was made 1 m round its path)
  float r = mix(0.18, 0.085, smoothstep(0.0, 0.55, uv.x)) + uv.x * uv.x * 0.1;
  r *= 1.0 + 0.3 * sin(uv.x * 31.0 - uTime * 17.0 + uv.y * 12.6) * (0.3 + uv.x);
  vec3 p = position - normal * (0.1 - r);
  p.y += sin(uv.x * 17.0 - uTime * 11.0) * 0.03 * uv.x;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vFacing = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
  gl_Position = projectionMatrix * mv;
}`;
const JET_FRAGMENT = `
uniform float uTime;
uniform float uOn;
varying vec2 vUv;
varying float vFacing;
void main() {
  // strands running down it, which part into gaps further on
  float around = vUv.y * 6.2832;
  float s = sin(around * 3.0 + sin(vUv.x * 13.0 - uTime * 7.0) * 1.7) * 0.6 + sin(around * 5.0 - vUv.x * 9.0) * 0.4;
  float run = sin(vUv.x * 40.0 - uTime * 24.0 + s * 2.5);
  float holes = smoothstep(0.25, 1.0, vUv.x) * smoothstep(-0.2, 0.7, -run * s + vUv.x - 0.55);
  float white = smoothstep(0.35, 0.95, s * 0.5 + run * 0.5 + vUv.x * 0.5);
  float rim = pow(1.0 - vFacing, 1.5);
  vec3 c = mix(vec3(0.48, 0.66, 0.7), vec3(0.88, 0.93, 0.94), clamp(white + rim * 0.7, 0.0, 1.0));
  gl_FragColor = vec4(c, clamp(0.3 + white * 0.45 + rim * 0.35, 0.0, 0.85) * (1.0 - holes) * uOn);
}`;
const SPRAY_FRAGMENT = `
varying float vLife;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float a = smoothstep(0.5, 0.1, length(d)) * vLife;
  gl_FragColor = vec4(0.74, 0.82, 0.84, a * 0.65);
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
  // (the room under this pool, and how it is dressed)
  const plan = leakPlan(venue),
    dress = DRESSINGS[plan.id];
  dress.door.room?.(w, venue);
  buildDeckDoor(w, venue.leak.door, dress.door);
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
  const art = buildPlantArt(w, room, live, plan);
  // The door at the top of the stairs (the way back up), in the left wall. (A dressing may bring its own leaf, `door.upper`, or
  // build the whole door with the rest of its room, `door.ownUpper`; `door.leaf` is the same for the deck's.)
  if (!dress.door.ownUpper) {
    const upper =
      dress.door.upper?.(w, art) ??
      fitted(w, "leak-door", { w: 1.1, h: 2.2, d: 0.12 }, 0, (stand) => doorStandIn(w, stand));
    upper.position.set(UPPER_DOOR.x, LANDING_TOP, ROOM.minZ + 0.07);
    live.add(upper);
  }
  // (the way back up, a glow on the landing while he stands there: the emergency lamp's green, or gold in a room without that lamp)
  const exitGlow = w.decal(w.glowMap, 1.8, 1.4, dress.door.halo === null ? 0xffcf7d : 0x9dff9a, 0, true);
  exitGlow.rotation.x = -Math.PI / 2;
  exitGlow.position.set(UPPER_DOOR.x, LANDING_TOP + 0.03, ROOM.minZ + 0.7);
  live.add(exitGlow);
  if (dress.door.upperSign && !w.headless) {
    const S = dress.door.upperSign,
      sign = w.textPlane(
        S.text,
        0.9,
        0.24,
        S.ink,
        S.plate,
        UPPER_DOOR.x,
        LANDING_TOP + 2.8,
        ROOM.minZ + 0.03,
        live,
        60,
      );
    sign.material.side = THREE.FrontSide;
  }
  const { crack: CRACK, spray: SPRAY, hammer: HAMMER } = plan;
  // (a room whose trouble does not burst out of anything, the furnace: no spray)
  const sprayU = SPRAY && {
    uTime: { value: 0 },
    uOn: { value: 1 },
    uFrom: { value: new THREE.Vector3(CRACK.x - 0.05, CRACK.y, CRACK.z) },
    uTo: { value: new THREE.Vector3(SPRAY.x, 0.05, SPRAY.z) },
  };
  const { spray, jet } = SPRAY ? buildSpray(live, sprayU) : { spray: null, jet: null };
  // What he comes for, one for each coach: the hammers on the bench, or armfuls of wood on the pile.
  const hammers = [],
    job = roomJob(venue);
  for (let i = 0; i < 3; i++) {
    const h = job === "furnace" ? woodObject(w) : carriedModel("carry-hammer", hammerObject(w));
    h.rotation.set(0, 0, Math.PI / 2);
    h.position.set(HAMMER.x, HAMMER.y + 0.05, HAMMER.z + i * 0.32);
    live.add(h);
    hammers.push(h);
  }
  owner.visible = false;
  w.leakRoom = {
    plan,
    job,
    room: owner,
    art,
    spray,
    jet,
    sprayU,
    hammers,
    exitGlow,
    caustics: !dress.basin.lining,
    wet: 1,
    shell: (dress.basin.build || buildBasin)(w, venue, dress.basin),
  };
}
// The leak from the crack: a solid jet along the drops' arc (a tube, its froth running down it) with the drops round it.
function buildSpray(live, sprayU) {
  const SPRAY_N = 320,
    seeds = new Float32Array(SPRAY_N * 3);
  for (let i = 0; i < SPRAY_N * 3; i++)
    seeds[i] = Math.abs((Math.sin(i * 91.7 + 3.1) * 43758.5453) % 1) || 0.5;
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SPRAY_N * 3), 3));
  sprayGeo.setAttribute("seed", new THREE.BufferAttribute(seeds, 3));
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
  spray.renderOrder = 5;
  live.add(spray);
  const path = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12,
      p = new THREE.Vector3().lerpVectors(sprayU.uFrom.value, sprayU.uTo.value, t);
    p.y += 2.2 * t * (1 - t) * 0.95;
    path.push(p);
  }
  const jet = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 24, 0.1, 8),
    new THREE.ShaderMaterial({
      uniforms: sprayU,
      vertexShader: JET_VERTEX,
      fragmentShader: JET_FRAGMENT,
      transparent: true,
      depthWrite: false,
    }),
  );
  jet.renderOrder = 4;
  live.add(jet);
  return { spray, jet };
}
const LANDING_TOP = LANDING.top;

// The hammer, code-built (the stand-in until its model is in: prop-models.mjs carry-hammer).
export function hammerObject(w) {
  const g = new THREE.Group();
  w.cyl(0.025, 0.03, 0.36, 0x8a5a2b, 0, 0.18, 0, g, 8);
  w.box(0.22, 0.08, 0.08, 0x5d666d, 0, 0.38, 0, 0.015, g);
  return g;
}
// An armful of wood, code-built: five short logs side by side and on top (what a coach carries to the furnace).
export function woodObject(w) {
  const g = new THREE.Group();
  for (const [x, y] of [
    [-0.1, 0.05],
    [0, 0.05],
    [0.1, 0.05],
    [-0.05, 0.135],
    [0.05, 0.135],
  ]) {
    const log = w.cyl(0.05, 0.05, 0.42, 0x7a4c28, x, y, 0, g, 9);
    if (log) log.rotation.x = Math.PI / 2;
  }
  return g;
}
// A plain steel door with its plate (the model's stand-in).
function doorStandIn(w, g) {
  w.box(1.24, 2.3, 0.1, 0x4a5560, 0, 1.15, 0, 0.02, g);
  w.box(1.0, 2.1, 0.06, 0x7e8f9a, 0, 1.05, 0.05, 0.01, g);
  w.box(0.6, 0.18, 0.02, 0xffd34a, 0, 1.75, 0.09, 0.0, g);
  w.ball(0.05, 0xd0d4d6, 0.38, 1.05, 0.1, g);
}

// A steel frame with hazard stripes, a header sign and two pipes going down beside the deck's door: a way into the works, not a
// cupboard. None of it moves: one mesh with its colours in its vertices, and the sign.
function buildDoorSurround(w, door, D) {
  const still = new THREE.Group();
  still.position.copy(door.position);
  still.rotation.copy(door.rotation);
  const parts = [],
    colour = new THREE.Color();
  const add = (geo, hex, x, y, z) => {
    const g = geo.toNonIndexed();
    geo.dispose();
    g.deleteAttribute("uv");
    g.translate(x, y, z);
    colour.set(hex);
    const n = g.attributes.position.count,
      c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.set([colour.r, colour.g, colour.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    parts.push(g);
  };
  const box = (bw, bh, bd, hex, x, y, z) => add(new THREE.BoxGeometry(bw, bh, bd), hex, x, y, z);
  for (const x of [-0.6, 0.6]) {
    box(0.13, 2.36, 0.2, D.frame, x, 1.18, -0.02);
    for (let i = 0; i < 9; i++)
      box(0.134, 0.09, 0.02, i % 2 ? D.stripes[1] : D.stripes[0], x, 0.1 + i * 0.09, 0.085);
  }
  box(1.33, 0.14, 0.2, D.frame, 0, 2.36, -0.02);
  box(1.34, 0.05, 0.36, D.sill, 0, 0.025, 0.06);
  for (const [x, hex] of [
    [-0.77, D.pipes[0]],
    [-0.93, D.pipes[1]],
  ]) {
    add(new THREE.CylinderGeometry(0.055, 0.055, 2.3, 10), hex, x, 1.15, 0);
    for (const y of [0.4, 1.9]) add(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 12), D.collar, x, y, 0);
  }
  const mesh = new THREE.Mesh(
    mergeGeometries(parts),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }),
  );
  for (const g of parts) g.dispose();
  mesh.receiveShadow = true;
  still.add(mesh);
  const S = D.sign;
  if (S && !w.headless) w.textPlane(S.text, 0.62, 0.22, S.ink, S.plate, -0.22, 2.56, 0.07, still, 62);
  w.scene.add(still);
}
// The PLANT ROOM door on the deck, in the far wall, and the glow on the floor before it while the pool leaks.
function buildDeckDoor(w, d, D) {
  const g = new THREE.Group();
  g.name = "plant-room-door";
  g.position.set(d.x + d.nx * D.set, 0, d.z + d.nz * D.set);
  g.rotation.y = Math.atan2(-d.nx, -d.nz); // (facing the hall)
  // (`door.leaf`: a dressing's own, hung on its left-hand side: a group whose y turn opens it)
  const leaf =
    D.leaf?.(w) ?? fitted(w, "leak-door", { w: 1.05, h: 2.25, d: 0.14 }, 0, (stand) => doorStandIn(w, stand));
  g.add(leaf);
  // (a lamp over it that blinks while the pool leaks)
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xff9b2e }),
  );
  lamp.position.set(...(D.lampAt || [0.3, 2.45, 0.1]));
  g.add(lamp);
  if (D.surround) D.surround(w, g);
  else buildDoorSurround(w, g, D);
  w.scene.add(g);
  w.liveProps.push(g);
  const glow = w.decal(w.glowMap, 2.6, 2.6, 0x7fd8ff, 0, true);
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(d.x - d.nx * 0.55, 0.05, d.z - d.nz * 0.55);
  w.scene.add(glow);
  w.leakDoor = { group: g, leaf, lamp, glow, open: 0 };
}

// A plain tiled lining for the basin (walls and floor, a little inside the model's), shown only while the water is down: a
// dressed hall's model may be made for full water, so what lies under the water line is the game's. Where the model has its own
// floor (the dressing's `basin.lining` false) only the drain's whirlpool is made.
function buildBasin(w, venue, B) {
  const P = venue.pool;
  if (!P?.halfX) return null;
  const g = new THREE.Group();
  g.name = "leak-shell";
  // (white dry tiles with dark grout, so the band the water has left shows plainly from above; a dark line where the water stood,
  // and a wet band that follows the water down)
  const map = w.headless || !B.lining ? null : mosaicTexture({ ...B.tile, seed: 7, tiles: 6 });
  if (map) {
    map.repeat.set(6, 6);
    w.textures.push(map);
  }
  const tile = new THREE.MeshStandardMaterial({ color: map ? 0xffffff : B.plain, map, roughness: 0.35 });
  const floorY = -1.42,
    top = -0.27,
    h = top - floorY,
    hx = P.halfX - 0.02,
    hz = P.halfZ - 0.02;
  const add = (geo, x, y, z, ry = 0, rx = 0) => {
    if (!B.lining) return geo.dispose();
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
  const mark = new THREE.MeshBasicMaterial({ color: B.mark });
  for (const [x, z, ry, len] of [
    [-hx + 0.01, 0, Math.PI / 2, hz * 2],
    [hx - 0.01, 0, -Math.PI / 2, hz * 2],
    [0, -hz + 0.01, 0, hx * 2],
    [0, hz - 0.01, Math.PI, hx * 2],
  ]) {
    if (!B.lining) break;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.1), mark);
    m.position.set(x, top - 0.07, z);
    m.rotation.y = ry;
    g.add(m);
  }
  // the wet band just above the falling water, on all four walls (moved with it: syncLeak)
  const wetMat = new THREE.MeshBasicMaterial({
    color: B.wet,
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
    if (!B.lining) break;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.32), wetMat);
    m.position.set(x, 0, z);
    m.rotation.y = ry;
    wet.add(m);
  }
  g.add(wet);
  g.userData.wet = wet;
  // the lane lines on its floor
  const line = new THREE.MeshBasicMaterial({ color: B.lines });
  for (const x of B.lining ? venue.lanes : []) {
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
  if (w.water && roomJob(sim.venue) === "leak") {
    w.water.position.y = -0.25 - drop;
    // (dry: no sheet of water left, only the tiles, the ropes on them and the swimmers standing there)
    w.water.visible = drop < LEAK_TUNING.drop - 0.03;
  }
  if (w.laneRopes) w.laneRopes.position.y = -drop;
  // (2 January 2027: where the venue's own floor is the basin, its ripples of light go with the water, or a dry floor looks wet)
  // (scene.mjs sets the light's caustics after this, times `wet`)
  if (r?.caustics) r.wet = Math.min(1, Math.max(0, LEAK_TUNING.drop - drop) / 0.4);
  if (r?.shell) {
    const sh = r.shell,
      waterY = -0.25 - drop;
    sh.visible = drop > 0.004;
    if (sh.userData.wet) {
      sh.userData.wet.position.y = waterY + 0.17;
      sh.userData.wet.visible = drop > 0.05;
    }
    const draining = !!L && L.stage === "leaking" && L.level > 0.04,
      su = sh.userData.swirlU;
    if (su) {
      su.uTime.value = time;
      su.uOn.value += ((draining ? 1 : 0) - su.uOn.value) * Math.min(1, dt * 2);
      sh.userData.swirl.visible = su.uOn.value > 0.01;
      sh.userData.swirl.position.set(0, waterY + 0.015, 1.5);
    }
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
  unseenDeck(w, r, !!w.belowCam);
  const below = sim.coaches.some((c) => c.below);
  r.room.visible = below;
  if (!below) return;
  const flood = L ? L.flood : 0,
    on = !!L && (L.stage === "leaking" || L.stage === "empty");
  syncPlantArt(w, r.art, sim, time, on, flood);
  if (r.sprayU) {
    r.sprayU.uTime.value = time;
    r.sprayU.uOn.value += ((on ? 1 : 0) - r.sprayU.uOn.value) * Math.min(1, dt * 4);
    r.spray.visible = r.jet.visible = r.sprayU.uOn.value > 0.01;
  }
  const left = L ? L.hammers : 1;
  r.hammers.forEach((h, i) => (h.visible = i < left && i < sim.coaches.length));
  const exit = sim.coach.below && sim.coach.ground >= LANDING_TOP - 0.01;
  r.exitGlow.material.opacity = exit ? 0.35 + 0.25 * Math.sin(time * 5) : 0;
}
// While this machine's view is down here, the hall's crowd and its officials are not drawn (they are never culled, so they were:
// 150k triangles nobody saw). By layers, so what shows and hides them upstairs is left alone; found once each time he goes down.
function unseenDeck(w, r, down) {
  if (down === !!r.unseen) return;
  if (!down) {
    for (const o of r.unseen) o.layers.enable(0);
    r.unseen = null;
    return;
  }
  const mine = new Set();
  for (const g of w.coachGroups || []) g.traverse((o) => mine.add(o));
  r.unseen = [];
  w.scene.traverse((o) => {
    if (!o.isMesh || o.frustumCulled || mine.has(o) || !(o.name.startsWith("crowd-") || o.isSkinnedMesh))
      return;
    o.layers.disable(0);
    r.unseen.push(o);
  });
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
export function poseCoachBelow(cg, c, look = "waters", plan = null) {
  if (!c.below) return false;
  if (c.pole && plan) {
    const POLE = plan.poles[c.pole.at],
      a = c.pole.a,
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
