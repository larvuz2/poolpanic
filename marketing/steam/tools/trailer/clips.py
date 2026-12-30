#!/usr/bin/python3 -I
"""clips.py [name …]: the store description's clips (1170x488, 30 fps, no sound, a clean loop) cut from the trailer's own 1080p chunks.
Each clip is a list of segments (shot id of edit.json, seconds into the shot, seconds long, crop row: 0 top .. 280 bottom of the 1920x800 band cut from the 1080 frame (two more numbers: the box's left edge and width, to leave the HUD outside it whole; None: a piece of an
earlier clip, taken as it is: its chunk is that clip's mp4), or
(row, row, from second, to second) for a band that follows something down or up);
the end fades into the start (LOOP seconds). MP4 (H.264 High, yuv420p, BT.709 tagged and converted, faststart), WEBM (VP9, BT.709 tagged), GIF (780x325, 10 fps, the first 3 s).
The shots are the ranges of ../capture/store-clips-final.json (filmed on the runners), named in ../capture/clips-chunkmap.json.
env: CHUNKS (default $WORK/chunks: every *.mkv of the fetched artifacts in one folder)  CHUNKMAP (../capture/clips-chunkmap.json)  OUT (marketing/steam/clips)  WORK"""
import json, os, subprocess, sys, glob
here = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(here, "../../../.."))
WORK = os.environ.get("WORK", "/tmp/trailer-work"); CH = os.environ.get("CHUNKS", os.path.join(WORK, "chunks"))
CMAP = json.load(open(os.environ.get("CHUNKMAP", os.path.join(here, "../capture/clips-chunkmap.json"))))
OUT = os.environ.get("OUT", os.path.join(ROOT, "marketing/steam/clips")); TMP = os.path.join(WORK, "clips-tmp"); os.makedirs(TMP, exist_ok=True); os.makedirs(OUT, exist_ok=True)
W, H, LOOP = 1170, 488, 0.35
# (filmed 30 December 2026 from the final game and rig: store-clips-final.json. Its chunks are 1920x800 already, the clips' own shape: no crop.
# The dog is the trailer's own shot, 1080 high.)
CLIPS = {
 "clip-hero": [("carl", 0.1, 2.8, None), ("monkey", 0.3, 1.1, None), ("disco", 0.25, 1.2, None)],
 "clip-shift": [("shift", 0.0, 5.1, None)],
 "clip-incidents": [("dog", 0.3, 1.9, 150), ("karen", 0.2, 1.7, None), ("black", 0.25, 1.75, None)],
 "clip-venues": [("river", 0.2, 1.2, None), ("senior", 0.0, 1.2, None), ("wave", 0.1, 1.2, None), ("roof", 0.1, 1.2, None), ("kids", 0.6, 1.3, None)],
 "clip-shark-leak": [("shark", 0.0, 1.35, None), ("leak1", 0.15, 1.5, None), ("leak2", 0.1, 0.7, None), ("fixed", 0.0, 1.25, None)],
 "clip-dive": [("dive", 0.0, 3.6, None)],
}
GIF_SECONDS = 3.0   # the fallback GIFs are the first 3.6 s of each clip (the seven together must stay under 14 MB)
SIZE_MAX_MP4 = 1.65e6   # bytes: seven together under 12 MB
def sh(*a): subprocess.run(a, check=True)
def build(name, segs):
    parts = []
    for i, seg in enumerate(segs):
        sid, t0, dur, y = seg[:4]; x, w = seg[4:] if len(seg) > 4 else (0, 1920)
        h = round(w * 800 / 1920)
        abs_ = sid.startswith("@"); m = CMAP[sid.lstrip("@")]; src = os.path.join(CH, m["chunk"] + ".mkv")
        o = os.path.join(TMP, f"{name}-{i}.mkv")
        if isinstance(y, tuple):   # (eased, so the band starts and stops softly)
            a, b, t1, t2 = y; k = f"clip((t-{t1})/{t2-t1:.3f},0,1)"; y = f"'{a}+{b-a}*{k}*{k}*(3-2*{k})'"
        sh("ffmpeg", "-v", "error", "-y", "-ss", f"{(0 if abs_ else m['off']) + t0:.3f}", "-t", f"{dur:.3f}", "-i", src, "-vf", ("" if y is None else f"crop={w}:{h}:{x}:{y},") + f"scale={W}:{H}:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt709,fps=30,format=yuv444p", "-c:v", "libx264", "-crf", "6", "-preset", "veryfast", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-an", o)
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
def marina():
    from PIL import Image
    import math
    im = Image.open(os.path.join(ROOT, "dist/assets/story/marina-ready.webp")).convert("RGB")
    d = os.path.join(TMP, "marina"); os.makedirs(d, exist_ok=True)
    N = 180
    base = im.resize((W, int(im.height * W / im.width)), Image.LANCZOS)   # 1170 wide, 654 high: the band keeps her face and the doorstep
    for k in range(N):
        z = 1.0 + 0.06 * (1 - math.cos(2 * math.pi * k / N)) / 2
        cw, ch = W / z, H / z
        x0 = (W - cw) / 2; y0 = 18 - 18 * (z - 1) / 0.06 * 0.3
        base.crop((x0, y0, x0 + cw, y0 + ch)).resize((W, H), Image.BICUBIC).save(os.path.join(d, "%04d.png" % k))
    out = os.path.join(TMP, "clip-marina-loop.mkv")
    sh("ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", d + "/%04d.png", "-c:v", "libx264", "-crf", "6", "-pix_fmt", "yuv444p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", out)
    return out
for name, segs in list(CLIPS.items()) + [("clip-marina", None)]:
    if len(sys.argv) > 1 and name not in sys.argv[1:]: continue
    loop = marina() if name == "clip-marina" else build(name, segs)
    d = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", loop]))
    kbps = int(SIZE_MAX_MP4 * 8 / d / 1000 * 0.92)
    mp4 = os.path.join(OUT, name + ".mp4")
    sh("ffmpeg", "-v", "error", "-y", "-i", loop, "-vf", conv, "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "20", "-maxrate", f"{kbps}k", "-bufsize", f"{kbps*2}k", *tags, "-movflags", "+faststart", "-an", mp4)
    sh("ffmpeg", "-v", "error", "-y", "-i", loop, "-vf", conv, "-c:v", "libvpx-vp9", "-b:v", f"{kbps}k", "-maxrate", f"{int(kbps*1.3)}k", "-crf", "34", "-row-mt", "1", *tags, "-an", os.path.join(OUT, name + ".webm"))
    sh("ffmpeg", "-v", "error", "-y", "-t", str(GIF_SECONDS), "-i", loop, "-vf", "fps=10,hqdn3d=6:6:8:8,scale=780:325:flags=lanczos,split[a][b];[a]palettegen=max_colors=32:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle", os.path.join(OUT, name + ".gif"))
    print(name, round(d, 2), "s", {e: round(os.path.getsize(os.path.join(OUT, name + "." + e)) / 1e6, 2) for e in ("mp4", "webm", "gif")})
