// Sharkfin Beach's sand (art pass, 26 December 2026): one sheet from under the sea to the dunes, warm cream when dry, dark and
// shining where the water reaches, rippled; dunes rising only past the walking floor; and what the tide leaves: shells,
// starfish, pebbles, weed. Never a footprint at the queue spots (the creator's). The floor's height is waves.mjs `floorAt`,
// as the simulation has it, wherever anybody walks.
import { THREE } from "./kit.mjs";
import { floorAt } from "../waves.mjs";
import { surfaceMap, seeded } from "./beach-kit.mjs";

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// how far (x, z) is outside the room (where the coach and the guests can be)
const outside = (room, x, z) =>
  Math.hypot(Math.max(room.minX - x, 0), Math.max(room.minZ - z, 0, z - room.maxZ));

export function duneAt(room, x, z) {
  if (x > -10) return 0;
  const d = outside(room, x, z),
    lift = smooth(0.2, 4.5, d);
  return lift * (0.75 + 0.45 * Math.sin(z * 0.42 + x * 0.2) + 0.3 * Math.sin(z * 1.1 - x * 0.7) * 0.6);
}

// Low dunes painted on: a height that only the light sees (the walking floor stays flat), its hollows a shade deeper.
const ripple = (x, z) =>
  0.2 * Math.sin(x * 1.25 + 1.6 * Math.sin(z * 0.55)) * Math.sin(z * 0.8 + 1.2 * Math.sin(x * 0.47)) +
  0.09 * Math.sin(x * 2.3 - z * 1.45 + 2 * Math.sin(z * 0.31));

// the lines of the sheet: fine where the beach is seen close, coarse far out
function lines(cuts) {
  const out = [cuts[0][0]];
  for (const [a, b, step] of cuts) {
    const n = Math.max(1, Math.round((b - a) / step));
    for (let i = 1; i <= n; i++) out.push(a + ((b - a) * i) / n);
  }
  return out;
}

