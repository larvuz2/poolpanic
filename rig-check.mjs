// Checks the characters rigged on another character's skeleton (tools/blender/rig_from_template.py). Every character
// in tools/viewer/characters.json that names a "skeleton" has that template's bones (same names, same parents, same
// rest rotations, so the template's clips play on it by bone name), a bind pose that matches its bones, bones that sit
// inside the body, and a skin whose weights add up to one with the same bones left unweighted as in the template. The
// clips such a character lists as "retargeted" (tools/blender/retarget_clips.py) really are the template's: the same
// rotation of every bone at every frame, the hips' travel the template's times one factor and a lift straight up, the
// bones' own offsets (tools/blender/transplant_clips.py puts a clip added later the same way). And every clip, the
// template's too, stands on the floor (tools/blender/ground_clips.py): played on the skinned mesh, its lowest point is at
// floor level, not under it. Panic, the hop with the hands up, really leaves the floor (the feet rise by a quarter of the
// hips' height) and keeps both hands above the shoulders, and above the head at the top of the hop. Swim, the freestyle crawl,
// goes round with the arms half a cycle apart, rolls the shoulders, kicks the feet in turn, turns the face out to breathe and
// leaves the hips where they are. The Coach's SwimRing (swimming with the life ring) is the opposite in the arms: both are held
// out ahead of him and do not move, and only the legs kick.
// A character may also have bones of its own on top of the template's ("extraBones": name -> parent, the belly bones of
// tools/blender/belly_bones.py): they hang from the bone named, sit inside the body, carry skin, and move in the clips the
// belly bounces in (tools/blender/belly_jiggle.py). A clip taken from the template may have some bones turned a little
// differently on purpose, up to a limit the manifest gives ("adjusted": bone -> degrees; tools/blender/clear_limbs.py swings
// the arms out of a belly and takes some of the knee's bend); every other bone is the template's, exactly. A clip that ends
// in the water ("clips": {"Cannonball": {"water": {"level": -0.25}}}) starts on the floor and is not grounded: it jumps, falls
// like a body (the hips' acceleration is gravity's) and ends under the water's surface. A clip that hangs by the hands
// ("clips": {"PoleHang": {"hang": true}}, the coaches' hang from an overhead pipe) is not grounded either: the hands stay
// where they are in every frame (the game hangs him by them), over the head and about shoulder width apart, and the hips do
// not move.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const dir = "tools/viewer";
const REST_DEG = 0.01; // rest rotations are copied, a clip's rotation keys only fit the new rig if they match
const BIND_ERROR = 1e-3; // inverse bind matrix times the bone's rest matrix is the identity
const MARGIN = 0.03; // metres a bone may stick out of the mesh's box (a fingertip, a toe)
const FRONT_MARKER_MARGIN = 0.08; // headfront marks the front of the face at the template's proportion: it can stand in front of a shallow head
const HEIGHT_SHIFT = 0.25; // a bone sits within a quarter of the body height of where the template has it
const FPS = 24;
const CLIP_DEG = 0.01; // a retargeted clip turns every bone as the template's does, to within a rounding error
const CLIP_CM = 0.01; // translations are in centimetres: a tenth of a millimetre
const TRAVEL_RANGE = [0.25, 4]; // the hips travel this many times the template's (a child, a giant)
const LIFT_MAX_CM = 12; // a clip's hips sit at most this much higher than the template's travel says
const GROUND_CM = 0.5; // the lowest point of a clip is within half a centimetre of the floor

function readGlb(file) {
  const data = readFileSync(file);
  assert.equal(data.toString("latin1", 0, 4), "glTF", `${file} is not a GLB`);
  const jsonLength = data.readUInt32LE(12);
  return {
    json: JSON.parse(data.toString("utf8", 20, 20 + jsonLength)),
    bin: data.subarray(20 + jsonLength + 8), // the binary chunk follows the JSON chunk's 8-byte header
  };
}

const COMPONENT = {
  5121: ["readUInt8", 1],
  5123: ["readUInt16LE", 2],
  5125: ["readUInt32LE", 4],
  5126: ["readFloatLE", 4],
};
const WIDTH = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 };

// An accessor as a flat array of numbers (normalized integers come back as 0..1).
function accessor(glb, index) {
  const a = glb.json.accessors[index];
  const view = glb.json.bufferViews[a.bufferView];
  const [read, size] = COMPONENT[a.componentType];
  const width = WIDTH[a.type];
  const stride = view.byteStride || width * size;
  const start = (view.byteOffset || 0) + (a.byteOffset || 0);
  const scale = a.normalized ? 1 / (2 ** (8 * size) - 1) : 1;
  const out = new Float64Array(a.count * width);
  for (let i = 0; i < a.count; i++)
    for (let c = 0; c < width; c++) out[i * width + c] = glb.bin[read](start + i * stride + c * size) * scale;
  return { values: out, count: a.count, min: a.min, max: a.max };
}

// Column-major 4x4 matrices, as glTF stores them.
function multiply(a, b) {
  const out = new Array(16).fill(0);
  for (let col = 0; col < 4; col++)
    for (let row = 0; row < 4; row++)
      for (let k = 0; k < 4; k++) out[col * 4 + row] += a[k * 4 + row] * b[col * 4 + k];
  return out;
}

function compose(t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) {
  const [x, y, z, w] = q;
  const m = [
    1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0,
    2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0,
    2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0,
    t[0], t[1], t[2], 1,
  ]; // prettier-ignore
  for (let col = 0; col < 3; col++) for (let row = 0; row < 3; row++) m[col * 4 + row] *= s[col];
  return m;
}

