# Effects and markers (art pass, 26 December 2026)

**What is there.** `dist/scene/effects.mjs`, one atlas `dist/assets/fx/atlas.webp` (2048 x 512, 16 painted sprites, 160 KB,
made by `tools/art/fx/build-atlas.py` from `sheet.webp`, fal nano-banana-3).
- **Particles:** two instanced meshes (normal and additive; the additive one blooms), fixed buffers, 900 pooled records
  (`w.particles`, `w.particleSpare`). Two draw calls for all of them, soft where they meet things (the picture's depth), lit
  by the venue's sun, dimmed in a power cut; water takes the pool's shallow colour. Fewer at Low and with Reduce motion.
- **Water:** crown, column, glossy stretched drops, sheets, foam, ripple rings, mist; bubbles; drips from whoever climbed out;
  dark marks where drops land on the deck.
- **Floor:** puddles (wet spots, rain) as one thick cartoon drop shader, lather where the mop passed, dust at runners and
  sharp stops, skid streaks.
- **Feelings:** dizzy stars, anger, sweat, hearts, high-ten clap, whistle hoops, golden glints, comic clouds over a mess.
- **Markers:** `w.ring()` is a painted breathing floor ring; the chosen guest has a rising shimmer (no egg); places to click
  are added light with a golden edge (`placeFill`, `placeRim`), sparkles under the mouse; guests stand on a soft dusk.
- **Weather and air:** rain as soft streaks with rings, springs' steam from the atlas's mist, mist at the falls, beams in haze.

**How to use.** `w.splash/bigSplash/sparkle/fireworks/confetti/burst` as before; `w.fx.sprite(CELL.x, …)` for a sprite that
lives one frame; `w.feel(event, sim)` is handed every shift event by app.mjs. `tools/art/fx/strip.sh` photographs six frames.

**Numbers.** +2 draw calls in play (an idle layer draws none); puddles and markers one each, as before.

**Left.** Steam reads gently at the player's distance; the disco's mirror-ball spots, the fireflies, the cruise's smoke and
the Jumping Pool's tub steam are as they were; the sticker-like type colour under a modelled guest is now a soft glow (faint
on dark floors).
