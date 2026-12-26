#!/usr/bin/env bash
# Every step of Splash Park's assets, into dist/assets/splash/ (tools/venues/splash/README.md). Needs Blender 4.5, python3 with
# Pillow, npx and ImageMagick. About five minutes on four cores. (The horizon is made once: horizon.sh.)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
COMMON="$HERE/../common"
PY=python3
for p in python3 python3.13 python3.12 python3.11; do
  if command -v "$p" >/dev/null && "$p" -c "from PIL import Image" 2>/dev/null; then PY="$p"; break; fi
done
blender -b -P "$HERE/splash_textures.py"
"$PY" "$HERE/signs.py"
for s in shell garden props_doors props_stations props_lounge; do blender -b -P "$HERE/$s.py"; done
blender -b -P "$COMMON/export_three.py" -- "$HERE"
SPLASH_WORK="${SPLASH_WORK:-/tmp/splash-work}" VENUE_WORK="${SPLASH_WORK:-/tmp/splash-work}" "$COMMON/pack.sh" splash

# (these tile sets are the surface library's since 26 December 2026, dist/assets/surfaces/: their pictures leave the download)
for t in travertine glass_mosaic mosaic_band stucco teak cobble hedge groundcover; do
  rm -f "$(cd "$(dirname "$0")/../../.." && pwd)/dist/assets/splash/$t.webp" "$(cd "$(dirname "$0")/../../.." && pwd)/dist/assets/splash/${t}_n.webp"
done
