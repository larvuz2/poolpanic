// Coach Waters in the game: the Meshy character (assets/coach-panic.glb) standing in for the coach that actors.mjs
// builds from balls and boxes. The classic coach is still built, and still posed, but hidden, so one switch brings it
// back (?coach=classic, or the button in How to play). The clips: IdleScan and IdleScratch (standing still), Walk (the
// few steps into the start of a shift), Run (every other movement on foot), Swim (the freestyle crawl, made standing
// and played on his front in the water) and SwimRing (the same on his front, but holding the life ring ahead of him: the
// arms stay still, forward, and only the legs kick). Rules, in short:
//   - a shift's countdown: Walk, from a few steps behind the spawn point to exactly the spawn point as it reaches zero;
//   - swimming with the life ring: SwimRing, whether he is moving or not and in the dive too, and only then: the crawl's
//     arms would be windmilling round the ring (Swim, if the file has no SwimRing);
//   - moving: Run, played faster or slower with the coach's speed so the feet keep up with the floor;
//   - swimming: Swim (Run, if the file has no Swim);
//   - standing: IdleScan, with an IdleScratch now and then.
// In trouble (21 October 2026): Startle (one shot) when a new incident starts and he is standing, Haul while a heavy job is in
// his hands (a guest hauled back, a lounger straightened, a guest helped out, a breaker reset), FreakOut when he stands still
// while something urgent goes unanswered. His face (coach-face.mjs) is posed after the clips, every frame.
import { dressSkin, overDeck, ownSkin, skinMaterials, setWet, wetness } from "./skin.mjs";
import { CARRY_PLACES } from "./carry-places.mjs";
import { THREE } from "./kit.mjs";
import { pruneRestTracks } from "./clip-prune.mjs";
import { CoachFace, coachMood } from "./coach-face.mjs";

export const COACH_KEY = "pool-panic.coach.v1";
export const CLIPS = {
  idle: "IdleScan",
  scratch: "IdleScratch",
  walk: "Walk",
  run: "Run",
  swim: "Swim",
  swimRing: "SwimRing",
  // The hot springs' ice (18 October 2026): skating along, and sliding on with the arms flung out (the deck has no grip).
  iceSkate: "IceSkate",
  iceSlide: "IceSlide",
  // Trouble (21 October 2026): the jolt when it starts, heaving at a heavy job, freaking out when it is left alone.
  startle: "Startle",
  haul: "Haul",
  freakOut: "FreakOut",
  // The massage table (23 October 2026): both hands on a guest's back, pressing in turn like a cook chopping a salad.
  massage: "Massage",
  // The plant room (5 December 2026, incidents/leak.mjs): hanging from the overhead pipe by both hands (the scene swings him with the
  // pendulum), and pounding the leaking tank with the hammer in his hand.
  poleHang: "PoleHang",
  hammer: "Hammer",
};
// Carrying something (29 November 2026, the creator: "they grab it with both arms straight up and item is above head"): the
// file's CarryUp (tools/blender/carry_up_clip.py) is not played as a clip but laid over the arms of whatever plays (`lift`): the
// legs run, walk or stand, the arms go up to the CarryUp pose in the chest's own frame, and the scene puts the item, twice its
// size, above the head between the hands (scene.mjs `liftCarry`). In and out over LIFT_TIME seconds.
export const LIFT_CLIP = "CarryUp";
export const LIFT_BONES = [
  "LeftShoulder",
  "LeftArm",
  "LeftForeArm",
  "LeftHand",
  "RightShoulder",
  "RightArm",
  "RightForeArm",
  "RightHand",
];
export const LIFT_TIME = 0.2;
// The raised arms of a model: each arm bone and its CarryUp rotation, and the two hands. None without the clip (an older
// file): the item is then carried at the chest as before.
export function liftPose(model, clip) {
  if (!clip) return null;
  const bones = [];
  for (const name of LIFT_BONES) {
    const track = clip.tracks.find((t) => t.name === name + ".quaternion");
    const bone = model.getObjectByName(name);
    if (!track || !bone) return null;
    bones.push({ bone, q: new THREE.Quaternion().fromArray(track.values, 0) });
  }
  const head = model.getObjectByName("Head");
  return {
    bones,
    hands: [model.getObjectByName("LeftHand"), model.getObjectByName("RightHand")],
    head,
    // (how far the top of the head, the cap or the hair, is over the head's joint: a held thing stays over it)
    crown: head ? crownOf(model, head) : 0,
  };
}
const _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _h = new THREE.Vector3(),
  _m = new THREE.Matrix4(),
  _box = new THREE.Box3(),
  _part = new THREE.Box3();
