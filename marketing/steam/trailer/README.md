# No Running! gameplay trailer

55.0 s, 1920x1080, 60 fps, H.264 High yuv420p tagged BT.709 (limited), AAC stereo at -14 LUFS (true peak -1.2 dBFS), 87 MB. Every shot is a real recorded shift
of the game (coach bot, seeded, replayed frame by frame with a director camera); no staged footage, no stand-in models (checked per frame). Raw frames stay outside the repo.

Files (the .mp4 files are ignored by git and handed over as files): `no-running-gameplay-trailer.mp4` (master, wave surf-rock rendered from `dist/music.mjs` + the game's own effects),
`…-alt-music.mp4` (the game's menu theme instead), `no-running-end-card.mp4`, `no-running-social-silent-33s.mp4`, `trailer-poster-1920x1080.jpg` (a real frame, no text),
`edit.json` (the whole plan), `verify-report.txt` (numbers), `logo/` (the brand's animated logo used for the end).

Timeline (s): 0-6 coach's face and four teasers; 6-8 card NO RUNNING; 8-18 sprint, slip; 18-24 play view with streak; 24-26 NO DIVING; 26-32 Carl; 32-34 NO DOGS; 34-40 dog;
40-42 NO FISHING; 42-48 kid, fish, net; 48-50 KEEP IT CLEAN; 50-56 poo; 56-58 BE POLITE TO STAFF; 58-64 Karen; 64-66 NO SHARKS; 66-72 shark; 72-74 15 POOLS;
74-90 eight pool sweeps; 90-96 leak; 96-100 streak; 100-102 LIFEGUARD; 102-114 power cut, freak-out, rescue; 114-122 Marina and the date card; 122-132 logo (in beats of 144 BPM: seconds x 2.4).

Rebuild: `tools/trailer/plan.py` writes `edit.json`; `tools/trailer/mkqueue.py final` makes the film queue (GitHub runners through `film-remote.sh`, or locally with
`tools/trailer/film-job.mjs <queue.json> <job> <dir>`), chunks go to `$WORK/chunks`; then `WORK=… tools/trailer/rebuild.sh` (cards, music, mix, build, encodes, poster, verify, about 35 min).
Store clips: `WORK=… CHUNKS=… python3 tools/trailer/clips.py` (writes `marketing/steam/clips/`). Nobody has listened to the audio; only measured.
