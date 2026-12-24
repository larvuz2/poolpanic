# tools/qa: the Windows tester (plain Node 22, no dependency in the game; changes nothing in the build)

- **Run**: `node tools/qa/qa.mjs <id> --twin <packed not-for-upload folder> [--review <reviewers' variant>] --out <folder>`; on GitHub `qa-remote.sh "<note>"` after editing `queue.json`
  (starts `.github/workflows/steam-qa.yml`: packs both builds on `windows-latest`, one fresh Windows machine per scenario, results as artifacts). Each writes `result.json`, pictures, `page-events.txt`, `main.log`.
- **Hands and eyes**: `input.ps1` = real Windows input (SendInput), window place, screen grabs; the page is read through the app's own `--remote-debugging-port`; `lib.mjs` has `Game` (start, click, key, texts, shot, quit).
- **Round 1** (`qa.mjs`): 01 first minutes, 05 keys, 06 leaving, 06q quit timing, 08a/08b hostile machines, 03a|b|c free play. Software drawing runs ~0.5 fps there.
- **Round 2** (`qa2.mjs`, ids 2a 2a2 2b1-3 2c 2d 2e 2f 2g; 2g is the highlight replay after a shift started from the menu): `Game.drawOff()` makes WebGL draw calls return at once unless `__qaDraw` (a picture is taken with it on for four frames: `pic()`); `Game.reach()` stops in the
  first line of `frame()` through the debugger and leaves `globalThis.__qa = {sim, mode, world, week, audio}` (getters; no debug handle in the build). `sorter()` is a small page-side lane sorter (not the coach bot).
- A screen is "there" only by its own element (`#results-dialog[open]`, `#rw-banner` for game over, `#week-card` with TODAY'S GOAL, `#cinematic[open]`), never by words; a check whose thing never happened fails.
- Findings are `reject | important | small`; a harness fault is not a finding. With the drawing off the sim clock runs at real time (a rate measured right after a picture is wrong: `rate()` waits first).
- Not testable on these runners: a real graphics card, real Steam (overlay, Cloud, achievements), sound.
