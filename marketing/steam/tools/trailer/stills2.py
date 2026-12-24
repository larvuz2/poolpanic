#!/usr/bin/python3 -I
"""stills2.py OUT.json : round two of the close-shot test stills, as a runner queue (job.stills)."""
import json, sys
def cam(subject, d, h, az, look, fov, rel=False, side=0, hud=False):
    return {"hud": hud, "segs": [{"t0": 0, "t1": 999, "subject": subject, "rel": rel, "a": {"d": d, "h": h, "az": az, "look": look, "fov": fov, "side": side}}]}
def cine(c): return {"hud": False, "segs": [{"t0": 0, "t1": 999, "cine": [c, c]}]}
def hud(zoom=None): return None
J = []
def job(id, pool, seed, stills, force=None, bot=None, env=None, zoom=None):
    j = {"id": id, "pool": pool, "seed": seed, "stills": [{"name": n, "t": t, "cam": c} for n, t, c in stills]}
    if force: j["force"] = force
    if bot: j["bot"] = bot
    if env: j["env"] = env
    if zoom: j["zoom"] = zoom
    J.append(j)
job("t-s2-club3", "club", 3, [
  ("dog-a", 25.7, cam("dog", 2.4, 0.5, 35, 0.45, 45, True)), ("dog-b", 26.3, cam("dog+coach", 3.8, 0.9, -70, 0.6, 42)), ("dog-c", 26.3, cam("dog", 2.8, 0.4, -90, 0.5, 42)),
  ("tummy-a", 48.6, cam("person:8", 2.4, 1.3, 20, 1.2, 36, True)), ("tummy-b", 49.4, cam("person:8", 3.2, 1.2, -70, 1.0, 38)), ("tummy-c", 50.2, cam("person:8", 2.6, 1.0, 0, 0.9, 40, True)),
  ("slip-c", 44.0, cam("coach", 3.0, 0.7, 25, 0.8, 42, True)), ("slip-d", 44.9, cam("coach", 3.4, 0.6, -45, 0.4, 42)),
])
job("t-s2-dive", "dive", 4, [
  ("carl-run-a", 67.6, cam("person:9", 2.2, 0.6, 180, 0.9, 45, True)), ("carl-run-b", 67.9, cam("person:9", 3.0, 1.2, 150, 1.0, 45, True)), ("carl-run-c", 68.0, cam("person:9", 4.0, 0.3, -60, 1.0, 50)),
  ("carl-air-a", 68.8, cam("person:9", 3.2, 0.5, -90, 1.0, 50)), ("carl-air-b", 69.1, cam("pt:3.445,-4.31", 3.5, 0.25, -100, 1.6, 60)),
  ("rescue-a", 31.0, cam("coach", 3.2, 1.0, -90, 0.6, 42)), ("fail-a", 28.4, cam("person:3", 3.5, 0.8, -90, 1.5, 50)),
])
job("t-s2-karen", "club", 3, [
  ("karen-a", 13.5, cam("karen+coach", 3.0, 1.2, -60, 1.2, 40)), ("karen-b", 13.5, cam("karen", 2.6, 1.5, 150, 1.5, 36, True)), ("karen-c", 15.5, cam("coach", 2.4, 1.3, -40, 1.3, 36, True)),
  ("karen-d", 12.0, cam("karen", 3.0, 1.4, 50, 1.5, 36, True)),
], force="karen@8")
job("t-s2-fish", "club", 15, [
  ("kid-a", 35.9, cam("kid", 2.6, 1.0, 40, 1.0, 38, True)), ("kid-b", 36.9, cam("kid", 3.0, 0.9, -80, 0.9, 38)), ("fish-a", 38.5, cam("fish", 3.0, 0.7, -90, 0.3, 45)),
  ("fish-b", 47.8, cam("fish+coach", 4.0, 1.0, -90, 0.5, 42)), ("net-a", 51.2, cam("coach", 3.0, 1.1, 30, 1.0, 40, True)),
], force="fish@30")
job("t-s2-shark", "beach", 13, [
  ("fin-a", 26.5, cam("shark", 3.4, 0.5, -90, 0.2, 45)), ("fin-b", 27.2, cam("shark", 3.0, 0.4, 0, 0.3, 45, True)), ("fin-c", 27.9, cam("shark", 4.0, 0.9, -120, 0.3, 42)),
], force="shark@8")
job("t-s2-resort", "resort", 6, [
  ("run-a", 24.8, cam("coach", 4.6, 1.0, 180, 0.8, 38)), ("run-b", 25.2, cam("coach", 3.0, 0.45, 0, 0.8, 42, True)), ("run-c", 25.6, cam("coach", 3.6, 0.6, -35, 0.8, 42, True)),
])
# the game's own intro cinematic as the camera (3.3 s into the record: the countdown's end): coach close-up, the sweep, the venue's beat, the nervous coach
for pool in ["club", "cruise", "roof", "onsen", "disco", "wave"]:
    job("t-s2-cine-" + pool, pool, 6, [(f"cine-{pool}-{n}", 3.3 + i * 0.02, cine(c)) for i, (n, c) in enumerate([("coach", 0.9), ("sweep", 2.2), ("beat", 3.9), ("nerv", -0.9)])])
# the player's view with its HUD, zoomed
job("t-s2-play", "club", 3, [("glow", 8.95, None), ("karen-wheel", 15.0, None)], env={"GLOW": "1"}, bot="glow", zoom=1.3)
q = {"note": "trailer stills round 2", "defaults": {"level": "hard", "fps": 30, "size": "1280x720", "quality": "standard", "warm": 1}, "jobs": J}
json.dump(q, open(sys.argv[1], "w"), indent=1)
print(len(J), "jobs")
