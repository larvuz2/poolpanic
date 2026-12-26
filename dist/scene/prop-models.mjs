// Small props as models (16 October 2026): Tripo meshes made from a line of text on fal (tripo3d/p2/text-to-3d) and shrunk for the
// game (tools/glb_shrink.py): the mop and its yellow bucket (the wet spots, incidents/wet.mjs), the Kids Pool's floating toys and
// Senior Aqua Fit's wheelchair, pool hoist, armchairs, plants, tea trolley, gramophone and loungers.
// `propModel(name, fit)` gives a group at once with a simple stand-in in it, built from boxes and balls, and the model takes its place
// when it has loaded (once, shared by every copy: the game asks for the files with `loadProp`, as each shift begins). A prop that
// does not load keeps its stand-in, so the game never waits on one.
//
// `fit` sizes the model from its own bounding box: `height` (metres, to the top) or `size` (the longest side), standing on the group's
// floor (y = 0) and centred over its origin, or with `center` its box's middle at that point; `turn` turns it about y round that
// middle. The files keep the orientation Tripo gives (+y up, the front to +z).
//
// The things a coach carries (29 November 2026, the creator: "I want the actual assets… generated from Meshy or one of those.
// Very well optimized"): `carry-<item>`, a Meshy 7.1 model each from a GPT Image 2.5 picture (tools/carry_props.sh: about 3,000
// triangles, a 512 texture, 100 to 180 KB), loaded behind the menu (app.mjs) and fitted by `carriedModel` to the box of the
// code-built item it replaces, which stays as its stand-in.
import { Waiting } from "./waiting.mjs";
import { THREE } from "./kit.mjs";

export const CARRY_ITEMS = [
  "fins",
  "tube",
  "lifering",
  "flashlight",
  "medkit",
  "chlorine",
  "relief",
  "goggles",
  "treats",
  "mop",
  "fishnet",
  "skimmer",
  "tray",
  "hammer", // (the plant room's, incidents/leak.mjs)
];
export const CARRY_PROPS = CARRY_ITEMS.map((item) => "carry-" + item);
// (the same with their pictures at twice the size, for the Coach Cam's hands: loaded when it is switched on, scene.mjs)
export const CARRY_HD = CARRY_PROPS.map((name) => name + "-hd");

export const PROP_FILES = {
  mop: "props/mop.glb",
  "mop-bucket": "props/mop-bucket.glb",
  duck: "props/duck.glb",
  "swim-ring": "props/swim-ring.glb",
  // Senior Aqua Fit (scene/senior.mjs, scene/senior-view.mjs)
  wheelchair: "props/wheelchair.glb",
  hoist: "props/hoist.glb",
  armchair: "props/armchair.glb",
  monstera: "props/monstera.glb",
  trolley: "props/trolley.glb",
  gramophone: "props/gramophone.glb",
  lounger: "props/lounger.glb",
  // The Wave Pool (scene/wave.mjs)
  "lifeguard-tower": "props/lifeguard-tower.glb",
  surfboard: "props/surfboard.glb",
  "beach-umbrella": "props/beach-umbrella.glb",
  "deck-chair": "props/deck-chair.glb",
  // The Rooftop Pool (scene/rooftop.mjs, scene/roof-view.mjs): image-to-3D (tripo3d/p2/image-to-3d) from product pictures,
  // quantized (KHR_mesh_quantization, which the GLTFLoader reads by itself) and shrunk.
  sunbed: "props/sunbed.glb",
  cabana: "props/cabana.glb",
  parasol: "props/parasol.glb",
  "dj-booth": "props/dj-booth.glb",
  speaker: "props/speaker.glb",
  "bar-counter": "props/bar-counter.glb",
  "bar-stool": "props/bar-stool.glb",
  margarita: "props/margarita.glb",
  "palm-planter": "props/palm-planter.glb",
  "side-table": "props/side-table.glb",
  "lounge-sofa": "props/lounge-sofa.glb",
  "ice-bucket": "props/ice-bucket.glb",
  lantern: "props/lantern.glb",
  "potted-plant": "props/potted-plant.glb",
  // The cruise ship (scene/cruise.mjs): image-to-3D from product pictures, as the Rooftop Pool's.
  "cruise-lounger": "props/cruise-lounger.glb",
  "steamer-chair": "props/steamer-chair.glb",
  lifeboat: "props/lifeboat.glb",
  "pool-bar": "props/pool-bar.glb",
  "towel-cart": "props/towel-cart.glb",
  "ship-bell": "props/ship-bell.glb",
  "lifejacket-box": "props/lifejacket-box.glb",
  "deck-umbrella": "props/deck-umbrella.glb",
  // The Mountain Hot Springs (scene/onsen.mjs): Tripo models, quantized and shrunk like the cruise ship's.
  "stone-lantern": "props/stone-lantern.glb",
  "onsen-bucket": "props/onsen-bucket.glb",
  "snowy-cedar": "props/snowy-cedar.glb",
  "bamboo-spout": "props/bamboo-spout.glb",
  "onsen-bench": "props/onsen-bench.glb",
  bathhouse: "props/bathhouse.glb",
  "yu-sign": "props/yu-sign.glb",
  "snow-rock": "props/snow-rock.glb",
  // The plant room under the Aquatic Centre (incidents/leak.mjs, scene/leak-view.mjs): its machines and its door, loaded with the
  // venue (app.mjs VENUE_LOADS).
  ...Object.fromEntries(
    ["tank-leaking", "tank", "boiler", "pump", "workbench", "crate", "pallet", "barrel", "valve", "door"].map(
      (n) => ["leak-" + n, "leak/" + n + ".glb"],
    ),
  ),
  // Sharkfin Beach (scene/beach-things.mjs; tools/art/things/, beach-concepts.json)
  ...Object.fromEntries(
    ["hut", "castle", "boulders", "lighthouse", "picnic", "driftwood", "crab", "shack"].map((n) => [
      "beach-" + n,
      "props/beach-" + n + ".glb",
    ]),
  ),
  // What the coaches carry (above)
  ...Object.fromEntries([...CARRY_PROPS, ...CARRY_HD].map((name) => [name, "props/" + name + ".glb"])),
};
const templates = new Map(),
  loading = new Map(),
  waiting = new Map();

