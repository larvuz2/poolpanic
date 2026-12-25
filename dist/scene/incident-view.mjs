// Visuals for chaos incidents: visiting characters, loose animals, hazards, blackout lighting and stunts.
// Every method is a pure view of simulation state; cosmetic motion never feeds back into gameplay.
import { syncWetSpots, mopObject, wetWarmCopy } from "./wet-view.mjs";
import { THREE, COLORS } from "./kit.mjs";
import { character, dogObject, fillClassic } from "./actors.mjs";
import { CARL_TUNING } from "../incidents/carl.mjs";
import { RUNNER, runnerSpeed } from "../incidents/runner.mjs";
import {
  attachSwimmerModel,
  dropSwimmerModel,
  setQueasy,
  warmGuests,
  warmSides,
  modelWanted,
} from "./swimmer-models.mjs";
import { held, phoneObject, snapFlash, glassObject, shakerObject } from "./roof-view.mjs";
import { loadDog, dogReady, attachDogModel, dropDogModel, dogClip, playDog } from "./dog-model.mjs";
import { swimModel } from "./fish-model.mjs";
import { figurePose } from "./figure-pose.mjs";
import {
  karenObject,
  poseKaren,
  annoyPose,
  calmPose,
  Scribbles,
  KAREN_RADIUS,
  loadKaren,
  karenWarmCopy,
  scribbleWarmCast,
} from "./karen-view.mjs";
import { guidanceState } from "../guidance.mjs";
import {
  fishObject,
  fishNetObject,
  finsObject,
  gogglesObject,
  treatsObject,
  flashlightObject,
  medkitObject,
} from "./props.mjs";
import { carriedModel, loadProp, propAsked, propReady, CARRY_PROPS } from "./prop-models.mjs";
import { itemGlow, GLOW } from "./item-glow.mjs";
import { hammerObject } from "./leak-view.mjs";
import { warmTubes } from "./river-view.mjs";
import { chairObject } from "./senior-view.mjs";
import { flickerLevel, lightningLevel } from "../flicker.mjs";

const hash = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

