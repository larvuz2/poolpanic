// Coach Waters answers a click on the main menu (2 January 2027, the creator: "if I click on the character, the character reacts
// … like if a fly was flying through the character"). In turn: a fly comes buzzing round his head, which he follows with his eyes,
// swats at, claps between his hands and does not catch, until it sits on his cap and leaves; a start of surprise (Startle); a nod
// at whoever clicked with one brow up; and the fly again. One at a time. While he reacts the stage's pacing waits (`drive` is
// called instead of it); afterwards his face, his head and his walk are as they were. The stage is not part of any shift.
import { THREE } from "./kit.mjs";
import { CoachFace } from "./coach-face.mjs";
import { DASHES } from "./menu-fx.mjs";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (u) => u * u * (3 - 2 * u);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// The swat (the clip `SwatFly`, 3.6 s, made for these times): his right hand crosses in front of his face at 0.95 s, his left
// goes over his head at 1.55 s, both clap in front of his face at 2.2 s and open at 2.8 s. The fly is always gone a tenth of a
// second before the hand gets there. Places are from the middle of his head, in metres: to the screen's right, up, towards us.
export const SWAT = { length: 3.6, hands: [0.95, 1.55, 2.2], open: 2.8 };
export const FLIGHT = [
  [0, -0.42, 0.1, 0.24],
  [0.4, 0.52, 0.24, 0.24],
  [0.85, 0.03, 0.02, 0.5], // in front of his nose …
  [0.95, 0.4, 0.2, 0.4], // … and away as the right hand comes
  [1.25, 0.34, 0.56, 0.15],
  [1.45, 0.02, 0.52, 0.2], // over his cap …
  [1.55, -0.4, 0.6, 0.15], // … and away from the left one
  [1.85, -0.5, 0.15, 0.32],
  [2.1, 0, -0.02, 0.48], // between his hands …
  [2.2, 0.16, 0.44, 0.24], // … which close on nothing
  [2.5, 0.12, 0.62, -0.34], // behind his head while he looks into them
  [3.4, -0.25, 0.4, -0.38],
  [3.9, 0.3, 0.62, -0.05],
];
// The whole act, in seconds from the click: the fly comes, the swat, the cap, it leaves, he shakes it off.
export const FLY = { swat: 1.9, land: 6.2, leave: 7.6, shake: 8.0, end: 9.0 };
const ACTS = ["fly", "startle", "wry"];

export class CoachPlay {
  constructor(stage, fly) {
    this.stage = stage;
    this.fly = fly;
    this.next = 0;
    this.act = null;
    const model = stage.coach?.root;
    if (!model) return;
    this.face = new CoachFace(model);
    this.bones = {
      head: model.getObjectByName("Head"),
      neck: model.getObjectByName("neck"),
      top: model.getObjectByName("head_end"),
    };
    this.kept = [new THREE.Quaternion(), new THREE.Quaternion()];
    this.turned = [false, false];
    this.look = { yaw: 0, pitch: 0 };
    this.head = new THREE.Vector3();
    this.crown = new THREE.Vector3();
    this.at = new THREE.Vector3();
    this.past = new THREE.Vector3();
    this.v = new THREE.Vector3();
    this.side = new THREE.Vector3();
    this.q = new THREE.Quaternion();
    this.parent = new THREE.Quaternion();
    this.turn = new THREE.Quaternion();
    this.m = new THREE.Matrix4();
    this.scale = new THREE.Vector3(1, 1, 1);
  }

  get busy() {
    return !!this.act;
  }

  // A click on him: the next of the three. Nothing while one is under way.
  click(calm, sound) {
    const c = this.stage.coach;
    if (!c || this.act || this.stage.open) return false;
    let kind = ACTS[this.next % ACTS.length];
    if (kind === "startle" && !c.actions.startle) kind = "wry";
    this.next++;
    this.begin(kind, calm, sound);
    return true;
  }
  begin(kind, calm, sound) {
    const c = this.stage.coach;
    c.plan = [];
    c.step = null;
    c.speed = 0;
    c.planDelay = 0;
    c.act = this;
    this.act = { kind, t: 0, calm, sound, clapped: false, heard: false, next: 0, handle: null };
    this.look.yaw = this.look.pitch = 0;
    if (kind === "fly") {
      this.act.handle = sound?.("fly", FLY.leave + 1.2);
      this.fly.group.visible = true;
      this.fly.dashes.visible = !calm;
    } else if (kind === "startle") sound?.("startle");
  }

