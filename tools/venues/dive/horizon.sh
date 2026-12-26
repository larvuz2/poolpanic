#!/usr/bin/env bash
# The Jumping Pool's horizon (26 December 2026: past the rose hedge there were only the sky's flat green hills): the Splashworth
# Country Club's grounds on a bright summer day, painted once on fal (fal-ai/nano-banana-2.1, 4:1, 4K) from the prompt below, the
# kerb along its foot cut off, then keyed and cropped by tools/venues/common/horizon.sh into dist/assets/dive-club/horizon.webp.
# The game wraps it all round the club (scene/diveclub.mjs `horizon`) and tints it with the look.
#
#   tools/venues/dive/horizon.sh <the generated PNG>
#
# The prompt: "A seamless wide panoramic landscape backdrop for a stylized 3D video game, painted in a soft painterly toon style
# with clean shapes and gentle gradients (like a Pixar matte painting). The grounds of a posh English country club seen from its
# swimming pool lawn on a bright summer day: in the foreground band, a low continuous strip of smooth bright green mown lawn along
# the whole bottom edge; in the middle distance a golf course with pale sand bunkers and tiny red flags on the greens, a small calm
# blue lake with a little wooden boathouse, long avenues of round clipped leafy trees, a white cricket pavilion with a red roof,
# and a slender church steeple rising among the trees; behind, gentle layered far blue rolling hills fading into pale atmospheric
# haze. Friendly, elegant and quiet, evenly spread detail, no single object dominating. The landscape fills only the bottom half of
# the image, its skyline low, gently rising and falling across the whole width. The sky above the landscape is a completely flat,
# plain, pure white (#FFFFFF), with no clouds, no sun, no birds, no gradient. Even soft daylight, no strong cast shadows, no
# people, no animals, no text, no frame. The left and right edges match in height so it can wrap around."
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
TMP="$(mktemp -d)"
# (the picture ends in a kerb and a strip of lawn: the painting's foot is its own grass above them)
convert "$1" -gravity North -crop 100%x90.4%+0+0 +repage "$TMP/cut.png"
"$HERE/../common/horizon.sh" "$TMP/cut.png" "$HERE/../../../dist/assets/dive-club/horizon.webp"
rm -rf "$TMP"
