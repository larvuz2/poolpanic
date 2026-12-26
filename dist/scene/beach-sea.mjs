// What is out to sea from Sharkfin Beach and what flies over it (art pass, 26 December 2026): islands of soft hills with their
// beaches and boulders, the lighthouse, wooden sailing boats with cloth sails, the rope of floats, flags and bunting, and fat
// painted cumulus round the horizon (the sky dome's own clouds give way to them: `w.paintedSky`).
import { THREE } from "./kit.mjs";
import { rngOf, garland, wind } from "./geom.mjs";
import { WAVE, surfaceAt } from "../waves.mjs";
import { plants, plantsReady } from "./plants.mjs";
import { plantIsland, plantShore } from "./beach-planting.mjs";
import { swayPalm } from "./lagoon.mjs";
import { ropeFloatClose } from "./props.mjs";
import { rope, turned } from "./beach-kit.mjs";
import { stamp } from "./beach-things.mjs";

const TAU = Math.PI * 2;
const RED = 0xd9443a,
  CREAM = 0xf6ead0,
  GOLD = 0xf0b12c;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const bumps = (x, y, z) =>
  Math.sin(x * 2.1 + y * 1.3) * Math.sin(y * 2.7 + z * 1.9) * Math.sin(z * 2.3 - x * 1.1);

// ---- islands and rocks ---------------------------------------------------------------------------------------------------

function island(bins, ctx, x, z, radius, height) {
  const { w, rand } = ctx;
  // its beach: a low round of sand, wet at the waterline
  const sand = turned(
    [
      [radius * 1.32, -1.3],
      [radius * 1.18, -0.42],
      [radius * 1.04, -0.14],
      [radius * 0.82, 0.04],
      [radius * 0.45, 0.13],
      [0.001, 0.17],
    ],
    40,
  );
  const p = sand.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)),
      k = 1 + 0.07 * Math.sin(a * 3 + x) + 0.04 * Math.sin(a * 7 + z);
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  sand.computeVertexNormals();
  const c = new THREE.Color();
  bins.add("paint", sand, {
    at: [x, 0, z],
    color: (px, y) => c.set(y < -0.3 ? 0x8fb8a0 : y < -0.1 ? 0xc9a878 : 0xf3dcae),
  });
  sand.dispose();
  // soft hills of greenery (the shapes beach-planting.mjs grows its bushes on)
  if (height)
    for (let h = -1; h <= 1; h++) {
      const hh = height * (h === 0 ? 1 : 0.6);
      const hill = new THREE.SphereGeometry(1, 36, 14, 0, TAU, 0, Math.PI / 2);
      const q = hill.attributes.position;
      for (let i = 0; i < q.count; i++) {
        const k = 1 + 0.09 * bumps(q.getX(i) * 3 + h, q.getY(i) * 3, q.getZ(i) * 3 + x);
        q.setXYZ(i, q.getX(i) * k, q.getY(i) * k, q.getZ(i) * k);
      }
      hill.computeVertexNormals();
      const low = new THREE.Color(0x3f7a3a),
        high = new THREE.Color(0x8cbc4a),
        rock = new THREE.Color(0x9a9384);
      bins.add("paint", hill, {
        at: [x, -0.45, z + h * radius * 0.46],
        scale: [radius * 0.56, hh * 0.97, radius * 0.46],
        color: (px, y, pz) => {
          c.copy(low).lerp(high, smooth(0, hh, y) * 0.9 + 0.25 * bumps(px, y, pz));
          if (bumps(px * 0.55 + 9, y * 0.55, pz * 0.55) > 0.32) c.lerp(rock, 0.8);
          return c;
        },
      });
      hill.dispose();
    }
  if (plantsReady()) plantIsland(w, x, z, radius, height);
  else
    for (let i = 0; i < 3; i++)
      swayPalm(ctx, x - radius * 0.55, z + radius * (i - 1) * 0.38, 2.6 + rand() * 2.2, 23 + i + x, -0.53);
}

