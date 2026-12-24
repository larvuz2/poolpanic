#!/usr/bin/python3 -I
"""make-clips.py ART_DIR [ONLY_ID …]: the About clips (store-clips.json) from the films the runners made (store-clips-queue.json, fetched with
fetch-artifacts.sh): each part is cropped to the 1170:260 band at its `cy`, scaled to 1170x260, joined, and encoded by encode.py (MP4 and WEBM
H.264/VP9 without sound, a GIF that fits 2 MB; the end fades into the start where `loop` is more than 0) into marketing/steam/clips/.
Marina's clip (the story's own pictures, not the shift) is kept as it is."""
import json, os, subprocess, sys, glob, tempfile
here = os.path.dirname(os.path.abspath(__file__))
art, only = sys.argv[1], set(sys.argv[2:])
out = os.path.join(here, "../../clips")
os.makedirs(out, exist_ok=True)
def ff(*a):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *a], check=True)
for c in json.load(open(os.path.join(here, "store-clips.json")))["clips"]:
    if only and c["id"] not in only: continue
    tmp = tempfile.mkdtemp()
    parts = []
    for i, (name, ss, t, cy) in enumerate(c["parts"]):
        f = glob.glob(os.path.join(art, "film-" + name.rsplit("-", 1)[0], name + ".mkv"))
        if not f: print("MISSING", name); break
        y = f"max(0\\,min(ih-iw*260/1170\\,ih*{cy}-iw*130/1170))"
        dst = os.path.join(tmp, f"p{i}.mp4")
        ff("-ss", str(ss), "-t", str(t), "-i", f[0], "-vf", f"crop=iw:iw*260/1170:0:{y},scale=1170:260:flags=lanczos,format=yuv420p,fps=30", "-c:v", "libx264", "-crf", "12", dst)
        parts.append(dst)
    else:
        lst = os.path.join(tmp, "l.txt"); open(lst, "w").write("".join(f"file '{p}'\n" for p in parts))
        joined = os.path.join(tmp, "j.mp4")
        ff("-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", joined)
        subprocess.run(["/usr/bin/python3", "-I", os.path.join(here, "encode.py"), joined, os.path.join(out, "clip-" + c["id"]), "30", str(c.get("loop", 0.4))], check=True)