export function buildSand(ctx) {
  const { w, venue } = ctx,
    room = venue.room,
    halfZ = venue.halfZ ?? 9.4;
  const xs = lines([
      [-40, -18, 2.2],
      [-18, -10.5, 0.36],
      [-10.5, -7, 0.25],
      [-7, 4, 0.55],
      [4, 16, 1.5],
    ]),
    zs = lines([
      [-40, -20, 2.5],
      [-20, 20, 0.36],
      [20, 40, 2.5],
    ]);
  const geo = new THREE.BufferGeometry(),
    pos = [],
    uv = [],
    col = [],
    wet = [],
    idx = [];
  const shade = new THREE.Color(0xe09e58),
    dry = new THREE.Color(0xffc163),
    pale = new THREE.Color(0xffd382),
    damp = new THREE.Color(0xb8884c),
    bed = new THREE.Color(0xecd29c),
    deep = new THREE.Color(0x217e8a),
    c = new THREE.Color();
  for (const z of zs)
    for (const x of xs) {
      const fringe = Math.min(1, Math.max(0, (Math.abs(z) - halfZ) / 5));
      const bend = fringe * (0.7 * Math.sin(z) + 1.3 * Math.sin(z * 0.42));
      const y = floorAt(x + bend) + duneAt(room, x, z);
      pos.push(x, y, z);
      // (the picture's ripples run with the shore)
      uv.push(z * 0.46 + x * 0.06, x * 0.5 + 0.12 * Math.sin(z * 0.6) + 0.07 * Math.sin(z * 1.7));
      const edge = x + bend + 0.22 * Math.sin(z * 1.9) + 0.12 * Math.sin(z * 4.3);
      const wetness = smooth(-10.15, -9.35, edge) * (1 - smooth(-8.4, -7.4, edge));
      wet.push(
        x + bend > -8.9
          ? Math.max(wetness, smooth(-9.5, -9.0, edge) * (1 - smooth(-8.6, -7.6, edge)))
          : wetness,
      );
      const patch = Math.sin(x * 0.9 + Math.sin(z * 0.7) * 2) * Math.sin(z * 0.53 - x * 0.31);
      c.copy(dry).lerp(pale, Math.max(0, patch) * 0.8);
      if (y > 0.05) c.lerp(pale, Math.min(1, y * 0.8));
      const hollow = x < -9 ? ripple(x, z) : 0;
      c.lerp(shade, smooth(0.02, -0.24, hollow) * 0.5).lerp(pale, smooth(0.02, 0.22, hollow) * 0.85);
      c.lerp(damp, wetness);
      if (x + bend > -8.3) c.lerp(bed, smooth(-8.3, -7.2, x + bend)).lerp(deep, Math.min(1, -y * 0.47));
      col.push(c.r, c.g, c.b);
    }
  const nx = xs.length;
  for (let j = 0; j < zs.length - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1);
    }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute("aWet", new THREE.Float32BufferAttribute(wet, 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal,
    n = new THREE.Vector3();
  for (let i = 0; i < nrm.count; i++) {
    const x = pos[i * 3],
      z = pos[i * 3 + 2],
      k = 2.6 * (1 - smooth(-10.2, -9, x));
    n.fromBufferAttribute(nrm, i);
    n.x -= (k * (ripple(x + 0.1, z) - ripple(x - 0.1, z))) / 0.2;
    n.z -= (k * (ripple(x, z + 0.1) - ripple(x, z - 0.1))) / 0.2;
    n.normalize();
    nrm.setXYZ(i, n.x, n.y, n.z);
  }
  const sand = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
  surfaceMap(w, "sand_c.webp", {}, (t) => ((sand.map = t), (sand.needsUpdate = true)));
  surfaceMap(w, "sand_n.webp", { srgb: false }, (t) => ((sand.normalMap = t), (sand.needsUpdate = true)));
  sand.normalScale.set(0.4, 0.4);
  // The picture's hue is left behind (its gold turned the shallows green): only its ripples' light and shade, over the sand's
  // own cream. Wet sand is smooth and mirrors the sky.
  sand.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aWet;\nvarying float vWet;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWet = aWet;");
    shader.fragmentShader = shader.fragmentShader
      // (what lights it in shadow is the sky: blue)
      .replace(
        "#include <lights_fragment_end>",
        "#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= vec3(0.95, 1.0, 1.35);",
      )
      .replace("#include <common>", "#include <common>\nvarying float vWet;")
      .replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
          vec3 sandT = texture2D( map, vMapUv ).rgb;
          float sandL = dot(sandT, vec3(0.2126, 0.7152, 0.0722));
          float big = 0.5 + 0.5 * sin(vMapUv.x * 1.7 + sin(vMapUv.y * 1.3) * 2.0) * sin(vMapUv.y * 0.9);
          diffuseColor.rgb *= mix(1.0, sandL / 0.55, 0.14 + 0.34 * big * big) * (1.0 - 0.1 * vWet);
        #endif`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.2, vWet * vWet);",
      )
      // (wet sand is pressed smooth: its ripples flatten, or they glitter like tin)
      .replace(
        "#include <normal_fragment_maps>",
        THREE.ShaderChunk.normal_fragment_maps.replace(
          "mapN.xy *= normalScale;",
          "mapN.xy *= normalScale * (1.0 - 0.85 * vWet);",
        ),
      );
  };
  sand.customProgramCacheKey = () => "beach-sand";
  const shore = new THREE.Mesh(geo, sand);
  shore.name = "beach:sand";
  shore.receiveShadow = true;
  w.scene.add(shore);
  return shore;
}

// ---- what the tide leaves ------------------------------------------------------------------------------------------------

function starfish() {
  const shape = new THREE.Shape();
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI * 2,
      r = i % 2 ? 0.075 : 0.2;
    const p = [Math.cos(a) * r, Math.sin(a) * r];
    if (!i) shape.moveTo(...p);
    else {
      const m = ((i - 0.5) / 10) * Math.PI * 2;
      shape.quadraticCurveTo(Math.cos(m) * r * 0.9, Math.sin(m) * r * 0.9, ...p);
    }
  }
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelThickness: 0.026,
    bevelSize: 0.028,
    bevelSegments: 2,
    curveSegments: 3,
  }).rotateX(-Math.PI / 2);
}

// a scallop: a ribbed dome, a little hinge
function shell() {
  const g = new THREE.SphereGeometry(0.11, 14, 3, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      rib = 1 + 0.09 * Math.cos(Math.atan2(z, x) * 9);
    p.setXYZ(i, x * rib, y * 0.45 * rib, z * rib * (z < 0 ? 0.62 : 1));
  }
  g.computeVertexNormals();
  return g;
}

