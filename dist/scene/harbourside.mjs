// The Community Pool dressed as the Harbourside Community Swim Club (28 October 2026: the creator asked for the Godot test's
// assets, the mosaic and all its decor here in the three.js game, with better light, "performance is key", this venue only).
//
// The building and its ~70 props were made in Blender for the Godot test (godot/tools/blender/, godot/docs/look.md);
// godot/tools/blender/three_club.py merges them into a few meshes for this game and three-club-pack.sh packs them into
// dist/assets/club/: one quantized GLB (~20 meshes, one per material class: the colours in the vertex colours, the baked ambient
// occlusion in their alpha), the tile sets, two sign atlases, the floor's paint, the mural and the floor's occlusion.
//
// What the game moves stays its own: the water, the lane ropes and pennants (pool.mjs), the life rings, the fins (the model's
// Fins_1..3 are the rack's pairs), the changing rooms' doors in the back wall (the model's Door_Men/Door_Women, swung by the game's door sync), the skimmer, the
// fish net, the torch, the fuse box, the mop, and every hit box and label (props.mjs, with their stands left out).
//
// It loads behind the menu (`loadHarbourside`, app.mjs); until it has, and with ?nomodels, the Community Pool is the classic one
// (scene/club.mjs). The world builds it when the club's look is "harbour" (scene.mjs `defaultLighting`), which it is once loaded.
//
// The light (LIGHTING.harbour, scene.mjs): a low golden afternoon sun through the long window wall and the skylight (the roof is
// drawn only into the sun's shadow), a warm bounce in the ambient, soft shafts through the windows (`beams`), dust sparkling
// only inside them (`motes`), the lamps' glows (`glows`), caustics on everything under the water.
import { THREE } from "./kit.mjs";
import { CAUSTIC_GLSL, buildPool } from "./pool.mjs";
import { CAUSTIC_BOX_GLSL, causticBoxes } from "./dressed.mjs";
import {
  station,
  finRack,
  rescueStations,
  sanitationCorner,
  fishNetHook,
  treatsTable,
  flashlightHolder,
  fuseBox,
} from "./props.mjs";

const BASE = new URL("../assets/club/", import.meta.url).href;
export const HARBOUR_TILES = [
  "deck_tile",
  "pool_mosaic",
  "wall_sea",
  "wall_navy",
  "wall_cream",
  "plaster",
  "timber",
];
// (roughness of each tile set: glazed tiles shine, plaster and timber less)
const TILE_ROUGH = {
  deck_tile: 0.62,
  pool_mosaic: 0.3,
  wall_sea: 0.24,
  wall_navy: 0.24,
  wall_cream: 0.26,
  plaster: 0.85,
  timber: 0.5,
  terrazzo: 0.35,
};
// the flat classes: roughness, metalness
const FLAT = { matte: [0.82, 0], satin: [0.5, 0], gloss: [0.22, 0], metal: [0.32, 1], leaf: [0.55, 0] };
const WATER_Y = -0.25;
// The window wall (+x) and the sun through it, as the Godot venue's (godot/scripts/club/club_scene.gd).
const WINDOWS = {
  x: 14.7,
  sill: 2.15,
  head: 8.35,
  centres: [-13.81, -8.93, -4.04, 0.84, 5.73, 10.62],
  width: 4,
};
export const HARBOUR_SUN = new THREE.Vector3(0.72, 0.62, 0.34).normalize(); // (toward the sun)
const NO_NARROW = new THREE.Vector4(0, 0, 0, 0);

let ready = null,
  loading = null;
export const harbourReady = () => !!ready;
export const harbourModel = () => ready;

// Fetch the model and its pictures once (a few MB); resolves to null when they cannot be had (the classic pool stays).
export function loadHarbourside(base = BASE) {
  if (ready) return Promise.resolve(ready);
  loading ||= (async () => {
    const { GLTFLoader } = await import("../assets/GLTFLoader.js");
    const loader = new THREE.TextureLoader();
    const picture = (name, { srgb = true, flip = false } = {}) =>
      loader.loadAsync(base + name + ".webp").then((t) => {
        t.flipY = flip;
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.anisotropy = 4;
        return [name, t];
      });
    const [gltf, info, ...pictures] = await Promise.all([
      new GLTFLoader().loadAsync(base + "harbourside.glb"),
      fetch(base + "harbourside.json").then((r) => r.json()),
      ...HARBOUR_TILES.flatMap((t) => [picture(t), picture(t + "_n", { srgb: false })]),
      picture("atlas_signs"),
      picture("atlas_cut"),
      picture("floor_paint", { flip: true }),
      picture("mural", { flip: true }),
      picture("floor_ao", { srgb: false, flip: true }),
    ]);
    const textures = Object.fromEntries(pictures);
    for (const t of HARBOUR_TILES)
      for (const k of [t, t + "_n"]) textures[k].wrapS = textures[k].wrapT = THREE.RepeatWrapping;
    ready = { scene: gltf.scene, info, textures };
    return ready;
  })().catch((error) => {
    console.error("The Harbourside did not load; the classic Community Pool stays.", error);
    loading = null;
    return null;
  });
  return loading;
}
// (for the checks, which parse the model themselves and have no pictures)
export function primeHarbourside(model) {
  ready = model;
}