// The banana plants at the near corners: [x, z, size].
export const BANANAS = [
  [-10.9, -16.6, 1.5],
  [-12.3, -17.1, 1.9],
  [-13.9, -16.4, 1.4],
  // (well back from the Surf Shack, whose roof their leaves went through, 26 December 2026)
  [-9.6, 14.6, 1.6],
  [-12.0, 15.7, 1.7],
  [-15.6, -8.5, 1.5],
  [-15.7, 5.5, 1.6],
];

export function buildCoast(bins, ctx) {
  const { w, rand } = ctx;
  island(bins, ctx, 21, -18, 4.9, 0);
  island(bins, ctx, 30, 23, 8.6, 8.8);
  island(bins, ctx, 54, -5, 10.5, 6.4);
  stamp(w, "beach-lighthouse", [{ x: 21, y: 0, z: -18, turn: -2.2 }], (g) => {
    w.cyl(0.8, 1.2, 6.5, 0xd9443a, 0, 3.2, 0, g, 16);
    w.cyl(0.7, 0.7, 1, 0xffda6d, 0, 6.9, 0, g);
  });
  const rocks = [];
  // round the islands' feet
  for (const [x, z, r] of [
    [21, -18, 4.9],
    [30, 23, 8.6],
    [54, -5, 10.5],
  ]) {
    const n = r > 6 ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (0.45 + (1.1 * i) / (n - 1)) + (rand() - 0.5) * 0.3,
        s = 0.6 + rand() * 0.9;
      rocks.push({
        x: x + Math.cos(a) * r * 1.02,
        y: -0.55,
        z: z + Math.sin(a) * r * 1.02,
        turn: rand() * TAU,
        scale: [s, s * (0.7 + rand() * 0.5), s],
      });
    }
  }
  // The rocks beside the piers: a heap of boulders each side.
  for (const side of [-1, 1]) {
    const near = side < 0 ? 18.9 : 15.6;
    for (let i = 0; i < 9; i++) {
      const s = 0.55 + rand() * 0.55,
        back = i % 3;
      rocks.push({
        x: -7.4 + i * 0.95 + rand() * 0.5,
        y: -0.55 - rand() * 0.15,
        z: side * (near + back * 0.75 + rand() * 0.4),
        turn: rand() * TAU,
        scale: [s, s * (0.75 + rand() * 0.55), s],
      });
    }
  }
  stamp(w, "beach-boulders", rocks, (g) => w.ball(0.8, 0x7d8b90, 0, 0.2, 0, g, [1, 0.6, 1]));
  // Palms along the shore beyond the patrol, grass at their feet.
  for (const side of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const z = side * (18 + 3.7 * i),
        px = -16 - rand() * 3,
        ph = 4.3 + rand() * 2;
      if (plantsReady()) plantShore(w, px, z + 0.6, ph);
      else swayPalm(ctx, px, z + 0.6, ph, z);
    }
  if (plantsReady()) {
    // grass on the dunes' crests
    const tufts = [];
    for (let i = 0; i < 46; i++)
      tufts.push({
        x: -17.2 - rand() * 3.5,
        y: 0.45,
        z: (rand() - 0.5) * 44,
        scale: 0.9 + rand() * 1.1,
        turn: rand() * TAU,
      });
    plants.place(w, "beachGrass", tufts);
    // Banana leaves and ferns leaning in at the near corners, all from past the walking floor (z -15.2 and 12.65, x -14.6).
    const spots = BANANAS;
    plants.place(
      w,
      "paradise",
      spots.map(([x, z, scale], i) => ({ x, y: 0, z, scale, turn: i * 2.1, banana: true })),
    );
    plants.place(
      w,
      "fern",
      spots.flatMap(([x, z], i) =>
        [-1, 1].map((s) => ({
          x: x + s * 0.8,
          y: 0,
          z: z + Math.sign(z) * 0.1 * i * 0.3,
          scale: 1.2 + 0.1 * ((i + s + 2) % 3),
          turn: i + s,
        })),
      ),
    );
  }
}

// ---- boats ---------------------------------------------------------------------------------------------------------------

