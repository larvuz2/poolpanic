// A venue dressed for real from its own model (the Harbourside's way, made general for Splash Park and the venues after it, 31
// October 2026): the model's loading, its materials (one per class the exporter made: tools/venues/common/export_three.py), the lamps
// that need no lights, the glows, and the painted horizon round the venue. Each venue's module (scene/splashpark.mjs,
// scene/kidspool.mjs) brings its own light at each hour and the game's live parts round the model.
//
// The surfaces' own shading (the library's tiles, the floor's design, the wet deck, the fine detail) is scene/surface.mjs's.
//
// The venue's shader: caustics on whatever lies under the water; on the deck its paint and its contact shadows (elsewhere the vertex
// colours' alpha, on the ambient light only); the lamps' light on everything near them after dusk (`uLamps`, the 24 strongest of
// the model's Light_* places); by day the shade of slow clouds over the sun's light.
import { shadeUniforms, SHADE_GLSL } from "./floor-shade.mjs";
import { thickenWires } from "./wires.mjs";
import { strip } from "./trial.mjs";
import { THREE } from "./kit.mjs";
import { addCaustics } from "./water.mjs";
import { finRack } from "./props.mjs";
import { roundLadders } from "./ladders.mjs";
import {
  DETAIL,
  VENUE_SURFACES,
  loadSurfaces,
  surfaceKey,
  surfaceShader,
  surfaceUniforms,
} from "./surface.mjs";

// (roughness of each tile set any dressed venue uses)
const TILE_ROUGH = {
  travertine: 0.62,
  glass_mosaic: 0.18,
  mosaic_band: 0.22,
  stucco: 0.88,
  teak: 0.5,
  hedge: 0.75,
  cobble: 0.85,
  pine: 0.8,
  conifer: 0.8,
  groundcover: 0.95,
  rubber: 0.9,
  boards: 0.6,
  canopy: 0.8,
  boardwalk: 0.72,
  thatch: 0.95,
  weave: 0.8,
  sand: 1.0,
  glassfloor: 0.16,
  quilt: 0.85,
  acoustic: 0.9,
  grille: 0.9,
  mirrortile: 0.1,
  terrazzo: 0.3,
  deck: 0.5,
  rubberfloor: 0.75,
  panel: 0.8,
  seats: 0.35,
  concrete: 0.85,
  walltile: 0.2,
  pavers: 0.72,
  malibu: 0.22,
  fanmosaic: 0.2,
  marble: 0.25,
  brick: 0.85,
  gravel: 0.95,
  mosaic: 0.18,
  granite: 0.2,
  bronze: 0.38,
  linen: 0.9,
  rattan: 0.8,
  zellige: 0.15,
  majolica: 0.2,
  lawn: 0.95,
  hedge: 0.85,
  stucco: 0.88,
  rooftile: 0.8,
  awning: 0.8,
  decoband: 0.2,
  nero: 0.12,
  velvet: 0.85,
  carpet: 0.95,
  goldleaf: 0.32,
  walnut: 0.35,
  damask: 0.6,
};
const FLAT = { matte: [0.82, 0], satin: [0.5, 0], gloss: [0.22, 0], metal: [0.32, 1], leaf: [0.6, 0] };
const WATER_Y = -0.25;
const MAX_LAMPS = 24;

// A dressed venue's model: `dir` under dist/assets/, `file` the GLB's and the JSON's name, `horizon` its painted horizon's ring
// (radius, copies round the ring, the picture's height over width, its foot, its turn; `arc` [start, length] in radians for a
// ring that only goes part of the way round, the copies then spread over the arc) when it has one.
export function dressedVenue({ dir, file, label, horizon = null }) {
  const BASE = new URL(`../assets/${dir}/`, import.meta.url).href;
  let ready = null,
    loading = null;
  // (the tile sets whose own pictures left the download: the surface library's stand in their place)
  const kept = (info) =>
    Object.keys(info.tiles || {}).filter((t) => !VENUE_SURFACES[dir]?.dropped?.includes(t));
  const pictures = (info) => [
    ...kept(info).flatMap((t) => [t, t + "_n"]),
    ...Object.keys(info.atlases || {}),
    "floor_paint",
    "floor_ao",
    ...(horizon ? ["horizon"] : []),
  ];
  return {
    horizon,
    pictures,
    ready: () => !!ready,
    model: () => ready,
    // (for the checks, which parse the model themselves and have no pictures)
    prime(model) {
      ready = model && { horizon, ...model };
    },
    // Fetch the model and its pictures once (a few MB); resolves to null when they cannot be had (the classic venue stays).
    load(base = BASE) {
      if (ready) return Promise.resolve(ready);
      loading ||= (async () => {
        const { GLTFLoader } = await import("../assets/GLTFLoader.js");
        const loader = new THREE.TextureLoader();
        const flipped = new Set(["floor_paint", "floor_ao", "horizon"]),
          raw = (name) => name.endsWith("_n") || name === "floor_ao";
        const picture = (name) =>
          loader.loadAsync(base + name + ".webp").then((t) => {
            t.flipY = flipped.has(name);
            t.colorSpace = raw(name) ? THREE.NoColorSpace : THREE.SRGBColorSpace;
            t.anisotropy = 4;
            return [name, t];
          });
        const info = await fetch(base + file + ".json").then((r) => r.json());
        const [gltf, surfaces, ...loaded] = await Promise.all([
          new GLTFLoader().loadAsync(base + file + ".glb"),
          loadSurfaces(VENUE_SURFACES[dir], loader).catch((error) => {
            console.error(label + "'s surfaces did not load; its own pictures stay.", error);
            return { textures: {} };
          }),
          ...pictures(info).map(picture),
        ]);
        const textures = { ...Object.fromEntries(loaded), ...surfaces.textures };
        for (const t of kept(info))
          for (const k of [t, t + "_n"]) textures[k].wrapS = textures[k].wrapT = THREE.RepeatWrapping;
        if (horizon) {
          // (the horizon goes round several times, every other copy mirrored, so each seam meets itself)
          textures.horizon.wrapS = THREE.MirroredRepeatWrapping;
          textures.horizon.repeat.x = horizon.copies;
        }
        const design = VENUE_SURFACES[dir];
        ready = { scene: gltf.scene, info, textures, horizon, design, surfaceInfo: surfaces.info };
        return ready;
      })().catch((error) => {
        console.error(label + "'s model did not load; the classic one stays.", error);
        loading = null;
        return null;
      });
      return loading;
    },
  };
}

