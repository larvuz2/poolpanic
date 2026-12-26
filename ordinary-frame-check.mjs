// The ordinary frame (24 December 2026, the creator: "this lag should never happen in the app"): what a frame does for nothing, kept from coming
// back. It checks, in Node and in a few seconds, what a real graphics card and a profile are needed to measure: that nothing a guest, a coach or the
// camera does every frame makes a new object, that the guests' skinned meshes have bounds of their own that hold every clip (so they can be left
// out of the picture when they are outside it), that a guest can be stepped every second frame or not at all without losing the time, and that the
// coach's face draws the very numbers it did before it stopped making lists (a hash of every face bone through 3000 frames).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import * as THREE from "./dist/assets/three.module.js";
import { GLTFLoader } from "./dist/assets/GLTFLoader.js";
import { CoachFace, EXPRESSION_NAMES } from "./dist/scene/coach-face.mjs";
import { SwimmerRig, SWIMMERS, bounded, BOUNDS_GROWTH } from "./dist/scene/swimmer-models.mjs";
import { seatState } from "./dist/scene/senior-view.mjs";
import { bumpLean } from "./dist/deck-physics.mjs";

// ---- the coach's face: the same numbers, made without lists -----------------------------------------------------------------
{
  const bytes = readFileSync(new URL("./dist/assets/coach-panic.glb", import.meta.url));
  const json = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
  const nodes = json.nodes;
  const build = (i) => {
    const n = nodes[i],
      o = new THREE.Object3D();
    o.name = n.name;
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation);
    if (n.scale) o.scale.fromArray(n.scale);
    if (n.extras) o.userData = n.extras;
    for (const c of n.children || []) o.add(build(c));
    return o;
  };
  const root = new THREE.Group(),
    head = new THREE.Object3D();
  head.name = "Head";
  root.add(head);
  head.add(build(nodes.findIndex((n) => n.name === "Face")));
  let seed = 12345;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const face = new CoachFace(root, rnd);
  const bones = [];
  root.traverse((o) => o.name && bones.push(o));
  const h = createHash("sha256");
  const currentL = face.current.L;
  for (let f = 0; f < 3000; f++) {
    const mood = f % 90 === 0 ? EXPRESSION_NAMES[(f / 90) % EXPRESSION_NAMES.length] : null;
    face.update(f % 7 === 0 ? 0.033 : 0.0167, { mood, still: f > 2500 && f < 2700 });
    if (f === 1000) face.set("alarm", true);
    if (f === 1001) {
      // (a jump to an expression makes the face's own numbers, once; after that they are kept)
      assert.notEqual(face.current.L, currentL);
    }
    if (f === 2000) face.reset();
    for (const o of bones)
      h.update(
        Float64Array.from([
          o.position.x,
          o.position.y,
          o.position.z,
          o.quaternion.x,
          o.quaternion.y,
          o.quaternion.z,
          o.quaternion.w,
          o.scale.x,
          o.scale.y,
          o.scale.z,
        ]),
      );
  }
  assert.equal(
    h.digest("hex"),
    "2ba4e1d7ad5be685c22e7daf6cae46dbc11f5aa9e7bd266f8fe559839783fb12",
    "the face draws the numbers it drew before it stopped making a list a frame",
  );
  // the face's own numbers stay the same objects frame after frame (and never the tables')
  const f2 = new CoachFace(root, rnd);
  const L = f2.current.L,
    R = f2.current.R,
    eye = L.eye,
    browIn = R.browIn;
  for (let i = 0; i < 120; i++) f2.update(0.0167, { mood: i < 60 ? "alarm" : "relief" });
  assert.equal(f2.current.L, L);
  assert.equal(f2.current.R, R);
  assert.equal(L.eye, eye);
  assert.equal(R.browIn, browIn);
  assert.deepEqual(
    new CoachFace(root, rnd).current.L.eye,
    [1, 1],
    "the table's neutral eyes were never written on",
  );
}

// ---- nothing new for a guest who is not bumped, not a senior ---------------------------------------------------------------
{
  const p = { type: "beginner", status: "queue" };
  assert.equal(seatState(p), seatState({ type: "advanced" }), "the answer that says nothing is one object");
  assert.equal(bumpLean(p), bumpLean({}), "so is the lean of one who is not bumped");
  assert.deepEqual(bumpLean(p), { x: 0, z: 0 });
  assert.equal(seatState({ type: "senior", wheelchair: true, status: "queue" }, 0).seat, "sit");
  assert.equal(seatState({ type: "senior", wheelchair: true, status: "exit" }, 1).seat, "push");
  assert.equal(seatState({ type: "senior", wheelchair: true, status: "swim" }, 1).seat, null);
}

