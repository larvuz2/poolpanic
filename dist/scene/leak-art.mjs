// The plant room's things (the art pass, 26 December 2026): everything down there that is not the simulation's business. The plan
// (leak-plan.mjs `leakPlan`) says where the coach can stand, the pipes, the hammer and the crack; this file only dresses them. All
// the code-built shapes are merged into one mesh (the kit, leak-light.mjs), the models are one instanced mesh a part, the flood is
// the shared water (water.mjs) over a sunken floor, and the drips, steam, spray and lamp glows are three small shaders. Built with
// the venue, so nothing is made when a coach walks in.
//
// ---- A ROOM'S DRESSING (2 January 2027: three plant rooms, three looks) -------------------------------------------------------
// This file is the engine; what a room looks like is a dressing, one module a room: leak-rooms/aquatic.mjs (the first room, and
// the default), disco.mjs, senior.mjs, each `{ ...AQUATIC, id: "…", and what it brings of its own }`. The plan of the same room is
// dist/leak-rooms/<id>.mjs (pure data: never change it for looks). A dressing is a plain object; every field can be replaced:
//
//   colours   vertex colours of everything code-built (floor, edge, wall, capping, pilaster, body, slab, tread, iron, drain, rail,
//             pole, stripeA, stripeB, hanger, bed = floor under the flood, machine = {YELLOW, DARK, IRON, …} of pipes and clutter)
//   tiles     the glazed brick walls' colours in the shader (dado, cream, rail, grout, stripeDark, stripeLight, scum; linear)
//   shade     the ambient light (low, high), the camera-side key, the door's shaft, the water's web, the cool rim (linear)
//   kit       (glsl) => glsl: rewrite the shader's surfaces (leak-light.mjs KIT, `kind` of KIND; add kinds from 7 for your own)
//   wallLamps [x, y, z] of the caged lamps; lights(plan) => every light [x, y, z, reach, r, g, b] (17 or so; the count is free)
//   shell, stands, rails, poles, pipes, lamps, clutter, extra   builders `(ctx) => {}` of the code-built things. ctx = { w, kit,
//             plan, dress, U, live, room, tank, lit } : `kit` (makeKit below) merges shapes into the one mesh; `live` is the room's
//             unmerged group for meshes of your own (room frame, metres); `ctx.lit(material, key)` lights a MeshStandardMaterial
//             of your own (a textured wall, a floor) by the room's lamps: use it for every material that is not in the kit (an
//             unlit MeshBasicMaterial glows as it is). Leave a builder out (`null`) and build your own in `extra`.
//   posts     [x, z] of the standing pipes in the flood; duck [x, z] or null; drips [x, y, z]; puffs(plan) => [x, z, y] of steam
//   beacon    null for a room without the red lamp that turns beside the leaking tank (its dome, its halo, its light on the wall)
//   halos     (plan) => [x, y, z, size, r, g, b] soft glows of the room's own, and `wallLamps`, the bench's and the crack's left out
//   platforms {kind: {model, color, tile, stack, turn, rough, round}} for the plan's boxes (pallet, pallets, crate, bench, tank)
//   machines  {model: {color, round, at: [[x, z, w, h, d, turn, y]]}}: the machinery in the band round the room. Keep every one
//             outside the plan's walls (ROOM) or clear of the way, and nothing tall between the camera (at -x) and the way
//   models    names of extra prop models (prop-models.mjs PROP_FILES), loaded with the venue
//   flood     null for a room with no water at all (the furnace room's floor is frozen: its `bed` lies at y = 0 and stays); else
//             look (a water.mjs look), shallow, deep, sky, glint (the water's), base, low, high, near, crescent, web, ring (its
//             drawn picture, sRGB), alpha (how much of the floor under it is hidden), veil (the same far from the eye),
//             lamps(plan) => [x, y, z, r, g, b] of the lamps' streaks on the water, streaks [[x, y, z, r, g, b, how narrow, how
//             short]] of the room's own, glsl(U) => {uniforms, head, body}: shader code of its own run over the drawn water,
//             before its foam (`col`, `p`, `t`, `wob` and `lean` to hand)
//   bed       (ctx) => a floor picture under the water: a Mesh made flat at y = 0 (it sinks with the flood); null = concrete
//   sync      (w, art, sim, time, leaking, flood) every frame a coach is down: make nothing here
//   door      the deck's door: set (how far behind the walk-in spot it stands), frame, sill, stripes, pipes, collar, sign, upperSign,
//             surround(w, group) to build your own instead, room(w, venue) run once while the pool is built (for the venue's own
//             wall to make room for the door: cutBaked, movePieces on the venue's model), lampAt [x, y, z] (the blinking lamp
//             over it), leaf(w) and upper(w, art) (your own door leaf, hung on its left: on the deck, and at the top of the
//             stairs), ownUpper (the room's shell builds the whole door up there), upperSign null (no lettered plate there), halo
//             null (no green glow over the stairs' door)
//   shaft     [r, g, b] of the light that falls from that door (cool by default)
//   basin     the pool's dry floor while the water is down (leak-view.mjs): lining (false: the venue's model has its own floor),
//             tile, plain, mark, wet, lines; or build(w, venue) => a Group (may set userData.wet, a group moved with the water)
// Programs: each room's materials have their own cache keys (the dressing's id), since their lamps and colours differ. Nothing
// here may be made in a frame, and nothing is shared between two rooms but the models.
import { THREE } from "./kit.mjs";
import { mergeGeometries } from "../assets/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "../assets/RoundedBoxGeometry.js";
import { createWater } from "./water.mjs";
import { propTemplate } from "./prop-models.mjs";
import { plantUniforms, kitMaterial, modelMaterial, litMaterial, KIND } from "./leak-light.mjs";
import { LEAK_BASE, UPPER_DOOR, LANDING, SHELL, ROOM } from "../leak-plan.mjs";
import { VIS, SUNK, WATER_Y, benchBulb, beaconAt } from "./leak-room-frame.mjs";
import AQUATIC from "./leak-rooms/aquatic.mjs";
import DISCO from "./leak-rooms/disco.mjs";
import SENIOR from "./leak-rooms/senior.mjs";
import ONSEN from "./leak-rooms/onsen.mjs";

