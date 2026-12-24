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
print("identical-to-previous frames: %d %s" % (len(dup), dup[:20]), "(still holds such as a card's hold or the last frames count; check the list against the cards)")
# flashes: sign changes of the luminance step of >= 10% (relative luminance, on the grey proxy), counted in sliding one-second windows
step = np.diff(lum); big = [(i, np.sign(s)) for i, s in enumerate(step) if abs(s) >= 0.10 and min(lum[i], lum[i + 1]) < 0.80]
fl = []
for (i, s), (j, t) in zip(big, big[1:]):
    if s != t: fl.append(j)
worst = max((sum(1 for x in fl if y <= x < y + fps) for y in range(0, max(1, n - int(fps)))), default=0) if fl else 0
print("opposing luminance changes of 10% or more: %d, worst second: %d flash pairs (limit 3; a hard cut between a bright and a dark shot counts as one change)" % (len(fl), worst))