// ---- stepping a guest every second frame, or not at all, loses no time ------------------------------------------------------
{
  const mk = () => {
    const actions = {};
    for (const name of ["idle", "scratch", "walk", "run", "swim", "panic"])
      actions[name] = {
        name,
        time: 0,
        reset() {
          return this;
        },
        play() {},
        stop() {},
        setEffectiveWeight() {},
        setEffectiveTimeScale() {},
        crossFadeFrom() {},
        getClip: () => ({ duration: 6 }),
      };
    const mixer = {
      calls: 0,
      advanced: 0,
      update(dt) {
        this.calls++;
        this.advanced += dt;
      },
    };
    return { rig: new SwimmerRig(mixer, actions, { walk: 1, run: 3 }), mixer };
  };
  const everyFrame = mk(),
    second = mk(),
    off = mk();
  second.rig.thin = 1;
  off.rig.thin = 2;
  for (let i = 0; i < 124; i++) for (const m of [everyFrame, second, off]) m.rig.update(1 / 60, { speed: 0 });
  assert.equal(everyFrame.mixer.calls, 124);
  // (a rig is never thinned in its first four frames: a guest is not drawn in the model's bind pose)
  assert.equal(off.mixer.calls, 4, "not at all, but for the first four frames");
  assert.equal(second.mixer.calls, 4 + 60, "every second frame, after the first four");
  assert.ok(
    Math.abs(second.mixer.advanced + second.rig.owed - 124 / 60) < 1e-9,
    "the time not run is owed, not lost",
  );
  assert.ok(
    Math.abs(off.rig.owed - 1) < 1e-9,
    "(a second's worth at most is kept for one that has been away longer)",
  );
  const before = off.mixer.advanced;
  off.rig.thin = 0;
  off.rig.update(1 / 60, { speed: 0 });
  assert.equal(off.mixer.calls, 5, "back in the picture it is stepped at once");
  assert.ok(Math.abs(off.mixer.advanced - before - (1 + 1 / 60)) < 1e-9, "and plays what it missed");
  assert.equal(off.rig.owed, 0);
}

// ---- the guests' skinned meshes have a bound of their own that holds every clip -----------------------------------------------
{
  globalThis.self = globalThis;
  globalThis.document = {
    createElementNS: () => ({
      addEventListener(t, f) {
        if (t === "load") setTimeout(f, 0);
      },
      removeEventListener() {},
      set src(v) {},
      width: 4,
      height: 4,
    }),
  };
  // (the characters' pictures are WebP since the art pass: the loader first asks whether this machine reads them)
  globalThis.Image = class {
    width = 1;
    height = 1;
    set src(v) {
      setTimeout(() => this.onload?.(), 0);
    }
  };
  const v = new THREE.Vector3();
  for (const look of SWIMMERS) {
    const buf = readFileSync(new URL("./dist/assets/" + look.file, import.meta.url));
    const gltf = await new Promise((ok, no) =>
      new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", ok, no),
    );
    const scene = gltf.scene;
    await import("./dist/scene.mjs"); // (it says how a body's sphere is worked out)
    scene.traverse((o) => o.isMesh && (o.frustumCulled = false)); // (as the game's loader has them: swimmer-models.mjs fetchTemplate)
    bounded(scene);
    const meshes = [];
    scene.traverse((o) => o.isSkinnedMesh && meshes.push(o));
    assert.ok(meshes.length > 0, look.id + " has a skinned mesh");
    for (const m of meshes) {
      assert.equal(m.frustumCulled, true, look.id + " is left out of the picture when it is outside it");
      assert.ok(m.boundingSphere && m.boundingSphere.radius > 0);
      // In the room: round the whole body, not a dot at the feet (26 December 2026: a guest near the coach vanished in the Coach Cam).
      const round = m.boundingSphere.clone().applyMatrix4(m.matrixWorld),
        body = new THREE.Box3().setFromObject(scene, true);
      assert.ok(
        round.radius > 0.7 && round.radius < 3,
        `${look.id}: a sphere of ${round.radius.toFixed(2)} m`,
      );
      for (const y of [body.min.y, body.max.y])
        assert.ok(
          round.containsPoint(v.set(round.center.x, y, round.center.z)),
          look.id + ", head and feet in it",
        );
    }
    const mixer = new THREE.AnimationMixer(scene);
    let worst = 0;
    for (const clip of gltf.animations) {
      const a = mixer.clipAction(clip);
      a.play();
      const n = Math.max(6, Math.ceil(clip.duration * 6));
      for (let i = 0; i <= n; i++) {
        a.time = (clip.duration * i) / n;
        mixer.update(0);
        scene.updateMatrixWorld(true);
        for (const m of meshes) {
          const count = m.geometry.attributes.position.count;
          for (let k = 0; k < count; k += 7) {
            m.getVertexPosition(k, v);
            worst = Math.max(worst, v.distanceTo(m.boundingSphere.center) / m.boundingSphere.radius);
          }
        }
      }
      a.stop();
    }
    assert.ok(
      worst <= 1 / 1.25,
      `${look.id}: every vertex of every clip is inside its sphere with a quarter to spare (${worst.toFixed(2)} of it)`,
    );
    assert.ok(BOUNDS_GROWTH >= 1.25);
  }
}

