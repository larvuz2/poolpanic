# The water (art pass, 25 December 2026)

One shader for every pool: `dist/scene/water.mjs`. Each pool is a row of `WATER_LOOKS` (by venue id, plus `tub`, `menu`, `leak`):
absorption per colour per metre, haze (how fast the water's own colour comes in), tint, lift (floor brightness seen through it),
web (the web of light seen in the water), spark (glints toward the far end), deepEnd (a painted depth toward -z), ripple/size/speed,
swell, reflect/mirror/maxMirror (never above 0.45 by default), room (an indoor mirror while there is no probe), foam, murk, wake.
The look's sRGB colours (`look.water`: shallow, deep, sky, glint, glow, clarity) are still what the hour and the venue write.

- A venue with its own shape hands in GLSL: `waterShape` (vertex), `waterFlow`, `waterSlope`, `waterDress` (wave/beach, river,
  roof, cruise, onsen). State uniforms keep their names (`uDirty`, `uBrown`, `uYellow`, `uLight`, `uGlow`, `uClarity`, `uTime`).
- With the picture pipeline it refracts and reads depth; without (Low) it blends over the basin.
- Caustics: `addCaustics(w, shader, { position, under, strength })` on any lit material; `causticLight()` in GLSL. Sunlight,
  projected along the sun, never by x and z alone.
- Rings and wakes: a height field per pool (192 to 384 texels, none at Low), fed by the guests, the coach and `w.floaters`;
  `splashWater(world, x, z, size)` for splashes. A cannonball's flat ring is now only Low's.
- Pictures: `dist/assets/water/` (20 KB + 53 KB), made by `tools/art/water-textures.py` with `/usr/bin/python3`.
- Bench: `tools/art/water-bench/` (`shot.cjs out "view=top" "view=eye&dirty=1"`), seconds a try.
- Check: `water-check.mjs` (settings, state uniforms, no old net of light). Shader errors only show in a browser.

Traps met: taking a venue down must not dispose the pipeline's depth picture (kit.mjs `disposeScene`); the ripple pass is flagged
`userData.picturePass` or the pipeline converts its numbers as colours; a basin's foundation must frame it, not fill it.

Cost: one surface draw a pool (about 13 texture reads a pixel), one small ripple pass a frame (two programs more per venue at most).
Whoever stands in the water is seen through it clear (`body` in the shader: what is seen above the floor): no lift, little
haze, no foam on skin, a thin broken line at the waterline. The cruise ship's ocean is its own shader in `cruise.mjs`, on the
shared surface picture. The mirror from the deck is stylised: at most 45%, tinted, torn into streaks.

Speed was not measured on a graphics card. Left: the plant room's flood is only reshaded (not the shared surface) and was not
photographed; Marco-sized wakes are subtle from the player's camera; the river has no waterfall-like steps the painting shows.