// The angle between two rotations. Normalised first: a quaternion stored as floats is not quite unit length, and acos
// near 1 turns that rounding into a few hundredths of a degree between two copies of the same rotation.
const degrees = (p, q) => {
  const dot = p.reduce((sum, v, i) => sum + v * q[i], 0) / (Math.hypot(...p) * Math.hypot(...q));
  return (2 * Math.acos(Math.min(1, Math.abs(dot))) * 180) / Math.PI;
};

// Every clip as {track name: keys}, a track named "Bone.path" (rotation, translation or scale).
function readClips(glb) {
  const clips = {};
  for (const animation of glb.json.animations || []) {
    const tracks = {};
    for (const channel of animation.channels) {
      const sampler = animation.samplers[channel.sampler];
      assert.notEqual(
        sampler.interpolation,
        "CUBICSPLINE",
        `${animation.name}: cubic splines are not compared`,
      );
      const times = accessor(glb, sampler.input).values;
      const values = accessor(glb, sampler.output).values;
      tracks[`${glb.json.nodes[channel.target.node].name}.${channel.target.path}`] = {
        times,
        values,
        width: values.length / times.length,
        step: sampler.interpolation === "STEP",
      };
    }
    clips[animation.name] = tracks;
  }
  return clips;
}

const clipLength = (clip) => Math.max(...Object.values(clip).map((track) => track.times.at(-1)));

// The value of a track at a time: held (STEP) or blended between the two keys around it, rotations the short way round.
function sample(track, time) {
  const { times, values, width, step } = track;
  let i = times.length - 1;
  while (i > 0 && times[i] > time) i--;
  const a = Array.from(values.subarray(i * width, (i + 1) * width));
  if (step || i === times.length - 1) return a;
  const b = Array.from(values.subarray((i + 1) * width, (i + 2) * width));
  const f = (time - times[i]) / (times[i + 1] - times[i]);
  const flip = width === 4 && a.reduce((sum, v, k) => sum + v * b[k], 0) < 0 ? -1 : 1;
  const mix = a.map((v, k) => v * (1 - f) + flip * b[k] * f);
  const length = width === 4 ? Math.hypot(...mix) : 1;
  return mix.map((v) => v / length);
}

// How high the lowest point of the posed mesh is, in metres above the floor, at every frame of a clip (about 48 of them in
// a long one). The bones are posed from the clip's keys, and from their rest values where it has none; each vertex is
// skinned by its weights. Only the height is worked out, which is one row of each bone's matrix.
function poseAt(rig, clip, f) {
  const { nodes, parent, order } = rig.skin;
  const world = new Map();
  for (const i of order) {
    const node = nodes[i];
    const keyed = (path) =>
      clip[`${node.name}.${path}`] ? sample(clip[`${node.name}.${path}`], f / FPS) : node[path];
    const local = node.matrix || compose(keyed("translation"), keyed("rotation"), keyed("scale"));
    world.set(i, parent.has(i) ? multiply(world.get(parent.get(i)), local) : local);
  }
  return world;
}

function lowestPoints(rig, clip, everyFrame = false) {
  const { jointNodes, inverseBind, positions, joints, weights } = rig.skin;
  const frames = Math.round(clipLength(clip) * FPS);
  const step = everyFrame ? 1 : Math.max(1, Math.ceil(frames / 48));
  const lows = [];
  for (let f = 0; f <= frames; f += step) {
    const world = poseAt(rig, clip, f);
    const rows = jointNodes.map((node, k) =>
      multiply(world.get(node), inverseBind.subarray(k * 16, k * 16 + 16)),
    );
    let low = Infinity;
    for (let v = 0; v < positions.length / 3; v++) {
      let y = 0;
      for (let c = 0; c < 4; c++) {
        const w = weights[v * 4 + c];
        if (w === 0) continue;
        const m = rows[joints[v * 4 + c]];
        y +=
          w * (m[1] * positions[v * 3] + m[5] * positions[v * 3 + 1] + m[9] * positions[v * 3 + 2] + m[13]);
      }
      low = Math.min(low, y);
    }
    lows.push(low);
  }
  return lows;
}

// Every clip stands on the floor: its lowest point is at floor level, not under it (a hover or a sink fails).
function standsOnTheFloor(rig, label, flags = {}) {
  for (const [name, clip] of Object.entries(rig.clips)) {
    if (flags[name]?.water) continue; // it ends in the water: dropsIntoTheWater says what it does instead
    if (flags[name]?.tube) continue; // it sits in a tube: ridesATube says what it does instead
    if (flags[name]?.hang) continue; // it hangs by the hands: hangsByTheHands says what it does instead
    const low = Math.min(...lowestPoints(rig, clip));
    assert.ok(
      Math.abs(low) < GROUND_CM / 100,
      `${label} / ${name}: the lowest point is ${Math.abs(low * 100).toFixed(1)} cm ${low < 0 ? "under" : "above"} the floor (tools/blender/ground_clips.py lifts the hips)`,
    );
  }
}

// Panic is jumping on the spot with the hands up: part of every half second is spent with both feet off the floor, by a good
// share of the hips' height, and the hands are above the shoulders all the time and above the head at the top of a hop.
function hopsWithHandsUp(rig, label) {
  const clip = rig.clips.Panic;
  if (!clip) return;
  const hips = rig.bones.Hips.world[13]; // the hips' height at rest, metres
  const air = Math.max(...lowestPoints(rig, clip));
  assert.ok(
    air > 0.25 * hips,
    `${label} / Panic: the feet rise only ${(air * 100).toFixed(1)} cm, less than a quarter of the hips' ${(hips * 100).toFixed(0)} cm: that is not a jump`,
  );
  const named = (world, name) => {
    const node = rig.skin.nodes.findIndex((n) => n.name === name);
    return world.get(node)[13];
  };
  const frames = Math.round(clipLength(clip) * FPS);
  let top = { hips: -Infinity };
  for (let f = 0; f < frames; f++) {
    const world = poseAt(rig, clip, f);
    const y = Object.fromEntries(
      ["Hips", "Head", "LeftHand", "RightHand", "LeftShoulder", "RightShoulder"].map((n) => [
        n,
        named(world, n),
      ]),
    );
    for (const side of ["Left", "Right"])
      assert.ok(
        y[side + "Hand"] > y[side + "Shoulder"] + 0.05 * hips,
        `${label} / Panic: the ${side.toLowerCase()} hand is not up at frame ${f} (${(y[side + "Hand"] * 100).toFixed(0)} cm, the shoulder ${(y[side + "Shoulder"] * 100).toFixed(0)} cm)`,
      );
    if (y.Hips > top.hips) top = { frame: f, ...y };
  }
  for (const side of ["Left", "Right"])
    assert.ok(
      top[side + "Hand"] > top.Head,
      `${label} / Panic: at the top of the hop (frame ${top.frame}) the ${side.toLowerCase()} hand is not above the head`,
    );
}

