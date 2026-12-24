#!/usr/bin/python3 -I
"""mkqueue.py preview|final  → $QUEUE (default $WORK/queue.json; hand it to film-remote.sh) from ../../trailer/edit.json ("jobs": each with `cand` (wide windows to look at) and, once chosen, `ranges`).
preview: every candidate window at 1280x720, low quality, 12 fps (to choose the moments and to make the animatic); final: `ranges` at 1920x1080, standard, 60 fps."""
import json, os, sys
here = os.path.dirname(os.path.abspath(__file__))
e = json.load(open(os.path.join(here, "../../trailer/edit.json")))
mode = sys.argv[1]
only = sys.argv[2].split(",") if len(sys.argv) > 2 else None
jobs = []
for j in e["jobs"]:
    if only and j["id"] not in only: continue
    o = {k: j[k] for k in ("id", "pool", "seed", "force") if k in j}
    if mode == "preview":
        o["ranges"] = [{"name": n, "from": a, "to": b} for n, (a, b) in j["cand"].items()]
    else:
        if not j.get("ranges"): continue
        o["ranges"] = j["ranges"]
    jobs.append(o)
d = {"note": "format: marketing/steam/tools/trailer/film-job.mjs (a job = one recorded shift + the ranges of it to film; ids prefixed t- trailer, c- clips)",
     "defaults": ({"level": "hard", "fps": 12, "size": "1280x720", "quality": "low", "warm": 1.5} if mode == "preview" else {"level": "hard", "fps": e["fps"], "size": "1920x1080", "quality": "standard", "warm": 2.5}),
     "jobs": jobs}
json.dump(d, open(os.environ.get("QUEUE", os.path.join(os.environ.get("WORK","/tmp/trailer-work"), "queue.json")), "w"), indent=2)
print(mode, len(jobs), "jobs,", sum(len(j["ranges"]) for j in jobs), "ranges")
