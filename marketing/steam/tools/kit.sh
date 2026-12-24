#!/bin/bash
# One folder with everything SUBMIT.md uploads or pastes, named by step, zipped:   marketing/steam/tools/kit.sh OUT_DIR
# (the trailer goes beside it as its own file: 87 MB). Copies only; the sources stay where they are.
set -euo pipefail
K=$(cd "$(dirname "$0")/.." && pwd); OUT=${1:?where to}; N="No Running - Steam kit"; D="$OUT/$N"
rm -rf "$D" "$OUT/$N.zip"; mkdir -p "$D"
put() { mkdir -p "$D/$1"; shift_to="$D/$1"; shift; cp "$@" "$shift_to/"; }
cp "$K/SUBMIT.md" "$D/START HERE - every step.txt"
put "B6 B2 B5 B8 B13 - texts to paste" "$K"/store/final/single/*
put "B7 - moving pictures in the description" "$K"/clips/clip-{hero,shift,incidents,venues,shark-leak,dive,marina}.mp4
put "B7 - only if Steam refuses the MP4s" "$K"/clips/clip-{hero,shift,incidents,venues,shark-leak,dive,marina}.gif
put "B9 - store pictures" "$K"/store-assets/capsule_*.png "$K"/store-assets/page_background_1438x810.jpg
put "B9 B10 - library pictures" "$K"/store-assets/library_*.png
put "B9 - icons" "$K"/store-assets/app_icon_184.jpg "$K"/store-assets/shortcut_icon_512.png
put "B11 - screenshots, in this order" "$K"/shots/gameplay/[0-9][0-9]-*.jpg
put "B12 - trailer still (the film is its own file)" "$K"/trailer/trailer-poster-1920x1080.jpg
put "C6 - achievement icons" "$K"/store-assets/achievements/ach_*.jpg
(cd "$OUT" && zip -q -r "$N.zip" "$N")
find "$D" -type f | wc -l | xargs echo "files:"; ls -la "$OUT/$N.zip"