// Swim is the freestyle crawl, made standing (the game lays the swimmer on its front, so the body's own long axis is up).
// Each arm goes round the shoulder, overhead to down by the body and back, half a cycle behind the other; the shoulders roll
// from side to side; the feet kick in turn, a good way each side of where they hang; the face is in the water but turns well out
// to the side to breathe; and the hips stay put (the game places the swimmer).
const range = (v) => Math.max(...v) - Math.min(...v);
const correlation = (a, b) => {
  const mean = (v) => v.reduce((x, y) => x + y, 0) / v.length;
  const [ma, mb] = [mean(a), mean(b)];
  const cross = a.reduce((sum, v, i) => sum + (v - ma) * (b[i] - mb), 0);
  return (
    cross /
    Math.sqrt(a.reduce((sum, v) => sum + (v - ma) ** 2, 0) * b.reduce((sum, v) => sum + (v - mb) ** 2, 0))
  );
};
const toDegrees = (r) => (r * 180) / Math.PI;
// Where the named bones are at every frame of a clip but the last (which repeats the first): [{bone: [x, y, z]}], in metres.
function jointRows(rig, clip, names) {
  const frames = Math.round(clipLength(clip) * FPS);
  const rows = [];
  for (let f = 0; f < frames; f++) {
    const world = poseAt(rig, clip, f);
    rows.push(
      Object.fromEntries(
        names.map((name) => {
          const m = world.get(rig.skin.nodes.findIndex((n) => n.name === name));
          return [name, [m[12], m[13], m[14]]];
        }),
      ),
    );
  }
  return rows;
}

function crawlsLikeAFreestyler(rig, label) {
  const clip = rig.clips.Swim;
  if (!clip) return;
  const hips = rig.bones.Hips.world[13];
  const rows = jointRows(rig, clip, [
    "Hips",
    "Head",
    "headfront",
    "LeftHand",
    "RightHand",
    "LeftShoulder",
    "RightShoulder",
    "LeftFoot",
    "RightFoot",
  ]);
  const frames = rows.length;
  const series = (fn) => rows.map(fn);
  const argmax = (v) => v.indexOf(Math.max(...v));
  const degrees = toDegrees;
  const hand = {
    Left: series((r) => r.LeftHand[1] - r.LeftShoulder[1]),
    Right: series((r) => r.RightHand[1] - r.RightShoulder[1]),
  };
  for (const side of ["Left", "Right"]) {
    assert.ok(
      Math.max(...hand[side]) > 0.45 * hips && Math.min(...hand[side]) < -0.45 * hips,
      `${label} / Swim: the ${side.toLowerCase()} hand does not go from overhead to down by the body (${(Math.max(...hand[side]) * 100).toFixed(0)} cm above the shoulder, ${(Math.min(...hand[side]) * 100).toFixed(0)} cm)`,
    );
  }
  const apart = (argmax(hand.Right) - argmax(hand.Left) + frames) % frames;
  assert.ok(
    Math.abs(apart - frames / 2) <= 3,
    `${label} / Swim: the arms are ${apart} frames of ${frames} apart, not half a cycle`,
  );
  const kick = { Left: series((r) => r.LeftFoot[2]), Right: series((r) => r.RightFoot[2]) };
  for (const side of ["Left", "Right"])
    assert.ok(
      range(kick[side]) > 0.15 * hips,
      `${label} / Swim: the ${side.toLowerCase()} foot kicks only ${(range(kick[side]) * 100).toFixed(1)} cm`,
    );
  assert.ok(correlation(kick.Left, kick.Right) < -0.5, `${label} / Swim: the feet do not kick in turn`);
  const roll = series((r) =>
    degrees(Math.atan2(r.LeftShoulder[2] - r.RightShoulder[2], r.LeftShoulder[0] - r.RightShoulder[0])),
  );
  assert.ok(range(roll) > 35, `${label} / Swim: the shoulders roll only ${range(roll).toFixed(0)} degrees`);
  const face = series((r) => degrees(Math.atan2(r.headfront[0] - r.Head[0], r.headfront[2] - r.Head[2])));
  assert.ok(
    Math.max(...face.map(Math.abs)) > 50 && Math.min(...face.map(Math.abs)) < 25,
    `${label} / Swim: the face does not turn out to breathe and back into the water (${Math.min(...face.map(Math.abs)).toFixed(0)} to ${Math.max(...face.map(Math.abs)).toFixed(0)} degrees)`,
  );
  const drift = Math.max(
    range(series((r) => r.Hips[0])),
    range(series((r) => r.Hips[1])),
    range(series((r) => r.Hips[2])),
  );
  assert.ok(
    drift < 0.02,
    `${label} / Swim: the hips move ${(drift * 100).toFixed(1)} cm: the game places the swimmer`,
  );
}

