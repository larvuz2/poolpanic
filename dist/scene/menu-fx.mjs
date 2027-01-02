// The small drawn things of the main menu's play (2 January 2027, menu-play.mjs): the coach's fly and its dashes, drops of water,
// rings on the wet deck, birds outside a window, a palm leaf coming down and the glint on a tile. Every one is made once with the
// stage, hidden, and only moved and shown when a click asks for it, so a menu nobody touches draws none of them. Everything is
// handed to `stage.own` and goes with the stage.
import { THREE } from "./kit.mjs";
import { mergeGeometries } from "../assets/BufferGeometryUtils.js";

export const DROPS = 28,
  RINGS = 3,
  BIRDS = 5,
  DASHES = 3;

// A mesh, hidden until it is wanted, never culled (it moves), and left out of the water's mirror (`layer`).
function hidden(stage, mesh, layer = 0) {
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.layers.set(layer);
  stage.scene.add(mesh);
  return mesh;
}
const instanced = (stage, geometry, material, count, layer) => {
  const m = hidden(stage, new THREE.InstancedMesh(geometry, material, count), layer);
  stage.own(m);
  return m;
};

// A chunky cartoon fly, about 11 cm long so that it reads from the camera's twelve metres: a dark body and head, two red eyes,
// and two wings drawn as the pale blur of their beat.
export function makeFly(stage) {
  const ball = (r, x, y, z, colour, sx = 1, sy = 1, sz = 1) => {
    const g = new THREE.SphereGeometry(r, 10, 8);
    g.scale(sx, sy, sz);
    g.translate(x, y, z);
    const c = new THREE.Color(colour),
      n = g.attributes.position.count,
      colours = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colours.set([c.r, c.g, c.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    return g;
  };
  const parts = [
    ball(0.04, -0.015, 0, 0, 0x16171c, 1.35, 1, 1), // the back end
    ball(0.028, 0.045, 0.006, 0, 0x22242c), // the head
    ball(0.017, 0.058, 0.019, 0.019, 0xb8352a), // its eyes
    ball(0.017, 0.058, 0.019, -0.019, 0xb8352a),
  ];
  const body = stage.own(mergeGeometries(parts));
  parts.forEach((g) => g.dispose());
  const fly = new THREE.Group();
  const bodyMesh = new THREE.Mesh(body, stage.own(new THREE.MeshBasicMaterial({ vertexColors: true })));
  const wingShape = stage.own(new THREE.CircleGeometry(0.045, 12));
  wingShape.scale(0.62, 1, 1);
  wingShape.translate(0, 0.045, 0);
  const wingMaterial = stage.own(
    new THREE.MeshBasicMaterial({
      color: 0xeaf4ff,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const wings = [1, -1].map((side) => {
    const w = new THREE.Mesh(wingShape, wingMaterial);
    w.position.set(0.005, 0.022, side * 0.012);
    w.userData.side = side;
    fly.add(w);
    return w;
  });
  fly.add(bodyMesh);
  fly.visible = false;
  fly.traverse((o) => (o.frustumCulled = false));
  stage.scene.add(fly);
  fly.scale.setScalar(1.35);
  // (its path, as a few dots left behind it)
  const dash = stage.own(new THREE.SphereGeometry(0.017, 8, 6));
  const dashes = instanced(
    stage,
    dash,
    stage.own(
      new THREE.MeshBasicMaterial({ color: 0x2a2c33, transparent: true, opacity: 0.75, depthWrite: false }),
    ),
    DASHES,
  );
  return { group: fly, wings, dashes };
}

export function makeDrops(stage) {
  return instanced(
    stage,
    stage.own(new THREE.SphereGeometry(0.017, 8, 6)),
    stage.own(
      new THREE.MeshBasicMaterial({ color: 0xcfe8ee, transparent: true, opacity: 0.85, depthWrite: false }),
    ),
    DROPS,
  );
}

// Flat rings on the wet tiles, added to what is under them; each instance's colour is how strongly it shows.
export function makeRings(stage) {
  const ring = stage.own(new THREE.RingGeometry(0.86, 1, 40));
  ring.rotateX(-Math.PI / 2);
  const mesh = instanced(
    stage,
    ring,
    stage.own(
      new THREE.MeshBasicMaterial({
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    ),
    RINGS,
  );
  mesh.setColorAt(0, new THREE.Color(0, 0, 0)); // (the colours' buffer made now, not on the first splash)
  return mesh;
}

// Birds seen against a window's sky: two swept wings that beat about the body, in the warm dark of the painting's own roofs.
export function makeBirds(stage) {
  const g = new THREE.BufferGeometry();
  // one wing (out along +x), with half the body
  // prettier-ignore
  g.setAttribute("position", new THREE.Float32BufferAttribute([
    0, 0.07, 0,   0, -0.13, 0,   0.2, -0.02, 0,
    0, 0.12, 0,   0.45, 0.17, 0,   0.2, -0.04, 0,
    0.45, 0.17, 0,   1, -0.04, 0,   0.2, -0.04, 0,
  ], 3));
  stage.own(g);
  return instanced(
    stage,
    g,
    stage.own(new THREE.MeshBasicMaterial({ color: 0x533640, side: THREE.DoubleSide, toneMapped: false })),
    BIRDS * 2,
  );
}

// One leaf off a palm: a long pointed blade, folded along its middle.
export function makeLeaf(stage) {
  const g = new THREE.BufferGeometry();
  // prettier-ignore
  g.setAttribute("position", new THREE.Float32BufferAttribute([
    -0.17, 0, 0,   0, 0.025, 0.055,   0, -0.012, 0,
    0, -0.012, 0,   0, 0.025, 0.055,   0.17, 0, 0,
    -0.17, 0, 0,   0, -0.012, 0,   0, 0.025, -0.055,
    0, -0.012, 0,   0.17, 0, 0,   0, 0.025, -0.055,
  ], 3));
  g.computeVertexNormals();
  stage.own(g);
  return hidden(
    stage,
    new THREE.Mesh(
      g,
      stage.own(
        new THREE.MeshStandardMaterial({
          color: 0x4d7a2c,
          emissive: 0x1c2e0c,
          roughness: 0.6,
          side: THREE.DoubleSide,
        }),
      ),
    ),
  );
}

// The glint on a glazed tile: the tile lights a little and a four-pointed spark crosses it.
export function makeGlint(stage) {
  const material = (opacity) =>
    stage.own(
      new THREE.MeshBasicMaterial({
        color: 0xffe9bf,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
  const group = new THREE.Group(),
    tile = new THREE.Mesh(stage.own(new THREE.PlaneGeometry(1, 1)), material(0)),
    spark = new THREE.Group(),
    ray = new THREE.CircleGeometry(1, 4);
  ray.scale(1, 0.09, 1);
  stage.own(ray);
  const light = material(0);
  for (const turn of [0, Math.PI / 2]) {
    const m = new THREE.Mesh(ray, light);
    m.rotation.z = turn;
    spark.add(m);
  }
  group.add(tile, spark);
  group.visible = false;
  group.traverse((o) => (o.frustumCulled = false));
  stage.scene.add(group);
  return { group, tile, spark, light };
}
