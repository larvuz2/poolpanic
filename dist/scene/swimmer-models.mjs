// The five generic swimmers in the game: Meshy characters (assets/swimmer-*.glb) standing in for the swimmers that
// actors.mjs builds from balls and boxes. Like Coach Waters (coach-model.mjs) they have Coach Waters' own skeleton and his
// clips, so this file is mostly the rules that pick a clip. The classic swimmer is still built and still posed,
// but hidden; the model goes in beside its parts. Rules, in short:
//   - moving on foot: Walk up to a brisk pace, Run beyond it, played at the speed that keeps the feet on the floor;
//   - swimming (the body lies on its front, as the world sync poses it): the Swim clip, a freestyle crawl made standing like
//     the others, at a stroke rate that follows the swimmer's speed (the Run clip for a model that has no Swim);
//   - standing: IdleScan, with an IdleScratch now and then;
//   - panicking on the deck (the pool is closed, a mess in the queue): the Panic clip, a hop on the spot with the hands up;
//   - the poses the game sets on the classic arms and legs for what is going on (running away with the hands up, climbing
//     out, treading water, resting, the trampoline, a slip, an injury) are copied onto the model's bones while they last
//     (`puppet`).
// Which of the five a swimmer is comes from the swimmer's `skin` number, so it stays the same for the whole shift.
// The cannonball man of the Cannonball incident (incidents/carl.mjs) is one of two more models, Carl or the leopard man (the
// `figure` on the visitor and on the customer Carl turns into when he is red-carded): the same skeleton, the same clips and a
// one-shot Cannonball, which the world sync plays frame by frame as the incident goes (figure-pose.mjs). Only the one the level
// has is loaded, when the level starts.
import { THREE } from "./kit.mjs";
import { pruneRestTracks } from "./clip-prune.mjs";
import { TYPES, swimmerLook } from "../sim.mjs";
import { dressSkin, cloneSkin, overDeck, ownSkin, skinMaterials, setWet, wetness } from "./skin.mjs";