// Put the model into the world `w` with its materials, its lamps and glows and its horizon, lit as `look` says (`lamps`: how lit the
// lanterns are, 0 by day; `clouds`: the drifting shade; `horizon`: its tint). `deckSet` is the tile set the deck's paint lies on
// (or a list of them: the Wave Pool's pavers and its beach).
// `hour`: the venue's light slides with the game's hour (the Sunset Lagoon's golden hour into dusk, and its storms): the lamps
// follow the hour's glow and the horizon takes the hour's light, every frame, instead of `look`'s fixed values.
// Returns the model's root (the venue's module wires the game's live parts to it).
// (`caustics`: the box [minX, maxX, minZ, maxZ] the pool's caustics stay in, for a venue whose ground outside lies below the
// water's level, Senior Aqua Fit's garden; everywhere by default)
// (`frame`: an object the model moves with whose own frame the shader should work in, the Cruise Ship's rolling scene: the paint,
// the lamps' pools and the caustics stay put on the deck as it tips; the world's frame by default)
// The caustics' boxes as the shader reads them: up to four [minX, maxX, minZ, maxZ] (a box, or a list of them: the Hot Springs'
// four springs, the river's reaches); an unused one is an empty box (min above max) that matches nothing.
export function causticBoxes(boxes) {
  const list = !boxes ? [[-1e4, 1e4, -1e4, 1e4]] : typeof boxes[0] === "number" ? [boxes] : boxes;
  return Array.from({ length: 4 }, (_, i) => new THREE.Vector4(...(list[i] || [1, -1, 1, -1])));
}
// The same test in the shader: 1 inside any of the boxes (x, z of the world, or of the ship's frame)
export const CAUSTIC_BOX_GLSL = `
      float inCausticBox(vec4 boxes[4], vec2 p) {
        float k = 0.0;
        for (int i = 0; i < 4; i++) k = max(k, step(boxes[i].x, p.x) * step(p.x, boxes[i].y) * step(boxes[i].z, p.y) * step(p.y, boxes[i].w));
        return k;
      }`;

export function dressModel(w, model, { look, name, deckSet, hour = false, caustics = null, frame = null }) {
  const info = model.info;
  // Every picture of the model is freed from the graphics card with the venue (the world's `textures`): the deck's paint and AO
  // reach the GPU only through the venue's shader, where taking the scene down never sees them (3 November 2026). They are sent
  // again if the venue is played again.
  w.textures?.push(...Object.values(model.textures || {}));
  const U = {
    frame: { value: new THREE.Matrix4() },
    causticBox: { value: causticBoxes(caustics) },
    lamps: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Vector4()) },
    lampCount: { value: 0 },
    lampColor: { value: new THREE.Color(look.lampColor ?? 0xffc477) },
    night: { value: look.lamps || 0 },
    clouds: { value: look.clouds || 0 },
    lampMaterials: [],
    glowMaterials: [],
    surface: surfaceUniforms(
      model.design,
      model.textures,
      model.surfaceInfo,
      w.venue?.pool,
      w.picture?.probe,
    ),
  };
  if (U.surface?.wetMap) w.textures?.push(U.surface.wetMap); // (made here: freed with the venue)
  const lamps = (info.lights || [])
    .map((l) => ({ ...l, ...(LAMP[l.kind] || LAMP.default) }))
    .filter((l) => l.light > 0)
    .sort((a, b) => b.light - a.light)
    .slice(0, MAX_LAMPS);
  lamps.forEach((l, i) => U.lamps.value[i].set(l.at[0], l.at[1], l.at[2], l.light));
  // (lamps=8, a trial's switch: only the strongest light each pixel, tuning.mjs)
  U.lampCount.value = strip.lamps ? 0 : Math.min(lamps.length, w.cheap?.lamps || lamps.length);
  const root = model.scene.clone(true);
  root.name = name;
  w.scene.add(root);
  w.surfaceU = U.surface; // (the venue's module moves the shore's water with its waves)
  (w.liveProps ||= []).push(root); // (the model is batched already: never again by scene.mjs)
  if (frame) w.updaters.push(() => U.frame.value.copy(frame.matrixWorld).invert());
  const material = makeMaterials(w, U, model, deckSet);
  root.userData.material = material; // (its classes' materials, lent to the shared props it stands with: the fin station)
  // (a shared station takes this model's own out of the way: scene/stations.mjs)
  w.clearBaked = (area, how) => cutBaked(root, area, how);
  w.takeBaked = (name, area) => takeBaked(root, name, area);
  w.thingLamps = U; // (the shared things take them too: scene/things.mjs)
  root.userData.lamps = U; // (and its lamps, for the plants round it: scene/plants.mjs)
  w.anchors = info.anchors;
  root.traverse((o) => {
    if (!o.isMesh) return;
    const cls = (o.material?.name || "satin").replace(/^H_/, "");
    faceUp(o.geometry);
    o.material = material(cls);
    const base = cls.replace(/_n$/, "");
    if (["satin", "gloss", "matte", "metal"].includes(base)) thickenWires(o.geometry);
    o.castShadow = !cls.endsWith("_n") && !["glass", "lamp", "nightglow", "signs"].includes(base);
    o.receiveShadow = !["nightglow", "glass", "lamp"].includes(base);
  });
  roundModelLadders(root);
  const ring = horizonRing(w, model, look, name);
  const glow = glows(w, info.lights, name);
  // the hour's lamps: the shader's pools of light, the lanterns' glass, the windows, the glows; all die with the power
  // (and how strongly the pool's lamps are lit for the picture: scene/grades.mjs `light.lamps`)
  const setLamps = (k) => {
    const strong = w.share?.lamps ?? 1;
    U.night.value = k * strong;
    for (const m of U.lampMaterials) m.emissiveIntensity = 1.6 * k * strong;
    for (const m of U.glowMaterials) m.color.setScalar(0.85 * k * strong);
    if (glow) glow.uniforms.uLight.value = k;
  };
  w.stringLights = glow?.points || null;
  if (!hour) {
    setLamps(look.lamps || 0);
    w.dimmers.push((k, dark) => setLamps(dark ? 0 : (look.lamps || 0) * Math.max(0, Math.min(1, k))));
    // (festoons and glows hide in a power cut by the game's own rule for string lights: incident-view.mjs)
    if (w.stringLights) w.stringLights.visible = (look.lamps || 0) > 0;
    return root;
  }
  // Following the hour: the lamps come on as the glow of dusk rises (none in the full sun, all lit by dusk), the power cut's
  // dimmer over them; the horizon takes the hour's light (bright and warm at golden hour, dim and blue at dusk, grey in a storm).
  let power = 1,
    key = null;
  const tint = new THREE.Color(),
    sky = new THREE.Color();
  w.dimmers.push((k, dark) => (power = dark ? 0 : Math.max(0, Math.min(1, k))));
  w.updaters.push((time, dt, world) => {
    const L = world.look || look,
      lit = hourLamps(world.ambience?.glow ?? L.glow ?? 0);
    const k = lit * power;
    const next = Math.round(k * 200) + ":" + (L.t ?? "") + ":" + Math.round((L.storm || 0) * 100);
    if (next === key) return;
    key = next;
    setLamps(k);
    if (w.stringLights) w.stringLights.visible = k > 0.02;
    if (ring) ring.material.color.copy(horizonLight(L, tint, sky));
  });
  return root;
}

