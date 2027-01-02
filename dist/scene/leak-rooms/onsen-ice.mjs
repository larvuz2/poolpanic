// The furnace room's frozen floor and the spikes of ice that grow out of it (where each one stands: ../../leak-rooms/ice.mjs).
// (A stand-in: plain cones that shrink all at once.)
import { THREE } from "../kit.mjs";
import { iceSpikes } from "../../leak-rooms/ice.mjs";
import { iceLeft } from "../../incidents/leak.mjs";
import { SHELL } from "../../leak-plan.mjs";
import { VIS } from "../leak-room-frame.mjs";

// The room's floor (leak-art.mjs `bed`: the mesh it returns lies at y = 0), and the spikes beside it.
export function buildIce(ctx) {
  const { live, plan } = ctx,
    floor = new THREE.Mesh(
      new THREE.PlaneGeometry(VIS.maxX - SHELL.nearX, VIS.maxZ - VIS.minZ).rotateX(-Math.PI / 2),
      ctx.lit(new THREE.MeshStandardMaterial({ color: 0x4f9fd0, roughness: 0.2 }), "ice-floor"),
    );
  floor.geometry.translate((SHELL.nearX + VIS.maxX) / 2, 0, (VIS.minZ + VIS.maxZ) / 2);
  const spikes = iceSpikes(plan),
    mesh = new THREE.InstancedMesh(
      new THREE.ConeGeometry(1, 1, 6).translate(0, 0.5, 0),
      ctx.lit(new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.15, flatShading: true }), "ice"),
      spikes.length,
    ),
    at = new THREE.Object3D();
  spikes.forEach((s, i) => {
    at.position.set(s.x, 0, s.z);
    at.rotation.set(Math.cos(s.turn) * s.lean, s.turn, Math.sin(s.turn) * s.lean);
    at.scale.set(s.r, s.h, s.r);
    at.updateMatrix();
    mesh.setMatrixAt(i, at.matrix);
  });
  mesh.frustumCulled = false;
  live.add(mesh);
  live.userData.ice = { mesh, left: 1 };
  return floor;
}
export function syncIce(w, art, sim) {
  const I = art.floor.parent.userData.ice;
  if (!I) return;
  const want = iceLeft(sim);
  I.left += (want - I.left) * (want ? 0.06 : 0.12);
  I.mesh.visible = I.left > 0.02;
  I.mesh.scale.y = Math.max(0.001, I.left);
}
