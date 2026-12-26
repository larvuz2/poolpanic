// The Community Pool dressed as the Harbourside (scene/harbourside.mjs, 28 October 2026): built headless from the real model
// (dist/assets/club/harbourside.glb, parsed here; its pictures are stand-ins), it must keep every hook the classic pool has (the
// same hit boxes and labels, the fins, the rings, the doors), cost fewer draw calls than the classic pool, and stay within its
// budget (triangles, file sizes). The classic pool is still the one built until the model is in, and with ?nomodels.
import assert from "node:assert/strict";
import { readFileSync, statSync, readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import * as THREE from "./dist/assets/three.module.js";
import { GLTFLoader } from "./dist/assets/GLTFLoader.js";
import { PoolWorld, LIGHTING } from "./dist/scene.mjs";
import { PoolSimulation } from "./dist/sim.mjs";
import { primeHarbourside, harbourReady, HARBOUR_TILES } from "./dist/scene/harbourside.mjs";

const runtime = process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const { createCanvas } = runtime
  ? await import(pathToFileURL(runtime + "/@napi-rs/canvas/index.js"))
  : await import("@napi-rs/canvas");
globalThis.document = { createElement: () => createCanvas(256, 128) };
globalThis.window = { matchMedia: () => ({ matches: false }) };
const container = { clientWidth: 1440, clientHeight: 900 };
const DIR = "dist/assets/club/";

// ---- the files: there, and small enough --------------------------------------------------------------------------------------
// (the tile sets are the surface library's since 26 December 2026: surface-check.mjs)
const pictures = [
  ...HARBOUR_TILES.flatMap((t) => [t, t + "_n"]),
  "atlas_signs",
  "atlas_cut",
  "floor_paint",
  "mural",
  "floor_ao",
  "harbour",
];
let pictureBytes = 0;
for (const p of pictures) pictureBytes += statSync(DIR + p + ".webp").size;
const glbBytes = statSync(DIR + "harbourside.glb").size;
// (11 MB since 2 November 2026: its positions are floats, exact, so nothing a few mm over a surface fights it for the pixels)
assert.ok(glbBytes < 11e6, `the model is ${(glbBytes / 1e6).toFixed(1)} MB (budget 11)`);
assert.ok(pictureBytes < 2e6, `the pictures are ${(pictureBytes / 1e6).toFixed(1)} MB (budget 2)`);
assert.deepEqual(
  readdirSync(DIR)
    .filter((f) => f.endsWith(".webp"))
    .map((f) => f.slice(0, -5))
    .sort(),
  [...pictures].sort(),
  "every picture in the folder is used",
);

// ---- before the model is in: the classic pool --------------------------------------------------------------------------------
assert.equal(harbourReady(), false);
const classic = new PoolWorld(container, () => {}, { headless: true });
assert.equal(classic.lightingName, "indoor", "until the model is in, the classic pool and its light");
assert.equal(classic.scene.getObjectByName("harbourside"), undefined);

// ---- the model -----------------------------------------------------------------------------------------------------------------
const data = readFileSync(DIR + "harbourside.glb");
const gltf = await new Promise((resolve, reject) =>
  new GLTFLoader().parse(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
    "",
    resolve,
    reject,
  ),
);
const info = JSON.parse(readFileSync(DIR + "harbourside.json", "utf8"));
primeHarbourside({
  scene: gltf.scene,
  info,
  textures: Object.fromEntries(pictures.map((p) => [p, new THREE.Texture()])),
});
let triangles = 0;
const classes = new Set();
gltf.scene.traverse((o) => {
  if (!o.isMesh) return;
  triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
  classes.add(o.material.name.replace(/^H_/, ""));
  if (/^(tile_|signs|cut)/.test(o.material.name.replace(/^H_/, ""))) {
    assert.ok(o.geometry.attributes.uv, `${o.name}: a textured mesh keeps its UVs (gltfpack -kv)`);
    // (as floats, gltfpack -vtf: quantized, they would need the file's texture transform, which the game's materials never read)
    assert.ok(o.geometry.attributes.uv.array instanceof Float32Array, `${o.name}: its UVs are floats`);
  }
});
assert.ok(triangles < 260000, `${triangles} triangles (budget 260k)`);
for (const name of ["Door_Men", "Door_Women", "Fins_1", "Fins_2", "Fins_3", "NearWall", "ShadowOnly"])
  assert.ok(gltf.scene.getObjectByName(name), name + " is its own node");
assert.ok(info.lights.length >= 10 && info.anchors.Flashlight.length === 1);
assert.ok(LIGHTING.harbour, "the Harbourside's look");

// ---- with the model: the same pool to play -------------------------------------------------------------------------------------
const world = new PoolWorld(container, () => {}, { headless: true });
assert.equal(
  world.lightingName,
  "harbour",
  "the Community Pool takes the Harbourside's look once the model is in",
);
const root = world.scene.getObjectByName("harbourside");
assert.ok(root, "the model is in the scene");
{
  // (the model's eight-sided ladder rails are bent again, round: scene/ladders.mjs)
  const rails = root.getObjectByName("ladder-rails");
  assert.ok(rails, "the ladders' rails are round ones");
  rails.geometry.computeBoundingBox();
  const { min, max } = rails.geometry.boundingBox;
  assert.ok(
    min.x < -5.3 && max.x > 5.3 && min.y < -1.2 && max.y > 0.8,
    "both ladders, from the water to the deck",
  );
  assert.ok(rails.geometry.index.count / 3 >= 4 * 1000, "four rails, many steps to a bend");
}
const hooks = (w) => w.clickables.map((c) => JSON.stringify({ ...c.userData })).sort();
assert.deepEqual(hooks(world), hooks(classic), "the same hit boxes as the classic pool");
const labels = (w) => w.labels.map((l) => l.text).sort();
assert.deepEqual(labels(world), labels(classic), "the same labels as the classic pool");
assert.equal(world.finPairs.length, 3, "the model's three pairs of fins are the rack's");
assert.ok(world.finPairs.every((f) => f.parent && root.getObjectById(f.id)));
assert.equal(world.ringModels.length, classic.ringModels.length, "the life rings");
for (const k of ["fishNetRack", "flashlightRack", "skimmerRack", "fuseLever", "water"])
  assert.ok(world[k], k + " is there, as in the classic pool");
assert.ok(world.windowGlass?.length && world.lightShafts?.length, "glass for the storm, shafts for the sun");

// ---- a guided shift's pool one lane wide (29 November 2026, spatial.mjs withLanes): the model's basin out in that world only,
// the game's narrow basin in, deck either side of it
{
  const { withLanes, VENUES } = await import("./dist/spatial.mjs");
  const narrow = new PoolWorld(container, () => {}, { headless: true, venue: withLanes(VENUES.club, 1) });
  const nroot = narrow.scene.getObjectByName("harbourside");
  const named = (r, n) => {
    let found = null;
    r.traverse((o) => {
      if (!found && o.isMesh && o.name === n) found = o;
    });
    return found;
  };
  assert.equal(
    named(nroot, "S_tile_pool_mosaic").visible,
    false,
    "the model's basin hidden for the narrow pool",
  );
  assert.equal(named(root, "S_tile_pool_mosaic").visible, true, "and kept in every other shift");
  // (the model's surround brought in round it: the deck's hole the narrow pool's, the blue band and the ladders moved in)
  const extent = (mesh, keep) => {
    const pos = mesh.geometry.attributes.position,
      v = new THREE.Vector3();
    let max = 0;
    for (const i of new Set(mesh.geometry.index.array)) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      if (keep(v)) max = Math.max(max, Math.abs(v.x));
    }
    return max;
  };
  nroot.updateMatrixWorld(true);
  const lost = VENUES.club.pool.halfX - 1.8;
  const hole = (r) =>
    extent(named(r, "S_tile_deck_tile"), (v) => Math.abs(v.x) < 6 && Math.abs(Math.abs(v.z) - 8.3) < 0.01);
  assert.ok(
    Math.abs(hole(nroot) - 1.8) < 0.01,
    "the deck's hole the narrow pool's: the deck covers the rest",
  );
  assert.ok(Math.abs(hole(root) - VENUES.club.pool.halfX) < 0.01, "and the big pool's in every other shift");
  const band = (r) =>
    extent(
      named(r, "S_tile_wall_sea"),
      (v) => Math.abs(v.x) < 6.3 && Math.abs(v.z) < 9.6 && Math.abs(v.y) < 0.05,
    );
  assert.ok(
    Math.abs(band(root) - band(nroot) - lost) < 0.01,
    "the blue tile band moved in round the narrow pool",
  );
  const ladders = (r) =>
    extent(named(r, "S_metal"), (v) => v.y > 0.5 && Math.abs(v.z) < 5.9 && Math.abs(v.x) < 6.3);
  assert.ok(Math.abs(ladders(root) - ladders(nroot) - lost) < 0.01, "the ladders and posts moved in with it");
  // (the round rails too: a lesson's ladders had none, once the wide pool behind the menu had taken the model's out)
  const rails = (r) => extent(named(r, "ladder-rails"), () => true);
  assert.ok(named(nroot, "ladder-rails"), "its ladders have their rails");
  assert.ok(Math.abs(rails(root) - rails(nroot) - lost) < 0.01, "moved in with them");
  narrow.scene.traverse((o) => assert.notEqual(o.name, "narrow-pool-deck"));
  const cut = named(nroot, "S_metal"),
    whole = named(root, "S_metal"),
    model = named(gltf.scene, "S_metal");
  assert.notEqual(cut.geometry, model.geometry, "the cut mesh has a geometry of its own");
  assert.ok(cut.geometry.index.count < model.geometry.index.count, "the old basin's ladders and posts out");
  assert.equal(whole.geometry, model.geometry, "every other shift's model untouched");
  assert.ok(Math.abs(narrow.water.geometry.parameters.width - 3.5) < 1e-6, "the water one lane wide");
  // (the floor's paint and baked shading read from where they were round the big pool: the DEEP END and SHALLOW END words and
  // the flag posts' shadows moved in with them, the width lost and how far round it)
  assert.deepEqual(
    narrow.narrowFloor
      .toArray()
      .slice(0, 2)
      .map((v) => Math.round(v * 100) / 100),
    [1.8, 3.2],
    "the floor's paint and shading moved in round the narrow pool",
  );
  assert.equal(world.narrowFloor, null, "and read where they are in every other shift");
}