// A great flat ground wound to face down (Splash Park's and the Kids Pool's, round their decks) is not drawn from above: the trees
// stood on the sky. Turned over once; the clones of a model share its shapes.
export function faceUp(g) {
  const p = g?.attributes?.position,
    n = g?.attributes?.normal;
  if (!g?.index || !p || !n || p.count > 64) return false;
  g.boundingBox || g.computeBoundingBox();
  const b = g.boundingBox;
  if (b.max.y - b.min.y > 0.1 || b.max.x - b.min.x < 60) return false;
  for (let i = 0; i < n.count; i++) if (n.getY(i) > -0.9) return false;
  const index = g.index.array;
  for (let t = 0; t + 2 < index.length; t += 3) [index[t + 1], index[t + 2]] = [index[t + 2], index[t + 1]];
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  g.index.needsUpdate = n.needsUpdate = true;
  return true;
}

// Where each dressed venue's model has its own fin rack baked: its scripts put one at the plan's fin station (tools/venues/<venue>/),
// until the stations moved to every pool's lower-left corner and became one shared station (18 November 2026). The box holds the
// rack and the fins hanging on it, and nothing else: x and z in the game's frame, half its width and depth.
export const BAKED_FIN_RACKS = {
  resort: { x: -12.6, z: 7.9, hx: 0.5, hz: 1.05 },
  lagoon: { x: -12.6, z: 7.9, hx: 0.5, hz: 1.05 },
  arena: { x: -12.6, z: 7.9, hx: 0.5, hz: 1.05 },
  aquatic: { x: -12.6, z: 7.9, hx: 0.5, hz: 1.05 },
  disco: { x: -11.4, z: 7.2, hx: 0.5, hz: 1.05 },
  kids: { x: -10.3, z: 7.8, hx: 0.5, hz: 1.06 },
  senior: { x: 12.4, z: -5.6, hx: 0.45, hz: 1.06 },
  cruise: { x: -13.4, z: -9.4, hx: 0.47, hz: 1.15 },
};

// What else of a dressed model goes so the station by the pool's lower-left corner can be seen: Splash Park's and the Sunset
// Lagoon's deck palm in that corner (the plans' CORNER_PALM), whose crown, 5 m up and nearest the camera, hid the corner of the
// pool and anything standing there. Its planter and trunk (within 0.75 m of its foot, and its leaning top, boot and coconuts within
// 1 m above 3 m) and its fronds (the cut-out cards above 2.5 m within 3.4 m); the lifeguard tower and the railing beside it stay.
const CORNER_PALM = [
  { x: -14.7, z: -9.6, r: 0.75 },
  { x: -14.7, z: -9.6, r: 1.0, minY: 3 },
  { x: -14.7, z: -9.6, r: 3.4, minY: 2.5, classes: ["cut"] },
];
// (the Lagoon's palm grew out of a square wooden frame let into the deck, whose corners the round cuts left lying there empty)
export const BAKED_CLEARANCE = {
  resort: CORNER_PALM,
  lagoon: [...CORNER_PALM, { x: -14.7, z: -9.6, hx: 0.66, hz: 0.66, maxY: 0.3 }],
};

// The fin station in a dressed venue (scene/fin-station.mjs): the model's own rack and its pairs (Fins_1..3) taken out, and the
// shared station put at the plan's place in the venue's own materials (the classic table until the station's model has loaded).
export function dressedFinStation(w, root, venue) {
  const baked = BAKED_FIN_RACKS[venue.id];
  if (baked) cutBaked(root, baked, { names: ["Fins_1", "Fins_2", "Fins_3"] });
  for (const area of BAKED_CLEARANCE[venue.id] || []) cutBaked(root, area, area);
  finRack(w, venue.stations.fins, { material: root.userData.material });
}

