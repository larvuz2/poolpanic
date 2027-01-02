// What is put down and thrown, on screen (dist/hands.mjs, 2 January 2027): everything lying about is the same model as in the
// coach's hands, laid flat; a thing in the air spins over in its arc and lands with a bounce and a puff; a thing a guest fell over
// skids away; and while the player aims, a dotted arc and a ring show where it will come down (green, gold on a guest who wants it).
// Every model is built ahead (`prepare`, from the shift's warm-up) and used again, so a pick-up or a throw builds nothing.
import { THREE } from "./kit.mjs";
import { HANDS, LONG, aimThrow, canLet } from "../hands.mjs";

// How many of each are built ahead: as many as can ever be lying or flying at once, so none is made in a shift. A kind not
// here is the only one of its tool (a life ring: one in each coach's throw). The endless ones: `HANDS.endless` lying and one in
// the air for each of three coaches; fins and tubes: the fullest rack's pairs; goggles: one a guest who has lost them.
const MORE = HANDS.endless + 3,
  AHEAD = {
    fins: 8,
    tube: 8,
    goggles: 8,
    lifering: 3,
    chlorine: MORE,
    relief: MORE,
    treats: MORE,
    tray: MORE,
  };
const FLAT = 1.6, // a model longer than it is thin by this much is laid down
  DOTS = 14,
  PUFFS = 6,
  GREEN = 0x5be08a,
  GOLD = 0xffcf3a;

// The player's camera looks from the pool's −x side, so what lies just past a piece of furniture (toward +x) cannot be seen.
function hiddenFromCamera(venue, f) {
  for (const o of venue.obstacles)
    if (o.kind !== "pool" && Math.abs(f.z - o.z) < o.hz && f.x > o.x && f.x - (o.x + o.hx) < 0.7) return true;
  return false;
}