// ---- a clip's tracks that write what the bones already have are not played (the mixer's biggest cost, a third and more of it) ----------------------
{
  const { pruneRestTracks } = await import("./dist/scene/clip-prune.mjs");
  const { clone } = await import("./dist/assets/SkeletonUtils.js");
  const load = async (file) => {
    const buf = readFileSync(new URL("./dist/assets/" + file, import.meta.url));
    return new Promise((ok, no) =>
      new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", ok, no),
    );
  };
  for (const file of ["swimmer-boy.glb", "swimmer-heavy-man.glb", "coach-panic.glb"]) {
    const a = await load(file),
      b = await load(file);
    const before = a.animations.reduce((n, c) => n + c.tracks.length, 0);
    const dropped = pruneRestTracks(b.scene, b.animations);
    const bones = [...new Set(b.animations[0].tracks.map((t) => t.name.slice(0, t.name.lastIndexOf("."))))]
      .length;
    for (const clip of b.animations)
      assert.ok(
        clip.tracks.length <= bones + 3,
        `${file} ${clip.name}: a rotation for each bone, the hips' travel and little else (${clip.tracks.length} of ${bones} bones)`,
      );
    assert.ok(dropped >= before * 0.6, `${file}: most of the tracks said nothing (${dropped} of ${before})`);
    // the same shift of poses, with and without: every bone where it was
    const play = (g) => {
      const m = clone(g.scene),
        mixer = new THREE.AnimationMixer(m);
      for (const name of [/idle/i, /walk/i, /run/i]) {
        const clip = g.animations.find((c) => name.test(c.name));
        if (!clip) continue;
        const act = mixer.clipAction(clip);
        act.play();
        act.setEffectiveWeight(0.4);
      }
      for (let i = 0; i < 400; i++) mixer.update(1 / 60);
      m.updateMatrixWorld(true);
      const out = [];
      m.traverse((o) => o.isBone && out.push(...o.matrixWorld.elements));
      return out;
    };
    const pa = play(a),
      pb = play(b);
    let worst = 0;
    for (let i = 0; i < pa.length; i++) worst = Math.max(worst, Math.abs(pa[i] - pb[i]));
    assert.ok(
      worst < 1e-3,
      `${file}: the bones are where they were (${worst.toExponential(1)} in the file's own centimetres)`,
    );
  }
  // a track that moves a bone in any clip is kept in all of them (a blend needs both sides)
  const scene = new THREE.Group(),
    bone = new THREE.Object3D();
  bone.name = "Mount";
  scene.add(bone);
  const still = new THREE.VectorKeyframeTrack("Mount.position", [0, 1], [0, 0, 0, 0, 0, 0]),
    moves = new THREE.VectorKeyframeTrack("Mount.position", [0, 1], [0, 0, 0, 0, 5, 0]),
    one = new THREE.VectorKeyframeTrack("Mount.scale", [0, 1], [1, 1, 1, 1, 1, 1]);
  const clips = [new THREE.AnimationClip("a", 1, [still, one]), new THREE.AnimationClip("b", 1, [moves])];
  assert.equal(pruneRestTracks(scene, clips), 1, "only the scale, that is 1 in every clip, goes");
  assert.equal(clips[0].tracks.length, 1, "the position that moves in another clip stays in this one");
}

// ---- the camera and the guests make nothing in a frame (read from the code: the cheapest guard there is) ------------------------
{
  const scene = readFileSync(new URL("./dist/scene.mjs", import.meta.url), "utf8");
  const body = (from, to) => {
    const a = scene.indexOf(from);
    assert.ok(a > 0, from + " is there");
    const b = scene.indexOf(to, a);
    assert.ok(b > a, to + " follows");
    return scene.slice(a, b);
  };
  const follow = body("  followCoach(c, dt, focus = []) {", "  // The plant room's camera");
  for (const bad of ["new THREE.", "new Set", "[...", "=> {"])
    assert.ok(!follow.includes(bad), `followCoach makes no "${bad}" in a frame`);
  const model = body("  syncModel(p, g, swim, dt", "  // A fresh model of a carried item");
  for (const bad of ["...seatState", "u.lastAt = {", "u.rig.update(dt, {"])
    assert.ok(!model.includes(bad), `syncModel makes no "${bad}" for a guest each frame`);
  assert.ok(
    /u\.rig\.update\(dt, args\);\s*u\.rig\.thin = 0;/.test(model),
    "a guest is thinned for the one call only: the river's, the roof's and a visitor's paths step the same rig unthinned",
  );
  assert.ok(
    !/sim\.lanePeople\(i\)/.test(body("  sync(sim, time", "  makeAhead")),
    "the lanes' glow asks no list of each lane",
  );
}
console.log(
  "Ordinary-frame checks passed: the face's numbers kept to the bit through 3000 frames without a list a frame, the guests' answers shared, a guest stepped every second frame or not at all keeping its time, the tracks that say nothing left out of the clips (the mixers' work cut by half, the bones where they were), a bound of its own on each of the five swimmers that holds every vertex of every clip with a quarter to spare, and nothing made by the follow camera or a guest's sync.",
);