// Takes a baked prop out of a dressed model: every triangle lying wholly inside `area` (in the model's own frame, the game's: a box,
// its middle x and z and half its width hx and depth hz; or a round one, its middle and radius r) and rising above `minY` (the
// floor by default; from higher up, lying wholly above it) and not wholly above `maxY` (what hangs over a station stays) collapses
// to nothing; the floor and whatever stands only partly inside stay as they are. `classes`: only the meshes of those material
// classes (a dressed model's: matte, satin, cut…). `names`: the model's own nodes for it, taken away.
// `whole` (metres): by the piece, not the triangle: what stands with its middle in the box and reaches no more than so far out of it
// goes altogether, and everything else stays altogether (a parasol wider than its box left its rim hanging in the air). `probe`: only
// counts. The clones of a model share its geometry, so a venue played again finds it done (and nothing is cut twice). Returns how
// many triangles went.
export function cutBaked(
  root,
  area,
  {
    minY = 0.004,
    maxY = area.maxY ?? Infinity,
    classes = null,
    names = [],
    whole = 0,
    probe = false,
    fresh = false,
  } = {},
) {
  for (const n of names) {
    const o = root.getObjectByName(n);
    o?.parent?.remove(o);
  }
  root.updateMatrixWorld(true);
  const key = JSON.stringify([area.x, area.z, area.hx, area.hz, area.r, minY, maxY, classes, whole, probe]),
    toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert(),
    m = new THREE.Matrix4(),
    v = new THREE.Vector3(),
    within = area.r
      ? (x, z) => (x - area.x) ** 2 + (z - area.z) ** 2 < area.r * area.r
      : (x, z) => Math.abs(x - area.x) < area.hx && Math.abs(z - area.z) < area.hz;
  let cut = 0;
  root.traverse((o) => {
    const g = o.isMesh && o.geometry;
    if (!g?.index || !g.attributes.position) return;
    const cls = (o.material?.name || "").replace(/^(H_|dressed:)/, "").replace(/_n$/, "");
    if (classes && !classes.includes(cls)) return;
    // (remembered with the shape, which a venue played again shares: what went, so it can still be asked)
    const done = (g.userData.cutBaked ||= new Map());
    if (done.has(key)) return void (cut += done.get(key));
    const before = cut;
    done.set(key, 0);
    m.multiplyMatrices(toRoot, o.matrixWorld);
    // (`fresh`: the pieces as they are now, after what was cut before: a board's head left when the board under it went)
    if (fresh) PIECES.delete(g);
    if (whole) {
      const n = cutPieces(g, m, { ...area, minY, maxY, reach: whole });
      done.set(key, n);
      return void (cut += n);
    }
    const pos = g.attributes.position,
      // (each vertex's height when it lies inside the area's footprint, -Infinity outside)
      y = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m);
      y[i] = within(v.x, v.z) ? v.y : -Infinity;
    }
    const index = g.index.array;
    let changed = false;
    for (let t = 0; t + 2 < index.length; t += 3) {
      const a = y[index[t]],
        b = y[index[t + 1]],
        c = y[index[t + 2]];
      if (a === -Infinity || b === -Infinity || c === -Infinity) continue;
      // (from the floor: whatever rises off it; higher up: only what lies wholly above `minY`)
      if (minY > 0.004 ? Math.min(a, b, c) <= minY : Math.max(a, b, c) <= minY) continue;
      if (Math.min(a, b, c) > maxY) continue;
      if (index[t] === index[t + 1] && index[t] === index[t + 2]) continue;
      cut++;
      if (probe) continue;
      index[t + 1] = index[t + 2] = index[t];
      changed = true;
    }
    if (changed) g.index.needsUpdate = true;
    done.set(key, cut - before);
  });
  return cut;
}

// A station's own piece of a dressed model, taken out of it so it can be dragged with the station (2 January 2027: the Lazy
// River's tube rack stayed behind): the whole pieces with their middle in the box `area` (x, z, hx, hz, as cutBaked's), ending
// below `maxY` and no bigger than the box and `reach` more, made into meshes of their own (the same triangles, the venue's own
// material, not yet in the scene) and collapsed where they were. The shapes are kept beside the model's, which a venue played
// again shares. Done as the venue loads, never in a frame; freed with the scene.
export function takeBaked(root, name, { x, z, hx, hz, maxY = 2.4, reach = 0.1 }) {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert(),
    m = new THREE.Matrix4(),
    b = new THREE.Box3(),
    out = [];
  root.traverse((o) => {
    const g = o.isMesh && o.geometry;
    if (!g?.index || !g.attributes.position) return;
    const taken = (g.userData.takenBaked ||= new Map());
    if (!taken.has(name)) {
      m.multiplyMatrices(toRoot, o.matrixWorld);
      const { of, boxes } = piecesOf(g),
        go = new Set();
      for (const [k, box] of boxes) {
        b.copy(box).applyMatrix4(m);
        if (Math.abs((b.min.x + b.max.x) / 2 - x) >= hx || Math.abs((b.min.z + b.max.z) / 2 - z) >= hz)
          continue;
        if (b.max.y > maxY || b.max.y <= 0.02) continue;
        if ((b.max.x - b.min.x) / 2 > hx + reach || (b.max.z - b.min.z) / 2 > hz + reach) continue;
        go.add(k);
      }
      taken.set(name, go.size ? lifted(g, of, go) : null);
      if (go.size) PIECES.delete(g);
    }
    const shape = taken.get(name);
    if (!shape) return;
    const mesh = new THREE.Mesh(shape, o.material);
    o.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.castShadow = o.castShadow;
    mesh.receiveShadow = o.receiveShadow;
    mesh.renderOrder = o.renderOrder;
    mesh.customDepthMaterial = o.customDepthMaterial;
    out.push(mesh);
  });
  return out;
}
// The triangles of the pieces `go` as a shape of their own; they collapse to nothing in the shape they came from.
function lifted(g, of, go) {
  const index = g.index.array,
    to = new Map(),
    list = [];
  for (let t = 0; t < of.length; t++) {
    const i = t * 3;
    if (!go.has(of[t]) || (index[i] === index[i + 1] && index[i] === index[i + 2])) continue;
    for (let c = 0; c < 3; c++) {
      let n = to.get(index[i + c]);
      if (n === undefined) to.set(index[i + c], (n = to.size));
      list.push(n);
    }
    index[i + 1] = index[i + 2] = index[i];
  }
  g.index.needsUpdate = true;
  const shape = new THREE.BufferGeometry();
  for (const [key, a] of Object.entries(g.attributes)) {
    const source = a.isInterleavedBufferAttribute ? a.data.array : a.array,
      stride = a.isInterleavedBufferAttribute ? a.data.stride : a.itemSize,
      offset = a.offset || 0,
      array = new source.constructor(to.size * a.itemSize);
    for (const [was, n] of to)
      for (let c = 0; c < a.itemSize; c++) array[n * a.itemSize + c] = source[was * stride + offset + c];
    shape.setAttribute(key, new THREE.BufferAttribute(array, a.itemSize, a.normalized));
  }
  shape.setIndex(list);
  return shape;
}

// (the rails of the model's ladders, round: scene/ladders.mjs)
export const roundModelLadders = (root) => roundLadders(root, piecesOf);

