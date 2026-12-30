# No Running! gameplay trailer

55.0 s, 1920x1080, 60 fps, H.264 High yuv420p tagged BT.709 (limited), AAC stereo at -14 LUFS (true peak -1.2 dBFS), 87 MB. Every shot is a real recorded shift
of the game (coach bot, seeded, replayed frame by frame with a director camera); no staged footage, no stand-in models (checked per frame). Raw frames stay outside the repo.

Files (the .mp4 files are ignored by git and handed over as files): `no-running-gameplay-trailer.mp4` (master, wave surf-rock rendered from `dist/music.mjs` + the game's own effects),
`…-alt-music.mp4` (the game's menu theme instead), `no-running-end-card.mp4`, `no-running-social-silent-33s.mp4`, `trailer-poster-1920x1080.jpg` (a real frame, no text),
`edit.json` (the whole plan), `verify-report.txt` (numbers), `logo/` (the brand's animated logo used for the end).

Filmed again on 26 December 2026 for the new look and joined on 30 December (the look and the flow director of 25 December changed every seed and
second). Same structure, length, music and sound design as before. All shots were filmed at the game's Ultra on GitHub's runners, in software drawing.
Under Marina and the date card the surf rock stops for the game's tea dance (`interludes`), where there had been three seconds of almost nothing.
In the power cut the seven dim frames of the lights' flicker are cut out (`cuts` in `edit.json`): with one of them left in, a second had four flashes, and
three is the limit for photosensitive players.

Timeline in seconds (144 BPM: beats in `edit.json`, seconds x 2.4), pool and seed (record seconds are in `edit.json`):

| s | What | Where |
| --- | --- | --- |
| 0-2.5 | the coach's panic and four teasers (dog, cannonball, Karen, shark) | from the shots below |
| 2.5-4.2 | cards POOL RULES, NO RUNNING | |
| 4.2-5.8 | two kids run, the coach meets them and blows the whistle | Splash Park 13 |
| 5.8-7.5 | the coach slips on a wet spot | Community Pool 25 |
| 7.5-10 | the play view: a guest picked, the places glow | Community Pool 11 (easy) |
| 10-13.3 | NO DIVING: the cannonball man, splash | Splash Park 15, carl@60 |
| 13.3-16.7 | NO DOGS: the dog, the coach holding the treats | Community Pool 39, dog@60 |
| 16.7-20 | NO FISHING: the kid with the bucket, the fish, the net | Community Pool 41, fish@30 |
| 20-23.3 | KEEP IT CLEAN: the mess, everybody out, the coach's face | Community Pool 3 and 36 |
| 23.3-26.7 | BE POLITE TO STAFF: Karen | Community Pool 39, karen@60 |
| 26.7-30 | NO SHARKS: the shark, the bell | Sharkfin Beach 13, shark@8 |
| 30-37.5 | 15 POOLS: eight pools' own intro cameras | Rooftop, Hot Springs, Disco, Wave, Senior (seed 6); Cruise 58, River 11, Arena 2 |
| 37.5-40 | the leak: the swing on the pipe, the hammer | Aquatic Centre 4, leak@8 |
| 40-41.7 | the streak | Kids Pool 29 |
| 41.7-47.5 | LIFEGUARD: the power cut, the coach, the rescue with the ring | Community Pool 50 (outage@75), Jumping Pool 2 |
| 47.5-55 | Marina, the date card, the logo | |

Rebuild: `tools/trailer/plan.py` writes `edit.json`; `tools/trailer/mkqueue.py final` makes the film queue (GitHub runners through `film-remote.sh`, or locally with
`tools/trailer/film-job.mjs <queue.json> <job> <dir>`; a queue has at most 20 jobs and Mac jobs with the same `group` share a runner, so split the
queue: a job waiting 15 minutes for a Mac is cancelled and has to be sent again), chunks go to `$WORK/chunks`; then `WORK=… tools/trailer/rebuild.sh` (cards, music, mix, build, encodes, poster, verify, about 35 min; `POSTER_T=28.3` is the
shark for the poster; it needs 6 GB free). `mkqueue.py stills` makes one picture at the start, middle and end of every shot, to judge the cameras first.
Store clips: `WORK=… CHUNKS=… python3 tools/trailer/clips.py` (writes `marketing/steam/clips/`). Nobody has listened to the audio; only measured.