// (a skinned mesh's points are in the model's own frame at its bind pose, metres, whatever its node's turn and scale: the
// armature's 0.01)
function crownOf(model, head) {
  model.updateWorldMatrix(true, true);
  _m.copy(model.matrixWorld).invert();
  _box.makeEmpty();
  model.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    _box.union(o.geometry.boundingBox);
  });
  head.getWorldPosition(_h).applyMatrix4(_m);
  return _box.isEmpty() ? 0 : Math.max(0, _box.max.y - _h.y);
}
// Held up, a thing is this many times its size (the creator: "duplicate the size… so they are clearly visible"), but never
// longer than LIFT_LONGEST metres (a mop doubled would be a pole of two across the deck).
export const LIFT_SIZE = 2;
export const LIFT_LONGEST = 1.3;
// The fingertips over the wrists, and how far a held thing may sink into the top of a big head of hair, in metres.
const HAND_TIP = 0.06,
  CROWN_SINK = 0.1;
// Where the item sits once held up, in its group's own frame: its solid parts (not a glow, which has no depth of its own),
// a pole (nearly twice as long as it is wide or more: the mop, the fish net, the skimmer) turned to lie across, over the head, from
// hand to hand; its middle and its underside, and how much it grows. Null for nothing solid.
function fitOverhead(carry) {
  carry.updateWorldMatrix(true, true);
  _box.makeEmpty();
  const inverse = new THREE.Matrix4().copy(carry.matrixWorld).invert();
  // (what shows: not a prop's stand-in hidden behind its model, prop-models.mjs; not a fish not yet in the net; not its glow,
  // item-glow.mjs; each part
  // measured in the group's own frame, however the group is turned now)
  carry.traverseVisible((o) => {
    if (!o.isMesh || o.userData.glow || o.material?.depthWrite === false) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    _box.union(_part.copy(o.geometry.boundingBox).applyMatrix4(_m.multiplyMatrices(inverse, o.matrixWorld)));
  });
  if (_box.isEmpty()) return null;
  const extent = _box.getSize(new THREE.Vector3()),
    [longest, next] = [extent.x, extent.y, extent.z].sort((a, b) => b - a),
    q = new THREE.Quaternion();
  if (longest > 1.8 * next && extent.x !== longest)
    q.setFromEuler(
      new THREE.Euler(0, extent.z === longest ? Math.PI / 2 : 0, extent.y === longest ? Math.PI / 2 : 0),
    );
  _box.applyMatrix4(_m.makeRotationFromQuaternion(q));
  const middle = _box.getCenter(new THREE.Vector3());
  return {
    x: middle.x,
    y: _box.min.y,
    z: middle.z,
    q,
    grow: Math.min(LIFT_SIZE, LIFT_LONGEST / (longest || 1)),
  };
}
// The carried item (`u.carry`, posed for the chest by the scene this frame) moved up over the head between the raised hands,
// as far as the arms are up (after `rig.update`): where the creator placed it on this coach in the Coach Carry Bench
// (carry-places.mjs, from his own hands), or else exactly where they placed it on Coach Waters (the creator: "the exact same
// settings as waters"), or, for an item not placed, twice its size with its underside at the fingertips (fitOverhead). Render
// only.
// (each placement's turn, made once)
const PLACE_TURNS = new Map();
for (const places of Object.values(CARRY_PLACES))
  for (const p of Object.values(places))
    PLACE_TURNS.set(
      p,
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(
          THREE.MathUtils.degToRad(p.rx),
          THREE.MathUtils.degToRad(p.ry),
          THREE.MathUtils.degToRad(p.rz),
        ),
      ),
    );
