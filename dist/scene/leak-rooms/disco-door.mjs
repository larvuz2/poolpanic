// The Aqua Disco's PLANT ROOM doors (2 January 2027): violet enamel with a round porthole like the entrance's, on the deck in a
// stepped gold surround with its deco sign, two warm globes and a line of bulbs that runs while there is a leak; and the wall made
// ready for it (the banquette there goes, a cocktail table stays each side, the SYNCHRO NIGHT poster moves one bay along).
import { THREE } from "../kit.mjs";
import { mergeGeometries } from "../../assets/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "../../assets/RoundedBoxGeometry.js";
import { litMaterial } from "../leak-light.mjs";
import { cutBaked, movePieces } from "../dressed.mjs";
import { LEAK_BASE, LANDING, UPPER_DOOR, ROOM } from "../../leak-plan.mjs";
import { doorSign } from "./disco-signs.mjs";

const GOLD = 0xe6b24a,
  GOLD_DEEP = 0x9a6a22,
  ENAMEL = 0x5a2590,
  ENAMEL_LIGHT = 0x7a3ab8,
  INK = 0x140a22;

// Shapes in one mesh, each its colour.
function painted() {
  const parts = [],
    colour = new THREE.Color();
  const add = (geo, hex, x, y, z, rx = 0, rz = 0) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute("uv");
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    colour.set(hex);
    const n = g.attributes.position.count,
      c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.set([colour.r, colour.g, colour.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    parts.push(g);
  };
  return {
    add,
    box: (w, h, d, hex, x, y, z, r = 0.015) =>
      add(new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2, h / 2, d / 2)), hex, x, y, z),
    mesh(material) {
      const geometry = mergeGeometries(parts);
      for (const g of parts) g.dispose();
      return new THREE.Mesh(geometry, material);
    },
  };
}
const enamel = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.15 });

// The leaf, 1.05 x 2.25, its middle at x 0, its foot at y 0, facing +z.
function leafShape() {
  const p = painted();
  p.box(1.03, 2.22, 0.09, ENAMEL, 0, 1.12, 0, 0.03);
  // (two raised panels, gold beaded)
  for (const [y, h] of [
    [0.55, 0.72],
    [1.55, 1.05],
  ]) {
    p.box(0.8, h, 0.03, GOLD_DEEP, 0, y, 0.045);
    p.box(0.74, h - 0.06, 0.04, ENAMEL_LIGHT, 0, y, 0.048);
  }
  p.add(new THREE.TorusGeometry(0.23, 0.045, 8, 24), GOLD, 0, 1.66, 0.09);
  p.add(new THREE.CircleGeometry(0.21, 24), 0x6fdcff, 0, 1.66, 0.082);
  p.add(new THREE.CircleGeometry(0.09, 16), 0xd8f6ff, -0.07, 1.73, 0.084);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    p.add(new THREE.SphereGeometry(0.018, 6, 4), INK, Math.cos(a) * 0.23, 1.66 + Math.sin(a) * 0.23, 0.128);
  }
  // the push bar and the kick plate
  p.add(new THREE.CylinderGeometry(0.032, 0.032, 0.72, 10), GOLD, 0, 1.06, 0.13, 0, Math.PI / 2);
  for (const x of [-0.33, 0.33]) p.box(0.06, 0.1, 0.09, GOLD_DEEP, x, 1.06, 0.08);
  p.box(0.92, 0.18, 0.02, GOLD, 0, 0.12, 0.052);
  return p;
}

// On the deck: the leaf on its hinge, so that it swings as a coach goes through (leak-view.mjs turns what this returns).
export function deckLeaf(w) {
  const hinge = new THREE.Group(),
    mesh = leafShape().mesh(enamel());
  mesh.position.x = 0.52;
  mesh.receiveShadow = true;
  hinge.position.x = -0.52;
  hinge.add(mesh);
  w.liveProps.push(hinge);
  return hinge;
}

// At the top of the stairs: the same leaf in the room's light, a gold frame round it and the sign over it.
export function upperDoor(w, art) {
  const g = new THREE.Group(),
    p = leafShape();
  for (const x of [-0.62, 0.62]) p.box(0.12, 2.38, 0.14, GOLD, x, 1.19, 0);
  p.box(1.5, 0.12, 0.16, GOLD, 0, 2.38, 0);
  p.box(1.15, 0.09, 0.14, GOLD_DEEP, 0, 2.48, 0);
  const m = enamel();
  g.add(p.mesh(litMaterial(m, art.U, art.dress, "door")));
  g.position.set(UPPER_DOOR.x, LANDING.top, ROOM.minZ + 0.07); // (its sign is one of the room's: disco-shell.mjs)
  return g;
}

