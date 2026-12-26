# The plant library (art pass, 26 December 2026)

`dist/scene/plants.mjs`: every tree, palm, hedge, flower and pot, for any venue. Eleven pools are planted with it, each by its own
`dist/scene/<pool>-planting.mjs` (the Cruise Ship and the Rooftop share `deck-planting.mjs`); `planting.mjs` holds what they share. One atlas of sixteen painted leaf clumps, `dist/assets/plants/leaves.webp`
(2048 px, 1.4 MB; `tools/art/plants/atlas.py`, prompts in `prompts.json`). Contact sheet of all species: `plants-sheet.webp`
(made again with `node tools/art/plants/sheet.cjs out.png --cols 7`).

## To plant a pool

1. Write `dist/scene/<venue>-planting.mjs`: `plantX(w, root)` that returns at once unless `plantsReady()`, uses `planter(w, root, seed)` (planting.mjs), calls
   `uproot(root, test(cls, colourHex, x, y, z))` to take the model's old planting out, then
   `plants.place(w, species, [{ x, y, z, turn, scale, tint: [r, g, b], variant, …settings }])` and once `plants.build(w, root)`
   (the model's root: the plants then take its lamps).
2. Call it in the venue's `build…` after `dressModel` (which returns `root`).
3. In `VENUE_LOADS` (app.mjs): `() => Promise.all([loadX(), loadPlants()]).then(([m]) => m)`.
4. Add the pool to `POOLS` in `plants-check.mjs`; shoot it with `tools/art/shoot.cjs`.

`y` is the foot (bougainvillea, vine: the top they hang from). `turn` turns about y; wall things (bougainvillea, ivy, vine) face
+z at turn 0. Keep the walking floor and the pool clear (the check does). Crowns under the player's camera (the −x side) stand
well out or stay low.

## Species and settings

- Trees: `umbrellaPine`, `cypress`, `oak`, `blossomTree` (core), `redMaple`, `snowyCedar` (height, far), `bamboo`.
- Palms (`far`: cheaper, for those beyond 20 m): `coconutPalm` (height, lean, far), `fanPalm` (height, far), `kentia` (pot).
- Pots: `olivePot`, `lemonPot`, `topiaryBall` (bare), `topiarySpiral`, `aspidistra`, `monstera` (potted); `pot` is their colour.
- Hedge and walls: `hedge` (length along x, height, width, roses 0–0.1; a corner is two), `roseArch` (width, height),
  `bougainvillea` (width, drop; `cell: "rose"` for climbing roses), `ivy` (width, height), `vine` (width, drop, roots).
- Ground: `flowerBed` (width, depth, cell flowers/rose/hydrangea), `roseBush`, `hydrangea`, `hibiscus`, `shrub` (far filler),
  `fern`, `paradise` (banana), `orchid` (colour), `beachGrass`, `windowBox` (width; herb).

## Light

Leaves take the scene's lights; the sun comes through their shaded side by the sun's own colour (so it follows the hour, a storm,
a power cut), and a dressed venue's lamps after dusk. The coach sky's flat far palms are left out where a pool is planted.
Greens are tuned under art/join2; `tuneGrass` (planting.mjs) warms a venue's lawn and gives it mown bands. A corner normal or card
that works out to not-a-number blacks out the whole picture through the room's light probe: the leaf shader guards it, and
plants-check holds every position finite.

## Nothing floating

`uproot` sweeps what felling leaves in the air (`adrift`: bare palm trunks, fronds with no trunk), and leaf cards stay within a
third of their size of the crown. A venue with its own trunk colour adds it to `TRUNKS`, or plants-check fails. Nothing is planted
inside a building: the Kids Pool's huts stand back to z = -20.

## Numbers

At most three draws a pool (leaves, solid, glazed), each a shadow draw too. Triangles (plants-check.mjs): Splash 123k, Jumping 76k,
Lagoon 127k, Kids 74k, River 125k, Wave 128k, Senior 112k, Hot Springs 130k, Cruise 20k, Rooftop 26k (Sharkfin Beach not measured);
23 to 27 MB on the card, 22 of it the atlas. Low has about half the cards, Medium three quarters; only Standard and up smooth edges.

## Left to do

Community Pool, Aquatic Centre, Aqua Disco and Gala keep their own few pots (small in the picture). Senior's wide view and the
Cruise, Rooftop and Hot Springs wide views change little: their planting is mostly outside the frame. `spawn-check` and `memory-check` run without the atlas, so never with plants.