export function liftCarry(u, rig) {
  const w = rig.lifted;
  if (!(w > 0) || !rig.lift || !u.carry.visible || !u.carry.children.length) return;
  const e = w * w * (3 - 2 * w);
  // (this coach's own placement, or else Coach Waters', exactly)
  const placeKey = u.carryPlace ?? u.carryKind,
    own = CARRY_PLACES[u.look || "waters"]?.[placeKey],
    place = own || CARRY_PLACES.waters?.[placeKey];
  if (place) {
    const [left, right] = rig.lift.hands;
    left.getWorldPosition(_a);
    right.getWorldPosition(_b);
    u.root.worldToLocal(_a.add(_b).multiplyScalar(0.5));
    _b.set(_a.x + place.x, _a.y + place.y, _a.z + place.z);
    const size = u.carry.scale.x * (1 + (place.s - 1) * e);
    u.carry.position.lerp(_b, e);
    u.carry.quaternion.slerp(PLACE_TURNS.get(place), e);
    u.carry.scale.setScalar(size);
    return;
  }
  if (u.liftKind !== u.carryKind) {
    u.liftFit = fitOverhead(u.carry);
    u.liftKind = u.carryKind;
  }
  const fit = u.liftFit;
  if (!fit) return;
  const [left, right] = rig.lift.hands;
  left.getWorldPosition(_a);
  right.getWorldPosition(_b);
  u.root.worldToLocal(_a.add(_b).multiplyScalar(0.5));
  let floor = _a.y + HAND_TIP;
  if (rig.lift.head) {
    u.root.worldToLocal(rig.lift.head.getWorldPosition(_h));
    floor = Math.max(floor, _h.y + rig.lift.crown - CROWN_SINK);
  }
  const size = u.carry.scale.x * (1 + (Math.max(1, fit.grow) - 1) * e);
  _b.set(_a.x - fit.x * size, floor - fit.y * size, _a.z - fit.z * size);
  u.carry.position.lerp(_b, e);
  u.carry.quaternion.slerp(fit.q, e);
  u.carry.scale.setScalar(size);
}
// The classic coach (balls and boxes) holds it up too: both arms up, the item over the head.
const CLASSIC_TOP = 1.8;
export function liftClassic(u, lifting) {
  if (!lifting || !u.carry.visible || !u.carry.children.length) return;
  if (u.liftKind !== u.carryKind) {
    u.liftFit = fitOverhead(u.carry);
    u.liftKind = u.carryKind;
  }
  const fit = u.liftFit;
  if (!fit) return;
  const size = u.carry.scale.x * Math.max(1, fit.grow);
  u.arms.forEach((a) => a.rotation.set(Math.PI, 0, 0));
  u.carry.position.set(-fit.x * size, CLASSIC_TOP - fit.y * size, -fit.z * size);
  u.carry.quaternion.copy(fit.q);
  u.carry.scale.setScalar(size);
}
// The jobs the coach heaves at (sim.startBusy kinds): Haul plays through them.
export const HEAVY_JOBS = new Set(["haul", "help-out", "straighten", "breaker"]);
// Seconds of standing still with something urgent going on before he freaks out.
const FREAK_AFTER = 0.8;
const REQUIRED = ["idle", "scratch", "walk", "run"];
// The speed each clip covers without the feet sliding (Anim Bench's ground estimate), in world units per second.
export const RUN_SPEED = 3.85;
export const WALK_SPEED = 1.21;
// The clips whose playing rate follows the coach's speed.
const PACED = new Set(["run", "walk", "swim", "swimRing", "iceSkate"]);
// How fast he swims with the ring, for the kick: the swim speed of the rescue (spatial.mjs).
const RING_SWIM_SPEED = 4.2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// "panic" (Coach Waters' model, always: the creator asked on 15 October 2026 that the game always show the new characters) or
// "classic", for one page only with ?coach=classic (a test). Nothing is remembered: a classic choice an older version saved on
// the device is forgotten here.
export function coachChoice(search = globalThis.location?.search || "", storage = globalThis.localStorage) {
  try {
    storage?.removeItem(COACH_KEY);
  } catch {}
  return new URLSearchParams(search).get("coach") === "classic" ? "classic" : "panic";
}
export function saveCoachChoice(choice, storage = globalThis.localStorage) {
  try {
    storage?.removeItem(COACH_KEY);
  } catch {}
}

// The choice for this page: the address and the saved one are read once, then the How to play button changes it.
let chosen = null;
export const activeChoice = () => (chosen ??= coachChoice());
export function chooseCoach(choice, remember = true) {
  chosen = choice;
  if (remember) saveCoachChoice(choice);
}

