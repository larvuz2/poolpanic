#!/usr/bin/python3 -I
"""build.py [--animatic] : puts the film together from marketing/steam/trailer/edit.json.
  chunks:   CHUNKS (env, default scratch/chunks) holds <job>-<range>.mkv from the film runs (film-job.mjs); cards from cards.cjs; logo from marketing/steam/trailer/logo/.
  timeline: edit.json "timeline": {type: shot|card|still|end, beat, beats, ...}; the film's frame rate is edit.json fps; a chunk of another rate is repeated to fit
            (the animatic's 12 fps), so a final chunk made at the film's rate never repeats a frame.
  output:   WORK/seq/%05d.jpg (png for the film) then ffmpeg: video + the sound from mix.py → the MP4s. --animatic: 640x360, JPEG, quick.
"""
import json, os, subprocess, sys, shutil, glob
from PIL import Image, ImageFilter
here = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(here, "../../../.."))
E = json.load(open(os.path.join(ROOT, "marketing/steam/trailer/edit.json")))
animatic = "--animatic" in sys.argv
PREVIEW = "--preview" in sys.argv or animatic  # preview chunks (the candidate windows, 12 fps) instead of the final ranges
WORK = os.environ.get("WORK", "/tmp/trailer-work")
CH = os.environ.get("CHUNKS", os.path.join(WORK, "chunks"))
W, H = (640, 360) if animatic else (1920, 1080)
FPS = E["fps"]
BEAT = 60.0 / E["bpm"]
F = lambda beats: round(beats * BEAT * FPS)
os.makedirs(WORK, exist_ok=True)
seq = os.path.join(WORK, "seq-animatic" if animatic else "seq")
shutil.rmtree(seq, ignore_errors=True); os.makedirs(seq)
cache = {}
def frames_of(name):
    """the frames of a chunk, extracted once: (list of files, fps)"""
    if name in cache: return cache[name]
    d = os.path.join(WORK, "x-animatic" if animatic else "x", name); os.makedirs(d, exist_ok=True)
    src = os.path.join(CH, name + ".mkv")
    fps = eval(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", src]).decode().strip())
    if not glob.glob(d + "/*.png"):
        vf = "scale=in_range=tv:in_color_matrix=bt709:out_range=full:out_color_matrix=bt709,format=rgb24" + (",scale=%d:%d:flags=area" % (W, H) if animatic else "")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-vf", vf, d + "/%05d.png"], check=True)
    cache[name] = (sorted(glob.glob(d + "/*.png")), fps)
    return cache[name]
out = 0
def emit(path_or_img, n=1):
    global out
    for _ in range(n):
        dst = os.path.join(seq, "%05d.png" % out)
        if isinstance(path_or_img, str):
            im = Image.open(path_or_img).convert("RGB")
            if im.size != (W, H): im = im.resize((W, H), Image.LANCZOS)
            im.save(dst, compress_level=1)
        else:
            path_or_img.save(dst, compress_level=1)
        out += 1
total = F(E["totalBeats"])
tl = sorted(E["timeline"], key=lambda t: t["beat"])
JOBS = {j["id"]: j for j in E["jobs"]}
def resolve(t):
    """the chunk name and the seconds into it for a shot at record second t["rec"]"""
    j = JOBS[t["job"]]
    if PREVIEW:
        lo = j["cand"][t["rng"]][0]; return f'{t["job"]}-{t["rng"]}', t["rec"] - lo
    dur = t["beats"] * BEAT
    for r in j["ranges"]:
        if r["from"] - 1e-6 <= t["rec"] and t["rec"] + dur <= r["to"] + 1e-6:
            return f'{r.get("job", t["job"])}-{r["name"]}', t["rec"] - r["from"]
    raise SystemExit(f'no final range covers {t["id"]} ({t["rec"]} +{dur:.2f}s of {t["job"]})')
for t in tl:
    start = F(t["beat"]); n = F(t["beat"] + t["beats"]) - start
    assert out == start, f"timeline gap/overlap before {t.get('id')}: at frame {out}, wanted {start}"
    if t["type"] == "shot":
        ch, off = resolve(t)
        if animatic and not os.path.exists(os.path.join(CH, ch + ".mkv")):  # (the animatic may be made before every chunk has come back: a grey card names the hole)
            from PIL import ImageDraw
            hole = Image.new("RGB", (W, H), (70, 74, 80)); ImageDraw.Draw(hole).text((12, H // 2 - 6), "footage to come: " + t["id"] + " (" + ch + ")", fill=(255, 255, 255))
            emit(hole, n); continue
        files, fps = frames_of(ch)
        i0 = round(off * fps)
        for k in range(n):
            j = min(len(files) - 1, i0 + int(k * fps / FPS))
            emit(files[j])
    elif t["type"] == "card":
        d = os.path.join(WORK, "cards", t["id"]); files = sorted(glob.glob(d + "/*.png"))
        for k in range(n):
            emit(files[min(int(k * 60 / FPS), len(files) - 1)])
    elif t["type"] == "still":
        base = Image.open(os.path.join(ROOT, t["image"])).convert("RGB")
        z0, z1 = t.get("zoom", [1.0, 1.06])
        big = base.resize((int(W * 1.0), int(W * base.height / base.width)), Image.LANCZOS)
        for k in range(n):
            z = z0 + (z1 - z0) * k / max(1, n - 1)
            cw, ch = base.width / z, base.height / z
            x0, y0 = (base.width - cw) / 2, (base.height - ch) / 2
            im = base.crop((x0, y0, x0 + cw, y0 + ch)).resize((W, H), Image.BICUBIC)
            fade = min(1, k / 8, (n - 1 - k) / 8)
            if fade < 1: im = Image.blend(Image.new("RGB", (W, H), (8, 20, 30)), im, fade)
            emit(im)
    elif t["type"] == "end":  # the closing shot under the logo's own animation (logo-intro.webm, VP9 with alpha)
        ch, off = resolve(t)
        if animatic and not os.path.exists(os.path.join(CH, ch + ".mkv")):
            hp = os.path.join(WORK, "hole.png"); Image.new("RGB", (W, H), (70, 74, 80)).save(hp); files, fps = [hp], 1
        else:
            files, fps = frames_of(ch)
        ov = os.path.join(WORK, "logo-frames"); os.makedirs(ov, exist_ok=True)
        if not glob.glob(ov + "/*.png"):
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-c:v", "libvpx-vp9", "-i", os.path.join(ROOT, "marketing/steam/trailer/logo/logo-intro.webm"), "-pix_fmt", "rgba", ov + "/%05d.png"], check=True)
        lf = sorted(glob.glob(ov + "/*.png"))
        for k in range(n):
            bg = Image.open(files[min(len(files) - 1, int((off * fps) + k * fps / FPS))]).convert("RGBA").resize((W, H), Image.LANCZOS)
            shade = Image.new("RGBA", (W, H), (2, 20, 50, int(110 * min(1, k / 12))))
            bg = Image.alpha_composite(bg, shade)
            lo = Image.open(lf[min(int(k * 60 / FPS), len(lf) - 1)]).convert("RGBA")
            if lo.size != (W, H): lo = lo.resize((W, H), Image.LANCZOS)
            emit(Image.alpha_composite(bg, lo).convert("RGB"))
assert out == total, f"{out} frames, wanted {total}"
print(out, "frames in", seq)
