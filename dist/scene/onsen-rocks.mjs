// The Hot Springs' rocks (the art pass, 26 December 2026): the model's flat-sided lumps taken out as it loads, each one's place
// and size read off it, and a handful of good rocks put there instead: rounded basalt boulders with a pillow of snow, bare wet
// ones, flat stones set into the paving round the water, rounded slabs for the steps; one BatchedMesh. Where a spring's rim had
// no stones, a low ring of flat ones is laid, their tops barely above the paving (guests and the coach step over them). Where
// everything stands is the model's (and so the game's plan's: onsen-plan.mjs BOULDERS, the steps); nothing here is walked into.
import { THREE } from "./kit.mjs";
import { SPRINGS, ONSEN, springPoint, springLocal } from "../onsen-plan.mjs";

// ---- the shapes: each of radius about 1, its middle at the origin -----------------------------------------------------------
const bump = (x, y, z, s) =>
  Math.sin(x * 2.3 + s) * Math.cos(z * 2.1 + s * 1.7) * 0.5 +
  Math.sin(y * 2.9 + s * 2.3) * 0.3 +
  Math.sin((x + z) * 4.1 + s) * 0.2;
const smooth = (a, b, v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// A rock of `detail` (icosphere: 1 is 80 triangles, 2 is 180, 3 is 320, 4 is 500). `snow` 0 to 1: how far down the pillow comes;
// `flat` squares its top off (a stone to sit or step on).
export function rockShape(seed, { detail = 3, snow = 0, flat = 0, rough = 0.16 } = {}) {
  const g = new THREE.IcosahedronGeometry(1, detail).deleteAttribute("uv"),
    p = g.attributes.position,
    // (the icosphere comes unshared: welded by place, so the normals run smooth over it)
    keys = new Map(),
    at = [],
    index = [];
  for (let i = 0; i < p.count; i++) {
    const key = p.getX(i).toFixed(4) + "," + p.getY(i).toFixed(4) + "," + p.getZ(i).toFixed(4);
    if (!keys.has(key)) {
      keys.set(key, at.length);
      at.push([p.getX(i), p.getY(i), p.getZ(i)]);
    }
    index.push(keys.get(key));
  }
  const colour = [],
    white = [];
  for (const v of at) {
    const [x, y, z] = v;
    let k = 1 + rough * bump(x, y, z, seed);
    // (a few broad facets, as a river leaves them)
    const face = [Math.sin(seed * 3.1), 0.35, Math.cos(seed * 3.1)];
    const d = (x * face[0] + y * face[1] + z * face[2]) / Math.hypot(...face);
    if (d > 0.72) k *= 1 - (d - 0.72) * 0.55;
    let px = x * k,
      py = y * k,
      pz = z * k;
    if (py < -0.45) py = -0.45 + (py + 0.45) * 0.25;
    if (flat && py > 0.42) py = 0.42 + (py - 0.42) * (1 - flat);
    // the snow: a pillow that follows the shape, proud of it, ending in a rounded lip
    const line = 0.78 - snow * 0.42 + 0.14 * Math.sin(x * 3.7 + seed) * Math.cos(z * 3.3 + seed),
      s = snow ? smooth(line - 0.07, line + 0.05, y) : 0;
    if (s > 0) {
      // (proudest just above its edge: a rounded lip overhanging the stone)
      const out =
        s * (0.1 + 0.09 * (1 - smooth(line + 0.05, line + 0.3, y))) + 0.08 * smooth(line + 0.2, 0.98, y);
      px += x * out;
      py += 0.1 * s + 0.1 * smooth(line + 0.05, 0.98, y) + y * out * 0.3;
      pz += z * out;
    }
    v[0] = px;
    v[1] = py;
    v[2] = pz;
    white.push(s);
    // (basalt: dark, a little mottled, darker low down)
    const m = 0.85 + 0.3 * bump(x * 2.1, y * 2.1, z * 2.1, seed + 4) + 0.2 * smooth(-0.4, 0.8, y);
    colour.push(0.135 * m, 0.14 * m, 0.155 * m);
  }
  const out = new THREE.BufferGeometry();
  out.setIndex(index);
  out.setAttribute("position", new THREE.Float32BufferAttribute(at.flat(), 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  out.setAttribute("aSnow", new THREE.Float32BufferAttribute(white, 1));
  out.computeVertexNormals();
  out.computeBoundingBox();
  g.dispose();
  return out;
}

const SHAPES = () => ({
  snowy: [
    rockShape(1.3, { detail: 4, snow: 0.6 }),
    rockShape(4.1, { detail: 4, snow: 0.8 }),
    rockShape(7.7, { detail: 4, snow: 0.45 }),
  ],
  bare: [rockShape(2.2, { detail: 4 }), rockShape(9.4, { detail: 4, rough: 0.2 })],
  flat: [
    rockShape(3.3, { detail: 2, flat: 0.85, rough: 0.1 }),
    rockShape(5.9, { detail: 2, flat: 0.8, rough: 0.13 }),
  ],
  cap: [rockShape(6.5, { detail: 4, flat: 0.5, snow: 0.45, rough: 0.1 })],
  slab: [rockShape(8.8, { flat: 0.93, rough: 0.06 })],
});

// ---- what the model has: each rock's box, taken out of it -------------------------------------------------------------------
// Every separate lump with rock in it and small enough to be a rock (not a basin) that shows above the floor: its triangles of
// rock and of the snow on it collapse to nothing. Kept on the model: the shapes are shared by every visit.
export function takeRocks(root) {
  root.updateMatrixWorld(true);
  const meshes = [];
  root.traverse((o) => {
    if (o.isMesh && /tile_(rock|snow)/.test(o.material?.name || "") && o.geometry.index) meshes.push(o);
  });
  if (!meshes.length) return [];
  if (meshes[0].geometry.userData.rocks) return meshes[0].geometry.userData.rocks;
  const ids = new Map(),
    parent = [],
    find = (a) => {
      while (parent[a] !== a) a = parent[a] = parent[parent[a]];
      return a;
    },
    join = (a, b) => (parent[find(a)] = find(b)),
    v = new THREE.Vector3(),
    of = meshes.map((o) => {
      const p = o.geometry.attributes.position,
        own = new Int32Array(p.count);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
        const key = v.x.toFixed(2) + "," + v.y.toFixed(2) + "," + v.z.toFixed(2);
        let id = ids.get(key);
        if (id === undefined) {
          id = parent.length;
          parent.push(id);
          ids.set(key, id);
        }
        own[i] = id;
      }
      const ix = o.geometry.index.array;
      for (let t = 0; t < ix.length; t += 3) {
        join(own[ix[t]], own[ix[t + 1]]);
        join(own[ix[t]], own[ix[t + 2]]);
      }
      return own;
    });
  const lumps = new Map();
  meshes.forEach((o, m) => {
    const p = o.geometry.attributes.position,
      ix = o.geometry.index.array,
      rock = /tile_rock/.test(o.material.name);
    for (let t = 0; t < ix.length; t += 3) {
      const id = find(of[m][ix[t]]);
      let l = lumps.get(id);
      if (!l) lumps.set(id, (l = { box: new THREE.Box3(), rock: 0, snow: 0 }));
      l[rock ? "rock" : "snow"]++;
      for (let k = 0; k < 3; k++)
        l.box.expandByPoint(v.fromBufferAttribute(p, ix[t + k]).applyMatrix4(o.matrixWorld));
    }
  });
  const taken = new Set(),
    rocks = [];
  for (const [id, l] of lumps) {
    const size = l.box.getSize(new THREE.Vector3()),
      mid = l.box.getCenter(new THREE.Vector3());
    if (!l.rock || l.rock + l.snow < 20 || size.x > 4 || size.z > 4 || l.box.max.y < -0.2) continue;
    taken.add(id);
    rocks.push({
      x: mid.x,
      z: mid.z,
      top: l.box.max.y,
      bottom: l.box.min.y,
      sx: size.x,
      sz: size.z,
      snowy: l.snow > l.rock * 0.12,
    });
  }
  meshes.forEach((o, m) => {
    const ix = o.geometry.index.array;
    for (let t = 0; t < ix.length; t += 3) if (taken.has(find(of[m][ix[t]]))) ix[t + 1] = ix[t + 2] = ix[t];
    o.geometry.index.needsUpdate = true;
  });
  meshes[0].geometry.userData.rocks = rocks;
  return rocks;
}

// Where a rim has no stones of its own: low flat ones laid round it, set into the paving (their tops 3 to 4 cm proud).
export function rimFill(rocks) {
  const out = [];
  for (const s of SPRINGS) {
    const near = rocks.filter((r) => {
      const l = springLocal(s, r.x, r.z);
      return l.inside < 0.1 && l.inside > -0.75;
    });
    const step = 0.56 / s.r;
    for (let th = 0, k = 0; th < Math.PI * 2 - step * 0.5; th += step, k++) {
      if (Math.abs(Math.atan2(Math.sin(th - s.entry), Math.cos(th - s.entry))) < 0.3) continue;
      const at = springPoint(s, th, 1 + (0.2 + 0.05 * (k % 3)) / s.r);
      if (near.some((r) => Math.hypot(r.x - at.x, r.z - at.z) < 0.38)) continue;
      const w = 0.52 + 0.12 * ((k * 7 + s.id) % 4) * 0.5;
      out.push({ x: at.x, z: at.z, top: 0.035 + 0.005 * (k % 3), sx: w, sz: w * 0.82, set: true, turn: -th });
    }
  }
  return out;
}

// ---- put them ---------------------------------------------------------------------------------------------------------------
function material(w, lamps, detail) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
  m.name = "onsen:rocks";
  const lit = !!lamps?.lampCount.value;
  m.onBeforeCompile = (shader) => {
    if (detail) shader.uniforms.uGrain = { value: detail };
    if (lit)
      Object.assign(shader.uniforms, {
        uLamps: lamps.lamps,
        uLampCount: lamps.lampCount,
        uLampColor: lamps.lampColor,
        uNight: lamps.night,
      });
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aSnow;\nvarying float vSnow;\nvarying vec3 vRock;\nvarying vec3 vSide;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vSnow = aSnow;
        vec4 at_ = vec4(transformed, 1.0);
        #ifdef USE_BATCHING
        at_ = batchingMatrix * at_;
        #endif
        vRock = at_.xyz;
        // (which way the stone faces here, smooth over its facets: how much of each side's grain it takes)
        vec3 side_ = objectNormal;
        #ifdef USE_BATCHING
        mat3 b_ = mat3(batchingMatrix);
        side_ = b_ * (side_ / vec3(dot(b_[0], b_[0]), dot(b_[1], b_[1]), dot(b_[2], b_[2])));
        #endif
        vSide = side_;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying float vSnow;
        varying vec3 vRock;
        varying vec3 vSide;
        ${detail ? "uniform sampler2D uGrain;" : ""}
        ${lit ? "uniform vec4 uLamps[24];\nuniform int uLampCount;\nuniform vec3 uLampColor;\nuniform float uNight;" : ""}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float snow_ = smoothstep(0.42, 0.62, vSnow);
        ${
          detail
            ? `// (from three sides, as the surface library lays it: from two it smeared along the flanks, 26 December 2026)
        vec3 from_ = pow(abs(normalize(vSide)), vec3(4.0));
        from_ /= from_.x + from_.y + from_.z;
        float grain_ = texture2D(uGrain, vRock.zy * 0.8).g * from_.x
          + texture2D(uGrain, vRock.xz * 0.8).g * from_.y
          + texture2D(uGrain, vRock.xy * 0.8).g * from_.z;
        diffuseColor.rgb *= clamp(pow(grain_ / 0.112, 1.3), 0.45, 2.0);`
            : ""
        }
        // (wet where the water and the meltwater lie: a dark line at the foot)
        float wet_ = (1.0 - smoothstep(0.02, 0.1, vRock.y)) * (1.0 - snow_);
        diffuseColor.rgb *= 1.0 - 0.45 * wet_;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.85, 0.93), snow_);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(0.62, 0.16, wet_), 0.9, snow_);`,
      )
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        // (the snow's shaded side is blue: the sky's own light in it)
        #if NUM_DIR_LIGHTS > 0
        float away_ = 1.0 - smoothstep(-0.25, 0.65, dot(normal, directionalLights[0].direction));
        totalEmissiveRadiance += vec3(0.02, 0.06, 0.16) * away_ * snow_;
        #endif
        ${
          lit
            ? `if (uNight > 0.0) {
          vec3 facing_ = normalize(inverseTransformDirection(normal, viewMatrix));
          float glow = 0.0;
          for (int i = 0; i < 24; i++) {
            if (i >= uLampCount) break;
            vec3 d = uLamps[i].xyz - vRock;
            float dist2 = dot(d, d);
            glow += uLamps[i].w / (1.0 + dist2 * 0.9) * smoothstep(42.0, 4.0, dist2) * clamp(dot(facing_, normalize(d)) * 0.7 + 0.3, 0.0, 1.0);
          }
          reflectedLight.directDiffuse += diffuseColor.rgb * uLampColor * glow * uNight * 0.8;
        }`
            : ""
        }`,
      );
  };
  m.customProgramCacheKey = () => "onsen:rocks" + lit + !!detail;
  return m;
}

