# The Coach Cam's arms (art pass)

The creator, 26 December 2026: the first-person arms are each coach's own character, not realistic human arms ("just like the
character… very relatable to each coach"). Targets: the painted `arms2/<coach>-1.jpg`.

## What is there
- `dist/assets/arms/`: for each coach `arm-<id>.glb` (one left arm: the characters' cartoon hand, a soft forearm of that coach's
  build, their polo sleeve; 19 joints; one mesh) and `skin-<id>.webp` (1024), plus `toon-orm.webp` (roughness and skin/cloth code,
  shared). Only the coach in play is fetched (another coach's when first wanted, co-op's).
- `dist/scene/arms.mjs`: loading, posing (`ArmView`), finger `POSES`; the material is the characters' own (`skin.mjs`).
- `dist/scene/coach-cam.mjs`: `HAND_POSES` (where the hands are), the crawl's `STROKE`, `HOLDS` (each item's handle), poles held in
  both hands, the life ring round its tube, the mop cut in two so its head stays flat. Capsule arms stand in (loading, ?nomodels).

## Making it again (tools/art/arms/)
1. `tools/blender/run.sh tools/art/arms/measure.py -- <dir with the coach GLBs> tools/art/arms/coaches.json` (builds, colours).
2. `/usr/bin/python3 toon_mesh.py <work>` (hand.npz is a copy of tools/art/people/hand.npz), then
   `tools/blender/run.sh tools/art/arms/build_toon.py -- <work> dist/assets/arms`, then `paint_toon.py <work> dist/assets/arms`
   (storm-ink.webp is his tattoo sheet). `preview.py <work> out.png` draws the six shapes.
3. Look: `node tools/art/arms/bench.cjs out.png cells.json` (the real Coach Cam alone). `arms-check.mjs` guards the files, joints,
   grips and poses.

## Numbers
About 4,900 triangles an arm with its sleeve, 2 draws a pair of arms (plus the item), 1.3 MB for all six (about 200 KB a coach).

## Left to do
- Not measured on a graphics card; motion judged from stills, never at speed.
- Fingers are posed per grip, not solved against each item: small intersections can remain.
- The co-op case (another coach's arms fetched on demand) was not played over a network.
- Arm shapes and skin colours are measured off the coaches as of art/join2: redo step 1 if a coach's model changes.
