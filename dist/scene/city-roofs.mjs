// What stands on the roofs of the Rooftop Pool's city, and its streets (the art pass, 26 December 2026: seen from 185 m up the towers
// were bare boxes with flat brown lids over one flat grey). Five kits of roof things (water tanks and air units, a roof garden, a
// helipad, a rooftop pool, a lit billboard) and a parapet with a lit edge, each one instanced mesh of painted shapes: no lights and
// no pictures, its shade painted on in the dusk's violet. The streets are one picture, four blocks square, laid on the city's grid
// (the blocks are 46 m, a tower's block centred on -1500 + 46 k): kerbs, crossings, lane lines, lamps, round tree crowns, and a
// park with a path every fourth block or so. Presentation only.
import { THREE } from "./kit.mjs";
import { mergeGeos, paint, placed, rngOf } from "./geom.mjs";

export const BLOCK = 46;
export const GRID0 = -1500; // a block's middle stands at GRID0 + 46 k (city.mjs)
// The park blocks of each square of four by four, by (column, row) of kx % 4, kz % 4.
const PARKS = [
  [1, 3],
  [3, 1],
];
export const isPark = (gx, gz) => {
  const kx = ((Math.round((gx - GRID0) / BLOCK) % 4) + 4) % 4,
    kz = ((Math.round((gz - GRID0) / BLOCK) % 4) + 4) % 4;
  return PARKS.some(([a, b]) => a === kx && b === kz);
};

// ---- the streets -------------------------------------------------------------------------------------------------------------
const PX = 1024, // the picture: four blocks, 256 px each
  CELL = PX / 4;
export function streetCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = PX;
  const g = canvas.getContext("2d"),
    rand = rngOf(908);
  const box = (x, y, w, h, c) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  const dot = (x, y, r, c) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  const tree = (x, y, r) => {
    dot(x + r * 0.35, y + r * 0.45, r, "rgba(20,14,48,0.5)");
    dot(x, y, r, rand() < 0.5 ? "#3f7a68" : "#4d8a5e");
    dot(x - r * 0.28, y - r * 0.3, r * 0.55, rand() < 0.5 ? "#69a877" : "#7fae6a");
  };
  const lamp = (x, y) => {
    const glow = g.createRadialGradient(x, y, 0, x, y, 9);
    glow.addColorStop(0, "rgba(255,226,160,1)");
    glow.addColorStop(0.3, "rgba(255,196,110,0.7)");
    glow.addColorStop(1, "rgba(255,170,90,0)");
    g.fillStyle = glow;
    g.fillRect(x - 9, y - 9, 18, 18);
  };
  box(0, 0, PX, PX, "#453f63"); // the asphalt
  const ROAD = 30; // half a road either side of a block's edge
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const x = i * CELL,
        y = j * CELL,
        a = ROAD,
        s = CELL - 2 * ROAD;
      // the kerb and the pavement
      box(x + a - 4, y + a - 4, s + 8, s + 8, "#b9aecb");
      box(x + a, y + a, s, s, "#7b7196");
      const park = PARKS.some(([c, r]) => c === i && r === j);
      if (park) {
        box(x + a + 6, y + a + 6, s - 12, s - 12, "#4c7a60");
        g.strokeStyle = "#cdb99c";
        g.lineWidth = 11;
        g.beginPath();
        g.moveTo(x + a + 6, y + a + 30);
        g.bezierCurveTo(
          x + CELL * 0.45,
          y + a + 20,
          x + CELL * 0.4,
          y + CELL * 0.75,
          x + CELL - a - 6,
          y + CELL - a - 34,
        );
        g.stroke();
        dot(x + CELL * 0.66, y + CELL * 0.4, 25, "#cdb99c");
        dot(x + CELL * 0.66, y + CELL * 0.4, 18, "#58c4cc");
        for (let k = 0; k < 34; k++) {
          const px = x + a + 16 + rand() * (s - 32),
            py = y + a + 16 + rand() * (s - 32);
          if (Math.hypot(px - x - CELL * 0.66, py - y - CELL * 0.4) > 36) tree(px, py, 9 + rand() * 7);
        }
        for (let k = 0; k < 6; k++) lamp(x + a + 14 + k * 33, y + a + 30 + k * 27);
      } else {
        // the courtyard: paving in two tones, a few trees
        box(x + a + 26, y + a + 26, s - 52, s - 52, rand() < 0.5 ? "#8a7ea2" : "#6d6488");
        for (let k = 0; k < 5; k++)
          tree(x + a + 30 + rand() * (s - 60), y + a + 30 + rand() * (s - 60), 8 + rand() * 4);
      }
      // street trees along the pavement
      for (let k = 0; k < 5; k++) {
        const t = a + 24 + k * ((s - 48) / 4);
        tree(x + t, y + a + 10, 8);
        tree(x + t, y + CELL - a - 10, 8);
        tree(x + a + 10, y + t, 8);
        tree(x + CELL - a - 10, y + t, 8);
      }
    }
  // lane lines down the middle of every road, crossings by every corner, lamps at the kerbs
  for (let i = 0; i <= 4; i++) {
    const c = i * CELL;
    for (let t = 0; t < PX; t += 34) {
      const m = ((t % CELL) + CELL) % CELL;
      if (m < ROAD + 26 || m > CELL - ROAD - 40) continue;
      box(c - 2, t, 4, 18, "#e6d9a8");
      box(t, c - 2, 18, 4, "#e6d9a8");
    }
    for (let k = 0; k < 4; k++)
      for (const t of [k * CELL + ROAD + 6, (k + 1) * CELL - ROAD - 22])
        for (let s = -ROAD + 7; s < ROAD - 8; s += 10) {
          box(c + s, t, 5, 16, "#e9e2f2");
          box(t, c + s, 16, 5, "#e9e2f2");
        }
  }
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++)
      for (const [dx, dy] of [
        [ROAD - 2, ROAD - 2],
        [CELL - ROAD + 2, ROAD - 2],
        [ROAD - 2, CELL - ROAD + 2],
        [CELL - ROAD + 2, CELL - ROAD + 2],
        [CELL / 2, ROAD - 2],
        [CELL / 2, CELL - ROAD + 2],
        [ROAD - 2, CELL / 2],
        [CELL - ROAD + 2, CELL / 2],
      ])
        lamp(i * CELL + dx, j * CELL + dy);
  return canvas;
}

