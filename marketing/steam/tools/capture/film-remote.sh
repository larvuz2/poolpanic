#!/bin/bash
# Film on GitHub's runners: push ONE commit that changes only the render queue, which starts .github/workflows/film.yml (claude/** branches).
#   film-remote.sh "<short note>" [queue.json]
# The queue file (format: ../trailer/film-job.mjs) is copied over capture/queue.json; without it the queue lying there is pushed again.
# The runners check out that commit: commit and push the code you want filmed FIRST (uncommitted changes are not in the pictures).
# FILM_TRAILER: optional lines for the end of the commit message. Look for <id>.FAILED.txt in every artifact of the run.
set -e
OWN="${2:+$(readlink -f "$2")}"
cd "$(git -C "$(dirname "$(readlink -f "$0")")" rev-parse --show-toplevel)"
exec {fd}>"$(git rev-parse --git-dir)/film.lock"; flock "$fd" # (one film-remote at a time: they share queue.json)
branch=$(git branch --show-current)
case "$branch" in claude/*) ;; *) echo "film.yml only runs on claude/** branches; this is '$branch'"; exit 1 ;; esac
Q=marketing/steam/tools/capture/queue.json
[ -n "$OWN" ] && cp "$OWN" $Q
test -f $Q || { echo "no $Q"; exit 1; }
git diff --quiet HEAD -- . ":!$Q" || echo "note: there are uncommitted changes, the runners will not see them"
# a stamp inside the queue file, so the push always changes it (the job count and ids are checked on the way)
node -e 'const f=process.argv[1],fs=require("fs");const q=JSON.parse(fs.readFileSync(f));if(!(q.jobs?.length>=1&&q.jobs.length<=20))throw new Error("a queue takes 1 to 20 jobs, this one has "+q.jobs?.length);q.requested=new Date().toISOString();fs.writeFileSync(f,JSON.stringify(q,null,2)+"\n")' $Q
git commit -q -m "Film queue: ${1:-frames}${FILM_TRAILER:+

$FILM_TRAILER}" -- $Q
git push -q origin "$branch"
sha=$(git rev-parse HEAD); echo "pushed $sha"
sleep 12; gh api "repos/{owner}/{repo}/actions/runs?head_sha=$sha" --jq '.workflow_runs[]|"\(.id) \(.name) \(.status) \(.html_url)"'
