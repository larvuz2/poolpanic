#!/usr/bin/python3 -I
"""mkqueue.py preview|final [JOBS,…] → $QUEUE (default $WORK/queue.json; hand it to film-remote.sh) from ../../trailer/edit.json.
preview: every job's candidate windows (`cand`) at 1280x720, low quality, 12 fps: to choose the moments and to make the animatic.
final:   the ranges the timeline's shots need (record second `rec`, `beats` long, a margin either side; shots of one record that overlap share a range),
         at the film's frame rate, 1920x1080, standard quality; a record with a lot to film is split over several jobs (MAXF frames each).
         The ranges are written back into edit.json (jobs[].ranges) so that build.py finds each shot in its chunk."""
import json, os, sys, math
here = os.path.dirname(os.path.abspath(__file__))
EP = os.path.join(here, "../../trailer/edit.json")
e = json.load(open(EP))
mode = sys.argv[1]
only = sys.argv[2].split(",") if len(sys.argv) > 2 else None
BEAT = 60 / e["bpm"]; FPS = e.get("renderFps", e["fps"]); MARGIN = float(os.environ.get("MARGIN", 0.35)); MAXF = int(os.environ.get("MAXF", 260))
jobs = []
if mode == "preview":
    for j in e["jobs"]:
        if only and j["id"] not in only: continue
        o = {k: j[k] for k in ("id", "pool", "seed", "force") if k in j}
        o["ranges"] = [{"name": n, "from": a, "to": b} for n, (a, b) in j["cand"].items()]
        jobs.append(o)
    defaults = {"level": "hard", "fps": 12, "size": "1280x720", "quality": "low", "warm": 1.5}
else:
    for j in e["jobs"]:
        wins = []
        for t in e["timeline"]:
            if t.get("job") == j["id"]:
                wins.append([max(0.0, t["rec"] - MARGIN), t["rec"] + t["beats"] * BEAT + MARGIN, t["id"]])
        wins.sort()
        merged = []
        for w in wins:
            if merged and w[0] <= merged[-1][1] + 1.0: merged[-1][1] = max(merged[-1][1], w[1]); merged[-1][2].append(w[2])
            else: merged.append([w[0], w[1], [w[2]]])
        # whole frames at the film's rate, aligned to a frame of the record (1/60 s)
        rs = [{"name": m[2][0], "from": round(m[0] * 60) / 60, "to": round(m[0] * 60) / 60 + math.ceil((m[1] - m[0]) * FPS) / FPS} for m in merged]
        # split over jobs of at most MAXF frames (+ each job pays the record's start: about 4 minutes)
        groups, cur, n = [], [], 0
        for r in rs:
            f = round((r["to"] - r["from"]) * FPS)
            if cur and n + f > MAXF: groups.append(cur); cur, n = [], 0
            cur.append(r); n += f
        if cur: groups.append(cur)
        j["ranges"] = []
        for gi, g in enumerate(groups):
            jid = j["id"] + (chr(97 + gi) if len(groups) > 1 else "")
            for r in g: r["job"] = jid
            j["ranges"] += g
            if only and jid not in only and j["id"] not in only: continue
            o = {k: j[k] for k in ("pool", "seed", "force", "zoom", "man") if k in j}
            o["id"] = jid; o["ranges"] = [{"name": r["name"], "from": r["from"], "to": r["to"]} for r in g]
            jobs.append(o)
    defaults = {"level": "hard", "fps": FPS, "size": "1920x1080", "quality": "standard", "warm": 2.5}
    json.dump(e, open(EP, "w"), indent=1, ensure_ascii=False)
d = {"note": "format: marketing/steam/tools/trailer/film-job.mjs (a job = one recorded shift + the ranges of it to film; ids prefixed t- trailer, c- clips)", "defaults": defaults, "jobs": jobs}
q = os.environ.get("QUEUE", os.path.join(os.environ.get("WORK", "/tmp/trailer-work"), "queue.json"))
json.dump(d, open(q, "w"), indent=2)
print(mode, len(jobs), "jobs,", sum(len(j["ranges"]) for j in jobs), "ranges,", sum(round((r["to"] - r["from"]) * defaults["fps"]) for j in jobs for r in j["ranges"]), "frames ->", q)
