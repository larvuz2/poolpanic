// The big furnace of the hot springs' furnace room. (A stand-in: a dark drum with a glowing mouth.)
import { THREE } from "../kit.mjs";
import { furnaceFire } from "../../incidents/leak.mjs";

// The lamps the fire throws on the room, [x, y, z, reach, r, g, b] at full blaze: the first of the room's (onsen.mjs `lights`).
export const furnaceLights = (plan) => [
  [plan.crack.x - 0.9, 1.5, plan.crack.z, 11, 3.2, 1.35, 0.4],
  [plan.crack.x - 2.4, 2.6, plan.crack.z, 9, 1.4, 0.6, 0.2],
];
export function buildFurnace(ctx) {
  const { live, plan } = ctx,
    T = plan.tank;
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 2.1, T.maxX - T.minX, 40),
    ctx.lit(new THREE.MeshStandardMaterial({ color: 0x33373f, roughness: 0.5 }), "furnace"),
  );
  body.rotation.z = Math.PI / 2;
  body.position.set((T.minX + T.maxX) / 2, 2.4, 0);
  live.add(body);
  const mouth = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 1.2),
    new THREE.MeshBasicMaterial({ color: 0xff8a30 }),
  );
  mouth.rotation.y = -Math.PI / 2;
  mouth.position.set(T.minX - 0.02, plan.crack.y, 0);
  live.add(mouth);
  live.userData.furnace = { mouth, fire: 0.3, base: null };
}
export function syncFurnace(w, art, sim) {
  const F = art.floor.parent.userData.furnace,
    lamps = art.U.uPlantColour.value;
  if (!F) return;
  F.base ||= furnaceLights(art.plan);
  F.fire += (furnaceFire(sim) - F.fire) * 0.08;
  F.mouth.material.color.setRGB(0.25 + 2.2 * F.fire, 0.05 + 0.9 * F.fire, 0.02 + 0.2 * F.fire);
  F.base.forEach(([, , , , r, g, b], i) => lamps[i].set(r, g, b).multiplyScalar(0.12 + 0.88 * F.fire));
}