// ---- loading ------------------------------------------------------------------------------------------------------

let template = null;
export const coachModelReady = () => !!template;
// For checks: a stand-in {scene, clips: {name: AnimationClip}, clone(scene)}.
export function useCoachTemplate(t) {
  template = t;
}
// Fetch and parse the model once; the loader is imported here so the classic coach never pays for it. Resolves to
// nothing (and the game carries on with the classic coach) if anything goes wrong.
export async function loadCoachModel(url = new URL("../assets/coach-panic.glb", import.meta.url).href) {
  if (template) return template;
  template = await loadCoachFile(url, "Coach Waters");
  return template;
}
// Co-op's other coaches (crew.mjs: Coach Brooks, Rivers, Storm, Fontaine, Marsh), on Coach Waters' skeleton with all his clips and his face:
// loaded when a crew has them, one template each. Until one has loaded (or if it fails) that player's coach is Coach Waters.
const crewTemplates = {};
export const crewModelReady = (look) => look === "waters" || !!crewTemplates[look];
export async function loadCrewModel(look, file) {
  if (look === "waters" || !file) return loadCoachModel();
  if (!(look in crewTemplates))
    crewTemplates[look] = loadCoachFile(new URL("../assets/" + file, import.meta.url).href, look).then(
      (t) => (crewTemplates[look] = t),
    );
  return crewTemplates[look];
}
const templateFor = (look) =>
  look && look !== "waters" && crewTemplates[look]?.scene ? crewTemplates[look] : template;
async function loadCoachFile(url, who) {
  let loaded = null;
  try {
    const [{ GLTFLoader }, { clone }] = await Promise.all([
      import("../assets/GLTFLoader.js"),
      import("../assets/SkeletonUtils.js"),
    ]);
    const gltf = await new GLTFLoader().loadAsync(url);
    pruneRestTracks(gltf.scene, gltf.animations); // (the tracks that write what the bones already have: a mixer's work for nothing)
    const clips = {};
    for (const clip of gltf.animations) clips[clip.name] = clip;
    const missing = REQUIRED.map((key) => CLIPS[key]).filter((name) => !clips[name]);
    if (missing.length) throw new Error("the model lacks the clips " + missing.join(", "));
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.frustumCulled = false; // a skinned mesh's bounds are those of its bind pose
    });
    dressSkin(gltf.scene); // (how people take the light: skin.mjs)
    loaded = { scene: gltf.scene, clips, clone };
  } catch (error) {
    console.warn(who + " did not load; the classic coach stays.", error);
  }
  return loaded;
}

// ---- the clips ----------------------------------------------------------------------------------------------------

