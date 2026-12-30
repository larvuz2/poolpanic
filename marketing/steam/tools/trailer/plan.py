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
# Filmed again on 26 December 2026 for the new look. The flow director (25 December) changed the simulation, so every seed and second was found again.
def job(id, pool, seed, clear=8, **k):
    j = {"id": id, "pool": pool, "seed": seed, **k}
    if clear: j["clear"] = clear   # (bot-run.mjs --clear: the water stays blue, as an attentive player keeps it)
    return j
GLOW = {"GLOW": "1", "GLOW_FROM": "72", "GLOW_BLOCK": "36-72", "GLOW_HOLD": "60"}
jobs = [
  job("t-run", "resort", 13),
  job("t-flee", "club", 36, clear=0, bot="glow", env={"POO": "1", "GLOW": "0"}),
  job("t-river", "river", 11, level="expert"),
  job("t-ship", "cruise", 58, level="expert"),
  job("t-arena", "arena", 2, level="expert"),
  job("t-slip", "club", 25),
  job("t-glow", "club", 11, level="easy", bot="glow", zoom=1.65, env={"GLOW": "1", "GLOW_FROM": "8", "GLOW_SHOW": "9", "GLOW_HOLD": "48", "GLOW_STEP": "-1,0,30", "GLOW_AFTER": "100"}),
  job("t-streak", "kids", 29),
  job("t-carl", "resort", 15, force="carl@60"),
  job("t-dog", "club", 39, force="dog@60"),
  job("t-fish", "club", 41, force="fish@30"),
  job("t-poo", "club", 3, clear=0, bot="glow", env={"POO": "1", "GLOW": "0"}),
  job("t-karen", "club", 39, force="karen@60"),
  # (the two teasers of Karen are takes of their own, so that they film on their own machines)
  job("t-karen-o0", "club", 39, force="karen@60"),
  job("t-karen-o3", "club", 39, force="karen@60"),
  job("t-poo2", "club", 3, clear=0, bot="glow", env={"POO": "1", "GLOW": "0"}),
  job("t-beach", "beach", 13, force="shark@8"),
  job("t-aq", "aquatic", 4, force="leak@8"),
  job("t-outage", "club", 50, force="outage@75"),
  job("t-outage2", "club", 50, force="outage@75"),
  job("t-rescue", "dive", 2),
  job("t-end", "club", 3, level="expert", bot="glow", env={"GLOW": "1", "GLOW_FROM": "72", "GLOW_BLOCK": "48-72"}),
]
for p in ["roof", "onsen", "disco", "wave", "senior"]:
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
def later(camspec, d):   # the same camera for a take that starts d seconds after the shot it is written for
    return dict(camspec, segs=[dict(g, t0=round(g["t0"] - d, 6), t1=round(g["t1"] - d, 6)) for g in camspec["segs"]])
