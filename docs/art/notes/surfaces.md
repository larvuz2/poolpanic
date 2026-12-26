# Surfaces (art pass, 25 and 26 December 2026)

**What is there.** `dist/assets/surfaces/`: the painted library (`_c` colour, `_n` normal, `_r` roughness; `manifest.json`: size,
metres covered, tile grid, roughness, variation), `detail.webp` (brush grain for the flat classes), `decals_<venue>.webp` (the
floor pictures of a venue in one atlas). `dist/scene/surface.mjs` is the shading; `dist/scene/surface-designs.mjs` holds each
venue's design (`VENUE_SURFACES`, keyed by the venue's asset folder).

**Make it again.** `node tools/art/surfaces/generate.mjs OUT [names]` (the painted sources, about $0.07 each), then
`/usr/bin/python3 tools/art/surfaces/build.py OUT [names]` (seamless, joints composed exactly, normals, roughness, atlases).

**A design** (the header of surface.mjs has every field): `sets` (model tile set -> library set; `untint` divides the model's own
tint out), `bands` (mosaic frames round a rectangle, 2 textures), `strips` (painted or inlaid rectangles: lane bands, brass
lines, rope joints, worn paths), `decals` (pictures laid in from the atlas, `span` cells wide), `mirror` (black glass), `lights`
(a dance floor's lit squares), `wet`, `fallback` (flat colours without the library), `dropped` (tile pictures no longer shipped).

**Wet deck.** `wet`: boxes (rectangles of water), ellipses (springs), segments (river reaches with radius), shore
`[x, halfZ]` (water at greater x; `w.surfaceU.wetShore.value.z` is how far up the water reaches now, waveclub.mjs `wetShore`),
spots (ladders, blocks), min/max width. The rule: wet floor is darker and glossier with a soft edge, never paler than the dry
floor beside it (the mirror is capped; only windows and lamps glint in puddles; no outline). For a venue outside the dressed ones (the
beach): `surfaceUniforms(design, textures, info, pool, w.picture?.probe, w.poolUniforms.uTime)` then
`surfaceShader(shader, { U, set, detail, texture })` in the material's onBeforeCompile (`surfaceKey` in its cache key).

**Automatic for every dressed venue, design or not:** fine brush grain on matte/satin/gloss/metal/leaf/cut, large soft value
variation, grime from the baked occlusion, normals that go rougher at a distance.

**Left.** Puddle mirroring is subtle by day; the beach's own floor belongs to the beach artist; the Kids Pool's wall-side path is
the model's old blue ribbon beside the new one; the Arena and the Kids Pool are the busiest floors.

**Numbers.** 29 to 68 MB of surface textures on the card per pool (surface-check.mjs holds under 90); the library about 6 MB.
No extra draw calls. The Community Pool's and Splash Park's old tile pictures left the download.