// The streets' picture laid on a square `reach` metres either way, each of its blocks on the city's own.
export function layStreets(texture, reach) {
  const span = BLOCK * 4,
    frac = (v) => v - Math.floor(v),
    edge = GRID0 - BLOCK / 2; // a road's middle
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set((reach * 2) / span, (reach * 2) / span);
  // (u runs with +x from -reach; v runs with -z from +reach, the canvas's top row being v = 1: row j is kz % 4 = (j + 2) % 4)
  texture.offset.set(frac((-reach - edge) / span), frac((edge + 2 * BLOCK - reach) / span));
}

// ---- the roofs -----------------------------------------------------------------------------------------------------------------
// A shape painted `colour`, its faces shaded by where they look (tops lit, the shaded sides to violet).
const SHADE = new THREE.Color(0x5a4a88);
function solid(geometry, colour, at, rot) {
  const g = placed(geometry, { at, rot }),
    base = new THREE.Color(colour),
    n = g.attributes.normal,
    c = new THREE.Color();
  return paint(g, (x, y, z, i) => {
    const up = n.getY(i),
      west = -n.getX(i);
    c.copy(base);
    if (up < 0.5) c.lerp(SHADE, west > 0.5 ? 0.25 : 0.55);
    return c;
  });
}
const block = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  drum = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n, 1),
  disc = (r, n) => new THREE.CircleGeometry(r, n).rotateX(-Math.PI / 2),
  slab = (w, d) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
  // (a ball `r` wide in the roof's own square, `h` metres high: the square is stretched to the footprint, its height is not)
  ball = (r, h) => new THREE.IcosahedronGeometry(1, 0).scale(r, h, r),
  glow = (g, colour, at) => paint(placed(g, { at }), colour);