// Light on what lies under the water (caustics, like the classic basin's: pool.mjs), and on the deck its paint and its contact
// shadows: one addition to every material of the venue, so they all stay one program each.
// (the caustics stay in the pool's own box: the ground outside the club lies below the water's level too; the model's basin, which
// a lesson's narrow pool is cut from, when there is one)
function harbourBox(w) {
  const b = w.venue?.builtBasin || w.venue?.pool;
  return causticBoxes(b && [-b.halfX - 0.05, b.halfX + 0.05, -b.halfZ - 0.05, b.halfZ + 0.05]);
}
function venueShader(material, w, { deck = false } = {}) {
  const u = w.poolUniforms,
    T = harbourModel().textures,
    P = harbourModel().info.paint;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = u.uTime;
    shader.uniforms.uCaustic = u.uCaustic;
    shader.uniforms.uCausticBox = { value: harbourBox(w) };
    if (deck) {
      shader.uniforms.uPaint = { value: T.floor_paint };
      shader.uniforms.uFloorAO = { value: T.floor_ao };
      shader.uniforms.uPaintRect = { value: new THREE.Vector3(P.x0, P.z0, P.span) };
      shader.uniforms.uNarrow = { value: w.narrowFloor || NO_NARROW };
    }
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vHarbour;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvHarbour = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    let fragment = shader.fragmentShader.replace(
      "#include <common>",
      "#include <common>\nvarying vec3 vHarbour;\nuniform float uTime;\nuniform float uCaustic;\nuniform vec4 uCausticBox[4];\n" +
        CAUSTIC_GLSL +
        CAUSTIC_BOX_GLSL +
        (deck
          ? "\nuniform sampler2D uPaint;\nuniform sampler2D uFloorAO;\nuniform vec3 uPaintRect;\nuniform vec4 uNarrow;"
          : ""),
    );
    if (deck)
      fragment = fragment
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          // (round a narrow lesson pool the floor's paint and baked shading are read where they were round the big one, as the
          // surround was moved in: buildHarbourside, uNarrow = its half width, the width lost, how far out, how far along)
          vec2 floorAt = vHarbour.xz;
          if (uNarrow.y > 0.0 && abs(floorAt.y) <= uNarrow.w && abs(floorAt.x) <= uNarrow.z) {
            float side = floorAt.x < 0.0 ? -1.0 : 1.0;
            if (abs(floorAt.x) > uNarrow.z - uNarrow.y) floorAt.x = side * uNarrow.z;
            else if (abs(floorAt.x) >= uNarrow.x - 0.05 || abs(floorAt.y) < 8.25) floorAt.x += side * uNarrow.y;
            else floorAt.x -= uNarrow.y;
          }
          vec2 paintUv = vec2((floorAt.x - uPaintRect.x) / uPaintRect.z, 1.0 - (floorAt.y - uPaintRect.y) / uPaintRect.z);
          vec4 paint = texture2D(uPaint, paintUv);
          diffuseColor.rgb = mix(diffuseColor.rgb, paint.rgb, paint.a);`,
        )
        .replace(
          "#include <aomap_fragment>",
          `#include <aomap_fragment>
          float floorAO = texture2D(uFloorAO, paintUv).r;
          reflectedLight.indirectDiffuse *= floorAO;
          reflectedLight.indirectSpecular *= floorAO;`,
        );
    else
      fragment = fragment.replace(
        "#include <aomap_fragment>",
        `#include <aomap_fragment>
        #ifdef USE_COLOR_ALPHA
          reflectedLight.indirectDiffuse *= vColor.a;
          reflectedLight.indirectSpecular *= vColor.a;
        #endif`,
      );
    shader.fragmentShader = fragment.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
      float under = 1.0 - smoothstep(${(WATER_Y - 0.12).toFixed(2)}, ${(WATER_Y + 0.06).toFixed(2)}, vHarbour.y);
      under *= inCausticBox(uCausticBox, vHarbour.xz);
      totalEmissiveRadiance += vec3(0.55, 0.95, 0.95) * caustic(vHarbour.xz, uTime) * uCaustic * under * 0.8;`,
    );
  };
  material.customProgramCacheKey = () => "harbour" + (deck ? ":deck" : "");
  return material;
}

function makeMaterials(w) {
  const T = harbourModel().textures,
    cache = new Map();
  return (cls) => {
    if (cache.has(cls)) return cache.get(cls);
    const base = cls.replace(/_n$/, "");
    let m;
    if (base.startsWith("tile_")) {
      const set = base.slice(5);
      m = venueShader(
        new THREE.MeshStandardMaterial({
          map: T[set],
          normalMap: T[set + "_n"],
          normalScale: new THREE.Vector2(0.7, -0.7),
          roughness: TILE_ROUGH[set] ?? 0.5,
          vertexColors: true,
          envMapIntensity: 0.8,
        }),
        w,
        { deck: set === "deck_tile" },
      );
    } else if (base === "signs")
      m = venueShader(
        new THREE.MeshStandardMaterial({ map: T.atlas_signs, roughness: 0.62, vertexColors: true }),
        w,
      );
    else if (base === "cut")
      m = venueShader(
        new THREE.MeshStandardMaterial({
          map: T.atlas_cut,
          alphaTest: 0.5,
          side: THREE.DoubleSide,
          roughness: 0.75,
          vertexColors: true,
        }),
        w,
      );
    else if (base === "glow") m = new THREE.MeshBasicMaterial({ vertexColors: true });
    else if (base === "glass")
      m = new THREE.MeshStandardMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.22,
        roughness: 0.04,
        metalness: 0,
        depthWrite: false,
        envMapIntensity: 1.5,
      });
    else if (base === "shadow") m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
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
      );
    }
    m.name = "harbourside:" + cls;
    cache.set(cls, m);
    return m;
  };
}

// The Community Pool, Harbourside: the model and what the game needs round it. `w` is the PoolWorld being built.
export function buildHarbourside(w, venue) {
  const H = harbourModel(),
    info = H.info;
  // A guided shift's pool one or two lanes wide (spatial.mjs withLanes): the game draws a basin as wide as the lanes in the
  // model's mosaic (narrowBasin), and the model's surround and deck are brought in round it (warpBasin).
  const built = venue.builtBasin,
    narrow = !!built && venue.pool.halfX < built.halfX - 0.01;
  // (the floor's paint and baked shading round it, moved in with the surround: venueShader's uNarrow. Along the sides, out to
  // FLOOR_OUT, everything slides in as the surround did: the DEEP END and SHALLOW END words, the flag posts' baked shadows, the
  // drains' grates, the anchor; past them a strip of the bare floor at FLOOR_OUT fills the width lost; along the ends, within
  // the pool's width, the lanes' marks are read from the old lanes the new ones replace: the first lane's number and its block's
  // shadow at the first lane, and so on, the old lanes the narrow pool has not left out)
  w.narrowFloor = narrow
    ? new THREE.Vector4(venue.pool.halfX, built.halfX - venue.pool.halfX, FLOOR_OUT, FLOOR_ALONG)
    : null;
  // the water, the lane ropes and pennants and the lanes' pick volumes; the basin, blocks, ladders and posts are the model's
  buildPool(
    w,
    venue,
    w.look.water,
    narrow
      ? narrowBasin(H, venue)
      : {
          basin: false,
          blocks: false,
          ladderAt: [],
          posts: false,
          pennants: [0xef6a4c, 0xf3e6c9, 0x1d3557],
          ropes: [0xf4f1ea, 0x2f7fc4, 0xef6a4c],
        },
  );
  w.water.material.uniforms.uSun.value.copy(HARBOUR_SUN);
  const root = H.scene.clone(true);
  root.name = "harbourside";
  moveFinRack(root, venue.stations.fins);
  if (narrow) warpBasin(root, built, venue.pool.halfX);
  w.scene.add(root);
  (w.liveProps ||= []).push(root); // (the model is batched already: never again by scene.mjs)
  const material = makeMaterials(w);
  const glass = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const cls = (o.material?.name || "satin").replace(/^H_/, "");
    o.material = material(cls);
    const base = cls.replace(/_n$/, "");
    o.castShadow = !cls.endsWith("_n") && !["glass", "glow", "signs", "cut", "nearwall"].includes(base);
    o.receiveShadow = !["glow", "shadow", "glass"].includes(base);
    if (base === "shadow") o.castShadow = true;
    if (base === "glass") glass.push(o);
  });
  w.windowGlass = glass; // (darkened in a storm: incident-view.mjs)
  // the mural on the far wall, its picture lights' wash painted in
  const M = info.mural;
  const mural = new THREE.Mesh(
    new THREE.PlaneGeometry(M.width, M.height),
    venueShader(new THREE.MeshStandardMaterial({ map: H.textures.mural, roughness: 0.85 }), w),
  );
  mural.position.set(...M.at);
  mural.receiveShadow = true;
  w.scene.add(mural);
  liveParts(w, venue, root, info);
  w.hall = coachView(root);
  beams(w);
  motes(w);
  glows(w, info.lights);
}

// ---- a guided shift's narrow pool (29 November 2026, the creator: "a pool of only a one lane width, very thin… then 2 lane") ----
// The model's tiles are mapped flat from above (their UVs a straight function of x and z): fitted here from the model itself, so
// the game's basin and the deck laid over the old one match the model's tile size, and the deck its tiles' very joints.
function planarFit(mesh, keep) {
  const g = mesh.geometry,
    pos = g.attributes.position,
    uv = g.attributes.uv,
    index = g.index,
    count = index ? index.count : pos.count,
    at = (i) => (index ? index.getX(i) : i);
  if (!uv) return null;
  mesh.updateWorldMatrix(true, false);
  const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    n = new THREE.Vector3(),
    e1 = new THREE.Vector3(),
    e2 = new THREE.Vector3(),
    seen = new Set(),
    rows = [];
  for (let t = 0; t < count; t += 3) {
    for (let k = 0; k < 3; k++) p[k].fromBufferAttribute(pos, at(t + k)).applyMatrix4(mesh.matrixWorld);
    n.crossVectors(e1.subVectors(p[1], p[0]), e2.subVectors(p[2], p[0])).normalize();
    if (Math.abs(n.y) < 0.99 || !keep(p[0], p[1], p[2])) continue;
    for (let k = 0; k < 3; k++) {
      const i = at(t + k);
      if (seen.has(i)) continue;
      seen.add(i);
      rows.push([p[k].x, p[k].z, uv.getX(i), uv.getY(i)]);
    }
    if (rows.length > 600) break;
  }
  if (rows.length < 6) return null;
  // least squares: u = a x + b z + c, v = d x + e z + f
  const A = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ],
    bu = [0, 0, 0],
    bv = [0, 0, 0];
  for (const [x, z, u, v] of rows) {
    const r = [x, z, 1];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) A[i][j] += r[i] * r[j];
      bu[i] += r[i] * u;
      bv[i] += r[i] * v;
    }
  }
  const M = new THREE.Matrix3().set(...A[0], ...A[1], ...A[2]).invert().elements; // (column-major)
  const solve = (b) => [0, 1, 2].map((i) => M[i] * b[0] + M[i + 3] * b[1] + M[i + 6] * b[2]);
  const u = solve(bu),
    v = solve(bv);
  let err = 0;
  for (const [x, z, uu, vv] of rows)
    err += (u[0] * x + u[1] * z + u[2] - uu) ** 2 + (v[0] * x + v[1] * z + v[2] - vv) ** 2;
  return { u, v, rms: Math.sqrt(err / rows.length), perMetre: Math.hypot(u[0], v[0]) || 1 };
}
function meshNamed(root, name) {
  let found = null;
  root.traverse((o) => {
    if (!found && o.isMesh && o.name === name) found = o;
  });
  return found;
}
// The game's basin in the model's look: its mosaic on the floor and the walls (at the model's tile size), navy lines and band,
// the model's ropes and pennants, blocks at the lanes' ends; no coping, ladders or flag posts of its own: the model's are moved in
// round it (warpBasin).
function narrowBasin(H, venue) {
  const T = H.textures,
    P = venue.pool,
    width = P.halfX * 2,
    length = P.halfZ * 2 + 0.4,
    mosaic = meshNamed(H.scene, "S_tile_pool_mosaic"),
    fit = mosaic && planarFit(mosaic, (a) => a.y < -1.5),
    k = fit?.perMetre || 1;
  const tiles = (rx, ry) => {
    const t = T.pool_mosaic.clone();
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
    return t;
  };
  return {
    floorMap: tiles((width + 0.05) * k, length * k),
    wallMap: tiles(length * k, 1.2 * k),
    line: 0x1d3557,
    band: 0x1d3557,
    coping: false,
    ladderAt: [],
    posts: false,
    blockTop: 0x2f7fc4,
    pennants: [0xef6a4c, 0xf3e6c9, 0x1d3557],
    ropes: [0xf4f1ea, 0x2f7fc4, 0xef6a4c],
  };
}
// The model's basin brought in to the narrow one, in this copy only (every other shift has the model as it was). Its mosaic is
// hidden (the game draws the narrow basin: narrowBasin). Round it, the model's own surround is moved in, as the creator asked
// ("the white and blue mosaics and tiles… surrounding current pool"): everything along the long sides (the cream coping, the
// blue tile band, the grates, the white strip, the ladders, the flag posts, the waterline's tiles and lip, the lights under the
// water) slides in by the width the pool lost, as it is; along the ends the same strips are shortened to the narrow pool's width,
// their tiles laid again at their own size; the deck, a few large triangles round a hole the size of the basin, has its hole
// brought in with them, so it covers the rest of the old basin by itself, its tiles at their joints. What stood in the old basin
// or on its ends that the narrow one does not have (the blocks at the old lanes, the floor's lines, the ropes' anchors, the end
// walls' targets) is cut. A mesh that changes gets a geometry of its own: its positions and UVs copied, the rest shared.
const FLOOR_OUT = 8.6, // (the floor's paint and shading moved in out to here: the anchor reaches 8.3)
  FLOOR_ALONG = 10.4; // (and along the pool to here: the lanes' numbers at the shallow end reach 10.2)
const SIDE_FROM = 4.6, // (|x| from here out: the side strips, moved in whole)
  SURROUND_X = 6.3, // (the surround's outer edge: the white strip ends at 6.24)
  SURROUND_Z = 9.6, // (the grates at the ends reach 9.48)
  SURROUND_TOP = 3.6, // (the flag posts reach 3.45)
  LIP_KEEP = new Set(["S_tile_deck_tile", "S_tile_wall_navy", "S_satin"]);
function warpBasin(root, built, halfX) {
  const dx = built.halfX - halfX,
    squeeze = (SIDE_FROM - dx) / SIDE_FROM,
    endZ = built.halfZ - 0.05;
  const warp = (x) => (Math.abs(x) >= SIDE_FROM ? x - Math.sign(x) * dx : x * squeeze);
  const inside = (p) => Math.abs(p.x) < SURROUND_X && Math.abs(p.z) < SURROUND_Z && p.y < SURROUND_TOP;
  root.updateMatrixWorld(true);
  const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    v = new THREE.Vector3(),
    inv = new THREE.Matrix4();
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.name === "S_tile_pool_mosaic") {
      o.visible = false;
      return;
    }
    if (/^(Door_|Fins_|Hand)/.test(o.name) || o.name === "NearWall" || o.name === "ShadowOnly") return;
    const g = o.geometry,
      pos = g.attributes.position;
    let index = g.index?.array;
    if (!index) index = Uint32Array.from({ length: pos.count }, (_, i) => i);
    // which triangles go, and which vertices move
    const kept = [],
      moves = new Set(),
      flatTop = new Set();
    let dropped = 0;
    for (let t = 0; t < index.length; t += 3) {
      let cx = 0,
        cz = 0,
        top = -Infinity,
        low = Infinity,
        all = true;
      for (let k = 0; k < 3; k++) {
        p[k].fromBufferAttribute(pos, index[t + k]).applyMatrix4(o.matrixWorld);
        cx += p[k].x / 3;
        cz += p[k].z / 3;
        top = Math.max(top, p[k].y);
        low = Math.min(low, p[k].y);
        all &&= inside(p[k]);
      }
      const near = Math.abs(cx) < SURROUND_X && Math.abs(cz) < SURROUND_Z && top < SURROUND_TOP;
      if (near) {
        const side = Math.abs(cx) >= SIDE_FROM,
          end = !side && Math.abs(cz) >= endZ,
          // (along the ends, what lies flat on the deck or forms the pool's lip; never what stands there or reaches deeper)
          endKeeps = end && top <= 0.03 && (low >= -0.05 || (LIP_KEEP.has(o.name) && low >= -0.45));
        if (!side && !endKeeps) {
          dropped++;
          continue;
        }
      }
      kept.push(index[t], index[t + 1], index[t + 2]);
      for (let k = 0; k < 3; k++) if (inside(p[k])) moves.add(index[t + k]);
      if (
        top <= 0.03 &&
        low >= -0.03 &&
        Math.abs(p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize().y) > 0.99
      )
        for (let k = 0; k < 3; k++) flatTop.add(index[t + k]);
    }
    if (!dropped && !moves.size) return;
    // its tiles laid again where they are squeezed (the model's tiles are mapped flat from above: planarFit)
    const uv = g.attributes.uv,
      fit = uv ? planarFit(o, (a) => Math.abs(a.y) < 0.03) : null;
    const newPos = pos.clone(),
      newUv = uv && fit && fit.rms < 0.02 ? uv.clone() : null;
    inv.copy(o.matrixWorld).invert();
    for (const i of moves) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      const squeezed = Math.abs(v.x) < SIDE_FROM;
      v.x = warp(v.x);
      if (newUv && (squeezed || o.name === "S_tile_deck_tile") && flatTop.has(i))
        newUv.setXY(
          i,
          fit.u[0] * v.x + fit.u[1] * v.z + fit.u[2],
          fit.v[0] * v.x + fit.v[1] * v.z + fit.v[2],
        );
      v.applyMatrix4(inv);
      newPos.setXYZ(i, v.x, v.y, v.z);
    }
    const ng = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(g.attributes)) ng.setAttribute(name, attribute);
    ng.setAttribute("position", newPos);
    if (newUv) ng.setAttribute("uv", newUv);
    ng.setIndex(kept);
    ng.computeBoundingBox();
    ng.computeBoundingSphere();
    o.geometry = ng;
  });
}

// The fin rack (its table, the crate and the three pairs, Fins_1..3) is baked into the model where it stood until 5 November 2026,
// at the far end of the deck. It moves to wherever the plan puts the fin station (spatial.mjs, by the waiting line): every triangle
// of the model standing inside the rack's box above the floor slides over, once (the clones share their geometry), and the pairs
// with it. The floor and its baked shading stay as they are.
export const BAKED_RACK = { x: -10.3, z: 7.8, hx: 0.65, hz: 1.3, floor: 0.002 };
export function moveFinRack(root, to) {
  const B = BAKED_RACK,
    dx = to.x - B.x,
    dz = to.z - B.z;
  if (!dx && !dz) return 0;
  root.updateMatrixWorld(true);
  let moved = 0;
  const v = new THREE.Vector3(),
    inv = new THREE.Matrix4();
  root.traverse((o) => {
    if (/^Fins_\d$/.test(o.name) && !o.userData.rackMoved) {
      o.userData.rackMoved = true;
      o.position.x += dx;
      o.position.z += dz;
    }
    const g = o.isMesh && o.geometry;
    if (!g || g.userData.rackMoved || /^Fins_\d$/.test(o.name)) return;
    g.userData.rackMoved = true;
    const pos = g.attributes.position,
      index = g.index,
      count = index ? index.count : pos.count,
      at = (i) => (index ? index.getX(i) : i);
    const world = (i) => v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
    const inside = (p) => Math.abs(p.x - B.x) < B.hx && Math.abs(p.z - B.z) < B.hz;
    const take = new Set(),
      keep = new Set();
    for (let t = 0; t < count; t += 3) {
      let all = true,
        top = -Infinity;
      for (let k = 0; k < 3; k++) {
        const p = world(at(t + k));
        all &&= inside(p);
        top = Math.max(top, p.y);
      }
      for (let k = 0; k < 3; k++) (all && top > B.floor ? take : keep).add(at(t + k));
    }
    if (!take.size) return;
    // (the shift, in the mesh's own frame)
    inv.copy(o.matrixWorld).invert();
    const a = new THREE.Vector3(0, 0, 0).applyMatrix4(inv),
      b = new THREE.Vector3(dx, 0, dz).applyMatrix4(inv),
      d = b.sub(a);
    for (const i of take) {
      if (keep.has(i)) continue; // (a corner shared with the floor stays put)
      pos.setXYZ(i, pos.getX(i) + d.x, pos.getY(i) + d.y, pos.getZ(i) + d.z);
      moved++;
    }
    pos.needsUpdate = true;
    g.computeBoundingBox();
    g.computeBoundingSphere();
  });
  return moved;
}

// What the game moves or asks for: the stations' hit boxes and labels, the rings, the fins, the doors, the clocks' hands.
function liveParts(w, venue, root, info) {
  const S = venue.stations,
    F = venue.fixtures;
  finRack(w, S.fins, { rack: false });
  w.finPairs = [1, 2, 3].map((i) => root.getObjectByName("Fins_" + i)).filter(Boolean);
  station(w, "chlorine", S.chlorine, 0, "", -Math.PI / 2, { body: false });
  station(w, "relief", S.relief, 0, "", 0, { body: false });
  rescueStations(w, venue, { mounts: false });
  // the rings hang where the model's boards hold them (the nearest of its rings to each mount)
  const rings = info.anchors?.LifeRing || [];
  w.ringAt = venue.ringMounts.map((m) => {
    const near = rings
      .map(([x, y, z]) => ({ x, y, z, d: Math.hypot(x - m.x, z - m.z) }))
      .sort((a, b) => a.d - b.d)[0];
    return near && near.d < 0.8 ? near : null;
  });
  sanitationCorner(w, venue, { board: false, bin: false });
  fishNetHook(w, F.fishNet, { board: false });
  treatsTable(w, F.treats, { table: false });
  const torch = info.anchors?.Flashlight?.[0];
  flashlightHolder(w, F.flashlight, { post: false, at: torch && { x: torch[0], y: torch[1], z: torch[2] } });
  fuseBox(w, F.fuseBox);
  // the changing rooms' doors, flush in the back wall (no locker rooms since 30 October 2026), each hinged on its outer edge:
  // they swing out onto the deck as a guest comes or goes, by the game's own door sync (`lockerDoors`, scene.mjs), as the Aqua
  // Disco's leaves do
  for (const [name, side] of [
    ["Door_Men", -1],
    ["Door_Women", 1],
  ]) {
    const hinge = root.getObjectByName(name);
    if (hinge) w.lockerDoors.push({ side, hinge });
  }
  const Z = new THREE.Vector3(0, 0, 1),
    q = new THREE.Quaternion();
  // the pace clock's and the wall clock's hands: the second hand sweeps once a minute, the minute hand once an hour
  const hands = [];
  root.traverse((o) => {
    if (/^Hand(Minute|Second)/.test(o.name) && !hands.some((h) => h.node === o))
      hands.push({ node: o, minute: o.name.includes("Minute"), base: o.quaternion.clone() });
  });
  w.updaters.push(() => {
    const t = performance.now() / 1000;
    for (const h of hands) {
      const turn = h.minute ? (t % 3600) / 3600 : (t % 60) / 60;
      h.node.quaternion.copy(h.base).multiply(q.setFromAxisAngle(Z, -Math.PI * 2 * turn));
    }
  });
}

// The Coach Cam sees the room from inside: the near wall it stands by (never drawn for the overview's camera, which looks
// over it), and the roof (drawn only into the sun's shadow from above) as a plaster ceiling with its skylight.
function coachView(root) {
  const near = root.getObjectByName("NearWall"),
    roof = root.getObjectByName("ShadowOnly");
  const roofMeshes = [];
  roof?.traverse((o) => o.isMesh && roofMeshes.push(o));
  const hidden = roofMeshes[0]?.material,
    ceiling = new THREE.MeshStandardMaterial({ color: 0xf0e2c6, roughness: 0.9 });
  return {
    setCoach(on) {
      if (near) near.visible = on;
      for (const m of roofMeshes) m.material = on ? ceiling : hidden;
    },
    update() {},
  };
}

// Soft shafts of sunlight through the window wall's panes, for every eye (the volumetric fog of the Godot venue, made cheap): a
// prism per pane column swept from the glass along the sunlight to the floor, added onto the picture; faces seen edge-on fade
// so no beam has an outline, each fades in from the glass and out before the floor, and slow dust makes it shimmer.
function beams(w) {
  const d = HARBOUR_SUN.clone().negate();
  const pos = [],
    along = [],
    normal = [];
  for (const zc of WINDOWS.centres)
    for (let col = 0; col < 4; col++) {
      const za = zc - WINDOWS.width / 2 + col + 0.05,
        zb = za + 0.9;
      const P = (y, z) => new THREE.Vector3(WINDOWS.x, y, z);
      const ta = P(WINDOWS.head, za),
        tb = P(WINDOWS.head, zb),
        la = P(WINDOWS.sill, za),
        lb = P(WINDOWS.sill, zb);
      for (const [p0, p1] of [
        [ta, tb],
        [la, lb],
        [ta, la],
        [tb, lb],
      ]) {
        const f0 = p0.clone().addScaledVector(d, p0.y / -d.y),
          f1 = p1.clone().addScaledVector(d, p1.y / -d.y);
        const n = p1.clone().sub(p0).cross(f0.clone().sub(p0)).normalize();
        for (const [v, a] of [
          [p0, 0],
          [p1, 0],
          [f1, 1],
          [p0, 0],
          [f1, 1],
          [f0, 1],
        ]) {
          pos.push(v.x, v.y, v.z);
          along.push(a);
          normal.push(n.x, n.y, n.z);
        }
      }
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geo.setAttribute("along", new THREE.Float32BufferAttribute(along, 1));
  const uniforms = {
    uTime: w.poolUniforms.uTime,
    uStrength: { value: 0.085 },
    uColor: { value: new THREE.Color(0xffd29a) },
  };
  const mesh = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float along;
        varying float vAlong;
        varying vec3 vNormal;
        varying vec3 vWorld;
        void main() {
          vAlong = along;
          vNormal = normalize(normal);
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: `
        uniform float uTime;
        uniform float uStrength;
        uniform vec3 uColor;
        varying float vAlong;
        varying vec3 vNormal;
        varying vec3 vWorld;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        void main() {
          vec3 V = normalize(cameraPosition - vWorld);
          float facing = abs(dot(vNormal, V));
          float soft = smoothstep(0.05, 0.75, facing);
          float fade = smoothstep(0.0, 0.18, vAlong) * (1.0 - smoothstep(0.55, 1.0, vAlong));
          float dust = noise(vWorld.xz * 0.6 + vec2(vWorld.y * 0.3 + uTime * 0.05, uTime * 0.03));
          gl_FragColor = vec4(uColor * uStrength * soft * fade * mix(0.5, 1.35, dust), 1.0);
        }`,
    }),
  );
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  w.scene.add(mesh);
  w.lightShafts = [mesh];
  // (they go with the sun: a blackout's storm dims them, scene/incident-view.mjs)
  w.dimmers.push((k) => (uniforms.uStrength.value = 0.085 * Math.max(0, Math.min(1, k))));
}

// Dust and droplets drifting on the window side, sparkling only where a shaft of sun crosses them.
function motes(w) {
  const count = 360,
    pos = new Float32Array(count * 3),
    seed = new Float32Array(count);
  let s = 7;
  const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    pos.set([3 + rand() * 11.5, 0.4 + rand() * 7.6, -16 + rand() * 29], i * 3);
    seed[i] = rand();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
  const uniforms = {
    uTime: w.poolUniforms.uTime,
    uSun: { value: HARBOUR_SUN },
    uLight: { value: 1 },
    uScale: { value: 1 },
  };
  const points = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float seed;
        uniform float uTime;
        uniform vec3 uSun;
        uniform float uScale;
        varying float vLit;
        const float centres[6] = float[6](${WINDOWS.centres.map((c) => c.toFixed(2)).join(", ")});
        void main() {
          vec3 p = position;
          float t = uTime * (0.05 + seed * 0.05) + seed * 40.0;
          p += vec3(sin(t * 1.3) * 0.5, sin(t * 0.7 + seed * 6.0) * 0.35, cos(t) * 0.6);
          // lit when the line toward the sun leaves through a window pane
          float k = (${WINDOWS.x.toFixed(2)} - p.x) / max(uSun.x, 0.01);
          vec3 h = p + uSun * k;
          float lit = 0.0;
          for (int i = 0; i < 6; i++)
            lit = max(lit, step(abs(h.z - centres[i]), ${(WINDOWS.width / 2 - 0.05).toFixed(2)}));
          lit *= step(${WINDOWS.sill.toFixed(2)}, h.y) * step(h.y, ${WINDOWS.head.toFixed(2)});
          vLit = lit * (0.6 + 0.4 * sin(uTime * (1.5 + seed * 3.0) + seed * 20.0));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (2.2 + seed * 2.4) * uScale * (10.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uLight;
        varying float vLit;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float a = smoothstep(0.5, 0.0, length(c));
          gl_FragColor = vec4(vec3(1.0, 0.93, 0.78) * a * vLit * 0.55 * uLight, 1.0);
        }`,
    }),
  );
  points.frustumCulled = false;
  points.renderOrder = 4;
  w.scene.add(points);
  w.dimmers.push((k) => (uniforms.uLight.value = Math.max(0, Math.min(1, k))));
  w.harbourMotes = uniforms;
}