// SwimRing is the Coach's swim with the life ring (his clip alone: no other character holds one), made standing like Swim,
// so what lies ahead of him in the water is up here. He holds the ring ahead of him: both arms are raised and do not move at
// all, not a windmill; the shoulders do not roll, the face keeps to the front, the hips stay put, and the legs kick in turn.
function holdsTheRingAhead(rig, label) {
  const clip = rig.clips.SwimRing;
  if (!clip) return;
  const hips = rig.bones.Hips.world[13];
  const rows = jointRows(rig, clip, [
    "Hips",
    "Head",
    "headfront",
    "LeftHand",
    "RightHand",
    "LeftShoulder",
    "RightShoulder",
    "LeftFoot",
    "RightFoot",
  ]);
  const series = (fn) => rows.map(fn);
  for (const side of ["Left", "Right"]) {
    const up = series((r) => r[side + "Hand"][1] - r[side + "Shoulder"][1]);
    assert.ok(
      Math.min(...up) > 0.4 * hips,
      `${label} / SwimRing: the ${side.toLowerCase()} hand is only ${(Math.min(...up) * 100).toFixed(0)} cm above the shoulder at its lowest: the arm is not out ahead of him`,
    );
    // The hand's place relative to the shoulder, in every direction: the arm holds still.
    const held = [0, 1, 2].map((k) => range(series((r) => r[side + "Hand"][k] - r[side + "Shoulder"][k])));
    assert.ok(
      Math.max(...held) < 0.03,
      `${label} / SwimRing: the ${side.toLowerCase()} hand moves ${(Math.max(...held) * 100).toFixed(1)} cm about the shoulder: the arms are to stay still`,
    );
  }
  const kick = { Left: series((r) => r.LeftFoot[2]), Right: series((r) => r.RightFoot[2]) };
  for (const side of ["Left", "Right"])
    assert.ok(
      range(kick[side]) > 0.08 * hips,
      `${label} / SwimRing: the ${side.toLowerCase()} foot kicks only ${(range(kick[side]) * 100).toFixed(1)} cm`,
    );
  assert.ok(correlation(kick.Left, kick.Right) < -0.5, `${label} / SwimRing: the feet do not kick in turn`);
  const roll = series((r) =>
    toDegrees(Math.atan2(r.LeftShoulder[2] - r.RightShoulder[2], r.LeftShoulder[0] - r.RightShoulder[0])),
  );
  assert.ok(range(roll) < 8, `${label} / SwimRing: the shoulders roll ${range(roll).toFixed(0)} degrees`);
  const face = series((r) => toDegrees(Math.atan2(r.headfront[0] - r.Head[0], r.headfront[2] - r.Head[2])));
  assert.ok(
    Math.max(...face.map(Math.abs)) < 30,
    `${label} / SwimRing: the face turns ${Math.max(...face.map(Math.abs)).toFixed(0)} degrees: he looks ahead over the ring`,
  );
  const drift = Math.max(...[0, 1, 2].map((k) => range(series((r) => r.Hips[k]))));
  assert.ok(
    drift < 0.02,
    `${label} / SwimRing: the hips move ${(drift * 100).toFixed(1)} cm: the game places the swimmer`,
  );
}

// A clip that hangs by the hands from a bar overhead (5 December 2026; "clips": {"PoleHang": {"hang": true}}): the game hangs
// the body by the mid-point of its hands and swings the whole figure about it, so the hands do not move at all (2 mm), they are
// over the head and level with each other (3 cm), between three quarters of the shoulders' width and twice it apart, and the
// hips stay where they are (the legs alone are alive).
function hangsByTheHands(rig, label, name) {
  const clip = rig.clips[name];
  assert.ok(clip, `${label}: its hanging clip ${name} is missing`);
  const node = (n) => rig.skin.nodes.findIndex((x) => x.name === n);
  const at = (world, n) => world.get(node(n)).slice(12, 15);
  const frames = Math.round(clipLength(clip) * FPS);
  const first = poseAt(rig, clip, 0);
  const start = ["LeftHand", "RightHand", "Hips"].map((n) => at(first, n));
  const shoulders = Math.abs(at(first, "LeftArm")[0] - at(first, "RightArm")[0]);
  for (let f = 1; f <= frames; f++) {
    const world = poseAt(rig, clip, f);
    ["LeftHand", "RightHand", "Hips"].forEach((n, k) => {
      const moved = Math.hypot(...at(world, n).map((v, i) => v - start[k][i]));
      assert.ok(
        moved < 0.002,
        `${label} / ${name}: ${n} moves ${(moved * 100).toFixed(1)} cm at frame ${f}: the game hangs him by still hands`,
      );
    });
  }
  const [left, right] = start;
  const head = at(first, "Head")[1];
  assert.ok(
    left[1] > head && right[1] > head,
    `${label} / ${name}: the hands (${(left[1] * 100).toFixed(0)}, ${(right[1] * 100).toFixed(0)} cm) are not over the head (${(head * 100).toFixed(0)} cm)`,
  );
  assert.ok(Math.abs(left[1] - right[1]) < 0.03, `${label} / ${name}: the hands are not level on the bar`);
  const apart = Math.abs(left[0] - right[0]);
  assert.ok(
    apart > 0.75 * shoulders && apart < 2 * shoulders,
    `${label} / ${name}: the hands are ${(apart * 100).toFixed(0)} cm apart, the shoulders ${(shoulders * 100).toFixed(0)} cm`,
  );
}

