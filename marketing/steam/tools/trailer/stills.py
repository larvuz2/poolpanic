#!/usr/bin/python3 -I
"""stills.py OUTDIR: the close-shot test stills (one JSON per record for film-multi --stills): several cameras on each moment of the trailer's joke shots."""
import json, os, sys
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
def cam(subject, d, h, az, look, fov, rel=False, side=0, hud=False):
    return {"hud": hud, "segs": [{"t0": 0, "t1": 999, "subject": subject, "rel": rel, "a": {"d": d, "h": h, "az": az, "look": look, "fov": fov, "side": side}}]}
R = {
 "resort6": [("run-front", 25.2, cam("coach", 3.8, 0.9, 10, 0.9, 40, True)), ("run-low", 25.2, cam("coach", 3.0, 0.45, 0, 0.8, 42, True)),
             ("run-side", 25.2, cam("coach", 4.6, 1.0, 180, 0.8, 38)), ("run-high-side", 25.5, cam("coach", 5.5, 2.2, 90, 0.4, 40))],
 "club3": [("slip-a", 44.2, cam("coach", 3.2, 0.8, 0, 0.9, 42, True)), ("slip-b", 44.6, cam("coach", 3.2, 0.8, 0, 0.7, 42, True)), ("slip-side", 44.6, cam("coach", 4.0, 0.9, -90, 0.6, 40)),
            ("dog-low", 25.8, cam("dog", 2.2, 0.45, 25, 0.4, 45, True)), ("dog-chase", 25.8, cam("dog+coach", 5.0, 1.2, -90, 0.6, 40)),
            ("poo-low", 49.8, cam("pt:-3.85,0.06", 2.8, 0.35, -90, 0.4, 45)), ("poo-wide", 50.6, cam("pt:-3.85,0.06", 5.0, 1.0, -90, 0.3, 42))],
 "dive4": [("carl-run", 67.9, cam("person:9", 1.8, 1.9, 180, 1.3, 45, True)), ("carl-air", 68.9, cam("person:9", 3.0, 1.5, -90, 1.4, 45)), ("carl-splash", 69.4, cam("pt:3.445,-4.31", 3.0, 0.3, -90, 1.0, 55))],
 "fish15": [("kid-face", 36.8, cam("kid", 2.0, 1.3, 0, 1.1, 38, True)), ("fish-leap", 47.6, cam("fish", 2.6, 0.9, -90, 0.3, 42)), ("coach-net", 51.3, cam("coach", 3.0, 1.1, 0, 1.0, 40, True))],
 "karen3": [("karen-face", 13.0, cam("karen", 2.2, 1.55, 0, 1.55, 36, True)), ("karen-wide", 13.0, cam("karen+coach", 4.5, 1.4, -90, 1.2, 38)), ("coach-sweat", 16.0, cam("coach", 2.6, 1.3, 0, 1.3, 36, True))],
 "beach13": [("fin", 26.5, cam("shark", 3.2, 0.5, -90, 0.2, 45)), ("fin-front", 27.0, cam("shark", 3.0, 0.4, 0, 0.3, 45, True))],
}
for k, v in R.items():
    json.dump([{"name": n, "t": t, "cam": c} for n, t, c in v], open(os.path.join(out, k + ".json"), "w"))
print(list(R))