// Every room's dressing, by the plan's id.
export const DRESSINGS = { aquatic: AQUATIC, disco: DISCO, senior: SENIOR, onsen: ONSEN };

// ---- the kit ------------------------------------------------------------------------------------------------------------------
const UP = new THREE.Vector3(0, 1, 0),
  _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _c = new THREE.Color();
function makeKit({ RED, IRON, BRASS }) {
  const parts = [],
    shapes = new Map();
  const shape = (key, make) => {
    if (!shapes.has(key)) shapes.set(key, make());
    return shapes.get(key);
  };
  const add = (geo, color, rough, kind, pos, quat = null, scale = null) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes))
      if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    _m.compose(new THREE.Vector3(...pos), quat || _q.identity(), scale || new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(_m);
    const n = g.attributes.position.count,
      col = new Float32Array(n * 3),
      surf = new Float32Array(n * 2);
    _c.set(color);
    for (let i = 0; i < n; i++) {
      col.set([_c.r, _c.g, _c.b], i * 3);
      surf.set([rough, kind], i * 2);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSurf", new THREE.BufferAttribute(surf, 2));
    parts.push(g);
  };
  const kit = {
    add,
    box(w, h, d, color, x, y, z, r = 0.04, kind = KIND.paint, rough = 0.5, ry = 0) {
      const R = Math.min(r, w / 2, h / 2, d / 2);
      const geo = shape(`b${w},${h},${d},${R}`, () =>
        R > 0 ? new RoundedBoxGeometry(w, h, d, 1, R) : new THREE.BoxGeometry(w, h, d),
      );
      add(geo, color, rough, kind, [x, y, z], new THREE.Quaternion().setFromAxisAngle(UP, ry));
    },
    cyl(r1, r2, h, color, x, y, z, kind = KIND.paint, rough = 0.4, seg = 14, rot = null) {
      const geo = shape(`c${r1},${r2},${h},${seg}`, () => new THREE.CylinderGeometry(r1, r2, h, seg));
      add(geo, color, rough, kind, [x, y, z], rot && new THREE.Quaternion().setFromEuler(_e.set(...rot)));
    },
    rod(a, b, r, color, kind = KIND.paint, rough = 0.35, seg = 10) {
      const va = new THREE.Vector3(...a),
        v = new THREE.Vector3(...b).sub(va),
        len = v.length();
      const geo = shape(
        `r${r},${len.toFixed(3)},${seg}`,
        () => new THREE.CylinderGeometry(r, r, len, seg, 1, true),
      );
      const mid = va.addScaledVector(v, 0.5);
      add(
        geo,
        color,
        rough,
        kind,
        [mid.x, mid.y, mid.z],
        new THREE.Quaternion().setFromUnitVectors(UP, v.normalize()),
      );
    },
    ball(r, color, x, y, z, kind = KIND.paint, rough = 0.35) {
      add(
        shape(`s${r}`, () => new THREE.SphereGeometry(r, 12, 8)),
        color,
        rough,
        kind,
        [x, y, z],
      );
    },
    torus(R, r, color, x, y, z, rot, kind = KIND.paint, rough = 0.35, seg = 18) {
      const geo = shape(`t${R},${r},${seg}`, () => new THREE.TorusGeometry(R, r, 6, seg));
      add(geo, color, rough, kind, [x, y, z], rot && new THREE.Quaternion().setFromEuler(_e.set(...rot)));
    },
    // a flange with its ring of bolts on a pipe running along `axis`
    flange(x, y, z, r, color, axis) {
      const rot = axis === "x" ? [0, 0, Math.PI / 2] : axis === "z" ? [Math.PI / 2, 0, 0] : [0, 0, 0];
      kit.cyl(r * 1.55, r * 1.55, r * 0.7, color, x, y, z, KIND.paint, 0.4, 14, rot);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2,
          u = Math.cos(a) * r * 1.28,
          v = Math.sin(a) * r * 1.28;
        const p = axis === "x" ? [x, y + u, z + v] : axis === "z" ? [x + u, y + v, z] : [x + u, y, z + v];
        kit.cyl(r * 0.16, r * 0.16, r * 1.0, IRON, p[0], p[1], p[2], KIND.steel, 0.3, 6, rot);
      }
    },
    // a red hand wheel facing along `axis`
    wheel(x, y, z, R, axis, color = RED) {
      const rot = axis === "x" ? [0, Math.PI / 2, 0] : axis === "y" ? [Math.PI / 2, 0, 0] : [0, 0, 0];
      kit.torus(R, R * 0.16, color, x, y, z, rot);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI,
          u = Math.cos(a) * R,
          v = Math.sin(a) * R;
        const d = axis === "x" ? [0, v, u] : axis === "y" ? [u, 0, v] : [u, v, 0];
        kit.rod([x - d[0], y - d[1], z - d[2]], [x + d[0], y + d[1], z + d[2]], R * 0.09, color);
      }
      kit.ball(R * 0.24, BRASS, x, y, z, KIND.steel, 0.25);
    },
    // a round brass gauge with its needle, looking along -x, or along +z or -z
    gauge(x, y, z, R, face, turn) {
      const nx = face === "x" ? -1 : 0,
        nz = face === "x" ? 0 : face === "+z" ? 1 : -1;
      const rot = face === "x" ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0];
      kit.cyl(R, R, 0.07, BRASS, x, y, z, KIND.steel, 0.25, 16, rot);
      kit.cyl(R * 0.8, R * 0.8, 0.02, 0xd8d2bd, x + nx * 0.04, y, z + nz * 0.04, KIND.paint, 0.2, 16, rot);
      const dx = Math.cos(turn) * R * 0.6,
        dy = Math.sin(turn) * R * 0.6;
      const tip = face === "x" ? [x + nx * 0.06, y + dy, z + dx] : [x + dx, y + dy, z + nz * 0.06];
      kit.rod([x + nx * 0.06, y, z + nz * 0.06], tip, R * 0.07, RED);
    },
    cable(points, r, color = 0x14181a) {
      const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
      add(new THREE.TubeGeometry(curve, points.length * 6, r, 5), color, 0.45, KIND.paint, [0, 0, 0]);
    },
    // a fat pipe through `points` with round elbows, flanges at its joints
    pipe(points, r, color, flanges = []) {
      for (let i = 0; i + 1 < points.length; i++)
        kit.rod(points[i], points[i + 1], r, color, KIND.paint, 0.32, 14);
      for (let i = 1; i + 1 < points.length; i++) kit.ball(r * 1.14, color, ...points[i]);
      for (const [x, y, z, axis] of flanges) kit.flange(x, y, z, r, color, axis);
    },
    mesh(material) {
      const geometry = mergeGeometries(parts);
      for (const g of parts) g.dispose();
      for (const g of shapes.values()) g.dispose();
      const m = new THREE.Mesh(geometry, material);
      m.receiveShadow = false;
      return m;
    },
  };
  return kit;
}