// The rocks of the Hot Springs in the dressed model `root`. Returns the batch (for the checks).
export function dressRocks(w, root, textures = {}) {
  const found = takeRocks(root),
    all = [...found, ...rimFill(found)];
  // (the basins' walls are what is left of the model's rock, inside their pits; the paving and the springs' floors
  // are flat: none of them has a shadow to throw, so they are not drawn into the shadows, which pays for the rocks)
  root.traverse((o) => {
    if (o.isMesh && /tile_(rock|flagstone|pebbles)/.test(o.material?.name || "")) o.castShadow = false;
  });
  if (!all.length) return null;
  const sets = SHAPES(),
    shapes = Object.values(sets).flat(),
    batch = new THREE.BatchedMesh(
      all.length,
      shapes.reduce((n, g) => n + g.attributes.position.count, 0),
      shapes.reduce((n, g) => n + g.index.count, 0),
      material(w, root.userData.lamps, textures.rock),
    ),
    ids = new Map(shapes.map((g) => [g, batch.addGeometry(g)])),
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    p = new THREE.Vector3(),
    s = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0),
    tint = new THREE.Color(),
    placed = [];
  batch.name = "onsen:rocks";
  batch.castShadow = batch.receiveShadow = true;
  batch.sortObjects = false;
  const steps = SPRINGS.flatMap((spring) =>
    [1 + 0.15 / spring.r, 1 - 0.35 / spring.r].map((r) => springPoint(spring, spring.entry, r)),
  );
  all.forEach((r, i) => {
    const step = !r.set && steps.some((a) => Math.hypot(a.x - r.x, a.z - r.z) < 0.3) && r.sx > 0.85,
      tall = !r.set && !step && r.top - Math.max(0, r.bottom) > 0.24,
      kind = step ? "slab" : tall ? (r.snowy ? "snowy" : "bare") : r.snowy ? "cap" : "flat",
      list = sets[kind];
    // (no two neighbours the same: the first shape none of the rocks within a metre and a half has)
    let pick = i % list.length;
    for (let k = 0; k < list.length; k++) {
      const c = (i + k) % list.length;
      if (!placed.some((o) => o.kind === kind && o.pick === c && Math.hypot(o.x - r.x, o.z - r.z) < 1.5)) {
        pick = c;
        break;
      }
    }
    placed.push({ kind, pick, x: r.x, z: r.z });
    const shape = list[pick],
      box = shape.boundingBox,
      turn = r.turn ?? (i * 2.39996) % (Math.PI * 2),
      wide = step ? r.sx : (r.sx + r.sz) / 2,
      deep = step ? r.sz : wide * (0.86 + 0.28 * ((i * 0.618) % 1)),
      sx = wide / (box.max.x - box.min.x),
      sz = deep / (box.max.z - box.min.z),
      // (the top where the model's top was; a little of it sunk into the floor or the water)
      low = r.set || kind === "flat" || kind === "cap" ? -0.08 : step ? r.bottom : -0.1, // (only what shows: no half a rock under the floor)
      sy = Math.max(0.05, r.top - low) / (box.max.y - box.min.y);
    const id = batch.addInstance(ids.get(shape));
    batch.setMatrixAt(
      id,
      m.compose(
        p.set(r.x, r.top - box.max.y * sy, r.z),
        q.setFromAxisAngle(up, step ? 0 : turn),
        s.set(sx, sy, sz),
      ),
    );
    // (no two stones the same shade: paler and darker, some browner, some bluer)
    const shade = 0.75 + 0.6 * ((i * 0.3819) % 1),
      warm = 0.92 + 0.18 * ((i * 0.7549) % 1);
    batch.setColorAt(id, tint.setRGB(shade * warm, shade, shade * (2 - warm)));
  });
  for (const g of shapes) g.dispose();
  w.scene.add(batch);
  (w.liveProps ||= []).push(batch);
  batch.userData.rocks = all;
  return batch;
}
