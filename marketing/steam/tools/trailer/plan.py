#!/usr/bin/python3 -I
"""plan.py → marketing/steam/trailer/edit.json: the film as data. The cards, the records to film (jobs: a pool, a seed, an incident forced, the coach bot's variant)
and the timeline in beats (144 BPM): every shot says its record (job), the record second it starts at (rec), how many beats it lasts and the director's camera
(cam: segs in seconds from rec; see tools/trailer/cam-page.js) or none (the game's own play view with its HUD, zoomed by the job's zoom).
Edit this file's numbers, run it, then mkqueue.py / rebuild.sh."""
import json, os
here = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(here, "../../trailer/edit.json")
BPM = 144; BEAT = 60 / BPM
def seg(t0, t1, subject, d, h, az, look, fov, d2=None, h2=None, az2=None, look2=None, fov2=None, rel=False, side=0, ease=True):
    a = {"d": d, "h": h, "az": az, "look": look, "fov": fov, "side": side}
    b = {"d": d if d2 is None else d2, "h": h if h2 is None else h2, "az": az if az2 is None else az2, "look": look if look2 is None else look2, "fov": fov if fov2 is None else fov2, "side": side}
    return {"t0": t0, "t1": t1, "subject": subject, "rel": rel, "ease": ease, "a": a, "b": b}
def cam(*segs, hud=False, clear=True): return {"hud": hud, "clear": clear, "segs": list(segs)}
def cine(t0, t1, c0, c1): return {"hud": False, "segs": [{"t0": t0, "t1": t1, "cine": [c0, c1]}]}
jobs = [
  {"id": "t-club3", "pool": "club", "seed": 3},
  {"id": "t-poo", "pool": "club", "seed": 3, "bot": "glow", "env": {"POO": "1", "GLOW": "0"}},
  {"id": "t-glow", "pool": "club", "level": "expert", "seed": 3, "bot": "glow", "env": {"GLOW": "1", "GLOW_FROM": "72", "GLOW_BLOCK": "48-72"}},
  {"id": "t-end", "pool": "club", "level": "expert", "seed": 3, "bot": "glow", "env": {"GLOW": "1", "GLOW_FROM": "72", "GLOW_BLOCK": "48-72"}},
  {"id": "t-resort", "pool": "resort", "seed": 6},
  {"id": "t-dive", "pool": "dive", "seed": 4},
  {"id": "t-fish", "pool": "club", "seed": 15, "force": "fish@30"},
  {"id": "t-karen", "pool": "club", "seed": 3, "force": "karen@8"},
  {"id": "t-beach", "pool": "beach", "seed": 13, "force": "shark@8"},
  {"id": "t-aq", "pool": "aquatic", "seed": 4, "force": "leak@8"},
  {"id": "t-outage", "pool": "club", "seed": 3, "force": "outage@40"},
]
for p in ["cruise", "roof", "onsen", "disco", "wave", "river", "senior", "arena"]:
    jobs.append({"id": "t-cine-" + p, "pool": p, "level": "expert", "seed": 6})
cards = [{"id": "rules", "text": "POOL RULES", "beats": 2, "style": "y"}, {"id": "r1", "num": "1", "text": "NO RUNNING", "beats": 2}, {"id": "r2", "num": "2", "text": "NO DIVING", "beats": 2},
         {"id": "r3", "num": "3", "text": "NO DOGS", "beats": 2}, {"id": "r4", "num": "4", "text": "NO FISHING", "beats": 2}, {"id": "r5", "num": "5", "text": "KEEP IT CLEAN", "beats": 2},
         {"id": "r6", "num": "6", "text": "BE POLITE TO STAFF", "beats": 2, "style": "big"}, {"id": "r7", "num": "7", "text": "NO SHARKS", "beats": 2},
         {"id": "pools", "num": "15", "text": "POOLS", "beats": 2, "style": "t2"}, {"id": "guard", "num": "1", "text": "LIFEGUARD", "beats": 2, "style": "t2"},
         {"id": "date", "text": "…AND A DATE ON SUNDAY", "beats": 4, "style": "y big"}]
T = []; b = 0
def card(id, beats=2):
    global b; T.append({"type": "card", "id": id, "beat": b, "beats": beats}); b += beats
def shot(id, job, rec, beats, camspec=None, kind="shot", extra=0.0, use=None, cuts=None):
    global b
    t = {"type": kind, "id": id, "beat": b, "beats": beats, "job": job, "rec": rec}
    if cuts: t["cuts"] = cuts
    if camspec: t["cam"] = camspec
    if extra: t["extra"] = extra
    if use: t["use"] = use   # {"shot": id, "rec": record second}: more frames of another shot's range (a teaser cut)
    T.append(t); b += beats
