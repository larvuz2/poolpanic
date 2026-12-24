#!/bin/bash
# rebuild.sh [--animatic]: the trailer from its parts, in one command. Needs: CHUNKS (default $WORK/chunks) holding the film runs' <job>-<range>.mkv
# (marketing/steam/trailer/README.md: mkqueue.py final, film-remote.sh, fetch), Playwright (NODE_PATH), ffmpeg, Pillow (/usr/bin/python3).
#   WORK=/tmp/trailer-work   scratch (cards, frames, sound)       OUT=marketing/steam/trailer   where the films go
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../../../.." && pwd)"
WORK=${WORK:-/tmp/trailer-work}; OUT=${OUT:-$ROOT/marketing/steam/trailer}; export WORK
PY=/usr/bin/python3; mkdir -p "$WORK" "$OUT"
EDIT="$ROOT/marketing/steam/trailer/edit.json"
BR=${BITRATE:-12500k}
if [ "$1" = "--animatic" ]; then
  [ -d "$WORK/cards" ] || node "$HERE/cards.cjs" "$WORK/cards"
  [ -f "$WORK/wave.wav" ] || node "$HERE/music.cjs" wave 60 "$WORK/wave.wav"
  $PY -I "$HERE/mix.py" "$EDIT" "$WORK/wave.wav" "$WORK/mix-main.wav"
  $PY -I "$HERE/build.py" --animatic
  ffmpeg -v error -y -framerate $(python3 -c "import json;print(json.load(open('$EDIT'))['fps'])") -i "$WORK/seq-animatic/%05d.png" -i "$WORK/mix-main.wav" \
    -c:v libx264 -preset medium -crf 23 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 160k -shortest -movflags +faststart "$OUT/animatic-640x360.mp4"
  echo "$OUT/animatic-640x360.mp4"; exit 0
fi
[ -d "$WORK/cards" ] || node "$HERE/cards.cjs" "$WORK/cards"
[ -f "$WORK/wave.wav" ] || node "$HERE/music.cjs" wave 60 "$WORK/wave.wav"
[ -f "$WORK/alt.wav" ] || ffmpeg -v error -y -ss 0.026 -i "$ROOT/dist/assets/audio/menu-theme.mp3" -ac 2 -ar 48000 "$WORK/alt.wav"   # the menu theme, 72 BPM: its beats on every second beat of the film's 144
$PY -I "$HERE/mix.py" "$EDIT" "$WORK/wave.wav" "$WORK/mix-main.wav"
$PY -I "$HERE/mix.py" "$EDIT" "$WORK/alt.wav" "$WORK/mix-alt.wav"
$PY -I "$HERE/build.py"
FPS=$($PY -c "import json;print(json.load(open('$EDIT'))['fps'])")
enc() { # enc AUDIO OUT
  ffmpeg -v error -y -framerate $FPS -i "$WORK/seq/%05d.png" -i "$1" -c:v libx264 -profile:v high -preset slow -b:v $BR -maxrate $BR -bufsize 25M -pix_fmt yuv420p \
    -vf "scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -r $FPS \
    -c:a aac -b:a 320k -ar 48000 -ac 2 -shortest -movflags +faststart "$2"
}
enc "$WORK/mix-main.wav" "$OUT/no-running-gameplay-trailer.mp4"
enc "$WORK/mix-alt.wav" "$OUT/no-running-gameplay-trailer-alt-music.mp4"
$PY -I "$HERE/verify.py" "$OUT/no-running-gameplay-trailer.mp4"
