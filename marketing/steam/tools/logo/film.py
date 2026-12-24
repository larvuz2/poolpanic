"""Film the idle loop (12 s, seamless) and the intro (1.5 s + a short hold) as WebM with alpha, 1920 wide, 60 fps.
    /usr/bin/python3 pieces.py --video      # first: cut the layers at 1920 wide (tools/logo/work/)
    /usr/bin/python3 film.py                # then: marketing/steam/trailer/logo/logo-idle-loop.webm and logo-intro.webm
Frames are drawn by Chromium from the same CSS the game uses (dist/style.css, dist/logo-idle.mjs), the animations set to each frame's time."""
import os, subprocess, sys, shutil, time, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", "..", "..", ".."))
OUT = os.path.join(ROOT, "marketing", "steam", "trailer", "logo")
env = dict(os.environ, NODE_PATH=subprocess.check_output(["npm", "root", "-g"]).decode().strip())
os.makedirs(OUT, exist_ok=True)
for mode, secs, name in (("idle", 12, "logo-idle-loop.webm"), ("intro", 2.0, "logo-intro.webm")):
    d = tempfile.mkdtemp()
    subprocess.check_call(["node", os.path.join(HERE, "film.cjs"), mode, str(secs), d, ROOT], env=env)
    subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "60", "-i", f"{d}/%04d.png", "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p",
                           "-b:v", "0", "-crf", "28", "-auto-alt-ref", "0", "-row-mt", "1", os.path.join(OUT, name)])
    if "--keep" not in sys.argv: shutil.rmtree(d)
    print(name, os.path.getsize(os.path.join(OUT, name)) // 1024, "KB")