// Chooses the clip from what the coach is doing. `mixer` and `actions` are three's AnimationMixer and the four
// AnimationActions (kept apart so a check can drive the rules with stand-ins).
export class CoachRig {
  constructor(mixer, actions) {
    this.mixer = mixer;
    this.actions = actions;
    this.current = null;
    this.moving = false;
    this.rate = 1;
    this.idleFor = 0;
    this.scratchAfter = CoachRig.scratchDelay();
    this.freakFor = 0;
    this.lift = null; // the raised arms (liftPose), and how far up they are, 0 to 1
    this.lifted = 0;
    this.skin = null; // the model's materials, and how wet he is (skin.mjs)
    this.top = null;
    this.wet = 0;
    this.to("idle", 0);
  }
  static scratchDelay() {
    return 7 + Math.random() * 6; // seconds of standing before the coach scratches his head
  }
  to(name, fade = 0.2) {
    if (this.current === name) return;
    const next = this.actions[name];
    const previous = this.actions[this.current];
    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.setEffectiveTimeScale(PACED.has(name) ? this.rate : 1);
    next.play();
    if (previous && fade > 0) next.crossFadeFrom(previous, fade, false);
    else if (previous) previous.stop();
    this.current = name;
  }
  // dt: seconds of world time (zero in a hit-stop). speed: the coach's speed. intro: {rate} while the shift's countdown
  // walks him in. prone: swimming (the clip is played on his front, in the water). ring: he holds the life ring.
  // busy: a timed job in hand. ice: "skate" or "slide" on the hot springs' ice (coach.mjs `onIce`, `sliding`).
  // heavy: the job in hand is a heave (HEAVY_JOBS). startle: a new incident has just started (one frame). urgent: something
  // that cannot wait is going on (the loudest alert's urgency is high). massage: working on a guest at the massage table.
  // lift: holding up what he carries (the arms only: LIFT_CLIP).
  update(
    dt,
    {
      speed = 0,
      intro = null,
      prone = false,
      ring = false,
      busy = false,
      ice = null,
      heavy = false,
      startle = false,
      urgent = false,
      massage = false,
      lift = false,
      pole = false,
      hammer = false,
    } = {},
  ) {
    let want;
    let rate = 1;
    if (intro) {
      want = "walk";
      rate = intro.rate;
      this.moving = false;
    } else {
      this.moving = speed > (this.moving ? 0.35 : 0.9);
      if (pole && this.actions.poleHang) {
        // (on the pipe: the clip hangs from his hands; the scene turns him about the pipe)
        want = "poleHang";
      } else if (hammer && this.actions.hammer && !prone) want = "hammer";
      else if (prone && ring && this.actions.swimRing) {
        // The ring floats ahead of him and his arms hold it there, still; the legs kick a little faster as he swims faster.
        want = "swimRing";
        rate = 0.85 + 0.45 * clamp(speed / RING_SWIM_SPEED, 0, 1);
      } else if (ice === "slide" && this.actions.iceSlide && !prone) {
        want = "iceSlide";
      } else if (this.moving && ice === "skate" && this.actions.iceSkate && !prone) {
        // (A skater glides: no rate plants the foot, so the stride only quickens with the speed.)
        want = "iceSkate";
        rate = clamp(speed / 3.5, 0.7, 1.5);
      } else if (this.moving) {
        want = "run";
        rate = clamp(speed / RUN_SPEED, 0.6, 2.1);
      } else if (prone) {
        want = this.actions.swim ? "swim" : "run";
        rate = this.actions.swim ? 1.1 : 1.2;
      } else if (massage && this.actions.massage) want = "massage";
      else if (heavy && this.actions.haul) want = "haul";
      else want = "idle";
    }
    // The jolt: from standing (not in the middle of a run or a swim), played to its end unless he moves off.
    if (want === "idle" && startle && this.actions.startle) {
      this.actions.startle.reset();
      if (this.current === "startle") this.actions.startle.play();
      want = "startle";
    } else if (want === "idle" && this.current === "startle") {
      const a = this.actions.startle;
      if (a.time < a.getClip().duration - 0.15) want = "startle";
    }
    // Left standing with something urgent unanswered: he freaks out.
    this.freakFor = want === "idle" && urgent && !busy ? this.freakFor + dt : 0;
    if (
      want === "idle" &&
      this.actions.freakOut &&
      (this.freakFor > FREAK_AFTER || (urgent && this.current === "freakOut"))
    )
      want = "freakOut";
    if (want === "idle") {
      const scratch = this.actions.scratch;
      if (this.current === "scratch") {
        // Stay with the scratch until it is nearly over, then settle back into the scan.
        if (scratch.time < scratch.getClip().duration - 0.35) want = "scratch";
      } else {
        this.idleFor += dt;
        if (this.idleFor > this.scratchAfter && !busy) want = "scratch";
      }
    }
    if (want !== "idle" && want !== "scratch") this.idleFor = 0;
    if (want === "scratch" && this.current !== "scratch") {
      this.idleFor = 0;
      this.scratchAfter = CoachRig.scratchDelay();
    }
    this.to(
      want,
      want === "run" || want === "swim" || want === "swimRing" || want === "iceSlide" || want === "startle"
        ? 0.12
        : 0.22,
    );
    // The playing rate follows the coach's speed smoothly; the other clips play as they are.
    this.rate += (rate - this.rate) * Math.min(1, dt * 14);
    if (PACED.has(this.current)) this.actions[this.current].setEffectiveTimeScale(this.rate);
    if (this.skin) {
      this.wet = wetness(this.wet, dt, overDeck(this.top) < -0.25);
      setWet(this.skin, this.wet);
    }
    this.mixer.update(dt);
    this.raiseArms(dt, lift && !prone && !pole && !hammer);
  }
  // The arms over whatever the clip did to them: turned toward CarryUp's by how far up they are (eased).
  raiseArms(dt, up) {
    if (!this.lift) return;
    this.lifted = clamp(this.lifted + (up ? dt : -dt) / LIFT_TIME, 0, 1);
    if (this.lifted <= 0) return;
    const w = this.lifted * this.lifted * (3 - 2 * this.lifted);
    for (const { bone, q } of this.lift.bones) bone.quaternion.slerp(q, w);
  }
}

