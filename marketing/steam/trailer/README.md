# The gameplay trailer: No Running! (55 s, 1920×1080, 60 fps)

Marked **Gameplay** on Steam: every picture is real play of the real game, filmed with the game's own simulation, camera options and HUD. Nothing is
staged or pre-rendered: each shot is a recorded shift (a seed, a pool, a coach bot) played again exactly, and the film's only inventions are the sign
cards, the Marina still and the logo's own animation.

## What is in it (144 BPM, 132 beats; the cuts are on the beat)
| Beats | Time | Picture |
| --- | --- | --- |
| 0–6 | 0–2.5 s | the Community Pool's own opening sweep (low, across the water) |
| 6–10 | 2.5–4.2 | cards **POOL RULES**, **1 NO RUNNING** |
| 10–18 | 4.2–7.5 | the coach sprints over Splash Park's painted NO RUNNING; the Community Pool: a wet spot, he is on his back |
| 18–24 | 7.5–10 | the heart of the game, with its HUD: pick a guest, the places glow |
| 24–32 | 10–13.3 | **2 NO DIVING**: Carl from behind on the high board, then the splash |
| 32–40 | 13.3–16.7 | **3 NO DOGS**: the dog with the fins, at its own height |
| 40–48 | 16.7–20 | **4 NO FISHING**: the boy and his fish, the fish at the lane rope, the coach's net |
| 48–56 | 20–23.3 | **5 KEEP IT CLEAN**: the tummy ache |
| 56–64 | 23.3–26.7 | **6 BE POLITE TO STAFF**: Karen and the coach's hands over his ears |
| 64–72 | 26.7–30 | **7 NO SHARKS**: the fin on Sharkfin Beach |
| 72–90 | 30–37.5 | **15 POOLS**: eight of them, each in its own intro sweep |
| 90–100 | 37.5–41.7 | the leak in the plant room; the streak at the Jumping Pool |
| 100–114 | 41.7–47.5 | **1 LIFEGUARD**: the power cut, the coach's face, the ring rescue |
| 114–122 | 47.5–50.8 | silence, Marina on her doorstep (the game's own still), **…AND A DATE ON SUNDAY** |
| 122–132 | 50.8–55 | the logo lands with its splash; the coach runs across behind it |

No co-op, no prices, dates, quotes, website or other platform appears anywhere. The power cut obeys the game's limit of fewer than three flashes a second
(the film's own check says so: `verify.py`).

## Files
- `no-running-gameplay-trailer.mp4`: the film (H.264 High, yuv420p, BT.709, 60 fps, about 12.5 Mbps, AAC 320 kbps 48 kHz, faststart, under 95 MB).
- `no-running-gameplay-trailer-alt-music.mp4`: the same film with the game's menu theme (72 BPM, its beats on every second beat of the film) instead of the surf-rock song.
- `no-running-end-card.mp4`: the logo end card alone. `trailer-poster-1920x1080.jpg`: one real frame, no text. `edit.json`: the film as data (cards, records, camera, cues).
- `logo/`: the logo's animated end card and idle loop (made by the brand work), used as they are.

## How it is made, and how to make it again
1. `tools/trailer/plan.py` writes `edit.json` (the records, the timeline in beats, the director's camera per shot, the sound cues).
2. `tools/trailer/mkqueue.py final` turns it into a film queue (one job per recorded shift, a range per shot); `film-remote.sh` (or `workflow_dispatch`) runs
   `.github/workflows/film.yml` on GitHub's runners: each job plays its shift with the coach bot (`tools/capture/bot-run.mjs`), films every range in a real
   Chromium with software drawing (`film-multi.cjs`, from `tools/capture/film.cjs` by `mk-multi.py`), and uploads near-lossless chunks. The director's camera
   (`cam-page.js`) is placed after the game's own sync and before its render, so the shift is untouched; the Community Pool opening and the 15-pool cuts play
   the game's own intro cinematic (`scene/intro-cinematic.mjs`) as the camera.
3. `tools/trailer/rebuild.sh` (cards, the song rendered offline from `dist/music.mjs`, the mix from the game's own effects, the frames, the encodes, the checks).
   The sound: `music.cjs` plays the Wave Pool's surf rock through the game's own voices into an OfflineAudioContext; `mix.py` places `dist/assets/sfx` on the cues
   and masters to −14 LUFS.

What nobody has done: listen to it, or watch it on a real screen.