export class IncidentView {
  constructor(w) {
    this.w = w;
    this.visitors = new Map();
    this.fish = fishObject(w, 1.45);
    this.fish.visible = false;
    w.scene.add(this.fish);
    this.fishShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 18),
      new THREE.MeshBasicMaterial({ color: 0x0b4f5a, transparent: true, opacity: 0.28, depthWrite: false }),
    );
    this.fishShadow.rotation.x = -Math.PI / 2;
    this.fishShadow.scale.set(0.7, 1.4, 1);
    w.scene.add(this.fishShadow);
    this.lastDart = 0;
    this.puddles = new Map();
    this.puddleGeo = new THREE.CircleGeometry(1, 28); // (made now, so the warm-up draws the real one)
    this.puddleMat = new THREE.MeshStandardMaterial({
      color: 0x8fd8e6,
      transparent: true,
      opacity: 0.55,
      roughness: 0.04,
      metalness: 0.2,
      depthWrite: false,
    });
    // Blackout rig: flashlight cone on the coach, flicker state and lightning.
    this.flashlight = new THREE.SpotLight(0xfff1c8, 0, 16, 0.55, 0.45, 1.2);
    this.flashlight.target = new THREE.Object3D();
    w.scene.add(this.flashlight, this.flashlight.target);
    this.flash = 0;
    this.strikeAge = null;
    this.nextLightning = 3;
    this.light = 1;
    // Door beacons shown while leading the dog out.
    this.doorBeacons = [-1, 1].map((side) => {
      const m = w.decal(w.glowMap, 2.4, 2.4, 0x9dff9a, 0, true);
      m.rotation.x = -Math.PI / 2;
      const at = w.venue.arrival.at(side, "outside");
      m.position.set(at.x, 0.05, at.z);
      w.scene.add(m);
      return m;
    });
    this.waveRing = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1.1, 48),
      new THREE.MeshBasicMaterial({
        color: 0xe6fffa,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.waveRing.rotation.x = -Math.PI / 2;
    this.waveRing.position.y = -0.2;
    w.scene.add(this.waveRing);
    this.wave = null;
    this.dizzy = new Map();
    this.dizzyGeo = new THREE.OctahedronGeometry(0.075, 0);
    this.dizzyMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
    if (w.venue.trampoline) this.buildSplashZone(w.venue.trampoline);
    // Karen: the red words that spit out of her head, and the circle on the floor where she annoys people.
    this.scribbles = new Scribbles(w.scene);
    this.karenField = new THREE.Group();
    const glow = w.decal(w.glowMap, KAREN_RADIUS * 2.3, KAREN_RADIUS * 2.3, 0xff3b30, 0, true);
    glow.rotation.x = -Math.PI / 2;
    const edge = new THREE.Mesh(
      new THREE.RingGeometry(KAREN_RADIUS - 0.07, KAREN_RADIUS, 64),
      new THREE.MeshBasicMaterial({
        color: 0xff4a3a,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    edge.rotation.x = -Math.PI / 2;
    this.karenField.add(glow, edge);
    this.karenField.visible = false;
    this.karenField.position.y = 0.045;
    this.karenField.userData = { glow, edge };
    w.scene.add(this.karenField);
  }
  // Orange-and-white floats and a landing target mark the part of the lane the trampoline lands in.
  buildSplashZone(tr) {
    const w = this.w,
      x = w.venue.lanes[tr.lane],
      group = new THREE.Group();
    const zone = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, tr.zone * 2),
      new THREE.MeshBasicMaterial({ color: 0xff7a3d, transparent: true, opacity: 0.07, depthWrite: false }),
    );
    zone.rotation.x = -Math.PI / 2;
    zone.position.set(x, -0.16, tr.landZ);
    group.add(zone);
    const geo = new THREE.SphereGeometry(0.13, 10, 8),
      zs = [];
    for (let z = tr.landZ - tr.zone; z <= tr.landZ + tr.zone + 1e-6; z += 0.4) zs.push(z);
    [0xff6a2b, 0xfff4e6].forEach((color, k) => {
      const list = zs.filter((_, i) => i % 2 === k),
        mesh = new THREE.InstancedMesh(geo, w.mat(color, { roughness: 0.35 }), list.length * 2),
        dummy = new THREE.Object3D();
      let n = 0;
      for (const side of [-1, 1])
        for (const z of list) {
          dummy.position.set(x + side * 1.6, -0.18, z);
          dummy.scale.set(1.05, 0.95, 1.3);
          dummy.updateMatrix();
          mesh.setMatrixAt(n++, dummy.matrix);
        }
      mesh.castShadow = true;
      group.add(mesh);
    });
    const target = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 0.92, 40),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    target.rotation.x = -Math.PI / 2;
    target.position.set(x, -0.155, tr.landZ);
    group.add(target);
    w.scene.add(group);
    // Glowing spot at the foot of the stairs while a daredevil is selected.
    const cue = w.decal(w.glowMap, 2.6, 2.6, 0xffd24d, 0, true);
    cue.rotation.x = -Math.PI / 2;
    cue.position.set(tr.stairBottomX, 0.05, tr.z);
    w.scene.add(cue);
    this.splashZone = { zone, target, cue };
  }
  // Light multipliers for this frame (1 = normal). Blackouts dim everything; the flicker stutters.
  lightLevel(sim, time) {
    const o = sim.outage;
    let k = 1;
    if (o?.stage === "flicker") {
      // (slow and uneven, never more than two and a half flashes a second, and a slow fade with Reduce motion: dist/flicker.mjs)
      k = flickerLevel(o.elapsed || 0, 1 - o.t / 7, this.w.reducedMotion.matches);
    } else if (o?.stage === "dark") {
      // (with Reduce motion the lights die down over a second and a half instead of cutting out)
      k = this.w.reducedMotion.matches ? 0.1 + 0.9 * Math.max(0, 1 - (o.dark || 0) / 1.5) : 0.1;
    } else if (o?.stage === "restored") k = Math.min(1, 0.1 + (1.2 - o.t) * 1.5);
    const flash = Math.max(this.flash, this.w.sky?.flash || 0);
    if (flash > 0) k = Math.max(k, 1.6 * flash);
    this.light = k;
    return { water: Math.max(0.18, Math.min(1, k)), caustic: Math.max(0.12, Math.min(1, k)) };
  }
  sync(sim, time, dt) {
    const w = this.w;
    this.syncVisitors(sim, time, dt);
    this.syncKaren(sim, time, dt);
    this.syncFish(sim, time);
    this.syncPuddles(sim);
    syncWetSpots(w, sim, time);
    this.syncOutage(sim, time, dt);
    this.syncSplashZone(sim, time);
    this.syncDizzy(sim, time);
    if (w.fishNetRack) w.fishNetRack.visible = sim.fishNet?.state !== "coach";
    if (w.flashlightRack) w.flashlightRack.visible = sim.flashlight?.state !== "coach";
    if (w.medkitRack) w.medkitRack.visible = !(sim.coaches || [sim.coach]).some((c) => c.carry === "medkit");
    const leading = sim.dog?.stage === "following";
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    // (a beacon that is not lit is not drawn: it was, at an opacity of nothing, a transparent draw call each, every frame; 24 December 2026)
    for (const b of this.doorBeacons) {
      b.material.opacity = leading ? 0.35 + pulse * 0.35 : 0;
      b.visible = !!leading;
    }
    if (this.wave) {
      this.wave.t += dt;
      const t = this.wave.t / 1.4;
      this.waveRing.visible = t < 1;
      this.waveRing.position.set(this.wave.x, -0.2, this.wave.z);
      this.waveRing.scale.setScalar(1 + t * 5.5);
      this.waveRing.material.opacity = (1 - t) * 0.55;
      if (t >= 1) this.wave = null;
    } else this.waveRing.visible = false;
  }
  syncSplashZone(sim, time) {
    const z = this.splashZone;
    if (!z) return;
    const j = sim.get(sim.jumper),
      armed = !!j && ["waiting", "climbing", "boarding", "bouncing", "flying"].includes(j.jumpStage),
      urgent = armed && (j.jumpStage !== "waiting" || j.jumpPatience < 5),
      pulse = this.w.reducedMotion.matches ? 0.5 : 0.5 + 0.5 * Math.sin(time * (urgent ? 11 : 5));
    z.zone.material.opacity = armed ? 0.14 + pulse * (urgent ? 0.26 : 0.14) : 0.07;
    z.target.material.opacity = armed ? 0.35 + pulse * 0.45 : 0.18;
    z.target.material.color.set(urgent ? 0xff5a2b : 0xffffff);
    z.target.scale.setScalar(armed ? 1 + pulse * 0.14 : 1);
    if (this.w.trampolineBed && j?.jumpStage !== "bouncing") this.w.trampolineBed.position.y = 0;
    z.cue.material.opacity = guidanceState(sim).trampoline ? 0.35 + pulse * 0.45 : 0;
  }
  // Little stars circling the heads of swimmers hurt in a trampoline crash.
  syncDizzy(sim, time) {
    const alive = new Set(),
      head = new THREE.Vector3(),
      reduced = this.w.reducedMotion.matches;
    for (const p of sim.people) {
      if (p.problem !== "injured" || !["swim", "injured", "exit"].includes(p.status)) continue;
      const g = this.w.people.get(p.id);
      if (!g) continue;
      alive.add(p.id);
      let stars = this.dizzy.get(p.id);
      if (!stars) {
        stars = new THREE.Group();
        for (let i = 0; i < 3; i++) {
          const m = new THREE.Mesh(this.dizzyGeo, this.dizzyMat);
          const a = (i / 3) * Math.PI * 2;
          m.position.set(Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36);
          stars.add(m);
        }
        this.w.scene.add(stars);
        this.dizzy.set(p.id, stars);
      }
      g.userData.head.getWorldPosition(head);
      stars.position.set(head.x, head.y + 0.42, head.z);
      stars.rotation.y = reduced ? 0 : time * 3.4;
      stars.children.forEach((m, i) => (m.position.y = reduced ? 0 : Math.sin(time * 5 + i * 2) * 0.05));
    }
    for (const [id, stars] of this.dizzy)
      if (!alive.has(id)) {
        stars.removeFromParent();
        this.dizzy.delete(id);
      }
  }
  // Big expanding ring on the water (cannonball).
  ripple(x, z) {
    this.wave = { x, z, t: 0 };
  }
  // Lightning during blackouts; returns true once per strike so the app can play thunder.
  consumeLightning() {
    const struck = this.struck;
    this.struck = false;
    return struck;
  }

  // ------------------------------------------------------------------------------------------------------
  syncVisitors(sim, time, dt = 0.016) {
    const alive = new Set(),
      reduced = this.w.reducedMotion.matches;
    for (const v of sim.visitors || []) {
      alive.add(v.id);
      let g = this.visitors.get(v.id);
      // Ids start again in every shift: a leftover from the last one (a kid where a dog now stands) is not reused.
      if (g && g.userData.visitorKind !== v.kind) {
        this.dropVisitor(v.id, g);
        g = null;
      }
      if (!g) {
        this.w.newcomer?.(); // (the next spare dog, Karen or guest is not made in this one's first frames)
        const asked =
          v.kind === "kid"
            ? { ...v, figure: "kid" }
            : v.kind === "influencer"
              ? influencerLook(v)
              : v.kind === "runner"
                ? runnerLook(v)
                : v;
        g =
          v.kind === "dog"
            ? dogObject(this.w, { bare: !this.w.headless && !!dogReady() })
            : v.kind === "karen"
              ? karenObject(this.w, v)
              : v.kind === "influencer" || v.kind === "runner"
                ? character(this.w, asked, { bare: modelWanted(asked) })
                : character(this.w, v, {
                    bare: (v.kind === "carl" || v.kind === "kid") && modelWanted(asked),
                  });
        g.userData.visitorKind = v.kind;
        if (v.kind === "runner") g.scale.setScalar(RUNNER_SIZE);
        // The cannonball man is a model (Carl or the leopard man, swimmer-models.mjs) when it is loaded, and so is the fish kid
        // (with his bucket); else the classic ones.
        if (v.kind === "carl" || v.kind === "kid" || v.kind === "influencer" || v.kind === "runner")
          try {
            attachSwimmerModel(g, asked);
          } catch (error) {
            console.error(error);
            dropSwimmerModel(g);
            fillClassic(this.w, g, v.kind === "influencer" || v.kind === "runner" ? asked : v);
          }
        // Clicking a visitor walks the coach over (or acts, when already in reach).
        g.userData.hit.userData = { kind: "visitor", id: v.id };
        if (!this.w.clickables.includes(g.userData.hit)) this.w.clickables.push(g.userData.hit);
        this.visitors.set(v.id, g);
        this.w.scene.add(g);
      }
      // Anyone near Karen covers their ears (she herself, and the dog, do not). A model is posed with the rest of him, in
      // `poseKidFigure` and `poseFigure`, since his arms are set by the clip and copied from the classic ones only while they are up.
      const annoy =
        v.kind === "kid" || v.kind === "carl"
          ? () => annoyPose(g.userData, v.karenAnnoyed > 0, time, reduced)
          : null;
      if (v.kind === "kid") this.poseKid(sim, v, g, time, dt, annoy);
      else if (v.kind === "dog") this.poseDog(sim, v, g, time, dt);
      else if (v.kind === "carl") this.poseCarl(sim, v, g, time, dt, annoy);
      else if (v.kind === "karen") poseKaren(sim, v, g, time, dt, reduced);
      else if (v.kind === "influencer") poseInfluencer(this.w, v, g, time, dt, reduced);
      else if (v.kind === "runner") poseRunner(this.w, sim, v, g, time, dt, reduced);
      if (annoy && !g.userData.rig) annoy();
    }
    for (const [id, g] of this.visitors) if (!alive.has(id)) this.dropVisitor(id, g);
  }
  // One of everything an incident brings onto the deck, made now and shown once before the shift is seen (scene.mjs
  // warmShaders), so the first dog, Karen, Carl or fish kid of a shift does not stop the game while the graphics card compiles
  // what it is drawn with (4 November 2026: the dog came in with a half-second freeze, Karen and Carl too). A model still
  // loading asks for another warm-up when it arrives.
  warmCast() {
    const w = this.w,
      cast = [],
      // A model that comes after the warm-up (a slow disk, a first launch) is never drawn by a second warm-up in play: it is
      // prepared by itself, its shaders compiled in the background and its pictures sent one a frame, and shown once for two
      // frames out of sight (scene.mjs `admitLate`). 24 December 2026.
      late = (make) => w.admitLate(make);
    const tryAdd = (make) => {
      try {
        const g = make();
        if (g) cast.push(g);
      } catch (error) {
        console.error(error);
      }
    };
    tryAdd(() => {
      const g = dogObject(w, { bare: !w.headless && !!dogReady() });
      if (!w.headless && !attachDogModel(g))
        loadDog().then(
          (t) =>
            t &&
            late(() => {
              const d = dogObject(w, { bare: true });
              attachDogModel(d);
              return d;
            }),
        );
      return g;
    });
    for (const kind of ["carl", "kid"])
      tryAdd(() => {
        const v = { id: -1, kind, type: kind, carl: kind === "carl", skin: 1, x: 0, z: 0, angle: 0 };
        const asked = kind === "kid" ? { ...v, figure: "kid" } : v;
        const g = character(w, v, { bare: modelWanted(asked) });
        attachSwimmerModel(g, asked);
        return g;
      });
    tryAdd(() => character(w, { type: "karen", skin: 0 }));
    // (a guest of each of the models that are loaded, so the first of each to arrive mid-shift sends nothing to the graphics
    // card: the first, a VIP in a queasy green, wears the crown and the tint; a child of the Kids Pool has a shader of its own;
    // 24 December 2026)
    tryAdd(() => warmSides());
    // (the first look's guest is a VIP, in the crown; a second of it is queasy, in the green tint made for it)
    const guests = warmGuests();
    w.warmedLooks = new Set(guests.map((p) => p.warmId));
    for (const [p, extra] of [
      ...guests.map((p, i) => [p, { vip: i === 0 }]),
      ...guests.slice(0, 1).map((p) => [p, { queasy: true }]),
    ])
      tryAdd(() => {
        const look = { ...p, ...extra };
        const g = character(w, look, { bare: modelWanted(look) });
        attachSwimmerModel(g, look);
        if (extra.queasy) setQueasy(g, true);
        return g;
      });
    if (w.venue.kids)
      tryAdd(() => {
        const child = { id: -1, type: "child", figure: "kid", tint: 3, skin: 1 };
        const g = character(w, child, { bare: modelWanted(child) });
        attachSwimmerModel(g, child);
        return g;
      });
    tryAdd(() => {
      const dare = { id: -1, type: "daredevil", skin: 2 };
      const g = character(w, dare, { bare: modelWanted(dare) });
      attachSwimmerModel(g, dare);
      return g;
    });
    // (a wet spot: the runner's fall leaves one, and a swimmer climbing out)
    tryAdd(() => wetWarmCopy(w));
    // (the runner and the one playing tag with them: a swimmer's model, the second in a child's colours)
    for (const pair of [0, 1])
      tryAdd(() => {
        const look = runnerLook({ id: -1, kind: "runner", pair, x: 0, z: 0, angle: 0 });
        const g = character(w, look, { bare: modelWanted(look) });
        attachSwimmerModel(g, look);
        return g;
      });
    // (the influencer: a guest's model with the phone and its flash, scene/roof-view.mjs)
    tryAdd(() => {
      const v = { id: -1, kind: "influencer", status: "posing", skin: 2, x: 0, z: 0, angle: 0 };
      const g = character(w, influencerLook(v), { bare: modelWanted(influencerLook(v)) });
      attachSwimmerModel(g, influencerLook(v));
      const phone = held(w, g, "phone", phoneObject);
      if (phone?.userData.flash) phone.userData.flash.visible = true;
      return g;
    });
    if (!w.headless) {
      const karen = karenWarmCopy();
      if (karen) cast.push(karen);
      else loadKaren().then((gltf) => gltf && late(() => karenWarmCopy()));
    }
    tryAdd(() => {
      const g = new THREE.Group();
      for (const s of scribbleWarmCast(this.scribbles)) g.add(s);
      g.add(new THREE.Mesh(this.puddleGeo, this.puddleMat), new THREE.Mesh(this.dizzyGeo, this.dizzyMat));
      g.add(w.decal(w.glowMap, 0.9, 0.9, 0xfff1b0, 0.7, true));
      return g;
    });
    // (one of each kind of particle the effects throw: splashes, sparkles, fireworks, confetti, so their shapes and materials are
    // sent to the graphics card now; 24 December 2026)
    tryAdd(() => w.warmParticles());
    // (the river's and the wave pool's tubes in each of their colours, Senior Aqua Fit's wheelchair)
    if (w.venue.river || w.venue.waves) tryAdd(() => warmTubes(w));
    if (w.venue.seniors) tryAdd(() => chairObject());
    // (the margarita glass and the cocktail shaker of the Rooftop Pool and the Cruise Ship)
    tryAdd(() => {
      const g = new THREE.Group();
      g.add(glassObject(), shakerObject());
      return g;
    });
    // (one of every carried item, their models' pictures sent to the graphics card before the first is picked up; one still on its
    // way asks for another warm-up when it is in)
    if (!w.headless) {
      const carried = () => {
        const g = new THREE.Group();
        for (const kind of [
          "fins",
          "lifering",
          "skimmer",
          "chlorine",
          "relief",
          "goggles",
          "tray",
          "mop",
          "fishnet",
          "treats",
          "hammer",
        ])
          g.add(w.carryObject(kind) || new THREE.Group());
        g.add(this.carryModel("medkit"), this.carryModel("flashlight"));
        itemGlow(THREE, g, w.glowLook || GLOW); // (its shaders and pictures too)
        return g;
      };
      for (const name of CARRY_PROPS)
        if (propAsked(name) && !propReady(name))
          loadProp(name).then(
            (t) =>
              t &&
              late(() => {
                // (only this one prop, in its place as the coach holds it: not the whole set again)
                const kind = name.replace(/^carry-/, "");
                return w.carryObject(kind) || this.carryModel(kind);
              }),
          );
      tryAdd(carried);
    }
    for (const extra of w.warmExtras || []) tryAdd(extra);
    return cast;
  }
  // A model that came after the warm-up (a slow disk): one guest of it, as the warm-up would have shown, for `admitLate`.
  lateGuests() {
    const w = this.w;
    return warmGuests()
      .filter((p) => !w.warmedLooks?.has(p.warmId))
      .map((p) => {
        w.warmedLooks?.add(p.warmId);
        return () => {
          const g = character(w, p, { bare: modelWanted(p) });
          attachSwimmerModel(g, p);
          return g;
        };
      });
  }
  dropVisitor(id, g) {
    this.w.clickables = this.w.clickables.filter((x) => x !== g.userData.hit);
    dropSwimmerModel(g); // (a cannonball man's model gives its skeleton back; nothing for the others)
    dropDogModel(g);
    g.removeFromParent();
    this.visitors.delete(id);
  }
  // A new shift starts with an empty deck.
  clearVisitors() {
    for (const [id, g] of [...this.visitors]) this.dropVisitor(id, g);
    this.scribbles.clear();
  }
  // Karen's circle of influence on the floor and the scribbles above her head, while she is loud.
  syncKaren(sim, time, dt) {
    const k = sim.karen,
      v = k && sim.visitor(k.id),
      loud = !!v && ["marching", "ranting"].includes(v.status),
      reduced = this.w.reducedMotion.matches;
    this.karenField.visible = loud;
    if (loud) {
      const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(time * 6);
      this.karenField.position.set(v.x, 0.045, v.z);
      this.karenField.userData.glow.material.opacity = 0.2 + pulse * 0.12 + (k.calming ? 0.1 : 0);
      this.karenField.userData.edge.material.opacity = 0.32 + pulse * 0.3;
      this.karenField.scale.setScalar(1 + (reduced ? 0 : pulse * 0.025));
    }
    this.scribbles.update(dt, loud, v?.x ?? 0, 2.0, v?.z ?? 0, reduced);
  }
  poseKid(sim, v, g, time, dt = 0.016, annoy = null) {
    const u = g.userData,
      reduced = this.w.reducedMotion.matches;
    g.position.set(v.x, 0, v.z);
    g.rotation.set(0, v.angle || 0, 0);
    u.root.rotation.set(0, 0, 0);
    u.root.position.set(0, 0, 0);
    const walking =
      ["entering", "walking", "sulking", "happy", "leaving", "dodging"].includes(v.status) && v.hold <= 0;
    const tempo = time * (v.status === "happy" ? 13 : v.status === "dodging" ? 16 : 10);
    u.legs.forEach((l, i) => (l.rotation.x = walking ? Math.sin(tempo + i * Math.PI) * 0.6 : 0));
    u.root.position.y = walking ? Math.abs(Math.sin(tempo)) * 0.05 : 0;
    // Both arms hug the bucket while carrying the fish.
    u.arms.forEach((a, i) =>
      a.rotation.set(
        v.hasFish ? -1.25 : Math.sin(tempo + i * Math.PI) * 0.4,
        0,
        v.hasFish ? (i ? -0.35 : 0.35) : 0,
      ),
    );
    const model = !!u.rig;
    const bucket = u.kidBucket;
    if (!model) {
      bucket.visible = v.hasFish || v.status === "crying";
      bucket.rotation.set(0, 0, 0);
      const fish = bucket.getObjectByName("bucket-fish");
      fish.visible = v.hasFish;
      const tail = fish.getObjectByName("fish-tail");
      if (tail) tail.rotation.y = reduced ? 0 : Math.sin(time * 12) * 0.5;
      if (v.status === "dumping") {
        const t = 1 - Math.max(0, v.dumpTime) / 1;
        bucket.rotation.x = t * 1.9;
        u.root.rotation.x = t * 0.25;
      }
    }
    if (v.status === "crying") {
      if (!model) {
        bucket.position.set(0.35, 0.18, 0.35);
        bucket.rotation.set(0, 0, 1.3);
      }
      u.arms.forEach((a, i) => a.rotation.set(-2.2, 0, i ? 0.55 : -0.55));
      u.root.position.y = reduced ? 0 : Math.abs(Math.sin(time * 9)) * 0.03;
      u.root.rotation.z = reduced ? 0 : Math.sin(time * 14) * 0.04;
    } else if (!model) bucket.position.set(0, 0.85, 0.42);
    if (v.status === "happy") {
      u.arms.forEach((a, i) => a.rotation.set(-1.25, 0, i ? -0.35 : 0.35));
      u.root.position.y += reduced ? 0 : Math.abs(Math.sin(time * 8)) * 0.18;
    }
    if (v.status === "sulking") u.root.rotation.x = 0.18;
    if (model) this.poseKidFigure(v, g, time, dt, annoy);
  }
  // The fish kid as a model (swimmer-models.mjs): the carrying clips while he has the fish, BucketDump while he tips it out (the
  // clip's time follows how far the dump has got: the bucket is out at the end of it, when the simulation lets the fish go: it is
  // not seen in the bucket, only in the pool), and the empty bucket on the deck beside him when he cries, with the classic arms
  // over his face (the puppet).
  poseKidFigure(v, g, time, dt, annoy = null) {
    const u = g.userData,
      reduced = this.w.reducedMotion.matches,
      crying = v.status === "crying",
      dumping = v.status === "dumping";
    if (!crying) u.root.position.y = v.status === "happy" ? u.root.position.y : 0; // (the clips bob him)
    const bucket = u.bucketModel;
    if (bucket) {
      bucket.visible = !!v.hasFish || dumping || crying;
      if (crying && !u.bucketHolder) {
        // The empty bucket on the deck beside him, on its side: out of his hands (and the mount), into a holder of its own.
        const holder = new THREE.Group();
        holder.position.set(0.35, 0.13, 0.35);
        holder.rotation.set(0, 0, 1.3);
        u.root.add(holder);
        holder.add(bucket);
        bucket.position.set(0, -u.bucketHeight / 2, 0);
        bucket.quaternion.identity();
        bucket.scale.setScalar(1);
        u.bucketHolder = holder;
      }
    }
    const was = u.lastAt;
    u.lastAt = { x: v.x, z: v.z };
    if (was && dt > 0) u.footSpeed = Math.hypot(v.x - was.x, v.z - was.z) / dt;
    u.puppet.arms = crying;
    u.puppet.legs = false;
    if (annoy?.() > 0.001) u.puppet.arms = true;
    try {
      u.rig.update(dt, {
        speed: u.footSpeed || 0,
        carry: !!v.hasFish && !!bucket,
        dump: dumping ? (1 - Math.max(0, v.dumpTime) / 1) * u.look.dumpEnd : null,
        puppet: u.puppet,
        classic: u,
      });
    } catch (error) {
      console.error(error); // the classic kid from here on
      dropSwimmerModel(g);
      fillClassic(this.w, g, v);
    }
  }

  poseDog(sim, v, g, time, dt = 0.016) {
    const u = g.userData,
      w = this.w,
      d = sim.dog,
      reduced = w.reducedMotion.matches;
    const inWater = ["swim", "paddle"].includes(v.status);
    const moving =
      ["entering", "zoom", "carry", "steal", "bowl", "to-edge", "following", "leaving"].includes(v.status) &&
      (v.path?.length || 0) > 0;
    let y = 0;
    if (v.status === "leap") y = Math.sin(v.leapT * Math.PI) * 0.9 - 0.55 * v.leapT;
    else if (v.status === "climb") y = Math.sin(v.leapT * Math.PI) * 0.6 - 0.55 * (1 - v.leapT);
    else if (inWater) y = -0.55;
    else if (!w.venue.isDeck(v.x, v.z, sim.level, 0.05)) y = reduced ? 0 : 0.5; // hop over furniture
    // (the model, as soon as it is in: the shift's warm-up has drawn it already, so it costs nothing new here)
    if (!u.dogModel && dogReady() && !w.headless) attachDogModel(g);
    const speed = u.lastAt ? Math.hypot(v.x - u.lastAt.x, v.z - u.lastAt.z) / Math.max(dt, 1e-3) : 0;
    u.lastAt = { x: v.x, z: v.z };
    g.position.set(v.x, y, v.z);
    g.rotation.set(0, v.angle || 0, 0);
    if (u.dogModel) {
      const [clip, rate] = dogClip(v.status, Math.min(speed, 12), inWater, moving);
      playDog(u, clip, reduced && clip === "Shake" ? 0.4 : rate, dt);
      if (v.status === "shake" && !reduced && Math.random() < 0.6) w.splash(v.x, 0.6, v.z, 2, true);
      if (inWater && !reduced && Math.random() < 0.15) w.splash(v.x, -0.15, v.z, 2, true);
      u.shadow.visible = !inWater && y < 0.1;
      this.dogCarry(u, d);
      return;
    }
    const tempo = time * (moving ? 19 : 7);
    u.root.rotation.set(0, 0, 0);
    u.root.position.set(0, moving && !reduced ? Math.abs(Math.sin(tempo)) * 0.08 : 0, 0);
    u.legs.forEach((l, i) => {
      const phase = i === 0 || i === 3 ? 0 : Math.PI;
      l.rotation.x = moving || inWater ? Math.sin(tempo + phase) * (inWater ? 0.7 : 0.85) : 0;
    });
    u.tail.rotation.z = reduced ? 0 : Math.sin(time * (v.status === "following" ? 24 : 13)) * 0.65;
    u.head.rotation.set(v.status === "sniff" ? 0.5 + Math.sin(time * 9) * 0.1 : moving ? -0.1 : 0, 0, 0);
    u.tongue.visible = moving || v.status === "following" || v.status === "sniff";
    u.ears.forEach((e, i) => (e.rotation.x = moving && !reduced ? Math.sin(tempo * 0.5 + i) * 0.4 - 0.3 : 0));
    if (v.status === "shake" && !reduced) {
      u.root.rotation.z = Math.sin(time * 42) * 0.38;
      if (Math.random() < 0.6) w.splash(v.x, 0.6, v.z, 2, true);
    }
    if (v.status === "following" && !moving) {
      u.root.rotation.x = -0.35;
      u.legs[0].rotation.x = u.legs[2].rotation.x = -1.1;
    }
    if (inWater && !reduced && Math.random() < 0.15) w.splash(v.x, -0.15, v.z, 2, true);
    u.shadow.visible = !inWater && y < 0.1;
    this.dogCarry(u, d);
  }
  // What the dog has in his mouth: the fins or the goggles he stole.
  dogCarry(u, d) {
    const w = this.w;
    const carry = d?.carry?.type || null;
    if (u.carryKind !== carry) {
      u.mouth.clear();
      u.carryKind = carry;
      // (the coach's own models of them, prop-models.mjs: what he takes back is what the dog ran off with)
      if (carry === "fins") {
        const f = carriedModel("carry-fins", finsObject(w));
        f.scale.setScalar(0.7);
        f.rotation.set(Math.PI / 2, 0, Math.PI / 2);
        u.mouth.add(f);
      } else if (carry === "goggles") {
        const g = carriedModel("carry-goggles", gogglesObject(w));
        g.scale.setScalar(0.9);
        u.mouth.add(g);
      }
    }
  }
  poseCarl(sim, v, g, time, dt = 0.016, annoy = null) {
    const u = g.userData,
      reduced = this.w.reducedMotion.matches;
    g.position.set(v.x, 0, v.z);
    g.rotation.set(0, v.angle || 0, 0);
    u.root.rotation.set(0, 0, 0);
    u.root.position.set(0, 0, 0);
    u.shadow.visible = true;
    const running =
      ["walking", "running", "charge", "carded", "leaving"].includes(v.status) ||
      (v.status === "entering" && v.hold <= 0);
    const tempo = time * (v.status === "charge" ? 21 : v.status === "running" ? 15 : 10);
    u.legs.forEach((l, i) => l.rotation.set(running ? Math.sin(tempo + i * Math.PI) * 0.75 : 0, 0, 0));
    u.arms.forEach((a, i) => a.rotation.set(running ? Math.sin(tempo + (i + 1) * Math.PI) * 0.85 : 0, 0, 0));
    if (running && !reduced) u.root.position.y = Math.abs(Math.sin(tempo)) * 0.07;
    switch (v.status) {
      case "windup": {
        u.root.position.y = -0.08;
        u.arms.forEach((a, i) => a.rotation.set(0.6, 0, (i ? -1 : 1) * 1.25));
        u.legs.forEach((l, i) => (l.rotation.x = reduced ? 0 : Math.sin(time * 14 + i * Math.PI) * 0.45));
        break;
      }
      case "charge":
        u.root.rotation.x = 0.35;
        break;
      case "flying": {
        const t = 1 - v.timer / CARL_TUNING.flight;
        g.position.y = Math.sin(t * Math.PI) * 2.6 - t * 0.5;
        u.root.rotation.x = reduced ? 0.6 : t * Math.PI * 1.15;
        u.root.position.y = 0.55;
        u.legs.forEach((l) => l.rotation.set(-2.15, 0, 0));
        u.arms.forEach((a, i) => a.rotation.set(-1.7, 0, i ? 0.55 : -0.55));
        u.shadow.visible = false;
        break;
      }
      case "floating": {
        g.position.y = -0.46 + (reduced ? 0 : Math.sin(time * 3) * 0.05);
        u.root.rotation.x = -Math.PI / 2;
        u.root.position.set(0, 0.2, 0.5);
        u.arms.forEach((a, i) =>
          a.rotation.set(0, 0, (i ? -1 : 1) * (1.35 + (reduced ? 0 : Math.sin(time * 5 + i) * 0.15))),
        );
        u.legs.forEach((l, i) => (l.rotation.z = i ? -0.45 : 0.45));
        u.shadow.visible = false;
        break;
      }
      case "swimming": {
        g.position.y = -0.39;
        u.root.rotation.x = Math.PI / 2;
        u.root.position.set(0, 0.27, -0.65);
        u.arms.forEach((a, i) => a.rotation.set(Math.sin(time * 9 + i * Math.PI) * 1.4, 0, 0));
        u.shadow.visible = false;
        break;
      }
      case "climbing": {
        const t = 1 - v.timer / CARL_TUNING.climb;
        g.position.y = -0.39 * (1 - t);
        u.root.rotation.x = (Math.PI / 2) * (1 - t);
        u.root.position.set(0, 0.27 * (1 - t), -0.65 * (1 - t));
        u.arms.forEach((a) => a.rotation.set(-1.5 * (1 - t), 0, 0));
        break;
      }
      case "carded":
        u.root.rotation.x = 0.22;
        break;
      case "waiting":
        u.arms.forEach((a, i) => a.rotation.set(-1.2, 0, i ? 0.9 : -0.9));
        u.legs[0].rotation.x = reduced ? 0 : Math.max(0, Math.sin(time * 9)) * -0.25;
        break;
    }
    if (u.rig) this.poseFigure(v, g, dt, annoy);
  }
  // The cannonball man as a model (see figure-pose.mjs): over the classic poses above, which stay under it (the climb's arms
  // and legs are copied onto the model from them). His clip comes from where the simulation has him; the body settles onto its
  // front in the water and stands up again to climb out, as a swimmer's does.
  poseFigure(v, g, dt, annoy = null) {
    const u = g.userData,
      pose = figurePose(v),
      fit = u.fit || 1,
      lie = pose.lie || 0;
    const at = pose.at === "edge" && v.edge ? v.edge : v;
    g.position.set(at.x, -0.39 * lie, at.z);
    // He turns round to where he is going, not at once (the simulation turns him to face the wall as the swim back begins).
    const yaw = v.angle || 0;
    u.yaw =
      u.yaw === undefined
        ? yaw
        : u.yaw + Math.atan2(Math.sin(yaw - u.yaw), Math.cos(yaw - u.yaw)) * Math.min(1, dt * 10);
    g.rotation.y = u.yaw;
    u.root.rotation.set((Math.PI / 2) * lie, 0, 0);
    u.root.position.set(0, 0.27 * lie, -0.65 * fit * lie);
    u.root.scale.setScalar(1 - 0.15 * lie);
    u.shadow.visible = lie === 0 && v.status !== "flying";
    u.puppet.arms = u.puppet.legs = !!pose.puppet;
    if (annoy?.() > 0.001) u.puppet.arms = true;
    // How fast he covers the ground, from where he is drawn (a hit-stop, with no time passing, keeps the last speed).
    const was = u.lastAt;
    u.lastAt = { x: at.x, z: at.z };
    if (was && dt > 0) u.footSpeed = Math.hypot(at.x - was.x, at.z - was.z) / dt;
    try {
      u.rig.update(dt, {
        speed: pose.swim || pose.jump != null ? 0 : u.footSpeed || 0,
        swim: !!pose.swim,
        stroke: pose.stroke ?? 1,
        jump: pose.jump ?? null,
        puppet: u.puppet,
        classic: u,
      });
    } catch (error) {
      // A failing model must not stop the shift: this is the classic Carl from here on.
      console.error(error);
      dropSwimmerModel(g);
      fillClassic(this.w, g, v);
    }
  }
  syncPuddles(sim) {
    const w = this.w,
      alive = new Set();
    this.puddleGeo ||= new THREE.CircleGeometry(1, 28);
    for (const h of sim.hazards || []) {
      if (h.kind !== "puddle") continue;
      alive.add(h.id);
      let m = this.puddles.get(h.id);
      if (!m) {
        m = new THREE.Mesh(this.puddleGeo, this.puddleMat);
        m.rotation.x = -Math.PI / 2;
        m.rotation.z = h.id;
        m.receiveShadow = true;
        w.scene.add(m);
        this.puddles.set(h.id, m);
      }
      const k = Math.min(1, h.life / 3 + 0.4);
      m.position.set(h.x, 0.014, h.z);
      m.scale.set(h.r * k, h.r * k * 0.78, 1);
    }
    for (const [id, m] of this.puddles)
      if (!alive.has(id)) {
        m.removeFromParent();
        this.puddles.delete(id);
      }
  }
  syncOutage(sim, time, dt) {
    const w = this.w,
      o = sim.outage,
      k = this.light,
      base = w.baseLight;
    w.hemi.intensity = base.hemi * Math.min(1.35, k);
    w.sun.intensity = base.sun * Math.min(1.35, k);
    w.fill.intensity = base.fill * Math.min(1.35, k);
    w.scene.environmentIntensity = base.env * Math.max(0.12, Math.min(1, k));
    const dark = o?.stage === "dark";
    w.emergency.intensity = dark ? 0.36 + 0.08 * Math.sin(time * 3) : 0;
    const calm = w.reducedMotion.matches;
    if (dark) {
      this.nextLightning -= dt;
      if (this.nextLightning <= 0) {
        this.strikeAge = 0;
        this.struck = true; // (the thunder: with Reduce motion the strike is a slow, gentle glow, flicker.mjs)
        this.nextLightning = 4 + hash(time) * 5;
      }
    }
    if (this.strikeAge !== null) {
      this.strikeAge += dt;
      this.flash = lightningLevel(this.strikeAge, calm);
      if (this.flash <= 0 && this.strikeAge > 0.3) this.strikeAge = null;
    } else this.flash = 0;
    const stormy = o && o.stage !== "restored";
    for (const glass of w.windowGlass || [])
      glass.material.color.setScalar(stormy ? Math.min(1, 0.22 + this.flash) : 1);
    // Lamps follow the hour (dark glass by day, glowing after dusk) and die with the power.
    const hour = w.ambience?.glow ?? 0;
    for (const dim of w.dimmers || []) dim(k, dark);
    if (w.poolLamps)
      w.poolLamps.material.color
        .copy(w.poolLamps.base)
        .multiplyScalar(Math.max(0.06, Math.min(1, k)) * (w.ambience?.lamp ?? 1));
    if (w.stringLights)
      w.stringLights.visible = hour > 0.05 && !(dark || (o?.stage === "flicker" && k < 0.9));
    // (the coach with the torch, whichever of a crew it is)
    const c = (sim.coaches || []).find((q) => q.carry === "flashlight") || sim.coach,
      on = c.carry === "flashlight" && k < 0.95;
    this.flashlight.intensity = on ? 70 : 0;
    if (on) {
      const fx = Math.sin(c.angle || 0),
        fz = Math.cos(c.angle || 0);
      this.flashlight.position.set(c.x + fx * 0.4, (c.y || 0) + 1.3, c.z + fz * 0.4);
      this.flashlight.target.position.set(c.x + fx * 4.5, 0, c.z + fz * 4.5);
      this.flashlight.target.updateMatrixWorld();
    }
    if (w.fuseSparks) {
      // (the sparks stay small, and steady with Reduce motion)
      const beat = Math.floor(time * 6);
      w.fuseSparks.material.opacity = stormy ? (calm ? 0.5 : hash(beat) * 0.95) : 0;
      w.fuseSparks.visible = !!stormy; // (not drawn when it shows nothing)
      w.fuseLight.intensity = stormy ? (calm ? 2 : hash(beat + 3) * 4) : 0;
    }
    if (w.fuseLever)
      w.fuseLever.rotation.z = dark
        ? 2.5
        : c.busy?.kind === "breaker"
          ? 2.5 * (1 - c.busy.t / c.busy.duration)
          : 0;
  }
  syncFish(sim, time) {
    const f = sim.fish,
      w = this.w,
      reduced = w.reducedMotion.matches;
    const loose = f?.stage === "loose";
    this.fish.visible = loose;
    this.fishShadow.visible = loose;
    if (!loose) return;
    const leap = f.leap > 0 && !reduced ? Math.sin((1 - f.leap / 0.55) * Math.PI) : 0;
    this.fish.position.set(f.x, -0.32 + leap * 1.25 + (reduced ? 0 : Math.sin(time * 3) * 0.03), f.z);
    this.fish.rotation.set(-leap * 0.6, f.heading || 0, reduced ? 0 : Math.sin(time * 9) * 0.12);
    const body = this.fish.getObjectByName("fish-body"),
      tail = this.fish.getObjectByName("fish-tail");
    const speed = Math.hypot(f.vx, f.vz);
    if (tail) tail.rotation.y = reduced ? 0 : Math.sin(time * (8 + speed * 5)) * (0.35 + speed * 0.08);
    if (body) body.rotation.y = reduced ? 0 : Math.sin(time * (8 + speed * 5) + 1) * 0.08;
    // (A fish with the model swims in its vertex shader: the wave runs at the tail's rate and swings as far as its speed asks.)
    swimModel(this.fish, reduced ? 0 : time * (8 + speed * 5), reduced ? 0 : 0.09 + speed * 0.015);
    this.fishShadow.position.set(f.x, -1.31, f.z);
    this.fishShadow.rotation.z = -(f.heading || 0);
    if (f.burst > 0 && time - this.lastDart > 0.25) {
      this.lastDart = time;
      w.splash(f.x, -0.15, f.z, 8);
    }
    if (leap > 0.9 && Math.random() < 0.2) w.splash(f.x, -0.1, f.z, 4, true);
  }

  // Swimmer poses owned by incidents (fleeing, trampoline stunts, crash victims lying on the deck).
  pose(sim, p, g, time) {
    const u = g.userData;
    u.shadow.scale.set(1, 1, 1);
    u.shadow.position.z = 0;
    if (p.status === "trampoline") this.poseJumper(sim, p, g, time);
    else if (p.status === "injured") this.poseInjured(sim, p, g, time);
    if (p.status === "fleeing" && p.fleePhase === "leap") {
      const t = p.leapT || 0,
        arc = Math.sin(t * Math.PI);
      g.position.y = -0.39 * (1 - t) + arc * 1.1;
      u.root.rotation.set((Math.PI / 2) * (1 - t) - arc * 0.4, 0, 0);
      u.root.position.set(0, 0.27 * (1 - t), -0.65 * (1 - t) * (u.fit || 1));
      u.root.scale.setScalar(u.baseScale || 1);
      u.arms.forEach((a, i) => a.rotation.set(-2.6, 0, i ? -0.5 : 0.5));
      u.legs.forEach((l, i) => (l.rotation.x = Math.sin(t * Math.PI * 2 + i) * 0.6));
      u.puppet.arms = u.puppet.legs = true;
      u.shadow.visible = false;
    }
  }
  poseJumper(sim, p, g, time) {
    const u = g.userData,
      tr = sim.venue.trampoline,
      stage = p.jumpStage,
      motion = this.w.reducedMotion.matches ? 0 : 1;
    if (!tr || !stage || stage === "toStairs") return;
    u.puppet.arms = u.puppet.legs = true; // every stunt is a pose of its own
    const y = p.y || 0,
      { arms, legs } = u;
    g.position.y = y;
    u.shadow.visible = y < 0.05;
    u.hit.position.y = 0.9;
    if (stage === "waiting") {
      // Warming up at the foot of the stairs; frantic once patience runs low.
      const urgent = p.jumpPatience < 5,
        hop = Math.abs(Math.sin(time * (urgent ? 11 : 6))) * motion;
      u.root.position.y = hop * (urgent ? 0.13 : 0.05);
      arms.forEach((a, i) =>
        a.rotation.set(
          urgent
            ? -2.8 + Math.sin(time * 12 + i * Math.PI) * 0.35 * motion
            : -((time * 7 + i * Math.PI) % (Math.PI * 2)) * motion - 0.2,
          0,
          i ? -0.18 : 0.18,
        ),
      );
      legs.forEach(
        (l, i) =>
          (l.rotation.x = urgent ? Math.max(0, Math.sin(time * 11 + i * Math.PI)) * -0.4 * motion : 0),
      );
    } else if (stage === "climbing") {
      const k = time * 9 * motion;
      u.root.rotation.x = 0.18;
      u.root.position.y = Math.abs(Math.sin(k)) * 0.05;
      legs.forEach((l, i) => (l.rotation.x = Math.sin(k + i * Math.PI) * 0.55 - 0.25));
      arms.forEach((a, i) => a.rotation.set(-0.9 + Math.sin(k + i * Math.PI) * 0.35, 0, 0));
    } else if (stage === "boarding") {
      const k = time * 9 * motion;
      legs.forEach((l, i) => (l.rotation.x = Math.sin(k + i * Math.PI) * 0.5));
      arms.forEach((a, i) => a.rotation.set(-1.45, 0, i ? -1.1 : 1.1));
    } else if (stage === "bouncing") {
      // The bed sags under each landing; arms swing overhead at the top of every bounce.
      const squat = Math.max(0, 1 - (y - tr.bedY) / 0.35),
        sag = squat * 0.22;
      g.position.y = y - sag;
      u.root.position.y = -squat * 0.1;
      legs.forEach((l) => (l.rotation.x = -squat * 0.5));
      arms.forEach((a, i) => a.rotation.set(squat > 0.3 ? 0.45 : -2.9, 0, i ? -0.25 : 0.25));
      if (this.w.trampolineBed) this.w.trampolineBed.position.y = -sag;
    } else if (stage === "flying") {
      // One and a half front flips around the hips, tucked in the middle, stretched into the dive.
      const t = p.jumpT || 0,
        e = t * t * (3 - 2 * t),
        theta = Math.PI * 3 * e,
        h = u.hipsY ?? 0.85, // the flips turn about the hips
        tuck = Math.sin(Math.min(1, Math.max(0, (t - 0.12) / 0.7)) * Math.PI);
      u.root.rotation.x = theta;
      u.root.position.set(0, h * (1 - Math.cos(theta)), -h * Math.sin(theta));
      legs.forEach((l) => (l.rotation.x = -1.9 * tuck));
      arms.forEach((a, i) => a.rotation.set(-2.9 + tuck * 1.7, 0, (i ? -0.3 : 0.3) * (1 - tuck)));
    }
  }
  // Crash victims lie on their backs until the medical kit arrives, then sit up while being bandaged.
  poseInjured(sim, p, g, time) {
    const u = g.userData,
      motion = this.w.reducedMotion.matches ? 0 : 1,
      b = (sim.coaches || []).find((c) => c.busy?.kind === "heal")?.busy || sim.coach.busy,
      sit = p.healing && b?.kind === "heal" ? Math.min(1, b.t / b.duration) : 0,
      theta = -Math.PI / 2 + sit * 1.1,
      h = u.hipsY ?? 0.45;
    g.position.y = 0;
    u.puppet.arms = u.puppet.legs = true;
    if (p.path?.length) {
      // Limping clear of the edge, one hand on the sore head.
      const k = time * 6 * motion;
      u.root.rotation.set(0.14, 0, Math.sin(k) * 0.12);
      u.legs.forEach((l, i) => (l.rotation.x = Math.sin(k + i * Math.PI) * 0.35));
      u.arms[0].rotation.set(-2.5, 0, 0.55);
      u.arms[1].rotation.set(0.2, 0, -0.25);
      return;
    }
    u.root.rotation.set(theta, 0, Math.sin(time * 1.7 + u.phase) * 0.05 * motion * (1 - sit));
    u.root.position.set(0, h * (1 - Math.cos(theta)) - (h - (u.depth ?? 0.3)), -h * Math.sin(theta));
    u.legs.forEach(
      (l, i) =>
        (l.rotation.x = -Math.PI / 2 - theta + (i ? Math.sin(time * 3 + u.phase) * 0.12 * motion : 0)),
    );
    u.arms[0].rotation.set(sit ? -0.3 : 0.1, 0, sit ? 0.2 : 0.85);
    u.arms[1].rotation.set(
      sit ? -0.3 : -1.6 + Math.sin(time * 2.4 + u.phase) * 0.45 * motion,
      0,
      sit ? -0.2 : -0.3,
    );
    u.shadow.scale.set(1.1, 2.2, 1);
    u.shadow.position.z = -0.25;
    u.hit.position.y = 0.35;
  }
  poseCoach(sim, cu, time) {
    const c = sim.coach;
    if (c.carry === "flashlight" && !c.swimming) {
      cu.carry.position.set(0.28, 1.2, 0.42);
      cu.arms[1].rotation.set(-1.35, 0, 0);
    }
    if (c.calming && !c.swimming) calmPose(cu, time);
    // The plant room (incidents/leak.mjs): the classic coach hangs from the pipe by both arms, and pounds the tank with one.
    if (c.pole) cu.arms.forEach((a) => a.rotation.set(Math.PI, 0, 0));
    if (c.hammering) {
      const beat = this.w.reducedMotion.matches ? 0 : Math.sin(time * 12.5);
      cu.arms[1].rotation.set(-1.5 + beat * 0.8, 0, 0);
      cu.carry.position.set(0.3, 1.25 + beat * 0.25, 0.55);
      cu.carry.rotation.set(1.2 - beat * 0.6, 0, 0);
    }
    if (c.busy) {
      const heal = c.busy.kind === "heal";
      cu.arms.forEach((a, i) => a.rotation.set(-1.35 + Math.sin(time * 14 + i * Math.PI) * 0.3, 0, 0));
      if (heal) {
        cu.root.position.y = -0.22;
        cu.legs.forEach((l, i) => (l.rotation.x = i ? -1.3 : 0.2));
      }
    }
    // The mop: held across the body, its head down by the feet; swept side to side while mopping.
    if (c.carry === "mop" && !c.swimming) {
      const mopping = c.busy?.kind === "mop" && !this.w.reducedMotion.matches;
      cu.carry.position.set(0.32, 0.12, 0.5);
      cu.carry.rotation.set(-0.45, 0, -0.35 + (mopping ? Math.sin(time * 11) * 0.45 : 0));
      cu.arms[1].rotation.set(-0.9, 0, 0);
    }
    if (c.carry === "fishnet") {
      const fish = cu.carry.getObjectByName("net-fish");
      if (fish) fish.visible = !!c.netLoaded;
      if (!c.swimming && !c.waterTransition) {
        cu.carry.position.set(0.45, 1.05, 0.1);
        cu.carry.rotation.set(-0.35, 0, 0);
        cu.arms[1].rotation.set(-0.8, 0, 0);
      }
    }
  }
  // (each its Meshy model in the place of the code-built one, prop-models.mjs `carriedModel`; the net's fish and the torch's glow
  // kept apart, so they show whichever is drawn)
  carryModel(kind) {
    const w = this.w;
    if (kind === "mop") return mopObject(w);
    if (kind === "fishnet") {
      const net = fishNetObject(w);
      return carriedModel("carry-fishnet", net, [net.getObjectByName("net-fish")]);
    }
    if (kind === "treats") return carriedModel("carry-treats", treatsObject(w));
    if (kind === "medkit") return carriedModel("carry-medkit", medkitObject(w));
    if (kind === "hammer") return carriedModel("carry-hammer", hammerObject(w)); // (the plant room's: incidents/leak.mjs)
    if (kind === "flashlight") {
      const g = new THREE.Group();
      g.add(carriedModel("carry-flashlight", flashlightObject(w)));
      const glow = w.decal(w.glowMap, 0.9, 0.9, 0xfff1b0, 0.7, true);
      glow.position.z = 0.4;
      g.add(glow);
      return g;
    }
    return null;
  }
}

