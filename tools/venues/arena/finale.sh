#!/usr/bin/env bash
# The Grand Gala Arena's set pieces (finale.py), into dist/assets/arena-club/finale.glb: made and exported like the hall
# (build_all.sh), but on their own, so the hall (whose painted sources are not kept) stays as it is. Needs Blender 4.5 and Node.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../../.." && pwd)"
WORK="${VENUE_WORK:-/tmp/arena-finale-work}"
export VENUE_WORK="$WORK"
rm -rf "$WORK/parts" "$WORK/out"
mkdir -p "$WORK"
(cd "$REPO" && node tools/venues/arena/plan.mjs > "$WORK/plan.json")
blender -b -P "$HERE/finale.py"
blender -b -P "$HERE/../common/export_three.py" -- "$HERE"
# (positions as floats, like every dressed venue: pack.sh)
npx --yes gltfpack@1.3.0 -i "$WORK/out/arena.raw.glb" -o "$REPO/dist/assets/arena-club/finale.glb" -kn -km -kv -vtf -vpf
node "$REPO/tools/venues/common/settle.mjs" "$REPO/dist/assets/arena-club/finale.glb"
ls -l "$REPO/dist/assets/arena-club/finale.glb"
