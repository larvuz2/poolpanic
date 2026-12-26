// Sharkfin Beach's things (art pass, 26 December 2026): the generated models (tools/art/things/, beach-concepts.json) stood where
// the plan's furniture is, each kind one instanced draw, and the carpentry round them: the surf gate, the board rack with its
// boards, the tube hut, the huts behind the beach, the patrol's bell. A model that has not loaded keeps a simple shape.
import { THREE } from "./kit.mjs";
import { rngOf } from "./geom.mjs";
import { loadProp, propTemplate } from "./prop-models.mjs";
import { loadShark } from "./shark-model.mjs";
import { stationHit } from "./props.mjs";
import { tubeStack } from "./wave.mjs";
import { Bins, board, turned, rope, sag } from "./beach-kit.mjs";

export const BEACH_PROPS = [
  "beach-hut",
  "beach-castle",
  "beach-boulders",
  "beach-lighthouse",
  "beach-picnic",
  "beach-driftwood",
  "beach-crab",
  "beach-shack",
];
// With the venue (app.mjs VENUE_LOADS): its models, its shark's (shark-model.mjs) and what it shares with the other pools.
export const loadBeach = () =>
  Promise.all([loadShark(), ...[...BEACH_PROPS, "deck-chair"].map((name) => loadProp(name))]).then(
    () => ({}),
  );

const TAU = Math.PI * 2;
const RED = 0xd9443a,
  CREAM = 0xf6ead0,
  TEAL = 0x1f9aa0,
  GOLD = 0xe8ad35;

// Copies of the model `name` at `places` ({x, y, z, turn, scale}), one instanced draw for each of its meshes; its foot at y, its
// middle over (x, z), its front to +z before `turn`. `stand` draws the simple shape instead while there is no model.
export function stamp(w, name, places, stand, { tint = null, cast = true } = {}) {
  const t = propTemplate(name);
  if (!t) {
    for (const p of places) {
      const g = w.group(p.x, p.y || 0, p.z, w.scene, p.turn || 0);
      stand?.(g);
    }
    return [];
  }
  const centre = t.box.getCenter(new THREE.Vector3()),
    lift = new THREE.Matrix4().makeTranslation(-centre.x, -t.box.min.y, -centre.z),
    at = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    made = [];
  t.scene.traverse((o) => {
    if (!o.isMesh) return;
    let material = o.material;
    if (tint) {
      material = material.clone();
      if (Array.isArray(tint)) material.color.setRGB(...tint);
      else material.color.set(tint);
    }
    const mesh = new THREE.InstancedMesh(o.geometry, material, places.length);
    mesh.name = "beach:" + name;
    places.forEach((p, i) => {
      const s = p.scale || 1;
      at.compose(
        new THREE.Vector3(p.x, p.y || 0, p.z),
        q.setFromAxisAngle(up, p.turn || 0),
        new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s])),
      )
        .multiply(lift)
        .multiply(o.matrixWorld);
      mesh.setMatrixAt(i, at);
    });
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    w.scene.add(mesh);
    made.push(mesh);
  });
  return made;
}