// ---- the influencer (incidents/influencer.mjs) ---------------------------------------------------------------------------------
// A guest of the pool to look at: one of the five generic swimmers (by their `skin`), not a visitor's classic figure.
function influencerLook(v) {
  return { ...v, visitor: false, type: "intermediate", figure: undefined };
}
// Filming on the deck: the rooftop's Selfie clip and its pink phone (scene/roof-view.mjs) while they pose, flashing at each snap;
// strolling to a better angle with the phone still out; the phone put away once they are moved on. The classic figure holds its
// phone arm up instead.
function poseInfluencer(w, v, g, time, dt, reduced) {
  const u = g.userData,
    walking = ["entering", "strolling", "leaving"].includes(v.status) && !(v.hold > 0),
    posing = v.status === "posing",
    filming = posing || v.status === "strolling" || v.status === "entering";
  g.position.set(v.x, 0, v.z);
  g.rotation.set(0, (posing ? (v.face ?? v.angle) : v.angle) || 0, 0);
  u.root.position.set(0, 0, 0);
  u.root.rotation.set(0, 0, 0);
  const phone = held(w, g, "phone", phoneObject);
  if (phone) {
    phone.visible = filming;
    if (posing) snapFlash(phone, u, 0, time);
    else if (phone.userData.flash) phone.userData.flash.visible = false;
  }
  if (u.rig) {
    u.puppet.arms = u.puppet.legs = false;
    u.rig.update(dt, { speed: walking ? 1.4 : 0, selfie: posing ? 0 : null, puppet: u.puppet, classic: u });
    return;
  }
  const tempo = time * 9;
  u.legs.forEach((l, i) => (l.rotation.x = walking && !reduced ? Math.sin(tempo + i * Math.PI) * 0.55 : 0));
  u.arms[0].rotation.set(filming ? -1.4 : 0, 0, filming ? 0.3 : 0);
  u.arms[1].rotation.set(0, 0, posing ? -0.9 + (reduced ? 0 : Math.sin(time * 3) * 0.1) : 0);
}

