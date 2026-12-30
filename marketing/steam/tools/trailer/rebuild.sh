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
  ffmpeg -v error -y -framerate $(python3 -c "import json;print(json.load(open('$EDIT'))['fps'])") -i "$WORK/seq-animatic/%05d.jpg" -i "$WORK/mix-main.wav" \
    -c:v libx264 -preset medium -crf 23 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 160k -shortest -movflags +faststart "$OUT/animatic-640x360.mp4"
  echo "$OUT/animatic-640x360.mp4"; exit 0
fi
[ -d "$WORK/cards" ] || node "$HERE/cards.cjs" "$WORK/cards"
[ -f "$WORK/wave.wav" ] || node "$HERE/music.cjs" wave 60 "$WORK/wave.wav"
[ -f "$WORK/senior.wav" ] || node "$HERE/music.cjs" senior 10 "$WORK/senior.wav"   # (Marina's few seconds: the tea dance)
[ -f "$WORK/alt.wav" ] || ffmpeg -v error -y -ss 0.026 -i "$ROOT/dist/assets/audio/menu-theme.mp3" -ac 2 -ar 48000 "$WORK/alt.wav"   # the menu theme, 72 BPM: its beats on every second beat of the film's 144
$PY -I "$HERE/mix.py" "$EDIT" "$WORK/wave.wav" "$WORK/mix-main.wav"
$PY -I "$HERE/mix.py" "$EDIT" "$WORK/alt.wav" "$WORK/mix-alt.wav"
$PY -I "$HERE/build.py"
FPS=$($PY -c "import json;print(json.load(open('$EDIT'))['fps'])")
enc() { # enc AUDIO OUT
  ffmpeg -v error -y -framerate $FPS -i "$WORK/seq/%05d.jpg" -i "$1" -c:v libx264 -profile:v high -preset slow -b:v $BR -maxrate $BR -bufsize 25M -pix_fmt yuv420p \
    -vf "scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -r $FPS \
    -c:a aac -b:a 320k -ar 48000 -ac 2 -shortest -movflags +faststart "$2"
}
enc "$WORK/mix-main.wav" "$OUT/no-running-gameplay-trailer.mp4"
M="$OUT/no-running-gameplay-trailer.mp4"
# the other music under the same pictures (not encoded a second time)
ffmpeg -v error -y -i "$M" -i "$WORK/mix-alt.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -ar 48000 -ac 2 -shortest -movflags +faststart "$OUT/no-running-gameplay-trailer-alt-music.mp4"
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$M")
# the poster: a real frame of the film (no text), the shark head on (POSTER_T seconds in)
ffmpeg -v error -y -ss ${POSTER_T:-28.3} -i "$M" -frames:v 1 -q:v 2 "$OUT/trailer-poster-1920x1080.jpg"
# the logo end card on its own: the last ten beats (the closing shot under the logo's own animation, with its sound)
ENDS=$(python3 -c "print(round(122*60/144,3))")
ffmpeg -v error -y -ss $ENDS -i "$M" -c:v libx264 -preset slow -b:v $BR -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 320k -movflags +faststart "$OUT/no-running-end-card.mp4"
# a silent cut for social: the teaser and the seven rules (the first 30 s), then the logo landing (the last 3 s)
ffmpeg -v error -y -i "$M" -filter_complex "[0:v]trim=0:30,setpts=PTS-STARTPTS[a];[0:v]trim=$(python3 -c "print(round($DUR-3.2,3))"):$DUR,setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1:a=0[v]" -map "[v]" -c:v libx264 -preset slow -b:v $BR -pix_fmt yuv420p -an -movflags +faststart "$OUT/no-running-social-silent-33s.mp4" 2>/dev/null || ffmpeg -v error -y -i "$M" -filter_complex "[0:v]trim=0:30,setpts=PTS-STARTPTS[a];[0:v]trim=$(python3 -c "print(round($DUR-3.2,3))"):$DUR,setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1:a=0[v]" -map "[v]" -c:v libx264 -preset slow -b:v $BR -pix_fmt yuv420p -an -movflags +faststart "$OUT/no-running-social-silent-33s.mp4"
$PY -I "$HERE/verify.py" "$M" | tee "$OUT/verify-report.txt"