// The pieces a shape is made of (triangles that share a corner's place): the piece of each triangle, and the box round each piece.
// Worked out once a shape, while a venue loads.
const PIECES = new WeakMap();
function piecesOf(g) {
  let made = PIECES.get(g);
  // (the planting rewrites a model's list of triangles, scene/plants.mjs `uproot`: what was worked out for the old list points
  // at other triangles now, and cut those, the Kids Pool's old boards left standing)
  if (made && made.index === g.index) return made;
  const pos = g.attributes.position,
    index = g.index.array,
    n = pos.count,
    size = 1 << Math.ceil(Math.log2(n * 2 + 2)),
    slots = new Int32Array(size).fill(-1),
    same = new Int32Array(n),
    P = new Float32Array(n * 3),
    bits = new Int32Array(P.buffer);
  for (let i = 0; i < n; i++) {
    P[i * 3] = pos.getX(i) + 0; // (+ 0: a minus nought is a nought)
    P[i * 3 + 1] = pos.getY(i) + 0;
    P[i * 3 + 2] = pos.getZ(i) + 0;
    const a = bits[i * 3],
      b = bits[i * 3 + 1],
      c = bits[i * 3 + 2];
    let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) >>> 0;
    h = (h ^ (h >>> 15)) & (size - 1);
    while (true) {
      const k = slots[h];
      if (k < 0) {
        slots[h] = same[i] = i;
        break;
      }
      if (bits[k * 3] === a && bits[k * 3 + 1] === b && bits[k * 3 + 2] === c) {
        same[i] = k;
        break;
      }
      h = (h + 1) & (size - 1);
    }
  }
  const up = new Int32Array(n).map((_, i) => i),
    top = (i) => {
      while (up[i] !== i) i = up[i] = up[up[i]];
      return i;
    };
  for (let t = 0; t + 2 < index.length; t += 3) {
    const a = top(same[index[t]]);
    up[top(same[index[t + 1]])] = a;
    up[top(same[index[t + 2]])] = a;
  }
  const of = new Int32Array(index.length / 3),
    boxes = new Map();
  for (let t = 0; t < of.length; t++) {
    const k = (of[t] = top(same[index[t * 3]]));
    if (index[t * 3] === index[t * 3 + 1] && index[t * 3] === index[t * 3 + 2]) continue; // (cut away before)
    let b = boxes.get(k);
    if (!b) boxes.set(k, (b = new THREE.Box3()));
    for (let c = 0; c < 3; c++) {
      const i = index[t * 3 + c] * 3;
      b.min.x = Math.min(b.min.x, P[i]);
      b.min.y = Math.min(b.min.y, P[i + 1]);
      b.min.z = Math.min(b.min.z, P[i + 2]);
      b.max.x = Math.max(b.max.x, P[i]);
      b.max.y = Math.max(b.max.y, P[i + 1]);
      b.max.z = Math.max(b.max.z, P[i + 2]);
    }
  }
  PIECES.set(g, (made = { of, boxes, index: g.index }));
  return made;
}
// Whole pieces of a shape out of an area (cutBaked `whole`): how many triangles went. `m`: the shape's frame in the model's.
function cutPieces(g, m, { x, z, hx, hz, minY, maxY, reach }) {
  const { of, boxes } = piecesOf(g),
    b = new THREE.Box3(),
    go = new Set();
  for (const [k, box] of boxes) {
    b.copy(box).applyMatrix4(m);
    const mx = (b.min.x + b.max.x) / 2,
      mz = (b.min.z + b.max.z) / 2;
    if (Math.abs(mx - x) >= hx || Math.abs(mz - z) >= hz || b.min.y > maxY) continue;
    if ((minY > 0.004 ? b.min.y : b.max.y) <= minY) continue; // (from the floor: what rises off it; higher up: what lies above)
    if ((b.max.x - b.min.x) / 2 + Math.abs(mx - x) > hx + reach) continue;
    if ((b.max.z - b.min.z) / 2 + Math.abs(mz - z) > hz + reach) continue;
    go.add(k);
  }
  if (!go.size) return 0;
  const index = g.index.array;
  let cut = 0;
  for (let t = 0; t < of.length; t++) {
    if (!go.has(of[t])) continue;
    const i = t * 3;
    if (index[i] === index[i + 1] && index[i] === index[i + 2]) continue;
    index[i + 1] = index[i + 2] = index[i];
    cut++;
  }
  if (cut) g.index.needsUpdate = true;
  return cut;
}

// Whole pieces of a dressed model moved: the pieces that lie wholly above `minY` with their middle in the box `area` (x, z, hx,
// hz, as cutBaked's) are taken together and every corner of theirs handed to `move(point, round)`, in the model's frame (`round`:
// the box round all of them, as they were). `under`: only pieces that begin below it. `fits(box)`: only those whose box it says yes
// to. `facing(normal)` turns their normals too, for a move that turns them. Once a shape, which a venue played again shares.
// Returns how many pieces went.
export function movePieces(root, area, { minY, under = Infinity, classes, fits = null }, move, facing) {
  root.updateMatrixWorld(true);
  const key = JSON.stringify([area.x, area.z, area.hx, area.hz, minY, under, classes, String(fits)]),
    toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert(),
    round = new THREE.Box3(),
    found = [];
  let moved = 0;
  root.traverse((o) => {
    const g = o.isMesh && o.geometry;
    if (!g?.index || !g.attributes.position) return;
    const cls = (o.material?.name || "").replace(/^(H_|dressed:)/, "").replace(/_n$/, "");
    if (!classes.includes(cls)) return;
    const done = (g.userData.movedBaked ||= new Map());
    if (done.has(key)) return void (moved += done.get(key));
    // (the pieces as they are now: the ladders' rails were looked for before the old boards were cut from under these)
    if (!done.size) PIECES.delete(g);
    const m = new THREE.Matrix4().multiplyMatrices(toRoot, o.matrixWorld),
      { of, boxes } = piecesOf(g),
      go = new Set();
    for (const [k, box] of boxes) {
      const b = box.clone().applyMatrix4(m);
      if (b.min.y <= minY || b.min.y >= under) continue;
      if (Math.abs((b.min.x + b.max.x) / 2 - area.x) >= area.hx) continue;
      if (Math.abs((b.min.z + b.max.z) / 2 - area.z) >= area.hz) continue;
      if (fits && !fits(b)) continue;
      go.add(k);
      round.union(b);
    }
    done.set(key, go.size);
    moved += go.size;
    if (go.size) found.push({ g, m, of, go });
  });
  const v = new THREE.Vector3();
  for (const { g, m, of, go } of found) {
    const back = m.clone().invert(),
      pos = g.attributes.position,
      index = g.index.array,
      taken = new Set();
    for (let t = 0; t < of.length; t++) {
      if (!go.has(of[t])) continue;
      for (let c = 0; c < 3; c++) {
        const i = index[t * 3 + c];
        if (taken.has(i)) continue;
        taken.add(i);
        move(v.fromBufferAttribute(pos, i).applyMatrix4(m), round);
        v.applyMatrix4(back);
        pos.setXYZ(i, v.x, v.y, v.z);
        const n = facing && g.attributes.normal;
        if (!n) continue;
        facing(v.fromBufferAttribute(n, i).transformDirection(m));
        v.transformDirection(back);
        n.setXYZ(i, v.x, v.y, v.z);
        n.needsUpdate = true;
      }
    }
    pos.needsUpdate = true;
    g.boundingBox = g.boundingSphere = null;
    PIECES.delete(g);
  }
  return moved;
}

