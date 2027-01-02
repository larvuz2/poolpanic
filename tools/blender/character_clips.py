"""Add a character's own clips (what the person does while waiting to be assigned to a lane) to a rigged humanoid:
    tools/blender/run.sh tools/blender/character_clips.py -- in.glb out.glb --character marco [--only WaitWatch]
(`--character shared` is the clips every character gets, made on Coach Waters: Panic and Swim. transplant_clips.py then
moves them to the others. `--character coach` is the clip only Coach Waters has: SwimRing, swimming with the life ring.
`--character tube` is the Lazy River's: TubeFloat and TubeBoard, lying back in a tube and sitting into it. `--character dj`
is the Rooftop Pool's DJ: DJ, playing a set behind his booth, one bar at 120 BPM, made on his own body; `--character
bartender` its bartender's Shake, a cocktail shaken and poured behind the bar, 2 s.)
The clips of the file stay, the new ones are added under their own names, and each one loops (its last frame is its
first again). The legs stay planted: the feet are held where they stand, and the knees bend to follow the hips. Every bone
is keyed in every frame, like the other clips, so switching clips never leaves a bone behind.

A clip is a list of keys per control, eased from one to the next (see CLIPS below). The body is posed from them in
the rig's own space: x to the character's left, y to the back, z up. Arms are placed by where the wrist goes and which way
the elbow points (two-bone IK), so the same pose fits a tall swimmer and a child:
    "armL" / "armR"   {"space": "chest", "tgt": (x, y, z), "pole": (x, y, z), "twist": degrees}
                      chest: the wrist in fractions of the arm's reach from its shoulder, x out from the body, y back, z up;
                      head:  the wrist in fractions of the head's half sizes from its centre (a hand at the goggles).
                      "hang" is the relaxed arm of the idle clips. "level": 0..1 lays the hand flat, palm down (on a desk),
                      instead of straight along the forearm (0 by default); "turn" then turns it about the vertical, degrees.
    "hips"            metres the hips move (x, y, z), "hips_turn" / "spine" / "head": (yaw, pitch, roll) degrees
                      (yaw + turns left, pitch + looks down, roll + tips the head to its left)
    "look"            0..1: how much the head looks at the left wrist ("look_wrist": "L"/"R") rather than where "head" points
    "shrug"           0..1: shoulders up
    "breath"          how much the body breathes (the hips and spine rise a few millimetres every "breath_frames"); 1 by default
    "footL" / "footR" (forward, out, lift) metres the foot goes from where it stands (a tap lifts it a little)
    "fingers", "palm" (on an arm's place) lay the hand along `fingers` with the palm toward `palm`; space "body" is metres
    "pointL" / "pointR" one foot's own "point"
    "point"           degrees the toes point down (a hanging body's feet), 0 by default"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import common  # noqa: E402
from mathutils import Matrix, Quaternion, Vector  # noqa: E402

BREATH = 48  # frames per breath (2 s at 24 fps)
HANG = math.radians(8.0)
FORE_HANG = math.radians(4.0)
BEND = math.radians(14.0)

# ---- the clips --------------------------------------------------------------------------------------------------------
# Keys are (frame, value). Frames run 0 to `frames`; the last key of each control should equal its first so the clip loops.
HANGING = "hang"


def panic_clip():
    """Panic: jumping on the spot without a pause, arms thrown up and flapping, head tipped back and shaking. Two hops make
    the loop (1 s at 24 fps, 0.5 s a hop), the second a mirror of the first, so the swimmer twists and kicks one way and then
    the other. A hop is the real thing: the feet leave the floor for most of it (the hips follow a parabola and the feet rise
    with them, a little more, so the knees bend in the air) and the hips sink into the knees on landing. The legs are
    straight only when standing, so a bent knee is a foot closer to the hips: on the floor the hips go down, in the air the
    foot comes up. The numbers are in metres on the Coach (hips 0.82 m, legs 0.63 m) and become a child's or a giant's
    through transplant_clips.py's scale."""
    hop, frames = 12, 24
    height = 0.22  # how high the hips rise above standing
    depth = 0.085  # how much shorter the legs are at the bottom of a landing
    tuck = 0.09  # ... and at the top of a hop
    base = 0.015  # ... and at the moment of landing and of take-off (the knees are never locked, and a knee that goes
    # from straight to bent in one frame would pop)
    contact = 0.32  # the share of a hop spent on the floor
    tau = 2 * math.pi

    def flight(p):
        """None on the floor, else 0 to 1 through the air (the share of the flight)."""
        return None if p < contact else (p - contact) / (1 - contact)

    def shorter(p, more=1.0):
        """How much shorter the legs are than standing, in metres."""
        q = flight(p)
        if q is None:
            return base + (depth - base) * math.sin(math.pi * p / contact)
        return base + (tuck * more - base) * math.sin(math.pi * q)

    def hips_z(p):
        q = flight(p)
        if q is None:
            return -shorter(p)
        return -base + (height + base) * 4 * q * (1 - q)

    def foot(side, f):
        p = (f % hop) / hop
        mirror = 1.0 if (f % frames) < hop else -1.0  # which hop of the two this is
        q = flight(p)
        if q is None:
            return (0.0, 0.03, 0.0)
        air = math.sin(math.pi * q)
        more = 1.0 + 0.4 * mirror * (1.0 if side == "L" else -1.0)  # one knee comes up higher, then the other
        return (-0.05 * air * more, 0.03 + 0.03 * air, hips_z(p) + shorter(p, more))  # the heels kick back, the feet part

    def arm(side, f):
        lag = 0.0 if side == "L" else 3.0  # frames: the right arm trails, so the two never flap together
        s = ((f - lag) % hop) / hop
        lift = 0.5 + 0.5 * math.cos(tau * (s - 0.66))  # highest just after the top of the hop, lowest as the body lands
        wave = 0.07 * math.sin(tau * (2 * s + (0.0 if side == "L" else 0.4)))  # the hands wave from side to side
        up, low = (0.18, 0.04, 0.97), (0.50, -0.06, 0.52)
        tgt = tuple(low[i] + (up[i] - low[i]) * lift for i in range(3))
        pole_up, pole_low = (0.9, 0.7, 0.0), (0.6, 0.3, -0.9)
        pole = tuple(pole_low[i] + (pole_up[i] - pole_low[i]) * lift for i in range(3))
        return {"space": "chest", "tgt": (tgt[0] + wave, tgt[1], tgt[2]), "pole": pole, "twist": 0}

    keys = {name: [] for name in ("hips", "hips_turn", "spine", "head", "shrug", "armL", "armR", "footL", "footR")}
    for f in range(frames + 1):
        p = (f % hop) / hop
        w = tau * (f % frames) / frames  # once round per two hops
        keys["hips"].append((f, (0.012 * math.sin(w), 0.0, hips_z(p))))
        keys["hips_turn"].append((f, (8 * math.sin(w), 0.0, 3 * math.sin(w + 1.0))))
        keys["spine"].append((f, (0.0, 7 * math.cos(tau * (p - 0.13)), 3 * math.sin(w))))
        keys["head"].append((f, (14 * math.sin(w + 1.2), -8 - 6 * math.cos(tau * (p - 0.63)), 7 * math.sin(w + 2.4))))
        keys["shrug"].append((f, 0.35 + 0.3 * math.cos(tau * (p - 0.7))))
        keys["armL"].append((f, arm("L", f)))
        keys["armR"].append((f, arm("R", f)))
        keys["footL"].append((f, foot("L", f)))
        keys["footR"].append((f, foot("R", f)))
    return {"frames": frames, "breath_frames": 12, **keys}


def swim_clip():
    """Swim: the freestyle crawl. It is made standing, as every clip is: the game lays the swimmer on its front (the head
    leads, the belly is down), so what the body does about its own long axis is what a swimmer does about the water. One
    stroke cycle is 24 frames (1 s at 24 fps; the game plays it faster or slower with the swimmer's speed) and both arms
    make it:
      - an arm is a windmill about the shoulder. In the water that is the pull, the hand deep under the chest with the elbow
        bent and high, and then the recovery, the hand skimming the surface close to the body while the elbow leads out to
        the side, and the hand reaching forward to enter ahead of the head. The other arm is half a cycle behind;
      - the body rolls about its long axis toward the pulling arm (the shoulders first, the hips a little after);
      - the head stays still in the water, which means turning against the roll, and once a cycle turns out to the side of
        the recovering arm to breathe;
      - the legs flutter in a six-beat kick (three kicks a leg to each cycle), straight, with a little bend."""
    frames = 24
    tau = 2 * math.pi
    bend = 0.035  # metres: how much shorter a leg is at its most bent
    kick = 0.13  # metres: how far a foot goes forward and back of where it hangs

    def smooth(u):
        u = max(0.0, min(1.0, u))
        return u * u * u * (u * (u * 6 - 15) + 10)

    def breath(f):
        """0 with the face in the water, 1 with it turned out to breathe (frames 2 to 10, to the right)."""
        return smooth((f - 1.5) / 3.0) * (1.0 - smooth((f - 8.0) / 3.0))

    def arm(side, f):
        """The hand goes round the shoulder once a cycle: overhead (alpha 0), down in front of the body (the pull: deep, the
        hand 0.55 of the reach below the chest, the elbow bent), by the thigh (alpha pi), and back up (the recovery: shallow,
        the hand skimming the water 0.15 below the shoulder and 0.4 out, so the elbow is what leads and sticks out)."""
        alpha = tau * f / frames + (0.0 if side == "L" else math.pi)
        s = math.sin(alpha)
        pull = s >= 0
        x = 0.12 + (0.12 if pull else 0.34) * s * s  # out from the body: the recovery swings wide
        y = -(0.55 if pull else 0.15) * abs(s)  # in front of the body (under it, in the water): the pull is deep
        z = 0.97 * math.cos(alpha)  # up the body (ahead of the head, in the water) and back down it
        return {"space": "chest", "tgt": (x, y, z), "pole": (0.7, 0.8, 0.0), "twist": 0}

    keys = {name: [] for name in ("hips_turn", "spine", "head", "armL", "armR", "footL", "footR")}
    for f in range(frames + 1):
        w = tau * (f % frames) / frames
        hips_yaw = -24 * math.sin(w)  # to the left (a negative turn is to the right) while the left arm pulls
        spine_yaw = -26 * math.sin(w + 0.35)  # the shoulders lead the hips
        keys["hips_turn"].append((f, (hips_yaw, 0.0, 0.0)))
        keys["spine"].append((f, (spine_yaw, 0.0, 0.0)))
        head_yaw = -0.8 * (hips_yaw + spine_yaw) - 62 * breath(f % frames)  # against the roll, and out to breathe
        keys["head"].append((f, (head_yaw, -18.0 - 6 * breath(f % frames), 3 * math.sin(w))))
        keys["armL"].append((f, arm("L", f)))
        keys["armR"].append((f, arm("R", f)))
        for side in ("L", "R"):
            theta = 3 * w + (0.0 if side == "L" else math.pi)
            keys["foot" + side].append((f, (kick * math.sin(theta), 0.0, bend * (0.5 + 0.5 * math.sin(theta + 0.8)))))
    return {"frames": frames, "breath": 0.0, **keys}  # (the hips stay where they are: no breathing on top)


def swim_ring_clip():
    """SwimRing: Coach Waters swimming with the life ring, which floats ahead of him and which he holds at the very front. Made
    standing, like every clip: the game lays him on his front, so "up the body" is ahead of him in the water. The arms are held
    straight up the body (a little bent, the hands a little apart, on the ring) and do not move at all: every key of both arms
    is the same. The body does not roll and the head looks ahead over the ring; only the legs kick, in the Swim's six-beat
    flutter (three kicks a leg to each cycle)."""
    frames = 24
    tau = 2 * math.pi
    bend = 0.035  # metres: how much shorter a leg is at its most bent
    kick = 0.13  # metres: how far a foot goes forward and back of where it hangs
    hold = {"space": "chest", "tgt": (0.10, -0.03, 0.99), "pole": (1.0, 0.25, 0.0), "twist": 0}
    keys = {name: [] for name in ("hips_turn", "spine", "head", "armL", "armR", "footL", "footR")}
    for f in range(frames + 1):
        w = tau * (f % frames) / frames
        keys["hips_turn"].append((f, (0.0, 0.0, 0.0)))
        keys["spine"].append((f, (0.0, 0.0, 0.0)))
        keys["head"].append((f, (0.0, -22.0, 0.0)))  # a negative pitch looks up: ahead, over the ring, when he lies on his front
        keys["armL"].append((f, hold))
        keys["armR"].append((f, hold))
        for side in ("L", "R"):
            theta = 3 * w + (0.0 if side == "L" else math.pi)
            keys["foot" + side].append((f, (kick * math.sin(theta), 0.0, bend * (0.5 + 0.5 * math.sin(theta + 0.8)))))
    return {"frames": frames, "breath": 0.0, **keys}  # (the hips stay where they are: no breathing on top)


