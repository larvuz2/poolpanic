// The Rooftop Pool on screen (17 October 2026): the guests, the sunbeds' towels, the DJ and the bartender. A guest in the water
// stands in it chest-deep (the bench step along the near wall first, then the floor), facing their group while they chat (a bubble
// now and then over whoever is talking), the city when alone; on the drop the whole pool dances (DanceBoth, on the beat). A guest on
// a sunbed lies back on it (TubeFloat: the reclined body the river's riders have). A margarita served is in the guest's hand while
// they sip it. A selfie: the phone held up, wading to the edge, then up on the knife edge facing the pool and leaning back out over
// the drop, more and more the longer it lasts. Overboard: the head and two waving arms in the gutter past the edge, splashing.
// Behind the counter the bartender shakes; behind the booth the DJ plays (the DJ clip, on the beat), throwing the hands up on the
// drop. Only the picture moves here.
import { THREE } from "./kit.mjs";
import { ROOF, ROOF_BEDS } from "../roof-plan.mjs";
import { CHILL } from "../rooftop.mjs";
import { danceAt } from "../dance.mjs";
import { propModel } from "./prop-models.mjs";
import { character } from "./actors.mjs";
import { loadFigure, attachSwimmerModel } from "./swimmer-models.mjs";
import { waitingInWater } from "../rescue.mjs";
import { mergeGeos, paint, placed } from "./geom.mjs";

const WATER = -0.08,
  FLOOR = -1.24,
  BENCH = -0.62,
  GUTTER = -0.62,
  GUTTER_FLOOR = -0.82;
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// The floor under a guest at x: the bench step along the near wall, then the pool's floor.
export const roofFloorAt = (x) => {
  const t = clamp((x - (-ROOF.halfX + 0.42)) / 0.3, 0, 1);
  return BENCH + (FLOOR - BENCH) * t;
};

// Something held in the right hand (a margarita, a phone): made once, hung on the hand bone of the model (or the classic arm).
export function held(w, g, key, make) {
  const u = g.userData;
  u.held ||= {};
  // (Made on the classic arm before the model came: hung again on the model's hand.)
  if (u.held[key]?.parent && u.held[key].userData.onModel === !!u.model) return u.held[key];
  u.held[key]?.removeFromParent();
  const hand = u.model?.getObjectByName("RightHand");
  const item = make();
  item.visible = false;
  if (hand) {
    hand.updateMatrixWorld(true);
    const s = new THREE.Vector3();
    hand.getWorldScale(s);
    item.scale.multiplyScalar(1 / (s.x || 1));
    hand.add(item);
  } else if (u.arms?.[0]) {
    item.position.set(0, -0.62, 0.08);
    u.arms[0].add(item);
  } else return null;
  item.userData.onModel = !!hand;
  u.held[key] = item;
  return item;
}
// A steel cocktail shaker: a tin, its cap, a cut of light along it.
let shakerShapes = null;
export function shakerObject() {
  shakerShapes ||= [
    new THREE.CylinderGeometry(0.045, 0.036, 0.15, 12),
    new THREE.CylinderGeometry(0.03, 0.044, 0.06, 12),
  ];
  const g = new THREE.Group(),
    steel = new THREE.MeshStandardMaterial({ color: 0xd8dde2, metalness: 0.9, roughness: 0.22 });
  const tin = new THREE.Mesh(shakerShapes[0], steel);
  tin.position.y = 0.02;
  const cap = new THREE.Mesh(shakerShapes[1], steel);
  cap.position.y = 0.125;
  g.add(tin, cap);
  return g;
}
let cupShape = null; // (one shape for every stand-in glass)
export function glassObject() {
  const g = propModel("margarita", { height: 0.16 }, (s) => {
    const cup = new THREE.Mesh(
      (cupShape ||= new THREE.ConeGeometry(0.07, 0.07, 10, 1, true)),
      new THREE.MeshStandardMaterial({ color: 0xe9f5b0, side: THREE.DoubleSide }),
    );
    cup.rotation.x = Math.PI;
    cup.position.y = 0.12;
    s.add(cup);
  });
  const wrap = new THREE.Group();
  g.position.set(0, -0.02, 0.06);
  wrap.add(g);
  return wrap;
}
// The selfie phone (4 November 2026): big enough to read from the game's camera, in a hot-pink case, its screen lit (the guest's
// own face on it, more or less) toward the face, and a flash that pops at each snap (`userData.flash`, scene/roof-view.mjs).
// Made standing up along y with the screen facing +z, then turned so the screen faces back along the hand toward the face.
let flashTexture = null;
// (the phone's shapes are made once for every phone: one a guest held in the hand used to make four new ones, 24 December 2026)
let phoneShapes = null;
export function phoneObject() {
  const phone = new THREE.Group();
  phoneShapes ||= {
    body: new THREE.BoxGeometry(0.1, 0.19, 0.018),
    screen: new THREE.PlaneGeometry(0.084, 0.168),
    lens: new THREE.CylinderGeometry(0.012, 0.012, 0.006, 12),
  };
  const body = new THREE.Mesh(
    phoneShapes.body,
    new THREE.MeshStandardMaterial({ color: 0xff3d8b, roughness: 0.45 }),
  );
  const screen = new THREE.Mesh(phoneShapes.screen, new THREE.MeshBasicMaterial({ color: 0x9fe6ff }));
  screen.position.z = 0.0095;
  const lens = new THREE.Mesh(
    phoneShapes.lens,
    new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.2, metalness: 0.6 }),
  );
  lens.rotation.x = Math.PI / 2;
  lens.position.set(-0.026, 0.07, -0.011);
  phone.add(body, screen, lens);
  if (!flashTexture && typeof document !== "undefined") {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d"),
      grad = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.25, "rgba(255,255,240,0.8)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = grad;
    x.fillRect(0, 0, 64, 64);
    flashTexture = new THREE.CanvasTexture(c);
  }
  if (flashTexture) {
    const flash = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: flashTexture,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    flash.position.set(0, 0.06, 0.03);
    flash.visible = false;
    phone.add(flash);
    phone.userData.flash = flash;
  }
  phone.userData.screen = screen;
  // In the hand: across the palm by the fingers, the screen toward the wrist (and so the face, the arm held out).
  phone.position.set(0, 0.09, 0.02);
  phone.rotation.set(PHONE_TURN[0], PHONE_TURN[1], PHONE_TURN[2]);
  const wrap = new THREE.Group();
  wrap.add(phone);
  wrap.userData = phone.userData;
  return wrap;
}
const PHONE_TURN = [Math.PI / 2, Math.PI / 6, (-5 * Math.PI) / 6]; // (measured: upright, the screen square to the face)