export const SWIMMER_KEY = "pool-panic.swimmers.v1";
export const CLIPS = {
  idle: "IdleScan",
  scratch: "IdleScratch",
  walk: "Walk",
  run: "Run",
  panic: "Panic",
  swim: "Swim",
  cannonball: "Cannonball", // only the two cannonball men have it
  // only the fish kid has these four: the bucket held to the chest (standing, walking, running) and tipped out
  carry: "CarryIdle",
  carryWalk: "CarryWalk",
  carryRun: "CarryRun",
  dump: "BucketDump",
  // the Aqua Disco's dances (every swimmer, Marco and Valentina): four beats each, played at the time the beat says (dance.mjs)
  danceRight: "DanceRight",
  danceLeft: "DanceLeft",
  danceBoth: "DanceBoth",
  // Senior Aqua Fit's seniors (16 October 2026): sitting in a wheelchair, pushing its wheels, and getting up out of it (one shot,
  // played at the time the simulation says; backwards to sit down again). Their stooped walk and stand are their `alias`es.
  sit: "Sit",
  push: "WheelPush",
  standUp: "StandUp",
  // The Lazy River's riders (17 October 2026): lying back in a tube, and sitting into it (one shot, played at the time the
  // simulation says; backwards to climb out). Every guest who rides has them (scene/river-view.mjs).
  tubeFloat: "TubeFloat",
  tubeBoard: "TubeBoard",
  // The Rooftop Pool's DJ at the decks and bartender with the shaker (17 October 2026): loops of one bar at 120 BPM, played at the
  // time the beat says, like the dances (scene/roof-view.mjs).
  dj: "DJ",
  shake: "Shake",
  // The hot springs (18 October 2026): waiting in the snow, cold through, arms crossed tight and hugging themselves, shivering
  // (the five swimmers and Marco).
  cold: "ColdHug",
  // The Rooftop Pool's selfie on the infinity edge (4 November 2026, the five generic swimmers): the phone held out at arm's
  // length, a hand on the hip then by the cheek, a snap in each pose (3 s); and losing the balance, still holding the phone up.
  selfie: "Selfie",
  selfieWobble: "SelfieWobble",
};
const DANCES = new Set(["danceRight", "danceLeft", "danceBoth", "dj", "shake"]);
// A model must have these; one without Panic hops with the classic swimmer's poses instead, one without Swim swims with
// the Run clip, and one without Cannonball is the classic Carl.
const REQUIRED = ["idle", "scratch", "walk", "run"];
// The five: the file, the ground speed at which each clip's planted foot stops sliding (m/s, from Anim Bench), the eye
// line [height, forward] of the goggles and how far the chest reaches front and back (metres, in the T-pose).
export const SWIMMERS = [
  {
    id: "boy",
    file: "swimmer-boy.glb",
    walk: 1.089,
    run: 3.462,
    eyes: [1.309, 0.198],
    front: 0.09,
    back: 0.092,
  },
  {
    id: "tall-man",
    file: "swimmer-tall-man.glb",
    walk: 1.284,
    run: 4.123,
    eyes: [1.563, 0.186],
    front: 0.158,
    back: 0.166,
  },
  {
    id: "woman",
    file: "swimmer-woman.glb",
    walk: 1.285,
    run: 4.095,
    eyes: [1.466, 0.184],
    front: 0.11,
    back: 0.098,
  },
  {
    id: "heavy-man",
    file: "swimmer-heavy-man.glb",
    walk: 0.906,
    run: 2.83,
    eyes: [1.31, 0.174],
    front: 0.191,
    back: 0.155,
  },
  {
    id: "tall-woman",
    file: "swimmer-tall-woman.glb",
    walk: 1.406,
    run: 4.525,
    eyes: [1.59, 0.19],
    front: 0.15,
    back: 0.17,
  },
];
// The two cannonball men, 1.68 m of very round man each (three belly bones, see tools/blender/README.md): the same fields as a
// swimmer, measured the same way, and `depth`, how far the belly or the back reaches from the middle of the body when he lies
// down (his chest alone would let him sink into the deck in a slip).
export const FIGURES = [
  {
    id: "carl",
    file: "carl.glb",
    walk: 0.813,
    run: 2.462,
    eyes: [1.42, 0.2],
    front: 0.24,
    back: 0.28,
    depth: 0.4,
  },
  {
    id: "leopard",
    file: "leopard-man.glb",
    walk: 0.793,
    run: 2.489,
    eyes: [1.47, 0.2],
    front: 0.21,
    back: 0.33,
    depth: 0.4,
  },
  // The fish kid: a small boy (1.2 m) on the same skeleton with the four carrying clips and a bucket of his own, which is in
  // his file (tools/blender/carry_clips.py --bucket: the node `Bucket` under `BucketMount`, which the clips move, so the bucket
  // goes where his hands go; `height` is its fallback height). He walks only up to `toRun` m/s (a child's stride is short), and
  // `dumpEnd` is the second of BucketDump the bucket is tipped out at (frame 19).
  {
    id: "kid",
    file: "fish-kid.glb",
    walk: 0.588,
    run: 1.576,
    toRun: 1.0,
    eyes: [0.93, 0.14],
    front: 0.1,
    back: 0.1,
    depth: 0.12,
    needs: ["carry", "carryWalk", "carryRun", "dump"],
    bucket: { height: 0.28 },
    dumpEnd: 19 / 24,
  },
  // Marco "the Missile" (16 October 2026): the Aquatic Centre's star VIP, a tall, lean swimmer (1.15 of Coach Waters) and one of
  // the five named characters of Anim Bench (tools/viewer). A swimmer like the others, with his Swim and Panic; his speeds are
  // Anim Bench's Match (Run 4.67, Walk 1.50 m/s).
  {
    id: "marco",
    file: "models/marco.glb",
    walk: 1.5,
    run: 4.67,
    eyes: [1.595, 0.19],
    front: 0.15,
    back: 0.15,
    needs: ["swim", "panic"],
  },
  // Senior Aqua Fit's four seniors (16 October 2026): Meshy characters made from GPT Image 2.5 T-poses in the swimmers' style, on
  // Coach Waters' skeleton, with his clips and five of their own (tools/blender/character_clips.py --character senior): a stooped
  // walk and stand that take the place of the upright Walk, Run and idles (`alias`), sitting in a wheelchair, pushing it, and
  // getting up out of it. `walk` is the stooped walk's own ground speed (feet planted), `toRun` keeps them from ever running.
  ...[
    ["senior-granny", 0.636, [1.302, 0.156], 0.165, 0.103],
    ["senior-grandpa", 0.725, [1.411, 0.172], 0.107, 0.123],
    ["senior-tallgran", 0.756, [1.394, 0.148], 0.149, 0.063],
    ["senior-stout", 0.666, [1.361, 0.156], 0.18, 0.219],
  ].map(([id, walk, eyes, front, back]) => ({
    id,
    file: "seniors/" + id + ".glb",
    walk,
    run: walk,
    toRun: 9,
    eyes,
    front,
    back,
    senior: true,
    needs: ["swim", "panic", "sit", "push", "standUp"],
    alias: { idle: "StoopedIdle", scratch: "StoopedIdle", walk: "StoopedWalk", run: "StoopedWalk" },
  })),
  // Valentina, the Aqua Disco's aqua-aerobics instructor (one of Anim Bench's named characters): she dances on the stage at the
  // far end of the pool, the class copying her. Not a swimmer of the simulation: the disco's scene puts her there (scene/disco.mjs).
  {
    id: "valentina",
    file: "models/valentina.glb",
    walk: 1.28,
    run: 4.0,
    eyes: [1.5, 0.18],
    front: 0.14,
    back: 0.13,
    needs: ["danceRight", "danceLeft", "danceBoth"],
  },
  // The Rooftop Pool's DJ and bartender (17 October 2026): Meshy characters on Coach Waters' skeleton with a clip of their own
  // each (tools/blender/character_clips.py: DJ, hands on the decks and a nod to the beat; Shake, a cocktail shaker over the
  // shoulder). Not guests of the simulation: the rooftop's scene stands them behind the booth and the bar (scene/roof-view.mjs).
  {
    id: "dj",
    file: "models/dj.glb",
    walk: 1.26,
    run: 3.986,
    eyes: [1.47, 0.146],
    front: 0.15,
    back: 0.154,
    needs: ["dj", "danceBoth"],
  },
  {
    id: "bartender",
    file: "models/bartender.glb",
    walk: 1.315,
    run: 4.183,
    eyes: [1.475, 0.133],
    front: 0.133,
    back: 0.14,
    needs: ["shake"],
  },
];
// The classic swimmer's head is a ball of this radius, 1.42 up; its crown, star and sore eyes are drawn for that head.
const CLASSIC_HEAD = { y: 1.42, r: 0.34 };
const WALK_TO_RUN = 2.4; // m/s: faster than this is a run (and slower than 2.0 a walk again)
const RUN_TO_WALK = 2.0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- which swimmers ------------------------------------------------------------------------------------------------

// "models" (always: the creator asked on 15 October 2026 that the game always show the new characters) or "classic", for one
// page only with ?swimmers=classic (a test). Nothing is remembered: a classic choice an older version saved is forgotten here.
export function swimmerChoice(search = globalThis.location?.search || "", storage = globalThis.localStorage) {
  try {
    storage?.removeItem(SWIMMER_KEY);
  } catch {}
  return new URLSearchParams(search).get("swimmers") === "classic" ? "classic" : "models";
}
export function saveSwimmerChoice(choice, storage = globalThis.localStorage) {
  try {
    storage?.removeItem(SWIMMER_KEY);
  } catch {}
}
let chosen = null;
export const activeSwimmerChoice = () => (chosen ??= swimmerChoice());
export function chooseSwimmers(choice, remember = true) {
  chosen = choice;
  if (remember) saveSwimmerChoice(choice);
}

// ---- loading -------------------------------------------------------------------------------------------------------

