# The capture rig: real play, filmed

Gameplay pictures for the store page (Valve: "real play, not staged or pre-rendered stills") and the frames of every clip and the
trailer come from this rig. Nothing in a frame is placed by hand: a **bot plays a real shift** in Node, its inputs are **recorded
exactly as the game's own recorder does** (`dist/replay.mjs`), and the real page **plays the same shift again** through the
simulation's own input methods, drawn by the game's own frame function, with **the game's own camera and HUD** (the player's zoom is the
only thing that may be added, `--zoom`, the same as the + key).

| File | What |
| --- | --- |
| `bot-run.mjs` | `node bot-run.mjs --pool club --level hard --seed 7 [--force karen@30,dog@50] [--man carl] --out run.json`: free play at that pool and difficulty with that seed, played by the coach bot (`check-bot.mjs`, the one the balance is measured with). `--force kind@seconds` calls an incident up by the DEV menu's own door (`triggerChaos`: an input, so it is recorded). `--man carl|leopard` chooses the cannonball man (the odd tiers have the leopard man). About 1 to 5 s a shift. The run holds the record (`inputs`, `vecs`, a state hash every 60 ticks) and `events`: every event of the simulation with its tick (`n:1` marks the noisy ones: splashes, points, footsteps), for the scanner and for laying sound under the pictures. |
| `verify.mjs` | `node verify.mjs run.json`: plays the record again in Node, every hash must match. |
| `scan.mjs` | `node scan.mjs --pools club,cruise --seeds 1-40 [--force …] [--man …] --top 4`: runs many seeds and ranks the moments by `KINDS` (what, weight), then by how busy the 3 s round it is. 130 shifts take about two minutes. |
| `film.cjs` | `node film.cjs run.json --at 44.5 --out shot.png` (one frame; `--at 40,44,50` several, `-T` added to the name) or `--from 40 --to 46 --fps 30 --out frames/` (frames `f0000.png`…, `events.json` = the events of that stretch with `t` in seconds from the first frame, and `manifest.json`). Times are record seconds (tick/60, the 3 s countdown included). Options: `--size 1920x1080`, `--quality low\|medium\|standard\|high` (the game's own setting; Standard is what the page uses), `--warm 2.5` (unseen frames before the first, so the camera, tags and particles have settled), `--zoom 1.6`, `--slowmo` (keep the game's sting slow motion and hit-stops; off by default so the motion is even), `--jpg 92`, `--edit "T:js"` (js run at record time T), `--fps 60`. |
| `render-set.mjs`, `recipes.json` | **One command makes the whole set again.** `node render-set.mjs shots` (the gameplay screenshots into `shots/gameplay/`), `clips` (the About clips into `clips/`), `all`; `--draft` makes 960×540 Medium pictures into `shots/draft/` to judge a composition. A recipe is a pool, a seed, a difficulty, forced incidents, a moment and a camera zoom: the whole truth of a picture. |
| `encode.py`, `sheet.py` | frames → MP4/WEBM/GIF (looped by a cross-fade); a contact sheet of any pictures. |

