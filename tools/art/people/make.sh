#!/usr/bin/env bash
# One character, start to finish (no paid step: the concept is in concepts/): make.sh NAME [WORKDIR] [OUT.glb]
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
name="$1"
work="${2:-/tmp/people}"
/usr/bin/python3 "$here/prep.py" "$name" "$work"
"$here/../../blender/run.sh" "$here/mesh.py" -- "$name" "$work" | grep "^$name" || { echo "mesh.py failed"; exit 1; }
/usr/bin/python3 "$here/paint.py" "$name" "$work" ${3:+"$3"}
# (three coaches' source meshes came with torn collars: a proper one is built over each; anybody else's small tears are mended)
case "$name" in
  storm | marsh | fontaine) /usr/bin/python3 "$here/collar.py" "$name" ${3:+"$3" "$3"} ;;
  *) /usr/bin/python3 "$here/mend.py" "$name" ${3:+"$3"} ;;
esac