// The Lazy River's tube clips (17 October 2026; "clips": {"TubeFloat": {"tube": true}}): TubeFloat sits back in the ring, the
// hips well down (between a third and three quarters of their own height under standing) and nothing under the floor (the game
// puts the floor at the bottom of the ring); TubeBoard starts standing on the floor and
// ends where TubeFloat begins, the hips within a centimetre of it.
function ridesATube(rig, label, name, flags) {
  const clip = rig.clips[name];
  assert.ok(clip, `${label}: its tube clip ${name} is missing`);
  const hips = rig.bones.Hips.world[13];
  const node = rig.skin.nodes.findIndex((x) => x.name === "Hips");
  const hipsAt = (c, f) => poseAt(rig, c, f).get(node)[13];
  if (name === "TubeFloat") {
    const frames = Math.round(clipLength(clip) * FPS);
    for (let f = 0; f <= frames; f += 8) {
      const drop = hips - hipsAt(clip, f);
      assert.ok(
        drop > hips / 3 && drop < hips * 0.75,
        `${label} / TubeFloat: the hips are ${(drop * 100).toFixed(0)} cm down at frame ${f}: not sitting in the ring`,
      );
    }
    const low = Math.min(...lowestPoints(rig, clip)) + (flags.sink ?? 0);
    assert.ok(
      low > -GROUND_CM / 100,
      `${label} / TubeFloat: the lowest point is ${(-low * 100).toFixed(1)} cm under the floor: the body goes through the ring`,
    );
  } else {
    const lows = lowestPoints(rig, clip, true);
    assert.ok(
      Math.abs(lows[0]) < GROUND_CM / 100,
      `${label} / TubeBoard: it starts ${Math.abs(lows[0] * 100).toFixed(1)} cm ${lows[0] < 0 ? "under" : "above"} the floor`,
    );
    const float = rig.clips.TubeFloat;
    const end = Math.round(clipLength(clip) * FPS);
    assert.ok(
      float && Math.abs(hipsAt(clip, end) - hipsAt(float, 0)) < 0.01,
      `${label} / TubeBoard: it does not end where TubeFloat begins`,
    );
  }
}

// A clip that ends in the water (the cannonball) is made on the deck, 0.25 m above the water: the body stands on the floor,
// jumps (the hips up by more than a quarter of their own height), tucks its legs up (the knees come above the hips'
// own level less a third of their height), falls like a body in the air (the hips' acceleration is gravity's, 9.8 m/s^2, to
// within a quarter) and goes into the water, its lowest part ending well under the surface.
const GRAVITY = 9.8;
function dropsIntoTheWater(rig, label, name, water) {
  const clip = rig.clips[name];
  if (!clip) return;
  const hips = rig.bones.Hips.world[13];
  const node = (n) => rig.skin.nodes.findIndex((x) => x.name === n);
  const frames = Math.round(clipLength(clip) * FPS);
  const rows = [];
  for (let f = 0; f <= frames; f++) {
    const world = poseAt(rig, clip, f);
    rows.push({ hips: world.get(node("Hips"))[13], knee: world.get(node("LeftLeg"))[13] });
  }
  const lows = lowestPoints(rig, clip, true);
  assert.ok(
    Math.abs(lows[0]) < GROUND_CM / 100,
    `${label} / ${name}: it starts ${Math.abs(lows[0] * 100).toFixed(1)} cm ${lows[0] < 0 ? "under" : "above"} the floor`,
  );
  const jump = Math.max(...rows.map((r) => r.hips)) - rows[0].hips;
  assert.ok(
    jump > 0.25 * hips,
    `${label} / ${name}: the hips rise only ${(jump * 100).toFixed(0)} cm, not a jump`,
  );
  const top = rows.findIndex((r) => r.hips === Math.max(...rows.map((x) => x.hips)));
  assert.ok(
    rows[top].knee - rows[top].hips > -0.3 * hips,
    `${label} / ${name}: at the top of the jump the knee is ${((rows[top].hips - rows[top].knee) * 100).toFixed(0)} cm under the hips: the legs are not tucked`,
  );
  const end = lows.at(-1);
  assert.ok(
    end < water.level - 0.3,
    `${label} / ${name}: it ends ${((end - water.level) * 100).toFixed(0)} cm from the water's surface, not well under it`,
  );
  // from the top of the jump until the lowest part reaches the water the hips fall freely: a second difference of g per frame^2
  const gravity = GRAVITY / FPS ** 2;
  const reached = lows.findIndex((v, f) => f > top && v <= water.level);
  assert.ok(reached > top + 2, `${label} / ${name}: it never reaches the water after the top of the jump`);
  for (let f = top; f + 2 < reached; f++) {
    const a = rows[f].hips - 2 * rows[f + 1].hips + rows[f + 2].hips; // negative: falling faster
    assert.ok(
      Math.abs(-a - gravity) < 0.25 * gravity,
      `${label} / ${name}: frame ${f + 1} the hips accelerate ${(-a * FPS ** 2).toFixed(1)} m/s^2 downward, not gravity's ${GRAVITY}`,
    );
  }
  // and the water takes the speed: within four frames of reaching it the hips fall at under 70% of the speed they arrived with
  const speed = (f) => rows[f - 1].hips - rows[f].hips; // metres per frame, downward
  assert.ok(
    reached + 4 <= frames && speed(reached + 4) < 0.7 * speed(reached - 1),
    `${label} / ${name}: the hips are not slowed by the water (${(speed(reached - 1) * FPS).toFixed(1)} m/s on arriving, ${(speed(Math.min(frames, reached + 4)) * FPS).toFixed(1)} m/s four frames later)`,
  );
}

// The belly bones of a character's own move in the clips that make a belly bounce (a walk, a run): by more than two
// centimetres, in the file's own units (centimetres), on some axis.
function bellyBounces(rig, label, bones, clips) {
  for (const name of clips) {
    const clip = rig.clips[name];
    if (!clip) continue;
    for (const bone of bones) {
      const track = clip[`${bone}.translation`];
      assert.ok(track, `${label} / ${name}: the belly bone ${bone} has no position keys`);
      const range = [0, 1, 2].map((k) => {
        const values = Array.from({ length: track.times.length }, (_, i) => track.values[i * 3 + k]);
        return Math.max(...values) - Math.min(...values);
      });
      if (bone === "BellyLower")
        assert.ok(
          Math.max(...range) > 1,
          `${label} / ${name}: ${bone} moves only ${Math.max(...range).toFixed(2)} cm: the belly does not bounce`,
        );
    }
  }
}