// The kits, in a roof's own unit square (x, z from -0.5 to 0.5, scaled to the tower's footprint) and metres of height.
function kits() {
  const tank = (x, z) => [
    solid(drum(0.11, 0.11, 2.6, 8), 0xa9714f, [x, 2.0, z]),
    solid(drum(0.0, 0.125, 1.0, 8), 0x7a5a76, [x, 3.8, z]),
    solid(block(0.14, 0.7, 0.14), 0x4b4264, [x, 0.35, z]),
  ];
  const air = (x, z, w = 0.18, d = 0.14) => [
    solid(block(w, 1.1, d), 0xc9c4da, [x, 0.55, z]),
    glow(disc(Math.min(w, d) * 0.34, 8), 0x2e2a48, [x, 1.12, z]),
  ];
  const vent = (x, z) => [
    solid(drum(0.035, 0.035, 1.3, 6), 0xb4aec8, [x, 0.65, z]),
    solid(drum(0.06, 0.06, 0.3, 6), 0x8d86a6, [x, 1.4, z]),
  ];
  const plant = [
    ...tank(0.2, -0.2),
    ...air(-0.22, 0.18),
    ...air(-0.22, -0.06),
    ...air(0.16, 0.22, 0.26),
    ...vent(-0.3, -0.28),
    ...vent(-0.14, -0.28),
    solid(block(0.22, 2.2, 0.2), 0x9a90b4, [-0.02, 1.1, -0.04]),
  ];
  const bush = (x, z, r, c) => solid(ball(r * 0.8, r * 7), c, [x, 0.2 + r * 5, z]);
  const garden = [
    glow(slab(0.78, 0.78), 0x3f7a5a, [0, 0.06, 0]),
    glow(slab(0.16, 0.78), 0xd9c4a2, [0.04, 0.09, 0]),
    ...[
      [-0.26, -0.24, 0.13, 0x66a86a],
      [-0.24, 0.06, 0.09, 0x4f9168],
      [-0.28, 0.27, 0.11, 0x7ab46a],
      [0.27, -0.27, 0.1, 0x4f9168],
      [0.26, 0.2, 0.14, 0x66a86a],
      [0.29, 0.0, 0.07, 0xd77a9c],
    ].map(([x, z, r, c]) => bush(x, z, r, c)),
    ...[-0.24, 0.24].map((z) => glow(ball(0.02, 0.3), 0xffd58a, [0.04, 1.0, z])),
  ];
  const heli = [
    glow(disc(0.4, 20), 0x514a72, [0, 0.1, 0]),
    glow(new THREE.RingGeometry(0.31, 0.37, 24).rotateX(-Math.PI / 2), 0xf2c14e, [0, 0.14, 0]),
    ...[-0.11, 0.11].map((x) => glow(slab(0.055, 0.32), 0xf4f0fa, [x, 0.17, 0])),
    glow(slab(0.17, 0.055), 0xf4f0fa, [0, 0.17, 0]),
    ...[0, 1, 2, 3].map((k) =>
      glow(ball(0.022, 0.3), 0xff5a4a, [
        Math.cos((k * Math.PI) / 2 + 0.8) * 0.42,
        0.5,
        Math.sin((k * Math.PI) / 2 + 0.8) * 0.42,
      ]),
    ),
  ];
  const pool = [
    glow(slab(0.74, 0.74), 0xd8c8b4, [0, 0.08, 0]),
    glow(slab(0.34, 0.56), 0x2fd0d8, [0.12, 0.12, 0]),
    glow(slab(0.26, 0.46), 0x8cf0ea, [0.12, 0.15, 0]),
    ...[-0.2, -0.02, 0.16].map((z, k) =>
      solid(block(0.16, 0.35, 0.09), [0xf6efe4, 0xe98a7a, 0xf6efe4][k], [-0.2, 0.25, z]),
    ),
    solid(drum(0.02, 0.02, 2.2, 5), 0x6a5a7a, [-0.22, 1.1, 0.27]),
    solid(drum(0.0, 0.12, 0.7, 8), 0xf08a5a, [-0.22, 2.4, 0.27]),
  ];
  // (a billboard facing the deck: the hotel is at -x; its face painted in bands of light)
  const sign = [
    ...[-0.24, 0.24].map((z) => solid(block(0.03, 3.4, 0.03), 0x4b4264, [0.05, 1.7, z])),
    solid(block(0.04, 3.2, 0.76), 0x2a2342, [0.06, 4.6, 0]),
    glow(block(0.01, 2.8, 0.7), 0xff5fa8, [0.035, 4.6, 0]),
    glow(block(0.01, 0.7, 0.54), 0xfff0c0, [0.028, 5.1, 0]),
    glow(block(0.01, 0.35, 0.4), 0x58e0ee, [0.028, 3.9, -0.08]),
    ...air(-0.26, 0.2),
    ...air(-0.26, -0.22),
  ];
  return [plant, garden, heli, pool, sign].map((list) => mergeGeos(list, ["position", "color"]));
}