// A speech bubble (three dots) over a chatting guest's head.
let bubbleTexture = null;
function bubble(w, g) {
  const u = g.userData;
  if (u.bubble) return u.bubble;
  if (!bubbleTexture && typeof document !== "undefined") {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 96;
    const x = c.getContext("2d");
    x.fillStyle = "rgba(255,255,255,0.95)";
    x.beginPath();
    x.roundRect(8, 8, 112, 60, 26);
    x.fill();
    x.beginPath();
    x.moveTo(40, 64);
    x.lineTo(30, 90);
    x.lineTo(62, 64);
    x.fill();
    x.fillStyle = "#3a3a46";
    for (const cx of [38, 64, 90]) {
      x.beginPath();
      x.arc(cx, 38, 8, 0, Math.PI * 2);
      x.fill();
    }
    bubbleTexture = new THREE.CanvasTexture(c);
    bubbleTexture.colorSpace = THREE.SRGBColorSpace;
  }
  if (!bubbleTexture) return null;
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: bubbleTexture, depthWrite: false, transparent: true }),
  );
  s.scale.set(0.42, 0.32, 1);
  s.visible = false;
  g.add(s);
  u.bubble = s;
  return s;
}

// The flash at each snap of the Selfie clip (frames 16 and 52 of its 72, tools/blender/character_clips.py), or every 1.5 s on
// the classic figure; no snaps once they are losing the balance.
const SNAPS = [16 / 24, 52 / 24];
export function snapFlash(phone, u, dread, time) {
  const flash = phone.userData.flash;
  if (!flash) return;
  const action = u.rig?.actions?.selfie;
  let since = Infinity;
  if (dread <= 0.55) {
    if (action) {
      if (u.rig.current === "selfie")
        for (const at of SNAPS) if (action.time >= at) since = Math.min(since, action.time - at);
    } else since = time % 1.5;
  }
  const k = since < 0.18 ? 1 - since / 0.18 : 0;
  flash.visible = k > 0;
  flash.scale.setScalar(0.2 + 0.9 * k);
  flash.material.opacity = k;
  phone.userData.screen?.material.color.setHex(k > 0 ? 0xffffff : 0x9fe6ff);
}