D = lambda beats: beats * BEAT
# the teaser: the coach's face in full panic, then four disasters a beat each
shot("open0", "t-karen", 15.0, 2, None, use={"shot": "karen", "rec": 15.0})
shot("open1", "t-club3", 26.3, 1, None, use={"shot": "dog", "rec": 26.3})
shot("open2", "t-dive", 69.3, 1, None, use={"shot": "carl", "rec": 69.3})
shot("open3", "t-karen", 12.6, 1, None, use={"shot": "karen", "rec": 12.6})
shot("open4", "t-beach", 26.7, 1, None, use={"shot": "shark", "rec": 26.7})
card("rules"); card("r1")
# 1 NO RUNNING
shot("sprint", "t-resort", 24.55, 4, cam(seg(0, 0.7, "coach", 4.6, 1.0, 180, 0.8, 38, d2=4.0), seg(0.7, D(4), "coach", 3.2, 0.5, 0, 0.8, 42, d2=2.4, fov2=38, rel=True)))
shot("slip", "t-club3", 43.9, 4, cam(seg(0, 0.5, "coach", 3.0, 0.7, 25, 0.8, 42, rel=True), seg(0.5, D(4), "coach", 3.2, 0.8, 0, 0.7, 42, d2=2.7, rel=True)), extra=2.0)
# the core of the game, late in an Expert shift: a line of four, one picked, the places glow, the guest walks
shot("glow", "t-glow", 71.6, 6, cam(seg(0, D(6), "queue+pt:0,-3", 10, 8, -90, 0, 36, d2=9), hud=True))
card("r2")
# 2 NO DIVING: Carl from behind, then from the water looking up, then the splash (one continuous 2.5 s of the shift)
shot("carl", "t-dive", 67.5, 6, cam(seg(0, D(2), "person:9", 2.4, 0.7, 180, 1.0, 45, d2=3.4, h2=1.3, rel=True), seg(D(2), D(4), "pt:3.445,-4.31", 3.5, 0.25, -100, 1.6, 60), seg(D(4), D(6), "pt:3.445,-4.31", 3.0, 0.3, -90, 1.0, 55, d2=3.4)), extra=2.0, cuts=[[0.3, 1.1], [1.5, 3.2]])
card("r3")
# 3 NO DOGS: the dog at its own height, then the coach's face
shot("dog", "t-club3", 25.2, 6, cam(seg(0, D(5), "dog", 2.4, 0.5, 35, 0.45, 45, d2=3.2, rel=True), seg(D(5), D(6), "coach", 2.0, 1.4, 0, 1.4, 34, rel=True)), extra=2.0, cuts=[[0.65, 3.15]])
card("r4")
shot("kid", "t-fish", 36.1, 2, cam(seg(0, D(2), "kid", 2.1, 1.0, 40, 1.0, 38, d2=1.8, rel=True)))
shot("fish", "t-fish", 38.0, 2, cam(seg(0, D(2), "fish", 3.0, 0.7, -90, 0.3, 45, d2=2.4)))
shot("net", "t-fish", 51.0, 2, cam(seg(0, D(2), "coach", 3.0, 1.1, 30, 1.0, 40, d2=2.4, rel=True)), extra=2.0)
card("r5")
# 5 KEEP IT CLEAN: the floating poo low over the water, a swimmer behind it, everybody out, the coach with the skimmer
shot("poo", "t-poo", 59.3, 2, cam(seg(0, D(2), "poo", 2.2, 0.3, -60, 0.3, 40, d2=2.0), clear=False))
shot("poo3", "t-poo", 60.55, 2, cam({"t0": 0, "t1": D(2), "subject": "pt:0,0", "rel": False, "ease": True, "a": {"d": 11, "h": 7, "az": -90, "look": 0, "fov": 42, "side": 0}, "b": {"d": 11, "h": 7, "az": -90, "look": 0, "fov": 42, "side": 0}}, clear=False))
shot("poo4", "t-poo", 61.7, 2, cam(seg(0, D(2), "coach", 2.4, 1.4, 0, 1.4, 36, d2=1.9, rel=True), clear=False), extra=2.0)
card("r6")
shot("karen", "t-karen", 12.2, 6, cam(seg(0, 1.5, "karen", 3.0, 1.4, 50, 1.5, 36, d2=2.6, rel=True), seg(1.5, D(6), "coach", 2.4, 1.3, -40, 1.3, 36, d2=2.0, rel=True)), extra=2.5)
card("r7")
shot("shark", "t-beach", 25.9, 6, cam(seg(0, 1.0, "shark", 3.4, 0.5, -90, 0.2, 45), seg(1.0, 2.1, "shark", 3.0, 0.4, 0, 0.3, 45, rel=True), seg(2.1, D(6), "coach", 2.0, 1.4, 0, 1.4, 34, rel=True)), extra=2.0)
card("pools")
for pool, (c0, c1) in [("cruise", (1.9, 2.7)), ("roof", (3.6, 4.4)), ("onsen", (3.6, 4.4)), ("disco", (3.5, 4.3)), ("wave", (1.9, 2.7)), ("river", (1.9, 2.7)), ("senior", (1.9, 2.7)), ("arena", (1.9, 2.7))]:
    shot("pool-" + pool, "t-cine-" + pool, 70.0, 2, cine(0, D(2), c0, c1))