// A wooden boat with two curved cloth sails, one geometry painted by vertex.
function boatGeometry(paint) {
  const pos = [],
    col = [],
    idx = [];
  const c = new THREE.Color();
  const grid = (nu, nv, at, color, flip = false) => {
    const base = pos.length / 3;
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const p = at(i / nu, j / nv);
        pos.push(...p);
        c.set(color(i / nu, j / nv, i, j));
        col.push(c.r, c.g, c.b);
      }
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = base + j * (nu + 1) + i,
          b = a + 1,
          d = a + nu + 1,
          e = d + 1;
        if (flip) idx.push(a, d, b, b, d, e);
        else idx.push(a, b, d, b, e, d);
      }
  };
  // hull: half-rings from gunwale to keel, bow at +z
  const beam = (t) => 1.05 * Math.pow(Math.max(0, 1 - (t > 0 ? t * t : t ** 4 * 0.75)), 0.65);
  const section = (u, v) => {
    const t = u * 2 - 1,
      a = v * Math.PI,
      b = beam(t);
    const sheer = 0.55 + 0.28 * t * t;
    return [
      -Math.cos(a) * b,
      sheer - Math.pow(Math.sin(a), 0.7) * (0.85 - 0.3 * Math.max(0, t) ** 3) * (0.4 + 0.6 * Math.min(1, b)),
      t * 2.6,
    ];
  };
  grid(
    20,
    12,
    section,
    (u, v) => {
      const h = Math.min(v, 1 - v);
      return h < 0.06 ? 0x8a5a36 : h < 0.19 ? paint : h < 0.25 ? 0xf6ead0 : h < 0.33 ? paint : 0xefe2c2;
    },
    true,
  );
  // deck
  grid(
    16,
    6,
    (u, v) => {
      const t = u * 2 - 1;
      return [(v - 0.5) * 2 * beam(t) * 0.97, 0.5 + 0.28 * t * t, t * 2.6];
    },
    (u, v, i, j) => (j % 2 ? 0xb98656 : 0xa57346),
  );
  // mast and boom
  const pole = (ax, ay, az, bx, by, bz, r, color) => {
    const g = new THREE.CylinderGeometry(r, r, 1, 7);
    const d = new THREE.Vector3(bx - ax, by - ay, bz - az),
      len = d.length();
    g.scale(1, len, 1);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    const base = pos.length / 3;
    c.set(color);
    for (let i = 0; i < g.attributes.position.count; i++) {
      pos.push(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i));
      col.push(c.r, c.g, c.b);
    }
    for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
    g.dispose();
  };
  pole(0, 0.5, 0.25, 0, 5.9, 0.25, 0.07, 0x6b4a30);
  pole(0, 1.15, 0.3, 0.05, 1.05, -2.2, 0.05, 0x6b4a30);
  // the mainsail (aft of the mast) and the jib, both bellied with the wind, seamed
  const sail = (head, tack, clew, color, belly) =>
    grid(
      12,
      14,
      (u, v) => {
        // u from luff to leech, v from foot to head
        const luff = tack.map((q, k) => q + (head[k] - q) * v),
          leech = clew.map((q, k) => q + (head[k] - q) * v);
        const p = luff.map((q, k) => q + (leech[k] - q) * u);
        p[0] +=
          belly * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.05)) * Math.sin(Math.PI * (v * 0.85 + 0.08));
        return p;
      },
      (u, v, i, j) => (j % 3 === 0 ? new THREE.Color(color).multiplyScalar(0.86).getHex() : color),
    );
  sail([0.02, 5.75, 0.2], [0.02, 1.2, 0.2], [0.08, 1.12, -2.15], paint, 0.55);
  sail([0.02, 5.2, 0.35], [0.02, 0.9, 2.45], [0.2, 1.1, 0.45], 0xfbf0d6, 0.45);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildBoats(ctx) {
  const { w, live } = ctx;
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
    side: THREE.DoubleSide,
  });
  for (const [x, z, paint] of [
    [16, 9, RED],
    [26, -8, GOLD],
  ]) {
    const boat = new THREE.Mesh(boatGeometry(paint), material);
    boat.name = "beach:boat";
    live.add(boat);
    w.updaters.push((time) => {
      boat.position.set(x, -0.3 + 0.12 * Math.sin(2.4 * time + x), z + 5 * Math.sin(time * 0.055 + x));
      boat.rotation.set(0.04 * Math.sin(time * 1.5 + z), 0.4, 0.08 * Math.sin(time + x));
    });
  }
}

