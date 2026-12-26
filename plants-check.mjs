// The plant library (scene/plants.mjs, art pass, 26 December 2026): every species builds, within its budget; the atlas is there and
// small; and in the pools that plant with it (Splash Park, the Jumping Pool), built headless from their real models, the old
// planting goes, the whole garden costs at most three draws, 130,000 triangles and 30 MB of the graphics card, its corners are
// floats, and no plant stands in the pool or on the walking floor.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { pathToFileURL } from "node:url";
import * as THREE from "./dist/assets/three.module.js";
import { GLTFLoader } from "./dist/assets/GLTFLoader.js";
import { PoolWorld } from "./dist/scene.mjs";
import { VENUES } from "./dist/spatial.mjs";
import { SPECIES, CELLS, ATLAS, TRUNKS, makePlant, primePlants, pieces } from "./dist/scene/plants.mjs";
import { primeSplashPark, splashPictures } from "./dist/scene/splashpark.mjs";
import { primeDiveClub, diveClubPictures } from "./dist/scene/diveclub.mjs";
import { primeLagoonClub, lagoonClubPictures } from "./dist/scene/lagoonclub.mjs";
import { primeKidsPool, kidsPictures } from "./dist/scene/kidspool.mjs";
import { primeRiverClub, riverClubPictures } from "./dist/scene/riverclub.mjs";
import { primeWaveClub, waveClubPictures } from "./dist/scene/waveclub.mjs";
import { primeSeniorClub, seniorClubPictures } from "./dist/scene/seniorclub.mjs";
import { primeOnsenClub, onsenClubPictures } from "./dist/scene/onsenclub.mjs";
import { primeCruiseClub, cruiseClubPictures } from "./dist/scene/cruiseclub.mjs";
import { primeRoofClub, roofClubPictures } from "./dist/scene/roofclub.mjs";

const runtime = process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const { createCanvas } = runtime
  ? await import(pathToFileURL(runtime + "/@napi-rs/canvas/index.js"))
  : await import("@napi-rs/canvas");
globalThis.document = { createElement: () => createCanvas(256, 128) };
globalThis.window = { matchMedia: () => ({ matches: false }) };
const container = { clientWidth: 1440, clientHeight: 900 };

// ---- the atlas and the species -----------------------------------------------------------------------------------------------------
const bytes = statSync("dist/assets/plants/" + ATLAS).size;
assert.ok(bytes < 2e6, `the atlas is ${(bytes / 1e6).toFixed(1)} MB (budget 2)`);
assert.equal(Object.keys(CELLS).length, 16);
const names = Object.keys(SPECIES);
for (const name of names) {
  const plant = makePlant(name),
    low = makePlant(name, 0, {}, 0.5);
  assert.ok(plant.triangles > 0 && plant.triangles < 8000, `${name}: ${plant.triangles} triangles`);
  assert.ok(low.triangles <= plant.triangles, `${name}: no dearer on Low`);
  for (const part of ["leaf", "solid", "gloss"]) {
    assert.ok(plant[part].p.every(Number.isFinite) && plant[part].n.every(Number.isFinite), name);
    assert.ok(
      plant[part].c.every((c) => c >= 0 && c <= 2.3),
      `${name}: its colours fit (doubled in the shader)`,
    );
  }
  assert.deepEqual(makePlant(name).solid.p, plant.solid.p, `${name}: the same every time`);
}

// ---- every palm has a trunk under its crown and a crown on its trunk ------------------------------------------------------------
for (const [name, far] of ["coconutPalm", "fanPalm"].flatMap((n) => [[n], [n, true]]))
  for (let variant = 0; variant < 3; variant++) {
    const height = 5,
      lean = name === "coconutPalm" ? 1.2 : 0.05,
      { p } = makePlant(name, variant, { height, lean, far }).solid;
    let foot = 0,
      top = 0,
      crown = 0;
    for (let i = 0; i < p.length; i += 3) {
      const [x, y, z] = [p[i], p[i + 1], p[i + 2]],
        out = Math.hypot(x - (name === "coconutPalm" ? lean : 0), z);
      if (y < 0.1 && Math.hypot(x, z) < 0.6) foot++;
      if (Math.hypot(out, y - height) < 0.4) top++;
      if (out > 0.8) crown++;
    }
    assert.ok(foot > 0, `${name}: its trunk stands on the ground`);
    assert.ok(top > 12, `${name}: trunk and crown meet at its top`);
    assert.ok(crown > 50, `${name}: it has a crown`);
  }

// What of a venue's model hangs in the air: fronds no vertex of anything else comes within 0.4 m of, and palm trunks (over 3 m,
// ringed) with no frond at their top. The model's own trees that were taken out must leave neither behind (27 December 2026).
function leftInTheAir(root) {
  const all = pieces(root, () => true),
    cells = new Map(),
    key = (x, y, z) => Math.floor(x / 0.4) + "," + Math.floor(y / 0.4) + "," + Math.floor(z / 0.4);
  for (const piece of all)
    for (const q of piece.points) {
      const k = key(q.x, q.y, q.z);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push([q, piece]);
    }
  const near = (q, d, test) => {
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (let c = -1; c <= 1; c++)
          for (const [p, piece] of cells.get(key(q.x + a * 0.4, q.y + b * 0.4, q.z + c * 0.4)) || [])
            if (test(piece) && p.distanceTo(q) < d) return true;
    return false;
  };
  const bad = [];
  for (const piece of all) {
    const { box, cls, hex, triangles, points } = piece;
    if (cls === "cut" && triangles.length > 2 && box.min.y > 1.5) {
      if (!points.some((q) => near(q, 0.4, (other) => other.cls !== "cut"))) bad.push(["a frond", box.min]);
    } else if (TRUNKS.has(hex) && triangles.length >= 60 && box.max.y - box.min.y > 3) {
      const tip = points.reduce((a, q) => (q.y > a.y ? q : a));
      if (!near(tip, 0.6, (other) => other.cls === "cut")) bad.push(["a bare trunk", tip]);
    }
  }
  return bad.map(([what, at]) => `${what} at ${at.toArray().map((n) => n.toFixed(1))}`);
}