// The parapet: a wall round the roof's edge with a warm line of light along the inside of its cap.
function parapet() {
  const list = [],
    T = 0.055,
    H = 1.3;
  for (let k = 0; k < 4; k++) {
    const turn = (k * Math.PI) / 2,
      face = (g, colour) => list.push(paint(g.rotateY(turn), colour));
    face(new THREE.PlaneGeometry(1, H).translate(0, H / 2, 0.5), 0x6f648f);
    face(new THREE.PlaneGeometry(1 - 2 * T, H).rotateY(Math.PI).translate(0, H / 2, 0.5 - T), 0x584c7e);
    face(slab(1 - T, T).translate(-T / 2, H, 0.5 - T / 2), 0xb4a6c8);
    face(slab(1 - 2 * T, 0.018).translate(0, H + 0.03, 0.5 - T - 0.004), 0xffc978);
  }
  return mergeGeos(list, ["position", "color"]);
}

// The roofs of the towers in sight of the deck, `towers`: [{x, z, wdt, dep, h}], the street at `ground`.
export function roofs(towers, ground) {
  const rand = rngOf(1234),
    group = new THREE.Group(),
    material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  group.name = "city-roofs";
  const seen = towers.filter((b) => b.x > -150 && Math.hypot(b.x, b.z) < 420);
  const shapes = kits(),
    lists = shapes.map(() => []);
  for (const b of seen) {
    const r = rand(),
      k = r < 0.5 ? 0 : r < 0.72 ? 1 : r < 0.8 ? 2 : r < 0.92 ? 3 : 4;
    // (turned in quarters so no two roofs sit alike; the billboard keeps its face to the deck, the helipad its H)
    lists[k].push({ b, turn: k === 4 || k === 2 ? 0 : Math.floor(rand() * 4) });
  }
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    s = new THREE.Vector3(),
    p = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0);
  const add = (name, geometry, list, put) => {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    mesh.name = "city-" + name;
    list.forEach((it, i) => mesh.setMatrixAt(i, put(it)));
    mesh.frustumCulled = false;
    group.add(mesh);
  };
  lists.forEach((list, k) =>
    add("kit" + k, shapes[k], list, ({ b, turn }) => {
      q.setFromAxisAngle(up, (turn * Math.PI) / 2);
      const wide = turn % 2 ? [b.dep, b.wdt] : [b.wdt, b.dep];
      // (the kit's square turns first, then stretches to the footprint)
      return m.compose(p.set(b.x, ground + b.h, b.z), q, s.set(wide[0], 1, wide[1]));
    }),
  );
  add("parapet", parapet(), seen, (b) =>
    m.compose(p.set(b.x, ground + b.h, b.z), q.identity(), s.set(b.wdt, 1, b.dep)),
  );
  return group;
}

// An art-deco crown for a supertall (radius `r` at its top): three lit setbacks, eight gold ribs, a mast. One mesh.
export function crownGeometry(r) {
  const list = [],
    GOLD = 0xe8b860;
  let y = 0;
  for (const [a, h] of [
    [r, 9],
    [r * 0.74, 8],
    [r * 0.48, 7],
  ]) {
    list.push(solid(drum(a * 0.92, a, h, 8), 0x4a4678, [0, y + h / 2, 0]));
    list.push(glow(drum(a * 1.03, a * 1.03, 1.1, 8), 0xffd98a, [0, y + h - 0.4, 0]));
    list.push(glow(drum(a * 0.945, a * 0.975, h * 0.34, 8), 0xffbe72, [0, y + h * 0.42, 0]));
    for (let k = 0; k < 8; k++) {
      const t = ((k + 0.5) / 8) * Math.PI * 2;
      list.push(
        solid(new THREE.CylinderGeometry(0.15, 0.9, h + 4, 4), GOLD, [
          Math.sin(t) * a,
          y + (h + 4) / 2,
          Math.cos(t) * a,
        ]),
      );
    }
    y += h;
  }
  list.push(solid(drum(0.3, r * 0.42, 17, 8), GOLD, [0, y + 8.5, 0]));
  list.push(solid(drum(0.45, 0.6, 18, 6), 0xd8d4e8, [0, y + 24, 0]));
  return mergeGeos(list, ["position", "color"]);
}
