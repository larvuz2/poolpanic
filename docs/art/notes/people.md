# The people (art pass, 25 and 26 December 2026)

## What is there
- `dist/scene/skin.mjs`: one addition to three's material for every person (wrapped, warm light on skin; a sky-coloured rim; cloth sheen; wet and
  drops after the water; glossy metal for a whistle; wet eyes and a catchlight on a coach's face). Two programs in all. A model asks for it with
  `extras.skin` on its material; the blue channel of its third picture says what each part is (1 skin, 0.66 cloth, 0.33 rubber, 0 hair).
- Wet: each guest and coach has its own material (same program, same pictures); `SwimmerRig` and `CoachRig` set it from being in the water.
- Every repainted model: the same skeleton, clips, scale and file name; 16,000 triangles (Karen 18,000); colour 1024 (coaches 2048), normal 1024,
  occlusion/roughness/material 512, all WebP; one draw call as before.

## Making one again: `tools/art/people/`
- `make.sh NAME [WORKDIR] [OUT.glb]` does everything that costs nothing: `prep.py` (the ORIGINAL file from git, never our own output), `mesh.py`
  in Blender (weld; a torn model, over 500 open edges, gets a voxel skin first; the mitten hands cut off and `hand.npz` zipped on; smoothed,
  rounded, collapsed to budget; soles kept at their depth), `paint.py` (atlas by xatlas, the concept projected, filled, one clean skin colour,
  normal and ORM pictures, the GLB). Needs /usr/bin/python3 with `xatlas` and `opencv-python-headless`.
- `people.py`: one entry per character (file, flat colours of the old texture by material, skin tone, extras such as `tattoos`, `brim`, `whistle`).
- `concept.py NAME WORKDIR` (paid, about $0.13): the concept in `concepts/NAME.webp`; `--sheet` only draws the four views.
- `hand_asset.py HAND.glb`: the shared hand (one Meshy 7.1 model, smoothed and fattened into a cartoon's: no nails, no creases).
- `shoot.cjs OUT.png --turn|--faces|--clips|--spec`: the bench (the game's three.js and `skin.mjs`).
- A skin colour is the character's own (the original's, a little toward red-orange); nothing of a concept is painted on skin.

- `whistle.py`: the coaches' pea whistle, built in bmesh (silver; brass for Marsh); `mesh.py` presses the old lump back into the shirt and hangs
  it. The first-person arms can use the same `build()`.
- `collar.py NAME` (Storm, Marsh, Fontaine; `make.sh` runs it after `paint.py`, once, never on its own output): their source meshes' torn collars
  pressed flat, a polo collar built over them (skinned to move with the shirt), the cord hung again, only what was touched painted again; Fontaine's
  left cuff takes her right one's weights and paint. The middle of those three's trunks no longer follows the arm bones (it pulled wedges out).
- `mend.py NAME`, last: closes holes in the body and covers specks of the old paint (`under_hem`, `no_green`). Coach Waters is also cut evenly along his
  limbs (`even`), and his knees and elbows bend by one curve (`joints`): his old mesh broke into shards at a bent knee.
- `monkey.py NEW.glb`: the snow monkey is a new Meshy 7.1 model (from `concepts/monkey.webp`) on the old skeleton, weights from the old surface.
- `portraits.py WORKDIR`: the six locker portraits, fitted to the places of the old ones.
- `crisp` (people.py): the head reads the old paint exactly (clean eyes, rims, hair); the concept paints only the body.

## Checks
rig, coach-model, coach-face, swimmer-model, karen, item-glow, carry-props, viewer, desktop, spawn, memory, perf, scene, cinematic, senior, onsen.

## Left
The dog, the macaws, the shark, the fish and the Aquatic Centre's crowd are as they were. The granny's flower cap lost its petals' relief (dots
only). Pictures made from the old models that were left alone: see the report.
