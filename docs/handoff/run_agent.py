"""Runs Claude Code on the Pool Panic repo through the Claude Agent SDK (Python), like run-agent.mjs.

    pip install claude-agent-sdk          (anywhere; copy this file out of the repo if you like)
    export ANTHROPIC_API_KEY=...  GH_TOKEN=...  FAL_KEY=...
    POOLPANIC_DIR=/path/to/poolpanic python3 run_agent.py "Read the handoff brief and tell me where things stand."
    POOLPANIC_DIR=/path/to/poolpanic python3 run_agent.py --continue "Now build the demo."
"""

import asyncio
import os
import sys
from pathlib import Path

from claude_agent_sdk import AssistantMessage, ClaudeAgentOptions, ResultMessage, TextBlock, query

HERE = Path(__file__).resolve().parent
REPO = Path(os.environ.get("POOLPANIC_DIR", HERE.parent.parent)).resolve()


async def main() -> None:
    if not (REPO / "CLAUDE.md").exists():
        sys.exit(f"No CLAUDE.md in {REPO}: set POOLPANIC_DIR to the poolpanic checkout.")
    args = sys.argv[1:]
    cont, resume = False, None
    if args[:1] == ["--continue"]:
        cont, args = True, args[1:]
    elif args[:1] == ["--resume"]:
        resume, args = args[1], args[2:]
    prompt = " ".join(args) or (
        "Read the handoff brief, check the repo's state (git log, npm test) and tell me where things stand."
    )
    brief_path = next(
        (p for p in (REPO / "docs" / "handoff.md",) if p.exists()), None
    )
    brief = brief_path.read_text() if brief_path else ""

    options = ClaudeAgentOptions(
        cwd=str(REPO),
        setting_sources=["project"],  # the repo's CLAUDE.md, .claude/skills and .claude/settings.json
        system_prompt={"type": "preset", "preset": "claude_code", "append": brief},
        permission_mode="acceptEdits",
        allowed_tools=["Read", "Edit", "Write", "Glob", "Grep", "Bash", "Skill", "WebSearch", "WebFetch"],
        continue_conversation=cont,
        resume=resume,
    )
    async for message in query(prompt=prompt, options=options):
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if isinstance(block, TextBlock):
                    print(block.text)
        elif isinstance(message, ResultMessage):
            print(f"\n[{message.subtype}] session {message.session_id}")


asyncio.run(main())