export function buildModels(ctx) {
  const { w, venue } = ctx;
  const of = (kind) => venue.furniture.filter((f) => f.kind === kind);
  // The lifeguard's hut on its stilts, its window to the sea.
  stamp(
    w,
    "beach-hut",
    of("lifeguard-tower").map((f) => ({ x: f.x, z: f.z, turn: Math.PI / 2, scale: [1.15, 1.45, 1.15] })),
    (g) => w.box(1.5, 3, 1.5, 0xb57a43, 0, 1.5, 0, 0.1, g),
  );
  // Parasols at the plan's places, and more along the shore past the piers: red and white, made here (one draw).
  const rand = rngOf(61);
  parasols(w, [
    ...of("umbrella").map((f) => ({ x: f.x, z: f.z, turn: f.x + f.z, scale: 0.98 })),
    ...[-1, 1].flatMap((side) =>
      [0, 1, 2, 3].map((i) => ({
        x: -11.4 - rand() * 2.6,
        z: side * (18.4 + 3.6 * i),
        turn: rand() * TAU,
        scale: 0.85 + rand() * 0.2,
      })),
    ),
  ]);
  stamp(
    w,
    "beach-castle",
    [{ x: -10.0, z: -8.7, turn: 1.15 }],
    (g) => w.cyl(0.4, 0.5, 0.5, 0xe0c07c, 0, 0.25, 0, g, 10),
    { tint: [1.5, 1.34, 1.1] },
  );
  stamp(
    w,
    "beach-shack",
    of("surf-shack").map((f) => ({ x: f.x, z: f.z, turn: Math.PI / 2 })),
    (g) => w.box(1.9, 1.1, 2.5, 0xb9824a, 0, 0.55, 0, 0.08, g),
  );
  // Its sign, standing on the thatch's ridge: read from the sand and from the player's camera (under the thatch it was hidden
  // behind the model's blank board, 26 December 2026).
  for (const f of of("surf-shack")) {
    const sign = w.textPlane("SURF SHACK", 1.5, 0.36, "#f6ead0", "#c4453a", f.x, 2.9, f.z, w.scene);
    sign.rotation.y = Math.PI / 2;
  }
  stamp(w, "beach-picnic", [{ x: -12.35, z: -5.2, turn: 1.9 }]);
  stamp(w, "beach-driftwood", [
    { x: -13.4, z: -1.9, turn: 0.7 },
    { x: -13.0, z: 14.6, turn: 2.2, scale: 1.3 },
    { x: -9.7, z: 10.4, turn: 1.3, scale: 0.6 },
  ]);
  for (const f of of("deck-chair")) {
    const t = propTemplate("deck-chair");
    if (!t) w.box(0.6, 0.3, 1, 0xe2574a, f.x, 0.3, f.z, 0.05);
    else {
      const chair = t.scene.clone(true),
        g = w.group(f.x, 0, f.z, w.scene, f.angle || 0),
        size = t.box.getSize(new THREE.Vector3()),
        c = t.box.getCenter(new THREE.Vector3()),
        k = 0.95 / size.y;
      chair.scale.setScalar(k);
      chair.position.set(-c.x * k, -t.box.min.y * k, -c.z * k);
      g.add(chair);
    }
  }
}

// The crabs: on the sand by the rocks and the tide line, shuffling sideways now and then.
export function buildCrabs(ctx) {
  const { w } = ctx;
  const spots = [
    { x: -9.45, z: -8.0, turn: 1.9 },
    { x: -9.3, z: 8.7, turn: 1.2, scale: 0.8 },
    { x: -8.0, z: -18.2, y: 0.55, turn: 2.5, scale: 1.2 },
    { x: -13.9, z: 3.9, turn: 0.6, scale: 0.9 },
    { x: 5.6, z: 13.15, turn: -2.6, scale: 0.9 },
    { x: 1.6, z: -16.0, turn: 0.4 },
  ];
  const made = stamp(w, "beach-crab", spots, null, { cast: true });
  if (!made.length) return;
  const base = made.map((m) => m.position.x);
  w.updaters.push((time) => {
    made.forEach((m, i) => (m.position.x = base[i] + 0.05 * Math.sin(time * 0.9) * Math.sin(time * 6.1)));
  });
}

// A striped canopy of eight sagging panels with a scalloped hem, on a wooden pole in a heap of sand.
function parasolGeometry() {
  const bins = new Bins(),
    PANELS = 8,
    R = 1.5,
    top = 2.62;
  for (let k = 0; k < PANELS; k++) {
    const color = k % 2 ? 0xfdf4e2 : 0xd8262c;
    const point = (t, s, drop = 0) => {
      const a0 = (k / PANELS) * TAU,
        a1 = ((k + 1) / PANELS) * TAU,
        belly = Math.sin(Math.PI * s),
        r = R * (0.03 + 0.97 * t) * (1 - 0.04 * belly * t);
      const x = Math.sin(a0) * (1 - s) + Math.sin(a1) * s,
        z = Math.cos(a0) * (1 - s) + Math.cos(a1) * s;
      return [x * r, top - 0.52 * t ** 1.5 - 0.09 * belly * t - drop, z * r];
    };
    const sheet = (nu, nv, at) => {
      const g = new THREE.PlaneGeometry(1, 1, nu, nv),
        p = g.attributes.position,
        uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, ...at(uv.getX(i), 1 - uv.getY(i)));
      g.computeVertexNormals();
      // (turned to face up and out, lit on both sides by the material)
      if (g.attributes.normal.getY(p.count >> 1) < 0) {
        g.index.array.reverse();
        g.computeVertexNormals();
      }
      bins.add("p", g, { color });
      g.dispose();
    };
    sheet(4, 4, (s, t) => point(t, s));
    sheet(6, 1, (s, t) => point(1 + 0.012 * t, s, t * 0.19 * (0.4 + 0.6 * Math.sin(Math.PI * s))));
  }
  const solid = (geometry, at, color) => {
    bins.add("p", geometry, { at, color });
    geometry.dispose();
  };
  solid(new THREE.CylinderGeometry(0.055, 0.065, top, 8), [0, top / 2, 0], 0xa0703f);
  solid(new THREE.SphereGeometry(0.1, 8, 6), [0, top + 0.05, 0], 0xd9a441);
  solid(
    turned(
      [
        [0.46, 0],
        [0.3, 0.09],
        [0.08, 0.15],
      ],
      10,
    ),
    [0, 0, 0],
    0xe0ac62,
  );
  const holder = new THREE.Group();
  return bins.mesh("p", null, holder).geometry;
}