// How lit the lamps are for the hour's glow (dayLook: 0 at noon, 0.05 at golden hour, 0.2 at sunset, 0.7 at dusk, 1 at night).
export const hourLamps = (glow) => Math.max(0, Math.min(1, (glow - 0.06) / 0.4));
// The painted horizon's tint for a look: the hour's horizon colour over white, as bright as the hour's sun and sky light.
export function horizonLight(look, out = new THREE.Color(), tmp = new THREE.Color()) {
  const hz = look.dome?.horizon ?? look.fog?.[0] ?? 0xffffff;
  out.setRGB(1, 1, 1).lerp(tmp.set(hz), 0.42);
  const light = Math.max(
    0.28,
    Math.min(1.05, 0.3 + 0.18 * (look.sun?.[1] ?? 2.5) + 0.12 * (look.hemi?.[2] ?? 1)),
  );
  return out.multiplyScalar(light);
}

// The life rings hang where the model's boards hold them: the nearest of its LifeRing places to each mount.
export function ringsFromModel(venue, info) {
  const rings = info.anchors?.LifeRing || [];
  return venue.ringMounts.map((m) => {
    const near = rings
      .map(([x, y, z]) => ({ x, y, z, d: Math.hypot(x - m.x, z - m.z) }))
      .sort((a, b) => a.d - b.d)[0];
    return near && near.d < 0.8 ? near : null;
  });
}

// One addition to every lit material of the venue: caustics on what lies under the water; on the deck its paint and its contact
// shadows (elsewhere the vertex colours' alpha, on the ambient light only); the lamps' light on everything near them after dusk;
// by day the shade of slow clouds over the sun's light.
function venueShader(material, w, U, model, { deck = false, set = null, flat = null } = {}) {
  const tiled = set && model.textures[`surf_${set}_c`],
    surface = {
      set: tiled && {
        c: model.textures[`surf_${set}_c`],
        n: model.textures[`surf_${set}_n`],
        r: model.textures[`surf_${set}_r`],
        info: model.surfaceInfo[set],
        untint: Object.entries(model.design?.untint || {}).find(([t]) => model.design.sets[t] === set)?.[1],
      },
      detail: flat && DETAIL[flat],
      texture: model.textures?.surf_detail,
      U: U.surface,
      frame: U.frame,
    };
  const T = model.textures,
    P = model.info.paint;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uLamps = U.lamps;
    shader.uniforms.uLampCount = U.lampCount;
    shader.uniforms.uLampColor = U.lampColor;
    shader.uniforms.uNight = U.night;
    shader.uniforms.uClouds = U.clouds;
    shader.uniforms.uCausticBox = U.causticBox;
    shader.uniforms.uFrame = U.frame;
    if (deck) {
      shader.uniforms.uPaint = { value: T.floor_paint };
      shader.uniforms.uFloorAO = { value: T.floor_ao };
      shader.uniforms.uPaintRect = { value: new THREE.Vector3(P.x0, P.z0, P.span) };
      shadeUniforms(w, shader); // (a dragged station takes its shade with it: floor-shade.mjs)
    }
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vDressed;\nuniform mat4 uFrame;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvDressed = (uFrame * modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    let fragment = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
      varying vec3 vDressed;
      uniform vec4 uLamps[${MAX_LAMPS}];
      uniform int uLampCount;
      uniform vec3 uLampColor;
      uniform float uNight;
      uniform float uClouds;
      uniform vec4 uCausticBox[4];
      ${CAUSTIC_BOX_GLSL}
      float cloudHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float cloudNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(cloudHash(i), cloudHash(i + vec2(1, 0)), f.x), mix(cloudHash(i + vec2(0, 1)), cloudHash(i + vec2(1, 1)), f.x), f.y);
      }
      ${deck ? "uniform sampler2D uPaint;\nuniform sampler2D uFloorAO;\nuniform vec3 uPaintRect;" + SHADE_GLSL : ""}`,
    );
    if (deck)
      fragment = fragment
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          vec2 paintUv = vec2((vDressed.x - uPaintRect.x) / uPaintRect.z, 1.0 - (vDressed.z - uPaintRect.y) / uPaintRect.z);
          vec4 paint = texture2D(uPaint, paintUv);
          ${U.surface ? "" : "diffuseColor.rgb = mix(diffuseColor.rgb, paint.rgb, paint.a);"}`,
        )
        .replace(
          "#include <aomap_fragment>",
          `#include <aomap_fragment>
          float floorAO = movedShade(vDressed.xz, texture2D(uFloorAO, paintUv).r);
          reflectedLight.indirectDiffuse *= floorAO;
          reflectedLight.indirectSpecular *= floorAO;
          float contact = floorAO;
          ${LIGHT_BLOCK}`,
        );
    else
      fragment = fragment.replace(
        "#include <aomap_fragment>",
        `#include <aomap_fragment>
        float contact = 1.0;
        #ifdef USE_COLOR_ALPHA
          reflectedLight.indirectDiffuse *= vColor.a;
          reflectedLight.indirectSpecular *= vColor.a;
          contact = vColor.a;
        #endif
        ${LIGHT_BLOCK}`,
      );
    shader.fragmentShader = fragment;
    addCaustics(w, shader, {
      position: "vDressed",
      under: `(1.0 - smoothstep(${(WATER_Y - 0.12).toFixed(2)}, ${(WATER_Y + 0.06).toFixed(2)}, vDressed.y)) * inCausticBox(uCausticBox, vDressed.xz)`,
    });
    const paint = deck && U.surface ? "diffuseColor.rgb = mix(diffuseColor.rgb, paint.rgb, paint.a);" : "";
    surfaceShader(shader, { ...surface, paint });
  };
  material.customProgramCacheKey = () => "dressed" + (deck ? ":deck" : "") + surfaceKey(surface);
  return material;
}