const templates = new Map(); // swimmer id -> {scene, clips, clone, look, rest…}
const figures = new Map(); // the same for the cannonball men, the fish kid and Marco, loaded one at a time when a shift needs one
export const swimmerModelsReady = () => templates.size > 0;
export const swimmerTemplateIds = () => [...templates.keys()];
export const figureReady = (id) => figures.has(id);
const templateFor = (id) => templates.get(id) || figures.get(id);
// A loaded model by its id, or null (the menu's guests behind the doors: scene/menu-stage.mjs).
export const swimmerTemplate = (id) => templateFor(id) || null;

// Limbs, in the order the classic swimmer's `arms` and `legs` come: the one at -x (the character's right) first.
const SIDES = [
  {
    arm: "RightArm",
    fore: "RightForeArm",
    hand: "RightHand",
    up: "RightUpLeg",
    leg: "RightLeg",
    foot: "RightFoot",
    toe: "RightToeBase",
  },
  {
    arm: "LeftArm",
    fore: "LeftForeArm",
    hand: "LeftHand",
    up: "LeftUpLeg",
    leg: "LeftLeg",
    foot: "LeftFoot",
    toe: "LeftToeBase",
  },
];
const DOWN = new THREE.Vector3(0, -1, 0);
const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();
const va = new THREE.Vector3();

// The orientation of `node` in the frame of `top`, from the local rotations on the way down (the bones are posed by the
// mixer, so this is where they are now).
const CHAIN = []; // (the bones on the way down, one list for every call: it was a new one for each limb of each guest each frame)
function relative(node, top, out) {
  out.identity();
  const chain = CHAIN;
  chain.length = 0;
  for (let n = node; n && n !== top; n = n.parent) chain.push(n);
  for (let i = chain.length - 1; i >= 0; i--) out.multiply(chain[i].quaternion);
  chain.length = 0;
  return out;
}

// What a template knows about its rest pose, once: where its hips and head are, and for each arm and leg the rotation that
// hangs it straight down (the pose the classic limbs start from), so a classic limb's rotation can be put on top of it.
function measure(scene) {
  scene.updateMatrixWorld(true);
  const at = (name) => scene.getObjectByName(name).getWorldPosition(new THREE.Vector3());
  const head = at("Head"),
    top = at("head_end");
  const hang = { arms: [], legs: [] };
  const rest = {};
  for (const side of SIDES) {
    for (const [key, name, child] of [
      ["arms", side.arm, side.fore],
      ["legs", side.up, side.leg],
    ]) {
      const bone = scene.getObjectByName(name);
      const axis = scene.getObjectByName(child).position.clone().normalize();
      const restRel = relative(bone, scene, new THREE.Quaternion());
      const direction = axis.clone().applyQuaternion(restRel);
      hang[key].push(new THREE.Quaternion().setFromUnitVectors(direction, DOWN).multiply(restRel));
    }
    for (const name of [side.fore, side.hand, side.leg, side.foot, side.toe])
      rest[name] = scene.getObjectByName(name).quaternion.clone();
  }
  return {
    chest: scene.getObjectByName("Spine") ? at("Spine") : null,
    hipsY: at("Hips").y,
    headY: (head.y + top.y) / 2,
    headR: (top.y - head.y) / 2,
    neckY: at("neck").y,
    topY: top.y,
    hang,
    rest,
  };
}

// A guest's skinned mesh is drawn only when it is on screen (24 December 2026: all were drawn, and their skeletons stepped and sent to the
// card, wherever they stood). Three's own sphere is of the bind pose; a sphere of its own, the pose's grown by half, holds every vertex of
// every clip of the five swimmers (the largest reach of any clip is 1.12 of the rest sphere's radius, measured by sweeping every clip of the five
// swimmers, every third vertex, 25 times a clip: review/bounds.mjs of 24 December 2026, not in the tree), and the clones take it (SkinnedMesh.copy). The cannonball men's figures dive under the floor in
// their clip (1.9) and stay as they were. `measure` has put the scene's matrices right.
export const BOUNDS_GROWTH = 1.5;
export function bounded(scene) {
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    // (set first: a body that is never left out takes its shape's own sphere (scene.mjs), in metres, and these bodies stand on a skeleton
    // scaled by 0.01: until 26 December 2026 the sphere was 2 cm at the feet, and a guest went as soon as the feet were out of the picture)
    o.frustumCulled = true;
    o.computeBoundingSphere();
    o.boundingSphere.radius *= BOUNDS_GROWTH;
  });
}
// For checks: stand-ins {id: {scene, clips, clone}} (a scene with the bones named as the real ones).
export function useSwimmerTemplates(list) {
  stockedAt = -1;
  templates.clear();
  for (const look of SWIMMERS) {
    const t = list?.[look.id];
    if (t) templates.set(look.id, { ...t, look, ...measure(t.scene) });
  }
}
export function useFigureTemplates(list) {
  stockedAt = -1;
  figures.clear();
  for (const look of FIGURES) {
    const t = list?.[look.id];
    if (t) figures.set(look.id, { ...t, look, ...measure(t.scene) });
  }
}
// One model, fetched and parsed: the loader is imported here so the classic swimmers never pay for it.
async function fetchTemplate(look, base, required) {
  const [{ GLTFLoader }, { clone }] = await Promise.all([
    import("../assets/GLTFLoader.js"),
    import("../assets/SkeletonUtils.js"),
  ]);
  const gltf = await new GLTFLoader().loadAsync(base + look.file);
  pruneRestTracks(gltf.scene, gltf.animations); // (the tracks that write what the bones already have: a mixer's work for nothing)
  const clips = {};
  for (const clip of gltf.animations) clips[clip.name] = clip;
  const missing = required.map((key) => CLIPS[key]).filter((name) => !clips[name]);
  if (missing.length) throw new Error("the model lacks the clips " + missing.join(", "));
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.frustumCulled = false; // a skinned mesh's bounds are those of its bind pose
  });
  dressSkin(gltf.scene); // (how people take the light: skin.mjs)
  const made = { scene: gltf.scene, clips, clone, look, ...measure(gltf.scene) };
  if (SWIMMERS.includes(look)) bounded(gltf.scene);
  return made;
}
// Fetch and parse the five models once. A model that does not load is left out (and with none, the classic swimmers play).
export async function loadSwimmerModels(base = new URL("../assets/", import.meta.url).href) {
  if (templates.size === SWIMMERS.length) return templates;
  await Promise.all(
    SWIMMERS.map(async (look) => {
      if (templates.has(look.id)) return;
      try {
        templates.set(look.id, await fetchTemplate(look, base, REQUIRED));
      } catch (error) {
        console.warn("The swimmer " + look.id + " did not load.", error);
      } finally {
        settled.add(look.id);
      }
    }),
  );
  return templates;
}
// How far the five have got (0 to 1, a file that failed counts as done): the menu's START says LOADING % until it is 1.
const settled = new Set();
export const swimmerLoadShare = () =>
  templates.size === SWIMMERS.length ? 1 : settled.size / SWIMMERS.length;