  // The stage calls this instead of the pacing (menu-stage.mjs `updateCoach`).
  drive(dt) {
    const stage = this.stage,
      c = stage.coach,
      a = this.act;
    a.t += dt;
    // He turns to face whoever clicked.
    const toward = Math.atan2(stage.camera.position.x - c.x, stage.camera.position.z - c.z);
    const turn = wrap(toward - c.angle);
    c.angle += clamp(turn, -dt * 5, dt * 5);
    c.root.position.set(c.x, 0, c.z);
    c.root.rotation.y = c.angle;
    this.unturn();
    let mood = "neutral",
      gazeLeft = 0,
      gazeUp = 0,
      yaw = 0,
      pitch = 0,
      done = false;
    if (a.kind === "fly") {
      const t = a.t,
        swat = t - FLY.swat,
        has = !!c.actions.swat;
      // what his body does
      if (swat >= 0 && swat < SWAT.length && has) stage.play("swat", 0.25);
      else if (!has && swat >= 0.4 && swat < 2.1 && c.actions.scratch) stage.play("scratch", 0.25);
      else if (!has && swat >= 2.1 && swat < SWAT.length && c.actions.startle) stage.play("startle", 0.2);
      else stage.play(Math.abs(turn) > 0.5 && t < 0.5 ? "walk" : "idle", 0.3, t < 0.5 ? 0.5 : 1);
      if (swat >= SWAT.hands[2] && !a.clapped) {
        a.clapped = true;
        a.sound?.("clap");
      }
    } else if (a.kind === "startle") {
      const length = c.actions.startle.getClip().duration;
      stage.play("startle", 0.15);
      mood = a.t < 1.1 ? "alarm" : "worried";
      done = a.t > length + 0.35;
    } else {
      stage.play("idle", 0.3);
      // a look straight at us with one brow up, and two small nods
      mood = "wry";
      const u = clamp((a.t - 0.7) / 0.9, 0, 1);
      pitch = -0.22 * Math.abs(Math.sin(u * Math.PI * 2)) * (a.calm ? 0.5 : 1);
      done = a.t > 2.4;
    }
    c.mixer.update(dt);
    if (stage.toLight) stage.toLight.value.set(-c.x * 0.6 + (c.x > 0 ? 0.25 : -0.25), 0.45, -c.z).normalize();
    this.places();
    if (a.kind === "fly") {
      const t = a.t;
      this.flyAt(t, this.at);
      // his eyes and head go after it
      this.v.copy(this.at).sub(this.head);
      const az = wrap(Math.atan2(this.v.x, this.v.z) - c.angle),
        el = Math.atan2(this.v.y, Math.max(0.15, Math.hypot(this.v.x, this.v.z)));
      const swat = t - FLY.swat,
        onCap = t >= FLY.land && t < FLY.leave,
        hidden = swat > SWAT.hands[2] + 0.05 && swat < 3.45;
      gazeLeft = clamp((az * 180) / Math.PI, -32, 32);
      gazeUp = clamp((el * 180) / Math.PI, -22, 30);
      const share = swat >= 0 && swat < SWAT.length ? 0.35 : 1;
      yaw = clamp(az * 0.7, -0.6, 0.6) * share;
      pitch = clamp(el * 0.45, -0.25, 0.35) * share;
      mood = swat < 0 ? "focus" : swat < SWAT.hands[2] - 0.15 ? "struggle" : "focus";
      if (hidden) {
        // "got it!" … he opens his hands and looks in: nothing
        const open = swat > SWAT.open;
        mood = open ? "worried" : "relief";
        gazeLeft = 0;
        gazeUp = open ? -24 : 0;
        yaw = 0;
        pitch = open ? -0.22 : 0;
      }
      if (onCap) {
        mood = "worried";
        gazeLeft = 0;
        gazeUp = 30;
        yaw = 0;
        pitch = 0.16;
      }
      // The buzz goes with it: louder before his face, softer behind his head and far off; and none while it is, for all he
      // knows, between his hands, nor while it sits on his cap.
      if (hidden || onCap) {
        if (a.heard) a.handle?.level?.(0);
        a.heard = false;
      } else if (!a.heard || t >= a.next) {
        a.heard = true;
        a.next = t + 0.06;
        const far = Math.max(0, this.v.length() - 0.6);
        a.handle?.level?.(clamp(0.72 + 0.7 * (this.at.z - this.head.z) - 0.3 * far, 0.1, 1));
      }
      if (t >= FLY.shake) {
        const u = t - FLY.shake,
          k = Math.max(0, 1 - u / 0.85);
        yaw = Math.sin(u * 24) * 0.34 * k * (a.calm ? 0.5 : 1);
        pitch = 0;
        mood = k > 0.35 ? "dizzy" : "neutral";
        gazeUp = 0;
        gazeLeft = 0;
      }
      this.drawFly(t, hidden);
      done = t >= FLY.end;
    }
    // (eased, so that nothing snaps)
    const k = Math.min(1, dt * (a.kind === "fly" && a.t >= FLY.shake ? 30 : 9));
    this.look.yaw += (yaw - this.look.yaw) * k;
    this.look.pitch += (pitch - this.look.pitch) * k;
    this.turnHead();
    if (this.face.ok) {
      this.face.set(mood);
      this.face.gazeTo[0] = gazeLeft;
      this.face.gazeTo[1] = gazeUp;
      this.face.dartIn = 9;
      this.face.update(dt);
    }
    if (done) this.end();
  }