// (after the lights are summed: the clouds shade the sun's share, the lamps add their own)
const LIGHT_BLOCK = `
      if (uClouds > 0.0) {
        vec2 cp = vDressed.xz * 0.045 + vec2(uTime * 0.012, uTime * 0.005);
        float cloud = cloudNoise(cp) * 0.65 + cloudNoise(cp * 2.3 + 7.1) * 0.35;
        float shade = 1.0 - uClouds * smoothstep(0.42, 0.72, cloud);
        reflectedLight.directDiffuse *= shade;
        reflectedLight.directSpecular *= shade;
      }
      if (uNight > 0.0) {
        vec3 worldNormal = normalize(inverseTransformDirection(normal, viewMatrix));
        vec3 lampLight = vec3(0.0);
        for (int i = 0; i < ${MAX_LAMPS}; i++) {
          if (i >= uLampCount) break;
          vec3 d = uLamps[i].xyz - vDressed;
          float dist2 = dot(d, d);
          float fall = uLamps[i].w / (1.0 + dist2 * 0.9) * smoothstep(42.0, 4.0, dist2);
          float facing = clamp(dot(worldNormal, normalize(d)) * 0.8 + 0.2, 0.0, 1.0);
          lampLight += fall * facing;
        }
        reflectedLight.directDiffuse += diffuseColor.rgb * uLampColor * lampLight * uNight * (0.55 + 0.45 * contact);
      }`;

function makeMaterials(w, U, model, deckSet) {
  const T = model.textures,
    cache = new Map();
  return (cls) => {
    if (cache.has(cls)) return cache.get(cls);
    const base = cls.replace(/_n$/, "");
    let m;
    if (base.startsWith("tile_")) {
      const set = base.slice(5),
        // (a set from the library in place of the model's own picture, mapped by the shader: scene/surface.mjs)
        library = model.design?.sets?.[set],
        tiled = library && T[`surf_${library}_c`];
      m = venueShader(
        new THREE.MeshStandardMaterial({
          ...(tiled || !T[set]
            ? { roughness: 0.5, color: tiled ? 0xffffff : model.design?.fallback?.[set] || 0xcccccc }
            : {
                map: T[set],
                normalMap: T[set + "_n"],
                normalScale: new THREE.Vector2(0.7, -0.7),
                roughness: TILE_ROUGH[set] ?? 0.6,
              }),
          vertexColors: true,
          envMapIntensity: 0.8,
        }),
        w,
        U,
        model,
        { deck: [deckSet].flat().includes(set), set: tiled ? library : null },
      );
    } else if (base === "signs")
      m = venueShader(
        // (a print wins over the board it is pasted on, at any distance and on any card)
        new THREE.MeshStandardMaterial({
          map: T.atlas_signs,
          roughness: 0.6,
          vertexColors: true,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -4,
        }),
        w,
        U,
        model,
      );
    else if (base === "cut")
      m = venueShader(
        new THREE.MeshStandardMaterial({
          map: T.atlas_cut,
          alphaTest: 0.5,
          side: THREE.DoubleSide,
          roughness: 0.7,
          vertexColors: true,
        }),
        w,
        U,
        model,
        { flat: "cut" },
      );
    else if (base === "lamp") {
      // lantern glass and bulbs: pale glass by day, glowing in their own colour once the lamps are lit
      m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, emissive: 0xffffff });
      m.color.setScalar(0.85);
      m.emissiveIntensity = 0;
      // (the glow takes each lamp's own colour, its vertex colour: warm lanterns, pink and cyan neon)
      m.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb;",
        );
      };
      U.lampMaterials.push(m);
    } else if (base === "nightglow") {
      // lit windows and halos: nothing by day, added onto the picture after dusk
      m = new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      m.color.setScalar(0);
      U.glowMaterials.push(m);
    } else if (base === "glass")
      m = new THREE.MeshStandardMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.22,
        roughness: 0.04,
        metalness: 0,
        depthWrite: false,
        side: THREE.DoubleSide, // (a pane is seen from inside and out)
        envMapIntensity: 1.5,
      });
    else {
      const [roughness, metalness] = FLAT[base] || FLAT.satin;
      m = venueShader(
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness,
          metalness,
          side: base === "leaf" ? THREE.DoubleSide : THREE.FrontSide,
        }),
        w,
        U,
        model,
        { flat: DETAIL[base] ? base : "satin" },
      );
    }
    m.name = "dressed:" + cls;
    cache.set(cls, m);
    return m;
  };
}

// The painted horizon on a ring round the venue beyond its trees, tinted by the hour and never fogged, the sky dome and its clouds
// over it. One draw call; nothing in the play sees it.
function horizonRing(w, model, look, name) {
  const map = model.textures.horizon,
    H = model.horizon;
  if (!map || !H) return null;
  const [start, arc] = H.arc || [0, Math.PI * 2];
  const height = ((arc * H.radius) / H.copies) * H.aspect;
  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(
      H.radius,
      H.radius,
      height,
      Math.ceil((128 * arc) / (Math.PI * 2)),
      1,
      true,
      start,
      arc,
    ),
    new THREE.MeshBasicMaterial({
      map,
      color: look.horizon ?? 0xffffff,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      fog: false,
    }),
  );
  ring.name = name + "-horizon";
  ring.position.y = H.base + height / 2;
  ring.rotation.y = H.turn || 0;
  // (the general sky keeps none of its own land behind a painted one: scene/sky.mjs)
  w.ringLand = H.arc ? "sides" : "full";
  if (H.arc) openEnds(ring, H, arc);
  ring.renderOrder = -10; // (first of the see-through things: everything nearer is drawn over it)
  w.scene.add(ring);
  w.dressedHorizon = ring;
  return ring;
}

