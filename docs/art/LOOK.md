# The look of No Running! (the art pass, from 25 December 2026)

Since 26 December 2026 it is in the game: README "The new look" says what is there and how to use it; `notes/` says what is left.

The creator, 25 December 2026: "Let's do a complete pass on the 3D, the textures, the lighting, everything visually… think of it as most of those are placeholders… Drastically,
by, of course, keeping efficiency and keeping the essence of the game and textures. But we move away from Three.js, kind of make it quick, to handcrafted every object there and
lighting and everything, the textures. The arms on the first-person view of the player, the arms are awful. We need to work on very realistic arms and all of the objects, the
water, everything's just AAA. Think Overcooked for references… I need to see this game and think, wow, this is great quality stuff. Like AAA indie."

The engine stays three.js (it is what the game ships on). What goes is the _quick_ look: bare shapes, flat colours, one tile repeated for ever, a white net for caustics, light with
no contact. This file is what every piece of the pass is judged by. Each pool has its **target picture**, painted over a real screenshot of the game (`docs/art/targets/`): the same shot,
as the game should look. A piece is done when its screenshot, laid beside the target, belongs to the same game.

## One sentence

A summer you want to jump into, built like a beautiful toy: chunky, handcrafted things with real materials, under film light, round the clearest water in any game.

## Six rules

1. **Water is the hero.** It is the biggest, brightest, most saturated thing in every picture. Clear, with real depth: pale turquoise where it is shallow, rich and dark where it is
   deep; the tiles of the floor seen through it, bent; a fine, uneven, moving web of light on the floor, never a flat white net; the windows, the sky and the lamps mirrored on its far
   side; sun glitter; a bright line of foam where it meets the wall; rings and wakes round everyone in it.
2. **Everything touches the ground.** A soft dark contact under every foot, leg, pot and wall, in every light. Nothing floats, nothing is pasted on.
3. **Thick, rounded, readable.** Fat bevels that catch the light (1 to 3 cm), legs and rails thicker than life, one big shape first, then a second, then small details. From the player's
   camera (about 25 m away) a pixel is about 1.7 cm: anything thinner than 3 cm shimmers or vanishes. No bare box, cylinder, cone or sphere is ever left as the final thing.
4. **Every surface has a hand on it.** Colour that varies from tile to tile and from top to bottom, edges worn lighter, creases darker, a normal map, a roughness map. A tile set is never
   seen to repeat. No flat colour on anything bigger than a hand. Painted, not photographed: clean shapes and clear colour first, texture second.
5. **Film light.** One key light with a direction, a colour and soft-edged shadows; a cool fill against a warm key (or the other way round); colour bouncing off big surfaces; a gentle glow
   on true highlights only; shadows coloured, never black (nothing under about 3%), whites never burnt over more than a small spot. Saturated and clean: no mud, no grey haze.