// The skin's bones by name: parent, rest rotation, rest matrix in the scene and inverse bind matrix.
function readRig(file) {
  const glb = readGlb(file);
  const nodes = glb.json.nodes;
  const parent = new Map();
  nodes.forEach((node, i) => (node.children || []).forEach((child) => parent.set(child, i)));
  const local = (node) => node.matrix || compose(node.translation, node.rotation, node.scale);
  const world = (i) => {
    let m = local(nodes[i]);
    for (let p = parent.get(i); p !== undefined; p = parent.get(p)) m = multiply(local(nodes[p]), m);
    return m;
  };
  assert.ok(glb.json.skins?.length, `${file} has no skin`);
  const skin = glb.json.skins[0];
  const inverseBind = accessor(glb, skin.inverseBindMatrices).values;
  const bones = {};
  // Coach Waters' face (tools/blender/coach_face.py): the bones under `Face` are his alone and no clip keys them, so they
  // are kept apart from the skeleton the other characters share (`faceBones`).
  const faceBones = {};
  const inFace = (node) => {
    for (let n = node; n !== undefined; n = parent.get(n)) if (nodes[n].name === "Face") return true;
    return false;
  };
  skin.joints.forEach((node, k) => {
    const name = nodes[node].name;
    assert.ok(!(name in bones) && !(name in faceBones), `${file}: two bones are called ${name}`);
    (inFace(node) ? faceBones : bones)[name] = {
      index: k,
      parent: parent.has(node) ? nodes[parent.get(node)].name : null,
      rotation: nodes[node].rotation || [0, 0, 0, 1],
      translation: nodes[node].translation || [0, 0, 0],
      world: world(node),
      inverseBind: Array.from(inverseBind.subarray(k * 16, k * 16 + 16)),
    };
  });
  const meshNode = nodes.find((n) => n.skin !== undefined && n.mesh !== undefined);
  assert.ok(meshNode, `${file} has no skinned mesh`);
  let rootNode = skin.joints[0];
  while (parent.has(rootNode)) rootNode = parent.get(rootNode);
  const root = nodes[rootNode];
  const primitive = glb.json.meshes[meshNode.mesh].primitives[0];
  const position = accessor(glb, primitive.attributes.POSITION);
  const joints = accessor(glb, primitive.attributes.JOINTS_0).values;
  const weights = accessor(glb, primitive.attributes.WEIGHTS_0).values;
  // How much of the mesh each bone carries, and how far every vertex's weights are from adding up to one.
  const carried = Object.fromEntries(Object.keys(bones).map((name) => [name, 0]));
  const names = skin.joints.map((node) => nodes[node].name);
  let worstSum = 0;
  for (let v = 0; v < position.count; v++) {
    let sum = 0;
    for (let c = 0; c < 4; c++) {
      carried[names[joints[v * 4 + c]]] += weights[v * 4 + c];
      sum += weights[v * 4 + c];
    }
    worstSum = Math.max(worstSum, Math.abs(sum - 1));
  }
  // What lowestPoints needs: the nodes the bones hang from, from the roots down, and the skin's matrices and vertices.
  const needed = new Set();
  for (const joint of skin.joints) for (let n = joint; n !== undefined; n = parent.get(n)) needed.add(n);
  const depth = (n) => {
    let d = 0;
    for (let p = parent.get(n); p !== undefined; p = parent.get(p)) d++;
    return d;
  };
  return {
    bones,
    faceBones,
    primitives: glb.json.meshes[meshNode.mesh].primitives.length,
    root: {
      scale: root.scale || [1, 1, 1],
      rotation: root.rotation || [0, 0, 0, 1],
      translation: root.translation || [0, 0, 0],
    },
    box: { min: position.min, max: position.max },
    clips: readClips(glb),
    skin: {
      nodes,
      parent,
      order: [...needed].sort((a, b) => depth(a) - depth(b)),
      jointNodes: skin.joints,
      inverseBind,
      positions: position.values,
      joints,
      weights,
    },
    carried,
    worstSum,
    vertices: position.count,
  };
}

// Coach Waters' face: its bones are all there, each one's frame at rest is the model's own (no turn, no scale: the game
// moves them in metres along the model's axes, coach-face.mjs), its bind pose agrees with it, and the face's own mesh (the
// second primitive) hangs from those bones only.
const FACE_BONES = ["Face", "Stache", "StacheL", "StacheR"].concat(
  ...["L", "R"].map((s) => ["Eye", "Lid", "LidLow", "Look", "Pupil", "BrowIn", "BrowOut"].map((b) => b + s)),
);
function hasAFace(rig, label, file) {
  assert.deepEqual(Object.keys(rig.faceBones).sort(), [...FACE_BONES].sort(), `${label}: the face's bones`);
  for (const [name, bone] of Object.entries(rig.faceBones)) {
    const w = bone.world;
    for (const [i, want] of [
      [0, 1],
      [5, 1],
      [10, 1],
      [1, 0],
      [2, 0],
      [4, 0],
      [6, 0],
      [8, 0],
      [9, 0],
    ])
      assert.ok(Math.abs(w[i] - want) < 1e-4, `${label}: ${name}'s frame at rest is not the model's own`);
    const bind = multiply(bone.inverseBind, w);
    for (let i = 0; i < 16; i++)
      assert.ok(Math.abs(bind[i] - (i % 5 === 0 ? 1 : 0)) < BIND_ERROR, `${label}: ${name}'s bind matrix`);
  }
  assert.equal(rig.primitives, 2, `${label}: the body and the face's own mesh`);
  const glb = readGlb(file);
  const prim = glb.json.meshes.find((m) => m.primitives.length === 2).primitives[1];
  assert.equal(glb.json.materials[prim.material].name, "CoachFace", `${label}: the face's material`);
  const joints = accessor(glb, prim.attributes.JOINTS_0).values;
  const weights = accessor(glb, prim.attributes.WEIGHTS_0).values;
  const faceIndex = new Set(Object.values(rig.faceBones).map((b) => b.index));
  for (let i = 0; i < joints.length; i++)
    if (weights[i] > 0)
      assert.ok(faceIndex.has(joints[i]), `${label}: a vertex of the face hangs from a body bone`);
}

