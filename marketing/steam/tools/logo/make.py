"""One command: rebuild the logo from its source. Run from anywhere:  /usr/bin/python3 marketing/steam/tools/logo/make.py
Writes (in marketing/steam/brand/): logo-no-running.svg, logo-no-running-b.svg, logo-master.png and logo-no-running-b.png (4096 wide,
transparent, tight crop), logo.webp (1280 wide, the store kit's); and the game's dist/assets/brand/logo.webp (640 wide, about 50 KB)."""
import os, subprocess, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
BRAND = os.path.normpath(os.path.join(HERE, "..", "..", "brand"))
GAME = os.path.normpath(os.path.join(HERE, "..", "..", "..", "..", "dist", "assets", "brand", "logo.webp"))
env = dict(os.environ, NODE_PATH=subprocess.check_output(["npm", "root", "-g"]).decode().strip())

def render(svg, png, w):
    subprocess.check_call(["node", os.path.join(HERE, "render.cjs"), svg, png, str(w)], env=env)

subprocess.check_call([sys.executable, os.path.join(HERE, "build_logo.py")])
render(f"{BRAND}/logo-no-running.svg", f"{BRAND}/logo-master.png", 4096)
render(f"{BRAND}/logo-tight.svg", f"{BRAND}/logo-tight.png", 4096)
render(f"{BRAND}/logo-no-running-b.svg", f"{BRAND}/logo-no-running-b.png", 4096)
master = Image.open(f"{BRAND}/logo-master.png")
master.resize((1280, round(1280 * master.height / master.width)), Image.LANCZOS).save(f"{BRAND}/logo.webp", quality=88, method=6)
small = master.resize((640, round(640 * master.height / master.width)), Image.LANCZOS)
q = 90
while True:  # the biggest quality that stays near 50 KB
    small.save(GAME, quality=q, method=6, alpha_quality=90)
    if os.path.getsize(GAME) <= 56000 or q <= 60:
        break
    q -= 4
print("game logo", small.size, os.path.getsize(GAME) // 1024, "KB, quality", q)
