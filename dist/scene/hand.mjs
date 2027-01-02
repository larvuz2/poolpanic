// The player's hand on the stations (2 January 2027, the creator: "maybe if I click on the thing, the fin station, I can move it
// around… Same as Overcooked"): press on a station and move, or hold it a moment, and it lifts off the floor and follows the
// pointer (the crosshair in the Coach Cam), with its footprint under it, green where it will land and red where it cannot; let
// go and it comes down there. Esc or the right button puts it back. A short click still does what it did. The simulation is only
// told when it is let go (`moveStation`); everything before that is on screen only (scene/parts.mjs).
import { THREE } from "./kit.mjs";
import { lift } from "./parts.mjs";
import { movables, canPlace, nearestPlace, footprintOf, placeOf } from "../layout.mjs";

export const HAND = {
  drag: 10, // pixels the pointer moves before a press becomes a drag
  hold: 0.2, // seconds a still press takes to lift
  height: 0.35,
  reach: 12, // metres, in the Coach Cam
  ease: 0.25, // seconds a thing moved by someone else takes to get there
  settle: 0.16, // seconds to come down
};
const GREEN = 0x5be37a,
  RED = 0xff5a4d;
const smooth = (t) => t * t * (3 - 2 * t);

export class StationHand {
  constructor(world) {
    this.world = world;
    this.press = null; // {key, x, y, t, moved}
    this.held = null; // the key in hand
    this.eases = new Map(); // key -> {x, z, height, t, time}: a thing on its way to where its part now is
    this.at = { x: 0, z: 0 }; // where the pointed place is
    this.land = { x: 0, z: 0 }; // where it would come down
    this.near = { x: 0, z: 0 };
    this.offset = { x: 0, z: 0 };
    this.box = { x: 0, z: 0, hx: 0, hz: 0 };
    this.shown = { x: 0, z: 0 }; // where the held thing hovers
    this.ndc = new THREE.Vector2();
    this.floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.point = new THREE.Vector3();
    this.ok = false;
    this.time = 0;
  }

  // Made with the pool (never mid-shift): the footprint's fill and edge.
  build() {
    const w = this.world,
      plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      edge = new THREE.EdgesGeometry(plane),
      fill = new THREE.MeshBasicMaterial({
        color: GREEN,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      }),
      line = new THREE.LineBasicMaterial({ color: GREEN, transparent: true, opacity: 0.95 });
    this.mark = new THREE.Group();
    this.mark.name = "station-footprint";
    this.mark.add(new THREE.Mesh(plane, fill), new THREE.LineSegments(edge, line));
    this.mark.children.forEach((c) => (c.renderOrder = 3));
    this.mark.visible = false;
    this.fill = fill;
    this.line = line;
    w.scene.add(this.mark);
    (w.liveProps ||= []).push(this.mark);
    this.press = null;
    this.held = null;
    this.eases.clear();
  }

  // ---- which thing is under the pointer ------------------------------------------------------------------------------------
  // The floor under (nx, ny) of `camera`, into `point`.
  floorAt(nx, ny, reach = Infinity) {
    const w = this.world,
      ray = w.raycaster;
    this.ndc.set(nx, ny);
    ray.setFromCamera(this.ndc, w.viewMode === "coach" ? w.coachCam.camera : w.camera);
    const hit = ray.ray.intersectPlane(this.floor, this.point);
    if (!hit) return null;
    const o = ray.ray.origin,
      d = Math.hypot(hit.x - o.x, hit.z - o.z);
    if (d > reach) hit.set(o.x + ((hit.x - o.x) / d) * reach, 0, o.z + ((hit.z - o.z) / d) * reach);
    return hit;
  }
  // The key of the station under (nx, ny): its hit box (or board, or ring), else its footprint on the floor.
  pick(nx, ny) {
    const w = this.world,
      sim = w.drag?.sim();
    if (!sim || !w.drag.allowed()) return null;
    const floor = this.floorAt(nx, ny, w.viewMode === "coach" ? HAND.reach : Infinity);
    const top = w.raycaster.intersectObjects(w.clickables, false)[0];
    if (top) {
      const key = top.object.userData.part;
      return key && w.parts?.has(key) && (w.viewMode !== "coach" || top.distance <= HAND.reach) ? key : null;
    }
    if (!floor) return null;
    for (const item of movables(sim.venue)) {
      if (!w.parts?.has(item.key)) continue;
      const p = placeOf(sim.venue, item.key),
        b = footprintOf(sim.venue, item.key, p.x, p.z, this.box);
      if (Math.abs(floor.x - b.x) < b.hx + 0.15 && Math.abs(floor.z - b.z) < b.hz + 0.15) return item.key;
    }
    return null;
  }