// The Rooftop Pool's part of a guest's frame. True when it has posed them (the rest of the world sync is skipped).
export function roofPose(w, sim, p, g, time, dt) {
  const u = g.userData,
    motion = w.reducedMotion?.matches ? 0 : 1;
  const glass = held(w, g, "glass", glassObject),
    phone = held(w, g, "phone", phoneObject);
  if (glass) glass.visible = (p.sipping || 0) > 0;
  // (The phone comes out only once the guest is up on the edge: wading there, they move like anyone in the water.)
  if (phone) phone.visible = p.problem === "selfie" && p.selfie?.stage === "posing";
  if (u.bubble) u.bubble.visible = false;
  const inWater =
    p.status === "swim" ||
    (p.status === "exit" && ["water", "climb"].includes(p.exitPhase)) ||
    (p.status === "evacuating" && p.evacWater && sim.venue.chill.wading(p.x, p.z)) ||
    (p.status === "fleeing" && ["swim", "leap"].includes(p.fleePhase)) ||
    (p.status === "enter" && p.goal === "pool" && p.stepT > 0);
  const lying = p.status === "lounge" || (p.status === "enter" && p.goal === "bed" && p.stepT > 0);
  if (!inWater && !lying && p.status !== "overboard") return false;
  u.root.position.set(0, 0, 0);
  u.root.rotation.set(0, 0, 0);
  u.root.scale.setScalar(u.baseScale || 1);
  u.legs.forEach((l) => (l.rotation.x = 0));
  u.puppet.arms = u.puppet.legs = false;
  u.soreEyes.visible = p.problem === "eyes";
  u.f.visible = false;
  u.shadow.visible = false;
  let rig = { speed: 0, puppet: u.puppet, classic: u };
  const height = (u.fit || 1) * 1.75;
  if (p.status === "overboard") {
    // In the gutter past the edge: standing waist-deep in the running water, soaked, facing the pool and waving for help.
    g.position.set(p.x, GUTTER_FLOOR + Math.sin(time * 6 + (u.phase || 0)) * 0.03 * motion, p.z);
    g.rotation.set(0, -Math.PI / 2, 0);
    u.hit.position.y = height * 0.8;
    rig = { speed: 0, panic: true, puppet: u.puppet, classic: u };
    if (motion && Math.random() < dt * 5) w.splash(p.x, GUTTER + 0.05, p.z, 2, true, 0xe8ffff);
  } else if (lying) {
    // On a sunbed: lying back on it, the feet to the pool, the head on the raised back.
    const b = (p.bed != null && sim.venue.chill.bed(sim, p.bed)) || { x: p.x, z: p.z, angle: Math.PI / 2 };
    const hips = u.hipsY ?? 0.82,
      k = p.status === "lounge" ? 1 : clamp(1 - p.stepT / CHILL.lieDown, 0, 1),
      seat = 0.366 * hips,
      face = b.angle ?? Math.PI / 2;
    const x = b.x + 0.25 * Math.sin(face),
      z = b.z;
    g.position.set(p.x + (x - p.x) * k, (0.5 - seat) * k + 0 * (1 - k), p.z + (z - p.z) * k);
    g.rotation.set(0, face, 0);
    u.hit.position.y = 0.5;
    rig = k > 0.35 ? { tube: { float: true }, puppet: u.puppet, classic: u } : rig;
  } else {
    // Standing in the water, chest-deep: on the bench step by the near wall, on the floor further out.
    const floorAt = w.chillFloorAt || roofFloorAt;
    let y = floorAt(p.x);
    if (p.status === "enter")
      y = (1 - clamp(1 - p.stepT / CHILL.step, 0, 1)) * 0 + clamp(1 - p.stepT / CHILL.step, 0, 1) * BENCH;
    if (p.status === "exit" && p.exitPhase === "climb") y = BENCH + (0 - BENCH) * (p.exitProgress || 0);
    let facing = p.angle ?? Math.PI / 2;
    const s = p.problem === "selfie" ? p.selfie : null;
    g.position.set(p.x, y, p.z);
    u.hit.position.y = 1.0;
    const moving = (p.actualSpeed || 0) > 0.15 && !waitingInWater(sim, p);
    rig = { speed: moving ? Math.max(0.9, p.actualSpeed * 1.6) : 0, puppet: u.puppet, classic: u };
    if (s && (s.stage === "climbing" || s.stage === "posing")) {
      // Up on the knife edge, facing the pool with the city behind. Climbing up is the body rising out of the water; only once
      // the guest stands on the edge does the selfie start (the creator, 4 November 2026): the phone out, the Selfie clip, then
      // SelfieWobble as the time runs out, and the whole body tipping back over the drop.
      const climb = s.stage === "climbing" ? clamp(s.t / CHILL.climbUp, 0, 1) : 1,
        dread = s.stage === "posing" ? clamp(s.t / s.limit, 0, 1) : 0;
      g.position.y = floorAt(p.x) + (WATER + 0.02 - floorAt(p.x)) * climb;
      facing = -Math.PI / 2;
      g.rotation.set(0, facing, 0);
      if (s.stage === "posing") {
        const clip = !!u.rig?.actions?.selfie;
        const lean =
          (clip
            ? 0.03 + 0.2 * dread + Math.sin(time * (2.5 + dread * 4)) * 0.06 * dread
            : 0.08 + 0.3 * dread + Math.sin(time * (2.5 + dread * 4)) * (0.04 + 0.1 * dread)) * motion;
        g.rotateOnWorldAxis(Z_AXIS, -lean);
        rig = { speed: 0, selfie: dread > 0.55 ? 1 : 0, puppet: u.puppet, classic: u };
        if (!clip) {
          // The classic figure (no model): the phone arm up, the other flailing.
          u.arms[0].rotation.set(0, 0, 2.6);
          u.arms[1].rotation.set(0, 0, -0.5 - Math.sin(time * 7) * 0.4 * dread);
          u.puppet.arms = true;
        }
        if (phone) snapFlash(phone, u, dread, time);
      } else rig = { speed: 0, puppet: u.puppet, classic: u };
    } else {
      g.rotation.set(0, facing, 0);
      // Tipsy: a sway.
      if (p.tipsy && motion) g.rotateOnWorldAxis(Z_AXIS, Math.sin(time * 1.9 + (u.phase || 0)) * 0.07);
      // On the drop the whole pool dances.
      if ((sim.roof?.hype || 0) > 0 && p.status === "swim" && !p.problem) {
        const d = danceAt(sim.time || 0);
        rig = { speed: 0, dance: { clip: "danceBoth", time: d.time }, puppet: u.puppet, classic: u };
        g.position.y += Math.max(0, Math.sin(d.phase * Math.PI)) * 0.12 * motion;
      } else if (p.problem === "drink" && !moving) {
        // Waiting for a margarita: a hand up to catch the coach's eye.
        u.arms[0].rotation.set(0, 0, 2.2 + Math.sin(time * 5) * 0.25);
        u.puppet.arms = true;
      }
      // Chatting: a bubble over whoever is talking (they take turns).
      if (p.chatting && motion) {
        const turn = Math.floor(time / 2.6 + (p.group || 0) * 0.37) % 4,
          me = (p.id + (p.group || 0)) % 4;
        if (turn === me) {
          const b = bubble(w, g);
          if (b) {
            b.visible = true;
            b.position.set(0.25, height + 0.28 + Math.sin(time * 3) * 0.02, 0);
          }
        }
      }
    }
  }
  try {
    u.rig?.update(dt, rig);
  } catch (error) {
    console.error(error);
  }
  return true;
}