// the fins go as they are rented, the doors swing as guests come and go, the near wall is only for the Coach Cam
const sim = new PoolSimulation(1, 70);
sim.schedule = [];
sim.start();
sim.finsAvailable = 1;
const men = root.getObjectByName("Door_Men"),
  before = men.quaternion.clone();
sim.doors[-1] = 1;
world.sync(sim, 1);
assert.deepEqual(
  world.finPairs.map((f) => f.visible),
  [true, false, false],
);
assert.ok(men.quaternion.angleTo(before) > 0.5, "the men's door swings open");
sim.doors[-1] = 0;
world.sync(sim, 3);
assert.ok(men.quaternion.angleTo(before) < 0.01, "and shuts");
// the changing rooms' doors are in the back wall (30 October 2026) and swing out onto the deck, never into the wall
for (const [name, side] of [
  ["Door_Men", -1],
  ["Door_Women", 1],
]) {
  const door = root.getObjectByName(name),
    centre = () => new THREE.Box3().setFromObject(door).getCenter(new THREE.Vector3());
  assert.ok(
    world.lockerDoors.some((d) => d.hinge === door && d.side === side),
    name + " is swung by the game's door sync",
  );
  assert.ok(
    Math.abs(Math.abs(centre().x) - 10.7) < 0.3 && centre().z < -16.4,
    name + " stands in the back wall",
  );
  sim.doors[side] = 0;
  world.sync(sim, 4);
  const shut = centre();
  sim.doors[side] = 1;
  world.sync(sim, 4.1);
  assert.ok(centre().z > shut.z + 0.3, name + " swings out onto the deck");
  sim.doors[side] = 0;
  world.sync(sim, 4.2);
}
const near = root.getObjectByName("NearWall");
assert.equal(near.visible, false, "the overview never sees the near wall");
world.hall.setCoach(true);
assert.equal(near.visible, true, "the Coach Cam does");
world.hall.setCoach(false);