// The lamps' glows (the café's bulbs, the changing rooms' bulkheads, the desk lamp, the picture lights, the vending machine, the
// underwater lights): one cloud of soft points, no light of their own to pay for. They die with the power.
const GLOW = {
  CafeBulb: [0xffd9a0, 0.9],
  Bulkhead: [0xfff0d0, 1.0],
  DeskLamp: [0xffe0a8, 0.8],
  Strip: [0xffd6a0, 1.3],
  VendGlow: [0xffb8a0, 1.5],
  Underwater: [0xbff4ff, 1.4],
};
function glows(w, lights = []) {
  const pos = [],
    color = [],
    size = [];
  for (const l of lights) {
    const [c, s] = GLOW[l.kind] || [0xffe2b0, 0.8];
    pos.push(...l.at);
    const k = new THREE.Color(c);
    color.push(k.r, k.g, k.b);
    size.push(s);
  }
  if (!pos.length) return;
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
          gl_FragColor = vec4(vColor * a * 0.55 * uLight, 1.0);
        }`,
    }),
  );
  points.frustumCulled = false;
  points.renderOrder = 4;
  w.scene.add(points);
  w.dimmers.push((k, dark) => (uniforms.uLight.value = dark ? 0.05 : Math.max(0.05, Math.min(1, k))));
}
