"""Cut the logo into its layers for the idle animation.
Writes the layers as small webp files in dist/assets/brand/logo-idle/ (the game loads these, 640 wide as the still is) and the geometry in
dist/logo-idle-pieces.mjs; with --video also the same layers 1920 wide as PNG in tools/logo/work/layers/ (for film.py; not committed).
Every layer is the same artwork as the still logo, so laid back in order at rest they are the still."""
import json, os, re, subprocess, sys, tempfile
from PIL import Image
import build_logo as B

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", "..", "..", ".."))
OUT = os.path.join(ROOT, "dist", "assets", "brand", "logo-idle")
VID = os.environ.get("LOGO_LAYERS", os.path.join(HERE, "work", "layers"))  # 1920-wide PNG layers for the film (not committed)
env = dict(os.environ, NODE_PATH=subprocess.check_output(["npm", "root", "-g"]).decode().strip())

def cut(width_px, outdir, fmt, grid):
    S, items = B.build()
    vb = [float(v) for v in re.search(r'viewBox="([^"]+)"', open(os.path.join(B.BRAND, "logo-no-running.svg")).read()).group(1).split()]
    W = 2560 if fmt == "webp" else width_px          # the game's layers are drawn at 4x and brought down to 640
    H = round(W * vb[3] / vb[2])
    tmp = tempfile.mkdtemp(); jobs = []
    for i, it in enumerate(items):
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb[0]} {vb[1]} {vb[2]} {vb[3]}" width="{W}" height="{H}"><defs>{"".join(S.defs)}</defs>{it["svg"]}</svg>'
        f = f"{tmp}/{i}.svg"; open(f, "w").write(svg); jobs.append(dict(svg=f, out=f"{tmp}/{i}.png", width=W))
    json.dump(jobs, open(f"{tmp}/jobs.json", "w"))
    subprocess.check_call(["node", os.path.join(HERE, "render_many.cjs"), f"{tmp}/jobs.json"], env=env)
    os.makedirs(outdir, exist_ok=True)
    for f in os.listdir(outdir): os.remove(os.path.join(outdir, f))
    scale = width_px / W if fmt == "webp" else 1.0
    pieces = []
    for i, it in enumerate(items):
        im = Image.open(f"{tmp}/{i}.png").convert("RGBA")
        bb = im.getchannel("A").point(lambda a: 255 if a > 2 else 0).getbbox()
        x0, y0, x1, y1 = bb
        if fmt == "webp":  # keep the box on the 4-pixel grid so the 4x -> 1x step lines up
            x0, y0 = x0 // 4 * 4, y0 // 4 * 4
            x1, y1 = -(-x1 // 4) * 4, -(-y1 // 4) * 4
        crop = im.crop((x0, y0, x1, y1))
        fn = f"{it['name']}.{fmt}"
        if fmt == "webp":
            crop = crop.resize(((x1 - x0) // 4, (y1 - y0) // 4), Image.LANCZOS)
            crop.save(os.path.join(outdir, fn), quality=82, method=6, alpha_quality=85)
        else:
            crop.save(os.path.join(outdir, fn))
        cx, cy = (it["c"][0] - vb[0]) / vb[2] * W, (it["c"][1] - vb[1]) / vb[3] * W * vb[3] / vb[2]
        p = dict(name=it["name"], file=fn, group=it["group"], kind=it["kind"],
                 x=round(x0 / W * 100, 3), y=round(y0 / H * 100, 3), w=round((x1 - x0) / W * 100, 3), h=round((y1 - y0) / H * 100, 3),
                 ox=round((cx - x0) / (x1 - x0) * 100, 2), oy=round((cy - y0) / (y1 - y0) * 100, 2))
        for k in ("of", "layer", "side"):
            if k in it: p[k] = it[k]
        if it["kind"] == "drop":  # where it came from, and how far it flies, in % of the logo's width
            ox_, oy_ = (it["origin"][0] - vb[0]) / vb[2] * 100, (it["origin"][1] - vb[1]) / vb[2] * 100
            ax, ay = (it["c"][0] - vb[0]) / vb[2] * 100, (it["c"][1] - vb[1]) / vb[2] * 100
            p["fx"], p["fy"] = round(ox_ - ax, 2), round(oy_ - ay, 2)   # from the burst's heart to here
            p["ang"] = round(it["ang"], 1)
        if it["kind"] == "crown":  # the burst's heart, as the point it swells from
            hx, hy = (it["c"][0] - vb[0]) / vb[2] * W, (it["c"][1] - vb[1]) / vb[3] * H
            p["ox"], p["oy"] = round((hx - x0) / (x1 - x0) * 100, 2), round((hy - y0) / (y1 - y0) * 100, 2)
        if it["name"] == "sign":
            pass
        pieces.append(p)
    # the sign's turning point and the runner's feet/neck, for the group animations
    return pieces, round(H / W, 5), sum(os.path.getsize(os.path.join(outdir, f)) for f in os.listdir(outdir))

if __name__ == "__main__":
    pieces, ar, size = cut(640, OUT, "webp", True)
    js = "// Made by marketing/steam/tools/logo/pieces.py: the logo's layers, as places in % of the logo's width (logo-idle.mjs lays them out).\n"
    js += f"export const ASPECT = {ar};\nexport const PIECES = {json.dumps(pieces, separators=(',', ':'))};\n"
    open(os.path.join(ROOT, "dist", "logo-idle-pieces.mjs"), "w").write(js)
    print(len(pieces), "layers,", size // 1024, "KB in", OUT)
    if "--video" in sys.argv:
        pieces, ar, size = cut(1920, VID, "png", False)
        open(os.path.join(VID, "..", "pieces.json"), "w").write(json.dumps(dict(aspect=ar, pieces=pieces)))
        print("video layers", size // 1024, "KB")
