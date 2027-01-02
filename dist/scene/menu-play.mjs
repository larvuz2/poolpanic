// Everything on the main menu's stage answers a click (2 January 2027, the creator: "if we click on anything on the main menu,
// the world interacts … if we click on the plant, the plant slightly moves. If we click on the water, the water ripples. If we
// click on the mop, the mop falls, the clock moves, things like that. There are subtle details"). Nothing says so in words: the
// pointer turns into a hand over a thing (menu-tap.mjs), and a click on it gets a small, physical reaction with its sound. Each
// reaction ends by itself and leaves the stage exactly as it was; `reset` puts everything back at once, `doorsOpening` clears
// what would be in the way of START.
//
// Picking is the camera's ray against cheap shapes (balls, rods, the floor's and the water's planes, places on the wall's
// painting), nearest first, never against the models. At rest `update` returns at once and costs nothing. The menu is not part
// of any shift and replays nothing, so Math.random is fine here.
//
// `stage.tap(x, y, {calm, sound})` and `stage.hover(x, y)` take normalised device coordinates and give the name of what is
// there, or null: "coach", "palm", "water", "rope", "mop", "bucket", "clock", "bunting", "ring", "towel", "sign", "doors",
// "window", "deck", "tile".
import { THREE } from "./kit.mjs";
import { at, uvOf, IMG, PX, wx, wy, CAMERA, STRINGS, FLAGS, WINDOW_PARTS, DADO } from "./menu-hall.mjs";
import {
  makeFly,
  makeDrops,
  makeRings,
  makeBirds,
  makeLeaf,
  makeGlint,
  BIRDS,
  DROPS,
  RINGS,
} from "./menu-fx.mjs";
import { CoachPlay } from "./menu-coach-play.mjs";

export const RIPPLES = 8; // the water shader's (menu-stage.mjs)
// Under the pointer these turn it into a hand. (The deck and the wall's tiles answer a click too, but they are nearly the whole
// picture: a hand over them would say nothing.)
export const HANDS = new Set([
  "coach",
  "palm",
  "water",
  "rope",
  "mop",
  "bucket",
  "clock",
  "bunting",
  "ring",
  "towel",
  "sign",
  "doors",
  "window",
]);
// The clock's dial, the sign and the doorway on the painting (its own pixels).
const CLOCK = { x: 1448, y: 545, r: 104 };
export const SIGN = { x0: 920, y0: 449, x1: 1125, y1: 505, pivot: [930, 458] };
const DOORS = { x0: 771, y0: 545, x1: 1275, y1: 1080 };
// When the clock's recording dings, and when the second knock on the doors comes (measured in the recordings).
const WHIRL = 0.88,
  KNOCK = 0.21;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (u) => u * u * (3 - 2 * u);
const random = (a, b) => a + Math.random() * (b - a);

const UP = new THREE.Vector3(0, 1, 0),
  X = new THREE.Vector3(1, 0, 0),
  Z = new THREE.Vector3(0, 0, 1);

export class MenuPlay {
  constructor(stage, { HALL }) {
    this.stage = stage;
    this.HALL = HALL;
    this.calm = false;
    this.sound = null;
    this.jobs = []; // what is under way: {key, t, step(dt) → done, done()}
    this.doorsAjar = false;
    this.spin = null; // the clock's hands, how far off the time while they whirl (the stage turns them)
    this.flying = 0; // drops in the air
    this.leafClicks = 0;
    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.point = new THREE.Vector3();
    this.a = new THREE.Vector3();
    this.b = new THREE.Vector3();
    this.near = new THREE.Vector3();
    this.q = new THREE.Quaternion();
    this.m = new THREE.Matrix4();
    this.size = new THREE.Vector3();
    this.colour = new THREE.Color();
    this.hit = { name: null, t: Infinity, x: 0, y: 0, z: 0, px: 0, py: 0, what: null };
    this.coach = new CoachPlay(stage, makeFly(stage));
    // drops in the air, rings on the floor and rings in the water, each with its own short life
    this.dropMesh = makeDrops(stage);
    this.drops = Array.from({ length: DROPS }, () => ({
      life: 0,
      p: new THREE.Vector3(),
      v: new THREE.Vector3(),
      floor: 0,
    }));
    this.ringMesh = makeRings(stage);
    this.rings = Array.from({ length: RINGS }, () => ({ t: -1, x: 0, z: 0, size: 0, shine: 0 }));
    this.ripples = 0;
    this.ropeWaves = []; // {x, z, t}
    this.birds = makeBirds(stage);
    this.leaf = makeLeaf(stage);
    this.glint = makeGlint(stage);
    this.towelLength = (stage.towels || []).map((m) => {
      m.geometry.computeBoundingBox();
      return m.geometry.boundingBox.max.y - m.geometry.boundingBox.min.y;
    });
  }