function parasols(w, places) {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(parasolGeometry(), material, places.length);
  mesh.name = "beach:parasols";
  const at = new THREE.Object3D();
  places.forEach((p, i) => {
    at.position.set(p.x, 0, p.z);
    at.rotation.y = p.turn;
    at.scale.setScalar(p.scale);
    at.updateMatrix();
    mesh.setMatrixAt(i, at.matrix);
  });
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  w.scene.add(mesh);
}

// ---- carpentry ----------------------------------------------------------------------------------------------------------

// The surf gate: two carved posts with life rings, the sign hung between them, the little doors the game swings.
export function buildGate(bins, ctx) {
  const { w, venue } = ctx,
    room = venue.room,
    door = venue.arrival,
    half = door.doorX * 2 + 0.02,
    z = room.minZ + 0.05,
    rand = rngOf(5);
  for (const s of [-1, 1]) {
    const x = s * (half + 0.25);
    bins.add("wood", board(0.46, 3.1, 0.46, 0.08), { at: [x, 1.45, z], color: CREAM, uv: [rand(), 0] });
    bins.add("wood", board(0.6, 0.2, 0.6, 0.05), { at: [x, 0.1, z], color: 0x8a5d3c });
    bins.add("wood", board(0.62, 0.16, 0.62, 0.05), { at: [x, 3.06, z], color: RED });
    bins.add("paint", new THREE.SphereGeometry(0.19, 12, 8), { at: [x, 3.33, z], color: GOLD });
    // a life ring hung on each post, toward the pool
    for (let q = 0; q < 8; q++)
      bins.add("paint", new THREE.TorusGeometry(0.27, 0.085, 7, 5, TAU / 8), {
        at: [x, 1.9, z + 0.3],
        rot: [0, 0, (q * TAU) / 8],
        color: q % 2 ? CREAM : RED,
      });
  }
  bins.add("wood", board(half * 2 + 1.2, 0.72, 0.2, 0.07), { at: [0, 3.38, z + 0.05], color: 0x23878c });
  w.textPlane("SURF GATE", half * 2 + 0.6, 0.5, "#23878c", "#fff1d8", 0, 3.38, z + 0.17, w.scene, 60);
  bins.add("rope", rope(sag([-half - 0.1, 2.98, z + 0.2], [half + 0.1, 2.98, z + 0.2], 0.25), 0.03), {
    color: 0xdcc08c,
  });
  for (const side of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.position.set(side * half, 0, z + 0.06);
    w.scene.add(hinge);
    for (let i = 0; i < 5; i++) {
      const x = -side * (0.14 + i * ((half - 0.22) / 4));
      w.box(0.17, 1.4 - 0.05 * (i % 2), 0.07, i % 2 ? 0xc9935a : 0xb27f4c, x, 0.8, 0.02, 0.03, hinge);
    }
    w.box(half - 0.05, 0.09, 0.09, RED, (-side * half) / 2, 1.42, 0.05, 0.03, hinge);
    w.lockerDoors.push({ side, hinge });
  }
}

// A surfboard standing: a long rounded blade with a stripe and two bands of its own colour.
function surfboard(base, stripe) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.2, 0.02, 0.3, 0.45, 0.29, 0.95);
  shape.bezierCurveTo(0.28, 1.5, 0.12, 1.9, 0, 2.02);
  shape.bezierCurveTo(-0.12, 1.9, -0.28, 1.5, -0.29, 0.95);
  shape.bezierCurveTo(-0.3, 0.45, -0.2, 0.02, 0, 0);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.03,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 3,
    curveSegments: 16,
  });
  // (the face cut into strips, so the painted bands have their own vertices)
  const flat = g.index ? g.toNonIndexed() : g;
  const p = flat.attributes.position,
    colors = new Float32Array(p.count * 3),
    c = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
    c.set(Math.abs(x) < 0.055 ? stripe : Math.abs(x) > 0.2 ? stripe : base);
    for (let k = 0; k < 3; k++) colors.set([c.r, c.g, c.b], (i + k) * 3);
  }
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return flat;
}

