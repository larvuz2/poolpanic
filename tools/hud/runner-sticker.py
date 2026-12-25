"""The runner's sticker (25 December 2026): no picture could be bought, so it is drawn from the logo's own vectors, the pool sign
with Coach Waters running (marketing/steam/tools/logo/build_logo.py), dressed as the other stickers are: a navy outline, a white
border round it, speed lines and drops, 192 px WebP.

    /usr/bin/python3 tools/hud/runner-sticker.py     # writes dist/assets/hud/stickers/runner.webp (needs fontTools, Pillow, Chromium)
"""
import os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
LOGO = os.path.join(ROOT, "marketing", "steam", "tools", "logo")
sys.path.insert(0, LOGO)
import build_logo as B  # noqa: E402
from PIL import Image  # noqa: E402

R = 80.0
wh, run = B.runner(None, R)
ring, slash = B.RING * R, B.SLASH * R
a = R - ring / 2
d = a * 0.707
face = (
    f'<circle r="{R}" fill="{B.WHITE}"/>' + wh + run
    + f'<circle r="{a:.2f}" fill="none" stroke="{B.RED}" stroke-width="{ring:.2f}"/>'
    # (the slash passes behind the runner's legs on a real sign; here it is thinner, so he stays readable at 48 px)
    + f'<line x1="{-d:.2f}" y1="{-d:.2f}" x2="{d:.2f}" y2="{d:.2f}" stroke="{B.RED}" stroke-width="{slash * 0.72:.2f}"/>'
)


def lines(colour, width):
    out = ""
    for y, x0, x1 in [(-34, -112, -94), (2, -119, -99), (38, -110, -92)]:
        out += f'<line x1="{x0}" y1="{y}" x2="{x1}" y2="{y}" stroke="{colour}" stroke-width="{width}" stroke-linecap="round"/>'
    return out


def drop(x, y, r, turn, fill, stroke, width):
    p = f"M0,{-r * 2.1} C{r * 0.6},{-r} {r},{-r * 0.5} {r},0 A{r},{r} 0 1,1 {-r},0 C{-r},{-r * 0.5} {-r * 0.6},{-r} 0,{-r * 2.1} Z"
    return f'<path transform="translate({x} {y}) rotate({turn})" d="{p}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" stroke-linejoin="round"/>'


DROPS = [(96, -60, 9, 48), (112, -24, 6, 80), (88, 76, 8, 135)]
border = f'<circle r="{R + 20}" fill="{B.WHITE}"/>' + lines(B.WHITE, 30)
edge = f'<circle r="{R + 9}" fill="{B.NAVY}"/>' + lines(B.NAVY, 18)
for x, y, r, t in DROPS:
    border += drop(x, y, r, t, B.WHITE, B.WHITE, 22)
    edge += drop(x, y, r, t, B.NAVY, B.NAVY, 10)
top = lines(B.CYAN, 8) + "".join(drop(x, y, r, t, B.CYAN, B.CYAN, 1) for x, y, r, t in DROPS)
svg = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-145 -145 290 290" width="290" height="290">'
    f'<g transform="rotate(-6)">{border}{edge}{top}{face}</g></svg>'
)

with tempfile.TemporaryDirectory() as tmp:
    src, png = os.path.join(tmp, "s.svg"), os.path.join(tmp, "s.png")
    open(src, "w").write(svg)
    npm = subprocess.check_output(["npm", "root", "-g"], text=True).strip()
    subprocess.check_call(["node", os.path.join(LOGO, "render.cjs"), src, png, "768"], env={**os.environ, "NODE_PATH": npm})
    im = Image.open(png).convert("RGBA")
    im = im.crop(im.getchannel("A").getbbox())
    side = int(max(im.size) * 1.04)
    sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    sq.alpha_composite(im, ((side - im.size[0]) // 2, (side - im.size[1]) // 2))
    out = os.path.join(ROOT, "dist", "assets", "hud", "stickers", "runner.webp")
    sq.resize((192, 192), Image.LANCZOS).save(out, "WEBP", quality=92, method=6)
    print("wrote", out, os.path.getsize(out), "bytes")
