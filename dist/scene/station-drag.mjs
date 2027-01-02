// The player's hand on the stations (2 January 2027, the creator: "maybe if I click on the thing, the fin station, I can move it
// around… Same as Overcooked"): press on a station and move, or hold it a moment, and it lifts off the floor and follows the
// pointer (the crosshair in the Coach Cam), with its footprint under it, green where it will land and red where it cannot; let
// go and it comes down there. Esc or the right button puts it back. A short click still does what it did. The simulation is only
// told when it is let go (`moveStation`); everything before that is on screen only (scene/parts.mjs).
import { THREE } from "./kit.mjs";
import { lift } from "./parts.mjs";
import { movables, canPlace, nearestPlace, footprintOf, placeOf, layoutOf } from "../layout.mjs";

export const HAND = {
  // A press becomes a drag when the pointer has gone `far` pixels at once, or `drag` pixels after `quick` seconds: a hurried,
  // sloppy click on a life ring or the mop is still a click.
  drag: 10,
  far: 24,
  quick: 0.15,
  hold: 0.2, // seconds a still press takes to lift
  height: 0.35,
  reach: 12, // metres, in the Coach Cam
  ease: 0.25, // seconds a thing moved by someone else takes to get there
  settle: 0.16, // seconds to come down
};
const MARGIN = 0.22, // (how far the footprint on screen stands out round the thing)
  EDGE = 0.09;