export function buildRack(bins, ctx) {
  const { w, venue } = ctx,
    f = venue.furniture.find((x) => x.kind === "surf-rack");
  if (!f) return;
  const wood = 0x9a6a40;
  bins.add("wood", board(f.hx * 2, 0.16, 0.5, 0.05), { at: [f.x, 0.14, f.z], color: wood });
  bins.add("wood", board(f.hx * 2 + 0.1, 0.11, 0.11, 0.035), { at: [f.x, 1.25, f.z + 0.2], color: wood });
  for (const dx of [-f.hx, f.hx])
    bins.add("wood", board(0.13, 1.45, 0.13, 0.04), { at: [f.x + dx, 0.72, f.z + 0.2], color: wood });
  const paints = [
    [RED, CREAM],
    [TEAL, CREAM],
    [GOLD, RED],
    [CREAM, TEAL],
  ];
  // (their own colours, not tinted by the wood's grain: the painted bin)
  const boards = paints.map(([a, b]) => surfboard(a, b));
  const colors = new THREE.Color();
  boards.forEach((g, i) => {
    const col = g.attributes.color;
    let k = 0;
    bins.add("paint", g, {
      at: [f.x - f.hx + 0.42 + i * ((f.hx * 2 - 0.84) / 3), 0.18, f.z - 0.02],
      rot: [-0.13, Math.PI / 2 + (i - 1.5) * 0.09, 0],
      color: () => colors.fromBufferAttribute(col, k++),
    });
    g.dispose();
  });
}

// The tube hut by the beach corner: bamboo posts, a roof of striped canvas, the tubes stacked under it (tubeStack, the game's).
export function buildTubeHut(bins, ctx) {
  const { w, venue } = ctx,
    p = venue.stations.fins,
    f = venue.furniture.find((x) => x.kind === "tube-hut") || { hx: 0.75, hz: 1.05 },
    rand = rngOf(17);
  for (const [dx, dz] of [
    [-f.hx, -f.hz],
    [f.hx, -f.hz],
    [-f.hx, f.hz],
    [f.hx, f.hz],
  ]) {
    bins.add(
      "wood",
      turned(
        [
          [0.095, 0],
          [0.085, 0.75],
          [0.098, 0.77],
          [0.082, 0.8],
          [0.078, 1.55],
          [0.09, 1.57],
          [0.075, 1.6],
          [0.07, 2.45],
        ],
        9,
      ),
      { at: [p.x + dx, 0, p.z + dz], color: 0xd5a85a },
    );
    bins.add("rope", new THREE.TorusGeometry(0.095, 0.028, 5, 10).rotateX(Math.PI / 2), {
      at: [p.x + dx, 2.14, p.z + dz],
      color: 0xd9bd8a,
    });
  }
  for (let i = 0; i < 5; i++)
    bins.add("wood", board(f.hx * 2 + 0.3, 0.09, (f.hz * 2 + 0.3) / 5 - 0.025, 0.02), {
      at: [p.x, 0.045, p.z - f.hz - 0.15 + ((i + 0.5) * (f.hz * 2 + 0.3)) / 5],
      color: [0xb78556, 0xa9764b, 0xc29464][i % 3],
      uv: [rand(), rand()],
    });
  // Two slopes of striped canvas with a scalloped valance, over a bamboo ridge.
  const span = f.hz * 2 + 0.75,
    stripes = 7,
    wide = span / stripes;
  for (const side of [-1, 1])
    for (let k = 0; k < stripes; k++) {
      const g = new THREE.PlaneGeometry(1, 1, 3, 6),
        q = g.attributes.position,
        uv = g.attributes.uv;
      for (let i = 0; i < q.count; i++) {
        const t = uv.getX(i), // ridge to eave
          s2 = uv.getY(i), // across the stripe
          drop = t > 0.84 ? ((t - 0.84) / 0.16) * 0.2 * (0.4 + 0.6 * Math.sin(Math.PI * s2)) : 0,
          out = Math.min(1, t / 0.84);
        q.setXYZ(
          i,
          side * out * 1.12,
          3.08 - out * 0.56 - 0.07 * Math.sin(Math.PI * out) - drop,
          -span / 2 + (k + s2) * wide,
        );
      }
      g.computeVertexNormals();
      bins.add("cloth", g, { at: [p.x, 0, p.z], color: k % 2 ? 0xfdf4e2 : 0x1b8f93 });
      g.dispose();
    }
  bins.add("wood", new THREE.CylinderGeometry(0.07, 0.07, span + 0.2, 8).rotateX(Math.PI / 2), {
    at: [p.x, 3.09, p.z],
    color: 0xd5a85a,
  });
  tubeStack(w, venue, { x: p.x + 0.15, y: 0.22, z: p.z });
  // (the sign hangs from the awning by two cords, not in the air: 26 December 2026)
  {
    const x = f.hx + 0.14,
      out = Math.min(1, x / 1.12),
      top = 3.08 - out * 0.56 - 0.07 * Math.sin(Math.PI * out),
      drop = top - 2.3;
    for (const z of [-0.5, 0.5])
      bins.add("wood", new THREE.CylinderGeometry(0.016, 0.016, drop, 6), {
        at: [p.x + x, 2.3 + drop / 2, p.z + z],
        color: 0x8a6a3c,
      });
  }
  const sign = w.textPlane(
    "TUBES",
    1.25,
    0.36,
    "#23878c",
    "#ffd25a",
    p.x + f.hx + 0.14,
    2.14,
    p.z,
    w.scene,
    56,
  );
  sign.rotation.y = Math.PI / 2;
}