const manifest = JSON.parse(readFileSync(`${dir}/characters.json`, "utf8"));
const byId = new Map(manifest.characters.map((c) => [c.id, c]));
const templates = new Map();
let rigged = 0;
let retargeted = 0;
for (const character of manifest.characters) {
  if (!character.skeleton) continue;
  const source = byId.get(character.skeleton);
  assert.ok(
    source,
    `${character.name}: the skeleton "${character.skeleton}" is not a character in characters.json`,
  );
  if (!templates.has(source.id)) {
    templates.set(source.id, readRig(resolve(dir, source.file)));
    standsOnTheFloor(templates.get(source.id), source.name, source.clips);
    for (const [name, flags] of Object.entries(source.clips || {}))
      if (flags.hang) hangsByTheHands(templates.get(source.id), source.name, name);
    hopsWithHandsUp(templates.get(source.id), source.name);
    crawlsLikeAFreestyler(templates.get(source.id), source.name);
    holdsTheRingAhead(templates.get(source.id), source.name);
    if (source.id === "coach-panic")
      hasAFace(templates.get(source.id), source.name, resolve(dir, source.file));
  }
  const template = templates.get(source.id);
  const rig = readRig(resolve(dir, character.file));
  const label = `${character.name} (on ${source.name}'s skeleton)`;
  const extra = character.extraBones || {}; // bones of its own, on top of the template's: name -> the bone it hangs from
  standsOnTheFloor(rig, label, character.clips);
  // (the co-op coaches, 22 October 2026, have the Coach's face: coach_face.py)
  if (character.face) hasAFace(rig, label, resolve(dir, character.file));
  hopsWithHandsUp(rig, label);
  crawlsLikeAFreestyler(rig, label);
  for (const [name, flags] of Object.entries(character.clips || {}))
    if (flags.water) dropsIntoTheWater(rig, label, name, flags.water);
    else if (flags.tube) ridesATube(rig, label, name, flags.tube);
    else if (flags.hang) hangsByTheHands(rig, label, name);
  if (Object.keys(extra).length) bellyBounces(rig, label, Object.keys(extra), ["Walk", "Run"]);

  // The bones: the same names, in the same hierarchy, at the same rest rotations, under a root with the same scale.
  assert.deepEqual(
    Object.keys(rig.bones).sort(),
    [...Object.keys(template.bones), ...Object.keys(extra)].sort(),
    `${label}: different bones`,
  );
  assert.deepEqual(rig.root.scale, template.root.scale, `${label}: the armature's scale differs`);
  assert.ok(
    degrees(rig.root.rotation, template.root.rotation) < REST_DEG,
    `${label}: the armature is turned differently`,
  );
  const height = rig.box.max[1] - rig.box.min[1];
  const templateHeight = template.box.max[1] - template.box.min[1];
  for (const [name, bone] of Object.entries(rig.bones)) {
    const base = template.bones[name] || {
      parent: extra[name], // a bone of its own: it only has to hang from the bone the manifest names
      rotation: bone.rotation,
      world: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, (bone.world[13] * templateHeight) / height, 0, 1],
    };
    assert.equal(bone.parent, base.parent, `${label}: ${name} hangs from ${bone.parent}, not ${base.parent}`);
    const turn = degrees(bone.rotation, base.rotation);
    assert.ok(
      turn < REST_DEG,
      `${label}: ${name} rests ${turn.toFixed(2)}° away from the template, so its clips would twist it`,
    );

    // The bind pose agrees with the bones, and the bones are inside the body, on the right side, at believable heights.
    const bind = multiply(bone.inverseBind, bone.world);
    for (let i = 0; i < 16; i++)
      assert.ok(
        Math.abs(bind[i] - (i % 5 === 0 ? 1 : 0)) < BIND_ERROR,
        `${label}: ${name}'s bind matrix does not match its rest pose`,
      );
    const at = [bone.world[12], bone.world[13], bone.world[14]];
    for (let axis = 0; axis < 3; axis++) {
      const margin = name === "headfront" && axis === 2 ? FRONT_MARKER_MARGIN : MARGIN;
      assert.ok(
        at[axis] > rig.box.min[axis] - margin && at[axis] < rig.box.max[axis] + margin,
        `${label}: ${name} is outside the mesh (axis ${"xyz"[axis]}: ${at[axis].toFixed(3)})`,
      );
    }
    const shift = Math.abs(at[1] / height - base.world[13] / templateHeight);
    assert.ok(
      shift < HEIGHT_SHIFT,
      `${label}: ${name} is ${(shift * 100).toFixed(0)}% of the height from where the template has it`,
    );
    if (name.startsWith("Left")) assert.ok(at[0] > 0, `${label}: ${name} is not on the left (+X) side`);
    if (name.startsWith("Right")) assert.ok(at[0] < 0, `${label}: ${name} is not on the right (-X) side`);
  }

  // The skin: every vertex's four weights add up to one, and the same bones as in the template carry nothing.
  assert.ok(rig.worstSum < 1e-2, `${label}: a vertex's weights add up to ${(1 + rig.worstSum).toFixed(3)}`);
  for (const [name, total] of Object.entries(rig.carried)) {
    const expected = name in extra || template.carried[name] > 1e-6;
    assert.equal(
      total > 1e-6,
      expected,
      `${label}: ${name} ${expected ? "carries no weight" : "should carry no weight"}`,
    );
    if (expected)
      assert.ok(
        total > 1,
        `${label}: ${name} barely moves the mesh (${total.toFixed(2)} of ${rig.vertices} vertices)`,
      );
  }

  // The clips it got from the template: the same length, every bone's rotation the template's at every frame, the root's
  // travel the template's times one factor plus a lift straight up (each body stands on the floor in its own way), every
  // other bone at its own rest offset (not the template's), no scaling.
  const rootName = Object.keys(template.bones).find(
    (name) => !(template.bones[name].parent in template.bones),
  );
  for (const name of character.retargeted || []) {
    const clip = rig.clips[name];
    const base = template.clips[name];
    assert.ok(base, `${label}: ${source.name} has no clip ${name} to retarget`);
    assert.ok(clip, `${label}: the clip ${name} is missing`);
    assert.ok(Math.abs(clipLength(clip) - clipLength(base)) < 1e-3, `${label} / ${name}: a different length`);
    const frames = Array.from({ length: Math.round(clipLength(base) * FPS) + 1 }, (_, f) => f / FPS);
    const pairs = []; // the template's root travel from its rest position, and the character's from its own, per frame
    for (const [track, keys] of Object.entries(base)) {
      const [bone, path] = [track.slice(0, track.lastIndexOf(".")), track.slice(track.lastIndexOf(".") + 1)];
      const mine = clip[track];
      assert.ok(mine, `${label} / ${name}: no ${path} track for ${bone}`);
      if (path === "rotation") {
        const worst = Math.max(...frames.map((t) => degrees(sample(keys, t), sample(mine, t))));
        const allowed = character.adjusted?.[bone] ?? CLIP_DEG; // a bone turned on purpose (clear_limbs.py) has its limit
        assert.ok(
          worst < allowed,
          `${label} / ${name}: ${bone} turns ${worst.toFixed(2)}° differently from the template's${allowed > CLIP_DEG ? ` (the manifest allows ${allowed}°)` : ""}`,
        );
      } else if (path === "scale") {
        assert.ok(
          mine.values.every((v) => Math.abs(v - 1) < 1e-3),
          `${label} / ${name}: ${bone} is scaled`,
        );
      } else if (bone === rootName) {
        const from = template.bones[bone].translation;
        const to = rig.bones[bone].translation;
        for (const t of frames)
          pairs.push([sample(keys, t).map((v, k) => v - from[k]), sample(mine, t).map((v, k) => v - to[k])]);
      } else {
        const rest = rig.bones[bone].translation;
        assert.ok(
          Array.from(mine.values).every((v, k) => Math.abs(v - rest[k % 3]) < CLIP_CM),
          `${label} / ${name}: ${bone} is not at its own rest offset`,
        );
      }
    }
    // Where the template's root moves, this one's moves the same way, scaled; where it stays, this one stays. Fitted
    // as factor * template + lift, so a constant lift (and only that) is allowed, and it must point straight up.
    const mean = (k, side) => pairs.reduce((sum, pair) => sum + pair[side][k], 0) / pairs.length;
    const centre = [0, 1, 2].map((k) => [mean(k, 0), mean(k, 1)]);
    let cross = 0;
    let spread = 0;
    for (const [a, b] of pairs)
      for (let k = 0; k < 3; k++) {
        cross += (a[k] - centre[k][0]) * (b[k] - centre[k][1]);
        spread += (a[k] - centre[k][0]) ** 2;
      }
    const factor = spread > 1 ? cross / spread : 0;
    const lift = centre.map(([a, b]) => b - factor * a);
    if (spread > 1)
      assert.ok(
        factor > TRAVEL_RANGE[0] && factor < TRAVEL_RANGE[1],
        `${label} / ${name}: ${rootName} travels ${factor.toFixed(2)} times as far as the template's`,
      );
    for (const [a, b] of pairs)
      for (let k = 0; k < 3; k++)
        assert.ok(
          Math.abs(b[k] - factor * a[k] - lift[k]) < CLIP_CM,
          `${label} / ${name}: ${rootName} does not move like the template's times ${factor.toFixed(2)}`,
        );
    if (pairs.length)
      assert.ok(
        Math.abs(lift[0]) < CLIP_CM && Math.abs(lift[2]) < CLIP_CM && Math.abs(lift[1]) < LIFT_MAX_CM,
        `${label} / ${name}: ${rootName} is shifted by (${lift.map((v) => v.toFixed(2)).join(", ")}) cm, more than a lift straight up`,
      );
    retargeted++;
  }
  // Clips the character has of its own, made for its body (tools/blender/character_clips.py): present and, like every clip,
  // standing on the floor (checked above), or, for one that ends in the water, jumping into it (dropsIntoTheWater).
  for (const name of character.own || [])
    assert.ok(rig.clips[name], `${label}: its own clip ${name} is missing`);
  rigged++;
}
assert.ok(rigged > 0, "characters.json lists at least one character on another character's skeleton");
assert.ok(retargeted > 0, "characters.json lists at least one retargeted clip");

console.log(
  `Rig checks passed: ${rigged} character(s) share the template's ${templates.size ? Object.keys([...templates.values()][0].bones).length : 0} bones (names, hierarchy, rest rotations), with a consistent bind pose and skin weights that add up to one, and ${retargeted} retargeted clip(s) that move every bone as the template's do (bar the arms and knees a manifest adjusts). Every clip, the template's too, stands on the floor; one that ends in the water starts on it and falls into the water like a body, and one that hangs by the hands keeps them still over the head.`,
);