// ---- the runner (incidents/runner.mjs) ----------------------------------------------------------------------------------------
// A kid: the boy's model a little smaller; the one playing tag with them in a child's colours (swimmer-models.mjs `dressChild`).
const RUNNER_SIZE = 0.86;
function runnerLook(v) {
  return {
    ...v,
    visitor: false,
    figure: undefined,
    skin: 0,
    ...(v.pair ? { type: "child", tint: 5 } : { type: "beginner" }),
  };
}
// Out of the door at a walk, crouched on their marks, then the Run clip; the whistle: leaning back in a skid, then head down and a
// scratch of it; the fall: up, over and flat on their back, and up again.
function poseRunner(w, sim, v, g, time, dt, reduced) {
  const u = g.userData,
    r = sim.runners?.find((q) => q.id === v.id),
    stage = v.status,
    flying = stage === "flying",
    down = stage === "down",
    skid = stage === "skid";
  g.position.set(v.x, 0, v.z);
  g.rotation.set(0, v.angle || 0, 0);
  u.root.position.set(0, 0, 0);
  u.root.rotation.set(0, 0, 0);
  // How far over onto their back they are: 0 standing, 1 flat.
  const flat = flying
    ? Math.min(1, (r?.t || 0) / RUNNER.fly)
    : down
      ? Math.min(1, Math.max(0, (RUNNER.down - (r?.t || 0)) / 0.3))
      : 0;
  const speed =
    stage === "running" || flying || skid
      ? runnerSpeed(sim.level)
      : stage === "entering" && !(v.hold > 0)
        ? RUNNER.door
        : stage === "sulking"
          ? RUNNER.walk
          : 0;
  if (stage === "ready") u.root.rotation.x = 0.3; // (on their marks)
  if (skid) {
    u.root.rotation.x = -0.32;
    if (!reduced && Math.random() < 0.5) w.splash(v.x, 0.02, v.z, 2, true);
  }
  if (stage === "sheepish") u.root.rotation.x = 0.2;
  if (flat > 0) {
    const fit = (u.fit || 0.9) * flat;
    u.root.rotation.x = (-Math.PI / 2) * flat;
    u.root.position.set(0, (u.depth ?? 0.16) * flat, 0.65 * fit);
    if (flying && !reduced) u.root.position.y += Math.sin(flat * Math.PI) * 0.75;
  }
  u.puppet.arms = u.puppet.legs = flying || down || skid;
  const kick = reduced ? 0 : Math.sin(time * 18);
  u.arms.forEach((a, i) =>
    a.rotation.set(
      skid ? -0.6 : 0,
      0,
      flying ? (i ? -2.4 : 2.4) + kick * 0.4 : down ? (i ? -1.5 : 1.5) : i ? -1 : 1,
    ),
  );
  u.legs.forEach(
    (l, i) => (l.rotation.x = flying ? -0.7 + (i ? kick : -kick) * 0.5 : skid ? -0.6 + i * 0.35 : 0),
  );
  if (u.rig) {
    // (sheepish: a scratch of the head, the clip they have for standing about)
    if (stage === "sheepish" && !u.sheepish) u.rig.idleFor = 100;
    u.sheepish = stage === "sheepish";
    u.rig.update(dt, { speed: flat > 0 || skid ? 0 : speed, puppet: u.puppet, classic: u });
    return;
  }
  if (speed && !flying && !skid) {
    const tempo = time * speed * 4;
    u.legs.forEach((l, i) => (l.rotation.x = Math.sin(tempo + i * Math.PI) * 0.7));
    u.arms.forEach((a, i) => a.rotation.set(Math.sin(tempo + (1 - i) * Math.PI) * 0.8, 0, 0));
  }
}
