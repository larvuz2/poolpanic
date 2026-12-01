// Runs Claude Code on the Pool Panic repo through the Claude Agent SDK, the way the previous sessions ran it:
// Claude Code's own system prompt, the repo's CLAUDE.md and its skills loaded, the handoff brief added on.
//
// Copy this file to a folder of your own, outside the repo (an npm install inside the repo would add the SDK to the game's
// package.json), and there:
//   npm install @anthropic-ai/claude-agent-sdk
//   export ANTHROPIC_API_KEY=...  GH_TOKEN=...  FAL_KEY=...
//   POOLPANIC_DIR=/path/to/poolpanic node run-agent.mjs "Read the handoff brief and tell me where things stand."
//   POOLPANIC_DIR=/path/to/poolpanic node run-agent.mjs --continue "Now build the demo."
//
// --continue picks up the most recent session in that folder; --resume <session id> a given one (each run prints its id).
import { query } from "@anthropic-ai/claude-agent-sdk";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(process.env.POOLPANIC_DIR || join(here, "..", ".."));
if (!existsSync(join(repo, "CLAUDE.md"))) {
  console.error(`No CLAUDE.md in ${repo}: set POOLPANIC_DIR to the poolpanic checkout.`);
  process.exit(1);
}
const args = process.argv.slice(2);
let resume,
  cont = false;
if (args[0] === "--continue") ((cont = true), args.shift());
else if (args[0] === "--resume") (args.shift(), (resume = args.shift()));
const prompt =
  args.join(" ") ||
  "Read the handoff brief, check the repo's state (git log, npm test) and tell me where things stand.";

// The brief: the repo's docs/handoff.md.
const briefPath = [join(repo, "docs", "handoff.md")].find(existsSync);
const brief = briefPath ? readFileSync(briefPath, "utf8") : "";

for await (const message of query({
  prompt,
  options: {
    cwd: repo,
    settingSources: ["project"], // the repo's CLAUDE.md, .claude/skills (blender-headless) and .claude/settings.json
    systemPrompt: { type: "preset", preset: "claude_code", append: brief },
    permissionMode: "acceptEdits", // edits go through; anything else not listed below asks
    allowedTools: ["Read", "Edit", "Write", "Glob", "Grep", "Bash", "Skill", "WebSearch", "WebFetch"],
    ...(cont ? { continue: true } : {}),
    ...(resume ? { resume } : {}),
  },
})) {
  if (message.type === "assistant") {
    for (const block of message.message.content) if (block.type === "text") console.log(block.text);
  } else if (message.type === "result") {
    console.log(`\n[${message.subtype}] session ${message.session_id}`);
  }
}