export function buildTideLine(bins, ctx) {
  const { venue } = ctx,
    rand = seeded(2027),
    room = venue.room;
  const shapes = {
    star: starfish(),
    shell: shell(),
    pebble: new THREE.SphereGeometry(0.07, 7, 4),
  };
  const put = (kind, x, z, o) =>
    bins.add("paint", shapes[kind], { at: [x, floorAt(x) + duneAt(room, x, z) + (o.dy || 0.005), z], ...o });
  // (clear of the resting towels and the coach's start)
  const clear = (x, z) =>
    !(x > -10.8 && x < -8.8 && [-6.8, -4.4, 2.6, 4.8, 7].some((t) => Math.abs(z - t) < 1));
  for (let i = 0; i < 70; i++) {
    const z = (rand() - 0.5) * 18.4,
      x = -9.4 - rand() * 0.7 + 0.2 * Math.sin(z * 1.9);
    if (!clear(x, z)) continue;
    const kind = rand() < 0.45 ? "shell" : "pebble";
    put(kind, x, z, {
      rot: [0, rand() * 6.28, 0],
      scale: kind === "shell" ? 0.45 + rand() * 0.7 : [0.3 + rand() * 0.8, 0.3, 0.3 + rand() * 0.7],
      color:
        kind === "shell"
          ? [0xfff0e2, 0xf4bfa8, 0xf7d9b0, 0xe8cfd8][i % 4]
          : [0xa9a095, 0x8d8a86, 0xd8c6a8][i % 3],
    });
  }
  // Starfish and bigger shells across the dry sand.
  for (let i = 0; i < 46; i++) {
    const x = -10.2 - rand() * 7.5,
      z = (rand() - 0.5) * 30;
    if (!clear(x, z) || (Math.abs(x + 11.6) < 1.4 && Math.abs(z - 2) < 1.6)) continue;
    const star = i % 4 === 0;
    put(star ? "star" : "shell", x, z, {
      rot: [0, rand() * 6.28, 0],
      scale: star ? 0.85 + rand() * 0.5 : 0.6 + rand() * 0.6,
      color: star ? [0xef7a4e, 0xf29a63, 0xe4636a][i % 3] : [0xfff0e2, 0xf4bfa8, 0xf7d9b0][i % 3],
    });
  }
  // Weed along the last tide's line.
  for (let i = 0; i < 16; i++) {
    const z = (rand() - 0.5) * 18,
      x = -10.05 - rand() * 0.25;
    if (!clear(x, z)) continue;
    for (let k = 0; k < 4; k++) {
      const a = rand() * 6.28,
        points = [0, 1, 2, 3].map(
          (n) =>
            new THREE.Vector3(
              x + Math.cos(a) * n * 0.05 + (rand() - 0.5) * 0.04,
              0.012 + (n % 2) * 0.008,
              z + Math.sin(a) * n * 0.05 + (rand() - 0.5) * 0.04,
            ),
        );
      const leaf = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 8, 0.022, 4, false);
      bins.add("paint", leaf, { color: k % 2 ? 0x5d6b34 : 0x7a7a38, matrix: flatten });
      leaf.dispose();
    }
  }
  for (const g of Object.values(shapes)) g.dispose();
}
const flatten = new THREE.Matrix4().makeScale(1, 0.55, 1);

// Striped towels with folds and fringes at the resting spots (venue.rescue and the towel spots, wave-pool.mjs).
export function buildTowels(bins) {
  const rand = seeded(12);
  const sets = [
    [0xe2574a, 0xfff1d8],
    [0x1f9aa0, 0xfffaf0],
    [0xf2b93b, 0xe2574a],
    [0x4f7fd9, 0xfffaf0],
    [0x8fd8c8, 0x1f9aa0],
  ];
  [-6.8, -4.4, 2.6, 4.8, 7.0].forEach((z, i) => {
    const turn = (rand() - 0.5) * 0.3,
      phase = rand() * 6,
      W = 0.95,
      L = 1.65,
      n = 7;
    const m = new THREE.Matrix4().makeRotationY(turn).setPosition(-9.78, 0.02, z);
    const fold = (x, zz) =>
      0.012 * Math.sin(x * 9 + zz * 3 + phase) +
      0.012 * Math.sin(zz * 7 - x * 4 + phase * 2) +
      0.012 +
      (Math.abs(zz) > L / 2 - 0.12 ? -0.008 : 0);
    for (let k = 0; k < n; k++) {
      const g = new THREE.PlaneGeometry(W / n, L, 2, 14).rotateX(-Math.PI / 2);
      g.translate(-W / 2 + (k + 0.5) * (W / n), 0, 0);
      const p = g.attributes.position;
      for (let v = 0; v < p.count; v++) p.setY(v, fold(p.getX(v), p.getZ(v)));
      g.computeVertexNormals();
      bins.add("cloth", g, { matrix: m, color: sets[i][k % 2] });
      g.dispose();
    }
    // the fringe at both ends
    for (const e of [-1, 1])
      for (let k = 0; k < 16; k++) {
        const x = -W / 2 + (k + 0.5) * (W / 16);
        const t = new THREE.PlaneGeometry(0.026, 0.09).rotateX(-Math.PI / 2);
        t.translate(x + (rand() - 0.5) * 0.012, 0.008, e * (L / 2 + 0.04));
        bins.add("cloth", t, { matrix: m, color: sets[i][1] });
        t.dispose();
      }
  });
}