  // The middle of his head and the top of his cap, in the world, as the clip has them this frame.
  places() {
    const { head, top } = this.bones,
      c = this.stage.coach;
    if (!head) {
      this.head.set(c.x, 1.45, c.z);
      this.crown.set(c.x, 1.78, c.z);
      return;
    }
    head.updateWorldMatrix(true, false);
    this.head.setFromMatrixPosition(head.matrixWorld);
    if (top) {
      top.updateWorldMatrix(false, false);
      this.crown.setFromMatrixPosition(top.matrixWorld);
    } else this.crown.copy(this.head).y += 0.4;
    this.head.lerp(this.crown, 0.35);
    this.crown.y += 0.035;
  }

  // Where the fly is `t` seconds into its act (into `out`).
  flyAt(t, out) {
    const h = this.head;
    // it circles him: a loose, wobbling loop
    const loop = (u) => {
      const w = u * 5.6;
      return out.set(
        h.x + Math.cos(w) * (0.6 + 0.08 * Math.sin(u * 7)),
        h.y + 0.12 + Math.sin(u * 8.3) * 0.16,
        h.z + Math.sin(w) * 0.4 + 0.05,
      );
    };
    const swat = t - FLY.swat;
    if (t < 1.1) {
      // in from off the screen, top right, to join the loop
      loop(1.1);
      const u = ease(t / 1.1),
        k = 1 - u;
      out.x += k * 3.4 + Math.sin(t * 13) * 0.25 * k;
      out.y += k * 1.5 + Math.sin(t * 17) * 0.2 * k;
      out.z += k * 0.6;
      return out;
    }
    if (swat < -0.25) return loop(t);
    if (swat < SWAT.length + 0.3) {
      // the swat, from one place of the table to the next
      let i = 0;
      while (i < FLIGHT.length - 2 && swat >= FLIGHT[i + 1][0]) i++;
      const p = FLIGHT[i],
        q = FLIGHT[i + 1],
        u = ease(clamp((swat - p[0]) / (q[0] - p[0]), 0, 1));
      out.set(h.x + p[1] + (q[1] - p[1]) * u, h.y + p[2] + (q[2] - p[2]) * u, h.z + p[3] + (q[3] - p[3]) * u);
      if (swat < 0) {
        // from the loop into the first place
        const x = out.x,
          y = out.y,
          z = out.z,
          k = ease((swat + 0.25) / 0.25);
        loop(t);
        out.x += (x - out.x) * k;
        out.y += (y - out.y) * k;
        out.z += (z - out.z) * k;
      }
      out.x += Math.sin(t * 31) * 0.018;
      out.y += Math.sin(t * 43) * 0.018;
      return out;
    }
    const last = FLIGHT[FLIGHT.length - 1];
    if (t < FLY.land) {
      const from = FLY.swat + SWAT.length + 0.3,
        u = ease((t - from) / (FLY.land - from));
      return out.set(
        h.x + last[1] + (this.crown.x - h.x - last[1]) * u + Math.sin(u * 9.4) * 0.12,
        h.y + last[2] + (this.crown.y - h.y - last[2]) * u + Math.sin(u * Math.PI) * 0.18,
        h.z + last[3] + (this.crown.z + 0.08 - h.z - last[3]) * u,
      );
    }
    out.copy(this.crown);
    out.z += 0.08;
    if (t < FLY.leave) return out;
    const u = (t - FLY.leave) / 1.2;
    out.x -= u * u * 3.2 + Math.sin(u * 14) * 0.12;
    out.y += u * 2.2 + Math.sin(u * 19) * 0.1;
    return out;
  }