// ---- floats, flags, bunting ----------------------------------------------------------------------------------------------

export function buildFloats(bins, ctx) {
  const { w, live } = ctx;
  const g = new THREE.Group();
  g.position.set(7.1, WAVE.water, 0);
  live.add(g);
  const float = w.geo("rope-float-close", ropeFloatClose);
  const material = new THREE.MeshStandardMaterial({ roughness: 0.32, vertexColors: true });
  const floats = new THREE.InstancedMesh(float, material, 33);
  const m = new THREE.Matrix4(),
    c = new THREE.Color();
  for (let i = 0; i < 33; i++) {
    m.makeScale(1.25, 1.25, 1.6).setPosition(0, 0, -9.12 + i * 0.57);
    floats.setMatrixAt(i, m);
    floats.setColorAt(i, c.set(i % 2 ? CREAM : RED));
  }
  floats.name = "beach:floats";
  floats.castShadow = true;
  floats.computeBoundingSphere();
  g.add(floats);
  const line = new THREE.Mesh(
    rope(
      [
        [0, 0, -9.4],
        [0, 0, 0],
        [0, 0, 9.4],
      ],
      0.03,
      5,
      4,
    ),
    w.mat(0xdcc08c),
  );
  g.add(line);
  w.updaters.push((time, dt, world, sim) => {
    g.position.y = WAVE.water + 0.035 + surfaceAt(sim.waves?.list || [], 7.1);
    g.rotation.x = Math.sin(time * 1.8) * 0.005;
  });
}

// A flag in two bands of cloth, rippling from its pole toward +z or -z.
function flag(parts, x, y, z, side, rand) {
  const phase = rand() * 6;
  for (let band = 0; band < 2; band++) {
    const g = new THREE.PlaneGeometry(1.3, 0.42, 12, 2).rotateY(Math.PI / 2);
    g.translate(x, y - band * 0.42, z + side * 0.69);
    const p = g.attributes.position,
      flex = new Float32Array(p.count),
      col = new Float32Array(p.count * 3),
      c = new THREE.Color(band ? 0xf5b81f : RED);
    for (let i = 0; i < p.count; i++) {
      flex[i] = Math.abs(p.getZ(i) - z - side * 0.04) / 1.3;
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("aFlex", new THREE.BufferAttribute(flex, 1));
    g.setAttribute("aPhase", new THREE.BufferAttribute(new Float32Array(p.count).fill(phase), 1));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    parts.push(g);
  }
}

export function buildBunting(ctx) {
  const { w, live } = ctx;
  const cloth = wind(
      new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }),
      w.wind,
    ),
    rand = rngOf(8),
    flags = [];
  for (const side of [-1, 1]) {
    const width = side < 0 ? 7.6 : 4.3,
      pole = side * 9.78;
    flag(flags, 8.85, 3.45, pole, side, rand);
    const strand = garland([8.85, 3.4, pole], [8.85, 2.9, side * (9.4 + width)], {
      count: side < 0 ? 14 : 8,
      size: 0.36,
      sag: 0.5,
      colors: [RED, CREAM, 0x1f9aa0, GOLD],
    });
    const m = new THREE.Mesh(strand.flags, cloth);
    m.castShadow = true;
    live.add(m);
    live.add(
      new THREE.Mesh(
        rope(
          strand.line.map((p) => p.toArray()),
          0.016,
          4,
          24,
        ),
        w.mat(0xf1e2bd),
      ),
    );
  }
  for (const g of flags) {
    const m = new THREE.Mesh(g, cloth);
    m.castShadow = true;
    live.add(m);
  }
}

// ---- clouds --------------------------------------------------------------------------------------------------------------