shot("swing", "t-aq", 12.9, 3)
shot("hammer", "t-aq", 23.0, 3)
shot("streak", "t-glow", 90.0, 4, cam(seg(0, D(4), "coach", 9, 6.5, -90, 0.3, 36, d2=7.5), hud=True))
card("guard")
shot("blackout", "t-outage", 46.6, 6)
shot("freak", "t-outage", 49.9, 3, cam(seg(0, D(3), "coach", 2.6, 1.4, 0, 1.4, 36, d2=2.0, rel=True)))
shot("rescue", "t-dive", 32.3, 3, cam(seg(0, D(3), "coach+rescue", 4.0, 0.9, -90, 0.6, 42, d2=3.2)))
T.append({"type": "still", "id": "marina", "beat": b, "beats": 4, "image": "dist/assets/story/marina-ready.webp", "zoom": [1.0, 1.07]}); b += 4
card("date", 4)
shot("end", "t-end", 100.0, 10, cam(seg(0, D(10), "pt:0,0", 12, 8, -90, 0, 44, d2=10)), kind="end")
assert b == 132, b
cues = []
def q(shot, at, file, gain=-6, **k): cues.append({"shot": shot, "at": at, "file": file, "gain": gain, **k})
for c in cards: q(c["id"], 0, "clink-1", -16)
cues.append({"beat": 8, "file": "whistle-1", "gain": -4})
q("open0", 0.0, "vo-m-argh-1", -6); q("open1", 0.0, "dog-bark-1", -6); q("open2", 0.0, "cannonball-1", -6); q("open3", 0.0, "karen-gasp-1", -6); q("open4", 0.0, "vo-f-scream-1", -8)
q("slip", 0.55, "vo-m-yelp-1", -8); q("slip", 1.0, "bonk-1", -6)
q("glow", 1.4, "clink-1", -10)
q("carl", 0.45, "bomb-whistle-1", -8); q("carl", 1.9, "cannonball-1", -3); q("carl", 1.95, "splash-2", -8)
q("dog", 0.3, "dog-bark-1", -6); q("dog", 1.4, "dog-bark-2", -8); q("dog", 2.1, "vo-m-oof-1", -9)
q("kid", 0.2, "kid-giggle-1", -5); q("fish", 0.15, "fish-flop-1", -6); q("fish", 0.6, "plop-1", -5); q("net", 0.3, "net-swish-1", -6)
q("poo", 0.1, "plop-2", -5); q("poo", 0.5, "ooh-1", -6); q("poo3", 0.05, "crowd-eww-1", -5); q("poo3", 0.2, "crowd-rush-1", -10); q("poo4", 0.3, "vo-m-huff-1", -9)
q("karen", 0.2, "karen-gasp-1", -4); q("karen", 1.7, "vo-m-panic-1", -10)
q("shark", 0.8, "splash-3", -9); q("shark", 1.2, "vo-f-scream-1", -8); q("shark", 2.45, "ship-bell-1", -5)
for p, f in [("cruise", "ship-bell-1"), ("roof", "clink-2"), ("onsen", "monkey-1"), ("disco", "air-horn-1"), ("wave", "wave-crash-1"), ("river", "whoosh-1"), ("senior", "clink-1"), ("arena", "cheer-1")]: q("pool-" + p, 0.05, f, -9)
q("swing", 0.1, "leak-spray-1", -8); q("hammer", 0.3, "hammer-hit-1", -4); q("hammer", 1.0, "hammer-hit-2", -4); q("hammer", 1.6, "hammer-hit-1", -5)
q("streak", 0.4, "cheer-2", -12); q("streak", 1.2, "clink-2", -10); q("streak", 2.0, "clink-2", -9)
q("blackout", 0.4, "power-down-1", -4); q("blackout", 1.2, "vo-f-scream-2", -10); q("blackout", 2.2, "vo-m-panic-1", -10)
q("freak", 0.2, "vo-m-argh-1", -8); q("rescue", 0.1, "whistle-2", -8)
q("marina", 1.2, "plop-3", -12)
q("end", 0.2, "splash-3", -5); q("end", 0.9, "whistle-2", -6); q("end", 2.0, "cheer-2", -14)
json.dump({"name": "No Running! gameplay trailer", "bpm": BPM, "fps": 60, "renderFps": 60, "size": [1920, 1080], "musicStartBeat": 0, "totalBeats": b, "cards": cards, "jobs": jobs, "timeline": T, "cues": cues, "ambience": [{"file": "amb-swimmers-1", "beat": 0, "beats": 132, "gain": -26}], "musicHoles": [[114, 122]], "musicEndBeat": 125.5}, open(OUT, "w"), indent=1, ensure_ascii=False)
print("edit.json:", len(T), "entries,", b, "beats")
