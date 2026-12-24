#!/usr/bin/python3 -I
"""verify.py FILM.mp4 [edit.json]: the script checks of the trailer (not a visual or listening pass): codec, size, frame rate, duration, colour tags, black gaps,
duplicate frames in moving shots, loudness and true peak, and flashes per second (WCAG-style: a pair of opposing luminance changes of 10% or more; fewer than 3 in any second)."""
import json, subprocess, sys, re, os
import numpy as np
f = sys.argv[1]
def run(*a): return subprocess.run(a, capture_output=True, text=True)
pr = json.loads(run("ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", f).stdout)
v = [s for s in pr["streams"] if s["codec_type"] == "video"][0]; a = [s for s in pr["streams"] if s["codec_type"] == "audio"][0]
print("video:", v["codec_name"], v.get("profile"), v["width"], "x", v["height"], v["r_frame_rate"], v["pix_fmt"], v.get("color_space"), v.get("color_range"))
print("audio:", a["codec_name"], a["sample_rate"], "Hz", a["channels"], "ch", int(a.get("bit_rate", 0)) // 1000, "kbps")
print("duration: %.2f s, size %.1f MB, %.1f Mbps" % (float(pr["format"]["duration"]), int(pr["format"]["size"]) / 1e6, int(pr["format"]["bit_rate"]) / 1e6))
r = run("ffmpeg", "-hide_banner", "-i", f, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-").stderr
print("loudness: %s LUFS, true peak %s dBFS" % (re.findall(r"I:\s+(-?[\d.]+) LUFS", r)[-1], re.findall(r"Peak:\s+(-?[\d.]+) dBFS", r)[-1]))
# decode small grey frames
W, H = 160, 90
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-vf", f"scale={W}:{H}:flags=area,format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)
n = len(fr); fps = eval(v["r_frame_rate"])
lum = fr.mean((1, 2)) / 255
print("frames:", n)
black = [i for i in range(n) if lum[i] < 0.02]
print("black frames:", len(black), black[:10])
d = np.abs(np.diff(fr, axis=0)).mean((1, 2))
dup = [i + 1 for i in range(n - 1) if d[i] < 0.02]
print("identical-to-previous frames: %d" % len(dup))
if len(sys.argv) > 2:
    E = json.load(open(sys.argv[2])); bt = 60.0 / E["bpm"]; by = {}
    for t in E["timeline"]:
        a, b2 = round(t["beat"] * bt * fps), round((t["beat"] + t["beats"]) * bt * fps)
        k = t["type"]
        by.setdefault(k, [0, 0, []])
        for i in dup:
            if a <= i < b2: by[k][0] += 1; by[k][2].append(t["id"])
        by[k][1] += b2 - a
    for k, (n_, tot, ids) in by.items(): print("   in %s entries: %d of %d frames identical to the one before%s" % (k, n_, tot, (" (" + ", ".join(sorted(set(ids))) + ")") if ids and k not in ("card",) else ""))
# flashes: sign changes of the luminance step of >= 10% (relative luminance, on the grey proxy), counted in sliding one-second windows
step = np.diff(lum); big = [(i, np.sign(s)) for i, s in enumerate(step) if abs(s) >= 0.10 and min(lum[i], lum[i + 1]) < 0.80]
fl = []
for (i, s), (j, t) in zip(big, big[1:]):
    if s != t: fl.append(j)
worst = max((sum(1 for x in fl if y <= x < y + fps) for y in range(0, max(1, n - int(fps)))), default=0) if fl else 0
print("opposing luminance changes of 10 percent or more: %d, worst second: %d flash pairs (limit 3; a hard cut between a bright and a dark shot counts as one change)" % (len(fl), worst))
