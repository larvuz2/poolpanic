#!/usr/bin/python3 -I
"""mix.py EDIT.json MUSIC.wav OUT.wav [--music-gain dB] : the trailer's sound from the edit's cues.
Cues: {"beat": B | "shot": id, "at": seconds into the shot, "file": "sfx/name" (dist/assets/sfx/name.mp3), "gain": dB, "pan": -1..1, "len": seconds max}.
Music starts at musicStartBeat, ducks 3 dB under big cues and cuts for the "silence" window. -14 LUFS, true peak under -1 dB."""
import sys, json, subprocess, os
import numpy as np
SR = 48000
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../.."))
edit = json.load(open(sys.argv[1])); music_wav = sys.argv[2]; out = sys.argv[3]
mg = float(sys.argv[sys.argv.index("--music-gain") + 1]) if "--music-gain" in sys.argv else 0.0
beat = 60.0 / edit["bpm"]; total = edit["totalBeats"] * beat
N = int(total * SR) + SR
def load(path, ss=0, t=None):
    cmd = ["ffmpeg", "-v", "error", "-i", path, "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"]
    if t: cmd[3:3] = ["-t", str(t)]
    if ss: cmd[3:3] = ["-ss", str(ss)]
    return np.frombuffer(subprocess.run(cmd, capture_output=True).stdout, dtype=np.float32).reshape(-1, 2)
db = lambda x: 10 ** (x / 20)
bus = {"music": np.zeros((N, 2), np.float32), "sfx": np.zeros((N, 2), np.float32), "amb": np.zeros((N, 2), np.float32)}
def put(b, x, t, gain=0.0, pan=0.0, fade=0.0):
    i = int(t * SR); x = x * db(gain)
    if pan: x = x * np.array([min(1, 1 - pan), min(1, 1 + pan)], np.float32)
    if fade:
        n = min(len(x), int(fade * SR)); x = x.copy(); x[-n:] *= np.linspace(1, 0, n)[:, None]
    j = min(N, i + len(x)); bus[b][i:j] += x[: j - i]
shotstart = {}
for e in edit["timeline"]:
    shotstart[e["id"]] = e["beat"] * beat
# music
m0 = edit["musicStartBeat"] * beat
m = load(music_wav)
end = edit.get("musicEndBeat", edit["totalBeats"]) * beat
mus = m[: int((end - m0) * SR)].copy()
# a short fade at the end and, if asked, a hole for the silence beat
for h in edit.get("musicHoles", []):
    a, b = int((h[0] * beat - m0) * SR), int((h[1] * beat - m0) * SR)
    f = int(0.12 * SR)
    mus[max(0, a - f):a] *= np.linspace(1, 0, min(f, a))[:, None] if a > 0 else 1
    mus[a:b] = 0
put("music", mus, m0, mg, fade=0.25)
# another of the game's songs in the hole ($WORK/<song>.wav, music.cjs): Marina's few seconds, a gentle tune where the surf rock stops
for it in edit.get("interludes", []):
    x = load(os.path.join(os.environ.get("WORK", "/tmp/trailer-work"), it["song"] + ".wav"), t=it["beats"] * beat)
    f = int(0.12 * SR); x = x.copy(); x[:f] *= np.linspace(0, 1, f)[:, None]
    put("music", x, it["beat"] * beat, it.get("gain", 0), fade=0.3)
# ambience under the first shots (and a thin bed all through)
for a in edit.get("ambience", []):
    x = load(os.path.join(ROOT, "dist/assets/sfx", a["file"] + ".mp3"))
    t0 = a["beat"] * beat; need = a["beats"] * beat
    reps = int(np.ceil(need * SR / len(x))) + 1
    x = np.concatenate([x] * reps)[: int(need * SR)].copy()
    f = int(0.4 * SR); x[:f] *= np.linspace(0, 1, f)[:, None]; x[-f:] *= np.linspace(1, 0, f)[:, None]
    put("amb", x, t0, a.get("gain", -18))
cache = {}
for c in edit["cues"]:
    t = c["beat"] * beat if "beat" in c else shotstart[c["shot"]] + c["at"]
    p = os.path.join(ROOT, "dist/assets/sfx", c["file"] + ".mp3")
    if p not in cache: cache[p] = load(p)
    x = cache[p]
    if "len" in c: x = x[: int(c["len"] * SR)]
    put("sfx", x, t, c.get("gain", -6), c.get("pan", 0), fade=0.05 if "len" in c else 0)
mix = bus["music"] + bus["sfx"] + bus["amb"]
mix = mix[: int(total * SR)]
# loudness: measure (ffmpeg ebur128), scale, then a safe limiter
tmp = out + ".tmp.f32"; mix.astype(np.float32).tofile(tmp)
r = subprocess.run(["ffmpeg", "-hide_banner", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", tmp, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
lufs = float(r.split("Integrated loudness:")[1].split("I:")[1].split("LUFS")[0])
gain = -14.0 - lufs
raw = mix.copy()
def measure(path):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(r.split("Integrated loudness:")[1].split("I:")[1].split("LUFS")[0]), float(r.split("True peak:")[1].split("Peak:")[1].split("dBFS")[0])
for it in range(4):
    (raw * db(gain)).astype(np.float32).tofile(tmp)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", tmp, "-af", "alimiter=limit=0.84:attack=3:release=60:level=disabled,aresample=48000", out], check=True)
    i, tp = measure(out)
    if abs(i + 14.0) <= 0.3 and tp <= -1.2: break
    gain += (-14.0 - i) * 0.9 if tp <= -1.2 else min(-14.0 - i, 0) - 0.3
os.remove(tmp)
print(f"{out}: pre-gain {gain:+.1f} dB -> {i:.1f} LUFS, true peak {tp:.1f} dBFS")