def dance_clip(which):
    """The Aqua Disco's dances (16 October 2026): four beats at 120 BPM (48 frames at 24 fps, a beat every 12 frames), looped by
    the game in step with the music, so every dancer and the instructor move together. "right": the right arm punches up on
    every beat and comes back to the shoulder between beats, the left hand on the hip; "left" the mirror; "both": both arms
    punch up in a V. The body bounces on the beat (the knees give a little just after it), sways from side to side a beat at
    a time, the head nods on the beat and leans toward a raised arm, and the heels tap in turn. Made standing like every clip:
    in the water only the arms and shoulders show."""
    frames, beat = 48, 12
    top = {"space": "chest", "tgt": (0.20, -0.04, 0.96), "pole": (0.9, 0.6, 0.0), "twist": 0}
    top_wide = {"space": "chest", "tgt": (0.34, -0.06, 0.92), "pole": (0.9, 0.6, 0.0), "twist": 0}
    low = {"space": "chest", "tgt": (0.30, -0.20, 0.16), "pole": (0.8, 0.2, -1.0), "twist": 0}
    hip = {"space": "chest", "tgt": (0.06, 0.05, -0.72), "pole": (1.0, 0.5, 0.0), "twist": 0}

    def pump(up):
        keys = []
        for f in range(0, frames + 1, beat // 2):
            keys.append((f, up if (f // (beat // 2)) % 2 == 0 else low))
        return keys

    arms = {
        "right": {"armR": pump(top), "armL": [(0, hip), (frames, hip)]},
        "left": {"armL": pump(top), "armR": [(0, hip), (frames, hip)]},
        "both": {"armL": pump(top_wide), "armR": pump(top_wide)},
    }[which]
    lean = {"right": -1.0, "left": 1.0, "both": 0.0}[which]  # roll + tips to the character's left
    keys = {name: [] for name in ("hips", "hips_turn", "spine", "head", "footL", "footR")}
    for f in range(frames + 1):
        b = f // beat
        within = (f % beat) / beat
        side = 1.0 if b % 2 == 0 else -1.0
        dip = -0.03 * math.sin(math.pi * min(1.0, within / 0.5)) if within < 0.5 else 0.0
        sway = 0.025 * math.sin(math.pi * f / beat)  # one way on one beat, the other on the next
        keys["hips"].append((f, (sway, 0.0, dip)))
        keys["hips_turn"].append((f, (0.0, 0.0, 4.0 * math.sin(math.pi * f / beat))))
        keys["spine"].append((f, (0.0, 0.0, 6.0 * lean + 2.0 * math.sin(math.pi * f / beat))))
        nod = 7.0 * math.sin(math.pi * min(1.0, within / 0.4)) if within < 0.4 else 0.0
        keys["head"].append((f, (0.0, nod, 8.0 * lean)))
        lift = 0.035 * math.sin(math.pi * min(1.0, within / 0.5)) if within < 0.5 else 0.0
        keys["footL"].append((f, (0.0, 0.0, lift if side > 0 else 0.0)))
        keys["footR"].append((f, (0.0, 0.0, lift if side < 0 else 0.0)))
    return {"frames": frames, "breath": 0.0, **keys, **arms}


# ---- Senior Aqua Fit (16 October 2026) -----------------------------------------------------------------------------------
# The seniors' own clips, made on the Coach like the shared ones and moved to the four senior swimmers (transplant_clips.py):
# a hunched-over shuffle (StoopedWalk) and a stooped stand (StoopedIdle) in place of the upright Walk and IdleScan, sitting in a
# wheelchair (Sit), pushing its wheels (WheelPush) and getting up out of it (StandUp, one shot; the game plays it backwards to
# sit down again). Numbers in metres on the Coach (hips 0.82 m); a smaller body gets them scaled by its hip height.
STOOP = 38.0  # degrees the back is bent forward, walking and standing
SEAT = {"hips": (0.0, 0.17, -0.33), "feet": 0.15}  # sitting: the hips back and down, the feet forward of where they stand
SIT_HANDS = {"space": "chest", "tgt": (0.20, -0.42, -0.74), "pole": (0.7, 0.6, -0.3), "twist": 0}  # hands on the thighs


def stooped_walk_clip():
    """StoopedWalk: an old body's walk, bent forward at the back with the head lifted to see ahead, short shuffling steps that
    barely leave the floor, the knees soft, a little side-to-side rock from foot to foot and the arms hanging forward with a
    small swing. Two steps make the loop (28 frames at 24 fps, 1.17 s), slower than the upright Walk; the game plays it at the
    rate that keeps the feet from sliding."""
    frames = 28
    tau = 2 * math.pi
    stride = 0.22  # metres a foot goes forward and back of where it stands (feet planted at 0.75 m/s on the Coach)
    lift = 0.05  # a shuffle: the swinging foot barely clears the floor
    keys = {name: [] for name in ("hips", "hips_turn", "spine", "head", "armL", "armR", "footL", "footR")}
    for f in range(frames + 1):
        w = tau * (f % frames) / frames
        keys["hips"].append((f, (0.022 * math.sin(w), 0.07, -0.07 - 0.012 * abs(math.cos(w)))))
        keys["hips_turn"].append((f, (5.0 * math.cos(w), 4.0, -3.0 * math.sin(w))))
        keys["spine"].append((f, (-4.0 * math.cos(w), STOOP + 2.0 * abs(math.sin(w)), 2.0 * math.sin(w))))
        keys["head"].append((f, (2.0 * math.cos(w), -STOOP * 0.75, -1.5 * math.sin(w))))
        for side, phase in (("L", 0.0), ("R", math.pi)):
            a = w + phase
            swing = max(0.0, -math.sin(a))  # moving forward: off the floor
            keys["foot" + side].append((f, (stride * math.cos(a), 0.02, lift * swing ** 1.5)))
            # the arm swings with the other leg: forward when this side's foot is back
            arm_fwd = -0.07 * math.cos(a)
            keys["arm" + side].append(
                (f, {"space": "chest", "tgt": (0.13, -0.22 + arm_fwd, -0.84), "pole": (0.4, 0.8, -0.2), "twist": 0})
            )
    return {"frames": frames, "breath": 0.0, **keys}


def stooped_idle_clip():
    """StoopedIdle: standing bent forward as in the walk, the hands resting together low in front, breathing slowly, looking
    about now and then (to the left, back, to the right), a little sway."""
    frames = 144
    hands = {"space": "chest", "tgt": (-0.05, -0.30, -0.80), "pole": (0.6, 0.4, -0.8), "twist": 0}
    return {
        "frames": frames,
        "breath_frames": 72,
        "hips": [(0, (0.0, 0.05, -0.05)), (72, (0.012, 0.05, -0.052)), (144, (0.0, 0.05, -0.05))],
        "hips_turn": [(0, (0, 4, 0)), (144, (0, 4, 0))],
        "spine": [(0, (0, STOOP, 0)), (72, (0, STOOP + 2, 1)), (144, (0, STOOP, 0))],
        "head": [(0, (0, -STOOP * 0.7, 0)), (30, (0, -STOOP * 0.7, 0)), (48, (28, -STOOP * 0.6, 4)), (66, (28, -STOOP * 0.6, 4)),
                 (84, (0, -STOOP * 0.7, 0)), (100, (-24, -STOOP * 0.6, -4)), (118, (-24, -STOOP * 0.6, -4)), (144, (0, -STOOP * 0.7, 0))],
        "armL": [(0, hands), (144, hands)],
        "armR": [(0, hands), (144, hands)],
        "footL": [(0, (0.0, 0.03, 0.0)), (144, (0.0, 0.03, 0.0))],
        "footR": [(0, (0.0, 0.03, 0.0)), (144, (0.0, 0.03, 0.0))],
    }


def sit_clip():
    """Sit: sitting in a wheelchair (or any chair), the back against the backrest, the hands on the thighs, the feet on the
    footrests, looking about slowly. The game puts the chair under the hips (scene/senior.mjs)."""
    frames = 144
    feet = (SEAT["feet"], 0.04, 0.0)
    return {
        "frames": frames,
        "breath_frames": 72,
        "hips": [(0, SEAT["hips"]), (144, SEAT["hips"])],
        "hips_turn": [(0, (0, -6, 0)), (144, (0, -6, 0))],
        "spine": [(0, (0, 4, 0)), (72, (0, 6, 0)), (144, (0, 4, 0))],
        "head": [(0, (0, 4, 0)), (36, (0, 4, 0)), (54, (32, 2, 4)), (76, (32, 2, 4)), (96, (-26, 6, -4)), (118, (-26, 6, -4)), (144, (0, 4, 0))],
        "armL": [(0, SIT_HANDS), (144, SIT_HANDS)],
        "armR": [(0, SIT_HANDS), (144, SIT_HANDS)],
        "footL": [(0, feet), (144, feet)],
        "footR": [(0, feet), (144, feet)],
    }


def wheel_push_clip():
    """WheelPush: sitting in the wheelchair and rolling it along, both hands on the push rims: grab the rim by the hip, push it
    forward and down, let go and swing back over it. One push a loop (24 frames, 1 s); the body leans into each push."""
    frames = 24
    feet = (SEAT["feet"], 0.04, 0.0)
    grab = {"space": "chest", "tgt": (0.40, 0.02, -0.66), "pole": (0.6, 0.9, 0.0), "twist": 0}
    push = {"space": "chest", "tgt": (0.40, -0.34, -0.70), "pole": (0.7, 0.5, -0.4), "twist": 0}
    back = {"space": "chest", "tgt": (0.42, -0.10, -0.50), "pole": (0.6, 0.9, 0.0), "twist": 0}
    arm = [(0, grab), (11, push), (16, back), (24, grab)]
    return {
        "frames": frames,
        "breath": 0.0,
        "hips": [(0, SEAT["hips"]), (24, SEAT["hips"])],
        "hips_turn": [(0, (0, -6, 0)), (24, (0, -6, 0))],
        "spine": [(0, (0, 6, 0)), (11, (0, 16, 0)), (18, (0, 8, 0)), (24, (0, 6, 0))],
        "head": [(0, (0, -4, 0)), (11, (0, -10, 0)), (24, (0, -4, 0))],
        "armL": arm,
        "armR": arm,
        "footL": [(0, feet), (24, feet)],
        "footR": [(0, feet), (24, feet)],
    }


def stand_up_clip():
    """StandUp (one shot, 40 frames, 1.67 s): from sitting (Sit's pose) to standing stooped (StoopedIdle's): the feet tuck back
    under the seat, the body leans well forward over them, the hands push on the armrests, the hips rise and the back comes
    up as far as it goes, hunched. The game plays it backwards to sit down."""
    frames = 40
    seat, feet = SEAT["hips"], SEAT["feet"]
    armrest = {"space": "chest", "tgt": (0.36, -0.10, -0.66), "pole": (0.6, 0.9, -0.2), "twist": 0}
    hands = {"space": "chest", "tgt": (-0.05, -0.30, -0.80), "pole": (0.6, 0.4, -0.8), "twist": 0}
    stand = (0.0, 0.05, -0.05)
    return {
        "frames": frames,
        "loop": False,
        "breath": 0.0,
        "hips": [(0, seat), (8, seat), (16, (0.0, seat[1] - 0.02, seat[2])), (28, (0.0, 0.08, -0.14)), (40, stand)],
        "hips_turn": [(0, (0, -6, 0)), (14, (0, 18, 0)), (28, (0, 10, 0)), (40, (0, 4, 0))],
        "spine": [(0, (0, 4, 0)), (14, (0, 42, 0)), (26, (0, 38, 0)), (40, (0, STOOP, 0))],
        "head": [(0, (0, 4, 0)), (14, (0, -30, 0)), (28, (0, -26, 0)), (40, (0, -STOOP * 0.7, 0))],
        "armL": [(0, SIT_HANDS), (8, armrest), (24, armrest), (40, hands)],
        "armR": [(0, SIT_HANDS), (8, armrest), (24, armrest), (40, hands)],
        "footL": [(0, (feet, 0.04, 0.0)), (10, (0.03, 0.04, 0.0)), (40, (0.0, 0.03, 0.0))],
        "footR": [(0, (feet, 0.04, 0.0)), (10, (0.03, 0.04, 0.0)), (40, (0.0, 0.03, 0.0))],
    }


# ---- the Lazy River (17 October 2026) -----------------------------------------------------------------------------------
# Riding a tube: every guest at the Lazy River sits back in a rubber ring, bottom in the hole, legs over the front of it and arms
# over its sides (TubeFloat), and gets into it from the dock (TubeBoard, one shot: the game plays it backwards to climb out
# onto the exit dock). Made on the Coach (hips 0.82 m) like the shared clips and moved to every guest who rides. The knees bend
# up over the rim, not forward, so these clips aim them with a pole of their own (`knee_pole`).
TUBE = {
    "hips": (0.0, 0.12, -0.52),  # the bottom down in the ring's hole, a little behind where the feet stood
    "tilt": (0, -24, 0),  # the pelvis rolled back against the back of the ring
    "spine": (0, -16, 0),  # ... and the back leaning on it (40 degrees back in all)
    "head": (0, 30, 0),  # the head tipped forward again to look ahead down the river
    "feet": (0.42, 0.07, 0.10),  # forward, out, up: the knees over the front of the ring, the feet in the water beyond it
}
TUBE_KNEE = (0.0, -0.45, 0.89)  # the knees bend up and forward
TUBE_ARM = {"space": "chest", "tgt": (0.56, 0.16, -0.68), "pole": (0.5, 0.9, 0.2), "twist": 0}  # resting over the side of the ring
TUBE_TRAIL = {"space": "chest", "tgt": (0.66, 0.0, -0.80), "pole": (0.5, 0.9, 0.2), "twist": 0}  # a hand trailing in the water


def tube_float_clip():
    """TubeFloat: lying back in a tube on the lazy river, at ease: the bottom down in the ring, the back against it, the legs
    over the front and the arms over its sides. A slow loop (96 frames, 4 s): the body bobs on the water, the head looks about
    (up the river, to one bank, to the other), one hand trails in the water for a while and the feet paddle lazily, in turn."""
    frames = 96
    hx, hy, hz = TUBE["hips"]
    fx, fo, fl = TUBE["feet"]
    tau = 2 * math.pi
    keys = {name: [] for name in ("hips", "footL", "footR")}
    for f in range(frames + 1):
        w = tau * (f % frames) / frames
        keys["hips"].append((f, (hx + 0.006 * math.sin(w), hy, hz + 0.012 * math.sin(2 * w))))
        keys["footL"].append((f, (fx, fo, fl + 0.05 * max(0.0, math.sin(w)) ** 2)))
        keys["footR"].append((f, (fx + 0.02 * math.sin(w), fo, fl + 0.05 * max(0.0, -math.sin(w)) ** 2)))
    return {
        "frames": frames,
        "breath_frames": 48,
        "knee_pole": TUBE_KNEE,
        **keys,
        "hips_turn": [(0, TUBE["tilt"]), (48, (2, -26, 2)), (96, TUBE["tilt"])],
        "spine": [(0, TUBE["spine"]), (48, (-2, -14, -2)), (96, TUBE["spine"])],
        "head": [(0, TUBE["head"]), (14, TUBE["head"]), (30, (34, 26, 4)), (44, (34, 26, 4)), (58, (0, 34, 0)), (66, (0, 34, 0)),
                 (80, (-30, 26, -4)), (90, (-30, 28, -4)), (96, TUBE["head"])],
        "armL": [(0, TUBE_ARM), (96, TUBE_ARM)],
        "armR": [(0, TUBE_ARM), (40, TUBE_ARM), (52, TUBE_TRAIL), (78, TUBE_TRAIL), (90, TUBE_ARM), (96, TUBE_ARM)],
    }


def tube_board_clip():
    """TubeBoard (one shot, 26 frames, 1.08 s): from standing on the dock to lying back in the tube (TubeFloat's first frame):
    the knees bend and the hands reach back for the ring, the bottom drops back into it, then the legs swing up and over the
    front. The game plays it while it carries the guest from the dock into the water, and backwards to climb out."""
    frames = 26
    stand = (0.0, 0.0, 0.0)
    crouch = (0.0, 0.06, -0.18)
    reach_back = {"space": "chest", "tgt": (0.30, 0.25, -0.80), "pole": (0.5, 0.8, 0.0), "twist": 0}
    planted = (0.0, 0.0, 0.0)
    return {
        "frames": frames,
        "loop": False,
        "breath": 0.0,
        "knee_pole": TUBE_KNEE,
        "hips": [(0, stand), (7, crouch), (15, (0.0, 0.12, -0.48)), (26, TUBE["hips"])],
        "hips_turn": [(0, (0, 0, 0)), (7, (0, 8, 0)), (15, (0, -12, 0)), (26, TUBE["tilt"])],
        "spine": [(0, (0, 0, 0)), (7, (0, 14, 0)), (15, (0, -6, 0)), (26, TUBE["spine"])],
        "head": [(0, (0, 0, 0)), (7, (0, 6, 0)), (15, (0, 18, 0)), (26, TUBE["head"])],
        "armL": [(0, HANGING), (8, reach_back), (16, TUBE_ARM), (26, TUBE_ARM)],
        "armR": [(0, HANGING), (8, reach_back), (16, TUBE_ARM), (26, TUBE_ARM)],
        "footL": [(0, planted), (12, planted), (19, (0.24, 0.06, 0.26)), (26, TUBE["feet"])],
        "footR": [(0, planted), (14, planted), (21, (0.26, 0.06, 0.24)), (26, TUBE["feet"])],
    }


# ---- the Rooftop Pool's DJ (17 October 2026) ----------------------------------------------------------------------------
# The DJ plays behind a booth (a desk about 1.10 m high right in front of him): two decks, one at each hand, and the mixer
# between them. Made on the DJ's own body (dist/assets/models/dj.glb), so the hands land on his desk; the targets are in
# fractions of his reach, like every arm key. One bar at 120 BPM, like the dances: the game plays it in time with the music.
DJ_DECK = (0.22, -0.70, -0.18)  # a hand on its own deck's jog wheel: in front of the shoulder, forward and down to the desk
DJ_MIXER = (-0.20, -0.78, -0.16)  # a hand on the mixer, in the middle of the desk (in toward the other side)
DJ_POLE = (0.75, 0.55, -0.35)  # the elbows out to the side and a little back, hanging
DJ_UP = {"space": "chest", "tgt": (0.16, -0.10, 0.97), "pole": (0.9, 0.6, 0.0), "twist": 0, "level": 0.0}  # an arm thrown up in the air


def dj_clip():
    """DJ: playing a set behind the booth, one bar of four beats at 120 BPM (48 frames at 24 fps, a beat every 12 frames), so
    the game can loop it in step with the music. Both hands work at desk height: for the first two beats the right hand rides
    its deck's jog wheel (a small scratch back and forth every half beat) while the left turns a knob on the mixer (the hand
    turning to and fro, flat on it); halfway through they swap (the left hand to its deck, the right to the mixer, by the third
    beat); on the fourth beat the right arm is up in the air for the crowd, and it comes back down to its deck for the next bar
    while the left goes back to the mixer. The hands lie flat, palms down (`"level"`), and no bone turns more than 40 degrees in
    a frame (the arm going up takes 7 frames, and 7 to come down). The
    head nods down on every beat and looks at the deck being played (up at the crowd with the arm), the body leans a little
    over the booth, and the knees and shoulders bounce on the beat. The feet stay planted."""
    frames, beat = 48, 12
    tau = 2 * math.pi

    def hand(where, turn=0.0):
        return {"space": "chest", "tgt": where, "pole": DJ_POLE, "twist": 0, "level": 1.0, "turn": turn}

    def deck(f):
        """On the jog wheel: the hand pushes the record back and forth every half beat (a scratch), a hair up and down."""
        s = math.sin(tau * f / (beat / 2))
        x, y, z = DJ_DECK
        return hand((x + 0.012 * s, y - 0.045 * s, z + 0.010 * abs(s)))

    def mixer(f):
        """On a knob: the hand turns it to and fro (about the vertical), rising off the desk a little between turns."""
        s = math.sin(tau * f / beat)
        x, y, z = DJ_MIXER
        return hand((x + 0.015 * math.sin(tau * f / (2 * beat)), y, z + 0.012 * max(0.0, -s)), turn=22.0 * s)

    # The two arms as key lists: each key is a pose for that frame; a span of frames where the arm does one job gets a key on
    # every frame (the scratch and the knob are motions), a move between jobs is two keys eased into one another.
    def keys_for(plan):
        out = []
        for start, end, job in plan:
            for f in range(start, end + 1):
                if out and out[-1][0] == f:
                    continue
                out.append((f, job(f) if callable(job) else job))
        return out

    arm_r = keys_for([(0, 18, deck), (24, 30, mixer), (37, 41, lambda f: DJ_UP), (48, 48, deck)])
    arm_l = keys_for([(0, 18, mixer), (24, 42, deck), (48, 48, mixer)])

    keys = {name: [] for name in ("hips", "hips_turn", "spine", "head", "shrug", "footL", "footR")}

    def at(points, f):
        """Linear through (frame, value) points, eased at each point (the head's look from deck to deck)."""
        for (f0, v0), (f1, v1) in zip(points, points[1:]):
            if f0 <= f <= f1:
                u = (f - f0) / (f1 - f0) if f1 > f0 else 0.0
                u = u * u * (3 - 2 * u)
                return v0 + (v1 - v0) * u
        return points[-1][1]

    look_yaw = [(0, -12.0), (16, -12.0), (24, 12.0), (30, 12.0), (35, 0.0), (43, 0.0), (48, -12.0)]  # + is to his left
    look_up = [(0, 0.0), (31, 0.0), (36, 1.0), (42, 1.0), (47, 0.0), (48, 0.0)]  # 1 with the arm up: the head up at the crowd
    for f in range(frames + 1):
        within = (f % beat) / beat
        bounce = math.sin(math.pi * min(1.0, within / 0.5)) if within < 0.5 else 0.0  # 0 to 1 and back in the first half beat
        up = at(look_up, f)
        keys["hips"].append((f, (0.008 * math.sin(math.pi * f / beat), 0.02, -0.022 * bounce)))
        keys["hips_turn"].append((f, (0.0, 3.0, 2.0 * math.sin(math.pi * f / beat))))
        keys["spine"].append((f, (0.4 * at(look_yaw, f), 9.0 - 6.0 * up + 2.0 * bounce, 0.0)))
        nod = 10.0 * math.sin(math.pi * min(1.0, within / 0.45)) if within < 0.45 else 0.0  # down on the beat
        keys["head"].append((f, (0.6 * at(look_yaw, f), 16.0 * (1 - up) - 14.0 * up + nod, 2.0 * math.sin(math.pi * f / beat))))
        keys["shrug"].append((f, 0.25 * bounce))
        keys["footL"].append((f, (0.0, 0.0, 0.0)))
        keys["footR"].append((f, (0.0, 0.0, 0.0)))
    return {"frames": frames, "breath": 0.0, **keys, "armL": arm_l, "armR": arm_r}


# ---- the Rooftop Pool's bartender (17 October 2026) -----------------------------------------------------------------------
# Behind the bar (a counter about 1.1 m high in front of him), shaking a cocktail and pouring it. Made on his own body
# (dist/assets/models/bartender.glb), like the DJ's clip; the shaker itself is the game's to put in his right hand.
BAR_TOP = {"space": "chest", "tgt": (0.12, -0.46, 0.22), "pole": (0.6, 0.2, -1.0), "twist": 0}  # right hand: the shaker's cap
BAR_BOTTOM = {"space": "chest", "tgt": (-0.40, -0.62, -0.08), "pole": (0.4, 0.2, -1.0), "twist": 0}  # left hand: its base
BAR_SHAKE = (0.0, -0.075, -0.045)  # the way the shaker goes on each shake: forward and down, then back up over the shoulder
BAR_POUR = {"space": "chest", "tgt": (-0.30, -0.84, 0.22), "pole": (0.9, 0.3, -0.5), "twist": -70}  # tipped over the glass
BAR_GLASS = {"space": "chest", "tgt": (-0.26, -0.86, -0.02), "pole": (0.8, 0.2, -0.6), "twist": 0}  # holding the glass steady


def shake_clip():
    """Shake: the bartender's cocktail, one 2 s loop (48 frames at 24 fps, four beats at 120 BPM, like the DJ's bar). For the
    first beats both hands hold the shaker up by his right shoulder, the right on the cap and the left under the base, and
    shake it hard along its length, two shakes a beat (a shake every 6 frames), the shoulders and the head going with it.
    Then the shaker comes down in front of him, tipped over a glass on the counter, the left hand steadying the glass and the
    head looking down at it; the pour rises a little as it goes (a flourish) and the hands go back up to shake the next one."""
    frames = 48
    tau = 2 * math.pi

    def moved(spec, offset):
        return {**spec, "tgt": tuple(a + b for a, b in zip(spec["tgt"], offset))}

    def shaking(spec):
        return lambda f: moved(spec, tuple(c * math.sin(tau * f / 6) for c in BAR_SHAKE))

    def keys_for(plan):
        out = []
        for start, end, job in plan:
            for f in range(start, end + 1):
                if not out or out[-1][0] != f:
                    out.append((f, job(f) if callable(job) else job))
        return out

    lift = (0.0, 0.0, 0.08)  # the pour rises as it goes
    arm_r = keys_for([(0, 24, shaking(BAR_TOP)), (32, 32, BAR_POUR), (40, 40, moved(BAR_POUR, lift)), (48, 48, BAR_TOP)])
    arm_l = keys_for([(0, 24, shaking(BAR_BOTTOM)), (31, 31, BAR_GLASS), (40, 40, BAR_GLASS), (48, 48, BAR_BOTTOM)])
    pour = [(0, 0.0), (24, 0.0), (31, 1.0), (41, 1.0), (47, 0.0), (48, 0.0)]  # 1 while pouring

    def at(points, f):
        for (f0, v0), (f1, v1) in zip(points, points[1:]):
            if f0 <= f <= f1:
                u = (f - f0) / (f1 - f0) if f1 > f0 else 0.0
                return v0 + (v1 - v0) * u * u * (3 - 2 * u)
        return points[-1][1]

    keys = {name: [] for name in ("hips", "hips_turn", "spine", "head", "shrug", "footL", "footR")}
    for f in range(frames + 1):
        p = at(pour, f)
        s = math.sin(tau * f / 6) * (1 - p)  # the shake, while shaking
        keys["hips"].append((f, (0.004 * s, 0.0, -0.004 * abs(s))))
        keys["hips_turn"].append((f, (-4.0 * (1 - p), 0.0, 0.0)))
        keys["spine"].append((f, (-8.0 * (1 - p) + 2.0 * s, 4.0 + 4.0 * p, -2.0 * s)))
        keys["head"].append((f, (6.0 * (1 - p) + 1.5 * s, 4.0 + 20.0 * p + 1.5 * s, 4.0 * (1 - p))))
        keys["shrug"].append((f, (0.3 + 0.2 * s) * (1 - p)))
        keys["footL"].append((f, (0.0, 0.0, 0.0)))
        keys["footR"].append((f, (0.0, 0.0, 0.0)))
    return {"frames": frames, "breath": 0.0, **keys, "armL": arm_l, "armR": arm_r}


def cold_hug_clip():
    """ColdHug (the Mountain Hot Springs, 18 October 2026, the creator: "a self-hugging pose or cold huddle pose: arms crossed
    tightly over the chest, hugging oneself for warmth"): what a guest waiting in the snow does once they are cold. The arms are
    crossed tight over the chest, each hand on the other side's upper arm (the left arm in front and a little lower), rubbing
    up and down; the shoulders hunched up to the ears, the back a little rounded and the head tucked; a fast fine shiver (6 Hz,
    a couple of degrees, through the back, the shoulders and the head); the knees a little bent and close; the weight shifting
    from foot to foot with a quick stamp of each foot in turn. 48 frames (2 s at 24 fps), a loop (the shiver goes round 12 times,
    the rub three times, the stamps once each)."""
    frames = 48
    tau = 2 * math.pi
    keys = {name: [] for name in ("hips", "hips_turn", "spine", "head", "shrug", "armL", "armR", "footL", "footR")}

    def stamp(f, at):
        """A quick lift and stamp of a foot over six frames from `at`."""
        u = (f - at) / 6.0
        return 0.035 * math.sin(math.pi * u) if 0 <= u <= 1 else 0.0

    for f in range(frames + 1):
        w = tau * (f % frames) / frames
        shiver = math.sin(tau * f / 4)  # 6 Hz at 24 fps
        shift = math.sin(w + 0.4)  # the weight from foot to foot, once a loop
        keys["hips"].append((f, (0.018 * shift, 0.0, -0.035 - 0.004 * abs(shiver))))
        keys["hips_turn"].append((f, (3.0 * shift, 0.0, -2.0 * shift)))
        keys["spine"].append((f, (1.2 * shiver, 13.0 + 0.8 * shiver, 1.5 * shiver)))
        keys["head"].append((f, (8.0 * math.sin(w * 2 + 1.0) + 1.5 * shiver, 14.0 + 1.0 * shiver, -1.2 * shiver)))
        keys["shrug"].append((f, 0.95 + 0.05 * shiver))
        for side, phase, front in (("L", 0.0, True), ("R", math.pi, False)):
            rub = 0.045 * math.sin(3 * w + phase)  # the hands rubbing the upper arms, up and down, in turn
            if front:  # the left arm across in front of the right, a little lower
                tgt = (-0.60, -0.36, -0.30 + rub)
            else:
                tgt = (-0.58, -0.26, -0.15 + rub)
            keys["arm" + side].append((f, {"space": "chest", "tgt": tgt, "pole": (0.55, 0.1, -1.0), "twist": 0}))
        keys["footL"].append((f, (0.0, -0.035, stamp(f % frames, 8))))
        keys["footR"].append((f, (0.0, -0.035, stamp(f % frames, 32))))
    return {"frames": frames, "breath_frames": 16, "breath": 1.4, **keys}


def selfie_clip():
    """Selfie (the Rooftop Pool, 4 November 2026, the creator: "it doesn't look like a selfie"): a guest up on the infinity edge,
    facing the pool with the city behind, taking selfies. The right hand holds the phone out at arm's length in front of the face
    and a little up (the game puts the phone in that hand, its screen to the face), the head tipped to look at it; the left
    hand goes to the hip with the hip popped out, then the free arm is thrown up and out ("yay!"), then back. A snap in each pose: the
    shoulders come up, the body dips and the phone arm pushes out a touch. 72 frames (3 s at 24 fps), a loop; the snaps on
    frames 16 and 52, which is when the game flashes the phone."""
    frames = 72
    tau = 2 * math.pi
    phone_a = (0.22, -0.86, 0.16)  # out, forward, up: arm's length in front of the face, a little up
    phone_b = (0.30, -0.80, 0.26)  # a little higher and wider for the second pose
    hip = {"space": "chest", "tgt": (0.10, 0.04, -0.72), "pole": (1.0, 0.5, 0.0), "twist": 0}  # the hand on the hip
    yay = {"space": "chest", "tgt": (0.72, -0.22, 0.58), "pole": (0.6, 0.6, -0.6), "twist": 0}  # the free arm up and out: "yay!"

    def pose(f):
        """0 in the first pose (hand on the hip), 1 in the second (the free arm up and out), eased between."""
        def ease(u):
            u = max(0.0, min(1.0, u))
            return u * u * (3 - 2 * u)

        return ease((f - 24) / 14) - ease((f - 58) / 14)

    def snap(f):
        """1 at a snap (frames 16 and 52), falling off over three frames either side."""
        return max(0.0, 1 - min(abs(f - 16), abs(f - 52)) / 3.0)

    keys = {name: [] for name in ("hips", "hips_turn", "spine", "head", "shrug", "look", "armL", "armR", "footL", "footR")}
    for f in range(frames + 1):
        p, s = pose(f), snap(f)
        sway = math.sin(tau * f / frames)  # a little life between the poses
        side = 1 - 2 * p  # the hip pops to the left in the first pose (+x is the character's left), the right in the second
        keys["hips"].append((f, (0.035 * side, 0.0, -0.012 - 0.012 * s)))
        keys["hips_turn"].append((f, (-8.0 + 3.0 * sway, 0.0, -4.0 * side)))
        keys["spine"].append((f, (-10.0 + 2.0 * sway, -6.0 + 3.0 * s, 6.0 * side)))
        keys["head"].append((f, (-12.0, -4.0, 10.0 * side)))
        keys["look"].append((f, 0.85))
        keys["shrug"].append((f, 0.15 + 0.35 * s))
        tgt = tuple(phone_a[i] + (phone_b[i] - phone_a[i]) * p for i in range(3))
        tgt = (tgt[0], tgt[1] - 0.06 * s, tgt[2] + 0.01 * sway)  # the phone pushed out a touch at a snap
        keys["armR"].append((f, {"space": "chest", "tgt": tgt, "pole": (0.75, 0.35, -0.65), "twist": 0}))
        keys["armL"].append((f, hip if p < 0.5 else yay))
        keys["footL"].append((f, (0.0, -0.035, 0.0)))
        keys["footR"].append((f, (0.02, -0.035, 0.0)))
    # the left arm: keyed at the two poses only, so it swings between them (the solver eases from key to key)
    keys["armL"] = [(0, hip), (24, hip), (38, yay), (58, yay), (72, hip)]
    return {"frames": frames, "look_wrist": "R", **keys}


def selfie_wobble_clip():
    """SelfieWobble (the Rooftop Pool, 4 November 2026): the same guest a few seconds later, losing the balance on the edge
    and still not letting go of the phone. The knees bent, the body rocking back over the drop and forward again; the left arm
    windmilling out at the side; the right arm still up with the phone, jerking up higher at every lurch back; the head
    snapping round to look behind and back; one foot then the other lifting off the edge. 48 frames (2 s at 24 fps), a loop:
    two lurches back, the game tips the whole body further back over the drop as the time runs out."""
    frames = 48
    tau = 2 * math.pi
    keys = {name: [] for name in ("hips", "hips_turn", "spine", "head", "shrug", "look", "armL", "armR", "footL", "footR")}

    def lift(f, at):
        u = (f - at) / 10.0
        return 0.06 * math.sin(math.pi * u) if 0 <= u <= 1 else 0.0

    for f in range(frames + 1):
        w = tau * (f % frames) / frames
        back = math.sin(2 * w)  # + : lurching back over the drop
        roll = math.sin(w + 0.8)
        keys["hips"].append((f, (0.03 * roll, -0.03 * back, -0.07 + 0.02 * abs(back))))
        keys["hips_turn"].append((f, (8.0 * roll, -6.0 * back, 6.0 * roll)))
        keys["spine"].append((f, (-6.0 * roll, -4.0 - 12.0 * back, -10.0 * roll)))
        keys["head"].append((f, (-35.0 * math.sin(w), -16.0 * max(0.0, back) + 8.0 * max(0.0, -back), 12.0 * roll)))
        keys["look"].append((f, 0.25 + 0.25 * max(0.0, -back)))
        keys["shrug"].append((f, 0.5 + 0.3 * max(0.0, back)))
        a = 2 * w  # the windmill: the left wrist goes round a circle out at the side, twice a loop
        keys["armL"].append(
            (f, {"space": "chest", "tgt": (0.80, -0.10 + 0.30 * math.sin(a), 0.18 + 0.32 * math.cos(a)), "pole": (0.3, 0.9, -0.2), "twist": 0})
        )
        up = max(0.0, back)
        keys["armR"].append(
            (f, {"space": "chest", "tgt": (0.40 + 0.10 * up, -0.50 + 0.15 * up, 0.55 + 0.25 * up), "pole": (0.75, 0.35, -0.65), "twist": 0})
        )
        keys["footL"].append((f, (0.0, 0.02, lift(f % frames, 6))))
        keys["footR"].append((f, (0.0, 0.02, lift(f % frames, 30))))
    return {"frames": frames, "breath": 0.0, "look_wrist": "R", **keys}


def ice_skate_clip():
    """IceSkate (the Mountain Hot Springs' icy deck, 18 October 2026, the creator: "running on ice: ice sliding, low-friction
    movements, slippery locomotion, momentum drifting"): Coach Waters running on the ice, made in place like every clip (the
    game moves him and plays it faster or slower with his speed). A skating stride: each foot in turn pushes out diagonally
    to the side and back while the other glides under the body, then lifts and swings back in; the body leans forward and
    sways over the gliding foot, the hips turning with it; the arms swing wide and across the body against the legs for
    balance, the head up to look ahead. Two strides make the loop: 32 frames (1.33 s at 24 fps)."""
    frames = 32
    tau = 2 * math.pi
    keys = {name: [] for name in ("hips", "hips_turn", "spine", "head", "shrug", "armL", "armR", "footL", "footR")}

    def foot(p):
        """Where a foot is at phase p of its own cycle (0 to 1): pushing out and back (0 to 0.55), then lifted and swung back
        in under the body (0.55 to 1). Returns (forward, out, lift) in metres."""
        if p < 0.55:
            u = p / 0.55
            e = u * u * (3 - 2 * u)
            return (0.18 - 0.46 * e, 0.02 + 0.40 * e, 0.0)
        u = (p - 0.55) / 0.45
        e = u * u * (3 - 2 * u)
        return (-0.28 + 0.46 * e, 0.42 - 0.40 * e, 0.10 * math.sin(math.pi * u))

    for f in range(frames + 1):
        w = tau * (f % frames) / frames
        pl = (f % frames) / frames  # the left foot's phase
        pr = (pl + 0.5) % 1.0
        sway = math.sin(w - 0.6)  # + over the left foot (gliding while the right pushes), - over the right
        keys["hips"].append((f, (0.08 * sway, 0.04, -0.11 - 0.02 * abs(math.cos(w - 0.6)))))
        keys["hips_turn"].append((f, (12.0 * sway, 16.0, -7.0 * sway)))
        keys["spine"].append((f, (-12.0 * sway, 22.0, 6.0 * sway)))
        keys["head"].append((f, (-2.0 * sway, -30.0, -7.0 * sway)))
        keys["shrug"].append((f, 0.15))
        for side, phase in (("L", 0.0), ("R", math.pi)):
            s = math.sin(w + phase)  # + : this arm forward and across, - : back and out
            fwd = max(0.0, s)
            back = max(0.0, -s)
            tgt = (0.22 - 0.42 * fwd + 0.42 * back, -0.74 * fwd + 0.55 * back, -0.50 + 0.36 * fwd + 0.12 * back)
            # the elbow: down and out as the arm swings forward across the body, back and out as it swings behind
            mid, pf, pb = (0.6, 0.6, 0.1), (0.6, 0.1, -0.8), (0.1, 0.9, 0.5)
            pole = tuple(mid[i] * (1 - fwd - back) + pf[i] * fwd + pb[i] * back for i in range(3))
            keys["arm" + side].append((f, {"space": "chest", "tgt": tgt, "pole": pole, "twist": 0}))
        keys["footL"].append((f, foot(pl)))
        keys["footR"].append((f, foot(pr)))
    return {"frames": frames, "breath": 0.0, **keys}


def ice_slide_clip():
    """IceSlide (the icy deck, 18 October 2026): Coach Waters skidding on the ice with nothing under his feet to stop him. The
    feet are planted apart, one a little ahead of the other, the knees bent; the arms are flung out to the sides and windmill
    in small circles, against each other, to keep his balance; the upper body wobbles from side to side and back and forth as if
    about to go over, the head ducking the other way. 48 frames (2 s at 24 fps), a loop."""
    frames = 48
    tau = 2 * math.pi
    keys = {name: [] for name in ("hips", "hips_turn", "spine", "head", "shrug", "armL", "armR", "footL", "footR")}
    for f in range(frames + 1):
        w = tau * (f % frames) / frames
        wob = math.sin(2 * w) + 0.35 * math.sin(3 * w + 1.1)  # the wobble, side to side
        nod = math.sin(2 * w + 1.4)
        keys["hips"].append((f, (0.035 * wob, 0.0, -0.12 + 0.015 * nod)))
        keys["hips_turn"].append((f, (6.0 * math.sin(w), 8.0, 5.0 * wob)))
        keys["spine"].append((f, (8.0 * math.sin(w + 0.7), 12.0 + 9.0 * nod, -14.0 * wob)))
        keys["head"].append((f, (-6.0 * math.sin(w + 0.7), -8.0 - 7.0 * nod, 14.0 * wob)))
        keys["shrug"].append((f, 0.35 + 0.15 * math.sin(4 * w)))
        for side, phase in (("L", 0.0), ("R", math.pi)):
            a = 2 * w + phase  # the windmill: the wrist goes round a small circle out at the side, twice a loop
            tilt = (0.22 if side == "L" else -0.22) * wob  # the arms seesaw against the body's wobble
            tgt = (0.82, -0.14 + 0.26 * math.sin(a), 0.12 + 0.28 * math.cos(a) + tilt)
            keys["arm" + side].append((f, {"space": "chest", "tgt": tgt, "pole": (0.3, 0.9, -0.2), "twist": 0}))
        keys["footL"].append((f, (0.20, 0.14, 0.0)))
        keys["footR"].append((f, (-0.16, 0.14, 0.0)))
    return {"frames": frames, "breath": 0.0, **keys}


# ---- Coach Waters in trouble (21 October 2026) -----------------------------------------------------------------------------
# The creator: "more personality to the coach … maybe three more animations … chaos, struggle, panic". His face does the rest
# (dist/scene/coach-face.mjs); these are the body. Made on a scratch copy of the Coach, put into his file with
# transplant_clips.py, grounded, and his face added last (coach_face.py).


def startle_clip():
    """Startle (one shot, 24 frames, 1 s): the jolt when trouble starts. Standing at ease, he jumps: a small hop on the spot
    (feet 5 cm up), the body recoiling back from what he has seen (the hips 5 cm back, the back arched 16 degrees, the head
    thrown back), the arms flung up and out to the sides of the head with the hands spread, the shoulders up to the ears. He
    lands with the knees bent, freezes there a moment with a tremble, then starts to lower the arms; the game crossfades into
    whatever comes next."""
    frames = 24
    rest = HANGING
    up = {"space": "chest", "tgt": (0.62, 0.10, 0.62), "pole": (0.9, 0.5, -0.4), "twist": 0}  # flung up and out, by the head
    up2 = {"space": "chest", "tgt": (0.58, 0.06, 0.56), "pole": (0.9, 0.5, -0.4), "twist": 0}
    half = {"space": "chest", "tgt": (0.52, -0.18, 0.05), "pole": (0.8, 0.5, -0.8), "twist": 0}  # coming down
    keys = {name: [] for name in ("hips", "hips_turn", "spine", "head", "shrug", "armL", "armR", "footL", "footR")}

    def at(f, table):
        return keyed_value(table, f)

    hips = [(0, (0, 0, 0)), (2, (0, 0.01, -0.03)), (5, (0, 0.05, 0.06)), (8, (0, 0.06, -0.06)), (11, (0, 0.05, -0.035)),
            (17, (0, 0.04, -0.04)), (24, (0, 0.02, -0.02))]
    lift = [(0, 0.0), (2, 0.0), (4, 0.05), (6, 0.03), (8, 0.0), (24, 0.0)]
    spine = [(0, (0, 0, 0)), (2, (0, 4, 0)), (5, (0, -16, 0)), (9, (0, -12, 0)), (17, (0, -10, 0)), (24, (0, -5, 0))]
    head = [(0, (0, 0, 0)), (2, (0, 5, 0)), (5, (0, -16, 0)), (9, (0, -10, 0)), (17, (0, -8, 0)), (24, (0, -4, 0))]
    shrug = [(0, 0.0), (3, 1.0), (16, 0.95), (24, 0.5)]
    for f in range(frames + 1):
        shiver = 0.0 if f < 8 or f > 18 else math.sin(f * 2.3)
        hx, hy, hz = at(f, hips)
        keys["hips"].append((f, (hx + 0.004 * shiver, hy, hz)))
        keys["hips_turn"].append((f, (2.0 * shiver, 0.0, 0.0)))
        keys["spine"].append((f, tuple(at(f, spine))))
        h = at(f, head)
        keys["head"].append((f, (h[0] + 3.0 * shiver, h[1], h[2] + 2.0 * shiver)))
        keys["shrug"].append((f, float(at(f, shrug))))
        lf = float(at(f, lift))
        keys["footL"].append((f, (0.0, 0.0, lf)))
        keys["footR"].append((f, (0.0, 0.0, lf)))
    flung = [(0, rest), (1, rest), (6, up), (10, up2), (13, up), (16, up2), (19, up), (24, half)]  # (up in five frames)
    keys["armL"] = list(flung)
    keys["armR"] = list(flung)
    return {"frames": frames, "loop": False, "breath": 0.0, **keys}


def freak_out_clip():
    """FreakOut (a loop, 48 frames, 2 s): trouble he is not getting to, and he knows it. Hands clamped to the sides of his
    head, he twists from side to side looking left and right for help, stamping his feet in turn (four stamps a loop); in the
    middle the arms fly up over his head and wave, once, before they clutch the head again."""
    frames = 48
    tau = 2 * math.pi
    clutch = {"space": "head", "tgt": (1.05, -0.1, -0.35), "pole": (1.0, 0.1, 0.1), "twist": 0}
    clutch2 = {"space": "head", "tgt": (1.0, -0.15, -0.1), "pole": (1.0, 0.1, 0.2), "twist": 0}
    fling_l = {"space": "chest", "tgt": (0.30, -0.02, 0.95), "pole": (0.9, 0.6, 0.0), "twist": 0}
    fling_r = {"space": "chest", "tgt": (0.42, 0.05, 0.88), "pole": (0.9, 0.6, 0.0), "twist": 0}
    wave_l = {"space": "chest", "tgt": (0.48, 0.04, 0.85), "pole": (0.9, 0.6, 0.0), "twist": 0}
    wave_r = {"space": "chest", "tgt": (0.22, -0.04, 0.96), "pole": (0.9, 0.6, 0.0), "twist": 0}
    keys = {name: [] for name in ("hips", "hips_turn", "spine", "head", "shrug", "footL", "footR")}

    def stamp(f, at):
        d = (f - at) % frames
        return 0.07 * math.sin(math.pi * d / 6) if d < 6 else 0.0

    for f in range(frames + 1):
        w = tau * (f % frames) / frames
        twist = math.sin(2 * w)  # side to side, twice a loop
        look = math.sin(2 * w + 0.6)
        jitter = math.sin(f * 2.9) * 0.5 + math.sin(f * 4.1) * 0.5
        keys["hips"].append((f, (0.02 * twist, 0.01, -0.05 + 0.012 * abs(math.sin(4 * w)))))
        keys["hips_turn"].append((f, (14.0 * twist, 6.0, 4.0 * twist)))
        keys["spine"].append((f, (10.0 * twist, 10.0 + 3.0 * jitter, -6.0 * twist)))
        keys["head"].append((f, (34.0 * look + 4.0 * jitter, -4.0 + 4.0 * math.sin(4 * w), 8.0 * look)))
        keys["shrug"].append((f, 0.85 + 0.1 * jitter))
        keys["footL"].append((f, (0.02, 0.04, stamp(f % frames, 0) + stamp(f % frames, 24))))
        keys["footR"].append((f, (-0.02, 0.04, stamp(f % frames, 12) + stamp(f % frames, 36))))
    keys["armL"] = [(0, clutch), (6, clutch2), (12, clutch), (18, fling_l), (22, wave_l), (26, fling_l), (30, wave_l), (36, clutch),
                    (42, clutch2), (48, clutch)]
    keys["armR"] = [(0, clutch), (6, clutch2), (12, clutch), (18, fling_r), (22, wave_r), (26, fling_r), (30, wave_r), (36, clutch),
                    (42, clutch2), (48, clutch)]
    return {"frames": frames, "breath_frames": 12, "breath": 1.5, **keys}


def haul_clip():
    """Haul (a loop, 32 frames, 1.33 s): heaving something heavy toward him with both hands (a guest out of the water, a sun
    lounger back into its row, a jammed breaker): the feet braced apart, one ahead, the knees bent and the hips low and back,
    the body leaning back against the weight, the arms out in front, low. Two heaves a loop: the hips sink back and the hands
    come in, then they give a little; everything trembles with the strain."""
    frames = 32
    tau = 2 * math.pi
    keys = {name: [] for name in ("hips", "hips_turn", "spine", "head", "shrug", "armL", "armR", "footL", "footR")}
    for f in range(frames + 1):
        w = tau * (f % frames) / frames
        heave = 0.5 - 0.5 * math.cos(2 * w)  # 0 to 1, twice a loop: 1 is the hardest pull
        strain = math.sin(f * 3.1) * 0.6 + math.sin(f * 5.3) * 0.4  # a fast tremble
        keys["hips"].append((f, (0.0, 0.08 + 0.035 * heave + 0.002 * strain, -0.11 - 0.025 * heave)))
        keys["hips_turn"].append((f, (-6.0, -10.0 - 5.0 * heave, 0.0)))
        keys["spine"].append((f, (4.0, 4.0 - 4.0 * heave + 0.8 * strain, 0.6 * strain)))
        keys["head"].append((f, (2.0, 10.0 - 6.0 * heave, 3.0 * strain)))
        keys["shrug"].append((f, 0.55 + 0.25 * heave))
        reach = -0.70 + 0.16 * heave  # forward (negative y), the hands coming in as he pulls
        for side, out in (("L", 0.20), ("R", 0.16)):
            tgt = (out, reach + 0.005 * strain, -0.42 + 0.06 * heave)
            keys["arm" + side].append((f, {"space": "chest", "tgt": tgt, "pole": (0.7, 0.5, -0.6), "twist": 0}))
        keys["footL"].append((f, (0.20, 0.07, 0.0)))
        keys["footR"].append((f, (-0.16, 0.07, 0.0)))
    return {"frames": frames, "breath_frames": 16, "breath": 1.2, **keys}


# ---- The massage (23 October 2026) ---------------------------------------------------------------------------------------
# The creator: "a standard massage animation for any coach … close to table facing the laying swimmer … alternate arms up and
# down on the swimmers back … kind of overcooked cutting salad". The table's top is at hip height (0.78 m) and the swimmer lies
# on it face down across his front, so the hands work at the height of a back on it, a forearm's length in front of him.
MASSAGE_POLE = (0.85, 0.55, -0.30)  # the elbows out to the sides and a little back, like a cook's over a chopping board
MASSAGE_UP = (0.17, -0.64, 0.03)  # a hand lifted off the back
MASSAGE_DOWN = (0.15, -0.76, -0.18)  # ... and pressed into it


def massage_clip(lift=None):
    """Massage (a loop, 48 frames, 2 s): Coach Waters at the side of the massage table, leaning over the swimmer on it, the
    hands flat (palms down, `"level"`) working the back in turn like a cook chopping a salad: a hand comes down onto the back
    and presses (fast, 3 frames), holds a moment, and lifts again while the other comes down, a press every 6 frames (four a
    second, two from each hand). The shoulders rock toward the pressing hand, the back and the hips dip a little with every
    press, the head looks down at the hands, and the hands drift together along the back and back again once a loop (the
    shoulders, then the lower back). The feet stand apart, planted, one a little ahead.
    `lift` (or `--massage-lift`, in metres on Coach Waters' body) raises the hands (lowers them when negative): the coaches
    are of many heights and the table is one, so each coach's clip is made with the lift that puts his hands on the back
    once it is moved onto his body (README of tools/blender, "The massage")."""
    if lift is None:
        lift = common.option(common.script_args(), "--massage-lift", 0.0, float)
    up_z = MASSAGE_UP[2] + lift / 0.45  # (a hand's height in fractions of the reach, about, with the body bent over)
    down_z = MASSAGE_DOWN[2] + lift / 0.45
    frames, beat = 48, 12  # a press of one hand every 12 frames; the other hand half a beat behind
    tau = 2 * math.pi

    def ease(u):
        return u * u * (3 - 2 * u)

    def press(f, lag):
        """0 with the hand up, 1 pressed into the back: down in 3 frames, held 2, up in the last 7."""
        p = ((f - lag) % beat) / beat
        if p < 0.25:
            return ease(p / 0.25)
        if p < 0.42:
            return 1.0
        return 1.0 - ease((p - 0.42) / 0.58)

    keys = {name: [] for name in ("hips", "hips_turn", "spine", "head", "shrug", "armL", "armR", "footL", "footR")}
    for f in range(frames + 1):
        w = tau * (f % frames) / frames
        drift = math.sin(w)  # along the back and back again, once a loop
        left, right = press(f, 0), press(f, beat / 2)
        lean = left - right  # + when the left hand is down
        dip = max(left, right)
        keys["hips"].append((f, (0.008 * lean, 0.05 + 0.006 * dip, -0.035 - 0.012 * dip)))
        keys["hips_turn"].append((f, (4.0 * drift, 10.0, 1.5 * lean)))
        keys["spine"].append((f, (5.0 * drift + 3.0 * lean, 14.0 + 3.0 * dip, 4.0 * lean)))
        keys["head"].append((f, (-6.0 * drift - 2.0 * lean, 14.0 + 2.0 * dip, -3.0 * lean)))
        keys["shrug"].append((f, 0.25 + 0.15 * dip))
        for side, down in (("L", left), ("R", right)):
            along = 0.07 * drift * (1 if side == "L" else -1)  # both hands the same way: out on one side is in on the other
            up, low = (*MASSAGE_UP[:2], up_z), (*MASSAGE_DOWN[:2], down_z)
            tgt = tuple(u + (d - u) * down for u, d in zip(up, low))
            tgt = (tgt[0] + along, tgt[1], tgt[2])
            keys["arm" + side].append((f, {"space": "chest", "tgt": tgt, "pole": MASSAGE_POLE, "twist": 0, "level": 1.0}))
        keys["footL"].append((f, (0.06, 0.06, 0.0)))
        keys["footR"].append((f, (-0.03, 0.06, 0.0)))
    return {"frames": frames, "breath_frames": 24, "breath": 0.6, **keys}


# ---- The leaking tank (5 December 2026) -----------------------------------------------------------------------------------
# A new incident: the coach hangs from an overhead pipe and swings across, then pounds the leaking tank with a hammer.
POLE_GRIP_TWIST = 90.0  # degrees each arm turns about itself so the palm faces forward, gripping the bar from above
POLE_WIDE = 0.11  # the wrists a hair wide of the shoulders (fractions of the reach)
POLE_FORWARD = 0.28  # how far forward of the shoulders the wrists go, fractions of the reach (--hang-forward): the bar then
# clears every coach's head by 3.5 cm or more (Rivers' cap; through it at 0, and through Fontaine's afro)


def pole_grip(forward):
    """Each arm all but straight (99% of the reach) up over its shoulder, `forward` of it so the bar between the hands passes
    in front of a big head (a cap's crown, an afro) instead of through it."""
    up = math.sqrt(0.99**2 - POLE_WIDE**2 - forward**2)
    return {"space": "chest", "tgt": (POLE_WIDE, -forward, up), "pole": (0.3, 1.0, 0.0)}


def pole_hang_clip(forward=None):
    """PoleHang (a loop, 36 frames, 1.5 s): hanging by both hands from a horizontal bar straight overhead. Made standing in
    place with the hands as the fixed point: the game hangs him by them and turns the whole figure about them for the swing,
    so nothing above the hips moves at all (no breathing, no spine, the shoulders shrugged up to the ears as a hanging body's
    are, each arm all but straight at 99% of the reach, up over its shoulder and a little forward, so the bar between the hands
    passes in front of the head's crown and not through a cap or an afro; the palms forward, the hands a little wider than
    the shoulders). Only the legs are alive: together (the feet 4 cm in from where they stand) and the toes pointed, they dangle forward and back
    once a loop and give a small kick in turn twice a loop, a knee bending as its foot comes up; the head nods a hair with
    them, looking ahead. Not grounded: nothing of him stands on the floor."""
    if forward is None:
        forward = common.option(common.script_args(), "--hang-forward", POLE_FORWARD, float)
    grip = pole_grip(forward)
    frames = 36
    tau = 2 * math.pi
    keys = {name: [] for name in ("hips", "hips_turn", "spine", "shrug", "head", "armL", "armR", "footL", "footR", "point")}
    for f in range(frames + 1):
        w = tau * (f % frames) / frames
        dangle = 0.035 * math.sin(w)  # both feet forward and back together
        keys["hips"].append((f, (0.0, 0.0, 0.0)))
        keys["hips_turn"].append((f, (0.0, 0.0, 0.0)))
        keys["spine"].append((f, (0.0, 0.0, 0.0)))
        keys["shrug"].append((f, 1.0))
        keys["head"].append((f, (0.0, -2.0 + 1.5 * math.sin(w + 0.8), 0.0)))
        keys["armL"].append((f, {**grip, "twist": POLE_GRIP_TWIST}))
        keys["armR"].append((f, {**grip, "twist": -POLE_GRIP_TWIST}))
        for side, phase in (("L", 0.0), ("R", math.pi)):
            kick = max(0.0, math.sin(2 * w + phase))  # a small kick, one leg then the other
            keys["foot" + side].append((f, (dangle + 0.05 * kick, -0.04, 0.045 * kick)))
        keys["point"].append((f, 30.0 + 6.0 * math.sin(w)))
    return {"frames": frames, "breath": 0.0, **keys}


def slerp_tgt(a, b, u):
    """A wrist target u of the way from a to b round the shoulder (the direction turned, the distance eased): an arm swings,
    it does not fold through the shoulder. u may run past 0 or 1 (a wind-up a little further back, an overshoot)."""
    la, lb = math.sqrt(sum(v * v for v in a)), math.sqrt(sum(v * v for v in b))
    na, nb = [v / la for v in a], [v / lb for v in b]
    angle = math.acos(max(-1.0, min(1.0, sum(x * y for x, y in zip(na, nb)))))
    if angle < 1e-6:
        d = na
    else:
        s = math.sin(angle)
        d = [(math.sin((1 - u) * angle) * x + math.sin(u * angle) * y) / s for x, y in zip(na, nb)]
    length = la + (lb - la) * u
    return tuple(v * length for v in d)


HAMMER_UP = {"tgt": (0.16, 0.30, 0.80), "pole": (0.55, -0.55, 0.60)}  # cocked over the right shoulder, the elbow forward and up
HAMMER_MID = (0.40, -0.50, 0.50)  # on the way down, the hand comes over wide of the head, not in front of the face
HAMMER_HIT = {"tgt": (0.04, -0.88, -0.13), "pole": (0.55, 0.45, -0.70)}  # the blow: forward and down, in front of his middle
HAMMER_BRACE = {"space": "chest", "tgt": (0.10, -0.76, -0.20), "pole": (0.80, 0.40, -0.50), "twist": 0}  # the left hand on the tank
HAMMER_IMPACT = 8  # the frame the hammer lands (0.333 s into the loop at 24 fps): the game times the clang by it


def hammer_clip():
    """Hammer (a loop, 17 frames, 0.71 s a blow): standing, the feet planted apart (the left ahead), the left hand braced forward
    on the tank at chest height, the right pounding it with a hammer (the game puts the hammer in the right hand). From the
    wind-up over the right shoulder (frame 0) the arm pulls a little further back (frame 2), then comes over and down fast,
    accelerating, to the blow in front of his middle at about chest-to-waist height (frame 8, HAMMER_IMPACT), bounces back up a
    little (frames 8 to 10) and swings up to the wind-up again. The body goes with it: the shoulders turn right and lean back
    on the wind-up and come round and down into the blow, the hips dip on it, the shoulders hunch, the head looks down at the
    spot and gives a comic little shake of the jolt; the braced hand jolts with the blow."""
    frames, hit = 17, HAMMER_IMPACT

    def swing(f):
        """0 at the wind-up, 1 at the blow."""
        if f <= 2:
            u = f / 2
            return -0.10 * u * u * (3 - 2 * u)
        if f <= hit:
            u = (f - 2) / (hit - 2)
            return -0.10 + 1.10 * u**1.6  # accelerating into the blow (no bone turns 40 degrees in a frame)
        if f <= 10:
            u = (f - hit) / 2
            return 1.0 - 0.14 * math.sin(u * math.pi / 2)  # the bounce back off the tank
        u = (f - 10) / (frames - 10)
        return 0.86 * (1 - u * u * (3 - 2 * u))

    keys = {name: [] for name in ("hips", "hips_turn", "spine", "head", "shrug", "armL", "armR", "footL", "footR")}
    for f in range(frames + 1):
        s = swing(f % frames)
        since = (f % frames) - hit
        jolt = math.exp(-since / 1.6) if since >= 0 else 0.0  # 1 at the blow, dying away
        shake = math.sin(since * 2.6) * jolt if since >= 0 else 0.0
        keys["hips"].append((f, (0.004 * s, 0.015 - 0.01 * s, -0.025 - 0.03 * s - 0.01 * jolt)))
        keys["hips_turn"].append((f, (-6.0 + 9.0 * s, 2.0 + 3.0 * s, 0.0)))
        keys["spine"].append((f, (-8.0 + 13.0 * s, -6.0 + 14.0 * s + 3.0 * jolt, -3.0 + 5.0 * s)))
        keys["head"].append((f, (6.0 - 8.0 * s + 5.0 * shake, 2.0 + 6.0 * s, 4.0 * shake)))
        keys["shrug"].append((f, 0.25 + 0.25 * s + 0.35 * jolt))
        if s < 0.5:
            t = slerp_tgt(HAMMER_UP["tgt"], HAMMER_MID, s / 0.5)
        else:
            t = slerp_tgt(HAMMER_MID, HAMMER_HIT["tgt"], (s - 0.5) / 0.5)
        p = tuple(a + (b - a) * min(1.0, max(0.0, s)) for a, b in zip(HAMMER_UP["pole"], HAMMER_HIT["pole"]))
        keys["armR"].append((f, {"space": "chest", "tgt": t, "pole": p, "twist": 0}))
        bx, by, bz = HAMMER_BRACE["tgt"]
        keys["armL"].append((f, {**HAMMER_BRACE, "tgt": (bx, by + 0.03 * jolt, bz - 0.02 * jolt)}))
        keys["footL"].append((f, (0.12, 0.05, 0.0)))
        keys["footR"].append((f, (-0.10, 0.06, 0.0)))
    return {"frames": frames, "breath": 0.4, "breath_frames": frames, **keys}


# The Aquatic Centre's officials (31 October 2026, the creator: "two officials, very grumpy and tough … sit down and make simple
# animations of them looking around … their eyebrows always almost in a mad position", the brows the Meshy texture's own). They sit
# at the officials' table, the forearms on it and the hands flat (`"level"`), the hips SEAT back and down, and glare round the hall.
DESK = {"space": "chest", "tgt": (0.30, -0.76, -0.26), "pole": (0.8, 0.5, -0.5), "twist": 0, "level": 1.0}  # a hand flat on the desk
DESK_IN = {"space": "chest", "tgt": (0.06, -0.74, -0.38), "pole": (0.8, 0.5, -0.5), "twist": 0, "level": 1.0}  # in toward the middle
TAP = {"space": "chest", "tgt": (0.30, -0.76, -0.16), "pole": (0.8, 0.5, -0.5), "twist": 0, "level": 1.0}  # lifted to drum the desk


def seated(frames, feet=(SEAT["feet"], 0.04, 0.0)):
    return {
        "frames": frames,
        "breath_frames": 72,
        "hips": [(0, SEAT["hips"]), (frames, SEAT["hips"])],
        "footL": [(0, feet), (frames, feet)],
        "footR": [(0, feet), (frames, feet)],
    }


def judge_watch_clip():
    """JudgeWatch (the Chief Judge, 12 s): sitting bolt upright at the table, both hands flat on it, glaring. The head turns
    slowly to her left and holds (nothing escapes her), comes back past the middle to her right and holds; she leans in over the
    desk with a squint at something in the pool (the head down and forward), straightens, and shakes her head slowly three
    times: disgraceful. The right hand drums the desk twice while she waits."""
    n = 288
    c = seated(n)
    c["hips_turn"] = [(0, (0, -4, 0)), (n, (0, -4, 0))]
    c["spine"] = [(0, (0, -2, 0)), (110, (0, -2, 0)), (130, (0, 16, 0)), (168, (0, 16, 0)), (186, (0, -2, 0)), (n, (0, -2, 0))]
    c["head"] = [
        (0, (0, 2, 0)), (24, (0, 2, 0)), (50, (38, 0, 3)), (82, (38, 0, 3)), (104, (-34, 2, -3)),
        (128, (-34, 6, -3)), (140, (0, 14, 0)), (168, (0, 14, 0)), (190, (0, 4, 0)),
        (204, (14, 4, 0)), (216, (-14, 4, 0)), (228, (14, 4, 0)), (240, (-14, 4, 0)), (252, (12, 4, 0)), (264, (0, 2, 0)), (n, (0, 2, 0)),
    ]
    c["shrug"] = [(0, 0.15), (n, 0.15)]
    c["armL"] = [(0, DESK), (n, DESK)]
    c["armR"] = [(0, DESK), (30, DESK), (34, TAP), (38, DESK), (42, TAP), (46, DESK), (50, TAP), (54, DESK), (190, DESK),
                 (194, TAP), (198, DESK), (202, TAP), (206, DESK), (n, DESK)]
    return c


def starter_glare_clip():
    """StarterGlare (the Starter, 10 s): slumped forward on his forearms like a bulldog, the hands in toward each other on the
    desk. He glares to his right and holds it, snaps his head round to the left as if he heard someone run on the deck, the
    shoulders up in outrage, holds, lets them down with a huff (the chest rising and falling), then a slow scan back to the front
    and a lean back with the hands flat."""
    n = 240
    c = seated(n)
    c["breath"] = 1.6
    c["hips_turn"] = [(0, (0, 6, 0)), (n, (0, 6, 0))]
    c["spine"] = [(0, (0, 10, 0)), (60, (-6, 10, 0)), (76, (8, 6, 0)), (120, (8, 6, 0)), (150, (0, 10, 0)),
                  (190, (0, 2, 0)), (214, (0, 2, 0)), (n, (0, 10, 0))]
    c["head"] = [(0, (0, -6, 0)), (20, (0, -6, 0)), (40, (-42, -4, -4)), (64, (-42, -4, -4)), (70, (40, -8, 5)),
                 (118, (40, -8, 5)), (150, (10, -6, 0)), (176, (-12, -6, 0)), (200, (0, -2, 0)), (n, (0, -6, 0))]
    c["shrug"] = [(0, 0.2), (66, 0.2), (72, 0.9), (116, 0.9), (124, 1.0), (134, 0.2), (n, 0.2)]
    c["armL"] = [(0, DESK_IN), (180, DESK_IN), (196, DESK), (216, DESK), (232, DESK_IN), (n, DESK_IN)]
    c["armR"] = [(0, DESK_IN), (180, DESK_IN), (196, DESK), (216, DESK), (232, DESK_IN), (n, DESK_IN)]
    return c


# The Aquatic Centre's crowd (31 October 2026): five Meshy spectators, never animated by a skeleton in the game. Two poses each,
# baked into still, very low meshes (crowd_bake.py): sitting with the hands on the thighs, and up off the seat's edge with both
# arms thrown up in a V. The game swaps one for the other when the wave or a cheer comes through.
CHEER_UP = {"space": "chest", "tgt": (0.40, -0.12, 0.90), "pole": (1.0, 0.2, 0.0), "twist": 0}


def crowd_sit_clip():
    c = seated(2)
    c["breath"] = 0.0
    c["spine"] = [(0, (0, 6, 0)), (2, (0, 6, 0))]
    c["head"] = [(0, (0, 4, 0)), (2, (0, 4, 0))]
    c["armL"] = [(0, SIT_HANDS), (2, SIT_HANDS)]
    c["armR"] = [(0, SIT_HANDS), (2, SIT_HANDS)]
    return c


def crowd_cheer_clip():
    c = seated(2)
    c["breath"] = 0.0
    lift = (SEAT["hips"][0], SEAT["hips"][1] - 0.04, SEAT["hips"][2] + 0.06)
    c["hips"] = [(0, lift), (2, lift)]
    c["spine"] = [(0, (0, -8, 0)), (2, (0, -8, 0))]
    c["head"] = [(0, (0, -12, 0)), (2, (0, -12, 0))]
    c["shrug"] = [(0, 0.6), (2, 0.6)]
    c["armL"] = [(0, CHEER_UP), (2, CHEER_UP)]
    c["armR"] = [(0, CHEER_UP), (2, CHEER_UP)]
    return c


# ---- The fly on the main menu (2 January 2027) -----------------------------------------------------------------------------
# The creator: "if I click on the character, the character reacts … like if a fly was flying through the character". A one-shot
# of 3.6 s at 20 fps, so that every time the menu's fly is written to is a whole frame. Places are in metres on Coach Waters
# ("body": x out from the hand's own side, y back, z up), since a clap meets in one place however the body bends; "fingers" and
# "palm" lay the hand (the same axes), the forearm rolling with it.
#
# Where things are at the fly's times, in metres in the model's own frame (x to his left, y up, z forward), measured on the
# file (the wrist; the middle of the palm about 7 cm further along the fingers):
#     0.95 s  right hand across his face   wrist (0.00, 1.36, 0.38)    middle of the hand (0.04, 1.42, 0.43)
#     1.55 s  left hand up over his head   wrist (0.34, 1.60, 0.15)    middle of the hand (0.35, 1.68, 0.17)
#     2.20 s  the clap                     wrists (±0.06, 1.26, 0.37)  the palms meet at (0.00, 1.32, 0.43)
#     2.80 s  the hands opening            wrists (±0.10, 1.25, 0.37)  the fly's place between them (0.00, 1.31, 0.44)
#     3.00 s  the top of his cap           (-0.01, 1.73, -0.07)
FPS_SWAT = 20


def swat_clip():
    """SwatFly (one shot, 72 frames at 20 fps, 3.6 s), from IdleScan's first frame and back to it. 0 to 0.8 s he hears it: a
    small start with the shoulders up, the head turning and tilting after something that circles him (left, over, right).
    0.95 s the right hand swats across in front of his face from his right to his left, the whole body behind it, after a
    wind-up. 1.55 s the left hand swats up beside the top of his head, leaning back, the right heel off the floor. 2.20 s both
    hands clap in front of his face and stay closed; he freezes, pleased with himself. 2.80 s he opens them a little and
    looks in, looks up over his cap from 3.0 s, then puts the arms down, shakes his head and stands as before."""
    frames = 72

    def hand(x, y, z, pole, fingers=None, palm=None):
        spec = {"space": "body", "tgt": (x, y, z), "pole": pole, "twist": 0}
        if fingers:
            spec["fingers"], spec["palm"] = fingers, palm
        return spec

    ready = {"space": "chest", "tgt": (0.30, -0.55, -0.50), "pole": (0.9, 0.5, -0.6), "twist": 0}
    jump = {"space": "chest", "tgt": (0.62, -0.32, -0.42), "pole": (1.0, 0.4, -0.3), "twist": 0}
    out_pole, low_pole = (1.0, 0.1, -0.5), (0.8, 0.5, -0.6)
    cocked = hand(0.54, -0.04, 1.39, (0.5, 0.6, -0.6), (0.25, -0.1, 0.96), (-0.25, -0.96, -0.05))
    further = hand(0.57, 0.01, 1.41, (0.5, 0.6, -0.6), (0.35, 0.05, 0.93), (-0.25, -0.96, -0.05))
    across = hand(0.02, -0.38, 1.36, (1.0, -0.1, -0.6), (-0.30, -0.45, 0.84), (-0.90, 0.10, -0.25))
    through = hand(-0.20, -0.34, 1.21, (0.9, -0.1, -0.5), (-0.90, -0.30, 0.25), (-0.15, 0.35, -0.92))
    trail = hand(-0.13, -0.34, 1.13, (0.8, 0.2, -0.6))
    wide = hand(0.47, -0.22, 1.33, low_pole, (0.05, -0.55, 0.83), (-1.0, -0.05, 0.03))
    wider = hand(0.53, -0.18, 1.35, low_pole, (0.15, -0.45, 0.88), (-1.0, -0.15, 0.08))
    clap = hand(0.056, -0.37, 1.255, out_pole, (-0.04, -0.55, 0.83), (-1.0, 0.0, -0.05))
    squeeze = hand(0.052, -0.365, 1.24, out_pole, (-0.04, -0.52, 0.85), (-1.0, 0.0, -0.05))
    peek = hand(0.118, -0.37, 1.245, out_pole, (-0.12, -0.72, 0.68), (-0.70, -0.05, 0.71))
    keys = {
        "hips": [(0, (0, 0, 0)), (3, (0, 0.01, -0.035)), (5, (0, 0.02, -0.01)), (13, (0, 0.01, -0.02)),
                 (16, (-0.03, 0.02, -0.045)), (19, (0.03, -0.025, -0.05)), (21, (0.045, -0.03, -0.055)),
                 (24, (0.01, -0.01, -0.035)), (28, (0.01, -0.01, -0.07)), (31, (-0.01, 0.05, 0.0)), (34, (-0.02, 0.065, -0.005)),
                 (38, (0, 0.02, -0.03)), (41, (0, 0.03, -0.06)), (44, (0, -0.015, -0.02)), (46, (0, -0.01, -0.045)),
                 (49, (0, 0, -0.012)), (55, (0, 0, -0.015)), (57, (0, -0.02, -0.045)), (60, (0, 0.015, -0.01)),
                 (63, (0, 0.01, -0.015)), (67, (0, 0, -0.025)), (72, (0, 0, 0))],
        "hips_turn": [(0, (0, 0, 0)), (13, (0, 0, 0)), (16, (-10, 0, 0)), (19, (10, 0, 0)), (21, (14, 0, 0)), (25, (0, 0, 0)),
                      (31, (-6, 0, 0)), (38, (0, 0, 0)), (72, (0, 0, 0))],
        "spine": [(0, (0, 0, 0)), (3, (0, -6, 0)), (6, (10, -3, -5)), (9, (0, -8, 0)), (12, (-10, -3, 5)), (16, (-24, -4, 2)),
                  (19, (18, 7, -3)), (21, (27, 9, -4)), (24, (10, 3, 0)), (28, (10, 8, 6)), (31, (-8, -13, -7)),
                  (34, (-10, -16, -8)), (38, (0, -2, 0)), (41, (0, -11, 0)), (44, (0, 8, 0)), (46, (0, 10, 0)),
                  (49, (0, -8, 0)), (55, (0, -7, 0)), (57, (0, 10, 0)), (60, (0, -9, 0)), (63, (0, -8, 0)),
                  (68, (0, 2, 0)), (72, (0, 0, 0))],
        "head": [(0, (0, 0, 0)), (3, (0, -12, 0)), (6, (30, -6, 14)), (9, (4, -26, 0)), (12, (-30, -10, -14)),
                 (14, (-36, -2, -10)), (17, (-28, -6, -6)), (19, (6, -8, 2)), (21, (26, 2, 8)), (25, (14, -14, 6)),
                 (28, (14, -16, 4)), (31, (10, -18, -16)), (34, (6, -22, -18)), (38, (0, -6, 0)), (41, (0, -6, 0)),
                 (44, (0, 2, 0)), (49, (0, -8, 7)), (54, (0, -7, 7)), (57, (0, 27, 0)), (60, (0, -30, 0)), (63, (4, -30, 5)),
                 (65, (18, -2, 0)), (67, (-17, 2, 0)), (69, (11, 2, 0)), (72, (0, 0, 0))],
        "shrug": [(0, 0.0), (3, 1.0), (6, 0.8), (13, 0.6), (19, 0.35), (28, 0.2), (31, 0.7), (38, 0.3), (41, 0.3), (44, 0.8),
                  (49, 0.25), (57, 0.5), (63, 0.35), (68, 0.0), (72, 0.0)],
        "armR": [(0, HANGING), (3, jump), (7, ready), (12, ready), (16, cocked), (17, further), (19, across), (21, through),
                 (24, trail), (28, hand(0.36, -0.20, 1.00, low_pole)), (31, hand(0.62, -0.06, 1.12, low_pole)),
                 (34, hand(0.64, -0.03, 1.08, low_pole)), (38, wide), (41, wider), (44, clap), (46, squeeze), (49, clap),
                 (54, clap), (57, peek), (63, peek), (69, HANGING), (72, HANGING)],
        "armL": [(0, HANGING), (3, jump), (7, ready), (12, ready), (16, hand(0.24, -0.30, 1.08, low_pole)),
                 (19, hand(0.34, -0.12, 0.98, low_pole)), (21, hand(0.42, 0.02, 0.99, low_pole)),
                 (25, hand(0.36, -0.12, 0.98, low_pole)), (28, hand(0.40, -0.24, 0.94, low_pole)),
                 (31, hand(0.33, -0.13, 1.61, (1.0, 0.2, -0.1), (-0.15, -0.10, 0.98), (-0.25, -0.96, -0.12))),
                 (34, hand(0.34, 0.03, 1.59, (1.0, 0.2, -0.1), (-0.10, 0.35, 0.93), (-0.30, -0.89, 0.34))),
                 (38, wide), (41, wider), (44, clap), (46, squeeze), (49, clap), (54, clap), (57, peek), (63, peek),
                 (69, HANGING), (72, HANGING)],
        "footL": [(0, (0, 0, 0)), (72, (0, 0, 0))],
        # the heel comes up as he leans back, the ball of the foot staying down
        "footR": [(0, (0, 0, 0)), (28, (0, 0, 0)), (31, (0, 0, 0.078)), (34, (0, 0, 0.086)), (38, (0, 0, 0)), (72, (0, 0, 0))],
        "pointR": [(0, 0.0), (28, 0.0), (31, 20.0), (34, 22.0), (38, 0.0), (72, 0.0)],
    }
    return {"frames": frames, "fps": FPS_SWAT, "loop": False, "breath": 0.0, "ends": "IdleScan", **keys}


def keyed_value(table, f):
    """A value eased between (frame, value) keys (numbers or tuples), for the clips above that build their keys a frame at
    a time."""
    if f <= table[0][0]:
        v = table[0][1]
    elif f >= table[-1][0]:
        v = table[-1][1]
    else:
        for (fa, va), (fb, vb) in zip(table, table[1:]):
            if fa <= f <= fb:
                u = (f - fa) / (fb - fa)
                u = u * u * (3 - 2 * u)
                if isinstance(va, tuple):
                    v = tuple(a + (b - a) * u for a, b in zip(va, vb))
                else:
                    v = va + (vb - va) * u
                break
    return tuple(v) if isinstance(v, tuple) else v


CLIPS = {
    # What every character does, made on the Coach and moved to the others (transplant_clips.py).
    "shared": {
        "Panic": panic_clip(),
        "Swim": swim_clip(),
        # The Aqua Disco's three dances (16 October 2026), for the swimmers in its class and Valentina, the instructor.
        "DanceRight": dance_clip("right"),
        "DanceLeft": dance_clip("left"),
        "DanceBoth": dance_clip("both"),
    },
    # Senior Aqua Fit's swimmers (16 October 2026): made on a scratch copy of the Coach and moved to the four seniors.
    "senior": {
        "StoopedWalk": stooped_walk_clip(),
        "StoopedIdle": stooped_idle_clip(),
        "Sit": sit_clip(),
        "WheelPush": wheel_push_clip(),
        "StandUp": stand_up_clip(),
    },
    # The Lazy River's tube riders (17 October 2026): made on a scratch copy of the Coach, moved to every guest who rides.
    "tube": {
        "TubeFloat": tube_float_clip(),
        "TubeBoard": tube_board_clip(),
    },
    # The Rooftop Pool's DJ (17 October 2026): made on his own body, behind his booth.
    "dj": {
        "DJ": dj_clip(),
    },
    # The Rooftop Pool's bartender (17 October 2026): made on his own body, behind his bar.
    "bartender": {
        "Shake": shake_clip(),
    },
    # The Aquatic Centre's officials at their table (31 October 2026), each made on his or her own body.
    "judge": {
        "JudgeWatch": judge_watch_clip(),
    },
    "starter": {
        "StarterGlare": starter_glare_clip(),
    },
    # The Aquatic Centre's crowd (31 October 2026): two still poses, baked into meshes by crowd_bake.py.
    "crowd": {
        "CrowdSit": crowd_sit_clip(),
        "CrowdCheer": crowd_cheer_clip(),
    },
    # The main menu's fly (2 January 2027), Coach Waters' alone: a table of its own, since it is made at 20 fps (the file's
    # other clips, read in at 24, would change their lengths if they were written out with it; only SwatFly is transplanted).
    "menu": {
        "SwatFly": swat_clip(),
    },
    # What only Coach Waters does.
    "coach": {
        "SwimRing": swim_ring_clip(),
        # The Mountain Hot Springs' icy deck (18 October 2026): running on the ice, and skidding on it.
        "IceSkate": ice_skate_clip(),
        "IceSlide": ice_slide_clip(),
        # Trouble (21 October 2026): the jolt when it starts, freaking out when it is left alone, heaving at a heavy job.
        "Startle": startle_clip(),
        "FreakOut": freak_out_clip(),
        "Haul": haul_clip(),
        # The massage table (23 October 2026): working a swimmer's back, hands in turn like a cook chopping a salad.
        "Massage": massage_clip(),
        # The leaking tank (5 December 2026): hanging from the overhead pipe (not grounded), and pounding the tank.
        "PoleHang": pole_hang_clip(),
        "Hammer": hammer_clip(),
    },
    # The Mountain Hot Springs' guests (18 October 2026): cold, waiting in the snow. Made on a scratch copy of the Coach and moved
    # to every guest who waits there (transplant_clips.py).
    "cold": {
        "ColdHug": cold_hug_clip(),
    },
    # The Rooftop Pool's selfie on the infinity edge (4 November 2026): made on a scratch copy of the Coach and moved to the five
    # generic swimmers, the rooftop's guests (transplant_clips.py).
    "selfie": {
        "Selfie": selfie_clip(),
        "SelfieWobble": selfie_wobble_clip(),
    },
    "marco": {
        # Impatient, waiting to be given a lane: a long look at his watch, a sigh, looking around for whoever is coming, the
        # foot tapping, a second quick look at the watch.
        "WaitWatch": {
            "frames": 240,
            "hips": [(0, (0, 0, 0)), (100, (0, 0, 0)), (122, (0.014, 0.0, -0.006)), (188, (0.014, 0.0, -0.006)), (210, (0, 0, 0)), (240, (0, 0, 0))],
            "hips_turn": [(0, (0, 0, 0)), (100, (0, 0, 0)), (122, (0, 0, 2.5)), (188, (0, 0, 2.5)), (210, (0, 0, 0)), (240, (0, 0, 0))],
            "head": [(0, (0, 0, 0)), (110, (0, 0, 0)), (122, (46, -3, 0)), (136, (46, -3, 0)), (156, (-50, -2, 0)), (170, (-50, -2, 0)), (188, (0, 0, 0)), (240, (0, 0, 0))],
            "look": [(0, 0), (22, 0), (42, 1), (86, 1), (104, 0), (188, 0), (196, 1), (216, 1), (232, 0), (240, 0)],
            "look_wrist": "L",
            "spine": [(0, (0, 0, 0)), (100, (0, 0, 0)), (122, (10, 0, 0)), (136, (10, 0, 0)), (156, (-12, 0, 0)), (170, (-12, 0, 0)), (190, (0, 0, 0)), (240, (0, 0, 0))],
            "shrug": [(0, 0), (84, 0), (92, 1), (100, 1), (110, 0), (240, 0)],
            "armL": [
                (0, HANGING),
                (20, HANGING),
                (42, {"space": "chest", "tgt": (-0.30, -0.52, -0.15), "pole": (0.3, 0.2, -1.0), "twist": 0}),
                (88, {"space": "chest", "tgt": (-0.30, -0.52, -0.15), "pole": (0.3, 0.2, -1.0), "twist": 0}),
                (112, HANGING),
                (188, HANGING),
                (198, {"space": "chest", "tgt": (-0.30, -0.52, -0.15), "pole": (0.3, 0.2, -1.0), "twist": 0}),
                (216, {"space": "chest", "tgt": (-0.30, -0.52, -0.15), "pole": (0.3, 0.2, -1.0), "twist": 0}),
                (232, HANGING),
                (240, HANGING),
            ],
            "armR": [
                (0, HANGING),
                (96, HANGING),
                (112, {"space": "chest", "tgt": (0.10, 0.04, -0.72), "pole": (1.0, 0.5, 0.0), "twist": 0}),
                (186, {"space": "chest", "tgt": (0.10, 0.04, -0.72), "pole": (1.0, 0.5, 0.0), "twist": 0}),
                (206, HANGING),
                (240, HANGING),
            ],
            "footR": [
                (0, (0, 0, 0)), (124, (0, 0, 0)), (128, (0.04, 0, 0.05)), (132, (0.04, 0, 0)), (136, (0.04, 0, 0.05)),
                (140, (0.04, 0, 0)), (144, (0.04, 0, 0.05)), (148, (0.04, 0, 0)), (156, (0, 0, 0)), (240, (0, 0, 0)),
            ],
        },
    },
    "berta": {
        # A friendly senior waiting for her lane: hands clasped over her belly, rocking gently from foot to foot, looking
        # about with interest, a pat of her flowered cap, and a little wave at someone she knows.
        "WaitChat": {
            "frames": 240,
            "hips": [(0, (0, 0, 0)), (24, (0.02, 0, -0.004)), (72, (-0.02, 0, -0.004)), (120, (0.02, 0, -0.004)), (168, (-0.02, 0, -0.004)), (216, (0.02, 0, -0.004)), (240, (0, 0, 0))],
            "hips_turn": [(0, (0, 0, 0)), (24, (0, 0, 2.5)), (72, (0, 0, -2.5)), (120, (0, 0, 2.5)), (168, (0, 0, -2.5)), (216, (0, 0, 2.5)), (240, (0, 0, 0))],
            "head": [(0, (0, 0, 0)), (20, (0, 0, 0)), (44, (-38, -2, 0)), (72, (-38, -2, 0)), (100, (30, -3, 0)), (124, (30, -3, 0)), (140, (4, -6, 0)), (150, (4, -6, 0)),
                     (176, (-12, -3, 0)), (200, (22, -2, 0)), (222, (0, 0, 0)), (240, (0, 0, 0))],
            "spine": [(0, (0, 0, 0)), (44, (-8, 0, 0)), (72, (-8, 0, 0)), (100, (6, 0, 0)), (124, (6, 0, 0)), (150, (0, 0, 0)), (240, (0, 0, 0))],
            "armL": [(0, "clasp"), (240, "clasp")],
            "armR": [
                (0, "clasp"), (130, "clasp"),
                (148, {"space": "head", "tgt": (1.15, 0.1, 1.0), "pole": (1.0, 0.5, -0.4), "twist": 0}),
                (158, {"space": "head", "tgt": (1.05, 0.15, 1.1), "pole": (1.0, 0.5, -0.4), "twist": 0}),
                (166, {"space": "head", "tgt": (1.15, 0.1, 1.0), "pole": (1.0, 0.5, -0.4), "twist": 0}),
                (186, "clasp"), (192, "clasp"),
                (204, {"space": "chest", "tgt": (0.50, -0.45, 0.10), "pole": (0.6, 0.6, -1.0), "twist": 0}),
                (210, {"space": "chest", "tgt": (0.62, -0.42, 0.16), "pole": (0.6, 0.6, -1.0), "twist": 0}),
                (216, {"space": "chest", "tgt": (0.46, -0.45, 0.12), "pole": (0.6, 0.6, -1.0), "twist": 0}),
                (222, {"space": "chest", "tgt": (0.62, -0.42, 0.16), "pole": (0.6, 0.6, -1.0), "twist": 0}),
                (228, "clasp"), (240, "clasp"),
            ],
        },
    },
    "nico": {
        # A kid who cannot keep still: bouncing on his knees, arms swinging, craning around, then a hand shot up high so
        # that whoever hands out the lanes sees him.
        "WaitFidget": {
            "frames": 192,
            "breath_frames": 24,
            "hips": [(0, (0, 0, 0)), (12, (0, 0, -0.03)), (24, (0, 0, 0)), (36, (0, 0, -0.03)), (48, (0, 0, 0)), (60, (0, 0, -0.03)), (72, (0, 0, 0)),
                     (84, (0, 0, -0.03)), (96, (0, 0, 0)), (108, (0, 0, -0.045)), (120, (0, 0, 0.0)), (132, (0, 0, -0.045)), (144, (0, 0, 0)), (156, (0, 0, -0.03)), (168, (0, 0, 0)), (180, (0, 0, -0.03)), (192, (0, 0, 0))],
            "head": [(0, (0, 0, 0)), (16, (-30, -8, -4)), (40, (-30, -8, -4)), (56, (26, -12, 4)), (80, (26, -12, 4)), (96, (0, -14, 0)), (150, (0, -14, 0)), (166, (0, 0, 0)), (192, (0, 0, 0))],
            "spine": [(0, (0, 0, 0)), (16, (-10, 0, 0)), (40, (-10, 0, 0)), (56, (10, 0, 0)), (80, (10, 0, 0)), (96, (0, 0, 0)), (192, (0, 0, 0))],
            "armL": [
                (0, HANGING), (6, {"space": "chest", "tgt": (0.12, 0.30, -0.9), "pole": (0.3, 0.7, -0.2), "twist": 0}),
                (18, {"space": "chest", "tgt": (0.12, -0.30, -0.88), "pole": (0.3, 0.7, -0.2), "twist": 0}),
                (30, {"space": "chest", "tgt": (0.12, 0.30, -0.9), "pole": (0.3, 0.7, -0.2), "twist": 0}),
                (42, {"space": "chest", "tgt": (0.12, -0.30, -0.88), "pole": (0.3, 0.7, -0.2), "twist": 0}),
                (54, {"space": "chest", "tgt": (0.12, 0.30, -0.9), "pole": (0.3, 0.7, -0.2), "twist": 0}),
                (66, {"space": "chest", "tgt": (0.12, -0.30, -0.88), "pole": (0.3, 0.7, -0.2), "twist": 0}),
                (84, HANGING), (192, HANGING),
            ],
            "armR": [
                (0, HANGING), (6, {"space": "chest", "tgt": (0.12, -0.30, -0.88), "pole": (0.3, 0.7, -0.2), "twist": 0}),
                (18, {"space": "chest", "tgt": (0.12, 0.30, -0.9), "pole": (0.3, 0.7, -0.2), "twist": 0}),
                (30, {"space": "chest", "tgt": (0.12, -0.30, -0.88), "pole": (0.3, 0.7, -0.2), "twist": 0}),
                (42, {"space": "chest", "tgt": (0.12, 0.30, -0.9), "pole": (0.3, 0.7, -0.2), "twist": 0}),
                (54, {"space": "chest", "tgt": (0.12, -0.30, -0.88), "pole": (0.3, 0.7, -0.2), "twist": 0}),
                (66, {"space": "chest", "tgt": (0.12, 0.30, -0.9), "pole": (0.3, 0.7, -0.2), "twist": 0}),
                (84, HANGING), (100, HANGING),
                (116, {"space": "chest", "tgt": (0.20, -0.10, 0.99), "pole": (0.8, 0.9, 0.0), "twist": 0}),
                (124, {"space": "chest", "tgt": (0.06, -0.10, 0.99), "pole": (0.8, 0.9, 0.0), "twist": 0}),
                (132, {"space": "chest", "tgt": (0.24, -0.10, 0.98), "pole": (0.8, 0.9, 0.0), "twist": 0}),
                (140, {"space": "chest", "tgt": (0.06, -0.10, 0.99), "pole": (0.8, 0.9, 0.0), "twist": 0}),
                (148, {"space": "chest", "tgt": (0.24, -0.10, 0.98), "pole": (0.8, 0.9, 0.0), "twist": 0}),
                (168, HANGING), (192, HANGING),
            ],
        },
    },
    "valentina": {
        # The aqua-aerobics instructor warming up while she waits: a stretch overhead, side bends, shoulder rolls, hands on
        # her hips and a hip circle, and a look round at who is here.
        "WaitWarmUp": {
            "frames": 288,
            "hips": [(0, (0, 0, 0)), (150, (0, 0, 0)), (160, (0.03, 0, 0)), (172, (0, 0.03, 0)), (184, (-0.03, 0, 0)), (196, (0, -0.03, 0)), (208, (0.03, 0, 0)), (220, (0, 0.03, 0)), (232, (-0.03, 0, 0)), (244, (0, -0.03, 0)), (256, (0, 0, 0)), (288, (0, 0, 0))],
            "head": [(0, (0, 0, 0)), (30, (0, -6, 0)), (84, (0, -6, 0)), (108, (0, 0, 0)), (150, (0, 0, 0)), (160, (30, 0, 0)), (190, (30, 0, 0)), (220, (-32, 0, 0)), (250, (-32, 0, 0)), (268, (0, 0, 0)), (288, (0, 0, 0))],
            "spine": [(0, (0, 0, 0)), (30, (0, -6, 0)), (44, (0, -6, -14)), (62, (0, -6, 14)), (80, (0, -6, 0)), (108, (0, 0, 0)), (288, (0, 0, 0))],
            "shrug": [(0, 0), (110, 0), (116, 1), (122, 0), (128, 1), (134, 0), (140, 1), (146, 0), (288, 0)],
            "armL": [
                (0, HANGING), (30, {"space": "chest", "tgt": (0.04, -0.05, 0.98), "pole": (0.2, 1.0, 0.0), "twist": 0}),
                (80, {"space": "chest", "tgt": (0.04, -0.05, 0.98), "pole": (0.2, 1.0, 0.0), "twist": 0}),
                (108, HANGING), (150, HANGING),
                (166, {"space": "chest", "tgt": (0.06, 0.05, -0.72), "pole": (1.0, 0.5, 0.0), "twist": 0}),
                (262, {"space": "chest", "tgt": (0.06, 0.05, -0.72), "pole": (1.0, 0.5, 0.0), "twist": 0}),
                (280, HANGING), (288, HANGING),
            ],
            "armR": [
                (0, HANGING), (30, {"space": "chest", "tgt": (0.04, -0.05, 0.98), "pole": (0.2, 1.0, 0.0), "twist": 0}),
                (80, {"space": "chest", "tgt": (0.04, -0.05, 0.98), "pole": (0.2, 1.0, 0.0), "twist": 0}),
                (108, HANGING), (150, HANGING),
                (166, {"space": "chest", "tgt": (0.06, 0.05, -0.72), "pole": (1.0, 0.5, 0.0), "twist": 0}),
                (262, {"space": "chest", "tgt": (0.06, 0.05, -0.72), "pole": (1.0, 0.5, 0.0), "twist": 0}),
                (280, HANGING), (288, HANGING),
            ],
        },
    },
    "bruno": {
        # A nervous beginner who has never done this: arms hugged round himself, a tug at his goggles, a check of the life
        # vest strap, weight shifting from foot to foot, quick worried glances round, shoulders up by his ears.
        "WaitNervous": {
            "frames": 240,
            "breath_frames": 24,
            "hips": [(0, (0, 0, 0)), (20, (0.016, 0, -0.004)), (60, (-0.016, 0, -0.004)), (100, (0.016, 0, -0.004)), (140, (-0.016, 0, -0.004)), (180, (0.016, 0, -0.004)), (220, (-0.016, 0, -0.004)), (240, (0, 0, 0))],
            "hips_turn": [(0, (0, 0, 0)), (20, (0, 0, 2)), (60, (0, 0, -2)), (100, (0, 0, 2)), (140, (0, 0, -2)), (180, (0, 0, 2)), (220, (0, 0, -2)), (240, (0, 0, 0))],
            "head": [(0, (0, 4, 0)), (24, (0, 4, 0)), (34, (-40, 2, 0)), (46, (-40, 2, 0)), (58, (36, 2, 0)), (70, (36, 2, 0)), (84, (0, 8, 0)), (150, (0, 8, 0)), (160, (-44, 0, 0)), (170, (-44, 0, 0)), (182, (24, 0, 0)), (192, (24, 0, 0)), (206, (0, 4, 0)), (240, (0, 4, 0))],
            "spine": [(0, (0, 6, 0)), (84, (0, 6, 0)), (240, (0, 6, 0))],
            "shrug": [(0, 0.5), (240, 0.5)],
            "armL": [
                (0, "hug"), (84, "hug"),
                (100, {"space": "head", "tgt": (0.95, -0.8, -0.5), "pole": (0.8, 0.3, -0.8), "twist": 0}),
                (124, {"space": "head", "tgt": (0.95, -0.8, -0.5), "pole": (0.8, 0.3, -0.8), "twist": 0}),
                (140, "hug"), (240, "hug"),
            ],
            "armR": [
                (0, "hug"), (84, "hug"),
                (100, {"space": "head", "tgt": (0.95, -0.8, -0.5), "pole": (0.8, 0.3, -0.8), "twist": 0}),
                (112, {"space": "head", "tgt": (0.95, -0.8, -0.5), "pole": (0.8, 0.3, -0.8), "twist": 0}),
                (132, {"space": "chest", "tgt": (-0.25, -0.50, -0.30), "pole": (0.5, 0.3, -1.0), "twist": 0}),
                (150, {"space": "chest", "tgt": (-0.25, -0.50, -0.30), "pole": (0.5, 0.3, -1.0), "twist": 0}),
                (166, "hug"), (240, "hug"),
            ],
        },
    },
}


# ---- the rig -----------------------------------------------------------------------------------------------------------
args = common.script_args()
who = common.option(args, "--character")
only = common.option(args, "--only")
src, dst = args[0], args[1]
if who not in CLIPS:
    raise SystemExit(f"--character must be one of {sorted(CLIPS)}")
todo = {n: c for n, c in CLIPS[who].items() if not only or n in only.split(",")}


def smooth(u):
    u = max(0.0, min(1.0, u))
    return u * u * u * (u * (u * 6 - 15) + 10)


def between(keys, t):
    """The two keys' values around frame t and the eased fraction from the first to the second."""
    if t <= keys[0][0]:
        return keys[0][1], keys[0][1], 0.0
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t <= t1:
            return v0, v1, smooth((t - t0) / (t1 - t0))
    return keys[-1][1], keys[-1][1], 0.0


def lerp(a, b, u):
    if isinstance(a, (tuple, list)):
        return tuple(x + (y - x) * u for x, y in zip(a, b))
    return a + (b - a) * u


def rot(axis, angle):
    return Matrix.Rotation(angle, 3, axis)


def rot_part(matrix):
    return matrix.to_3x3().to_quaternion().to_matrix()


def turn_of(yaw_pitch_roll):
    yaw, pitch, roll = (math.radians(v) for v in yaw_pitch_roll)
    return rot("Z", yaw) @ rot("X", pitch) @ rot("Y", roll)


common.clean_scene()
common.import_model(src)
scene = bpy.context.scene
arm = next((o for o in scene.objects if o.type == "ARMATURE"), None)
if arm is None:
    raise SystemExit("No armature in " + src)
pose = arm.pose.bones
bones = common.humanoid_bones(arm)
hips, chest, neck, head, spine = bones["hips"], bones["chest"], bones["neck"], bones["head"], bones["spine"]
sides = {"L": bones["left"], "R": bones["right"]}
for pb in pose:
    pb.rotation_mode = "QUATERNION"
W = arm.matrix_world  # armature space (centimetres) to metres


def world(p):
    return W @ p


arm.animation_data_create()
arm.animation_data.action = None
for t in arm.animation_data.nla_tracks:
    t.mute = True

out = {s: 1.0 if sides[s]["upper"].head_local.x > 0 else -1.0 for s in sides}
rest_dir = {
    s: {
        "upper": (f["fore"].head_local - f["upper"].head_local).normalized(),
        "fore": (f["hand"].head_local - f["fore"].head_local).normalized(),
        "thigh": (f["shin"].head_local - f["thigh"].head_local).normalized(),
        "shin": (f["foot"].head_local - f["shin"].head_local).normalized(),
    }
    for s, f in sides.items()
}
length = {
    s: {
        "upper": (world(f["fore"].head_local) - world(f["upper"].head_local)).length,
        "fore": (world(f["hand"].head_local) - world(f["fore"].head_local)).length,
        "thigh": (world(f["shin"].head_local) - world(f["thigh"].head_local)).length,
        "shin": (world(f["foot"].head_local) - world(f["shin"].head_local)).length,
    }
    for s, f in sides.items()
}
rests = {b.name: rot_part(b.matrix_local) for b in arm.data.bones}
ankle_rest = {s: world(f["foot"].head_local) for s, f in sides.items()}

# the head's box at rest, from the vertices the head bone owns
mesh = common.meshes()[0]
group = mesh.vertex_groups.get(head.name)
lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
for v in mesh.data.vertices:
    if any(g.group == group.index and g.weight > 0.5 for g in v.groups):
        p = mesh.matrix_world @ v.co
        lo = Vector(map(min, lo, p))
        hi = Vector(map(max, hi, p))
head_half = (hi - lo) / 2
head_centre = (hi + lo) / 2
head_pivot = world(head.head_local)


def set_orientation(bone, orientation):
    pb = pose[bone.name]
    m = orientation.to_4x4()
    m.translation = pb.matrix.translation
    pb.matrix = m
    bpy.context.view_layer.update()


def set_turn(bone, turn):
    set_orientation(bone, turn @ rests[bone.name])


def side_of(n, pole):
    """The part of `pole` at right angles to the line `n`: the way the middle joint of the chain sticks out."""
    side = pole - n * pole.dot(n)
    return side.normalized() if side.length > 1e-6 else Vector((0, 0, 1)) - n * n.z


def two_bone(root, end, a, b, pole):
    """Directions of the upper and lower bone that put the end of the chain on `end`, the middle joint toward `pole`."""
    to = end - root
    d = max(abs(a - b) + 1e-4, min(a + b - 1e-4, to.length))
    n = to.normalized()
    x = (a * a - b * b + d * d) / (2 * d)
    h = math.sqrt(max(a * a - x * x, 0.0))
    middle = root + n * x + side_of(n, pole) * h
    return (middle - root).normalized(), (root + n * d - middle).normalized()


def frame_of(direction, pole, other):
    """A frame with its y along the bone and its x toward the way the joint bends: `pole`, helped by the neighbouring bone's
    direction `other` (pointing so that it agrees with the pole in a bent joint). It turns smoothly with both, so a bone
    aimed by it never flips the way a shortest-turn rotation does near the opposite direction."""
    def across(v):
        return v - direction * v.dot(direction)

    x = across(pole) + 0.6 * across(other)
    x = x.normalized() if x.length > 1e-6 else side_of(direction, Vector((0, 0, 1)))
    c = x.cross(direction)
    return Matrix(((x.x, direction.x, c.x), (x.y, direction.y, c.y), (x.z, direction.z, c.z)))


ARM_POLE = Vector((0, 1, 0))  # an arm held out bends its elbow toward the back
LEG_POLE = Vector((0, -1, 0))  # a leg bends its knee forward


def aim(bone, direction, pole, other, rest_direction, rest_pole, rest_other, twist=0.0):
    """Orient the bone along `direction` with its bend toward `pole`, as it is at rest along `rest_direction`; `twist`
    turns it about its own axis. `other` is the direction of the bone next to it, up the chain for a lower bone and
    reversed for an upper one."""
    turn = frame_of(direction, pole, other) @ frame_of(rest_direction, rest_pole, rest_other).inverted()
    set_orientation(bone, Matrix.Rotation(twist, 3, direction) @ turn @ rests[bone.name])


def hang_spec(side):
    """The relaxed arm of the idle clips, as a wrist target in fractions of the reach."""
    a, b = length[side]["upper"], length[side]["fore"]
    wrist = Vector(
        (
            a * math.sin(HANG) + b * math.sin(FORE_HANG),
            -b * math.cos(FORE_HANG) * math.sin(BEND),
            -a * math.cos(HANG) - b * math.cos(FORE_HANG) * math.cos(BEND),
        )
    ) / (a + b)
    return {"space": "chest", "tgt": tuple(wrist), "pole": (0.3, 0.7, -0.2), "twist": 0}


POSES = {
    "clasp": {"space": "chest", "tgt": (-0.36, -0.60, -0.62), "pole": (0.6, 0.4, -1.0), "twist": 0},  # hands together over the belly
    "hug": {"space": "chest", "tgt": (-0.72, -0.50, -0.28), "pole": (0.3, 0.2, -1.0), "twist": 0},  # arms folded round himself
}


def spec_of(value, side):
    if value == HANGING:
        return hang_spec(side)
    return POSES[value] if isinstance(value, str) else value


def blend_specs(keys, t, side):
    a, b, u = between(keys, t)
    return spec_of(a, side), spec_of(b, side), u


def pose_frame(clip, t):
    def num(name, default):
        if name not in clip:
            return default
        a, b, u = between(clip[name], t)
        return lerp(a, b, u)

    breath = clip.get("breath", 1.0) * math.sin(2 * math.pi * t / clip.get("breath_frames", BREATH))
    for pb in pose:
        pb.location = (0, 0, 0)
        pb.rotation_quaternion = Quaternion((1, 0, 0, 0))
        pb.scale = (1, 1, 1)
    bpy.context.view_layer.update()

    # hips: where they go (the legs follow below) and how they turn
    move = Vector(num("hips", (0, 0, 0)))
    move.z += 0.0015 * breath
    hips_turn = turn_of(num("hips_turn", (0, 0, 0)))
    to_armature = W.to_3x3().inverted() @ move
    pose[hips.name].location = rests[hips.name].inverted() @ to_armature
    bpy.context.view_layer.update()
    set_turn(hips, hips_turn)

    # spine: the turn is shared up the chain, the chest takes all of it; a little breathing on top
    yaw, pitch, roll = num("spine", (0, 0, 0))
    count = len(spine)
    chest_turn = hips_turn
    for i, bone in enumerate(spine):
        share = (i + 1) / count
        total = hips_turn @ turn_of((yaw * share, pitch * share - 0.7 * share * breath, roll * share))
        set_turn(bone, total)
        chest_turn = total
    # shoulders follow the chest; a shrug lifts them
    shrug = num("shrug", 0.0)
    for side, f in sides.items():
        set_turn(f["shoulder"], chest_turn @ rot("Y", -out[side] * math.radians(10) * shrug))

    # where the left or right wrist is going, for the head to look at
    reach = {s: length[s]["upper"] + length[s]["fore"] for s in sides}

    def shoulder_at(side):
        return world(pose[sides[side]["upper"].name].matrix.translation)

    def chest_goal(side, spec):
        x, y, z = spec["tgt"]
        return shoulder_at(side) + chest_turn @ (Vector((out[side] * x, y, z)) * reach[side])

    head_yaw, head_pitch, head_roll = num("head", (0, 0, 0))
    weight = num("look", 0.0)
    look_side = clip.get("look_wrist")
    if look_side and weight > 0:
        a, b, u = blend_specs(clip["arm" + look_side], t, look_side)
        goal = chest_goal(look_side, a if u < 0.5 or b["space"] != "chest" else b)
        if a["space"] == "chest" and b["space"] == "chest":
            goal = chest_goal(look_side, a) * (1 - u) + chest_goal(look_side, b) * u
        eye = world(pose[neck.name].matrix.translation) + chest_turn @ Vector((0, -0.04, head_half.z * 0.7))
        v = chest_turn.inverted() @ (goal - eye)
        look_yaw = math.degrees(math.atan2(v.x, -v.y))
        look_pitch = math.degrees(math.atan2(-v.z, math.hypot(v.x, v.y)))
        head_yaw = head_yaw + (look_yaw - head_yaw) * weight
        head_pitch = head_pitch + (look_pitch - head_pitch) * weight
        head_roll = head_roll + (math.copysign(1, look_yaw) * 4 - head_roll) * weight
    head_turn = chest_turn @ turn_of((head_yaw, head_pitch, head_roll))
    neck_turn = chest_turn @ turn_of((0.45 * head_yaw, 0.4 * head_pitch, 0.4 * head_roll))
    set_turn(neck, neck_turn)
    set_turn(head, head_turn)
    head_at = world(pose[head.name].matrix.translation)

    # arms: the wrist goes to its target, the elbow toward its pole
    for side, f in sides.items():
        o = out[side]
        a_len, b_len = length[side]["upper"], length[side]["fore"]
        a, b, u = blend_specs(clip.get("arm" + side, [(0, HANGING)]), t, side)
        shoulder = shoulder_at(side)

        def goal_of(spec):
            x, y, z = spec["tgt"]
            if spec["space"] == "body":
                return Vector((o * x, y, z))
            if spec["space"] == "head":
                offset = Vector((o * x * head_half.x, y * head_half.y, z * head_half.z))
                return head_at + head_turn @ (head_centre + offset - head_pivot)
            return shoulder + chest_turn @ (Vector((o * x, y, z)) * reach[side])

        va, vb = goal_of(a) - shoulder, goal_of(b) - shoulder
        ua, ub = va.normalized(), vb.normalized()
        swing = Quaternion((1, 0, 0, 0)).slerp(ua.rotation_difference(ub), u)  # round the shoulder, not through it
        goal = shoulder + (swing @ ua) * (va.length + (vb.length - va.length) * u)
        pole_arm = Vector(lerp(a["pole"], b["pole"], u))
        pole = chest_turn @ Vector((o * pole_arm.x, pole_arm.y, pole_arm.z))
        twist = math.radians(lerp(a["twist"], b["twist"], u))
        breathing = Vector((0, 0, 0.004 * breath))
        goal = goal + chest_turn @ breathing
        up, fore = two_bone(shoulder, goal, a_len, b_len, pole)
        rd = rest_dir[side]
        aim(f["upper"], up, pole, -fore, rd["upper"], ARM_POLE, -rd["fore"], twist / 3)
        aim(f["fore"], fore, pole, up, rd["fore"], ARM_POLE, rd["upper"], twist * 2 / 3)
        fore_orientation = rot_part(pose[f["fore"].name].matrix)
        hand_rest = fore_orientation @ rests[f["fore"].name].inverted() @ rests[f["hand"].name]
        hand_turn = Matrix.Rotation(twist / 3, 3, fore)
        level = lerp(a.get("level", 0.0), b.get("level", 0.0), u)  # 1: the hand lies flat (on a desk), not along the forearm
        if level > 0 and math.hypot(fore.x, fore.y) > 1e-3:
            # Flat: the hand points along the forearm's line on the floor, and is rolled about its own length until the palm
            # (which faces down in the T-pose) faces the floor again; "turn" then turns it about the vertical (a knob).
            flat = Vector((fore.x, fore.y, 0.0)).normalized()
            hand_turn = Quaternion((1, 0, 0, 0)).slerp(fore.rotation_difference(flat), level).to_matrix() @ hand_turn
            orientation = hand_turn @ hand_rest
            along = orientation.col[1].normalized()
            palm = orientation @ (rests[f["hand"].name].inverted() @ Vector((0, 0, -1)))
            down = Vector((0, 0, -1))
            p_, d_ = palm - along * palm.dot(along), down - along * down.dot(along)
            if p_.length > 1e-6 and d_.length > 1e-6:
                p_.normalize()
                d_.normalize()
                roll = math.atan2(along.dot(p_.cross(d_)), p_.dot(d_))
                hand_turn = Matrix.Rotation(level * roll, 3, along) @ hand_turn
            turn = math.radians(lerp(a.get("turn", 0.0), b.get("turn", 0.0), u))
            hand_turn = Matrix.Rotation(turn, 3, Vector((0, 0, 1))) @ hand_turn
        laid = hand_turn @ hand_rest
        if "fingers" in a or "fingers" in b:
            # The hand laid as the clip says, eased from the other key's (or from its own way along the forearm)
            def lay(spec):
                if "fingers" not in spec:
                    return laid.to_quaternion()
                along = Vector((o * spec["fingers"][0], *spec["fingers"][1:])).normalized()
                palm = Vector((o * spec["palm"][0], *spec["palm"][1:]))
                palm = (palm - along * palm.dot(along)).normalized()
                to = Matrix((along, palm, along.cross(palm))).transposed()
                rest_along, rest_palm = Vector((o, 0, 0)), Vector((0, 0, -1))
                was = Matrix((rest_along, rest_palm, rest_along.cross(rest_palm))).transposed()
                return (to @ was.transposed() @ rests[f["hand"].name]).to_quaternion()

            wanted = lay(a).slerp(lay(b), u)
            # the forearm rolls with the wrist, two thirds of the way, so that the wrist's skin is not wrung
            turned = (wanted @ laid.to_quaternion().inverted()).normalized()
            if turned.w < 0:
                turned.negate()
            roll = 2 * math.atan2(Vector((turned.x, turned.y, turned.z)).dot(fore), turned.w)
            aim(f["fore"], fore, pole, up, rd["fore"], ARM_POLE, rd["upper"], twist * 2 / 3 + roll * 2 / 3)
            laid = wanted.to_matrix()
        set_orientation(f["hand"], laid)

    # legs: the feet stay where they stand (a foot may lift for a tap), the knees bend to the hips (forward, or toward the
    # clip's own `knee_pole`: up over a tube's rim)
    knee = Vector(clip.get("knee_pole", LEG_POLE)).normalized()
    for side, f in sides.items():
        o = out[side]
        forward, outward, lift = num("foot" + side, (0, 0, 0))
        ankle = ankle_rest[side] + Vector((o * outward, -forward, lift))
        hip = world(pose[f["thigh"].name].matrix.translation)
        up, down = two_bone(hip, ankle, length[side]["thigh"], length[side]["shin"], knee)
        rd = rest_dir[side]
        aim(f["thigh"], up, knee, -down, rd["thigh"], LEG_POLE, -rd["shin"])
        aim(f["shin"], down, knee, up, rd["shin"], LEG_POLE, rd["thigh"])
        # "point": degrees the toes point down (a hanging body's feet), 0 standing flat
        point = num("point" + side, num("point", 0.0))
        set_orientation(f["foot"], rot("X", math.radians(point)) @ rests[f["foot"].name])


def first_pose(name):
    """Every bone as the clip `name` of the file has it in its first frame."""
    action = bpy.data.actions[name]
    arm.animation_data.action = action
    scene.frame_set(int(action.frame_range[0]))
    found = {pb.name: (pb.location.copy(), pb.rotation_quaternion.copy()) for pb in pose}
    arm.animation_data.action = None
    return found


built = {}
for name, clip in todo.items():
    ends = first_pose(clip["ends"]) if "ends" in clip else None
    if "fps" in clip:
        scene.render.fps = clip["fps"]
    n = clip["frames"]
    keys = []
    previous = {}
    for frame in range(n + 1):
        pose_frame(clip, frame % n if clip.get("loop", True) else frame)  # a loop's last frame is its first again
        if ends:  # it starts from another clip's first pose and comes back to it, over three frames at each end
            share = smooth(1 - min(frame, n - frame) / 3)
            if share > 0:
                for pb in pose:
                    loc, turn = ends[pb.name]
                    pb.location = pb.location.lerp(loc, share)
                    pb.rotation_quaternion = pb.rotation_quaternion.slerp(turn, share)
        row = {}
        for pb in pose:
            q = Quaternion(pb.rotation_quaternion)
            if pb.name in previous and previous[pb.name].dot(q) < 0:
                q.negate()
            previous[pb.name] = q
            row[pb.name] = (tuple(pb.location), q, tuple(pb.scale))
        keys.append(row)
    built[name] = keys
    print("BUILT", name, n, "frames")

for name, keys in built.items():
    old = bpy.data.actions.get(name)
    if old:
        bpy.data.actions.remove(old)
    action = bpy.data.actions.new(name)
    arm.animation_data.action = action
    for f, row in enumerate(keys):
        for pb in pose:
            loc, q, scl = row[pb.name]
            pb.location, pb.rotation_quaternion, pb.scale = loc, q, scl
            pb.keyframe_insert("location", frame=f, group=pb.name)
            pb.keyframe_insert("rotation_quaternion", frame=f, group=pb.name)
            pb.keyframe_insert("scale", frame=f, group=pb.name)
    for fc in action.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR"
    arm.animation_data.action = None

common.export_clips(arm, dst)
print("CLIPS", sorted(a.name for a in bpy.data.actions))
print("EXPORTED", dst, os.path.getsize(dst), "bytes")