// ---- the models -------------------------------------------------------------------------------------------------------------
// What each kind of box in the plan is drawn as, and the machinery in the band (the dressing's `platforms` and `machines`): one
// instanced mesh for each model part. Each place is [x, y, z, w, h, d, turn]: the model fitted to w x h x d (its own frame),
// standing on y, centred, turned about y.
function placements(plan, dress) {
  const by = new Map();
  const put = (name, spec, x, y, z, w, h, d, turn) => {
    if (!by.has(name)) by.set(name, { spec, list: [] });
    by.get(name).list.push([x, y, z, w, h, d, turn]);
  };
  for (const b of plan.platforms) {
    const k = dress.platforms[b.kind];
    if (!k) continue;
    const n = k.tile || 1,
      up = k.stack || 1,
      tw = (b.maxX - b.minX) / n,
      td = (b.maxZ - b.minZ) / n,
      th = b.top / up;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        for (let l = 0; l < up; l++) {
          const turn = (k.turn || 0) + (n > 1 ? ((i + j + l) % 2) * Math.PI : 0),
            quarter = Math.abs(Math.sin(turn)) > 0.5,
            w = tw - (n > 1 ? 0.04 : 0),
            d = td - (n > 1 ? 0.04 : 0);
          put(
            k.model,
            k,
            b.minX + tw * (i + 0.5),
            th * l,
            b.minZ + td * (j + 0.5),
            quarter ? d : w,
            th,
            quarter ? w : d,
            turn,
          );
        }
  }
  for (const [name, spec] of Object.entries(dress.machines))
    for (const [x, z, w, h, d, turn, y = 0] of spec.at) put(name, spec, x, y, z, w, h, d, turn);
  return by;
}
const _p = new THREE.Matrix4(),
  _size = new THREE.Vector3(),
  _mid = new THREE.Vector3();
function buildModels(w, live, U, plan, dress) {
  for (const [name, { spec, list }] of placements(plan, dress)) {
    const t = propTemplate(name),
      parts = [];
    if (t) {
      t.scene.updateMatrixWorld(true);
      t.box.getSize(_size);
      t.box.getCenter(_mid);
      t.scene.traverse((o) => o.isMesh && parts.push(o));
    }
    // (a model that is not in, ?nomodels or a check: a box or a drum in its place)
    const stand = spec.round ? new THREE.CylinderGeometry(0.5, 0.5, 1, 18) : new THREE.BoxGeometry(1, 1, 1);
    stand.translate(0, 0.5, 0);
    for (const part of parts.length ? parts : [null]) {
      const rough = spec.rough ?? 0.36;
      const source = part ? part.material : w.mat(spec.color);
      const mesh = new THREE.InstancedMesh(
        part ? part.geometry : stand,
        modelMaterial(source, U, rough, dress),
        list.length,
      );
      list.forEach(([x, y, z, sx, sy, sz, turn], i) => {
        _p.compose(new THREE.Vector3(x, y, z), _q.setFromAxisAngle(UP, turn), new THREE.Vector3(1, 1, 1));
        if (part) {
          _m.makeScale(
            sx / Math.max(1e-3, _size.x),
            sy / Math.max(1e-3, _size.y),
            sz / Math.max(1e-3, _size.z),
          );
          _m.multiply(new THREE.Matrix4().makeTranslation(-_mid.x, -t.box.min.y, -_mid.z)).multiply(
            part.matrixWorld,
          );
        } else _m.makeScale(sx, sy, sz);
        mesh.setMatrixAt(i, _p.clone().multiply(_m));
      });
      mesh.castShadow = mesh.receiveShadow = false;
      mesh.computeBoundingSphere?.();
      live.add(mesh);
    }
    if (!t) continue;
    stand.dispose();
  }
  // the rubber duck, where nobody expects one
  const duck = dress.duck && propTemplate("duck");
  const float = new THREE.Group();
  float.name = "plant-duck";
  if (duck) {
    duck.scene.updateMatrixWorld(true);
    duck.box.getSize(_size);
    duck.box.getCenter(_mid);
    const k = 0.48 / Math.max(1e-3, _size.y);
    duck.scene.traverse((o) => {
      if (!o.isMesh) return;
      const skin = modelMaterial(o.material, U, 0.22, dress);
      skin.color.setRGB(1.25, 1.35, 1.0);
      skin.emissive.setRGB(0.05, 0.035, 0);
      const m = new THREE.Mesh(o.geometry, skin);
      o.matrixWorld.decompose(m.position, m.quaternion, m.scale);
      const holder = new THREE.Group();
      holder.add(m);
      holder.scale.setScalar(k);
      holder.position.set(-_mid.x * k, -duck.box.min.y * k, -_mid.z * k);
      float.add(holder);
    });
  }
  if (dress.duck) float.position.set(dress.duck[0], 0, dress.duck[1]);
  live.add(float);
  return float;
}