// ---- the pools that plant with it ------------------------------------------------------------------------------------------------
// The plan's planters (palms and pots the venue stands on the deck), where a plant may be low inside the deck.
const planters = (venue) => (x, z) =>
  (venue.furniture || []).some((f) => /palm|plant/.test(f.kind) && Math.hypot(x - f.x, z - f.z) < 2.6);
const corner = (x, z) => Math.hypot(x + 14.7, z - 11.5) < 3 || Math.hypot(x - 15.5, z + 11.2) < 3;
// [venue, assets folder, model, prime, pictures, allowed]; `allowed`: null for a venue whose floor is not a plain rectangle
// round its pool (the river, the springs)
const POOLS = [
  // (and the pots along Splash Park's hotel front)
  ["resort", "splash", "splash", primeSplashPark, splashPictures, (x, z) => z < -14.75 || corner(x, z)],
  ["dive", "dive-club", "dive", primeDiveClub, diveClubPictures, () => false],
  ["lagoon", "lagoon", "lagoon", primeLagoonClub, lagoonClubPictures, corner],
  ["kids", "kids", "kids", primeKidsPool, kidsPictures, () => false],
  ["river", "river-club", "river", primeRiverClub, riverClubPictures, null],
  ["wave", "wave-club", "wave", primeWaveClub, waveClubPictures, planters(VENUES.wave)],
  ["senior", "senior-club", "senior", primeSeniorClub, seniorClubPictures, planters(VENUES.senior)],
  ["onsen", "onsen-club", "onsen", primeOnsenClub, onsenClubPictures, null],
  ["cruise", "cruise-club", "cruise", primeCruiseClub, cruiseClubPictures, planters(VENUES.cruise)],
  ["roof", "roof-club", "roof", primeRoofClub, roofClubPictures, planters(VENUES.roof)],
];
const load = async (path) => {
  const data = readFileSync(path);
  return new Promise((resolve, reject) =>
    new GLTFLoader().parse(
      data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
      "",
      resolve,
      reject,
    ),
  );
};
primePlants(new THREE.Texture());
const said = [];
for (const [id, dir, file, prime, pictures, allowed] of POOLS) {
  const venue = VENUES[id],
    info = JSON.parse(readFileSync(`dist/assets/${dir}/${file}.json`, "utf8")),
    gltf = await load(`dist/assets/${dir}/${file}.glb`);
  prime({
    scene: gltf.scene,
    info,
    textures: Object.fromEntries(pictures(info).map((p) => [p, new THREE.Texture()])),
  });
  const world = new PoolWorld(container, () => {}, { headless: true, venue });
  const garden = world.scene.getObjectByName("plants");
  assert.ok(garden, id + " is planted");
  let model = null;
  world.scene.traverse((o) => (model ||= o.userData.material ? o : null));
  assert.deepEqual(leftInTheAir(model).slice(0, 4), [], id + ": nothing of the old planting left in the air");
  assert.ok(garden.children.length <= 3, id + ": at most three draws");
  let triangles = 0,
    geometry = 0;
  const P = venue.pool,
    D = venue.deck;
  for (const mesh of garden.children) {
    const g = mesh.geometry,
      at = g.attributes.position;
    assert.ok(at.array instanceof Float32Array, "positions stay floats");
    assert.ok(at.array.every(Number.isFinite), `${id}: a corner is not a number in ${mesh.name}`);
    triangles += g.index.count / 3;
    geometry += g.index.array.byteLength;
    for (const a of Object.values(g.attributes)) geometry += a.array.byteLength;
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i),
        y = at.getY(i),
        z = at.getZ(i);
      if (y > 2.2 || !allowed) continue;
      assert.ok(
        !(Math.abs(x) < P.halfX && Math.abs(z) < P.halfZ),
        `${id}: a plant in the pool at ${x}, ${z}`,
      );
      const inside = x > D.minX + 0.5 && x < D.maxX - 0.5 && z > D.minZ + 0.5 && z < D.maxZ - 0.5;
      assert.ok(
        !inside || y < -0.01 || allowed(x, z),
        `${id}: on the walking floor at ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`,
      );
    }
  }
  assert.ok(triangles <= 130000, `${id}: ${triangles} triangles (budget 130k)`);
  const card = geometry + (2048 * 2048 * 4 * 4) / 3;
  assert.ok(card < 30e6, `${id}: ${(card / 1e6).toFixed(1)} MB on the graphics card (budget 30)`);
  said.push(
    `${id} ${Math.round(triangles / 1000)}k triangles, ${garden.children.length} draws, ${(card / 1e6).toFixed(0)} MB`,
  );
}
console.log(
  `Plant checks passed: ${names.length} species, the atlas ${(bytes / 1e6).toFixed(2)} MB; ${said.join("; ")}.`,
);
