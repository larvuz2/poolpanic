// What comes within arm's length of the Coach Cam's eye is not drawn (26 December 2026: at Sharkfin Beach a guest's swim tube filled the whole
// screen for a moment). Two rules, over the guests, the visitors and the other coaches near the eye only:
//   a body standing in the eye's own space (its middle within BODY of it on the deck) goes as a whole, so it is never seen from inside;
//   else any rigid thing they wear or carry (a tube, a board, a bucket) that reaches within REACH of the eye goes by itself.
// `hide` is called before the frame is drawn and `show` after it, so nothing else ever sees a thing hidden. Nothing is made in a frame.
import { THREE } from "./kit.mjs";

export const NEAR_EYE = { body: 0.48, reach: 0.55, small: 0.22, far: 2.6 };

export class NearEye {
  constructor() {
    this.hidden = [];
    this.count = 0;
    this.eye = new THREE.Vector3();
    this.at = new THREE.Vector3();
    this.look = (g) => this.person(g);
  }
  hide(camera, people, visitors, coaches, mine) {
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    people?.forEach(this.look);
    visitors?.forEach(this.look);
    if (coaches)
      for (let i = 0; i < coaches.length; i++) if (i !== mine && coaches[i]) this.person(coaches[i]);
  }
  show() {
    for (let i = 0; i < this.count; i++) {
      this.hidden[i].visible = true;
      this.hidden[i] = null;
    }
    this.count = 0;
  }
  put(o) {
    o.visible = false;
    this.hidden[this.count++] = o;
  }
  person(g) {
    if (!g?.visible || !g.matrixWorld) return;
    const m = g.matrixWorld.elements,
      dx = m[12] - this.eye.x,
      dz = m[14] - this.eye.z,
      flat = dx * dx + dz * dz;
    if (flat > NEAR_EYE.far * NEAR_EYE.far) return;
    const up = this.eye.y - m[13];
    if (flat < NEAR_EYE.body * NEAR_EYE.body && up > -0.4 && up < 2.1) return this.put(g);
    this.walk(g);
  }
  walk(o) {
    const list = o.children;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (!c.visible) continue;
      if (c.isMesh && !c.isSkinnedMesh && c.geometry && this.reaches(c)) this.put(c);
      else if (c.children.length) this.walk(c);
    }
  }
  reaches(mesh) {
    const geometry = mesh.geometry;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    const sphere = geometry.boundingSphere,
      radius = sphere.radius * mesh.matrixWorld.getMaxScaleOnAxis();
    if (!(radius >= NEAR_EYE.small)) return false;
    return (
      this.at.copy(sphere.center).applyMatrix4(mesh.matrixWorld).distanceTo(this.eye) - radius <
      NEAR_EYE.reach
    );
  }
}