// The cannonball man of a level (about 1 MB), once; asked for when the level starts, so he is there when the incident does.
// Without him (a model that does not load, or no Cannonball clip) the classic Carl plays.
const loading = new Map();
export function loadFigure(id, base = new URL("../assets/", import.meta.url).href) {
  const look = FIGURES.find((f) => f.id === id);
  if (!look) return Promise.resolve(null);
  if (figures.has(id)) return Promise.resolve(figures.get(id));
  if (!loading.has(id))
    loading.set(
      id,
      fetchTemplate(look, base, [...REQUIRED, ...(look.needs || ["cannonball"])])
        .then((t) => {
          figures.set(id, t);
          return t;
        })
        .catch((error) => {
          console.warn("The figure " + id + " did not load; the classic one stays.", error);
          return null;
        })
        .finally(() => loading.delete(id)),
    );
  return loading.get(id);
}

// The model a swimmer is: the same one every time for the same `skin` number (the simulation hands them out evenly), or the
// cannonball man he is (`figure`), when that model is loaded.
export function lookFor(p) {
  if (p.figure) return FIGURES.find((look) => look.id === p.figure && figures.has(look.id)) || null;
  const have = SWIMMERS.filter((look) => templates.has(look.id));
  if (!have.length) return null;
  return have[Math.abs(Math.floor(p.skin ?? p.id ?? 0)) % have.length];
}
// The swimmers of the simulation, and the cannonball man in whichever form (the visitor, the customer he becomes); not the fish
// kid and the other visitors, nor a Carl with no model to be (the classic Carl).
export const wantsModel = (p) => !!p.figure || (!!TYPES[p.type] && !p.carl && !p.visitor);

// ---- the clips -----------------------------------------------------------------------------------------------------

let RIGS = 0; // (the rigs made so far)
const RATED = new Set(["run", "walk", "swim", "carryRun", "carryWalk"]); // the clips played at a rate that follows the speed