export class HandsView {
  constructor(w) {
    this.w = w;
    this.pool = new Map(); // kind -> spare models
    this.live = new Map(); // a lying thing's id, or a flying one's -> its model
    this.seen = new Set();
    this.aim = { x: 0, z: 0, heading: 0, guest: null };
    this.ring = new THREE.RingGeometry(0.34, 0.44, 24);
    this.ring.rotateX(-Math.PI / 2);
    // (one box for every click target, made now: a box for each would be a new shape in the middle of a shift)
    this.box = new THREE.BoxGeometry(0.75, 0.7, 0.75);
    this.boxMaterial = new THREE.MeshBasicMaterial({ visible: false });
    this.nearMaterial = new THREE.MeshBasicMaterial({
      color: 0xfff1b8,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.behindMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      depthTest: false,
    });
    // the preview: dots along the arc, and a ring where it will come down
    this.dotMaterial = new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.95 });
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), this.dotMaterial, DOTS);
    this.dots.frustumCulled = false;
    this.target = new THREE.Mesh(
      this.ring,
      new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.9, depthTest: false }),
    );
    this.target.renderOrder = 5;
    this.dots.visible = this.target.visible = false;
    // (one group on the scene from the world's build; the models go on it only while a thing lies or flies)
    this.group = new THREE.Group();
    this.group.add(this.dots, this.target);
    w.scene.add(this.group);
    this.puffs = [];
    const disc = new THREE.CircleGeometry(0.3, 16);
    disc.rotateX(-Math.PI / 2);
    for (let i = 0; i < PUFFS; i++) {
      const m = new THREE.Mesh(
        disc,
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }),
      );
      m.visible = false;
      this.group.add(m);
      this.puffs.push({ m, t: 1 });
    }
    this.next = 0;
    this.m4 = new THREE.Matrix4();
    this.prepared = false;
  }
  // Built behind the shift's first frame: what this pool can have lying about.
  prepare() {
    if (this.prepared) return;
    this.prepared = true;
    const v = this.w.venue,
      kinds = ["skimmer", "lifering"];
    if (v.stations.fins) kinds.push(v.river || v.waves ? "tube" : "fins");
    for (const k of ["chlorine", "relief"]) if (v.stations[k]) kinds.push(k);
    kinds.push("goggles");
    for (const [k, fixture] of [
      ["mop", "mop"],
      ["fishnet", "fishNet"],
      ["flashlight", "flashlight"],
      ["medkit", "medkit"],
      ["treats", "treats"],
    ])
      if (v.fixtures?.[fixture]) kinds.push(k);
    if (v.chill || v.cruise) kinds.push("tray");
    for (const kind of kinds) for (let i = 0; i < (AHEAD[kind] || 1); i++) this.release(this.build(kind));
  }
  // The shift's warm-up: what is built ahead is drawn once, unseen (the arc and the puffs are hidden things of the scene, drawn
  // with the rest of them). The spare models are handed back to be put on the scene for that one frame and taken off again
  // (scene.mjs warmShaders).
  warm() {
    this.prepare();
    const spares = [];
    for (const list of this.pool.values())
      for (const g of list) {
        g.visible = true;
        spares.push(g);
      }
    return spares;
  }
  // The pool taken down: the spares are off the scene, so their shapes are let go of here (scene.mjs disposeUnseen).
  dispose() {
    for (const list of this.pool.values()) for (const g of list) g.traverse((o) => o.geometry?.dispose());
    this.box.dispose();
    this.pool.clear();
  }
  // A new model of a kind, laid flat, standing on the floor and centred on its origin (x and z).
  build(kind) {
    const w = this.w,
      held = w.carryObject(kind === "tube" ? "fins" : kind) || new THREE.Group(),
      // (the mop's model leans, its pole 21° off upright, and its head is a wide bush: stood up straight before it is laid
      // down, and flattened once it lies, or half of it is under the floor)
      mop = kind === "mop",
      item = new THREE.Group(),
      root = new THREE.Group(),
      lay = new THREE.Group(),
      centre = new THREE.Group();
    item.add(held);
    if (mop) item.rotation.z = -0.37;
    const box = new THREE.Box3(),
      part = new THREE.Box3();
    item.updateMatrixWorld(true);
    item.traverseVisible((o) => {
      if (!o.isMesh || o.material?.depthWrite === false) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.union(part.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
    });
    if (box.isEmpty()) box.set(new THREE.Vector3(-0.2, 0, -0.2), new THREE.Vector3(0.2, 0.3, 0.2));
    const size = box.getSize(new THREE.Vector3()).toArray(),
      order = [0, 1, 2].sort((a, b) => size[a] - size[b]),
      [thin, mid, long] = order,
      flat = size[long] / Math.max(0.01, size[thin]) >= FLAT;
    item.rotation.z = 0;
    centre.position.copy(box.getCenter(new THREE.Vector3())).negate();
    item.rotation.z = mop ? -0.37 : 0;
    centre.add(item);
    lay.add(centre);
    let height = size[1];
    if (flat) {
      // the thinnest side up, the longest along the way it was thrown
      const image = [null, null, null];
      image[thin] = new THREE.Vector3(0, 1, 0);
      image[long] = new THREE.Vector3(0, 0, 1);
      image[mid] = new THREE.Vector3(1, 0, 0);
      if (new THREE.Vector3().crossVectors(image[0], image[1]).dot(image[2]) < 0) image[mid].negate();
      lay.quaternion.setFromRotationMatrix(this.m4.makeBasis(image[0], image[1], image[2]));
      height = size[thin];
    }
    // (long things at the length a guest falls over them, LONG; small things a little bigger than in the hand, to be seen from
    // the game's camera)
    const scale = LONG[kind] ? LONG[kind] / Math.max(0.1, size[long]) : size[long] < 0.45 ? 1.25 : 1;
    lay.scale.setScalar(scale);
    lay.position.y = mop ? 0.38 : (height * scale) / 2 + 0.02;
    const squash = new THREE.Group();
    if (mop) squash.scale.y = 0.35;
    squash.add(lay);
    root.add(squash);
    const half = LONG[kind] ? LONG[kind] / 2 : 0.3;
    const hit = new THREE.Mesh(this.box, this.boxMaterial);
    hit.scale.z = Math.max(1, (half * 2) / 0.75);
    hit.position.y = 0.3;
    hit.userData = { kind: "clutter", id: 0 };
    root.add(hit);
    // one drawn through the furniture, for what came down behind it (seen from the player's camera)
    const behind = new THREE.Mesh(this.ring, this.behindMaterial);
    behind.position.y = 0.03;
    behind.renderOrder = 4;
    behind.visible = false;
    root.add(behind);
    // a soft ring under it while a coach is beside it
    const near = new THREE.Mesh(this.ring, this.nearMaterial);
    near.position.y = 0.025;
    near.visible = false;
    root.add(near);
    root.userData = {
      kind,
      lay,
      hit,
      near,
      behind,
      y: lay.position.y,
      born: 0,
      glasses: null,
      waste: null,
      fish: null,
    };
    root.userData.waste = held.getObjectByName("caught-waste") || null;
    root.userData.fish = held.getObjectByName("net-fish") || null;
    if (kind === "tray") {
      const glasses = [];
      held.traverse((o) => o.name === "tray-glass" && glasses.push(o));
      root.userData.glasses = glasses;
    }
    return root;
  }
  take(kind) {
    const spare = this.pool.get(kind);
    const g = spare?.length ? spare.pop() : this.build(kind);
    g.visible = true;
    this.w.scene.add(g);
    // (a click target only while it lies or flies: the spares are never in a list the game picks from)
    this.w.clickables.push(g.userData.hit);
    return g;
  }
  release(g) {
    const u = g.userData;
    g.visible = false;
    g.removeFromParent();
    u.hit.layers.mask = 0;
    const listed = this.w.clickables.indexOf(u.hit);
    if (listed >= 0) this.w.clickables.splice(listed, 1);
    u.near.visible = false;
    u.behind.visible = false;
    u.born = 0;
    // (straight and on its origin again, whatever its last flight turned it to)
    g.position.set(0, 0, 0);
    g.rotation.set(0, 0, 0);
    u.lay.position.y = u.y;
    let spare = this.pool.get(u.kind);
    if (!spare) this.pool.set(u.kind, (spare = []));
    spare.push(g);
  }
  kindOf(t) {
    const v = this.w.venue;
    return t.type === "fins" && (v.river || v.waves) ? "tube" : t.type;
  }
  dress(g, t) {
    const u = g.userData;
    if (u.waste) u.waste.visible = !!t.load;
    if (u.fish) u.fish.visible = !!t.load;
    if (u.glasses) for (let i = 0; i < u.glasses.length; i++) u.glasses[i].visible = i < (t.glasses || 0);
  }
  sync(sim, time, dt) {
    const seen = this.seen;
    seen.clear();
    for (const f of sim.clutter) seen.add(f.id);
    for (const f of sim.flying || []) seen.add(f.id);
    // (what is gone goes back to the spares first: the model that flew is the one that lies, and nothing is built)
    for (const [id, g] of this.live)
      if (!seen.has(id)) {
        this.release(g);
        this.live.delete(id);
      }
    for (const f of sim.clutter) {
      let g = this.live.get(f.id);
      if (g && g.userData.kind !== this.kindOf(f)) {
        this.release(g);
        g = null;
      }
      if (!g) {
        g = this.take(this.kindOf(f));
        this.live.set(f.id, g);
        g.userData.born = 0.28;
        g.position.set(f.x, 0, f.z);
        g.userData.hit.userData.id = f.id;
        g.userData.hit.layers.mask = 1;
        g.userData.at = null;
      }
      // (asked again only when it has been moved)
      if (g.userData.at !== f.x + f.z) {
        g.userData.at = f.x + f.z;
        g.userData.behind.visible = hiddenFromCamera(sim.venue, f);
      }
      this.dress(g, f);
      // (a thing a guest fell over, or the ship's swell, slides to where the shift has it)
      const k = Math.min(1, dt * 11);
      g.position.x += (f.x - g.position.x) * k;
      g.position.z += (f.z - g.position.z) * k;
      g.rotation.set(0, f.angle ?? f.id * 1.3, 0);
      // (a small bounce as it lands)
      const u = g.userData;
      u.born = Math.max(0, u.born - dt);
      g.position.y = u.born > 0 ? Math.abs(Math.sin((u.born / 0.28) * Math.PI * 2)) * u.born * 0.6 : 0;
      let close = false;
      for (const c of sim.coaches || [sim.coach])
        close ||= !c.swimming && Math.hypot(c.x - f.x, c.z - f.z) < HANDS.pick + (LONG[f.type] || 0) / 2;
      u.near.visible = close;
      if (close) u.near.scale.setScalar(1 + Math.sin(time * 5) * 0.08);
    }
    for (const f of sim.flying || []) {
      let g = this.live.get(f.id);
      if (!g) {
        g = this.take(this.kindOf(f));
        this.live.set(f.id, g);
        g.userData.hit.layers.mask = 0;
      }
      this.dress(g, f);
      const k = Math.min(1, f.t / f.duration),
        d = Math.hypot(f.x - f.fromX, f.z - f.fromZ),
        high = 0.5 + d * 0.22;
      g.position.set(
        f.fromX + (f.x - f.fromX) * k,
        1.5 * (1 - k) + high * 4 * k * (1 - k),
        f.fromZ + (f.z - f.fromZ) * k,
      );
      g.rotation.set(0, f.angle, 0);
      // (end over end)
      g.rotateX(k * Math.PI * 2);
    }
    for (let i = 0; i < this.puffs.length; i++) {
      const p = this.puffs[i];
      if (!p.m.visible) continue;
      p.t += dt * 2.6;
      p.m.scale.setScalar(0.5 + p.t * 1.8);
      p.m.material.opacity = Math.max(0, 0.65 * (1 - p.t));
      if (p.t >= 1) p.m.visible = false;
    }
    this.syncAim(sim, time);
  }
  // A puff where something comes down (or is knocked): dust, or a splash of margarita.
  puff(x, z, color = 0xf3ead8) {
    const p = this.puffs[this.next++ % this.puffs.length];
    p.t = 0;
    p.m.visible = true;
    p.m.position.set(x, 0.06, z);
    p.m.material.color.set(color);
  }
  onEvent(e) {
    if (e.type === "thing-land" && !e.caught) this.puff(e.x, e.z, e.spilt ? 0xcfe86a : 0xf3ead8);
    else if (e.type === "thing-down") this.puff(e.x, e.z);
    else if (e.type === "trip" && e.from) this.puff(e.from.x, e.from.z);
  }
  // `w.aim`: null, or where the player is aiming: {ahead: true}, or {x, z} on the floor.
  syncAim(sim, time) {
    const aim = this.w.aim,
      show = !!aim && sim.status === "playing" && canLet(sim);
    this.dots.visible = this.target.visible = show;
    if (!show) return;
    // (the point under a mouse that stays put moves as the camera follows him: worked out each frame)
    const at = aim.screen ? this.w.aimAt(aim.screen[0], aim.screen[1]) : null,
      a = aimThrow(sim, at?.x, at?.z, this.aim),
      c = sim.coach,
      d = Math.hypot(a.x - c.x, a.z - c.z),
      high = 0.5 + d * 0.22,
      color = a.guest !== null ? GOLD : GREEN;
    this.dotMaterial.color.set(color);
    this.target.material.color.set(color);
    for (let i = 0; i < DOTS; i++) {
      const k = (i + 0.5 + ((time * 2.4) % 1)) / (DOTS + 0.5);
      this.m4.makeTranslation(
        c.x + (a.x - c.x) * k,
        1.5 * (1 - k) + high * 4 * k * (1 - k) + 0.05,
        c.z + (a.z - c.z) * k,
      );
      this.dots.setMatrixAt(i, this.m4);
    }
    this.dots.instanceMatrix.needsUpdate = true;
    this.target.position.set(a.x, 0.07, a.z);
    this.target.scale.setScalar((a.guest !== null ? 1.5 : 1) * (1 + Math.sin(time * 8) * 0.08));
  }
}
