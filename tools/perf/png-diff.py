# Compare two pictures pixel by pixel (24 December 2026):
#   python3 -I tools/perf/png-diff.py a.png b.png [--floor a2.png] [--out diff.png]
# The game's own clock is not the same in two runs (the water, the pulse round a guest and the film grain move with it), so a second picture from the same tree, `--floor`,
# says where the picture is not steady (differing by more than 4/255, grown by 3 pixels): the pictures are compared outside it, and must be the same there to 6/255.
import sys
from PIL import Image, ImageChops, ImageFilter
args = sys.argv[1:]
def opt(name):
    if name in args:
        i = args.index(name)
        v = args[i + 1]
        del args[i:i + 2]
        return v
floor, out = opt("--floor"), opt("--out")
a = Image.open(args[0]).convert("RGB")
b = Image.open(args[1]).convert("RGB")
if a.size != b.size:
    print("DIFFERENT SIZES", a.size, b.size); sys.exit(2)
d = ImageChops.difference(a, b).convert("L")
mask = None
if floor:
    f = ImageChops.difference(a, Image.open(floor).convert("RGB")).convert("L").point(lambda v: 255 if v > 4 else 0)
    mask = f.filter(ImageFilter.MaxFilter(7))
px = list(d.tobytes())
mk = list(mask.tobytes()) if mask else [0] * len(px)
inside = sum(1 for m in mk if m)
rest = [v for v, m in zip(px, mk) if not m]
n = sum(1 for v in rest if v > 6)
mx = max(rest, default=0)
print(f"{a.size[0]}x{a.size[1]}: {inside} pixels not steady between runs (left out), of the rest {n} differ by more than 6/255, the most {mx}")
if out:
    d.point(lambda v: min(255, v * 8)).save(out)
sys.exit(0 if n == 0 else 1)