// ---- the beds, the ripples, the DJ and the bartender ----------------------------------------------------------------------

// The pillow and the folded towel of a made-up sunbed, in the bed's own frame (its head, the raised back, toward -x).
function madeUp() {
  const part = (w, h, d, x, y, colour, tilt = 0) =>
    paint(placed(new THREE.BoxGeometry(w, h, d), { at: [x, y, 0], rot: [0, 0, tilt] }), colour);
  return [
    part(0.26, 0.09, 0.5, -0.7, 0.68, 0xf2e8d5, -0.62),
    part(0.07, 0.095, 0.505, -0.7, 0.68, 0xd9774f, -0.62),
    part(0.42, 0.05, 0.56, 0.16, 0.475, 0xf4efe2),
    part(0.1, 0.052, 0.562, 0.08, 0.475, 0x3f9a9c),
    part(0.05, 0.052, 0.562, 0.26, 0.475, 0x3f9a9c),
  ];
}

// A rolled towel at the foot of every free bed; a towel spread under a guest; a crumpled towel and an empty glass on a messy one.
// Instanced, one draw a kind, each bed's switched on and off by its own place (26 December 2026: as plain meshes they were baked into
// the room's static batches at the build, so every sunbed showed all three, the crumpled lumps too, the whole shift).
function towels(w, ctx) {
  const roll = () => new THREE.CylinderGeometry(0.11, 0.11, 0.5, 10).rotateX(Math.PI / 2),
    band = () => new THREE.CylinderGeometry(0.113, 0.113, 0.06, 10).rotateX(Math.PI / 2),
    lumps = Array.from({ length: 4 }, (_, i) =>
      paint(
        placed(new THREE.SphereGeometry(0.2, 8, 6), {
          at: [-0.4 + i * 0.28, 0.5 + (i % 2) * 0.04, (i % 3) * 0.08 - 0.08],
          rot: [0, i, 0],
          scale: [1.3, 0.35, 0.9],
        }),
        0xf8f6f0,
      ),
    );
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  const kind = (name, geometry, place) => {
    const mesh = new THREE.InstancedMesh(geometry, cloth, ROOF_BEDS.length),
      at = new THREE.Matrix4(),
      gone = new THREE.Matrix4().makeScale(0, 0, 0);
    mesh.name = "towels:" + name;
    mesh.castShadow = false;
    mesh.frustumCulled = false;
    w.scene.add(mesh);
    return (b, i, shown) => {
      let on = shown;
      const set = (v) => {
        on = v;
        mesh.setMatrixAt(i, v ? at.makeTranslation(...place(b)) : gone);
        mesh.instanceMatrix.needsUpdate = true;
      };
      set(shown);
      return {
        get visible() {
          return on;
        },
        set visible(v) {
          if (v !== on) set(v);
        },
      };
    };
  };
  const rolled = kind("rolled", mergeGeos([paint(roll(), 0xf8f6f0), paint(band(), 0x9a9690)]), (b) => [
      b.x + (b.cabana ? 0.6 : 0.7),
      b.cabana ? 0.62 : 0.5,
      b.z,
    ]),
    spread = kind("spread", paint(new THREE.BoxGeometry(1.7, 0.02, 0.62), 0xf8f6f0), (b) => [
      b.x + 0.1,
      b.cabana ? 0.58 : 0.47,
      b.z,
    ]),
    crumpled = kind("crumpled", mergeGeos(lumps), (b) => [b.x, 0, b.z]),
    // a free sunbed made up: a striped pillow on the raised back, a folded towel on the seat (the cabanas have their own pillows)
    made = kind("made", mergeGeos(madeUp()), (b) => (b.cabana ? [b.x, -5, b.z] : [b.x, 0, b.z]));
  // (every bed's rolled towel its own colour)
  const tint = new THREE.Color(),
    rolls = w.scene.getObjectByName("towels:rolled");
  ROOF_BEDS.forEach((b, i) =>
    rolls.setColorAt(i, tint.set([0xe2574c, 0x2f8fd0, 0xf2b53a, 0x3aa878, 0xc65a9a][i % 5])),
  );
  ctx.towels = ROOF_BEDS.map((b, i) => {
    const empty = propModel("margarita", { height: 0.16 });
    empty.position.set(b.x + 0.55, 0.02, b.z + (b.cabana ? 1.0 : 0.6));
    empty.rotation.z = 1.4;
    empty.visible = false;
    w.scene.add(empty);
    w.liveProps.push(empty);
    const lump = crumpled(b, i, false);
    const roll1 = rolled(b, i, true),
      pillow = made(b, i, true);
    return {
      rolled: {
        get visible() {
          return roll1.visible;
        },
        set visible(v) {
          roll1.visible = pillow.visible = v;
        },
      },
      spread: spread(b, i, false),
      crumpled: {
        get visible() {
          return lump.visible;
        },
        set visible(v) {
          lump.visible = empty.visible = v;
        },
      },
    };
  });
}

