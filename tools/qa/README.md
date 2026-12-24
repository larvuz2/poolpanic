# tools/qa: the Windows tester

One scenario, one command: `node tools/qa/qa.mjs <id> --twin <packed not-for-upload folder> [--review <reviewers' variant folder>] --out <folder>`.
On GitHub: `tools/qa/qa-remote.sh "<note>"` (scratchpad helper) or Actions > Steam QA (Windows) > Run workflow; the scenarios are in `queue.json`.
Ids: 01 first minutes, 05 keys, 06 leaving, 06q quit timing, 08a/08b hostile machines, 03a|b|c-review|twin free play. Each writes `result.json`, pictures
(page screenshots), `page-events.txt` and `main.log`. It reads the page through the app's remote-debugging port and acts with real Windows input.