// ---- the flood ----------------------------------------------------------------------------------------------------------------
const FLOOD_HEAD = `
uniform float uFloodK, uJet;
uniform vec4 uDry;`;
const vec = (x, y) => `vec2(${x.toFixed(2)}, ${y.toFixed(2)})`;
// The flood's own picture, in place of the pools' fine ripples (in this dim, shallow room their grain read as wet gravel, 26
// December 2026): a clear toy water drawn with a few big soft shapes. Deep teal; broad swells with a lit crescent on each; a few
// lines of the caustics' web; lighter in a halo round whatever stands in it, with a solid white rim there and a ripple leaving it;
// the lamps drawn down it in long soft streaks; rings and foam where the tank's jet lands; the dry floor left dry. Nothing fine:
// every picture is read at a soft level.
function floodDress(boxes, drums, lamps, plan, dress, own) {
  const C = dress.flood,
    rgb = (c) => `vec3(${c.join(", ")})`,
    SPRAY = plan.spray || { x: 99, z: 99 }; // (none in a room with nothing bursting: uJet stays 0)
  const box = boxes
    .map(([x0, x1, z0, z1]) => `d = min(d, floodBox(p, ${vec(x0, z0)}, ${vec(x1, z1)}));`)
    .concat(drums.map(([x, z, radius]) => `d = min(d, length(p - ${vec(x, z)}) - ${radius.toFixed(2)});`))
    .join("\n  ");
  const lamp = lamps
    .map(
      ([x, y, z, r, g, b]) =>
        `glow += vec3(${r}, ${g}, ${b}) * floodLamp(vec3(${(x + LEAK_BASE.x).toFixed(2)}, ${y.toFixed(2)}, ${(z + LEAK_BASE.z).toFixed(2)}), lampWob);`,
    )
    .join("\n  ");
  // (a room's own long soft reflections: [x, y, z, r, g, b, how narrow, how short], 2 January 2027)
  const streak = (C.streaks || [])
    .map(
      ([x, y, z, r, g, b, narrow, short]) =>
        `glow += vec3(${r}, ${g}, ${b}) * floodStreak(vec3(${(x + LEAK_BASE.x).toFixed(2)}, ${y.toFixed(2)}, ${(z + LEAK_BASE.z).toFixed(2)}), lampWob, vec2(${narrow.toFixed(1)}, ${short.toFixed(1)}));`,
    )
    .join("\n  ");
  const streakMaker = C.streaks
    ? `
float floodStreak(vec3 at, vec2 wob, vec2 shape) {
  vec3 ray = normalize(vWorld - cameraPosition);
  vec3 d = normalize(vec3(at.x, 2.0 * vWorld.y - at.y, at.z) - cameraPosition) - ray;
  vec2 off = vec2(length(d.xz - ray.xz * dot(d.xz, ray.xz) / max(dot(ray.xz, ray.xz), 1e-4)), d.y) + wob;
  return exp(-dot(off * off, shape));
}`
    : "";
  return `
// (metres to a box's side, below zero inside it)
float floodBox(vec2 p, vec2 from, vec2 to) {
  vec2 q = max(from - p, p - to);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
${own?.head || ""}
float floodLamp(vec3 at, vec2 wob) {
  vec3 m = vec3(at.x, 2.0 * vWorld.y - at.y, at.z);
  vec3 ray = normalize(vWorld - cameraPosition);
  vec3 to = normalize(m - cameraPosition);
  vec3 d = to - ray;
  // (stretched toward the eye into a long streak, bent by the swells)
  vec2 off = vec2(length(d.xz - ray.xz * dot(d.xz, ray.xz) / max(dot(ray.xz, ray.xz), 1e-4)), d.y) + wob;
  return exp(-(off.x * off.x * 600.0 + off.y * off.y * 45.0));
}${streakMaker}
void waterDress(inout vec3 col, inout float foam, inout float alpha, float down, float edge) {
  vec2 p = vLocal;
  if (p.x < uDry.x && p.y < uDry.y) discard;
  float t = uTime;
  float d = min(min(${VIS.maxX.toFixed(2)} - p.x, p.y - (${VIS.minZ.toFixed(2)})), ${VIS.maxZ.toFixed(2)} - p.y);
  ${box}
  d = min(d, length(max(p - uDry.xy, 0.0)));
  // two broad swells drifting across each other, their height and their lean from the slopes' picture, read soft
  vec2 s1 = textureLod(tSurface, p / 6.4 + vec2(0.017, 0.009) * t, 2.6).rg - 0.5;
  vec2 s2 = textureLod(tSurface, mat2(0.6, 0.8, -0.8, 0.6) * p / 4.3 - vec2(0.021, -0.012) * t, 2.6).rg - 0.5;
  float h = s1.x + s2.y;
  vec2 lean = s1 + s2;
  // the wobble every drawn line shares
  float wob = 0.022 * sin(p.x * 4.1 + t * 1.9) * sin(p.y * 3.7 - t * 1.5) + 0.05 * (s2.x + s1.y);
  col = toLinear(${rgb(C.base)});
  col = mix(col, toLinear(${rgb(C.low)}), smoothstep(0.0, 0.3, -h));
  col = mix(col, toLinear(${rgb(C.high)}), smoothstep(0.02, 0.32, h));
  // shallower-looking round what stands in it, so that each dry spot sits in its own pale ring
  float near = 1.0 - smoothstep(0.05, 0.75, max(d, 0.0) + wob);
  col = mix(col, toLinear(${rgb(C.near)}), near * 0.7);
  // the lit crescent along each swell's shoulder
  float cres = 1.0 - smoothstep(0.008, 0.035, abs(h - 0.25));
  col = mix(col, toLinear(${rgb(C.crescent)}), cres * 0.55);
  // a few lines of the web of light, gathered in patches
  vec2 bend = lean * 0.2;
  float web = textureLod(tCaustic, p / 5.0 + bend + vec2(0.014, 0.01) * t, 1.0).g;
  float patches = smoothstep(-0.12, 0.2, textureLod(tSurface, p / 11.0 - 0.006 * t, 4.0).r - 0.5 + s2.x * 0.4);
  col += toLinear(${rgb(C.web)}) * smoothstep(0.3, 0.75, web) * (0.03 + 0.34 * patches + 0.16 * near);
  // the room, faintly and soft, more the flatter the eye looks along it
  vec3 V = normalize(cameraPosition - vWorld);
  if (uHasProbe > 0.5) {
    vec3 R = reflect(-V, normalize(vec3(lean.x * 0.5, 1.0, lean.y * 0.5)));
    col += min(textureCube(tProbe, R, 3.0).rgb, vec3(1.0)) * (0.03 + 0.4 * pow(1.0 - max(V.y, 0.0), 3.0));
  }
  // the lamps
  vec2 lampWob = lean * vec2(0.05, 0.085);
  vec3 glow = vec3(0.0);
  ${lamp}
  col += glow * (0.22 + 0.26 * smoothstep(-0.06, 0.14, h));${
    streak
      ? `
  glow = vec3(0.0);
  ${streak}
  col += glow * (0.45 + 0.55 * smoothstep(-0.12, 0.16, h + 0.6 * wob));`
      : ""
  }
  // rings spreading from drips and whatever falls in (the water's own field of them), drawn as light and shade
  float froth = 0.0;
  if (uHasRipple > 0.5) {
    vec3 ring = texture2D(tRipple, (p - uRect.xy) / uRect.zw).rgb;
    col = mix(col, toLinear(${rgb(C.ring)}), smoothstep(0.004, 0.022, ring.r) * 0.6);
    col *= 1.0 - 0.3 * smoothstep(0.004, 0.022, -ring.r);
    froth = smoothstep(0.12, 0.5, ring.b) * 0.7;
  }
  // the clean rim of foam, and a ripple that leaves it and fades
  float e = d + wob;
  // (foam, not a drawn border: its width wanders from a little to a hand's, with a few gaps, and it shifts; a band, never a slab
  // of white under a tank on its legs or between a pallet's slats)
  vec2 lap = textureLod(tSurface, p / 2.6 + vec2(0.031, -0.022) * t, 1.0).rg - 0.5;
  float reach = 0.045 + lap.x * 0.14;
  float rim = (1.0 - smoothstep(reach - 0.012, reach + 0.018, e)) * smoothstep(-0.11, -0.06, e);
  froth = max(froth, rim * smoothstep(-0.2, -0.08, lap.y));
  float go = fract(t * 0.42 + (s1.x + s1.y) * 0.6);
  froth = max(froth, (1.0 - smoothstep(0.01, 0.028, abs(e - 0.1 - go * 0.24 + lap.x * 0.1))) * (1.0 - go) * 0.75);
  // where the jet lands: a boil of foam, and rings running out from it
  if (uJet > 0.5) {
    float r = length(p - ${vec(SPRAY.x, SPRAY.z)}) + wob * 1.6;
    froth = max(froth, 1.0 - smoothstep(0.24, 0.5, r + 0.09 * sin(t * 11.0 + p.x * 9.0) * sin(t * 9.0 + p.y * 8.0)));
    for (int i = 0; i < 3; i++) {
      float f = fract(t * 0.75 + float(i) / 3.0);
      froth = max(froth, (1.0 - smoothstep(0.02, 0.06, abs(r - 0.4 - f * 1.3))) * (1.0 - f));
    }
  }
  ${own?.body || ""}
  foam = froth;
  alpha = ${C.alpha.toFixed(3)} * uFloodK;${
    C.veil
      ? `
  // (thicker the farther it is looked through, so the floor's pattern softens toward the far wall)
  alpha = mix(alpha, ${C.veil.toFixed(3)} * uFloodK, smoothstep(5.0, 14.0, length(cameraPosition - vWorld)));`
      : ""
  }
}`;
}
function buildFlood(w, live, probe, U, plan, dress) {
  const x0 = SHELL.nearX,
    x1 = VIS.maxX,
    z0 = VIS.minZ,
    z1 = VIS.maxZ,
    machines = dress.machines,
    DRY = plan.dry;
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  geo.rotateX(-Math.PI / 2);
  geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const boxes = [
    ...plan.platforms
      .filter((b) => ["island", "plinth", "pallet", "pallets", "crate"].includes(b.kind))
      .map((b) => [b.minX, b.maxX, b.minZ, b.maxZ]),
    // (the boilers and the crates of the band stand square in it, as wide as their models)
    ...["leak-boiler", "leak-crate", "leak-pump"].flatMap((name) =>
      (machines[name]?.at || [])
        .filter((m) => !m[6])
        .map(([x, z, wide, , deep, turn]) => {
          const c = Math.abs(Math.cos(turn)),
            n = Math.abs(Math.sin(turn)),
            hx = (c * wide + n * deep) * 0.47,
            hz = (n * wide + c * deep) * 0.47;
          return [x - hx, x + hx, z - hz, z + hz];
        }),
    ),
    ...dress.posts.map(([x, z]) => [x - 0.14, x + 0.14, z - 0.14, z + 0.14]),
  ];
  const lamps = dress.flood.lamps
    ? dress.flood.lamps(plan)
    : [
        ...dress.wallLamps.filter((_, i) => i !== 1).map(([x, y, z]) => [x, y, z, 1.0, 0.55, 0.16]),
        [...benchBulb(plan.bench), 1.0, 0.6, 0.2],
        [...beaconAt(plan.tank), 1.0, 0.04, 0.02],
      ];
  const uniforms = {
    uFloodK: { value: 1 },
    uJet: { value: 1 },
    uDry: { value: new THREE.Vector4(DRY.maxX, DRY.maxZ, 0, 0) },
    ...probe,
  };
  // (the tanks and the barrels are round: [x, z, radius])
  const drums = [
    ...(machines["leak-tank"]?.at || []).map(([x, z, wide]) => [x, z, wide * 0.49]),
    ...(machines["leak-barrel"]?.at || []).map(([x, z, wide]) => [x, z, wide * 0.45]),
  ];
  const F = dress.flood;
  const own = F.glsl?.(U);
  Object.assign(uniforms, own?.uniforms);
  const water = createWater(w, geo, F.look, {
    uniforms,
    fragmentHead: FLOOD_HEAD,
    dress: floodDress(boxes, drums, lamps, plan, dress, own),
    rect: [x0, z0, x1 - x0, z1 - z0],
    shallow: F.shallow,
    deep: F.deep,
    sky: F.sky,
    glint: F.glint,
    bed: SUNK,
    level: WATER_Y,
  });
  water.name = "plant-flood";
  water.position.y = WATER_Y;
  water.material.depthWrite = false; // (the coach's ring on the flood shows through it)
  live.add(water);
  return water;
}