export function buildRoofCast(w, venue, ctx) {
  towels(w, ctx);
  buildCast(w, ctx);
}
// The DJ (at ctx.djSpot, facing ctx.djAngle, on a riser ctx.djY high) and the bartender (at ctx.barSpot, facing ctx.barAngle): the
// cruise ship's Lido Bar has its own, and the dressed Aqua Disco has both (scene/discoclub.mjs).
export function buildCast(w, ctx) {
  ctx.cast = [];
  // (the chat bubble's picture is made with the pool, unseen, not in the frame of the first chat)
  const spare = w.group(0, 0, 0, w.scene);
  spare.visible = false;
  bubble(w, spare);
  for (const who of [
    {
      id: "dj",
      name: "DJ",
      at: ctx.djSpot,
      y: ctx.djY ?? 0.25,
      angle: ctx.djAngle ?? Math.PI,
      type: "advanced",
    },
    {
      id: "bartender",
      name: "Bartender",
      at: ctx.barSpot,
      y: 0,
      angle: ctx.barAngle ?? 0,
      type: "intermediate",
    },
  ]) {
    if (!who.at) continue;
    const person = {
      id: "roof-" + who.id,
      type: who.type,
      figure: who.id,
      skin: who.id === "dj" ? 3 : 1,
      shape: 0.5,
      name: who.name,
    };
    const g = character(w, person);
    g.position.set(who.at.x, who.y, who.at.z);
    g.rotation.y = who.angle;
    w.scene.add(g);
    w.liveProps.push(g);
    w.clickables = w.clickables.filter((m) => m !== g.userData.hit);
    // (their close-ups in the Rooftop Pool's intro cinematic: scene/intro-cinematic.mjs)
    if (w.cineSpots)
      w.cineSpots[who.id] = {
        x: who.at.x,
        y: who.y,
        z: who.at.z,
        angle: who.angle,
        head: 1.5,
        dist: 2.3,
        side: who.id === "dj" ? -0.6 : 0.6,
      };
    const member = { who: who.id, g, rig: null };
    ctx.cast.push(member);
    loadFigure(who.id).then((t) => {
      if (!t || !g.parent) return;
      try {
        member.rig = attachSwimmerModel(g, person);
        // The bartender's shaker, in his right hand (his clip Shake moves it).
        if (who.id === "bartender") {
          const shaker = held(w, g, "shaker", shakerObject);
          if (shaker) shaker.visible = true;
        }
      } catch (error) {
        console.warn("The " + who.name + " stays classic.", error);
      }
    });
  }
}