KAREN = cam(seg(0, 1.5, "karen", 4.2, 1.4, 45, 2.1, 44, d2=3.9), seg(1.5, D(6), "coach", 2.4, 1.3, 40, 1.3, 36, d2=2.0, rel=True))
# the teaser: the coach's face in full panic, then four disasters a beat each
shot("open0", "t-karen-o0", 64.8, 2, later(KAREN, 64.8 - 62.1))
shot("open1", "t-dog", 63.6, 1, None, use={"shot": "dog", "rec": 63.6})
shot("open2", "t-carl", 94.9, 1, None, use={"shot": "carl", "rec": 94.9})
shot("open3", "t-karen-o3", 62.6, 1, later(KAREN, 62.6 - 62.1))
shot("open4", "t-beach", 23.0, 1, None, use={"shot": "shark", "rec": 23.0})
card("rules"); card("r1")
# 1 NO RUNNING: two kids tear round the deck, the coach meets them and blows the whistle (the game's title, as play)
shot("sprint", "t-run", 75.6, 4, cam(seg(0, D(4), "pt:3.5,-10.3", 4.6, 1.0, -108, 0.7, 40, d2=4.2), hud=True))
shot("slip", "t-slip", 96.5, 4, cam(seg(0, 0.65, "coach", 2.9, 0.8, 15, 0.85, 44, d2=2.6, rel=True), seg(0.65, D(4), "pt:-2.6,-10.4", 3.2, 0.9, 140, 0.7, 46, d2=2.9)), extra=2.0)
# the core of the game: a guest picked, the places glow, the guest walks (the game's own play view and HUD, at the player's own zoom: a three-lane pool, the pick at 9.0 s, the send at 9.8 s, the guest walks to a lane)
shot("glow", "t-glow", 8.8, 6, None)
card("r2")
# 2 NO DIVING: the cannonball man charges, flies and lands (one continuous 2.5 s of the shift)
shot("carl", "t-carl", 92.9, 6, cam(seg(0, D(2), "carl", 4.0, 1.0, 0, 0.9, 45, d2=3.4, rel=True), seg(D(2), D(4), "pt:-7.5,2.0", 5.0, 0.8, 60, 1.2, 55), seg(D(4), D(6), "pt:-6.7,2.0", 4.6, 1.5, 110, 0.9, 55, d2=5.4)), extra=2.0)
card("r3")
# 3 NO DOGS: the dog at its own height, then the coach's face
shot("dog", "t-dog", 62.5, 6, cam(seg(0, D(5), "dog", 2.3, 0.55, -35, 0.45, 45, d2=3.0, rel=True), seg(D(5), D(6), "coach", 3.5, 1.2, 0, 1.6, 42, d2=3.3, rel=True)), extra=2.0)
card("r4")
shot("kid", "t-fish", 34.6, 2, cam(seg(0, D(2), "kid", 2.4, 1.1, -60, 0.95, 38, d2=2.1)))
shot("fish", "t-fish", 38.4, 2, cam(seg(0, D(2), "fish", 2.3, 1.5, 35, 0.1, 45, d2=1.9, h2=1.3, rel=True)))
shot("net", "t-fish", 49.2, 2, cam(seg(0, D(2), "coach", 3.0, 1.3, 110, 0.4, 40, d2=2.7, rel=True)), extra=2.0)
card("r5")
# 5 KEEP IT CLEAN: the mess low over the water, everybody out, the coach's face
shot("poo", "t-poo", 61.2, 2, cam(seg(0, D(2), "poo", 2.2, 0.35, -12, 0.35, 40, d2=1.95), clear=False))
shot("poo3", "t-flee", 71.4, 2, cam(seg(0, D(2), "pt:6.7,0.6", 4.8, 1.4, -68, 1.0, 46, d2=4.2), clear=False))
shot("poo4", "t-poo2", 60.9, 2, cam(seg(0, D(2), "coach", 2.3, 1.4, 0, 1.35, 36, d2=1.9, rel=True), clear=False), extra=2.0)
card("r6")
shot("karen", "t-karen", 62.1, 6, KAREN)
card("r7")
shot("shark", "t-beach", 22.2, 6, cam(seg(0, 0.65, "shark", 3.4, 0.5, -90, 0.2, 45), seg(0.65, 1.45, "shark", 3.0, 0.4, 0, 0.3, 45, rel=True), seg(1.45, 2.05, "pt:-10.6,-0.6", 4.4, 1.7, -84, 1.5, 44, d2=4.0), seg(2.05, D(6), "shark", 4.5, 1.2, -90, 0.3, 45)), extra=2.0)
card("pools")
POOLSHOTS = {   # a director's camera where the pool's own intro camera has nobody in it
    "cruise": ("t-ship", 106.2, cam(seg(0, D(2), "pt:-8.5,1", 6.8, 1.9, 90, 0.9, 52, d2=6.2))),
    "river": ("t-river", 108.3, cam(seg(0, D(2), "pt:-2.3,1", 6.0, 1.2, -50, 0.5, 46, d2=5.5))),
    "arena": ("t-arena", 103.5, cam(seg(0, D(2), "pt:0,0", 10.5, 1.6, -90, 1.9, 54, d2=10.0))),
}
CINE = {"roof": (3.6, 4.4), "onsen": (4.0, 4.7), "disco": (4.15, 4.85), "wave": (2.2, 3.0), "senior": (1.9, 2.7)}
for pool in ["cruise", "roof", "onsen", "disco", "wave", "river", "senior", "arena"]:
    if pool in POOLSHOTS: j, r, c = POOLSHOTS[pool]
    else: j, r, c = "t-cine-" + pool, 70.0, cine(0, D(2), *CINE[pool])
    shot("pool-" + pool, j, r, 2, c)
