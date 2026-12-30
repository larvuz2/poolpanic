#!/bin/bash
# fetch-artifacts.sh RUN DIR: every finished film-* artifact of a run into DIR/<job>/ (again while a run goes on: only what is new), and all their chunks
# side by side in DIR/chunks, for clips.py and rebuild.sh. GitHub keeps an artifact for a week.
set -e
RUN=${1:?the run id}; DIR=${2:?the folder}; mkdir -p "$DIR/chunks" "$DIR/zip"
gh api "repos/larvuz2/poolpanic/actions/runs/$RUN/artifacts?per_page=100" --jq '.artifacts[]|select(.name|startswith("film-"))|"\(.id) \(.name)"' | while read -r id name; do
  job=${name#film-}
  [ -d "$DIR/$job" ] && continue
  gh api "repos/larvuz2/poolpanic/actions/artifacts/$id/zip" > "$DIR/zip/$job.zip"
  mkdir -p "$DIR/$job"; unzip -oq "$DIR/zip/$job.zip" -d "$DIR/$job"
  find "$DIR/$job" -name '*.mkv' -exec ln -f {} "$DIR/chunks/" \;
  find "$DIR/$job" -name '*.FAILED.txt' -exec tail -n 3 {} \;
done
ls "$DIR/chunks"
