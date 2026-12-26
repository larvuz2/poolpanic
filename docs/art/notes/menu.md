# The main menu (art pass, 26 December 2026)

The painting of the far wall is kept (the creator likes it); what the eye expects to stand out is now real. Same camera, layout,
timing, guests, doors and START.

- `dist/scene/menu-hall.mjs`: the trick. The camera never moves, so every front face is placed where it projects onto its own
  pixels of `assets/menu/hall-wall.webp` and wears them; only sides, bevels and recesses are new. Everything is given in the
  painting's pixels and a depth (`at`, `uvOf`). Windows with deep reveals and sills, moulded door frame, sign, clock ring, dado
  tile by tile, rails, bunting (sways in the vertex shader): one mesh, one material, plus the two door leaves.
- `dist/scene/menu-things.mjs`: wet deck (mirrors the painting by reckoning, no second draw; window sun patches, the doors'
  golden pool), limestone coping, tiled basin, side walls and pilasters, lane floats, clock hands (five to seven, creeping to
  seven), the two palms (`assets/menu/palm.glb`), the warm rim on a copy of the coach's materials, and in the dark corner three
  towels, a lifebuoy, a mop and bucket (shared props).
- `menu-stage.mjs`: the dark mirrored water; guests behind shut doors are drawn only into the glass's mask (every other frame),
  and once each for real as they arrive, so nothing compiles as the doors open.
- Made again: `tools/art/menu/wall.py ORIGINAL PLATE` (the painting without bunting, palms and clock hands; the plate is a
  nano-banana-3 edit). The palm: seed3d from a concept of the painted palm, `tools/art/things/make.py -- menu-palm`, `pack.py`,
  then moved to `assets/menu/palm.glb`.

Numbers (Standard, 1600x900, shut doors): 143 draw calls, 279k triangles, shadows included; doors open (about 2 s): 179 and
617k. Low: 127 and 237k. New download: palm 410 KB; the wall painting shrank to 190 KB. Surfaces and props are the shared ones.
Freed with the stage (bench: geometries 79 to 10, textures 65 to 37, the rest the picture pipeline's and the models' cache).

`?nomodels`: the hall with no coach, guests, palms or corner models (towels too). The grade "menu" in grades.mjs is left empty.

Left: the menu's own mirrored water, not `water.mjs` (it mirrors the hall and the coach, which the shared surface does not); the
stage's first frame took 3.7 s against 2.4 to 3.6 s before in software drawing on a loaded machine (not measured on a graphics
card); at 4:3 the right window is cut as it was before.
