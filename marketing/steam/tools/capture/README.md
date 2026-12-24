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

## Speed (measured 24 December 2026, other jobs running: load average 4 to 12 on 4 cores, software drawing)

| | seconds a frame, one film | two films at once |
| --- | --- | --- |
| 960×540, Medium | about 1.2 to 2.7 | about 2.5 to 4.5 |
| 1280×720, Medium | about 10 (loaded) | |
| 1920×1080, Standard | about 14 (loaded; a still of a venue first seen costs the venue's load: a minute) | |

A film costs about a minute before its first frame (the page, the venue's models, 5 s to settle). Sequences are best filmed in
long ranges, not many short ones. The drawing is the cost (the software renderer, not the game); a real graphics card would make
a frame in milliseconds, so this is the thing to move to a faster machine if the trailer needs thousands of frames.

## Known limits

* DRIFT: some moments drift after a point in the page (seen at the Aquatic Centre's leak around 59 s, and at the Sunset Lagoon's
  Leopard Man at 42 s): something the page does between frames (not found yet) touches the simulation there. The recipes keep to
  the moments before it; `render-set.mjs` stops on a drift only if asked (`--strict`).
* No co-op: a co-op shift needs a session (Steam), which a page without one cannot start. The co-op pictures are not made here.
* CSS transitions of the HUD (the coin counter) run on the real clock: a still waits 0.6 s for them to settle; a clip frame may catch
  one mid-way.
