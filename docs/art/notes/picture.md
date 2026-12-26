# The picture pipeline (art pass, 25–26 December 2026)

`dist/scene/picture.mjs` + `grades.mjs`: scene into a half-float target with depth (MSAA by quality), soft contact shadows (half
size), glow of highlights, one last pass (exposure, film curve, grade, vignette, dither). Coach Cam hands in their own target.
`?nopost`, headless or no float targets: the old direct path (`w.picture` null).

## For other code
- `w.picture.frame` (`tScene`, `tDepth`, `uHasScene`, `uRes`, `uNearFar`), `w.picture.reads(mesh)`.
- `w.picture.probe` (`tProbe`: `textureCube(tProbe, dir)`, linear HDR with mips; `uHasProbe`, `uProbePos/Min/Max`).
- ShaderMaterials write display colours unless `userData.sceneLinear`; converted when compiled (`wrapShader`).
- Menu stage and plant room go through it, graded by `grades.mjs` `menu` and `plant`.
- Nothing bad spreads: `picFinite` in the probe's cube (before mips), the glow's first step, the last pass, the water's copy.

## The light
`grades.mjs` per pool: `light` (sun, sky, room, fill, lamps, colours; applied in scene.mjs `buildLights`), then the film.
Fitted to `docs/art/targets` numbers. Sky: painted clouds (`assets/sky/clouds.webp`, `tools/art/clouds.py`) in the dome; garden
sky behind Senior's glass; the roof and hot springs keep their own.

## Shadows
Still things are baked once into a cached map (`StillShadows`) and copied in each frame; only moving things are drawn over it,
every second frame at Medium and Standard (not at the Lagoon, whose sun slides). Tiny casters and lane ropes cast none. Nine
weighted reads (`cheapShadows`). The cache's depth buffer stays: moving casters are tested against it. High 3072, Ultra 4096.

## Levels and Auto (`gfx.mjs`)
Low: no pipeline, no shadows (the old picture). Medium: FXAA in the last pass, split, R11, shorter glow and AO passes, lite water and
surfaces, 8 lamps, 1.3 Mpx budget. Standard: the same, 2.6 Mpx. High/Ultra: 4x, full water. Auto: a few menu frames timed once
(High ≤3.2 ms, Standard ≤5.2, Medium ≤10, else Low: a pool costs about 2.3 menus), kept per machine (`pool-panic.gfxauto.v1`).

## Cost per pixel
The wet deck is one read of a picture made once per floor (`bakeWet`); bands, strips and decals run only in the squares of a 20x20
grid that have any (`bakeMarks`; call it again if a design moves); the web on solid things is read inside its branch with the
footprint handed in. Thin wires are widened at load (`wires.mjs`). A captured light is checked before use (`Picture.good`).

## Trial switches (one page, on a real card)
`rt=r11`, `aa=2|4|fxaa`, `split`, `glow=4`, `pcf=5|1`, `water=lite`, `surf=lite`, `lamps=8`, `noao`, `noglow`, `nocopy`; and out of
the lit materials (`scene/trial.mjs`): `noenv nonormal nosurf nodecals nowet nolamps noweb noskin noalpha`.

## Left
Not measured on a card since the last four commits. The room's light as spherical harmonics (step 5) if numbers ask. Under FXAA
some very thin wires still dash. `tools/art/shoot.cjs` remakes the probe and kept shadows before pictures.
