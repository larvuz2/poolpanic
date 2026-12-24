# Pool Panic: handoff brief for the agent (30 November 2026)

> **Note of 24 December 2026: parts of this brief are out of date. Read `CLAUDE.md` and `README.md` for the truth.**
> - **The game is now called No Running!** (Pool Panic until 24 December: a live US trademark). The name is in `dist/name.mjs`. The repository, the
>   site's address, the save keys (`pool-panic.*`) and `POOLPANIC_*` keep the old name on purpose; this brief keeps it where it was written.
> - **`main` and the checks** are no longer at `dc26bb5` and 87 checks: ask `git log` and `npm test`.
> - **Deadlines:** the February 2027 Steam Next Fest was cancelled by Valve. The next is 14 to 21 June 2027 (registration closes 25 April 2027),
>   and the creator has not chosen between it and an earlier release. The road through Steamworks is `marketing/steam/SUBMIT.md`.
> - **"Dev mode off for the demo"** is done by the build's channel (`dist/channel.mjs`): a Steam build locks dev mode, the Look tuner, playtest,
>   reports and co-op off. The first Steam submission is Windows and single player only (`desktop/README.md`, "The Steam build").
> - **A real app icon** exists (`marketing/steam/store-assets/`); there are 20 achievements; controller support and key rebinding are still to do.
(This file is `docs/handoff.md`; what it points to is in `docs/handoff/`. The creator also has an extras zip with what is
not in the repo: the renders, the raw Meshy files, copies of the claude.ai pages, the full package lists.)

You are continuing work on **Pool Panic**, a 3D pool-management game headed for Steam, for the same creator. The previous
sessions were Claude Code in claude.ai's cloud sessions. You now run through the Claude Agent SDK in the creator's own
environment. Nothing about the game, its rules or the way of working has changed; only the tools around you have.

## Read first
1. **`CLAUDE.md`** in the repo root. It is the creator's standing instructions: the goal, the order of work, how they test,
   how they want you to work, the rules of the code. It overrides your defaults. The SDK loads it when `settingSources`
   includes `"project"`.
2. **`README.md`**: the full brief and the module map. Read the parts that touch what you change.
3. This brief: where things stand and what changed in your tools. Its files are in `docs/handoff/`.