// Painted bathing huts in a row behind the sand.
export function buildHuts(bins) {
  const rand = rngOf(29);
  for (let i = 0; i < 9; i++) {
    const z = -14 + i * 3.6,
      x = -20.4,
      y = 0.55,
      color = [RED, TEAL, GOLD, 0x54aea1][i % 4];
    for (let k = 0; k < 9; k++)
      bins.add("wood", board(2.6, 2.5, 0.33, 0.04), {
        at: [x, y + 1.25, z - 1.36 + k * 0.34],
        color: k % 2 ? CREAM : color,
        uv: [rand() * 3, rand()],
      });
    bins.add("wood", board(0.1, 1.9, 0.95, 0.04), { at: [x + 1.33, y + 0.95, z], color: 0x2f5566 });
    for (const s of [-1, 1])
      bins.add("wood", board(3.2, 0.16, 2.05, 0.05), {
        at: [x, y + 2.93, z + s * 0.86],
        rot: [s * 0.42, 0, 0],
        color: i % 2 ? CREAM : color,
      });
  }
}

// The patrol's bell on its post by the hut, and its flag above.
export function buildBell(bins, ctx) {
  const { w, venue, live } = ctx,
    p = venue.fixtures.bell;
  bins.add("wood", board(0.2, 2.3, 0.2, 0.055), { at: [p.x - 0.24, 1.13, p.z], color: RED });
  bins.add("wood", board(0.78, 0.15, 0.17, 0.045), { at: [p.x + 0.02, 2.2, p.z], color: RED });
  bins.add("wood", board(0.11, 0.55, 0.11, 0.03), {
    at: [p.x - 0.08, 1.93, p.z],
    rot: [0, 0, -0.7],
    color: RED,
  });
  const bell = new THREE.Mesh(
    turned(
      [
        [0.001, -0.62],
        [0.36, -0.68],
        [0.39, -0.62],
        [0.3, -0.54],
        [0.22, -0.32],
        [0.17, -0.12],
        [0.07, -0.05],
        [0.035, 0],
      ],
      16,
    ),
    new THREE.MeshStandardMaterial({
      color: 0xf0b33c,
      metalness: 0.55,
      roughness: 0.28,
      side: THREE.DoubleSide,
    }),
  );
  bell.position.set(p.x + 0.15, 2.12, p.z);
  bell.castShadow = true;
  const clapper = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 10, 8),
    w.mat(0x2a3a48, { roughness: 0.4, metalness: 0.4 }),
  );
  clapper.position.y = -0.72;
  bell.add(clapper);
  live.add(bell);
  stationHit(w, { kind: "fixture", item: "bell" }, p, 1.1, 2.3);
  const beacon = w.ring(1.13, 0xffcc16);
  beacon.position.set(p.x, 0.06, p.z);
  live.add(beacon);
  w.updaters.push((time, dt, world, sim) => {
    const shark = sim.shark;
    beacon.visible = !!shark && !shark.retreat;
    if (beacon.visible) beacon.scale.setScalar(1 + 0.13 * Math.sin(time * 8));
    bell.rotation.x = shark?.warned ? Math.sin(time * 14) * shark.retreat * 0.21 : 0;
  });
}
