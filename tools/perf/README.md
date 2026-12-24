# The performance rig (24 December 2026)

Finds every slow frame of the game and names its cause. Everybody's work on smoothness is judged by it. It changes nothing in `dist/`.

## Run one case, one line

```
NODE_PATH=$(npm root -g) node tools/perf/run.mjs --pool onsen --force monkey@12 --from 10 --to 30 --ff --out tools/perf/out/onsen-monkey
```

(In this working copy, wrap it in the machine's slots: `…/steam/render-slot.sh node tools/perf/run.mjs …`. A case of 20 s of play takes about 3 to 6 minutes on this
machine's software drawing; GitHub's runners are about twice as fast and alone on their cores.)

It prints a summary and writes `PREFIX.json` (every frame), `PREFIX.summary.json` (what the report is made of) and, with `--profile 250`, `PREFIX.cpuprofile`.
`node tools/perf/analyze.mjs PREFIX.json` prints the summary again from the raw report.

| option | meaning |
| --- | --- |
| `--pool` | a `POOLS` id (`club`, `onsen`, `lagoon`, `aquatic`…) |
| `--force kind@s` | an incident the way the dev menu forces it (`dist/dev-menu.mjs forceStep`, recorded as an input): `cramp dog fish carl outage karen massage influencer shark leak`; or `monkey` (a snow monkey now, at the Mountain Hot Springs). Without it the shift's own director plays. |
| `--from A --to B` | the window, in seconds of the shift clock (the 3 s countdown included). Frames before A are `pre` (not in the medians), A to B are `play`. Default: the whole shift. |
| `--ff` `--settle 4` | skip drawing up to `settle` s before A (the simulation runs, nothing is drawn), then play on from there. Fast, and the real thing from A on. |
| `--hz 60` | the screen's rate: the rig steps the page's own frame function with a clock of `1000/hz` ms, so 75 Hz or 144 Hz show what the frame limit and the accumulator really do |
| `--light` | no WebGL hooks: script times and memory without the probe's own work (the full probe adds a little to every GL call) |
| `--profile 250` | a CPU profile, one sample every 250 µs, attributed to the game's own functions for the slow frames |
| `--first` | start the shift at once after launch (models still loading), not after the menu has loaded them |
| `--idle` | the coach stands still (the bot otherwise plays the shift well) |
| `--size 640x360` `--level hard` `--seed 7` `--quality` | the window, the difficulty, the shift's seed, a Settings graphics level |

## How it measures

* `probe.js` is injected before the page's scripts (Playwright `addInitScript`). It holds `requestAnimationFrame` and the driver steps the page's own `animate`/`frame`
  one frame at a time with its own clock: a frame costs what it costs, timers and loads run between frames on the real clock, the simulation's rhythm is the
  page's own accumulator's. The record of the shift (`record.mjs`: the coach bot plays it in Node, as the filming rig does) goes into the simulation's own input methods on
  its ticks, and the state hash is checked every 60 ticks (a `DRIFT` line says the page played a different shift).
* Every frame: script time of the animation-frame callback; ticks run; where the coach and one walking guest were drawn on screen; the page's stage times (`__pool.stageMs`);
  on the WebGL2 context, counted: draw calls, triangles, programs linked, shaders compiled, synchronous questions (`getProgramParameter`, `readPixels`, `getError`…), pictures
  sent (pixels, bytes), mipmaps made, geometry bytes sent, render targets bound, and **first-time pipeline combinations** (program + vertex layout + blend + depth + cull +
  colour mask + target format, never drawn before in that context: each is a pipeline a real driver builds on the spot); on the page: geometry reads that took long enough
  to have laid the page out (with their stacks), style writes on the root, class changes on the body, DOM mutations, image and sound decodes, storage writes, fetches;
  CDP's layout and style counts and times; the heap; long tasks and long animation frames.
* Rare events keep their stack, and the report names the first line of it that is the game's own code (`fn file:line`) and the path in.
* The CPU profile's samples are placed on the frames by the page clock and attributed to the nearest game function on their stack (self time of the stack below it).

## How to read it

Per run (`summary.json` / the printout): the shift's median script time; **after boot** (the first six drawn frames are the warm-up) the programs linked, new combinations,
pictures over 128 × 128, frames with over 64 KB of geometry, second warm-ups; the ticks per frame histogram; the evenness of the coach's and a guest's motion; every
**arrival** (a guest, a VIP, a golden guest, an incident, a monkey, a rescue, the big moment, the last call; the forced one first) with its frame against the median and the
worst frame in the ten seconds after it, what was compiled or sent then and the functions that took the time; and a list of **causes** with their count and where in the code
they start. `merge.mjs` and `table.mjs` put many runs in one table and rank the causes.

## What it cannot say

This machine, and GitHub's runners, have **no graphics card**: Chromium draws with SwiftShader on the CPU. So:

* **Counts are exact anywhere** and follow from the game, not the machine: programs linked, pipeline combinations, pictures and geometry sent, draw calls, layouts, ticks per frame.
  A new combination or program after the first frame is a stall on a real driver (10 to 500 ms, on Direct3D and on Metal alike); how long is not measurable here.
* **Script times are real but not a player's**: the game's own JavaScript on this CPU, with the GL calls cheap to submit (the drawing happens in another process, so
  what a real driver does while it builds a pipeline or uploads a picture does not show in them). Compare two trees on the same machine as ratios; never read them as milliseconds on a Mac.
