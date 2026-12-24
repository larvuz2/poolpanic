#!/usr/bin/python3 -I
"""encode.py joined.mp4 OUT_BASE FPS LOOP_FADE: the clip as OUT_BASE.mp4 (H.264, yuv420p, BT.709, no audio, faststart), .webm and .gif.
The loop is made seamless by a cross-fade of the end into the start (LOOP_FADE seconds; 0 = none). The GIF is as small as it can be
within Steam's 5 MB: 1170 wide, a palette made for the clip, fewer colours and frames until it fits (GIF_MAX env, default 2.0 MB)."""
import os, subprocess, sys
src, base, fps, fade = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
def sh(*a):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *a], check=True)
dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src]).decode())
loop = base + "-loop.mp4"
if fade > 0 and dur > 3 * fade:
    f = fade
    flt = (f"[0:v]split=3[a][b][c];[a]trim={f}:{dur-f},setpts=PTS-STARTPTS[mid];"
           f"[b]trim={dur-f}:{dur},setpts=PTS-STARTPTS[tail];[c]trim=0:{f},setpts=PTS-STARTPTS[head];"
           f"[tail][head]xfade=transition=fade:duration={f}:offset=0[x];[mid][x]concat=n=2:v=1:a=0[v]")
    sh("-i", src, "-filter_complex", flt, "-map", "[v]", "-r", str(fps), "-c:v", "libx264", "-crf", "17", loop)
else:
    loop = src
cs = ["-vf", "scale=in_range=auto:out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"]
sh("-i", loop, *cs, "-c:v", "libx264", "-crf", "20", "-preset", "slow", "-movflags", "+faststart", "-an", base + ".mp4")
sh("-i", loop, "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "34", "-an", base + ".webm")
limit = float(os.environ.get("GIF_MAX", "2.1")) * 1e6
# (flat colours: no dithering is smaller and cleaner; fewer frames and colours until it fits)
for gfps, colors, dither in [(15, 128, "none"), (15, 96, "none"), (12, 96, "none"), (12, 64, "none"), (10, 64, "none"), (10, 48, "none"), (8, 48, "none"), (8, 32, "none"), (6, 32, "none"), (6, 24, "none")]:
    sh("-i", loop, "-vf", f"fps={gfps},palettegen=max_colors={colors}:stats_mode=diff", base + "-pal.png")
    sh("-i", loop, "-i", base + "-pal.png", "-lavfi", f"fps={gfps}[x];[x][1:v]paletteuse=dither={dither}:diff_mode=rectangle", "-loop", "0", base + ".gif")
    if os.path.getsize(base + ".gif") <= limit:
        break
for t in (base + "-pal.png", base + "-loop.mp4"):
    if os.path.exists(t): os.remove(t)
print(os.path.basename(base), {e: os.path.getsize(base + "." + e) for e in ("mp4", "webm", "gif")}, "gif", gfps, "fps", colors, "colours")
