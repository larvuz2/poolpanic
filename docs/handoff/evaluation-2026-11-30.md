# Fun and Steam demo readiness: an evaluation (30 November 2026)

The creator asked: "rank the game for fun? are we ready to launch steam demo? are people going to have fun? evaluate!"
This is the answer as given, from the repo's checks and bot runs. Nobody outside the project has played the game, and
nothing here was played on the creator's machines.

## Short answer
- **Fun:** yes for the first half hour or so. After that I think it fades, because a competent player can't lose.
- **Demo:** not ready today. Reachable by 8 February if the work starts now.
- **Will people have fun?** Probably at first. Outside playtests are the missing evidence.

## Fun scorecard (judgement, out of 10)

| Area | Score | Why |
| --- | --- | --- |
| The core toy | 8 | Sorting swimmers, rescues, comic disasters: the Overcooked kind of chaos |
| Variety | 9 | 15 dressed venues, each with its own twist; 17 day rules, 31 perks, incidents drawn fresh. The expert bot's runs are only 11% alike |
| Charm and cast | 8 | Coach Waters' face, Carl, Karen, the dog, Marina's dates; every venue dressed |
| The "one more shift" hook | 7 | Doors, perk picks, overtime and the date pull you forward |
| Tension | 4 | The weakest part (below) |
| Controls | 5 | Keyboard and mouse only: no gamepad code, no rebinding |
| First minutes | ? | Three guided shifts built; never watched with a newcomer |

**Overall about 7/10; 8 or more with the tension fixed.**

## The tension problem (`tools/fun-report.mjs`)

| Bot | Weeks won | Average stars | Deluxe date | Week ends at | Week still open on Friday/Saturday |
| --- | --- | --- | --- | --- | --- |
| Expert | 16/16 | 2.99 | 100% | 2.67× goal | 0% |
| Steady | 16/16 | 2.91 | 100% | 2.52× goal | 0% |
| Novice | 16/16 | 2.34 | 63% | 1.60× goal | 31% |

- The fun plan's target was weeks still open on Friday or Saturday in 6 runs out of 10.
- The expert bot idles 45% of a shift; the target was 10–15%. Bots overstate idle time, but the gap is large.
- The creator found single player "too overwhelming" (16 November) while the bots find it easy. What's hard for a person
  is likely reading the screen and the controls, not the amount of work.
- **The fix:** tighten the money, not the crowd. The main suspect is the snowball of half the surplus carrying into the
  next week. Weeks 2–4 need goals that stay in reach but aren't guaranteed.
- The raw reports are `fun-report-new-player-2026-11-30.txt` and `fun-report-lost-3-runs-2026-11-30.txt` (`--lost 3`).

## Demo blockers

**The creator's, which gate everything (Next Fest registration closes 10 January):**
- The Steamworks account and the $100 fee.
- The real app id. `desktop/steam.config.json` still has 480, Valve's test app.
- A demo app id and the store page live as "Coming soon".
- The AI content disclosure and written proof that the AI tools allow commercial use.
- Registering for Next Fest.

**The agent's:**
1. A demo build: week 1 plus a taste of one showpiece pool (about 20 minutes), ending on a Wishlist button.
2. Dev mode off (`DEV_DEFAULT = true` in `dist/dev.mjs`).
3. The tension pass, measured with the fun-report before and after.
4. Controller support.
5. A real icon and the release checks in `desktop/steam/checklist.md`, section E: a clean install, a weak machine, a long
   session.
6. Co-op tested over Steam on two machines once the app id exists. Keep it in the demo if it holds up.

**Also needed:** 3–5 outside playtests of the tutorial and week 1 with the tester build.