// ---- drips, steam, the lamps' halos -----------------------------------------------------------------------------------------
// One cloud of points for everything soft in the air: `kind` 0 a halo that stays, 1 a puff of steam rising, 2 a drop falling.
const AIR_VERTEX = `
uniform float uTime, uPx, uRed;
attribute vec4 what; // kind, size in metres, phase, height it travels
attribute vec3 tint;
varying vec4 vTint;
varying float vKind;
void main() {
  vec3 p = position;
  float k = what.x, a = 1.0, size = what.y;
  vKind = k;
  if (k > 1.5) {
    float t = fract(uTime * 0.55 + what.z);
    float fall = min(t / 0.6, 1.0);
    p.y -= what.w * fall * fall;
    a = step(t, 0.6) * 0.85;
  } else if (k > 0.5) {
    float t = fract(uTime * 0.16 + what.z);
    p.y += t * what.w;
    p.x += sin(t * 5.0 + what.z * 20.0) * 0.18;
    p.z += cos(t * 4.0 + what.z * 31.0) * 0.14;
    size *= 0.5 + t;
    if (what.w < 0.6) t = fract(uTime * 1.3 + what.z);
    a = sin(t * 3.14159) * (what.w < 0.6 ? 0.7 : 0.17);
    if (what.w < 0.6) p.y += t * 0.3;
  } else if (what.z > 0.5) a = uRed;
  vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = size * uPx / max(-mv.z, 0.3);
  vTint = vec4(tint, a);
}`;
const AIR_FRAGMENT = `
varying vec4 vTint;
varying float vKind;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d) * 2.0;
  float a;
  if (vKind > 1.5) a = 1.0 - smoothstep(0.5, 1.0, length(d * vec2(3.2, 1.3)) * 2.0);
  else if (vKind > 0.5) a = pow(max(1.0 - r, 0.0), 1.5);
  else a = pow(max(1.0 - r, 0.0), 2.6) * 0.55;
  gl_FragColor = vec4(vTint.rgb, a * vTint.a);
}`;
function buildAir(live, plan, dress) {
  const CRACK = plan.crack,
    SPRAY = plan.spray,
    puffs = dress.puffs(plan);
  const points = [];
  const add = (x, y, z, kind, size, phase, travel, r, g, b) =>
    points.push([x, y, z, kind, size, phase, travel, r, g, b]);
  if (dress.halos)
    for (const [x, y, z, size, r, g, b] of dress.halos(plan)) add(x, y, z, 0, size, 0, 0, r, g, b);
  else {
    for (const [x, y, z] of dress.wallLamps)
      add(x - (x > 19 ? 0.15 : 0), y, z - (x > 19 ? 0 : Math.sign(z) * 0.2), 0, 1.5, 0, 0, 1, 0.62, 0.22);
    add(...benchBulb(plan.bench), 0, 0.9, 0, 0, 1, 0.66, 0.26);
  }
  if (dress.beacon !== null) {
    add(...beaconAt(plan.tank), 0, 2.6, 1, 0, 1, 0.1, 0.05);
    add(CRACK.x - 0.12, 2.5, CRACK.z - 0.1, 0, 0.8, 1, 0, 1, 0.22, 0.05); // (the crack glows as it bursts: the job to do)
  }
  if (dress.door.halo !== null)
    add(UPPER_DOOR.x, LANDING.top + 2.5, ROOM.minZ + 0.25, 0, 1.0, 0, 0, 0.35, 1, 0.45);
  for (let i = 0; i < 40; i++) {
    const s = (i * 0.6180339) % 1,
      s2 = (i * 0.4142135) % 1;
    const [cx, cz, y] = puffs[i % puffs.length];
    add(cx + (s - 0.5) * 0.7, y, cz + (s2 - 0.5) * 0.7, 1, 0.8 + s * 0.5, s2, 1.3, 0.62, 0.72, 0.8);
  }
  for (let i = 0; SPRAY && i < 26; i++) {
    const a = i * 2.399,
      r = 0.05 + 0.4 * Math.sqrt(i / 26),
      s = (i * 0.618) % 1;
    add(
      SPRAY.x + Math.cos(a) * r,
      0.08,
      SPRAY.z + Math.sin(a) * r,
      1,
      i % 3 ? 0.36 : 1.05,
      s,
      0.5,
      0.74,
      0.82,
      0.83,
    );
  }
  dress.drips.forEach(([x, y, z], i) => add(x, y, z, 2, 0.11, (i * 0.37) % 1, y - 0.08, 0.7, 0.92, 1));
  const geo = new THREE.BufferGeometry();
  const col = (from, n) =>
    new THREE.BufferAttribute(new Float32Array(points.flatMap((p) => p.slice(from, from + n))), n);
  geo.setAttribute("position", col(0, 3));
  geo.setAttribute("what", col(3, 4));
  geo.setAttribute("tint", col(7, 3));
  const u = { uTime: { value: 0 }, uPx: { value: 900 }, uRed: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: AIR_VERTEX,
    fragmentShader: AIR_FRAGMENT,
    transparent: true,
    depthWrite: false,
  });
  const cloud = new THREE.Points(geo, material);
  cloud.frustumCulled = false;
  cloud.renderOrder = 6;
  live.add(cloud);
  return u;
}
// The shaft of light from the door at the top of the stairs: three soft sheets slanting down.
function buildShaft(live, tint = [0.62, 0.78, 1.0]) {
  const pos = [],
    uv = [];
  const top = LANDING.top + 2.3;
  for (const [dx, spread] of [
    [0, 1],
    [0.3, 0.7],
    [-0.25, 0.55],
  ]) {
    const a = [0.75 + dx, top, -7.85],
      b = [1.55 + dx, top, -7.85],
      c = [3.6 + dx + spread, 0.05, -5.6 + spread],
      d = [1.6 + dx - spread * 0.3, 0.05, -5.9 + spread * 0.4];
    for (const [p, t] of [
      [a, [0, 1]],
      [d, [0, 0]],
      [c, [1, 0]],
      [a, [0, 1]],
      [c, [1, 0]],
      [b, [1, 1]],
    ]) {
      pos.push(...p);
      uv.push(...t);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const m = new THREE.ShaderMaterial({
    vertexShader:
      "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vUv;
void main() {
  float a = smoothstep(0.0, 0.35, vUv.x) * smoothstep(0.0, 0.35, 1.0 - vUv.x) * smoothstep(0.0, 0.45, vUv.y);
  gl_FragColor = vec4(${tint.map((v) => v.toFixed(2)).join(", ")}, a * 0.13);
}`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const shaft = new THREE.Mesh(geo, m);
  shaft.renderOrder = 7;
  live.add(shaft);
}

// The room, dressed: `room` stands at the plan's place, `live` is its child that is never merged.
export function buildPlantArt(w, room, live, plan) {
  const dress = DRESSINGS[plan.id],
    U = plantUniforms(w, plan, dress);
  const kit = makeKit(dress.colours.machine);
  const ctx = {
    w,
    kit,
    plan,
    dress,
    U,
    live,
    room,
    tank: plan.tank,
    lit: (material, key) => litMaterial(material, U, dress, key),
  };
  for (const part of ["shell", "stands", "rails", "poles", "pipes", "lamps", "clutter", "extra"])
    dress[part]?.(ctx);
  // a kerb along the open side, so the floor does not end in a knife edge
  kit.box(
    0.3,
    0.4,
    VIS.maxZ - VIS.minZ,
    dress.colours.edge,
    SHELL.nearX + 0.15,
    0.1,
    (VIS.minZ + VIS.maxZ) / 2,
    0.05,
    KIND.concrete,
  );
  const still = kit.mesh(kitMaterial(U, dress));
  still.name = "plant-kit";
  live.add(still);
  // the floor under the flood, which comes up to where the coach stands as the water drains
  let floor = dress.bed?.(ctx);
  if (!floor) {
    const low = makeKit(dress.colours.machine);
    const bed = new THREE.PlaneGeometry(VIS.maxX - SHELL.nearX, VIS.maxZ - VIS.minZ);
    bed.rotateX(-Math.PI / 2);
    low.add(bed, dress.colours.bed, 0.6, KIND.concrete, [
      (SHELL.nearX + VIS.maxX) / 2,
      0,
      (VIS.minZ + VIS.maxZ) / 2,
    ]);
    bed.dispose();
    floor = low.mesh(still.material);
  }
  floor.name = "plant-floor";
  floor.position.y = SUNK;
  live.add(floor);
  const duck = buildModels(w, live, U, plan, dress);
  const probe = {
    tProbe: { value: null },
    uHasProbe: { value: 0 },
    uProbePos: { value: new THREE.Vector3(LEAK_BASE.x + 8, 1.4, LEAK_BASE.z) },
    uProbeMin: { value: new THREE.Vector3(LEAK_BASE.x + SHELL.nearX, -0.3, LEAK_BASE.z + VIS.minZ) },
    uProbeMax: { value: new THREE.Vector3(LEAK_BASE.x + VIS.maxX, SHELL.tall, LEAK_BASE.z + VIS.maxZ) },
  };
  const flood = dress.flood ? buildFlood(w, live, probe, U, plan, dress) : null;
  const air = buildAir(live, plan, dress);
  buildShaft(live, dress.shaft);
  // the beacon's dome
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xff2a1a }),
  );
  const at = beaconAt(plan.tank);
  beacon.position.set(at[0], 3.12, at[2]);
  if (dress.beacon !== null) live.add(beacon);
  return {
    plan,
    dress,
    U,
    floor,
    flood,
    air,
    beacon,
    duck,
    drip: 0,
    capture: (world, again = false) => capture(world, room, flood, probe, U, again),
  };
}

// The flood's mirror: the room seen once from its middle, at the shift's warm-up (with the room shown for it), kept and freed with
// the venue. None at Low: the water then mirrors its plain sky.
function capture(w, room, flood, probe, U, again) {
  const size = w.picture?.settings().probe;
  if (!size || (probe.tProbe.value && !again) || !w.renderer) return;
  const target = new THREE.WebGLCubeRenderTarget(128, {
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const camera = new THREE.CubeCamera(0.2, 40, target);
  camera.position.copy(probe.uProbePos.value);
  const owner = room.parent,
    was = [owner.visible, flood?.visible];
  owner.visible = true;
  if (flood) flood.visible = false;
  owner.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  camera.update(w.renderer, w.scene);
  owner.visible = was[0];
  if (flood) flood.visible = was[1];
  probe.tProbe.value = target.texture;
  probe.uHasProbe.value = 1;
  U.tPlantProbe.value = target.texture;
  U.uPlantHasProbe.value = 1;
  w.waterTargets?.push(target);
}

const RED_ON = new THREE.Color(5, 0.25, 0.1),
  RED_OFF = new THREE.Color(0.35, 0.02, 0.01);
// Every frame a coach is down there: the flood's level and its rings, the coaches' shadows, the beacon, the duck. Nothing made.
export function syncPlantArt(w, art, sim, time, leaking, flood) {
  const U = art.U,
    drips = art.dress.drips,
    SPRAY = art.plan.spray;
  U.uPlantTime.value = time;
  U.uPlantFlood.value = flood;
  const calm = !!w.reducedMotion?.matches;
  const red =
    leaking && art.dress.beacon !== null ? (calm ? 0.8 : 0.45 + 0.55 * Math.max(0, Math.sin(time * 4.5))) : 0;
  U.uPlantRed.value = red;
  art.air.uRed.value = red;
  art.air.uTime.value = time;
  art.air.uPx.value = w.renderer ? (w.renderer.domElement.height / 2) * 2.14 : 900; // (1 / tan(25°), the plant camera's)
  art.beacon.material.color.copy(RED_OFF).lerp(RED_ON, red);
  const coaches = U.uPlantCoach.value;
  for (let i = 0; i < coaches.length; i++) {
    const c = sim.coaches[i];
    if (c && c.below) coaches[i].set(c.x, c.z, (c.ground || 0) + (c.y || 0), 1);
    else coaches[i].w = 0;
  }
  const water = art.flood;
  if (!water) {
    art.floor.position.y = 0;
    art.dress.sync?.(w, art, sim, time, leaking, flood);
    return;
  }
  art.floor.position.y = SUNK * flood - 0.002;
  water.visible = flood > 0.02;
  water.position.y = WATER_Y * flood + SUNK * 0.15 * (1 - flood);
  water.material.uniforms.uFloodK.value = Math.min(1, flood * 1.4);
  water.material.uniforms.uTime.value = time;
  water.material.uniforms.uJet.value = leaking && SPRAY ? 1 : 0;
  const duck = art.duck;
  duck.position.y =
    Math.max(art.floor.position.y, water.position.y - 0.1) + (calm ? 0 : Math.sin(time * 1.9) * 0.018);
  duck.rotation.y = -2.3 + Math.sin(time * 0.37) * 0.5;
  duck.rotation.z = calm ? 0 : Math.sin(time * 1.3) * 0.06;
  art.dress.sync?.(w, art, sim, time, leaking, flood);
  // rings: where the drops land, round the duck, and where the jet comes down
  const ripples = water.userData.ripples;
  if (!ripples || !water.visible) return;
  const rect = water.material.uniforms.uRect.value;
  const push = (x, z, r, h, foam) => ripples.push(x - rect.x, z - rect.y, r, h, foam);
  const beat = Math.floor(time * 3);
  if (beat !== art.drip) {
    art.drip = beat;
    const d = drips[beat % drips.length];
    if (d) push(d[0], d[2], 0.2, -0.06, 0.1);
    if (art.dress.duck) push(duck.position.x, duck.position.z, 0.3, -0.008, 0);
    if (leaking && SPRAY)
      push(SPRAY.x + ((beat * 0.37) % 0.6) - 0.3, SPRAY.z + ((beat * 0.61) % 0.6) - 0.3, 0.45, -0.07, 0.8);
  }
}