// Chooses the clip from what the swimmer is doing, and lays the classic poses over the clips where the game asks for one.
// `mixer` and `actions` are three's AnimationMixer and the four AnimationActions (kept apart so a check can drive the
// rules with stand-ins); `body` is what the pose layer needs: {top, bones, template}, or null when there is none.
export class SwimmerRig {
  constructor(mixer, actions, speeds, body = null) {
    this.mixer = mixer;
    this.actions = actions;
    this.walkSpeed = speeds.walk;
    this.runSpeed = speeds.run;
    this.toRun = speeds.toRun ?? WALK_TO_RUN; // faster than this on foot is a run, and slower than 0.83 of it a walk again
    this.toWalk = speeds.toRun ? speeds.toRun * 0.83 : RUN_TO_WALK;
    this.body = body;
    this.wet = 0; // (0 to 1: just out of the water, skin.mjs)
    this.current = null;
    this.moving = false;
    this.running = false;
    this.speed = 0;
    this.rate = 1;
    this.idleFor = Math.random() * 5; // so a queue does not scan and scratch in step
    this.scratchAfter = SwimmerRig.scratchDelay();
    this.weights = { arms: 0, legs: 0 };
    // How often the scene wants the mixer run (24 December 2026): 0 every frame, 1 every second frame (a guest standing in a queue, whose
    // pose is a few degrees of breathing), 2 not at all (far outside the picture and its shadows). The time not run is owed to the next
    // run, which plays it. Never the coach's (his rig is the CoachRig), never one that is selected, posed or read.
    this.thin = 0;
    this.owed = 0;
    this.lived = 0; // (frames stepped: a rig is never thinned in its first few, so no guest is ever drawn in the model's bind pose)
    this.flip = (RIGS++ & 1) === 1; // (so the guests who skip a frame are not all the same frames; no random number for it)
    this.to("idle", 0);
    const idle = actions.idle.getClip?.();
    if (idle) actions.idle.time = Math.random() * idle.duration;
  }
  static scratchDelay() {
    return 7 + Math.random() * 9; // seconds of standing before a head scratch
  }
  to(name, fade = 0.2) {
    if (this.current === name) return;
    const next = this.actions[name];
    const previous = this.actions[this.current];
    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(1);
    // (The Cannonball does not run by itself: update() sets its time from the incident, frame by frame.)
    next.setEffectiveTimeScale(
      name === "cannonball" ||
        name === "dump" ||
        name === "standUp" ||
        name === "tubeBoard" ||
        DANCES.has(name)
        ? 0
        : RATED.has(name)
          ? this.rate
          : 1,
    );
    next.play();
    // A crowd that panics does not hop in step.
    if (name === "panic") next.time = Math.random() * (next.getClip?.().duration || 0);
    if (previous && fade > 0) next.crossFadeFrom(previous, fade, false);
    else if (previous) previous.stop();
    this.current = name;
  }
  // dt: seconds of world time (zero in a hit-stop). speed: how fast the swimmer is covering ground on foot. swim: the body
  // is on its front in the water, `stroke` the clip's rate there. panic: hopping on the spot with the hands up (the clip does
  // all of it, so the poses are not asked for). jump: a cannonball man's Cannonball clip at this many seconds (null when he is
  // not jumping). puppet: {arms, legs} (the swimmer's userData) and `classic` the classic {arms, legs} groups whose rotations
  // are the poses to copy.
  update(
    dt,
    {
      speed = 0,
      swim = false,
      stroke = 1,
      puppet = null,
      classic = null,
      panic = false,
      jump = null,
      carry = false,
      dump = null,
      dance = null, // {clip, time}: the Aqua Disco's routine (dance.mjs), the clip at the time the beat says
      seat = null, // "sit" or "push": a senior in a wheelchair, still or rolling (scene/senior-view.mjs)
      stand = null, // seconds into getting up out of the wheelchair (StandUp; sitting down plays it backwards)
      tube = null, // the Lazy River: {float: true} lying back in a tube, {board: seconds} into TubeBoard (scene/river-view.mjs)
      cold = false, // the hot springs: cold through, waiting in the snow (ColdHug when standing)
      selfie = null, // the Rooftop Pool: up on the edge taking selfies, 0 posing (Selfie), 1 losing the balance (SelfieWobble)
    } = {},
  ) {
    let want;
    let rate = 1;
    if (this.body?.skin) {
      // (in the water, or wading: the feet are well under the deck; dry again in about twenty seconds)
      this.wet = wetness(this.wet, dt, swim || overDeck(this.body.top) < -0.25);
      setWet(this.body.skin, this.wet);
    }
    if (swim) {
      want = this.actions.swim ? "swim" : "run";
      rate = stroke;
      this.moving = true;
      this.running = true;
    } else {
      this.speed += (speed - this.speed) * Math.min(1, dt * 12);
      this.moving = this.speed > (this.moving ? 0.35 : 0.9);
      if (this.moving) {
        this.running = this.speed > (this.running ? this.toWalk : this.toRun);
        want = this.running ? "run" : "walk";
        rate = this.running
          ? clamp(this.speed / this.runSpeed, 0.6, 2.1)
          : clamp(this.speed / this.walkSpeed, 0.6, 1.9);
      } else {
        this.running = false;
        want = "idle";
      }
    }
    if (panic && !swim && this.actions.panic) want = "panic";
    const jumping = jump !== null && !!this.actions.cannonball;
    if (jumping) want = "cannonball";
    // Carrying the bucket (the fish kid): its own idle, walk and run, and no scratching of the head with both hands full.
    const carrying = carry && !swim && !!this.actions.carry;
    if (want === "idle" && !carrying) {
      const scratch = this.actions.scratch;
      if (this.current === "scratch") {
        // Stay with the scratch until it is nearly over, then settle back into the scan.
        if (scratch.time < scratch.getClip().duration - 0.35) want = "scratch";
      } else {
        this.idleFor += dt;
        if (this.idleFor > this.scratchAfter) want = "scratch";
      }
    }
    if (want !== "idle" && want !== "scratch") this.idleFor = 0;
    if (want === "scratch" && this.current !== "scratch") {
      this.idleFor = 0;
      this.scratchAfter = SwimmerRig.scratchDelay();
    }
    if (carrying) want = { idle: "carry", walk: "carryWalk", run: "carryRun" }[want] || want;
    if (cold && this.actions.cold && (want === "idle" || want === "scratch")) want = "cold";
    const dumping = dump !== null && !!this.actions.dump;
    if (dumping) want = "dump";
    const dancing = !!dance && !!this.actions[dance.clip] && !panic && !jumping;
    if (dancing) want = dance.clip;
    const standing = stand !== null && !!this.actions.standUp && !swim;
    if (seat && this.actions[seat] && !swim) want = seat;
    if (standing) want = "standUp";
    const boarding = tube?.board !== undefined && tube?.board !== null && !!this.actions.tubeBoard;
    if (tube?.float && this.actions.tubeFloat) want = "tubeFloat";
    if (boarding) want = "tubeBoard";
    const selfieClip = selfie === null ? null : selfie >= 1 ? "selfieWobble" : "selfie";
    if (selfieClip && this.actions[selfieClip] && !swim) want = selfieClip;
    // (The first stroke after the splash takes a moment to take over from the tuck.)
    this.to(
      want,
      want === "panic" ||
        want === "cannonball" ||
        want === "dump" ||
        want === "standUp" ||
        want === "tubeBoard" ||
        DANCES.has(want)
        ? 0.12
        : want === "swim" && this.current === "cannonball"
          ? 0.3
          : RATED.has(want)
            ? 0.15
            : 0.22,
    );
    if (jumping) this.actions.cannonball.time = jump;
    if (dumping) this.actions.dump.time = dump;
    if (dancing) this.actions[dance.clip].time = dance.time;
    if (standing) this.actions.standUp.time = stand;
    if (boarding) this.actions.tubeBoard.time = tube.board;
    // The rate follows smoothly; the idles play as they are.
    this.rate += (rate - this.rate) * Math.min(1, dt * 12);
    if (RATED.has(this.current)) this.actions[this.current].setEffectiveTimeScale(this.rate);
    if (this.lived < 5) this.lived++;
    if (this.thin && this.lived > 4) {
      this.owed = Math.min(1, this.owed + dt);
      if (this.thin > 1 || (this.flip = !this.flip)) return; // (the bones keep what they had: the pose layer waits for the mixer's frame too)
      dt = this.owed;
      this.owed = 0;
    } else if (this.owed) {
      dt += this.owed;
      this.owed = 0;
    }
    this.mixer.update(dt);
    if (this.body && puppet && classic) this.pose(dt, puppet, classic);
  }
  // The classic limbs' poses, on the model's bones, for the limbs the game is posing this frame; eased in and out so a
  // pose does not snap on.
  pose(dt, puppet, classic) {
    const { top, bones, template } = this.body;
    for (let k = 0; k < 2; k++) {
      const key = k === 0 ? "arms" : "legs";
      const w = (this.weights[key] += ((puppet[key] ? 1 : 0) - this.weights[key]) * Math.min(1, dt * 14));
      if (w < 0.01) continue;
      for (let i = 0; i < 2; i++) {
        const limb = bones[i];
        const first = key === "arms" ? limb.arm : limb.up;
        const parent = relative(first.parent, top, qa).invert();
        qb.setFromEuler(classic[key][i].rotation).multiply(template.hang[key][i]);
        first.quaternion.slerp(parent.multiply(qb), w);
        if (key === "arms") {
          limb.fore.quaternion.slerp(template.rest[limb.fore.name], w);
          limb.hand.quaternion.slerp(template.rest[limb.hand.name], w);
        } else {
          limb.leg.quaternion.slerp(template.rest[limb.leg.name], w);
          limb.foot.quaternion.slerp(template.rest[limb.foot.name], w);
          limb.toe.quaternion.slerp(template.rest[limb.toe.name], w);
        }
      }
    }
  }
}