export function syncRoof(w, sim, time, dt, ctx) {
  const R = sim?.roof;
  // The towels.
  if (R && ctx.towels)
    R.beds.forEach((bed, i) => {
      const t = ctx.towels[i];
      t.rolled.visible = !bed.guest && !bed.messy;
      t.spread.visible = !!bed.guest && sim.get(bed.guest)?.status === "lounge";
      t.crumpled.visible = bed.messy;
    });
  // The ripples round everyone standing in the water (the most stirred first), and the slosh of the drop.
  const ripples = ctx.ripples;
  if (ripples) {
    const stirring = (sim?.people || [])
      .filter((p) => p.status === "swim" || (p.status === "exit" && p.exitPhase === "water"))
      .map((p) => ({ p, k: 0.3 + Math.min(1, (p.actualSpeed || 0) * 1.5) + (R?.hype > 0 ? 0.8 : 0) }))
      .sort((a, b) => b.k - a.k);
    for (let i = 0; i < ripples.length; i++) {
      const s = stirring[i];
      if (s) ripples[i].set(s.p.x, s.p.z, s.k, (s.p.id || 0) * 1.7);
      else ripples[i].set(0, 0, 0, 0);
    }
    w.water.material.uniforms.uSplash.value = R?.hype > 0 ? Math.min(1, R.hype / 2) : 0;
  }
  syncCast(w, sim, time, dt, ctx);
}
// The DJ and the bartender, on the beat.
export function syncCast(w, sim, time, dt, ctx) {
  const R = sim?.roof;
  // (the intro cinematic holds the shift: the DJ plays to the world's clock meanwhile)
  const d = danceAt(w.cinematic ? time : sim?.time || 0),
    dark = sim?.outage?.stage === "dark";
  for (const c of ctx.cast || []) {
    const u = c.g.userData;
    if (!c.rig) {
      // The classic figure: the DJ's arms working the decks, the bartender's shaking.
      const beat = Math.sin(d.phase * Math.PI * 2);
      u.arms?.forEach((a, i) => a.rotation.set(-0.9 + (i ? beat : -beat) * 0.25, 0, 0));
      u.root.position.y = Math.max(0, Math.sin(d.phase * Math.PI)) * 0.04;
      continue;
    }
    let state = { speed: 0, puppet: u.puppet, classic: u };
    if (c.who === "dj")
      state =
        R?.hype > 0 || dark
          ? { speed: 0, dance: { clip: "danceBoth", time: d.time }, puppet: u.puppet, classic: u }
          : { speed: 0, dance: { clip: "dj", time: d.time }, puppet: u.puppet, classic: u };
    else state = { speed: 0, dance: { clip: "shake", time: time % 2 }, puppet: u.puppet, classic: u };
    try {
      c.rig.update(dt, state);
    } catch (error) {
      console.error(error);
    }
  }
}