shot("swing", "t-aq", 19.5, 3)
shot("hammer", "t-aq", 28.0, 3)
shot("streak", "t-streak", 37.3, 4, None)
card("guard")
shot("blackout", "t-outage", 81.6, 6, cuts=[[0.15, 12.999 / 60], [20 / 60, 3.0]])   # the dim frames of the flicker (13 to 19) are cut (just under 13: at 13 one of them slipped in): 3 flashes a second is the limit
shot("freak", "t-outage2", 83.5, 3, cam(seg(0, D(3), "coach", 2.9, 1.4, 0, 1.5, 46, d2=2.7, rel=True)))
shot("rescue", "t-rescue", 95.55, 3, cam(seg(0, D(3), "pt:-0.4,-4.8", 3.3, 1.0, -30, 0.4, 46, d2=3.0)))
T.append({"type": "still", "id": "marina", "beat": b, "beats": 4, "image": "dist/assets/story/marina-ready.webp", "zoom": [1.0, 1.07]}); b += 4
card("date", 4)
shot("end", "t-end", 100.0, 10, cam(seg(0, D(10), "pt:0,0", 16, 11, -90, 0, 42, d2=13.5, h2=9.5)), kind="end")
assert b == 132, b
cues = []
def q(shot, at, file, gain=-6, **k): cues.append({"shot": shot, "at": at, "file": file, "gain": gain, **k})
for c in cards: q(c["id"], 0, "clink-1", -16)
cues.append({"beat": 8, "file": "whistle-1", "gain": -4})
q("open0", 0.0, "vo-m-argh-1", -6); q("open1", 0.0, "dog-bark-1", -6); q("open2", 0.0, "cannonball-1", -6); q("open3", 0.0, "karen-gasp-1", -6); q("open4", 0.0, "vo-f-scream-1", -8)
q("slip", 0.7, "vo-m-yelp-1", -8); q("slip", 1.0, "bonk-1", -6)
q("glow", 0.2, "clink-1", -10)
q("carl", 1.0, "bomb-whistle-1", -8); q("carl", 1.9, "cannonball-1", -3); q("carl", 1.95, "splash-2", -8)
q("dog", 0.3, "dog-bark-1", -6); q("dog", 1.4, "dog-bark-2", -8); q("dog", 2.1, "vo-m-oof-1", -9)
q("kid", 0.2, "kid-giggle-1", -5); q("fish", 0.15, "fish-flop-1", -6); q("fish", 0.6, "plop-1", -5); q("net", 0.7, "net-swish-1", -6); q("sprint", 0.1, "kid-giggle-1", -7); q("sprint", 0.2, "whistle-2", -9); q("sprint", 0.95, "whistle-2", -4)
q("poo", 0.1, "plop-2", -5); q("poo", 0.5, "ooh-1", -6); q("poo3", 0.05, "crowd-eww-1", -5); q("poo3", 0.2, "crowd-rush-1", -10); q("poo4", 0.3, "vo-m-huff-1", -9)
q("karen", 0.2, "karen-gasp-1", -4); q("karen", 1.7, "vo-m-panic-1", -10)
q("shark", 0.8, "splash-3", -9); q("shark", 1.0, "vo-f-scream-1", -8); q("shark", 1.55, "ship-bell-1", -5)
for p, f in [("cruise", "ship-bell-1"), ("roof", "clink-2"), ("onsen", "monkey-1"), ("disco", "air-horn-1"), ("wave", "wave-crash-1"), ("river", "whoosh-1"), ("senior", "clink-1"), ("arena", "cheer-1")]: q("pool-" + p, 0.05, f, -9)
q("swing", 0.1, "leak-spray-1", -8); q("hammer", 0.2, "hammer-hit-1", -4); q("hammer", 0.9, "hammer-hit-2", -4)
q("streak", 0.5, "whistle-2", -8); q("streak", 0.7, "cheer-2", -12); q("streak", 1.1, "clink-2", -10)
q("blackout", 0.33, "power-down-1", -4); q("blackout", 1.2, "vo-f-scream-2", -10); q("blackout", 2.2, "vo-m-panic-1", -10)
q("freak", 0.2, "vo-m-argh-1", -8); q("rescue", 0.1, "whistle-2", -8)
q("marina", 1.2, "plop-3", -12)
q("end", 0.2, "splash-3", -5); q("end", 0.9, "whistle-2", -6); q("end", 2.0, "cheer-2", -14)
json.dump({"name": "No Running! gameplay trailer", "bpm": BPM, "fps": 60, "renderFps": 60, "size": [1920, 1080], "musicStartBeat": 0, "totalBeats": b, "cards": cards, "jobs": jobs, "timeline": T, "cues": cues, "ambience": [{"file": "amb-swimmers-1", "beat": 0, "beats": 132, "gain": -26}], "musicHoles": [[114, 122]], "interludes": [{"song": "senior", "beat": 114.5, "beats": 7.5, "gain": 2}], "musicEndBeat": 125.5}, open(OUT, "w"), indent=1, ensure_ascii=False)
print("edit.json:", len(T), "entries,", b, "beats")
