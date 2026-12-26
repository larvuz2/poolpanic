#!/usr/bin/python3 -I
"""mkqueue.py preview|stills|final [IDS,…] → $QUEUE (default $WORK/queue.json; hand it to film-remote.sh) and $WORK/chunkmap-<mode>.json, from ../../trailer/edit.json.
Every shot of the timeline (shot and end entries) becomes a range of its job's record: from rec-MARGIN to rec+length+MARGIN, with the director's camera for it
(its segs moved from seconds-from-rec to record seconds) in the job's `cams`. preview: 1280x720, low quality, 12 fps (the animatic); final: 1920x1080, ultra on a Mac runner's card, edit.json's renderFps;
stills: one 960x540 picture at the start, middle and end of every shot (to judge the cameras before the long film).
A record with more than MAXF frames to film is split over several jobs (each pays about four minutes to start).
film.yml takes at most 20 jobs a queue: with more, $QUEUE is also written as two halves, <name>-a.json and <name>-b.json."""
import json, os, sys, math, copy
here = os.path.dirname(os.path.abspath(__file__))
e = json.load(open(os.path.join(here, "../../trailer/edit.json")))
mode = sys.argv[1]
only = sys.argv[2].split(",") if len(sys.argv) > 2 else None
BEAT = 60 / e["bpm"]; FPS = 12 if mode == "preview" else e.get("renderFps", e["fps"])
MARGIN = float(os.environ.get("MARGIN", 0.15)); MAXF = int(os.environ.get("MAXF", 420 if mode == "final" else 300))
WORK = os.environ.get("WORK", "/tmp/trailer-work"); os.makedirs(WORK, exist_ok=True)
J = {j["id"]: j for j in e["jobs"]}
by = {}
for t in e["timeline"]:
    if t["type"] not in ("shot", "end") or "use" in t or (only and t["id"] not in only and t["job"] not in only): continue
    dur = t["beats"] * BEAT + t.get("extra", 0.0)
    f = max(0.0, t["rec"] - MARGIN); f = math.floor(f * 60) / 60
    to = f + math.ceil((t["rec"] + dur + MARGIN - f) * FPS) / FPS
    by.setdefault(t["job"], []).append({"name": t["id"], "from": f, "to": to, "cam": t.get("cam"), "rec": t["rec"]})
# a teaser cut (`use`) takes more frames from another shot's range: the range grows to hold them
for t in e["timeline"]:
    if "use" not in t: continue
    for r in by.get(t["job"], []):
        if r["name"] == t["use"]["shot"]:
            need = t["use"]["rec"] + t["beats"] * BEAT + MARGIN
            if need > r["to"] or t["use"]["rec"] - MARGIN < r["from"]: raise SystemExit(f"{t['id']}: {t['use']['rec']} is outside the range of {r['name']} ({r['from']}-{r['to']})")
jobs, cmap = [], {}
for jid, rs in by.items():
    rs.sort(key=lambda r: r["from"])
    for a, b2 in zip(rs, rs[1:]):
        if b2["from"] < a["to"] - 1e-9: raise SystemExit(f"{jid}: {a['name']} and {b2['name']} overlap ({a['to']} > {b2['from']}): move one to another job")
    groups, cur, n = [], [], 0
    for r in rs:
        fr = round((r["to"] - r["from"]) * FPS)
        if cur and n + fr > MAXF: groups.append(cur); cur, n = [], 0
        cur.append(r); n += fr
    if cur: groups.append(cur)
    for gi, g in enumerate(groups):
        sid = jid + (chr(97 + gi) if len(groups) > 1 else "")
        o = {k: J[jid][k] for k in ("pool", "seed", "level", "force", "bot", "env", "zoom", "man", "clear") if k in J[jid]}
        o["id"] = sid; o["ranges"] = [{"name": r["name"], "from": r["from"], "to": r["to"]} for r in g]
        cams = {}
        for r in g:
            if r["cam"]:
                c = copy.deepcopy(r["cam"])
                for s in c["segs"]: s["t0"] += r["rec"]; s["t1"] += r["rec"]
                cams[r["name"]] = c
            cmap[r["name"]] = {"chunk": f"{sid}-{r['name']}", "off": r["rec"] - r["from"], "from": r["from"]}
        if cams: o["cams"] = cams
        jobs.append(o)
for t in e["timeline"]:  # (the teaser cuts: where in that shot's chunk)
    if "use" in t and t["use"]["shot"] in cmap:
        m = cmap[t["use"]["shot"]]; cmap[t["id"]] = {"chunk": m["chunk"], "off": t["use"]["rec"] - m["from"], "from": m["from"]}
defaults = {"level": "hard", "fps": FPS, "size": {"preview": "1280x720", "stills": "960x540"}.get(mode, "1920x1080"), "quality": "low" if mode == "preview" else "ultra", "warm": 1.5 if mode == "preview" else 6, "runner": os.environ.get("RUNNER", "ubuntu-latest")}
if mode == "stills":
    VAR = json.load(open(os.environ["VARIANTS"])) if os.environ.get("VARIANTS") else {}   # {shot id: [{name, at, cam}]} (seconds into the shot): other cameras to compare
    for j in jobs:
        stills = []
        for r in j.pop("ranges"):
            t = next(t for t in e["timeline"] if t["id"] == r["name"]); d = t["beats"] * BEAT
            cam = j.get("cams", {}).get(r["name"])
            for i, u in enumerate((0.05, d / 2, d - 0.05)):
                stills.append({"name": f"{r['name']}-{i}", "t": round(t["rec"] + u, 3), "cam": cam})
            for v in VAR.get(r["name"], []):
                c = copy.deepcopy(v["cam"])
                if c:
                    for sg in c["segs"]: sg["t0"] += t["rec"]; sg["t1"] += t["rec"]
                stills.append({"name": f"{r['name']}-{v['name']}", "t": round(t["rec"] + v["at"], 3), "cam": c})
        j.pop("cams", None)
        j["stills"] = sorted(stills, key=lambda x: x["t"])
    cmap = {}
q = os.environ.get("QUEUE", os.path.join(WORK, "queue.json"))
json.dump({"note": "format: marketing/steam/tools/trailer/film-job.mjs (a job = one recorded shift + the ranges of it to film; ids prefixed t- trailer, c- clips)", "defaults": defaults, "jobs": jobs}, open(q, "w"), indent=1)
if len(jobs) > 20:
    stem = q[:-5]
    for half, part in (("a", jobs[0::2]), ("b", jobs[1::2])):
        json.dump({"note": "half " + half, "defaults": defaults, "jobs": part}, open(f"{stem}-{half}.json", "w"), indent=1)
json.dump(cmap, open(os.path.join(WORK, f"chunkmap-{mode}.json"), "w"), indent=1)
print(mode, len(jobs), "jobs,", sum(len(j.get("ranges", [])) for j in jobs), "ranges,", sum(round((r["to"] - r["from"]) * FPS) for j in jobs for r in j.get("ranges", [])), "frames,", sum(len(j.get("stills", [])) for j in jobs), "stills ->", q)
