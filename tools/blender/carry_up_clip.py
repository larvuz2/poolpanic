"""Give a coach the CarryUp clip: both arms raised over the head, holding up what he carries (29 November 2026, the creator:
"let's duplicate the size of the objects the coaches grab so they are clearly visible… they grab it with both arms straight up
and item is above head… add this rigged animations of uppering both arms with object"):
    python3 tools/blender/carry_up_clip.py in.glb out.glb [--debug]
(plain Python with numpy, no Blender; posing.py solves the arms, skinpose.py reads the file). Safe on a file with a face: the
clip is IdleScan's own tracks (every bone, the face's too, as that clip keys them) with only the eight arm bones' rotations
replaced, so nothing else in the file changes and the feet stand where IdleScan's do (on the floor, ground_clips.py's work kept).

The arms: the collar bones shrugged up, each upper arm and forearm by two-bone IK so the wrist is above the shoulder, out to the
side by as much as clears the head (a coach's head is wider than his shoulders: measured on the body at rest, the afro's
too), nearly straight, the elbow out. In the chest bone's own frame, so in the game the raised arms sway with the body of
whatever clip plays under them. The game plays it as a layer on the arms only (scene/coach-model.mjs `lift`): the legs keep
running, walking or standing, the arms go up, and the item, twice its size, sits above the head between the hands. The file
plays it whole too (the Anim Bench): standing, scanning about, the arms up.

`--debug` prints where the hands end up (metres, the model's own frame) against the top of the head."""
import json
import math
import os
import struct
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skinpose  # noqa: E402
from posing import Posing  # noqa: E402
from skinpose import Rig, matrix_quat  # noqa: E402

CLIP = "CarryUp"
BASE = "IdleScan"
ARMS = [s + n for s in ("Left", "Right") for n in ("Shoulder", "Arm", "ForeArm", "Hand")]
SHRUG = 22.0  # degrees the collar bones turn up
STRAIGHT = 0.96  # the wrist this share of the arm's reach from the shoulder: nearly straight, the elbow just soft
CLEAR = 0.07  # metres the wrist stays outside the widest part of the head
FORWARD = 0.02  # metres in front of the shoulder (a hair, so the hands are not behind the head)
POLE = (1.0, 0.0, -0.35)  # the elbow points out to the side and a little back
TWIST = -40.0  # degrees the forearm turns so the palms face in, toward the item


def head_half_width(rig):
    """Half the widest of the head (the cap, the afro) at rest: the vertices in the top 0.32 m of the body."""
    world = rig.world_matrices(rig.local(None, 0.0))
    verts = rig.skin(rig.skin_matrices(world))
    top = verts[:, 1].max()
    head = verts[verts[:, 1] > top - 0.32]
    return float(max(-head[:, 0].min(), head[:, 0].max())), float(top)


def arm_quats(rig, debug=False):
    """The eight arm bones' local rotations for the raised pose, from the rest pose (the chest at rest)."""
    pose = Posing(rig)
    pose.reset()
    pose.shoulders(up=SHRUG)
    half, top = head_half_width(rig)
    hands = {}
    for side in ("Left", "Right"):
        reach = (pose.length[side + "ForeArm"] + pose.length[side + "Hand"]) * STRAIGHT
        shoulder = pose.position(side + "Arm")
        out = max(0.05, half + CLEAR - abs(float(shoulder[0])))
        up = math.sqrt(max(0.0, reach * reach - out * out - FORWARD * FORWARD))
        _, wrist = pose.arm(side, (out, up, FORWARD), POLE, frame_of="Spine", twist=TWIST)
        hands[side] = wrist
    pose.settle()
    quats = {}
    for name in ARMS:
        parent = pose.parent[name]
        q = matrix_quat(pose.R0[parent].T @ pose.W[parent].T @ pose.W[name] @ pose.R0[name])
        quats[rig.by_name[name]] = np.asarray(q, dtype=float)
    if debug:
        for side, w in hands.items():
            print(f"  {side} wrist at x {w[0]:+.3f} y {w[1]:.3f} z {w[2]:+.3f} (head top {top:.3f}, head half-width {half:.3f})")
    return quats


def add_clip(rig, dst, quats):
    """Write the file with CarryUp: IdleScan's channels (the same samplers' keys, not copied), the arm bones' rotations
    replaced by constant tracks."""
    doc = json.loads(json.dumps(rig.doc))
    binary = bytearray(rig.binary)
    base = next((a for a in doc.get("animations", []) if a["name"] == BASE), None)
    if base is None:
        raise SystemExit(f"{rig.path}: no {BASE} clip to raise the arms over")
    length = rig.length(BASE)

    def add(values, kind, bounds=False):
        n = {"SCALAR": 1, "VEC4": 4}[kind]
        binary.extend(b"\0" * (-len(binary) % 4))
        offset = len(binary)
        for v in values:
            binary.extend(struct.pack(f"<{n}f", *np.atleast_1d(v).astype(float)))
        doc["bufferViews"].append({"buffer": 0, "byteOffset": offset, "byteLength": len(values) * n * 4})
        acc = {"bufferView": len(doc["bufferViews"]) - 1, "componentType": 5126, "count": len(values), "type": kind}
        if bounds:
            arr = np.array(values, dtype=float).reshape(len(values), n)
            acc["min"], acc["max"] = [float(x) for x in arr.min(axis=0)], [float(x) for x in arr.max(axis=0)]
        doc["accessors"].append(acc)
        return len(doc["accessors"]) - 1

    ends = add([[0.0], [length]], "SCALAR", bounds=True)
    samplers, channels = [], []
    for channel in base["channels"]:
        node, path = channel["target"]["node"], channel["target"]["path"]
        if path == "rotation" and node in quats:
            continue
        samplers.append(dict(base["samplers"][channel["sampler"]]))
        channels.append({"sampler": len(samplers) - 1, "target": {"node": node, "path": path}})
    for node, q in quats.items():
        samplers.append({"input": ends, "interpolation": "LINEAR", "output": add([q, q], "VEC4")})
        channels.append({"sampler": len(samplers) - 1, "target": {"node": node, "path": "rotation"}})
    doc["animations"] = [a for a in doc["animations"] if a["name"] != CLIP]
    doc["animations"].append({"name": CLIP, "channels": channels, "samplers": samplers})
    doc["animations"].sort(key=lambda a: a["name"])
    doc["buffers"][0]["byteLength"] = len(binary)
    text = json.dumps(doc, separators=(",", ":")).encode("utf-8")
    text += b" " * (-len(text) % 4)
    binary.extend(b"\0" * (-len(binary) % 4))
    with open(dst, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(text) + 8 + len(binary)))
        f.write(struct.pack("<II", len(text), skinpose.CHUNK_JSON) + text)
        f.write(struct.pack("<II", len(binary), skinpose.CHUNK_BIN) + bytes(binary))


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) != 2:
        raise SystemExit(__doc__)
    src, dst = args
    rig = Rig(src)
    for name in ARMS:
        if name not in rig.by_name:
            raise SystemExit(f"{src}: no bone {name}")
    print(f"{os.path.basename(src)}: {CLIP} over {BASE}")
    quats = arm_quats(rig, debug="--debug" in sys.argv)
    add_clip(rig, dst, quats)
    print(f"  wrote {dst}")


if __name__ == "__main__":
    main()