// ---- walking in at the start of a shift ---------------------------------------------------------------------------

// Where the coach starts his walk so that he arrives at the spawn point as the countdown reaches zero: a few steps
// back along the way he faces if that ground is clear, else from the nearest clear side. The walk's own speed sets the
// length (countdown seconds times WALK_SPEED); a shorter clear run is walked slower instead.
export function planIntro(sim, seconds = sim.countdown || 3) {
  const c = sim.coach;
  const venue = sim.venue;
  const facing = c.angle ?? Math.PI / 2;
  const clear = (dir, length) => {
    for (let d = 0; d <= length + 1e-6; d += 0.2)
      if (!venue.isDeck(c.x - Math.sin(dir) * d, c.z - Math.cos(dir) * d, sim.level)) return false;
    return true;
  };
  const reach = WALK_SPEED * seconds;
  const turns = [
    0,
    Math.PI / 4,
    -Math.PI / 4,
    Math.PI / 2,
    -Math.PI / 2,
    (3 * Math.PI) / 4,
    (-3 * Math.PI) / 4,
    Math.PI,
  ];
  for (const share of [1, 0.85, 0.7, 0.55, 0.4])
    for (const turn of turns) {
      const dir = facing + turn;
      if (clear(dir, reach * share))
        return {
          x: c.x,
          z: c.z,
          dir,
          length: reach * share,
          rate: (reach * share) / seconds / WALK_SPEED,
          seconds,
        };
    }
  return { x: c.x, z: c.z, dir: facing, length: 0, rate: 1, seconds };
}
// Where he is when `countdown` seconds remain: the spawn point at zero.
export function introAt(plan, countdown) {
  const left = clamp(countdown / plan.seconds, 0, 1) * plan.length;
  return { x: plan.x - Math.sin(plan.dir) * left, z: plan.z - Math.cos(plan.dir) * left, angle: plan.dir };
}

// ---- putting the model on the coach -------------------------------------------------------------------------------

// Swaps the look of a character() group built as the coach: the classic parts stay (hidden, still posed by the rest of
// the game), the model goes in beside them. Returns the rig, or null when the classic coach is wanted or the model is
// not loaded.
export { coachMood };
export function attachCoachModel(group, choice = activeChoice(), look = "waters") {
  const t = templateFor(look);
  if (choice !== "panic" || !t) return null;
  const u = group.userData;
  u.look = t === template ? "waters" : look;
  const model = ownSkin(t.clone(t.scene)); // (his own materials: each coach of a crew is wet by himself)
  const kept = new Set([u.carry, u.f]);
  u.classic = u.root.children.filter((child) => !kept.has(child));
  for (const part of u.classic) part.visible = false;
  u.root.add(model);
  u.model = model;
  // Where an item sits in his hands: in front of the chest, to his right.
  u.carryHome = [0.3, 1.0, 0.34];
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const [key, name] of Object.entries(CLIPS)) {
    if (!t.clips[name]) continue; // (a file without Swim crawls with the Run clip)
    const action = mixer.clipAction(t.clips[name]);
    if (key === "scratch" || key === "startle") {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    actions[key] = action;
  }
  u.rig = new CoachRig(mixer, actions);
  u.rig.top = model;
  u.rig.skin = skinMaterials(model);
  u.rig.lift = liftPose(model, t.clips[LIFT_CLIP]);
  // His face: the bones coach_face.py put in the file (none in an older file: then nothing moves but the clips).
  const face = new CoachFace(model);
  u.rig.face = face.ok ? face : null;
  return u.rig;
}
// Back to the classic coach after the rig has failed: show the hidden parts again.
export function dropCoachModel(group) {
  const u = group.userData;
  if (!u.rig) return;
  u.root.remove(u.model);
  for (const part of u.classic || []) part.visible = true;
  u.rig = u.model = u.carryHome = null;
}
