// For the checks (not a check itself): a dressed venue built headless from its real model (parsed here; its pictures are
// stand-ins) with the shared things in it, as a shift has it.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import * as THREE from "./dist/assets/three.module.js";
import { GLTFLoader } from "./dist/assets/GLTFLoader.js";
import { PoolWorld } from "./dist/scene.mjs";
import { VENUES } from "./dist/spatial.mjs";
import { useThings, THINGS_FILE } from "./dist/scene/things.mjs";
import { primeFinStation } from "./fin-station-kit.mjs";
import { primePlants } from "./dist/scene/plants.mjs";

const runtime = process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const { createCanvas } = runtime
  ? await import(pathToFileURL(runtime + "/@napi-rs/canvas/index.js"))
  : await import("@napi-rs/canvas");
globalThis.document = { createElement: () => createCanvas(256, 128) };
globalThis.window = { matchMedia: () => ({ matches: false }) };

// (a model with its pictures taken out of its JSON: Node has no Image to read them into)
const bare = (data) => {
  const length = data.readUInt32LE(12),
    json = JSON.parse(data.subarray(20, 20 + length).toString("utf8"));
  delete json.images;
  delete json.textures;
  for (const m of json.materials || [])
    for (const holder of [m, m.pbrMetallicRoughness || {}])
      for (const k of Object.keys(holder)) if (/Texture$/.test(k)) delete holder[k];
  let text = JSON.stringify(json);
  text = Buffer.from(text + " ".repeat((4 - (Buffer.byteLength(text) % 4)) % 4));
  const head = Buffer.from(data.subarray(0, 20)),
    rest = data.subarray(20 + length);
  head.writeUInt32LE(20 + text.length + rest.length, 8);
  head.writeUInt32LE(text.length, 12);
  return Buffer.concat([head, text, rest]);
};
const parse = async (file) => {
  const data = bare(readFileSync(file));
  return new Promise((resolve, reject) =>
    new GLTFLoader().parse(
      data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
      "",
      resolve,
      reject,
    ),
  );
};
// venue: [folder, file, module, its prime, the root's name in the scene]
export const DRESSED = {
  club: ["club", "harbourside", "harbourside", "primeHarbourside"],
  resort: ["splash", "splash", "splashpark", "primeSplashPark"],
  lagoon: ["lagoon", "lagoon", "lagoonclub", "primeLagoonClub"],
  aquatic: ["aquatic", "aquatic", "aquaticclub", "primeAquaticClub"],
  disco: ["disco", "disco", "discoclub", "primeDiscoClub"],
  kids: ["kids", "kids", "kidspool", "primeKidsPool"],
  senior: ["senior-club", "senior", "seniorclub", "primeSeniorClub"],
  river: ["river-club", "river", "riverclub", "primeRiverClub"],
  wave: ["wave-club", "wave", "waveclub", "primeWaveClub"],
  roof: ["roof-club", "roof", "roofclub", "primeRoofClub"],
  cruise: ["cruise-club", "cruise", "cruiseclub", "primeCruiseClub"],
  onsen: ["onsen-club", "onsen", "onsenclub", "primeOnsenClub"],
  dive: ["dive-club", "dive", "diveclub", "primeDiveClub"],
  arena: ["arena-club", "arena", "arenaclub", "primeArenaClub"],
};

let things = false;
export async function dressedWorld(id) {
  if (!things) {
    useThings((await parse("dist/assets/" + THINGS_FILE)).scene);
    await primeFinStation();
    // (planted as a shift is: the planting rewrites the model's triangles before and between the cuts)
    primePlants(new THREE.Texture());
    things = true;
  }
  const [dir, file, module, prime] = DRESSED[id],
    folder = `dist/assets/${dir}/`,
    info = JSON.parse(readFileSync(folder + file + ".json", "utf8")),
    scene = (await parse(folder + file + ".glb")).scene,
    textures = new Proxy(
      {},
      { get: (t, k) => (typeof k === "string" ? (t[k] ||= new THREE.Texture()) : t[k]) },
    );
  const surfaceInfo = JSON.parse(readFileSync("dist/assets/surfaces/manifest.json", "utf8")).sets;
  (await import(`./dist/scene/${module}.mjs`))[prime]({ scene, info, textures, surfaceInfo });
  const world = new PoolWorld({ clientWidth: 1440, clientHeight: 900 }, () => {}, {
    headless: true,
    venue: VENUES[id],
  });
  // the model's own clone in the world: the group that holds its meshes
  const root = world.scene.children.find((o) => {
    let dressed = false;
    o.traverse((c) => (dressed ||= /^(dressed|harbourside):/.test(c.material?.name || "")));
    return dressed && !o.isMesh;
  });
  return { world, venue: VENUES[id], root, info };
}