## Where things stand
- **`main` is at `dc26bb5`** (pull request #130 merged on 30 November 2026). All 87 checks pass there (`npm test`).
  The repo is public: https://github.com/larvuz2/poolpanic
- **The last eight pull requests, all merged:**

  | PR | Commit | What it did |
  | --- | --- | --- |
  | #123 | `79adf1f` | Meshy models for the 13 carried items (`dist/assets/props/carry-*.glb`) |
  | #124 | `c5734df` | A glow on what the coach carries; the E prompt under the coach's feet |
  | #125 | `a987606` | The guided lessons in a pool one lane wide, then two |
  | #126 | `fc69f36` | The Harbourside surround brought in round the narrow pools |
  | #127 | `8dca618` | The floor's DEEP END / SHALLOW END paint and the posts' shadows brought in |
  | #128 | `3a6346f` | Coach Waters' item placements for every coach, and the creator's glow look |
  | #129 | `4854440` | Each coach's own placements from the Coach Carry Bench |
  | #130 | `77c501f` | Every coach's skimmer exactly Waters' |
- **Small open items on the carried items** (the creator's to place in the Coach Carry Bench, then
  `node tools/carry-places.mjs DIR`):
  - The mop leans about 15–20°. The Meshy model's handle leans; rz around 70 instead of 90 should fix it.
  - The tube (fins at the river and the waves) is only placed for Fontaine.
  - Fontaine's net, tray and goggles touch the top of the afro.
- **The creator's last questions** were an evaluation of the fun and of Steam demo readiness, the stack, and a starter
  image. My answers are in `docs/handoff/` (`evaluation-2026-11-30.md`,
  `stack-and-physics.md`, `starter-image.md`).

## What to do next (the evaluation's plan, not yet approved by the creator)
- **Deadlines (as of 30 November; see the note at the top):** Steam Next Fest was to run 22 February to 1 March 2027, registration
  closing 10 January and the demo in review by 8 February. Valve cancelled it; the next runs 14 to 21 June 2027, registration closing
  25 April 2027.

**Only the creator can do these** (remind them; they block the demo):
- The Steamworks account and the $100 fee.
- The real app id. `desktop/steam.config.json` still has 480, Valve's test app.
- A demo app id.
- The store page live as "Coming soon".
- The AI content disclosure and written proof that the AI tools allow commercial use.
- Registering for Next Fest.

**Yours:**
1. **A demo build.** Nothing limits content today. Proposed: week 1 plus a taste of one showpiece pool (about 20
   minutes), ending on a Wishlist button.
2. **Dev mode off for the demo.** `DEV_DEFAULT = true` in `dist/dev.mjs`.
3. **The tension pass.** The bots never lose a week, and the deluxe date comes every week for expert and steady play.
   - The expert bot idles 45% of a shift; the target is 10–15%.
   - Weeks are never still open on Friday or Saturday for good players.
   - Tighten the money, not the crowd. The creator found single player "too overwhelming", so don't add guests. The
     main suspect is the snowball of half the surplus carrying into the next week.
   - Measure with `node tools/fun-report.mjs` before and after (`--lost 3` too).
4. **Controller support.** There is no gamepad code anywhere. Then key rebinding.
5. **A real app icon** and the release checks in `desktop/steam/checklist.md`, section E.
6. **Co-op over Steam.** It has never been played on two machines. It needs the real app id first.

The creator should run 3–5 outside playtests of the tutorial and week 1 with the tester build. Nobody outside the project
has played it.

## Standing rules (also in CLAUDE.md; these are the ones that bite)
- **Always merge when the work is finished**, even unasked:
  1. Push to a working branch and run the whole `npm test`.
  2. Open a pull request to `main`.
  3. Merge it (a merge commit) once its checks are green. The Netlify deploy preview runs the suite; the desktop
     tester builds must pack.
  4. Say what you merged: the PR, the commit, and that the tester build at the `desktop-latest` release names that commit.
  - Never merge with a failing check.
- **Be honest about verification.** A headless machine has no GPU: screenshots there are software-rendered, and bots
  are not people. Say what you could not check on the creator's Mac and Windows PC.
- **Use they/them for the creator.** Their messages are often voice-dictated: read for intent.
- **Show, don't describe.** They like to see and rank things: contact sheets, screenshots, pages to choose from. Put
  files where they can open them and name the path.
- **Never write a device code** (the eight characters naming a tester's reports), a report's "Device code" line or a
  whole report into any tracked file, issue, comment or commit. The repo is public. Read reports at
  `https://poolpanic.netlify.app/api/report?device=<code>&latest=1` when the creator gives you the code.
- **Secrets come from the environment** (`FAL_KEY`, `GH_TOKEN`, `ANTHROPIC_API_KEY`). Never print or commit them.
- **No model names** in commits, pull requests or code.
- Keep `README.md` and `CLAUDE.md` true in the same commit as a behaviour change.
- Generated art is committed under `dist/assets/`, never linked.
- Run `npm run format` before committing.

## What changed in your tools

| Before (claude.ai cloud session) | Now (Agent SDK) |
| --- | --- |
| GitHub tools for PRs, merges, Actions logs, releases | The `gh` CLI with `GH_TOKEN`: `gh pr create`, `gh pr checks`, `gh pr merge --merge`, `gh run list`, `gh run view --log-failed`, `gh release view desktop-latest` |
| Pull request events woke the session | None: check `gh pr checks <n>` and `gh run list` yourself after a push |
| fal tools (Meshy 3D, GPT Image, Nano Banana, ElevenLabs sound) | `FAL_KEY` and fal's REST queue API: POST `https://queue.fal.run/<endpoint>`, poll, download, as `tools/sfx/make.mjs` does. Or fal's own MCP server if the host adds it. Commit what you make under `dist/assets/` |
| Artifacts (pages on claude.ai: Coach Carry Bench, Anim Bench, review pages) | Not available. The pages still exist on claude.ai for the creator; copies are in the creator's extras zip. For a new page, write an HTML file and serve it, or ask the creator where they want it |
| The bench's Save (a database on claude.ai) | The bench's **Copy as text**, pasted into a file, then `docs/handoff/carry-bench/split-copy.mjs` and `tools/carry-places.mjs` |
| File cards to the creator's phone | Write the file to a folder the creator can open and name it |
| Scheduled check-ins | None, unless the host adds a scheduler |
| Playwright + Chromium preinstalled | `docs/handoff/setup-ubuntu.sh` installs them (`NODE_PATH` = `npm root -g` for scripts that `require('playwright')`) |
| Blender installed per session | `docs/handoff/setup-ubuntu.sh` or `tools/blender/setup.sh` (Blender 4.5.14) |

## Handy commands
- **The game:**
  - `npm start` serves it at http://localhost:8000.
  - Add `?debug` for `window.__pool`; `?dev=1&nocine&pool=club` starts in dev mode at the Community Pool without
    the intro cinematic.
- **Checks:**
  - `npm test`: all 87 checks, about a minute and a half. It needs only Node and `npm ci`.
  - `node run-checks.mjs <name>`: the checks whose name contains `<name>`.
- **The desktop app:**
  - `cd desktop && npm ci && npm run start:tester` runs the tester build. On a headless machine, wrap it in `xvfb-run`.
- **Headless screenshots:** launch Chromium with
  `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`. The creator's extras zip has the
  scripts that shot the coach × item grid (`work-files/grid-shot.cjs`).
- **Assets:**
  - `tools/blender/run.sh tools/blender/SCRIPT.py -- args` runs a Blender script; the skill in
    `.claude/skills/blender-headless`.
  - `npx gltfpack@1.3.0` shrinks models.
- **Measuring the loop:** `node tools/fun-report.mjs` (and `--lost 3`), and `node tools/replay.mjs <report> --diary`.