* The page clock is virtual: a frame that takes 200 ms here is stepped as one frame of 16.7 ms, so loads that finish "while the game runs" finish sooner in game time than for a player.
* The 640 × 360 window draws far fewer pixels than the creator's screen: fill-bound costs are not seen.
* GC pauses are not timed; memory made is the heap's rise between frames (a lower bound).

## The rest

* `selftest.mjs`: a page with eight planted problems (a shader, a 1024 picture, a 30 ms block, a forced layout, a new blend state, a big buffer, a storage write, a root style write); the rig must find and name each. `node tools/perf/selftest.mjs`.
* `job.mjs`, `merge.mjs`, `queue.json`, `../../.github/workflows/perf.yml`: the measurement on GitHub's machines, the untouched game against the patched one (base, patch, patch, base on one machine). Only the measuring agent sends it (`perf-remote.sh`).

## The ordinary frame's tools (24 December 2026)

For what a frame costs when nothing arrives (counts and bytes are exact on any machine; times here are the game's own script only):

* `scene-audit.mjs --pool onsen`: the scene's objects (visible, hidden, skinned, culled), which of them ever move in a shift (the rest are static), what is drawn for nothing
  (a transparent mesh of opacity 0, a mesh of scale 0), how many guests are stepped every frame, every second frame or not at all (`rigThin`), and what the matrices of the whole scene cost
  in a frame as they are, with the static roots' flags off and with their walk cut.
* `sync-alloc.mjs --pool kids [--dist DIR]`: the bytes a frame of `world.sync` makes (the heap's sampling profiler at 512 bytes over 900 frames), and which function made them (three's own
  named after the game's). Run it on two trees with `--dist` to compare them.
* `frame-diff.mjs --pool onsen --dist DIR --out a.png` and `png-diff.py a.png b.png`: the same frozen frame (a fixed clock, a fixed `Math.random`, no CSS animation, the 3D picture alone) from two trees, compared
  pixel by pixel. Two runs of one tree are the same picture to a few pixels; a camera that moves by 2 cm is 12 000 of them.
* `run.mjs --heap 1` names the heap profile's owners down to three's own functions (`[three setValueM4] ← render`), with the game function that called them.

## Arrivals with the drawing left out (24 December 2026)

* `--nodraw`: after the six warm-up frames the draw calls (`drawElements`, `drawArrays`, their instanced and range versions, the multi-draw extension) are counted and not made, so a software card never blocks the
  page and a frame's script time is the game's own work. Counts (programs, first-time combinations, pictures, geometry) are unchanged; what a real driver does with a draw is not measured.
* `--force kind@s,kind@s`: also `poo` and `wee` (a tummy ache now), `selfie` (the rooftop's), `monkeys3` (three snow monkeys in one tick); `--man leopard` for the leopard man's cannonball.
* `queue.json` may say `"patchRef": "<commit>"`: the second tree is a git worktree of that commit (no `patch.diff` any more); a job's cases may say `"repeats": 5` (seeds seed, seed+1 …, the trees alternating which goes first).
  `gen-final.mjs` writes the queue of every arrival (two pools or more each), `final.mjs DIR` the report from the downloaded jobs, `perf-final.sh` (next to `perf-remote.sh`, outside the repository) sends it.

### The finished game against the old one, arrivals (24 December 2026, `final-arrivals.md`)

| arrival | before (c7f18bc) | after (d35e32e) |
| --- | --- | --- |
| guest (Community Pool) | 8.7 ms | 3.6 |
| VIP | 11.0 | 4.4 |
| dog | 19.5 | 7.7 |
| Karen (Grand Gala Arena) | 24.3 | 7.9 |
| fish kid | 13.9 | 6.4 |
| Carl | 20.1 | 7.9 |
| snow monkey | 26.1 | 6.5 |
| three snow monkeys | 43.4 | 8.5 |
| shark | 14.3 | 5.8 |
| leak | 17.3 | 15.0 |
| outage | 10.6 | 5.4 |

The median of the arrival frame (the slowest of it and the two after it) over five seeds, with the drawing left out, in milliseconds of this runner's CPU: the game's own work, not a player's frame time and nothing of what a graphics card does.

## Does a shift match its own recording? (`replays.cjs`, 24 December 2026)

```
NODE_PATH=$(npm root -g) node tools/perf/replays.cjs --pools club,onsen      each pool from FREE PLAY (all fifteen without --pools)
NODE_PATH=$(npm root -g) node tools/perf/replays.cjs --run 4                 a new player's first four shifts, from START, day after day
NODE_PATH=$(npm root -g) node tools/perf/replays.cjs --incidents             every incident a pool can have, one after another
```

"Watch the highlight", a playtest's replay and co-op all stand on a shift being decided by its level, its seed and its inputs. The checks in Node cannot see what the page does around
the ticks, so this plays whole shifts in the real page at real speed (the drawing left out; about 2.5 minutes a shift) with the coach bot, stray keys and clicks and one pause, plays the
record again beside each, compares the clock, the score, the coaches, every guest and every visitor at every tick, and watches the highlight to its end. It also reads the errors the game
caught and only wrote in its own log (`crashlog.session.errors`): the player sees nothing of them, or a toast, and no other test looked there. A line a shift: `same`, or
`DRIFTS` with the first difference, the inputs just before it and the recording kept in `tools/perf/out/`. Run it after any change to the frame loop, the way a shift begins, or the inputs.