export const propReady = (name) => templates.has(name);
// A loaded model's template ({scene, box}), or null: for instancing many copies of one (the plant room's scenery, leak-view.mjs).
export const propTemplate = (name) => templates.get(name) || null;
// These will be asked for later: a pool built before that waits for them. (26 December 2026: the Community Pool is built behind the
// menu before the carried items are fetched, so a launch's first shift there, every new player's, kept the code-built life ring,
// skimmer, net and torch to its end, on their boards and in the coach's hands.)
const expected = new Set();
export const expectProps = (names) => names.forEach((name) => expected.add(name));
// (asked for: loaded, on its way, or promised)
export const propAsked = (name) => templates.has(name) || loading.has(name) || expected.has(name);
export function loadProp(name, base = new URL("../assets/", import.meta.url).href) {
  if (templates.has(name)) return Promise.resolve(templates.get(name));
  if (!PROP_FILES[name]) return Promise.resolve(null);
  if (!loading.has(name))
    loading.set(
      name,
      (async () => {
        const { GLTFLoader } = await import("../assets/GLTFLoader.js");
        const gltf = await new GLTFLoader().loadAsync(base + PROP_FILES[name]);
        return useProp(name, gltf.scene);
      })().catch((error) => {
        console.warn("The " + name + " did not load; its stand-in stays.", error);
        loading.delete(name);
        return null;
      }),
    );
  return loading.get(name);
}
// The model's scene (the file's, or a stand-in in a check); every group waiting for it is dressed.
export function useProp(name, scene) {
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
  });
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  templates.set(name, { scene, box });
  for (const group of waiting.get(name)?.take() || []) dress(group);
  waiting.delete(name);
  return templates.get(name);
}

// A group holding the prop: the stand-in `fallback` (a function that builds it into the group) now, the model once it is here.
export function propModel(name, fit = {}, fallback = null) {
  const group = new THREE.Group();
  group.userData.prop = { name, fit };
  if (fallback) {
    const stand = new THREE.Group();
    stand.name = "stand-in";
    fallback(stand);
    group.add(stand);
  }
  if (templates.has(name)) dress(group);
  else {
    if (!waiting.has(name)) waiting.set(name, new Waiting()); // (remembered, not kept: waiting.mjs)
    waiting.get(name).add(group);
  }
  return group;
}
function dress(group) {
  const { name, fit } = group.userData.prop,
    t = templates.get(name);
  if (!t || group.getObjectByName("prop-model")) return;
  const size = t.box.getSize(new THREE.Vector3()),
    centre = t.box.getCenter(new THREE.Vector3()),
    k = fit.height ? fit.height / size.y : fit.size ? fit.size / Math.max(size.x, size.y, size.z) : 1;
  const model = t.scene.clone(true);
  model.position.set(-centre.x, fit.center ? -centre.y : -t.box.min.y, -centre.z);
  const holder = new THREE.Group();
  holder.name = "prop-model";
  if (fit.center) holder.position.fromArray(fit.center);
  holder.rotation.y = fit.turn || 0;
  holder.scale.setScalar(k);
  holder.add(model);
  group.add(holder);
  const stand = group.getObjectByName("stand-in");
  if (stand) stand.visible = false;
}

// A carried item: the model `name` (one of CARRY_PROPS) in the place and at the size of `old`, the code-built item (its solid parts'
// box: the same middle, the same longest side), which is its stand-in until the model is in, and for good when the model was not
// asked for (?nomodels, the checks) or did not load. `keep`: children of `old` the game shows or hides on the item (the fish in the
// net, the skimmer's catch), moved out of the stand-in so they stay. `turn`: the model turned about y (the Coach Cam's net, seen from
// behind, reaches away from the camera).
const _solid = new THREE.Box3(),
  _part = new THREE.Box3();
export function carriedModel(name, old, keep = [], turn = 0) {
  if (!propAsked(name)) return old;
  old.updateMatrixWorld(true);
  _solid.makeEmpty();
  old.traverseVisible((o) => {
    if (!o.isMesh || o.material?.depthWrite === false) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    _solid.union(_part.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
  });
  if (_solid.isEmpty()) return old;
  const size = _solid.getSize(new THREE.Vector3()),
    centre = _solid.getCenter(new THREE.Vector3());
  const group = propModel(
    name,
    { size: Math.max(size.x, size.y, size.z), center: centre.toArray(), turn },
    (stand) => stand.add(old),
  );
  for (const o of keep) if (o) group.add(o);
  return group;
}
