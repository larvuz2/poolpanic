#!/usr/bin/python3 -I
"""clips.py [name …]: the store description's clips (1170x488, 30 fps, no sound, a clean loop) cut from the trailer's own 1080p chunks.
Each clip is a list of segments (shot id of edit.json, seconds into the shot, seconds long, crop row: 0 top .. 280 bottom of the 1920x800 band cut from the 1080 frame);
the end fades into the start (LOOP seconds). MP4 (H.264 High, yuv420p, BT.709 tagged and converted, faststart), WEBM (VP9, BT.709 tagged), GIF (780x325, 12 fps).
env: CHUNKS (default $WORK/chunks)  CHUNKMAP ($WORK/chunkmap-final.json)  OUT (marketing/steam/clips)  WORK"""
import json, os, subprocess, sys, glob
here = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(here, "../../../.."))
WORK = os.environ.get("WORK", "/tmp/trailer-work"); CH = os.environ.get("CHUNKS", os.path.join(WORK, "chunks"))
CMAP = json.load(open(os.environ.get("CHUNKMAP", os.path.join(WORK, "chunkmap-final.json"))))
OUT = os.environ.get("OUT", os.path.join(ROOT, "marketing/steam/clips")); TMP = os.path.join(WORK, "clips-tmp"); os.makedirs(TMP, exist_ok=True); os.makedirs(OUT, exist_ok=True)
W, H, LOOP = 1170, 488, 0.35
CLIPS = {
 "clip-hero": [("sprint", 0.0, 1.7, 150), ("slip", 0.15, 1.75, 140), ("karen", 0.3, 1.7, 120), ("@carl", 1.55, 1.5, 90)],
 "clip-shift": [("glow", 0.1, 3.2, 150), ("streak", 0.1, 2.3, 150)],
 "clip-incidents": [("dog", 0.2, 1.9, 130), ("kid", 0.15, 0.9, 120), ("fish", 0.1, 0.9, 150), ("net", 0.2, 1.1, 130), ("karen", 0.2, 1.2, 120), ("blackout", 0.3, 1.3, 120)],
 "clip-venues": [(f"pool-{p}", 0.14, 0.85, 140) for p in ["cruise", "roof", "onsen", "disco", "wave", "river", "senior", "arena"]],
 "clip-shark-leak": [("shark", 0.2, 2.1, 140), ("swing", 0.1, 1.6, 140), ("hammer", 0.1, 1.6, 140)],
 "clip-dive": [("@carl", 0.2, 0.9, 130), ("@carl", 1.5, 0.6, 0), ("@carl", 2.1, 2.6, 110), ("rescue", 0.1, 1.2, 130)],
}
SIZE_MAX_MP4 = 1.65e6   # bytes: seven together under 12 MB
def sh(*a): subprocess.run(a, check=True)
def build(name, segs):
    parts = []
    for i, (sid, t0, dur, y) in enumerate(segs):
        abs_ = sid.startswith("@"); m = CMAP[sid.lstrip("@")]; src = os.path.join(CH, m["chunk"] + ".mkv")
        o = os.path.join(TMP, f"{name}-{i}.mkv")
        sh("ffmpeg", "-v", "error", "-y", "-ss", f"{(0 if abs_ else m['off']) + t0:.3f}", "-t", f"{dur:.3f}", "-i", src, "-vf", f"crop=1920:800:0:{y},scale={W}:{H}:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt709,fps=30,format=yuv444p", "-c:v", "libx264", "-crf", "6", "-preset", "veryfast", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-an", o)
        parts.append(o)
    lst = os.path.join(TMP, name + ".txt"); open(lst, "w").write("".join(f"file '{p}'\n" for p in parts))
    cat = os.path.join(TMP, name + "-cat.mkv"); sh("ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", cat)
    dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", cat]))
    loop = os.path.join(TMP, name + "-loop.mkv")
    f = LOOP
    sh("ffmpeg", "-v", "error", "-y", "-i", cat, "-filter_complex", f"[0:v]split=3[a][b][c];[a]trim={f}:{dur-f},setpts=PTS-STARTPTS[mid];[b]trim={dur-f}:{dur},setpts=PTS-STARTPTS[tail];[c]trim=0:{f},setpts=PTS-STARTPTS[head];[tail][head]xfade=transition=fade:duration={f}:offset=0[x];[mid][x]concat=n=2:v=1:a=0[v]", "-map", "[v]", "-r", "30", "-c:v", "libx264", "-crf", "6", "-preset", "veryfast", "-pix_fmt", "yuv444p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", loop)
    return loop
tags = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"]
conv = "scale=in_color_matrix=bt709:out_color_matrix=bt709:in_range=tv:out_range=tv,format=yuv420p"
for name, segs in CLIPS.items():
    if len(sys.argv) > 1 and name not in sys.argv[1:]: continue
    loop = build(name, segs)
    d = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", loop]))
    kbps = int(SIZE_MAX_MP4 * 8 / d / 1000 * 0.92)
    mp4 = os.path.join(OUT, name + ".mp4")
    sh("ffmpeg", "-v", "error", "-y", "-i", loop, "-vf", conv, "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "20", "-maxrate", f"{kbps}k", "-bufsize", f"{kbps*2}k", *tags, "-movflags", "+faststart", "-an", mp4)
    sh("ffmpeg", "-v", "error", "-y", "-i", loop, "-vf", conv, "-c:v", "libvpx-vp9", "-b:v", f"{kbps}k", "-maxrate", f"{int(kbps*1.3)}k", "-crf", "34", "-row-mt", "1", *tags, "-an", os.path.join(OUT, name + ".webm"))
    sh("ffmpeg", "-v", "error", "-y", "-i", loop, "-vf", "fps=12,scale=780:325:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle", os.path.join(OUT, name + ".gif"))
    print(name, round(d, 2), "s", {e: round(os.path.getsize(os.path.join(OUT, name + "." + e)) / 1e6, 2) for e in ("mp4", "webm", "gif")})