// On the deck: the stepped gold surround, the sign, the globes and the running bulbs. One mesh of paint, one of light, the sign.
export function surround(w, door) {
  const still = new THREE.Group();
  still.name = "plant-room-surround";
  still.position.copy(door.position);
  still.rotation.copy(door.rotation);
  const p = painted();
  // three steps of gold, each behind and outside the last
  for (const [out, top, depth, hex] of [
    [0.6, 2.37, 0.2, GOLD],
    [0.72, 2.5, 0.14, GOLD_DEEP],
    [0.84, 2.6, 0.08, GOLD],
  ]) {
    for (const s of [-1, 1]) p.box(0.12, top, depth, hex, s * out, top / 2, -0.07 + depth / 2);
    p.box(out * 2 + 0.12, 0.12, depth, hex, 0, top, -0.07 + depth / 2);
  }
  p.box(1.5, 0.04, 0.34, INK, 0, 0.02, 0.08);
  p.box(1.34, 0.045, 0.3, GOLD, 0, 0.035, 0.08);
  // the globes on their arms
  for (const s of [-1, 1]) {
    p.box(0.05, 0.05, 0.2, GOLD, s * 0.98, 1.88, 0.02);
    p.add(new THREE.CylinderGeometry(0.06, 0.04, 0.07, 10), GOLD, s * 0.98, 1.92, 0.12);
  }
  const frame = p.mesh(enamel());
  frame.receiveShadow = true;
  still.add(frame);

  // the bulbs round the surround and the two globes, in one mesh: lit by their own shader
  const bulbs = [],
    place = (x, y, z, r, order) => {
      const g = new THREE.SphereGeometry(r, 8, 6).toNonIndexed();
      g.deleteAttribute("uv");
      g.translate(x, y, z);
      g.setAttribute(
        "order",
        new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(order), 1),
      );
      bulbs.push(g);
    };
  let k = 0;
  for (let i = 0; i < 10; i++) place(-0.72, 0.28 + i * 0.23, 0.09, 0.034, k++);
  for (let i = 0; i < 8; i++) place(-0.6 + i * 0.171, 2.5, 0.09, 0.034, k++);
  for (let i = 9; i >= 0; i--) place(0.72, 0.28 + i * 0.23, 0.09, 0.034, k++);
  for (const s of [-1, 1]) place(s * 0.98, 2.04, 0.12, 0.1, -1);
  const u = { uTime: { value: 0 }, uOn: { value: 0 } };
  const lights = new THREE.Mesh(
    mergeGeometries(bulbs),
    new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: `attribute float order; varying float vOrder; varying vec3 vN;
void main() { vOrder = order; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uTime, uOn; varying float vOrder; varying vec3 vN;
void main() {
  float run = step(0.5, fract(vOrder / 4.0 - uTime * 2.4));
  float k = vOrder < 0.0 ? 1.25 : mix(0.55, 0.28 + 1.3 * run, uOn);
  gl_FragColor = vec4(vec3(1.0, 0.72, 0.36) * k * (0.75 + 0.35 * max(vN.z, 0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    }),
  );
  for (const g of bulbs) g.dispose();
  still.add(lights);
  (w.updaters || []).push((time, dt, world, sim) => {
    const L = sim?.leak;
    u.uTime.value = time;
    u.uOn.value = L && (L.stage === "leaking" || L.stage === "empty") ? 1 : 0;
  });
  const sign = doorSign(w);
  if (sign) {
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.75),
      new THREE.MeshBasicMaterial({ map: sign, transparent: true }),
    );
    plate.position.set(0, 2.97, 0.12);
    still.add(plate);
  }
  w.scene.add(still);
}

// The club's back wall made ready for the door, as whole pieces of its model: the two cocktail tables go out to the door's sides,
// the banquette between them goes, and the SYNCHRO NIGHT poster moves a bay along, beside DISCO RULES.
const FACE = -16.12;
export function makeRoom(w, venue) {
  const root = w.scene.getObjectByName("discoclub");
  if (!root) return; // (the classic disco has nothing on this wall)
  const d = venue.leak.door,
    classes = new Set();
  root.traverse(
    (o) => o.isMesh && classes.add((o.material?.name || "").replace(/^(H_|dressed:)/, "").replace(/_n$/, "")),
  );
  const small = (b) => b.max.x - b.min.x < 0.75 && b.max.z - b.min.z < 0.75;
  for (const [from, to] of [
    [d.x - 0.7, d.x - 1.45],
    [d.x + 0.77, d.x + 1.45],
  ])
    movePieces(
      root,
      { x: from, z: FACE + 0.94, hx: 0.34, hz: 0.34 },
      { minY: -0.1, classes: [...classes], fits: small },
      (v) => {
        v.x += to - from;
      },
    );
  cutBaked(root, { x: d.x, z: FACE + 0.36, hx: 1.79, hz: 0.38 }, { minY: 0.004, maxY: 1.3, whole: 0.04 });
  movePieces(
    root,
    { x: d.x, z: FACE + 0.06, hx: 0.8, hz: 0.14 },
    { minY: 1.4, under: 3.3, classes: [...classes] },
    (v) => {
      v.x += 3.2;
    },
  );
}
