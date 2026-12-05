#!/usr/bin/env bash
# The thirteen carried items' models (29 November 2026): Meshy's files made light and turned for the game.
#
#   tools/carry_props.sh RAW_DIR        (RAW_DIR/<item>.glb: Meshy 7.1 image-to-3D, as downloaded)
#
# Writes dist/assets/props/carry-<item>.glb for each item: tools/carry_props.py turns it into the pose of the code-built
# item it replaces and makes its texture a 512 JPEG, then gltfpack quantizes the mesh (no meshopt compression: three.js reads
# KHR_mesh_quantization by itself, as the venues' props). The turns, from renders of Meshy's files (+y up, front +z):
#   fins        lying flat, blades to +z      -> stood up, blades down, foot pockets forward (as finsObject)
#   lifering    lying flat                    -> upright, facing forward (as lifeRingObject)
#   flashlight  lens to -x                    -> lens forward, +z (the beam's glow is there)
#   fishnet     hoop to -x                    -> hoop forward, +z (as fishNetObject: the fish shows in it)
#   skimmer     net to +x                     -> net forward, +z (as skimmerObject: the catch shows in it)
#   hammer      lying flat, head to -x    -> stood up, head up (+y), striking face forward (+z), claw back (The Leak)
#   the rest    already as the game holds them (the tube flat: carryObject stands it on edge, as before)
set -euo pipefail
RAW=${1:?usage: tools/carry_props.sh RAW_DIR}
ROOT=$(cd "$(dirname "$0")/.." && pwd)
OUT="$ROOT/dist/assets/props"
declare -A TURN=(
  [fins]="90,0,0"
  [lifering]="90,0,0"
  [flashlight]="0,90,0"
  [fishnet]="0,90,0"
  [skimmer]="0,-90,0"
  [tube]="0,0,0"
  [medkit]="0,0,0"
  [chlorine]="0,0,0"
  [relief]="0,0,0"
  [goggles]="0,0,0"
  [treats]="0,0,0"
  [mop]="0,0,0"
  [tray]="0,0,0"
  [hammer]="0,0,-90"
)
for item in fins tube lifering flashlight medkit chlorine relief goggles treats mop fishnet skimmer tray hammer; do
  dst="$OUT/carry-$item.glb"
  python3 "$ROOT/tools/carry_props.py" "$RAW/$item.glb" "$dst" --turn "${TURN[$item]}"
  npx --yes gltfpack@1.3.0 -i "$dst" -o "$dst" > /dev/null
  echo "  -> $(($(stat -c %s "$dst") / 1024)) KB quantized"
done