// Four cumulus painted by a little program: heaps of soft balls on a flat base, lit from the upper left, blue in their shade.
function cloudAtlas() {
  const W = 512,
    H = 256,
    data = new Uint8Array(W * 2 * H * 2 * 4),
    lit = [255, 253, 244],
    shade = [176, 208, 238];
  for (let n = 0; n < 4; n++) {
    const rand = rngOf(91 + n * 13),
      balls = [];
    const count = 9 + Math.floor(rand() * 5);
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1),
        mid = 1 - Math.abs(t - 0.5) * 2;
      const r = 28 + 56 * mid * (0.55 + rand() * 0.55) + rand() * 14;
      balls.push([
        74 + t * (W - 148) + (rand() - 0.5) * 30,
        66 + r * 0.45 + rand() * 14,
        Math.min(r, (H - 74) / 1.6),
      ]);
    }
    const height = new Float32Array(W * H).fill(-1);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        let h = -100;
        for (const [bx, by, r] of balls) {
          const d2 = (x - bx) ** 2 + (y - by) ** 2;
          h = Math.max(h, r * r > d2 ? Math.sqrt(r * r - d2) : r - Math.sqrt(d2));
        }
        height[y * W + x] = Math.min(h, (y - 58) * 1.4);
      }
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const at = (dx, dy) =>
          Math.max(
            0,
            height[Math.min(H - 1, Math.max(0, y + dy)) * W + Math.min(W - 1, Math.max(0, x + dx))],
          );
        const h = height[y * W + x],
          nx = at(-6, 0) - at(6, 0),
          ny = at(0, -6) - at(0, 6);
        const light = smooth(-0.45, 0.85, (-nx * 0.5 + ny * 0.8 + 8) / Math.hypot(nx, ny, 12));
        const up = smooth(58, 190, y),
          k = Math.min(1, light * 0.5 + up * 0.65);
        const o = ((Math.floor(n / 2) * H + y) * W * 2 + (n % 2) * W + x) * 4;
        for (let i = 0; i < 3; i++) data[o + i] = shade[i] + (lit[i] - shade[i]) * k;
        data[o + 3] = 255 * smooth(-2, 7, h) * 0.97;
      }
  }
  const t = new THREE.DataTexture(data, W * 2, H * 2);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export function buildClouds(ctx) {
  const { w, live } = ctx;
  if (typeof Image !== "function") return;
  w.paintedSky = true;
  const map = cloudAtlas();
  w.textures.push(map);
  const pos = [],
    uv = [],
    idx = [];
  // [bearing from the sea (+x), height, distance, width]
  const sky = [
    [-0.52, 30, 130, 38, 0],
    [-0.1, 46, 140, 24, 1],
    [0.34, 27, 135, 44, 2],
    [0.78, 40, 130, 27, 3],
    [-1.05, 17, 150, 34, 1],
    [1.3, 20, 140, 40, 0],
    [-1.9, 34, 135, 36, 2],
    [2.2, 30, 135, 32, 3],
    [3.0, 22, 140, 42, 1],
    [0.08, 12, 165, 30, 3],
  ];
  sky.forEach(([a, y, d, width, cell], i) => {
    const h = width / 2,
      cx = Math.cos(a) * d,
      cz = Math.sin(a) * d,
      tx = -Math.sin(a) * (width / 2),
      tz = Math.cos(a) * (width / 2);
    pos.push(
      cx - tx,
      y - h / 2,
      cz - tz,
      cx + tx,
      y - h / 2,
      cz + tz,
      cx + tx,
      y + h / 2,
      cz + tz,
      cx - tx,
      y + h / 2,
      cz - tz,
    );
    const u = (cell % 2) / 2,
      v = Math.floor(cell / 2) / 2;
    uv.push(u, v, u + 0.5, v, u + 0.5, v + 0.5, u, v + 0.5);
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const clouds = new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
    }),
  );
  clouds.name = "beach:clouds";
  clouds.renderOrder = -1;
  live.add(clouds);
  w.updaters.push((time) => (clouds.rotation.y = Math.sin(time * 0.006) * 0.12));
}
