# The handoff to the creator's own environment (1 December 2026)

Until 30 November 2026 the work ran in Claude Code's cloud sessions on claude.ai. From 1 December it continues in the
creator's own environment, Claude Code through the Claude Agent SDK. **`docs/handoff.md` is the brief** for the agent
there: where things stand, what's next, the rules that bite, and what changed in the tools.

| File | What it is |
| --- | --- |
| `setup-ubuntu.sh` | Sets up an Ubuntu 22.04/24.04 machine like the old one: Node 22, git, gh, Python with numpy/scipy/Pillow, ffmpeg, ImageMagick, Xvfb, Playwright 1.63.0 and its Chromium, Blender 4.5.14. `sudo bash docs/handoff/setup-ubuntu.sh .` from the repo's root also runs `npm ci` here and in `desktop/` |
| `Dockerfile` | The same as an image: `docker build -t poolpanic-dev docs/handoff/` |
| `run-agent.mjs`, `run_agent.py` | Start the agent on the repo with the options that matter (below) |
| `environment-versions.txt` | Every tool's version in the old environment |
| `carry-bench/` | The Coach Carry Bench's saved data: `placements/` and `glow.json` (the game's `dist/scene/carry-places.mjs` and `GLOW` came from them), `split-copy.mjs` for the bench's Copy as text, and the carried items' image prompts |
| `evaluation-2026-11-30.md` | The fun and Steam demo readiness evaluation, with the plan to Next Fest |
| `fun-report-*.txt` | The bot runs behind it (`tools/fun-report.mjs`) |
| `stack-and-physics.md` | What the game is built with, and why there's no physics library |
| `starter-image.md` | A recommendation for a starter environment for making web games |

**The SDK options that matter** (the runners set them):
- `settingSources: ["project"]` loads `CLAUDE.md` and `.claude/skills`.
- `systemPrompt: { type: "preset", preset: "claude_code", append: <docs/handoff.md> }` gives the agent Claude Code's own
  instructions.
- `permissionMode: "acceptEdits"`, with `Bash` in `allowedTools`.

**The keys**, as environment variables only:
- `ANTHROPIC_API_KEY`.
- `GH_TOKEN`: push, pull requests, merges, Actions.
- `FAL_KEY`: Meshy, GPT Image, Nano Banana, ElevenLabs.

**Not in the repo** (the creator's extras zip, `poolpanic-extras.zip`):
- The sessions' renders and contact sheets.
- The carried items' raw Meshy files.
- Copies of the claude.ai pages. They are private, so they stay out of this public repo.
- The bench page itself.
- The old environment's full package lists.