  // ---- picking ---------------------------------------------------------------------------------------------------
  // A ball: at least `finger` pixels across on a small screen, so a thumb can hit it.
  ball(name, x, y, z, r, what = null) {
    const ray = this.ray.ray;
    this.a.set(x, y, z);
    const t = this.b.copy(this.a).sub(ray.origin).dot(ray.direction);
    r = Math.max(r, t * this.finger);
    if (t > 0 && t < this.hit.t && ray.distanceSqToPoint(this.a) <= r * r) this.take(name, t, what);
  }
  // A rod from a to b (this.a and this.b already set).
  rod(name, r, what = null) {
    const ray = this.ray.ray;
    const d2 = ray.distanceSqToSegment(this.a, this.b, this.point, this.near);
    const t = this.point.sub(ray.origin).dot(ray.direction);
    r = Math.max(r, t * this.finger);
    if (t > 0 && t < this.hit.t && d2 <= r * r) this.take(name, t, what);
  }
  take(name, t, what = null) {
    const h = this.hit,
      ray = this.ray.ray;
    h.name = name;
    h.t = t;
    h.what = what;
    h.x = ray.origin.x + ray.direction.x * t;
    h.y = ray.origin.y + ray.direction.y * t;
    h.z = ray.origin.z + ray.direction.z * t;
  }
  pick(x, y) {
    const stage = this.stage,
      HALL = this.HALL,
      h = this.hit;
    h.name = null;
    h.t = Infinity;
    h.what = null;
    if (!stage.ready) return h;
    this.ray.setFromCamera(this.ndc.set(x, y), stage.camera);
    const ray = this.ray.ray,
      o = ray.origin,
      d = ray.direction;
    // (how much of the world a finger's half covers, per metre away)
    this.finger =
      (20 * 2 * Math.tan(THREE.MathUtils.degToRad(stage.camera.fov / 2))) / (stage.viewHeight || 720);
    const c = stage.coach;
    if (c) {
      this.a.set(c.x, 0.15, c.z);
      this.b.set(c.x, 1.65, c.z);
      this.rod("coach", 0.36);
    }
    for (const p of stage.palms) {
      this.ball("palm", p.x, 1.38, p.z, 0.55, p);
      this.ball("palm", p.x, 0.35, p.z, 0.3, p);
    }
    const mop = stage.mop;
    if (mop) {
      const half = mop.userData.span.y / 2;
      this.a
        .set(0, -half * 0.94, 0)
        .applyQuaternion(mop.quaternion)
        .add(mop.position);
      this.b.set(0, half, 0).applyQuaternion(mop.quaternion).add(mop.position);
      this.rod("mop", 0.13);
      this.ball("mop", this.a.x, this.a.y + 0.1, this.a.z, 0.25);
    }
    const bucket = stage.bucket;
    if (bucket) this.ball("bucket", bucket.position.x, bucket.position.y, bucket.position.z, 0.3);
    const ring = stage.ring;
    if (ring) this.ball("ring", ring.position.x, ring.position.y, ring.position.z, 0.42);
    for (let i = 0; i < (stage.towels?.length || 0); i++) {
      const m = stage.towels[i],
        half = this.towelLength[i] / 2;
      this.a.set(m.position.x, m.position.y - half, m.position.z);
      this.b.set(m.position.x, m.position.y + half, m.position.z);
      this.rod("towel", 0.2, i);
    }
    // the floor: the deck, the water and its ropes
    if (d.y < -1e-4) {
      const tw = (HALL.water + 0.06 - o.y) / d.y,
        wx_ = o.x + d.x * tw,
        wz = o.z + d.z * tw;
      const inPool = Math.abs(wx_) < HALL.poolHalf - 0.16 && wz > HALL.deck + 0.3;
      const td = -o.y / d.y,
        dx = o.x + d.x * td,
        dz = o.z + d.z * td;
      // (what the ray meets first: the stone round the pool stands over the water)
      const onDeck =
        Math.abs(dx) < HALL.half &&
        dz > 0.02 &&
        (dz < HALL.deck + 0.34 || Math.abs(dx) > HALL.poolHalf - 0.2);
      if (onDeck && td < h.t) this.take("deck", td);
      else if (inPool && tw < h.t && wz < HALL.far) {
        const rope = stage.ropeBeads?.find(
          (bead) => Math.abs(wx_ - bead.x) < 0.15 && Math.abs(wz - bead.z) < 0.12,
        );
        this.take(rope ? "rope" : "water", tw, rope || null);
      }
    }
    // the hall's sides, then the painted wall
    if (Math.abs(d.x) > 1e-4) {
      const t = (Math.sign(d.x) * HALL.half - o.x) / d.x,
        y_ = o.y + d.y * t,
        z = o.z + d.z * t;
      if (t > 0 && t < h.t && y_ > 0 && y_ < HALL.ceiling && z > 0 && z < HALL.far)
        this.take("tile", t, "side");
    }
    if (d.z < -1e-4) {
      // (every depth along the camera's ray lies on the same pixel of the painting)
      const [u, v] = uvOf([o.x + d.x, o.y + d.y, o.z + d.z]),
        px = u * IMG.w,
        py = (1 - v) * IMG.h,
        t = -o.z / d.z;
      if (t < h.t && px >= 0 && px <= IMG.w && py >= 0 && py <= IMG.floor) {
        this.take(this.onWall(px, py), t);
        h.px = px;
        h.py = py;
      }
    }
    return h;
  }
  // What is painted (or built) at a pixel of the wall.
  onWall(px, py) {
    const inside = (x0, y0, x1, y1, m = 0) => px >= x0 - m && px <= x1 + m && py >= y0 - m && py <= y1 + m;
    if (Math.hypot(px - CLOCK.x, py - CLOCK.y) <= CLOCK.r) return "clock";
    if (inside(SIGN.x0, SIGN.y0, SIGN.x1, SIGN.y1, 8)) return "sign";
    // the bunting: near its string, or on a flag
    for (const line of STRINGS)
      for (let i = 0; i + 1 < line.length; i++) {
        const [ax, ay] = line[i],
          [bx, by] = line[i + 1];
        const u = clamp(
          ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2),
          0,
          1,
        );
        if (Math.hypot(px - ax - (bx - ax) * u, py - ay - (by - ay) * u) < 22) return "bunting";
      }
    for (const [ax, ay, bx, by, cx, cy] of FLAGS)
      if (inside(Math.min(ax, cx), Math.min(ay, by), Math.max(bx, cx), cy)) return "bunting";
    for (let i = 0; i < WINDOW_PARTS.length; i++) {
      const w = WINDOW_PARTS[i].outer,
        r = (w.x1 - w.x0) / 2;
      if (
        inside(w.x0, w.apex, w.x1, w.bottom) &&
        (py > w.apex + r || Math.hypot(px - w.x0 - r, py - w.apex - r) <= r)
      )
        return "window";
    }
    if (inside(DOORS.x0, DOORS.y0, DOORS.x1, DOORS.y1)) return "doors";
    return "tile";
  }
  windowAt(px) {
    return px < 700 ? 0 : px > 1350 ? 1 : 2;
  }

  // ---- a click ---------------------------------------------------------------------------------------------------
  tap(x, y, { calm = false, sound = null } = {}) {
    const hit = this.pick(x, y),
      name = hit.name;
    if (!name || this.stage.open) return name;
    this.calm = calm;
    this.sound = sound;
    if (name === "coach") {
      this.coach.click(calm, sound);
    } else this[name](hit);
    return name;
  }
  // How far things move: less with Reduce motion.
  get amount() {
    return this.calm ? 0.4 : 1;
  }
  running(key) {
    return this.jobs.some((j) => j.key === key);
  }
  // A new thing under way: `step(t)` poses it `t` seconds in, `done()` puts it back; it ends by itself after `length`.
  run(key, length, step, done) {
    this.jobs.push({ key, t: 0, length, step, done });
  }

  // A damped swing of `object` about `pivot` round `axis`, from where it hangs and back to it.
  swing(key, object, pivot, axis, angle, { speed = 6, fade = 1.5, length = 3 } = {}) {
    if (this.running(key)) return false;
    const p = object.position.clone(),
      q = object.quaternion.clone();
    this.run(
      key,
      length,
      (t) => {
        // (and died away to nothing by the end)
        const k = angle * Math.exp(-t * fade) * Math.sin(t * speed) * clamp((length - t) * 2, 0, 1);
        this.about(object, p, q, pivot, axis, k);
      },
      () => {
        object.position.copy(p);
        object.quaternion.copy(q);
      },
    );
    return true;
  }
  about(object, p, q, pivot, axis, angle) {
    this.q.setFromAxisAngle(axis, angle);
    object.position.copy(p).sub(pivot).applyQuaternion(this.q).add(pivot);
    object.quaternion.multiplyQuaternions(this.q, q);
  }

  // ---- the reactions, by name ------------------------------------------------------------------------------------
  ring(hit) {
    const o = this.stage.ring,
      pivot = o.position.clone();
    pivot.y += 0.4;
    if (this.swing("ring", o, pivot, X, 0.42 * this.amount, { speed: 5.6, fade: 1.2, length: 3.4 }))
      this.sound?.("cloth");
  }
  towel(hit) {
    const i = hit.what,
      o = this.stage.towels[i],
      pivot = o.position.clone();
    pivot.y += this.towelLength[i] / 2;
    if (this.swing("towel" + i, o, pivot, X, 0.34 * this.amount, { speed: 6.5, fade: 1.6, length: 2.8 }))
      this.sound?.("cloth");
  }

  // The bucket rocks on the edge of its base and slops a little over the side.
  bucket() {
    const o = this.stage.bucket;
    if (this.running("bucket")) return;
    const p = o.position.clone(),
      q = o.quaternion.clone(),
      half = o.userData.span.x * 0.36,
      pivot = new THREE.Vector3();
    this.sound?.("bucket");
    let slopped = false;
    this.run(
      "bucket",
      2.2,
      (t) => {
        const k = 0.26 * this.amount * Math.exp(-t * 2.1) * Math.sin(t * 10.5) * clamp((2.2 - t) * 2, 0, 1);
        pivot.set(p.x + (k > 0 ? -half : half), p.y - o.userData.span.y / 2, p.z);
        this.about(o, p, q, pivot, Z, k);
        if (!slopped && t > 0.16) {
          slopped = true;
          this.splash(p.x - 0.12, p.y + o.userData.span.y * 0.34, p.z, this.calm ? 4 : 9, 0.9, 0, -0.6);
          this.deckRing(p.x - 0.45, p.z + 0.15, 0.25);
        }
      },
      () => {
        o.position.copy(p);
        o.quaternion.copy(q);
      },
    );
  }

  // The mop's head slides, its handle falls towards the doors' side with a bounce, and it lies on the deck; clicked again it
  // hops back up against the wall, and left alone it is stood up again.
  mop() {
    const o = this.stage.mop,
      job = this.jobs.find((j) => j.key === "mop");
    if (job) {
      if (job.lying) job.up = job.t;
      return;
    }
    const half = o.userData.span.y / 2,
      p = o.position.clone(),
      q = o.quaternion.clone(),
      handle = new THREE.Vector3(0, 1, 0).applyQuaternion(q),
      foot = p.clone().addScaledVector(handle, -half),
      fallen = new THREE.Vector3(0.94, 0.03, 0.34).normalize(),
      axis = new THREE.Vector3().crossVectors(handle, fallen).normalize(),
      most = handle.angleTo(fallen),
      now = new THREE.Vector3(),
      turned = new THREE.Quaternion();
    let angle = 0,
      speed = 0.9,
      hits = 0;
    const pose = (k, hop = 0) => {
      turned.setFromAxisAngle(axis, k);
      const u = clamp(k / most, 0, 1);
      now.copy(foot).addScaledVector(fallen, -0.2 * ease(u));
      now.y += 0.09 * u * u + hop;
      o.position.set(0, half, 0).applyQuaternion(this.q.multiplyQuaternions(turned, q)).add(now);
      o.quaternion.copy(this.q);
    };
    this.sound?.("slide");
    this.run(
      "mop",
      Infinity,
      (t, dt, j) => {
        if (j.up == null) {
          speed += Math.sin(angle + 0.22) * 11 * dt;
          angle += speed * dt;
          if (angle >= most) {
            angle = most;
            if (speed > 0.6) {
              if (!hits++) {
                this.sound?.("mop");
                this.deckRing(foot.x + fallen.x * half * 1.7, foot.z + fallen.z * half * 1.7, 0.3, 0.28);
              }
              speed = -speed * (this.calm ? 0.12 : 0.32);
            } else speed = 0;
          }
          j.lying = hits > 0;
          pose(angle);
          if (t > 9) j.up = t;
        } else {
          const u = clamp((t - j.up) / 0.6, 0, 1),
            // (up past upright a little, and back)
            back = u < 0.72 ? 1 - ease(u / 0.72) * 1.06 : -0.06 * (1 - ease((u - 0.72) / 0.28));
          pose(angle * back, Math.sin(Math.PI * Math.min(1, u / 0.72)) * 0.16 * this.amount);
          if (u >= 1) {
            this.sound?.("cloth");
            return true;
          }
        }
      },
      () => {
        o.position.copy(p);
        o.quaternion.copy(q);
      },
    );
  }

  // The palm bends from where it was pushed, its leaves a moment behind, and now and then lets one go.
  palm(hit) {
    const palm = hit.what,
      key = "palm" + palm.x.toFixed(1);
    if (this.running(key)) return;
    // pushed away from the side it was touched on
    const side = hit.x < palm.x ? 1 : -1,
      u = palm.uniforms;
    u.uPush.value.set(side * Math.cos(palm.turn), side * Math.sin(palm.turn));
    u.uAmp.value = 0.5 * this.amount;
    this.sound?.("rustle");
    this.run(
      key,
      2.6,
      (t) => {
        u.uAge.value = t;
        u.uAmp.value = 0.5 * this.amount * clamp((2.6 - t) * 1.5, 0, 1);
      },
      () => {
        u.uAge.value = 0;
        u.uAmp.value = 0;
      },
    );
    if (!this.calm && !this.running("leaf") && this.leafClicks++ % 3 === 0)
      this.dropLeaf(palm.x - side * 0.25, palm.z, side);
  }
  dropLeaf(x, z, side) {
    const leaf = this.leaf,
      HALL = this.HALL,
      to = { x: x + side * random(0.2, 0.8), z: HALL.deck + random(0.6, 1.1) },
      fall = 3.2;
    let wet = false;
    leaf.visible = true;
    this.run(
      "leaf",
      fall + 3,
      (t) => {
        const u = Math.min(1, t / fall),
          swing = Math.sin(t * 4.2) * (1 - u * 0.7);
        leaf.position.set(
          x + (to.x - x) * ease(u) + swing * 0.28,
          // (off a high frond, drifting out over the coping and down to the water)
          1.75 +
            Math.sin(u * Math.PI) * 0.25 -
            (1.75 - HALL.water - 0.015) * u * u * u -
            Math.abs(swing) * 0.08,
          z + 0.2 + (to.z - z - 0.2) * Math.pow(u, 0.75),
        );
        leaf.rotation.set(swing * 0.5 * (1 - u), t * 1.4 * (1 - u * 0.6), Math.cos(t * 4.2) * 0.7 * (1 - u));
        if (u >= 1) {
          if (!wet) {
            wet = true;
            this.ripple(leaf.position.x, leaf.position.z, 0.45);
          }
          // it floats a moment and is drawn under
          leaf.position.y -= Math.max(0, t - fall - 2.2) * 0.07;
        }
        leaf.scale.setScalar(clamp((fall + 3 - t) * 2, 0, 1));
      },
      () => {
        leaf.visible = false;
        leaf.scale.setScalar(1);
        leaf.position.set(0, 0, 0);
        leaf.rotation.set(0, 0, 0);
      },
    );
  }

  water(hit) {
    this.ripple(hit.x, hit.z, 1);
    this.splash(hit.x, this.HALL.water + 0.02, hit.z, this.calm ? 3 : 8, 1.1, this.HALL.water);
    this.sound?.("plop");
  }
  rope(hit) {
    const bead = hit.what;
    if (this.ropeWaves.length >= 3) this.ropeWaves.shift();
    this.ropeWaves.push({ x: bead.x, z: bead.z, t: 0, amp: this.amount });
    this.ripple(bead.x, bead.z, 0.55);
    this.sound?.("plop");
  }

  // The hands whirl round and come back to the right time, a little past it and back, and the clock dings (WHIRL: when it does in
  // its recording).
  clock() {
    if (this.running("clock") || !this.stage.hands) return;
    const length = WHIRL + 0.9,
      turns = this.calm ? 0 : 1;
    let rang = false;
    this.sound?.("clock");
    this.run(
      "clock",
      length,
      (t) => {
        const u = clamp(t / WHIRL, 0, 1),
          left = 1 - (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2),
          after = Math.max(0, t - WHIRL),
          wiggle = after ? -Math.exp(-after * 5) * Math.sin(after * 16) * 0.2 * clamp(length - t, 0, 1) : 0,
          small = turns ? 0 : Math.sin(t * 9) * 0.12 * Math.exp(-t * 2);
        this.spin = this.spin || { hour: 0, minute: 0, second: 0 };
        this.spin.minute = Math.PI * 2 * 3 * turns * left + wiggle + small;
        this.spin.hour = Math.PI * 2 * turns * left + wiggle * 0.15;
        this.spin.second = Math.PI * 2 * 5 * turns * left + wiggle * 1.5;
        if (!rang && t >= WHIRL) {
          rang = true;
          this.sound?.("ding");
        }
      },
      () => (this.spin = null),
    );
  }

  // A wave runs along the bunting both ways from where it was touched.
  bunting(hit) {
    const wave = this.stage.shared.uWave.value;
    if (this.running("bunting")) return;
    wave.set(wx(hit.px), 0, 0);
    this.sound?.("cloth");
    this.run(
      "bunting",
      2.8,
      (t) => {
        wave.y = t;
        wave.z = 0.17 * this.amount * Math.exp(-t * 0.65) * clamp((2.8 - t) * 1.5, 0, 1);
      },
      () => wave.set(0, 0, 0),
    );
  }

  // The sign comes off its right-hand screw, swings on the other, and is knocked back up.
  sign() {
    const o = this.stage.sign;
    if (!o || this.running("sign")) return;
    const length = 3.4,
      drop = -0.34 * this.amount;
    this.stage.shared.uSignGone.value = 1;
    const flat = o.position.z;
    this.sound?.("tile");
    let back = false;
    this.run(
      "sign",
      length,
      (t) => {
        const hang = drop * (1 - Math.exp(-t * 3) * Math.cos(t * 9));
        const u = clamp((t - 2.6) / 0.5, 0, 1);
        // (out in front of the ledge over the doors while it hangs)
        o.position.z = flat + 0.15 * clamp(t * 9, 0, 1) * (1 - ease(u));
        o.rotation.z = hang * (1 - ease(u)) - Math.sin(u * Math.PI * 2) * 0.03 * (u > 0.5 ? 1 : 0);
        if (!back && u >= 1) {
          back = true;
          this.sound?.("tile");
        }
      },
      () => {
        o.rotation.z = 0;
        o.position.z = flat;
        this.stage.shared.uSignGone.value = 0;
      },
    );
  }

  // A knock: the leaves rattle, the shadows behind the glass jump, and one or two come up to the glass to look.
  doors() {
    if (this.running("doors")) return;
    const { leaves, guests } = this.stage;
    this.sound?.("knock");
    const jumps = guests.map(() => random(0.28, 0.5));
    // who comes to look: one or two of those in front
    const lookers = ["marco", "boy", "valentina"]
      .map((id) => guests.find((g) => g.spec.id === id))
      .filter(Boolean)
      .sort(() => Math.random() - 0.5)
      .slice(0, 1 + (Math.random() < 0.6 ? 1 : 0));
    let came = false,
      went = false,
      peeked = false;
    this.doorsAjar = true;
    const send = (g, x, z) => {
      g.mode = "shuffle";
      g.delay = 0;
      g.target = { x, z, speed: 0.75 };
    };
    this.run(
      "doors",
      6.2,
      (t) => {
        // two knocks' worth of rattle
        const knock = (u) => (u > 0 ? Math.exp(-u * 9) * Math.abs(Math.sin(u * 34)) : 0);
        const open = 0.06 * this.amount * (knock(t) + knock(t - KNOCK));
        for (let i = 0; i < leaves.length; i++) leaves[i].rotation.y = leaves[i].userData.sign * open;
        this.doorsAjar = t < 0.9;
        guests.forEach((g, i) => {
          const u = clamp((t - 0.3 - i * 0.015) / jumps[i], 0, 1);
          g.root.position.y = Math.sin(Math.PI * u) * 0.16 * this.amount;
        });
        if (!came && t > 0.8) {
          came = true;
          for (const g of lookers) send(g, g.spec.x * 0.6 + (g.spec.x < 0 ? -0.05 : 0.05), -0.5);
        }
        if (came && !went && t > 1.8) {
          for (const g of lookers) {
            // there: peering in, with one of their own waiting things
            if (g.mode === "shuffle") continue;
            g.look = 0;
            g.root.rotation.x = Math.min(0.16, g.root.rotation.x + 0.012);
            if (!peeked && g.spec.extras.length) {
              g.mode = "once";
              this.stage.playGuest(g, g.spec.extras[0], 0.3);
            }
          }
          peeked = true;
        }
        if (!went && t > 4) {
          went = true;
          for (const g of lookers) send(g, g.spec.x, g.spec.z);
        }
        if (went) for (const g of lookers) g.root.rotation.x = Math.max(0, g.root.rotation.x - 0.008);
      },
      () => {
        this.doorsAjar = false;
        for (const leaf of leaves) leaf.rotation.y = 0;
        for (const g of guests) {
          g.root.position.y = 0;
          g.root.rotation.x = 0;
        }
        // (put straight back, unless they are about to step in through the opening doors)
        for (const g of came && !this.opening ? lookers : []) {
          const { x, z, angle } = g.spec;
          Object.assign(g, { x, z, angle, look: angle, mode: "idle", speed: 0, wait: 2 });
          g.root.position.set(x, 0, z);
          g.root.rotation.y = angle;
          this.stage.playGuest(g, g.spec.idle, 0.35);
        }
      },
    );
  }

  // Birds cross the window that was touched, a different flight every time.
  window(hit) {
    if (this.running("birds")) return;
    const { x0, x1, apex, bottom } = WINDOW_PARTS[this.windowAt(hit.px)].glass,
      from = Math.random() < 0.5 ? 1 : -1,
      height = apex + (bottom - apex) * random(0.18, 0.55),
      climb = random(-130, 90),
      flock = Array.from({ length: BIRDS }, (_, i) => ({
        late: i * random(0.08, 0.17),
        dy: random(-42, 42) + i * 8,
        size: random(0.095, 0.14),
        beat: random(13, 19),
        pace: random(0.9, 1.1),
        bob: random(0, 6),
      }));
    const mesh = this.birds,
      length = 3.2,
      p = new THREE.Vector3(),
      s = new THREE.Vector3(),
      q = new THREE.Quaternion(),
      e = new THREE.Euler();
    mesh.visible = true;
    this.sound?.("birds");
    this.run(
      "birds",
      length,
      (t) => {
        for (let i = 0; i < BIRDS; i++) {
          const b = flock[i],
            u = ((t - b.late) / 2.1) * b.pace,
            across = from > 0 ? u : 1 - u,
            px = x0 - 50 + (x1 - x0 + 100) * across,
            py = height + b.dy + climb * u + Math.sin(u * 7 + b.bob) * 22,
            shown = u > 0 && u < 1 ? b.size : 0,
            flap = Math.sin(t * b.beat + b.bob) * 0.75;
          p.fromArray(at(px, py, -0.22));
          for (const wing of [1, -1]) {
            // (each wing beats about the body, and is banked so the eye sees it)
            q.setFromEuler(e.set(0.5, wing > 0 ? 0 : Math.PI, flap));
            s.setScalar(shown);
            this.m.compose(p, q, s);
            mesh.setMatrixAt(i * 2 + (wing > 0 ? 0 : 1), this.m);
          }
        }
        mesh.instanceMatrix.needsUpdate = true;
      },
      () => (mesh.visible = false),
    );
  }

  // He looks where the deck was touched and strolls over, then goes on pacing; a little splash on the wet tiles.
  deck(hit) {
    this.deckRing(hit.x, hit.z, 0.34);
    this.splash(hit.x, 0.02, hit.z, this.calm ? 2 : 6, 0.65, 0);
    this.sound?.("plop");
    const c = this.stage.coach;
    if (!c || this.coach.busy) return;
    const x = clamp(hit.x, -4, 4),
      z = clamp(hit.z, 0.75, this.HALL.deck - 0.35);
    c.planDelay = 0;
    c.step = null;
    c.plan = [
      { kind: "turn", angle: Math.atan2(x - c.x, z - c.z), rate: 5 },
      { kind: "walk", x, z, speed: 1.05 },
      { kind: "turn", angle: Math.atan2(this.stage.camera.position.x - x, CAMERA.z - z) },
      { kind: "stand", time: 1.8 },
    ];
  }

  // A tink, and the light catches that one tile.
  tile(hit) {
    const { group, tile, spark, light } = this.glint;
    this.end("glint");
    let x, y, z, w, h;
    if (hit.what === "side") {
      group.rotation.set(0, hit.x < 0 ? Math.PI / 2 : -Math.PI / 2, 0);
      x = Math.sign(hit.x) * (this.HALL.half - 0.02);
      y = hit.y;
      z = hit.z;
      w = h = 0.22;
    } else {
      group.rotation.set(0, 0, 0);
      // the tile of the painting under the pointer
      let { px, py } = hit,
        across = 58,
        high = 55.8,
        x0 = 1021 + Math.floor((px - 1021) / across) * across,
        y0 = 486 + Math.floor((py - 486) / high) * high;
      const rows = DADO.rows;
      if (py >= rows[0] && py < rows[rows.length - 1]) {
        let r = 0;
        while (r + 2 < rows.length && py >= rows[r + 1]) r++;
        const side = DADO.sides[px < IMG.w / 2 ? 0 : 1],
          phase = side.phase + (r % 2 ? side.pitch / 2 : 0);
        across = side.pitch;
        high = rows[r + 1] - rows[r];
        x0 = phase + Math.floor((px - phase) / across) * across;
        y0 = rows[r];
      }
      [x, y, z] = at(x0 + across / 2, y0 + high / 2, 0.045);
      w = (across - 4) * PX;
      h = (high - 4) * PX;
    }
    group.position.set(x, y, z);
    group.visible = true;
    tile.scale.set(w, h, 1);
    spark.position.set(w * 0.22, h * 0.22, 0.06);
    this.sound?.("tile");
    this.run(
      "glint",
      0.75,
      (t) => {
        const k = Math.sin(clamp(t / 0.75, 0, 1) * Math.PI);
        tile.material.opacity = 0.09 * k;
        light.opacity = 0.85 * k;
        spark.scale.setScalar(0.03 + 0.1 * k * this.amount);
        spark.rotation.z = t * 1.6;
      },
      () => {
        group.visible = false;
        for (const o of [group, tile, spark]) {
          o.position.set(0, 0, 0);
          o.rotation.set(0, 0, 0);
          o.scale.set(1, 1, 1);
        }
        tile.material.opacity = light.opacity = 0;
      },
    );
  }

  // ---- water and drops -------------------------------------------------------------------------------------------
  ripple(x, z, strength) {
    const u = this.stage.waterMaterial.uniforms;
    // (the oldest gives way)
    if (this.ripples === RIPPLES) {
      for (let i = 1; i < RIPPLES; i++) u.uRip.value[i - 1].copy(u.uRip.value[i]);
      this.ripples--;
    }
    u.uRip.value[this.ripples++].set(x, z, this.stage.time, strength * (this.calm ? 0.5 : 1));
    u.uRips.value = this.ripples;
  }
  splash(x, y, z, count, speed, floor = 0, drift = 0) {
    let n = count;
    for (const d of this.drops) {
      if (!n) break;
      if (d.life > 0) continue;
      n--;
      const a = Math.random() * Math.PI * 2,
        out = random(0.15, 0.55) * speed;
      d.life = 1.1;
      this.flying++;
      d.floor = floor;
      d.p.set(x, y, z);
      d.v.set(Math.cos(a) * out + drift, random(1, 2.3) * speed, Math.sin(a) * out);
    }
  }
  // (`shine`: how brightly it shows on the wet tiles)
  deckRing(x, z, size, shine = 0.75) {
    let k = 0;
    for (const r of this.rings) {
      r.x = x;
      r.z = z;
      r.size = size * (1 - k * 0.22);
      r.t = -k * 0.14;
      r.shine = shine;
      k++;
    }
    this.ringMesh.visible = true;
  }
  updateWater(dt) {
    // rings in the water that have died away leave the shader's loop
    if (this.ripples) {
      const u = this.stage.waterMaterial.uniforms;
      let n = 0;
      for (let i = 0; i < this.ripples; i++)
        if (this.stage.time - u.uRip.value[i].z < 3.6) u.uRip.value[n++].copy(u.uRip.value[i]);
      this.ripples = u.uRips.value = n;
    }
    let live = 0;
    for (const d of this.drops) {
      if (d.life <= 0) continue;
      d.life -= dt;
      d.v.y -= 7.5 * dt;
      d.p.addScaledVector(d.v, dt);
      if (d.v.y < 0 && d.p.y < d.floor) d.life = 0;
      if (d.life <= 0) continue;
      this.m.makeTranslation(d.p.x, d.p.y, d.p.z);
      this.dropMesh.setMatrixAt(live++, this.m);
    }
    this.flying = live;
    if (live || this.dropMesh.visible) {
      this.dropMesh.count = live;
      this.dropMesh.visible = live > 0;
      this.dropMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.ringMesh.visible) {
      let any = false;
      for (let i = 0; i < RINGS; i++) {
        const r = this.rings[i];
        if (r.t > -1) r.t += dt;
        const u = r.t / 0.9,
          on = u > 0 && u < 1;
        if (r.t > -1 && u >= 1) r.t = -1;
        else if (r.t > -1) any = true;
        const s = on ? 0.04 + r.size * Math.sqrt(u) : 0;
        this.m.makeScale(s, 1, s).setPosition(r.x, 0.008, r.z);
        this.ringMesh.setMatrixAt(i, this.m);
        const k = on ? (1 - u) * r.shine : 0;
        this.ringMesh.setColorAt(i, this.colour.setRGB(k, k * 0.92, k * 0.74));
      }
      this.ringMesh.instanceMatrix.needsUpdate = true;
      this.ringMesh.instanceColor.needsUpdate = true;
      this.ringMesh.visible = any;
    }
    for (let i = this.ropeWaves.length - 1; i >= 0; i--)
      if ((this.ropeWaves[i].t += dt) > 2.6) this.ropeWaves.splice(i, 1);
  }
  // How much higher a lane float rides for what is going on.
  ropeLift(bead) {
    let lift = 0;
    for (const w of this.ropeWaves) {
      if (w.x !== bead.x) continue;
      // it dips where it was pushed, and the dip runs both ways along the floats
      const s = Math.abs(bead.z - w.z) - w.t * 2.4;
      lift -= w.amp * 0.16 * Math.exp(-w.t * 1.2) * Math.exp(-s * s * 5) * Math.cos(s * 4.5);
    }
    const u = this.stage.waterMaterial.uniforms;
    for (let i = 0; i < this.ripples; i++) {
      const r = u.uRip.value[i],
        age = this.stage.time - r.z,
        s = Math.hypot(bead.x - r.x, bead.z - r.y) - age * 1.1;
      if (s < 0.4 && s > -0.7)
        lift += r.w * 0.05 * Math.sin(-s * 11) * Math.exp(-s * s * 7) * Math.exp(-age * 0.8);
    }
    return lift;
  }

  // ---- the frame -------------------------------------------------------------------------------------------------
  update(dt) {
    for (let i = 0; i < this.jobs.length; i++) {
      const j = this.jobs[i];
      j.t += dt;
      if (j.step(j.t, dt, j) || j.t >= j.length) {
        j.done();
        this.jobs.splice(i--, 1);
      }
    }
    if (
      this.ripples ||
      this.ropeWaves.length ||
      this.ringMesh.visible ||
      this.dropMesh.visible ||
      this.flying
    )
      this.updateWater(dt);
  }
  // Anything under way (for the checks).
  get busy() {
    return !!(
      this.jobs.length ||
      this.coach.busy ||
      this.ripples ||
      this.ropeWaves.length ||
      this.ringMesh.visible ||
      this.dropMesh.visible ||
      this.flying
    );
  }

  // START: the coach drops what he is at and the doors are shut and still before they open.
  doorsOpening() {
    this.opening = true;
    this.coach.end();
    this.end("doors");
    this.opening = false;
  }
  end(key) {
    this.jobs = this.jobs.filter((j) => j.key !== key || (j.done(), false));
  }
  // Everything back as it was, at once.
  reset() {
    this.coach.end();
    for (const j of this.jobs.splice(0)) j.done();
    for (const d of this.drops) d.life = 0;
    this.flying = 0;
    for (const r of this.rings) r.t = -1;
    this.dropMesh.visible = this.ringMesh.visible = false;
    this.ripples = 0;
    this.ropeWaves.length = 0;
    const u = this.stage.waterMaterial?.uniforms;
    if (u) u.uRips.value = 0;
  }
}
