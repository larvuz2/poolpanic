# The leak's plant room (art pass, 26 December 2026)

**What is there.** `dist/scene/leak-art.mjs` (the room: tiled walls, concrete stands, rails, the banded bar, fat pipes with flanges,
valve wheels and gauges, caged lamps, bench lamp, beacon, the models instanced, a rubber duck, the flood, drips, steam, lamp halos,
the shaft from the stairs), `dist/scene/leak-light.mjs` (the room's own light), `dist/scene/leak-view.mjs` (the door on the deck and
its steel surround, the jet and spray from the crack, the water falling upstairs, the per-frame sync). The plan and the simulation
are untouched.

**How it is lit.** No three.js light: every material down here is a MeshStandardMaterial whose last step is `plantShade` (ambient,
a key from the camera's side, 15 painted lamps, shaft, red beacon, water's web of light, contact darkening, a soft shadow under each
coach). Lamps and their reach: `WALL_LAMPS` and `LIGHTS`. A new thing in the room takes `kitMaterial` (merged, vertex colour and a
`KIND`) or `modelMaterial`, or it is lit by the hall's sun and looks wrong. The film is `GRADES.plant`.

**The flood** is the shared water (`water.mjs`, look `leak`), one sheet at 6.5 cm over a floor sunk 34 cm, which rises to 0 as the
water drains. It mirrors a 128 px cube of the room taken at the warm-up (`art.capture`, not at Low); foam, lamp streaks, ripples and
flecks are its `dress`. Rings come from the drips, the jet and the duck.

**Numbers** (Standard or High, down there): 35 to 45 draw calls (was about 280), 240 to 250 k triangles (was about 710 k), the coach
included. No shadow map is drawn and the hall's crowd and officials are not drawn while this machine's view is down (layers).
Upstairs: two more draw calls for the door. No new files in `dist/assets`.

**Changes in others' files.** `scene.mjs`: the capture after the warm-up's, no shadow map below. `water.mjs`: the `leak` row.
`grades.mjs`: `plant`.

**Left.** The landing's splash is smaller than the painting's; the cool shaft is faint; the tanks' and crates' models are the old
ones, repainted only by the shader; nothing measured on a graphics card.