// ---- the shared things (scene/things.mjs) in a lesson's pool, built after the wide one as in the game (its menu stands before it):
// that one has taken the model's own blocks and poles out of the shape both share, and the lesson's lines hung from nothing, a
// classic block and its "01" card stood in it (26 December 2026)
{
  const { withLanes, VENUES } = await import("./dist/spatial.mjs");
  const { useThings } = await import("./dist/scene/things.mjs");
  const file = Buffer.from(readFileSync("dist/assets/things/atlas.glb")),
    size = file.readUInt32LE(12),
    json = JSON.parse(file.subarray(20, 20 + size));
  // (its shapes; pictures need a browser)
  for (const k of ["images", "textures", "samplers", "materials", "extensionsUsed", "extensionsRequired"])
    delete json[k];
  for (const m of json.meshes) for (const p of m.primitives) delete p.material;
  file.write(JSON.stringify(json).padEnd(size), 20);
  const things = await new Promise((resolve, reject) =>
    new GLTFLoader().parse(
      file.buffer.slice(file.byteOffset, file.byteOffset + file.length),
      "",
      resolve,
      reject,
    ),
  );
  useThings(things.scene);
  const words = [],
    plate = PoolWorld.prototype.textPlane;
  PoolWorld.prototype.textPlane = function (text, ...rest) {
    words.push(text);
    return plate.call(this, text, ...rest);
  };
  const at = new THREE.Matrix4(),
    p = new THREE.Vector3();
  const standing = (w, name) => {
    const batch = w.things,
      id = batch.userData.ids.get(name),
      found = [];
    for (let i = 0; i < batch.instanceCount; i++)
      if (batch.getGeometryIdAt(i) === id) {
        p.setFromMatrixPosition(batch.getMatrixAt(i, at));
        found.push([p.x, p.z].map((v) => Math.round(v * 100) / 100));
      }
    return found;
  };
  const wide = new PoolWorld(container, () => {}, { headless: true });
  assert.equal(standing(wide, "bunting-pole").length, 4, "a pole at each end of the two flag lines");
  assert.equal(standing(wide, "start-block").length, 3, "a block a lane");
  for (const count of [1, 2]) {
    words.length = 0;
    const venue = withLanes(VENUES.club, count),
      lesson = new PoolWorld(container, () => {}, { headless: true, venue }),
      post = venue.pool.halfX + 1;
    assert.deepEqual(
      standing(lesson, "bunting-pole").sort(),
      [
        [-post, -5.7],
        [-post, 5.7],
        [post, -5.7],
        [post, 5.7],
      ].sort(),
      count + " lanes: the flag lines' four poles, beside the narrow pool",
    );
    assert.deepEqual(
      standing(lesson, "start-block"),
      venue.lanes.map((x) => [x, -9.15]),
      count + " lanes: the shared block at each",
    );
    assert.ok(!words.some((t) => /^0?\d$/.test(t)), "and no classic block's number or card: " + words);
    assert.ok(lesson.scene.getObjectByName("ladder-rails"), "and the ladders' rails");
  }
  delete PoolWorld.prototype.textPlane;
}

// ---- cheaper to draw than the classic pool ------------------------------------------------------------------------------------
const drawn = (w) => {
  let n = 0;
  w.scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine) && o.visible && o.material?.visible !== false) n++;
  });
  return n;
};
assert.ok(
  drawn(world) < drawn(classic),
  `${drawn(world)} draw calls against the classic pool's ${drawn(classic)}`,
);
// every mesh of the venue draws its own material class (the shaders the game compiles stay few)
assert.ok(classes.size <= 26, classes.size + " material classes");

console.log(
  `Harbourside checks passed: the model (${(glbBytes / 1e6).toFixed(1)} MB, ${Math.round(triangles / 1000)}k triangles, ${classes.size} materials) and its pictures (${(pictureBytes / 1e6).toFixed(2)} MB); the classic pool till it is in; the same hit boxes and labels; the fins, rings, doors and near wall at work; a lesson's pool one lane wide in the model's hall; ${drawn(world)} draw calls against ${drawn(classic)}.`,
);
