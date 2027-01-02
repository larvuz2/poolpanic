// The PLANT ROOM door on Senior Aqua Fit's deck (senior.mjs, 2 January 2027), in the conservatory's own style: a leaf of
// bottle-green panels with a brass plate at its foot and a small etched window, a cream surround like the wall's pilasters, the
// enamel sign lettered as the club's own, and an opal globe each side. Lit as the deck is, so its materials are the venue's kind.
import { THREE } from "../kit.mjs";
import { mergeGeometries } from "../../assets/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "../../assets/RoundedBoxGeometry.js";
import { makeSigns } from "./senior-kit.mjs";

const GREEN = 0x1c503a,
  PANEL = 0x246346,
  BRASS = 0xd3a13a,
  CREAM = 0xeadfc2,
  GLASS = 0xbfdccd;

// Boxes and rods gathered into one mesh (one draw for a whole group: paint and brass share a satin finish).
function maker() {
  const parts = [],
    colour = new THREE.Color();
  const add = (geometry, hex, x, y, z) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    geometry.dispose();
    g.deleteAttribute("uv");
    g.translate(x, y, z);
    colour.set(hex);
    const n = g.attributes.position.count,
      c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.set([colour.r, colour.g, colour.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    parts.push(g);
  };
  return {
    box(w, h, d, hex, x, y, z, r = 0.015) {
      add(new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2, h / 2, d / 2)), hex, x, y, z);
    },
    brass(geometry, x, y, z) {
      add(geometry, BRASS, x, y, z);
    },
    meshes(to) {
      const g = mergeGeometries(parts);
      for (const one of parts) one.dispose();
      const mesh = new THREE.Mesh(
        g,
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.25 }),
      );
      mesh.receiveShadow = true;
      to.add(mesh);
    },
  };
}

// The leaf, 1.05 by 2.25, hung on its left: the group returned stands at the hinge and turns about it.
export function plantDoorLeaf() {
  const leaf = new THREE.Group();
  leaf.position.x = -0.525;
  const M = maker(),
    x = 0.525;
  M.box(1.05, 2.25, 0.09, GREEN, x, 1.125, 0.02);
  for (const [y, high] of [
    [0.66, 0.6],
    [1.72, 0.76],
  ])
    for (const dx of [-0.24, 0.24]) M.box(0.36, high, 0.04, PANEL, x + dx, y, 0.07);
  M.box(0.4, 0.54, 0.02, BRASS, x, 1.76, 0.095);
  M.box(0.31, 0.45, 0.02, GLASS, x, 1.76, 0.105);
  // (the etching: a lattice across the glass)
  for (const dx of [-0.08, 0, 0.08]) M.box(0.012, 0.45, 0.004, 0xe9f4ec, x + dx, 1.76, 0.117, 0);
  for (const dy of [-0.12, 0, 0.12]) M.box(0.31, 0.012, 0.004, 0xe9f4ec, x, 1.76 + dy, 0.118, 0);
  M.brass(new THREE.BoxGeometry(0.94, 0.24, 0.016), x, 0.17, 0.075);
  M.brass(new THREE.CylinderGeometry(0.028, 0.028, 0.3, 10).rotateZ(Math.PI / 2), x + 0.3, 1.14, 0.14);
  for (const dx of [0.17, 0.43])
    M.brass(new THREE.CylinderGeometry(0.018, 0.018, 0.08, 8).rotateX(Math.PI / 2), x + dx, 1.14, 0.1);
  M.meshes(leaf);
  return leaf;
}

export function plantDeckDoor(w, door) {
  const still = new THREE.Group();
  still.position.copy(door.position);
  still.rotation.copy(door.rotation);
  const M = maker();
  // the surround: two cream piers with caps, a lintel and a little cornice, a stone step
  for (const x of [-0.64, 0.64]) {
    M.box(0.19, 2.34, 0.18, CREAM, x, 1.17, 0.02, 0.03);
    M.box(0.25, 0.2, 0.22, CREAM, x, 0.1, 0.02, 0.03);
    M.box(0.25, 0.12, 0.22, CREAM, x, 2.36, 0.02, 0.03);
    for (const dx of [-0.045, 0, 0.045]) M.box(0.016, 1.9, 0.01, 0xd6c8a4, x + dx, 1.22, 0.115, 0);
  }
  M.box(1.56, 0.14, 0.22, CREAM, 0, 2.48, 0.03, 0.04);
  // (the frame between the piers: a head over the leaf and a jamb each side, so that no wall shows round the door)
  M.box(1.14, 0.17, 0.12, 0xe0d3b0, 0, 2.345, 0.02, 0.01);
  for (const x of [-0.545, 0.545]) M.box(0.035, 2.27, 0.08, 0xe0d3b0, x, 1.135, 0, 0.005);
  M.box(1.5, 0.05, 0.34, CREAM, 0, 0.025, 0.08);
  M.brass(new THREE.BoxGeometry(1.5, 0.025, 0.24), 0, 2.565, 0.04);
  // the sign's board
  M.box(1.36, 0.44, 0.06, 0x3b2a18, 0, 2.8, 0.01, 0.03);
  // an opal globe each side, on a brass arm (the two globes one mesh)
  const globes = [];
  for (const x of [-0.9, 0.9]) {
    M.brass(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 12).rotateX(Math.PI / 2), x, 1.62, 0.0);
    M.brass(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8).rotateX(Math.PI / 2), x, 1.62, 0.08);
    M.brass(new THREE.CylinderGeometry(0.075, 0.03, 0.07, 12), x, 1.67, 0.15);
    globes.push(new THREE.SphereGeometry(0.11, 16, 12).translate(x, 1.8, 0.15));
  }
  still.add(new THREE.Mesh(mergeGeometries(globes), new THREE.MeshBasicMaterial({ color: 0xfff0c8 })));
  for (const one of globes) one.dispose();
  M.meshes(still);
  const signs = makeSigns(w);
  if (signs) {
    const plate = new THREE.Mesh(signs.plate("plant", 1.28, 0.4), signs.material);
    plate.position.set(0, 2.8, 0.045);
    still.add(plate);
  }
  w.scene.add(still);
}