  // ---- the pointer -----------------------------------------------------------------------------------------------------------
  down(nx, ny, x, y) {
    const key = this.pick(nx, ny);
    this.press = key ? { key, x, y, t: 0, moved: false } : null;
    this.ndc.set(nx, ny);
    this.nx = nx;
    this.ny = ny;
    return !!key;
  }
  // The pointer has moved (`drags`: moving it picks the thing up; in the Coach Cam a drag looks around instead). True when the
  // hand has taken it.
  move(nx, ny, x, y, drags = true) {
    this.nx = nx;
    this.ny = ny;
    const p = this.press;
    if (p && !this.held && Math.hypot(x - p.x, y - p.y) > HAND.drag) {
      if (drags) {
        p.moved = true;
        this.grab(p.key);
      } else this.press = null;
    } else if (p && this.held && Math.hypot(x - p.x, y - p.y) > HAND.drag) p.moved = true;
    return !!this.held;
  }
  // The button let go. True when the hand used it (no click follows); a thing only held and set back still counts as a click.
  up() {
    const p = this.press;
    this.press = null;
    if (!this.held) return false;
    const key = this.held,
      w = this.world,
      sim = w.drag.sim(),
      now = placeOf(sim.venue, key),
      still = p && !p.moved;
    this.held = null;
    this.mark.visible = false;
    const from = { x: this.shown.x, z: this.shown.z },
      good =
        this.ok && !still && (Math.abs(this.land.x - now.x) > 0.01 || Math.abs(this.land.z - now.z) > 0.01);
    if (good) w.drag.move(key, this.land.x, this.land.z);
    // (down from where it hovers to where it stands now: the simulation's answer in a co-op guest's shift comes a little later)
    const to = good ? this.land : now;
    this.easeFrom(key, from.x, from.z, HAND.height, HAND.settle);
    w.drag.sound(good || still ? "station-drop" : "station-back", to.x, to.z);
    return !still;
  }
  cancel() {
    this.press = null;
    if (!this.held) return;
    const key = this.held;
    this.held = null;
    this.mark.visible = false;
    this.easeFrom(key, this.shown.x, this.shown.z, HAND.height, HAND.ease);
    this.world.drag?.sound("station-back", this.shown.x, this.shown.z);
  }
  grab(key) {
    const w = this.world,
      sim = w.drag?.sim();
    if (!sim || !w.drag.allowed()) return;
    const p = placeOf(sim.venue, key),
      floor = this.floorAt(this.nx, this.ny, w.viewMode === "coach" ? HAND.reach : Infinity);
    this.held = key;
    this.eases.delete(key);
    this.time = 0;
    // (it does not jump to the pointer: it keeps the spot it was taken by, no further off than a long stride)
    const dx = floor ? p.x - floor.x : 0,
      dz = floor ? p.z - floor.z : 0,
      far = Math.hypot(dx, dz),
      k = far > 1.5 ? 1.5 / far : 1;
    this.offset.x = dx * k;
    this.offset.z = dz * k;
    this.shown.x = this.land.x = p.x;
    this.shown.z = this.land.z = p.z;
    w.drag.sound("station-lift", p.x, p.z);
  }

  // A part that has just been arranged somewhere else comes there from (x, z).
  easeFrom(key, x, z, height = 0, time = HAND.ease) {
    this.eases.set(key, { x, z, height, t: 0, time });
  }

  // ---- every frame ------------------------------------------------------------------------------------------------------------
  update(sim, dt) {
    const w = this.world;
    if (this.press && !this.held) {
      this.press.t += dt;
      if (this.press.t >= HAND.hold) this.grab(this.press.key);
    }
    if (this.held && (!w.drag?.allowed() || !w.parts?.has(this.held))) this.cancel();
    if (this.held) this.hover(sim, dt);
    for (const [key, e] of this.eases) {
      e.t += dt;
      const k = smooth(Math.min(1, e.t / e.time)),
        to = placeOf(sim.venue, key);
      // (the last frame exactly where it stands, so it is as arranged, turn and all)
      lift(
        w,
        key,
        k < 1 ? e.x + (to.x - e.x) * k : to.x,
        k < 1 ? e.z + (to.z - e.z) * k : to.z,
        e.height * (1 - k),
      );
      if (k < 1) continue;
      this.eases.delete(key);
      if (e.height) {
        w.drag?.sound("station-landed", to.x, to.z);
        w.fx?.dust(to.x, to.z, 6, 0.4);
      }
      w.picture?.shadows.drop();
    }
  }
  hover(sim, dt) {
    const w = this.world,
      key = this.held,
      coach = w.viewMode === "coach",
      floor = coach ? this.floorAt(0, 0, HAND.reach) : this.floorAt(this.nx, this.ny);
    if (!floor) return;
    this.time += dt;
    const at = this.at;
    at.x = Math.round((floor.x + this.offset.x) * 20) / 20;
    at.z = Math.round((floor.z + this.offset.z) * 20) / 20;
    let found = canPlace(sim, key, at.x, at.z) ? at : nearestPlace(sim, key, at.x, at.z, this.near);
    this.ok = !!found;
    const land = found || at;
    this.land.x = land.x;
    this.land.z = land.z;
    // (the thing follows the pointer closely; the footprint says where it will come down)
    const k = w.reducedMotion?.matches ? 1 : Math.min(1, dt * 18);
    this.shown.x += (at.x - this.shown.x) * k;
    this.shown.z += (at.z - this.shown.z) * k;
    const wobble = w.reducedMotion?.matches ? 0 : Math.sin(this.time * 9) * 0.035;
    lift(w, key, this.shown.x, this.shown.z, HAND.height, wobble);
    const b = footprintOf(sim.venue, key, land.x, land.z, this.box);
    this.mark.visible = true;
    this.mark.position.set(b.x, 0.045, b.z);
    this.mark.scale.set(b.hx * 2, 1, b.hz * 2);
    const color = this.ok ? GREEN : RED;
    this.fill.color.setHex(color);
    this.line.color.setHex(color);
  }
}
