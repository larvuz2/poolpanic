# Things (objects): state after round two (26 December 2026)

**One batch.** Every static shared thing is in `dist/assets/things/atlas.glb` (20 slots, 2048 x 2560 colour, normal and roughness at half) and each pool draws them as one BatchedMesh (`scene/things.mjs`), signs as one mesh, floats, pennants and loose props as one each. In it: water care, eye care, waste bin, treats table, fuse cabinet, life-ring / net / skimmer boards, medkit cabinet, fin station + goggles box + fin pairs, starting block, bench, lounger, parasol, lifeguard chair, bunting pole, massage table.

**Placing.** `stations.mjs` (stations, boards), `furniture.mjs` (benches, loungers, parasols, chair, blocks, poles: only where the venue's model had one, by `w.clearBaked`), `fin-station.mjs`, `massage-view.mjs`. Colourways: `PALETTES` in things.mjs (paint, frame, second cloth) over a tint mask in the roughness picture's blue. Venue lamps after dusk reach them (`w.thingLamps`).

**Making.** `concepts.json` → `concept.py` (nano-banana-3, then seed3d) → `things.json` (size, tris, tint rules, stretch, spin, warm) → `make.py` (Blender) → `atlas.py`. Thin things are built in `parasol.py`, never decimated. `view.cjs atlas.glb#name [--under]` looks at one. Carried items: `retexture.py` writes `carry-X.glb` (512) and `carry-X-hd.glb` (1024, Coach Cam). `weigh.cjs club,resort` counts the things' draws and triangles.

**Cost, wide view, shadows included.** club 37 draws 94k, Splash 19 / 133k, Kids 14 / 80k, Cruise 16 / 87k (aim 45 / 120k: Splash is over, mostly its lane floats).

**Left.** Ladders and handrails, trampoline tower, towel trolley and stacks, kickboard and noodle bins, glass treats jar; the chair only in the pool whose plan has one, its torch not moved onto it; night and power cut not looked at; venue-owned GLBs (rooftop, cruise but its lounger, onsen, wave, senior) not repainted.

**Hot Springs (round three).** `scene/onsen-rocks.mjs` replaces the model's lumps at load with one BatchedMesh of rounded basalt (places and sizes read from the model) and fills the bare rims with flat stones; flat floors and basin walls no longer cast shadows. `calm_ice.py` was run once on ice_flags (do not re-run; `surfaces/build.py` now paints it evenly). The wet-spot puddle is `puddleMesh` in scene/effects.mjs.