// A painting on the land sides only (26 December 2026: it ended in a ruled line, with flat bright hills past it): its two ends melt
// into the haze, and far out on the open sea lie a few islands cut from the same painting, small, blue and pale. `H.islands`: each
// {at: [x, z], wide, high, cut: [u0, u1, top, bottom]} (the piece of the picture, in fractions, `top` from its top). All in the
// ring's own mesh, so in its one draw call and under the hour's light with it. (The ring is not turned: `H.turn` is 0 here.)
const END_FADE = 0.55; // radians of the arc at each end
const SEA_Y = -2.45; // the general sky's sea (scene/sky.mjs)
function openEnds(ring, H, arc) {
  const g = ring.geometry,
    uv = g.attributes.uv,
    position = [...g.attributes.position.array],
    texel = [...uv.array],
    colour = [],
    index = [...g.index.array];
  const smooth = (t) => {
    const k = Math.max(0, Math.min(1, t));
    return k * k * (3 - 2 * k);
  };
  for (let i = 0; i < uv.count; i++)
    colour.push(1, 1, 1, smooth((Math.min(uv.getX(i), 1 - uv.getX(i)) * arc) / END_FADE));
  const columns = 14;
  for (const { at, wide, high, cut } of H.islands || []) {
    const far = Math.hypot(at[0], at[1]),
      right = [-at[1] / far, at[0] / far],
      first = position.length / 3;
    for (let i = 0; i <= columns; i++) {
      const s = i / columns,
        // (its two ends run down into the sea)
        k = smooth(s / 0.3) * smooth((1 - s) / 0.3),
        x = at[0] + right[0] * (s - 0.5) * wide,
        z = at[1] + right[1] * (s - 0.5) * wide,
        u = (cut[0] + (cut[1] - cut[0]) * s) / H.copies;
      position.push(x, SEA_Y - ring.position.y, z, x, SEA_Y + high * (0.12 + 0.88 * k) - ring.position.y, z);
      texel.push(u, 1 - cut[3], u, 1 - cut[2]);
      for (let v = 0; v < 2; v++) colour.push(0.7, 0.82, 1, 0.86 * Math.min(1, k * 2.5));
    }
    for (let i = 0; i < columns; i++) {
      const b = first + i * 2;
      // (wound to be seen from the middle, as the ring is)
      index.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
    }
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  merged.setAttribute("uv", new THREE.Float32BufferAttribute(texel, 2));
  merged.setAttribute("color", new THREE.Float32BufferAttribute(colour, 4));
  merged.setIndex(index);
  merged.userData = { ringVertices: uv.count, arc };
  g.dispose();
  ring.geometry = merged;
  ring.material.vertexColors = true;
  ring.frustumCulled = false;
}

// The lamps by kind: the size of their glow (points), its colour, and how much light each pours on what is near it after dusk.
const LAMP = {
  Lantern: { color: 0xffd08a, size: 1.0, light: 1.3 },
  PierLantern: { color: 0xffd08a, size: 0.9, light: 1.1 },
  Festoon: { color: 0xffe0a0, size: 0.45, light: 0 },
  FestoonPool: { color: 0xffe0a0, size: 0, light: 0.9 },
  Bollard: { color: 0xffe2b0, size: 0.6, light: 0.8 },
  Torch: { color: 0xffa040, size: 1.4, light: 1.6 },
  Kiosk: { color: 0xffd8a0, size: 0.9, light: 1.2 },
  Underwater: { color: 0xbff4ff, size: 1.3, light: 0 },
  Paper: { color: 0xffa060, size: 1.2, light: 1.0 },
  Sconce: { color: 0xffc86a, size: 0.9, light: 1.0 },
  Uplight: { color: 0xff6ad8, size: 0.8, light: 1.3 },
  Torchiere: { color: 0xffd8a0, size: 1.3, light: 1.4 },
  Bonfire: { color: 0xff8a30, size: 5.0, light: 2.6 },
  // (the Aquatic Centre: the spots over the timing board, the CHANGING boxes; its hall lamps are the Coach Cam's ceiling's, no glow)
  Spot: { color: 0xf4f8ff, size: 0.7, light: 1.0 },
  Sign: { color: 0xbfe6ff, size: 0.6, light: 0.6 },
  // (the Aqua Disco's neon script: a soft halo of each word's colour round it, no light of its own)
  NeonPink: { color: 0x8a1f66, size: 4.2, light: 0 },
  NeonCyan: { color: 0x14707f, size: 4.2, light: 0 },
  NeonGold: { color: 0x7f5a14, size: 4.2, light: 0 },
  HallLamp: { color: 0xf2f8ff, size: 0, light: 0 },
  default: { color: 0xffe2b0, size: 0.8, light: 0.8 },
};
function glows(w, lights = [], name = "dressed") {
  const pos = [],
    color = [],
    size = [];
  for (const l of lights) {
    const k = LAMP[l.kind] || LAMP.default;
    if (!k.size) continue;
    pos.push(...l.at);
    const c = new THREE.Color(k.color);
    color.push(c.r, c.g, c.b);
    size.push(k.size);
  }
  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  geo.setAttribute("size", new THREE.Float32BufferAttribute(size, 1));
  const uniforms = { uMap: { value: w.glowMap }, uLight: { value: 1 } };
  const points = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float size;
        attribute vec3 color;
        varying vec3 vColor;
        void main() {
          vColor = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * 260.0 / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uLight;
        varying vec3 vColor;
        void main() {
          float a = texture2D(uMap, gl_PointCoord).a;
          gl_FragColor = vec4(vColor * a * 0.6 * uLight, 1.0);
        }`,
    }),
  );
  points.name = name + "-glows";
  points.frustumCulled = false;
  points.renderOrder = 4;
  w.scene.add(points);
  return { points, uniforms };
}
