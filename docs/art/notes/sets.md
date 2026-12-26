# Sets: the Grand Gala Arena, the Aqua Disco, the Kids Pool (art pass, 26 December 2026)

**Gala.** A second small model beside the hall: `dist/assets/arena-club/finale.glb` (1.7 MB, 53k triangles), made by
`tools/venues/arena/finale.sh` (`finale.py`), loaded by `loadArenaClub`, in the hall's own materials. Velvet backdrop, drapes and
swags, gilt frames with a second row of bulbs round the screens, footlights, carpet pile and gold border, stand lamps; `C_` (Coach
Cam only): gilt columns, lit boxes, chandeliers. The hall itself is not rebuilt: its painted sources (fal) are gone, so change the
set pieces in `finale.py`. The flat swaying drapes remain only when `finale.glb` fails to load.

**Disco.** `shell.py`, `props_club.py`, rebuilt with `build_all.sh` (+57k triangles): ring-and-spoke roundels, fluted columns and
panels, sunburst crowns, two lit bottle bars, velvet booths with lamps, neon halos, a sunburst stage floor with a ring of bulbs.

**Kids.** `shell.py`, rebuilt (+19k triangles): timber posts and rope fence, a plank walk, huts with battens, scalloped shingles,
fretwork, pail and spade, a toy train and a sandpit; the old blue ribbon is gone.

**Shared files.**
- `scene/dressed.mjs`: `cutBaked` takes `maxY`; LAMP kinds `NeonPink/Cyan/Gold`.
- `scene/stations.mjs`: a shared station cuts the baked model only up to 3.2 m (it used to cut floor to ceiling: the Disco's
  "Splash" and two bays of its wall were missing).
- A venue rebuilt must have `common/fin_shadow.py` run after packing (now in the Disco's and Kids' `build_all.sh`).

**Numbers** (player's view, draw calls / triangles drawn, before to now): Gala 166/601k to 159/623k; Disco 133/396k to 150/454k;
Kids 147/419k to 155/468k.

**Left.** Gala: the chandeliers show only at the top edge from the coach's eyes; the marquee's face stays the game's blue (the
painting's is crimson); the trophy is mostly above the player's frame. Disco: darker in the painting (the grade and the beams are
the game's); no bunting or hanging mirror ball in the player's view. Kids: the river path is one blue ribbon where the painting
has several colours (surfaces); the trees are blossom where the painting has deep green (plants).

## The Rooftop's city (26 December 2026)
**There now.** `scene/city-roofs.mjs`: five kits of roof things and a lit parapet on the towers in view (instanced, painted, no
lights), the streets' picture laid on the city's 46 m grid, the supertalls' art-deco crowns. `scene/city.mjs`: soft round car
lights, the streets stop at the shore, the 3D bay fades into the painted one, the skyline shows its own painted sky and clouds (the
dome's cartoon strip is off here: `w.paintedSky`) and is written at its painted brightness (it was drawn about half as bright).
`assets/rooftop/skyline.jpg` repainted (nano-banana-3 edit of the old one with the roof's target as style; wrap evened out).
**Fixed.** Every sunbed showed all three towel states at once (static batching): now instanced and switched per bed. Two holes in
the deck at the pool's near corners (`roofclub.mjs patchDeck`, and `tools/venues/roof/shell.py` for a rebuild). DJ beams soft.
**Left.** The coach's level gaze stops just under the painted clouds; the pools, pad and billboard roofs are rare from above;
the painting's deck is brighter and warmer (the grade), its bay and hills crisper.

## The Community Pool's windows and near wall (26 December 2026, `scene/harbourside.mjs`)
A painted harbour (`assets/club/harbour.webp`, 100 KB) on half a cylinder 40 m out, sun to the right as `HARBOUR_SUN`; dirt in the
panes' corners (shader); three soft shafts for the Coach Cam (`harbour-shafts`, 0.14). The near wall is one mesh still: the other
walls' glazed brick and plaster, two framed pictures of the harbour, a brass clock, hooks with towels (`dressNearWall`). Its
places are fitted to the intro's close shots. In the intro the wall shows only if the hall's `setCoach(true)` is called there.