const GREEN = 0x3dff6e,
  RED = 0xff3b30;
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
    this.memo = { key: null, x: 0, z: 0, venue: null, stood: 0, found: null };
    this.offset = { x: 0, z: 0 };
    this.box = { x: 0, z: 0, hx: 0, hz: 0 };
    this.shown = { x: 0, z: 0 }; // where the held thing hovers
    this.point = new THREE.Vector3();
    this.ok = false;
    this.time = 0;
  }

  // Made with the pool (never mid-shift): the footprint, a soft fill inside a thick bright edge (four bars: a line is one pixel
  // wide, and could not be seen under a mop).
  build() {
    const w = this.world,
      plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      paint = (opacity) =>
        new THREE.MeshBasicMaterial({
          color: GREEN,
          transparent: true,
          opacity,
          depthWrite: false,
          toneMapped: false,
          fog: false,
        }),
      fill = paint(0.4),
      line = paint(0.95);
    this.mark = new THREE.Group();
    this.mark.name = "station-footprint";
    this.mark.add(new THREE.Mesh(plane, fill));
    for (let i = 0; i < 4; i++) this.mark.add(new THREE.Mesh(plane, line));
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
  // The floor under (nx, ny), into `point`, in the scene's own space (scene.mjs floorUnder), at most `reach` from the eye.
  floorAt(nx, ny, reach = Infinity) {
    const w = this.world,
      hit = w.floorUnder(nx, ny, this.point);
    if (!hit) return null;
    const o = w.floorRay.origin,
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
    const hits = w.raycaster.intersectObjects(w.clickables, false);
    // (a place of the pool, a lane or a board, is looked past to what is right behind it: the Jumping Pool's mop stands behind the
    // HIGH board from the player's camera, 2 January 2027. A short click there is still the place's; a guest or a thing still wins.)
    let next = 0;
    while (next < hits.length && hits[next].object.userData.kind === "lane") next++;
    const top = hits[next];
    if (hits.length) {
      if (!top) return null;
      const key = top.object.userData.part;
      // (a station that stays, like the tube hut or a rack of towels, is on screen but never picked up)
      return key &&
        layoutOf(sim.venue).byKey[key] &&
        w.parts?.has(key) &&
        (w.viewMode !== "coach" || top.distance <= HAND.reach)
        ? key
        : null;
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
    // (the spot on the floor it is taken by: a quick flick is well past it by the time the thing lifts)
    const spot = key && this.floorAt(nx, ny);
    this.press = key
      ? {
          key,
          x,
          y,
          t: 0,
          at: performance.now(),
          moved: false,
          floor: spot ? { x: spot.x, z: spot.z } : null,
        }
      : null;
    this.sloppy = false; // (set when a press on a station ends as a click: a little travel is forgiven)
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
    if (!p) return !!this.held;
    const gone = Math.hypot(x - p.x, y - p.y);
    if (this.held) {
      if (gone > HAND.drag) p.moved = true;
    } else if (gone > HAND.far || (gone > HAND.drag && performance.now() - p.at > HAND.quick * 1000)) {
      if (drags) {
        p.moved = true;
        this.grab(p.key);
      } else this.press = null;
    }
    return !!this.held;
  }
  // The button let go. True when the hand used it (no click follows); a thing only held and set back still counts as a click.
  up(nx = this.nx, ny = this.ny) {
    const p = this.press;
    this.press = null;
    if (!this.held) {
      this.sloppy = !!p;
      return false;
    }
    const key = this.held,
      w = this.world,
      sim = w.drag.sim();
    // (looked for once more where the button was let go: the last drawn frame may be a long way behind a quick flick)
    this.nx = nx;
    this.ny = ny;
    this.hover(sim, 0);
    const now = placeOf(sim.venue, key),
      // (held and let go where it stood, the pointer never moved: a long click. In the Coach Cam the look moves it, not the
      // pointer.)
      still = !!p && !p.moved && Math.hypot(this.land.x - now.x, this.land.z - now.z) < 0.35;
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
  // (`from`: the floor point of the press; in the Coach Cam the crosshair's, as ever)
  grab(key, from = this.press?.floor) {
    const w = this.world,
      sim = w.drag?.sim();
    if (!sim || !w.drag.allowed()) return;
    const p = placeOf(sim.venue, key),
      floor =
        w.viewMode === "coach"
          ? this.floorAt(this.nx, this.ny, HAND.reach)
          : from || this.floorAt(this.nx, this.ny);
    this.held = key;
    this.memo.key = null;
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
      if (w.picture) w.picture.shadows.key = null;
    }
  }
  // The footprint at (x, z), half sizes hx and hz.
  frame(x, z, hx, hz) {
    const c = this.mark.children;
    this.mark.position.set(x, 0.06, z);
    c[0].scale.set(hx * 2, 1, hz * 2);
    for (let i = 1; i < 5; i++) {
      const along = i < 3, // (the two bars along x, then the two along z)
        side = i % 2 ? 1 : -1;
      c[i].position.set(along ? 0 : side * hx, 0.004, along ? side * hz : 0);
      c[i].scale.set(along ? hx * 2 + EDGE : EDGE, 1, along ? EDGE : hz * 2 + EDGE);
    }
  }
  // Where `key` would come down with the pointer at `at`: there, or the nearest place that will do (`ok`: false when none). A
  // search that finds nothing costs a couple of milliseconds at the dearest pools, so the answer is kept for the pointed 5 cm
  // cell while the arrangement and the coaches stay as they were: a still pointer costs nothing.
  landing(sim, key, at) {
    let stood = 0;
    for (let i = 0; i < sim.coaches.length; i++)
      stood = stood * 31 + Math.round(sim.coaches[i].x * 4) * 1009 + Math.round(sim.coaches[i].z * 4);
    const m = this.memo;
    if (m.key !== key || m.x !== at.x || m.z !== at.z || m.venue !== sim.venue || m.stood !== stood) {
      m.key = key;
      m.x = at.x;
      m.z = at.z;
      m.venue = sim.venue;
      m.stood = stood;
      m.found = canPlace(sim, key, at.x, at.z) ? at : nearestPlace(sim, key, at.x, at.z, this.near);
    }
    this.ok = !!m.found;
    return m.found || at;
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
    const land = this.landing(sim, key, at);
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
    this.frame(b.x, b.z, b.hx + MARGIN, b.hz + MARGIN);
    const color = this.ok ? GREEN : RED;
    this.fill.color.setHex(color);
    this.line.color.setHex(color);
  }
}