  drawFly(t, hidden) {
    const { group, wings, dashes } = this.fly,
      sitting = t >= FLY.land && t < FLY.leave,
      gone = hidden || t > FLY.leave + 1.2;
    group.visible = !gone;
    dashes.visible = !gone && !sitting && !this.act.calm;
    if (gone) return;
    group.position.copy(this.at);
    // it faces where it is going (sitting: it turns this way and that)
    if (sitting) group.rotation.set(0, -Math.PI / 2 + Math.sin(Math.floor(t * 3) * 2.4) * 0.7, 0);
    else {
      this.flyAt(t - 0.04, this.past);
      this.v.copy(this.at).sub(this.past);
      group.rotation.set(
        0,
        Math.atan2(-this.v.z, this.v.x),
        clamp(Math.atan2(this.v.y, Math.hypot(this.v.x, this.v.z)), -0.6, 0.6),
      );
    }
    for (const w of wings) {
      const beat = sitting ? 1.25 : 0.25 + Math.abs(Math.sin(t * 60)) * 0.9;
      w.rotation.set(w.userData.side * beat, 0, -0.25);
    }
    if (!dashes.visible) return;
    for (let i = 0; i < DASHES; i++) {
      // a dot every so often back along where it has been
      this.flyAt(t - 0.055 * (i + 1.6), this.side);
      this.scale.setScalar(1 - i * 0.26);
      this.m.compose(this.side, this.q, this.scale);
      dashes.setMatrixAt(i, this.m);
    }
    dashes.instanceMatrix.needsUpdate = true;
  }

  // The head turned on top of what the clip does: by the world's up and his own side to side, so that it works whatever way
  // the bones lie. The mixer writes a bone only when its own value changes, so the turn is taken off before it runs.
  turnHead() {
    const { head, neck } = this.bones,
      c = this.stage.coach;
    if (!head || !neck) return;
    for (let i = 0; i < 2; i++) {
      const bone = i ? head : neck,
        share = i ? 0.62 : 0.38;
      this.kept[i].copy(bone.quaternion);
      this.turned[i] = true;
      this.side.set(Math.cos(c.angle), 0, -Math.sin(c.angle));
      this.turn.setFromAxisAngle(this.side, -this.look.pitch * share);
      this.q.setFromAxisAngle(this.v.set(0, 1, 0), this.look.yaw * share).multiply(this.turn);
      bone.parent.updateWorldMatrix(true, false);
      bone.parent.getWorldQuaternion(this.parent);
      // local' = parent⁻¹ · turn · parent · local
      this.turn.copy(this.parent).invert().multiply(this.q).multiply(this.parent);
      bone.quaternion.premultiply(this.turn);
    }
  }
  unturn() {
    const { head, neck } = this.bones;
    for (let i = 0; i < 2; i++)
      if (this.turned[i]) {
        (i ? head : neck).quaternion.copy(this.kept[i]);
        this.turned[i] = false;
      }
  }

  // Back to the pacing, as if nothing had happened (also: START, a reset).
  end() {
    const a = this.act;
    if (!a) return;
    this.act = null;
    a.handle?.stop?.();
    this.unturn();
    this.face.reset();
    this.face.set("neutral", true);
    for (const o of [this.fly.group, ...this.fly.wings]) o.rotation.set(0, 0, 0);
    this.fly.group.position.set(0, 0, 0);
    this.fly.group.visible = false;
    this.fly.dashes.visible = false;
    const c = this.stage.coach;
    c.act = null;
    this.stage.play("idle", 0.3);
  }
}