6. **The people and the play come first.** The walking floor stays clear and calm in value so guests, the coach, puddles and marks read at once. The coach's red is kept for the coach, the
   life rings and danger. Never a footprint at the queue spots (the creator's). Nothing in the pass moves a station, a wall, a rope or a path: the simulation's places are fixed.

## The people

The same characters: same faces, builds, clothes, colours. No mouths on the coaches, ever; they never speak. Better hands (separate, rounded, chunky fingers, no nails), skin with painted warmth and a soft
falloff, always the cartoon's own smooth matte surface and never human skin, a rim of sky light that lifts them off the floor, cloth with weave and seams, rubber caps with a sheen, eyes with a wet highlight, and wet skin on whoever has been in
the water. Characters are generated models (Meshy, Tripo, Seed3D), never shapes made in code or in Blender (the creator's), rigged on the shared 24-bone skeleton with the clips they have.

**The coach's own arms** (first person) are cut from the coach's own character (the creator, 26 December 2026, on a first try with human skin: "way too realistic… I never meant that kind of human
realism. It's supposed to be just like the character. So take the character sheet of Coach Waters or any coach and then render their arms in the same kind of texture… very relatable to each coach").
Smooth, matte, clay-like, chunky rounded fingers, no nails, creases, veins or hair; each coach's own skin colour and build, their polo sleeve with its coloured band showing in the lower corners, Coach
Storm's cartoon tattoos. The goal, one picture a coach: `targets/arms-<coach>.webp`. (The arms painted in the `<pool>-eye.webp` targets are the old, human try: look at the pools there, not at the arms.)

## The fifteen pools

| Pool                           | Its light                                      | Its materials and colours                                                                                                                            | Its water                                           |
| ------------------------------ | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Community Pool (`club`)        | golden hour through tall windows, light shafts | terracotta and honey quarry tiles, bottle-green glazed bricks, navy and cream mosaic borders, brass, striped rope, painted timber, the harbour mural | fresh teal, the windows mirrored in it              |
| Splash Park (`resort`)         | high late-morning sun, bright blue fill        | honey travertine with cobalt and lemon majolica bands, cream stucco, teal shutters, terracotta roofs, bougainvillea, umbrella pines                  | electric turquoise                                  |
| Sunset Lagoon (`lagoon`)       | low peach-gold sun into dusk                   | weathered teak with rope and carved inlays, thatch, bamboo, tikis, torches, woven lanterns                                                           | jade turquoise with gold on it                      |
| Aquatic Centre (`aquatic`)     | soft daylight and white floodlights            | glossy white and ice-blue tiles, navy and red bands, a colourful crowd                                                                               | deep competition blue                               |
| Aqua Disco (`disco`)           | a lit floor, neon, beams, the mirror ball      | black glass tiles lit magenta, violet and cyan, brass, velvet, deco curves                                                                           | glowing from inside, violet to cyan                 |
| Kids Pool (`kids`)             | bright soft morning                            | pastel soft-play floor with big inlaid sea creatures, candy-striped beach huts, fat toys                                                             | light aqua, a smiling whale on the floor            |
| Senior Aqua Fit (`senior`)     | hazy gold through a glass roof                 | travertine, emerald and gold mosaic, white cast iron, brass, Persian rugs, wicker, palms                                                             | emerald jade over fish-scale tiles                  |
| Lazy River (`river`)           | sun through the canopy, mist                   | worn sandstone with moss, carved banks, roots, bamboo, orchids                                                                                       | jade-teal over pebbles, foam showing the current    |
| Wave Pool (`wave`)             | late-afternoon sun                             | cream, coral and teal streamline-moderne, terrazzo sunbursts, breeze blocks, rippled sand                                                            | deep blue to pale aqua, thick lacy foam             |
| Sharkfin Beach (`beach`)       | high holiday sun                               | chunky weathered timber, plump raked sand, striped cloth, smooth rocks                                                                               | the sea: clear over sand, then turquoise, then deep |
| Rooftop Pool (`roof`)          | sunset turning to dusk, lamplight              | glossy teak and pale stone, plush daybeds, brass, neon, the city's lights below                                                                      | teal and indigo, lit from below, mirroring the sky  |
| Cruise Ship (`cruise`)         | golden hour at sea                             | gleaming caulked teak, white riveted steel, navy and gold                                                                                            | bright turquoise over the kraken mosaic             |
| Mountain Hot Springs (`onsen`) | blue twilight, warm lanterns                   | wet dark boulders with thick snow, iced flagstones, charred cedar, paper lanterns                                                                    | milky turquoise, glowing, steaming                  |
| Jumping Pool (`dive`)          | a glorious summer noon                         | limestone with green and gold borders, clipped hedges and roses, real leafy oaks, striped parasols                                                   | very deep cobalt, the gold star on the floor        |
| Grand Gala Arena (`arena`)     | spotlights and chandeliers                     | cream and black marble, gold, lapis mosaic, crimson velvet                                                                                           | sapphire with gold sparkle                          |

## How things are made

**A surface** (floor, wall, wood…): a seamless hand-painted set, colour + normal + roughness (+ height where joints are deep), made with an image model and finished by script, 1024 px for a
floor or a wall that fills the picture, 512 px otherwise; broken up in the shader (each tile a little different, large soft stains and wear, edges), and designed: a pool's floor has borders, bands
and inlays that frame the water, not one tile from wall to wall. Round the pool the deck is wet: darker, glossy, mirroring the light, dry again a metre and a half out.

**A thing** (furniture, station, sign, tool, plant): a concept picture in our style on a plain background → an image-to-3D model → in Blender cut down to its budget with its detail baked into
normal, roughness and colour maps → a GLB with WebP pictures. An existing model with a good shape is repainted instead (`meshy/v7/retexture`, its own UVs kept, colour + normal + roughness). Parts
that move or change in the game stay separate nodes with their names and places.

**A person**: the existing model repainted and re-surfaced on its own UVs with its own skeleton and clips, from a painted concept of the same character; its geometry smoothed where facets show; a new
mesh only where the old one cannot be saved (then its weights come from the old one).

Tools: `tools/art/shoot.cjs` (the camera: the same shift, places and views every time), `tools/art/fal.mjs` (one generation, saved, its cost logged), `tools/art/glb-info.mjs` (what is in a
model), `tools/blender/` (run.sh and the character scripts), `tools/venues/` (each pool's own build).

## Keeping it fast

The game must run on a modest gaming laptop at Standard and on integrated graphics at Low, and never stutter. The rules of `CLAUDE.md` hold for everything new: nothing is built, sent to the graphics card or
compiled in the middle of a shift (`warmShaders`, `warmCast`, `spawn-check.mjs`), a pool's things load when it is played and are freed after (`VENUE_LOADS`, `memory-check.mjs`), nothing per frame reads the page's
layout or makes garbage, a dressed venue's positions stay floats.

|                                                       | budget                                                                          |
| ----------------------------------------------------- | ------------------------------------------------------------------------------- |
| Draw calls, player's camera, one pool with its guests | 220 (before the pass, 90 to 160)                                                           |
| Triangles in the picture (without shadows)            | 450,000                                                                         |
| A person                                              | 16,000 triangles, one 1024 colour, one 1024 normal, one 512 roughness/occlusion |
| A coach's pair of arms                                | 10,000 triangles, one 1024 picture (only the coach in play loads)               |
| A thing                                               | 600 to 6,000 triangles by its size on screen; 512 maps, 1024 for a big one      |
| A pool's own files                                    | 18 MB to download, 200 MB on the graphics card with its floor, walls and water  |
| Full-screen passes at Standard                        | occlusion at half size, glow from quarter size down, one final pass             |
| Low                                                   | no occlusion, no glow, no refraction copy; the same colours, light and grade    |

Everything that costs has a place in `dist/gfx.mjs` (Low, Medium, Standard, High, Ultra), and every level must look like the same game.