// ---- putting a model on a swimmer ---------------------------------------------------------------------------------

// ---- the Kids Pool's children ----------------------------------------------------------------------------------------------

// The kids all wear the fish kid's model for now (the creator, 16 October 2026: "repeat that model, we'll change the mesh later"),
// without his bucket, each dressed differently: the shorts and goggles (the blues of his texture) and the armbands (its strong
// orange) take a colour of their own, the skin (the soft peach) a tone of its own, the hair a shade of its own. Done in the
// material's fragment shader on the texture's colours (one program for all, a few numbers for each child), from the child's
// `tint`, so the same child always looks the same.
export const CHILD_LOOKS = {
  shorts: [0.95, 0.33, 0.78, 0.12, 0.0, 0.5, 0.6, 0.86], // hues
  bands: [0.58, 0.95, 0.33, 0.15, 0.78, 0.04],
  skin: [
    [1, 1, 1],
    [0.94, 0.86, 0.78],
    [0.78, 0.62, 0.5],
    [0.6, 0.45, 0.35],
    [0.44, 0.32, 0.25],
  ],
  hair: [
    [1, 1, 1],
    [0.45, 0.45, 0.5],
    [2.6, 3.3, 3.6],
    [2.0, 1.2, 0.9],
  ],
};
export function childLook(tint = 0) {
  const k = Math.abs(Math.floor(tint));
  const pick = (list, step) => list[(k * step + Math.floor(k / list.length)) % list.length];
  return {
    shorts: pick(CHILD_LOOKS.shorts, 3),
    bands: pick(CHILD_LOOKS.bands, 5),
    skin: pick(CHILD_LOOKS.skin, 2),
    hair: pick(CHILD_LOOKS.hair, 3),
  };
}
const CHILD_GLSL = `
vec3 kidHsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x);
}
vec3 kidRgb(vec3 c) {
  vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}
`;
function dressChild(model, p) {
  const look = childLook(p.tint ?? p.id);
  for (const name of ["Bucket", "BucketMount"]) {
    const o = model.getObjectByName(name);
    if (o) o.visible = false;
  }
  model.traverse((o) => {
    if (!o.isMesh || !o.material || o.name === "Bucket") return;
    const m = cloneSkin(o.material);
    const lit = o.material.userData.skin ? m.onBeforeCompile : null;
    m.onBeforeCompile = (shader, renderer) => {
      lit?.(shader, renderer);
      shader.uniforms.uShorts = { value: look.shorts };
      shader.uniforms.uBands = { value: look.bands };
      shader.uniforms.uSkin = { value: new THREE.Vector3(...look.skin) };
      shader.uniforms.uHair = { value: new THREE.Vector3(...look.hair) };
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float uShorts;\nuniform float uBands;\nuniform vec3 uSkin;\nuniform vec3 uHair;\n" +
            CHILD_GLSL,
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          {
            vec3 srgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
            vec3 hsv = kidHsv(srgb);
            bool cloth = hsv.x > 0.48 && hsv.x < 0.74 && hsv.y > 0.22;
            bool band = !cloth && hsv.x < 0.085 && hsv.y > 0.7 && hsv.z > 0.55;
            bool skin = !cloth && !band && hsv.x > 0.03 && hsv.x < 0.13 && hsv.y > 0.25 && hsv.y < 0.7 && hsv.z > 0.55;
            bool hair = !cloth && !band && !skin && hsv.z < 0.32;
            if (cloth) hsv.x = uShorts;
            if (band) hsv.x = uBands;
            srgb = kidRgb(hsv);
            if (hair) srgb = clamp(srgb * uHair, 0.0, 1.0);
            if (skin) srgb *= uSkin;
            diffuseColor.rgb = pow(srgb, vec3(2.2));
          }`,
        );
    };
    m.customProgramCacheKey = () => (lit ? "pool-panic-child-skin" : "pool-panic-child");
    o.material = m;
  });
}

// The mixer's actions for a model: one for each clip the swimmer plays. Making them binds every track of the clip to its bone
// (a few milliseconds a guest, more the first time), which is why they are made ahead of the guest (`stockRigs`).
function makeActions(mixer, t, look) {
  const actions = {};
  const used = new Set();
  for (const [key, own] of Object.entries(CLIPS)) {
    const name = look.alias?.[key] || own; // (a senior's walk is the stooped one)
    if (!t.clips[name]) continue;
    // (Two keys on one clip, a senior's idle and head scratch both the stooped stand, need two actions: a copy of the clip.)
    const action = mixer.clipAction(used.has(name) ? t.clips[name].clone() : t.clips[name]);
    used.add(name);
    if (
      key === "scratch" ||
      key === "cannonball" ||
      key === "dump" ||
      key === "standUp" ||
      key === "tubeBoard"
    ) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    actions[key] = action;
  }
  return actions;
}
// Rigs made ahead (24 December 2026, the creator: "the lag when we spawn some of the incidents"): a model's clone, its mixer and
// its actions, as a guest gets them, made one a frame while nothing else is going on and kept on the model's template until a
// guest (a swimmer, Carl, the fish kid, a VIP, Marco) takes it. A spare is as new as one made on the spot: nothing has touched
// it, and a guest who leaves gives its skeleton back as before (never back to the stock). `want` rigs of each of the five
// swimmers, one of each other model that is loaded (a figure is asked for by the level that needs it). One is made per call, so
// a frame pays for at most one (1 to 4 ms); false when everything is stocked.
const STOCK = 3;
// (24 December 2026: asked for every frame, it looked through both lists of models even when all were stocked, making a list of lists and
// a record for each of the thirteen models: 35 µs and 1 KB a frame for nothing. Once everything is found stocked it says so at once, until a guest
// takes a rig (`taken`) or a model comes or goes.)
let taken = 0,
  stockedAt = -1;
export function stockRigs(want = STOCK) {
  const sig = taken * 4096 + templates.size * 64 + figures.size;
  if (want === STOCK && sig === stockedAt) return false;
  for (const group of [templates, figures])
    for (const [id, t] of group) {
      const target = group === templates ? want : id === "kid" ? 6 : 1; // (the Kids Pool's children all wear the kid's model)
      if ((t.spares ||= []).length >= target) continue;
      const mixerModel = ownSkin(t.clone(t.scene)); // (its own materials, so it alone can be wet)
      const mixer = new THREE.AnimationMixer(mixerModel);
      t.spares.push({ model: mixerModel, mixer, actions: makeActions(mixer, t, t.look || { id }) });
      return true;
    }
  if (want === STOCK) stockedAt = sig;
  return false;
}
// Whether `attachSwimmerModel(group, p)` will dress this guest in a model (so the classic body need not be built: actors.mjs `bare`).
export const modelWanted = (p, choice = activeSwimmerChoice()) =>
  choice === "models" && wantsModel(p) && !!lookFor(p);
// One guest of each model that is loaded, as the shift's warm-up shows them (scene.mjs warmShaders, incident-view.mjs warmCast):
// the five swimmers, and every figure (Carl, the leopard man, the fish kid, Marco, a senior...). A model's pictures go to the
// graphics card, and its shader is compiled, the first time one is drawn, and a venue taken down frees them (`disposeScene`), so
// without this the first guest of each of the five to arrive mid-shift would send its pictures then: one hitch for each.
export function warmGuests() {
  const list = [];
  const have = SWIMMERS.filter((look) => templates.has(look.id));
  have.forEach((look, i) => list.push({ id: -1, type: "beginner", skin: i, warmId: look.id }));
  for (const look of FIGURES)
    if (figures.has(look.id)) list.push({ id: -1, type: "beginner", figure: look.id, warmId: look.id });
  return list;
}
// A body in each side its materials can be drawn with, for the shift's warm-up (24 December 2026): a program is made for each side
// (front, back, both: the lit one and the shadow's depth one), and a model whose material is two-sided (hair, a cloak) first drawn
// mid-shift made the shadow's skinned depth program there. A copy of the first loaded model, its materials copied, one for each.
export function warmSides() {
  const t = templates.values().next().value || figures.values().next().value;
  if (!t) return null;
  const group = new THREE.Group();
  for (const side of [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide]) {
    const copy = t.clone(t.scene);
    copy.traverse((o) => {
      if (!o.isMesh) return;
      o.material = Array.isArray(o.material) ? o.material.map((m) => cloneSkin(m)) : cloneSkin(o.material);
      for (const m of [].concat(o.material)) m.side = side;
      o.castShadow = true;
    });
    group.add(copy);
  }
  return group;
}
// How many rigs stand ready (for a check).
export const rigsReady = () => {
  let n = 0;
  for (const group of [templates, figures]) for (const t of group.values()) n += t.spares?.length || 0;
  return n;
};

// Swaps the look of a character() group built as a swimmer: the classic parts stay (hidden, still posed by the rest of
// the game), the model goes in beside them, and the little things that sit on a body (the sore eyes, the bandage, a VIP's
// crown and sash, a daredevil's star and cape) are moved onto it. Returns the rig, or null when the classic swimmer is
// wanted or the models are not loaded.
export function attachSwimmerModel(group, p, choice = activeSwimmerChoice()) {
  if (choice !== "models" || !wantsModel(p)) return null;
  const look = lookFor(p);
  if (!look) return null;
  const t = templateFor(look.id);
  const u = group.userData;
  // (the model, its mixer and every clip's action are made ahead, a frame at a time: `stockRigs`; one is made now only when none is ready)
  const spare = t.spares?.pop() || null;
  if (spare) taken++;
  const model = spare?.model || ownSkin(t.clone(t.scene));
  const trimmings = new Set([u.carry, u.f, u.crown, u.sash, u.star, u.cape, u.kidBucket]);
  u.classic = u.root.children.filter((child) => !trimmings.has(child));
  for (const part of u.classic) part.visible = false;
  u.root.add(model);
  u.model = model;
  u.look = look;
  if (p.type === "child") dressChild(model, p);
  // What rides on the body follows a bone through the clips (a hop takes the head 25 cm up). A mount is a child of the bone
  // that stands for the swimmer's root as it is at rest, so what goes into it is placed as in the root and moves with the bone.
  group.updateMatrixWorld(true);
  const mount = (name) => {
    const bone = model.getObjectByName(name);
    const m = new THREE.Object3D();
    m.matrixAutoUpdate = false;
    m.matrix.copy(bone.matrixWorld).invert().multiply(u.root.matrixWorld);
    bone.add(m);
    return m;
  };
  u.mounts = { head: mount("Head"), chest: mount("Spine") };
  // Things that ask where the head is (the dizzy stars) find it on the model.
  u.head.position.set(0, t.headY, 0);
  u.hipsY = t.hipsY;
  // The classic swimmer's suit and cap say which type it is (green beginner, blue intermediate, red pro, purple aqua,
  // orange daredevil, gold VIP). A model's suit is its own, so the disc on the floor under its feet takes that colour.
  const disc = u.shadow?.material;
  if (disc && TYPES[p.type]) {
    u.discWas = { color: disc.color.getHex(), opacity: disc.opacity };
    disc.color.set(swimmerLook(p).color);
    disc.opacity = 0.5;
  }
  // The face: the sore eyes sit on the goggles, the bandage round the head.
  const face = new THREE.Group();
  face.position.set(0, t.headY, 0);
  u.mounts.head.add(face);
  face.add(u.soreEyes, u.bandage);
  const eyes = 0.6;
  u.soreEyes.scale.setScalar(eyes);
  u.soreEyes.position.set(0, look.eyes[0] - t.headY - 0.05 * eyes, look.eyes[1] + 0.035 - 0.39 * eyes);
  u.bandage.scale.setScalar(t.headR / CLASSIC_HEAD.r);
  // The VIP's crown and a daredevil's star ride on the head, the sash and the cape on the chest and back.
  const head = t.headR / CLASSIC_HEAD.r;
  for (const part of [u.crown, u.star]) {
    if (!part) continue;
    part.scale.setScalar(head);
    part.position.set(0, t.headY - CLASSIC_HEAD.y * head + 0.02, 0);
    u.mounts.head.add(part);
  }
  const chest = (t.neckY + t.hipsY) / 2;
  const body = (t.neckY - t.hipsY) / 0.7; // the classic body: shoulders 0.7 above the hips
  if (u.sash) {
    u.mounts.chest.add(u.sash);
    u.sash.scale.setScalar(body);
    u.sash.position.set(-0.05 * body, chest - 0.82 * body + 0.02, look.front + 0.03 - 0.31 * body);
  }
  if (u.cape) {
    u.mounts.chest.add(u.cape);
    u.cape.scale.setScalar(body);
    u.cape.position.set(0, t.neckY - 0.3 * body - 0.92 * body + 0.3, -(look.back + 0.04) + 0.33 * body);
  }
  // How a body lies and how long it is, for the world sync's poses: the half depth a swimmer on its back or front is
  // lowered by, and the height as a share of the classic swimmer's 1.75 (the lengths of a swim, a climb and a slip).
  u.depth = look.depth ?? Math.min(look.back, 0.17) + 0.02;
  u.fit = t.topY / 1.75;
  // The classic Carl is drawn bigger than a swimmer (a visitor 1.14 times, a customer 1.08); the model is as tall as it is.
  u.classicScale = { root: u.root.scale.x, base: u.baseScale };
  u.root.scale.setScalar(1);
  u.baseScale = 1;
  const names = {};
  for (const side of SIDES) for (const key of Object.values(side)) names[key] = model.getObjectByName(key);
  const bones = SIDES.map((side) => ({
    arm: names[side.arm],
    fore: names[side.fore],
    hand: names[side.hand],
    up: names[side.up],
    leg: names[side.leg],
    foot: names[side.foot],
    toe: names[side.toe],
  }));
  const mixer = spare?.mixer || new THREE.AnimationMixer(model);
  const actions = spare?.actions || makeActions(mixer, t, look);
  const skin = skinMaterials(model);
  setWet(skin, 0);
  u.rig = new SwimmerRig(mixer, actions, look, { top: model, bones, template: t, skin });
  if (look.bucket && u.kidBucket) attachBucket(u, model, look);
  u.lastAt = null;
  return u.rig;
}
// The fish kid's bucket is in his file, a mesh (`Bucket`) under `BucketMount`, a node of his skeleton, a child of the chest bone,
// that the carrying clips move, so it goes where his hands go (and shows the same in Anim Bench). The classic bucket (and the
// classic fish in it) is hidden: there is no fish in the model's bucket, the fish is not seen until it is out, in the pool.
// `u.bucketModel` is the bucket (its origin is on its base) and `u.bucketHeight` how tall it is. A file with no bucket in it
// leaves the classic one.
function attachBucket(u, model, look) {
  const bucket = model.getObjectByName("Bucket");
  if (!bucket) return;
  bucket.traverse((o) => o.isMesh && (o.castShadow = true));
  u.bucketModel = bucket;
  u.bucketHeight = bucket.userData.height || look.bucket.height;
  u.kidBucket.visible = false;
}
// A queasy swimmer's skin goes green in the classic look; on a model the whole body takes a green tint instead (a tinted
// copy of each material, made once per model).
const SICK = new THREE.Color(0.74, 0.95, 0.52);
export function setQueasy(group, on) {
  const u = group.userData;
  if (!u.model || !!u.sick === on) return;
  u.sick = on;
  u.model.traverse((o) => {
    if (!o.isMesh) return;
    o.userData.normalMaterial ||= o.material;
    if (!on) {
      o.material = o.userData.normalMaterial;
      return;
    }
    // (one tinted copy for each of this body's materials, sharing its wetness)
    let tinted = o.userData.sickMaterial;
    if (!tinted) {
      tinted = o.userData.sickMaterial = cloneSkin(
        o.userData.normalMaterial,
        o.userData.normalMaterial.userData.wet,
      );
      tinted.color.multiply(SICK);
    }
    o.material = tinted;
  });
}
// Back to the classic swimmer, after the rig has failed (or the player asked for it): show the hidden parts again and
// put the things that ride on a body back where they were.
export function dropSwimmerModel(group) {
  const u = group.userData;
  if (!u.model) return; // (also after a model that failed halfway through being put on)
  u.rig?.mixer.stopAllAction();
  if (u.bucketModel) {
    u.bucketHolder?.removeFromParent(); // (the bucket on the deck, after the dump)
    u.bucketHolder = u.bucketModel = null;
  }
  u.model.traverse((o) => o.isSkinnedMesh && o.skeleton.dispose());
  u.root.remove(u.model);
  for (const part of u.classic || []) part.visible = true;
  u.head.position.set(0, 1.42, 0);
  u.head.add(u.soreEyes, u.bandage);
  u.soreEyes.scale.setScalar(1);
  u.soreEyes.position.set(0, 0, 0);
  u.bandage.scale.setScalar(1);
  for (const part of [u.crown, u.star, u.sash, u.cape]) {
    if (!part) continue;
    u.root.add(part);
    part.scale.setScalar(1);
    part.position.set(0, 0, 0);
  }
  u.mounts = null;
  if (u.discWas) {
    u.shadow.material.color.setHex(u.discWas.color);
    u.shadow.material.opacity = u.discWas.opacity;
    u.discWas = null;
  }
  if (u.classicScale) {
    u.root.scale.setScalar(u.classicScale.root);
    u.baseScale = u.classicScale.base;
  }
  u.rig = u.model = u.look = u.depth = u.hipsY = u.fit = u.classicScale = null;
  u.sick = false;
}
