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

// Who stands in front of whom, for the tags in the Coach Cam (26 December 2026: "Senior" was written across Karen's forehead, a chip on
// Carl's back: a tag of somebody hidden behind a near person was drawn on that person). The screen boxes of the few people near the eye,
// as they stand this frame, in CSS pixels. Nothing is read from the page and nothing is made: the numbers are written into one array.
// (as wide and as tall as their heads, hair and all: at 0.4 m a guest's tag still stood on the side of Karen's hair)
export const COVER = { near: 5.5, tall: 1.84, wide: 0.54, head: 0.3, behind: 0.8, most: 10 };

export class TagCover {
  constructor() {
    // left, top, right, bottom, how far from the eye, and where on the deck it stands
    this.boxes = new Float32Array(COVER.most * 7);
    this.count = 0;
    this.width = 0;
    this.height = 0;
    this.camera = null;
    this.eye = new THREE.Vector3();
    this.point = new THREE.Vector3();
    this.stand = new THREE.Vector3();
    this.look = (g) => this.person(g);
  }
  fill(camera, width, height, people, visitors, coaches, mine) {
    this.camera = camera;
    this.width = width;
    this.height = height;
    this.count = 0;
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    people?.forEach(this.look);
    visitors?.forEach(this.look);
    if (coaches)
      for (let i = 0; i < coaches.length; i++) if (i !== mine && coaches[i]) this.person(coaches[i]);
    return this;
  }
  person(g) {
    if (!g?.visible || !g.position || this.count >= COVER.most) return;
    // (where they stand in this frame: their own matrix is the last drawn frame's, and somebody just come had none)
    this.stand.copy(g.position);
    if (g.parent) this.stand.applyMatrix4(g.parent.matrixWorld);
    const { x, y, z } = this.stand,
      away = Math.hypot(x - this.eye.x, z - this.eye.z);
    if (away > COVER.near) return;
    // (in front of the eye: the camera looks along -z of its own matrix)
    const c = this.camera.matrixWorld.elements,
      ahead = -((x - this.eye.x) * c[8] + (y + 1 - this.eye.y) * c[9] + (z - this.eye.z) * c[10]);
    if (ahead < 0.2) return;
    const top = this.point.set(x, y + COVER.tall, z).project(this.camera),
      tx = (top.x * 0.5 + 0.5) * this.width,
      ty = (0.5 - top.y * 0.5) * this.height,
      foot = this.point.set(x, y, z).project(this.camera),
      fx = (foot.x * 0.5 + 0.5) * this.width,
      fy = (0.5 - foot.y * 0.5) * this.height,
      // (as wide as a body is at its distance, whatever the tilt of the eye)
      half = (COVER.wide * this.camera.projectionMatrix.elements[0] * this.width) / (2 * ahead),
      at = this.count++ * 7,
      b = this.boxes;
    b[at] = Math.min(tx, fx) - half;
    b[at + 1] = Math.min(ty, fy);
    b[at + 2] = Math.max(tx, fx) + half;
    b[at + 3] = Math.max(ty, fy);
    b[at + 4] = away;
    b[at + 5] = x;
    b[at + 6] = z;
  }
  // Whether a tag (its box on screen) of somebody at x, z should stand aside: it lies on a person much nearer than its owner, or on the
  // face of a near person. Its owner's own face counts too, unless the tag may lie there (`free`): it carries the hold-E wheel, or it is in
  // its own place over them, not pushed down onto them by the top of the picture (a swimmer's floats low over the water, one on the
  // massage table's low over the table: inside the standing body this reckons with).
  covers(left, top, right, bottom, x, z, free = false) {
    if (!this.count) return false;
    const owner = Math.hypot(x - this.eye.x, z - this.eye.z),
      b = this.boxes;
    for (let i = 0; i < this.count; i++) {
      const at = i * 7,
        own = Math.hypot(b[at + 5] - x, b[at + 6] - z) < 0.3;
      if (own && free) continue;
      const behind = !own && b[at + 4] < owner - COVER.behind,
        // (the face: the head's part of the body's box)
        foot = behind ? b[at + 3] : b[at + 1] + (b[at + 3] - b[at + 1]) * COVER.head;
      if (!behind && !(own || b[at + 4] < owner + COVER.behind)) continue;
      // (a face matters where the person is large on the screen: within reach of a tag's own size)
      if (!behind && b[at + 4] > 3) continue;
      if (right > b[at] && left < b[at + 2] && bottom > b[at + 1] && top < foot) return true;
    }
    return false;
  }
}