**No stand-ins** (26 December 2026): `standins-page.js` loads every figure, animal and carried item in the page before the shift is built, and every drawn
frame is checked (a monkey of balls was in the first pictures of the new look); a stand-in drawn says `STANDINS` and fails the job. `bot-run.mjs --stalk M`
(a job's `stalk`) walks the coach up to M metres from the shark and holds him there instead of ringing the bell (the same inputs a player gives). Give a
still or a range after a fast-forward `warm: 6`: with less, the confetti of the whole skipped stretch is still in the air. The page's own CSS animations
(the stamps) run on the shift's clock while filming.

**The film's clock** (26 December 2026). From the first fast-forward or frame on, the page's `performance.now` and `setTimeout` run on the shift's time
(a tick at a time through a skipped stretch), and so do `requestAnimationFrame` (held, called with the rig's time) and every CSS transition,
CSS animation and Web Animation (paused, their time set from the tick they were first seen). Before this a frame that took half a minute to
draw removed a score or a stamp after one frame, and a card from a stretch skipped over (its events reach the page at once) stood in the picture
long after a player would have seen it go (a stale "STREAK LOST" was in seven of the ten screenshots). Measured in a film: a stamp 1.2 to 1.6 s,
a rising score 1.77 s, a coin gain 1.2 s, the streak-lost card 3.43 s, as in play. Still on the real clock: `Date.now` (only seeds), `setInterval` and
`requestIdleCallback` (the crash log and reports; nothing visible). Give `warm: 6` so that whatever the skipped stretch left has run out.

## How it stays exact

* The page starts a real free-play shift (`__pool.startFree`) with `Date.now` and `Math.random` fixed for that instant, so its plan
  and seed are the record's; the page's `requestAnimationFrame` callbacks are held and this script calls them with a clock it
  controls (every frame `1/fps`, so a slow software renderer gives perfectly even motion); the simulation's ticks are made by the
  script before each frame (1 at 60 fps, 2 at 30), the record's inputs go in on their ticks, and the state hash is compared with the
  record's every 60 ticks. **A line `DRIFT at tick N` means the frames after tick N are not the recorded shift** (they are still the
  real game, played on from the same inputs, but the bot's choices no longer fit): film only before it, or choose another moment.
* What the bot does that is not an input is mirrored: `crampAt = Infinity` for everyone before each tick (its `manage()`; the creator's
  balance numbers are measured the same way).
* The page waits for START to stop saying LOADING (the Community Pool's Harbourside and the swimmers load behind the menu), and
  5 s after the shift begins for the venue's props. Before that fix a shot showed the classic stand-ins.
* No cursor, no DEV item (that is the menu's), no 🐞 (that is playtest mode's), no debug overlay (`?debug` only exposes `window.__pool`).
  Dev mode is on (`?dev=1`: every pool open); it changes nothing in a shift.

## On GitHub's runners (the way the finals are made)

This machine draws the 3D game in software, and its render slots are shared. The finals and the clips are filmed on the runners
(`.github/workflows/film.yml`): `./film-remote.sh "<note>" <queue file>` (here; commit and push the code to be filmed first, then it pushes one commit
that changes only the queue) starts one runner a job; a job (`marketing/steam/tools/trailer/film-job.mjs`, format in its header) is one recorded
shift and the ranges of it to film (`still: true` keeps the PNG frames, else a near-lossless MKV). My queues: `store-queue.json` (the ten screenshots and
their candidates), `store-clips-queue.json` (the About clips). Then `fetch-artifacts.sh <run id> <dir>`, `pick-shots.py <dir>` (the picks are in
`store-picks.json`) and `make-clips.py <dir>` (crop, join, encode). A job takes 3 to 8 minutes (the page, the venue, 9 frames at 1920×1080
about 10 s each); when other workflows fill GitHub's runners a run can wait an hour.
Job fields beyond the trailer's: `man`, `zoom`, `edits`, `args` (e.g. `--coachcam --aim v:karen`).

## What the bot does that a player would (recorded, the same in Node and the page)

* `--clear 8` (the store pictures): the water stays clear (`contamination` held at 8 at most, i.e. clarity 92% or more; the Water Check stays hidden and
  the water blue). An attentive player does it with chlorine runs; the test bot never does, and by the middle of a shift its pools are green. It is a
  recorded hack (`hacks.clearWater`, applied before every tick by `bot-run.mjs` and `film.cjs` alike), so the hashes still agree.
* `--line 14`: guests are sent only in a 5 s burst every 14 s, so a line of four to six waits by the door (the bot sends each at once otherwise).
* `crampAt = Infinity` for everyone (`hacks.noCramps`): the bot's own rule, as in the balance measurements.
* `--force kind@s`: an incident called up as the DEV menu does (an input, recorded). `--man carl|leopard`.

## Coach Cam pictures

`--coachcam` turns the page's Coach Cam on (a mode of the game: the player's own eyes, the HUD on, things are big). The page copies the look
into the coach (`lookAngle`); the rig puts it back to null after every frame, so the recorded shift is not changed. `--aim` turns the look to
the subject each frame: `v:karen` (a visitor kind), `shark`, `monkey`, `swim`, `p:vip`, `xz:x,z`; `--pitch` radians.

## Finding good moments

`scan.mjs` ranks by the incident's weight, how near the coach is, how busy the 3 s round it is, **how many guests stand within 14 m of the coach**
(`crowd`), and for the dives how many splash within a second (`cluster`). The dog's moment is the theft (`dog-steal`), not the closest approach
(that is the catch, with its GOOD DOG stamp over the picture). Water clarity falls through a shift (45% at the start of late-game, 2% at the hot
springs by the end): a clear-water picture is earlier, a full-pool picture later; the best are in the middle.

## Speed (measured 24 December 2026)

| | seconds a frame |
| --- | --- |
| this machine, others running (load 4 to 12), one film, 960×540 Medium | 1.2 to 2.7 |
| this machine, 1920×1080 Standard | about 14 |
| a runner, 1920×1080 Standard, a still of 3 frames | about 8 to 10 (a job of 9 frames and 3 warm-ups: 200 to 470 s with the page and the venue) |

A film costs about a minute before its first frame (the page, the venue's models, 5 s to settle).

## Known limits

* DRIFT (fixed on 24 December): the record's numbers went through Playwright's `evaluate` arguments, which change the last digit of some of them
  and turn `undefined` into `null`; the record is now passed as text. The page's own frame also sets the walk and the hold every frame; only the rig's
  ticks may (the rig replaces `setMovement` and `clearInput`). No film has drifted since. A `DRIFT at tick N` line still means the frames after N
  are not the recorded shift.
* DRIFT (found and fixed on 26 December): the bot put spare fins down and let go of its pick by writing on the shift, not through an input, so
  even `verify.mjs` drifted (Wave Pool, seed 1); and the Coach Cam's `--aim monkey` sorted the shift's own list of monkeys (Hot Springs, seed 8).
  Both are mended, but a run made before has to be made again (`bot-run.mjs`, the same options: the same shift, with the missing inputs in it).
* Node's sines are not the page's: `bot-run.mjs` plays in Node 22 and the film in Chromium, and about one shift in thirty drifts for that alone.
  A film that drifts is recorded again with the desktop app's engine, which agrees with Chromium (it plays a slightly different shift from the
  same seed): `ELECTRON_RUN_AS_NODE=1 desktop/node_modules/.bin/electron marketing/steam/tools/capture/bot-run.mjs …`.
* No co-op: a co-op shift needs a session (Steam), which a page without one cannot start. The co-op pictures are not made here.
* CSS transitions of the HUD (the coin counter) run on the real clock: a still waits 0.6 s for them to settle.
* Chosen by eye on a sheet only: nothing here says a picture is good; look at every one at full size (a card cut at the screen's edge, a tag over
  the coin or the clock, nobody to look at).
