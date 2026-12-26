# Sharkfin Beach (art pass, 26 December 2026)

The last pool that was all code shapes, redone. The simulation, the plan, footprints and heights are unchanged.

## What is there
- `dist/scene/beach.mjs`: the build order; `beach-kit.mjs` (rounded boards, posts, rope, surface materials, `Bins`: one mesh a
  material); `beach-jetty.mjs` (jetties, boardwalk, posts with barnacles and lashings, rails, foam rings); `beach-shore.mjs`
  (sand with a wet band, tide line, towels); `beach-things.mjs` (generated models stamped as instances, gate, rack, tube hut,
  bathing huts, bell); `beach-sea.mjs` (islands, rocks, boats, floats, flags, bunting, painted clouds).
- Models `dist/assets/props/beach-*.glb`: hut, castle, boulders, lighthouse, picnic, driftwood, crab, surf shack. Made
  from `tools/art/things/beach-concepts.json` (nano-banana-3, then seed3d), sizes in `things.json`, `make.py` then `pack.py`
  (`remesh` in the table: one skin first, for a model that tears when cut; the picnic).
- Loaded with the venue (`loadBeach` in app.mjs VENUE_LOADS). Without them (or `?nomodels`) simple shapes stand in.
- Surfaces reused from the library: timber, sand, towelling. No new pictures.
- Second round: golden sand with dunes painted in its normals (the floor stays flat) and blue ambient; red and white parasols
  and the tube hut's striped awning made in code; grey-brown boards, some split; clutter past the walking floor; banana
  leaves and ferns (plant library) at the corners; a shade strip on the water along the jetties.
- `w.paintedSky`: the sky dome's own clouds are left out here (2 lines in sky.mjs, 1 in scene.mjs).
- The surf pool's `surfFacilities` is no longer used here; the Wave Pool keeps it.

## Numbers
`wide` 161 draw calls, 658k triangles for the whole picture. Against the target: mean 139/139, darkest 77/77.

## Left
- The plants at the right corner show only when the camera has moved that way (they are past the walking floor).
- The lifeguard hut shows mostly its roof to the player, the life ring board before it.
- Sand is flat where anybody walks: its dunes are light and shade only.

## The Wave Pool's shore, the foam, the gulls (26 December 2026, after)
- The "ruled white cut" was a slab in the wave model (`BeachUnder`) lying over the beach's slope: `openBeach` (waveclub.mjs)
  folds its triangles away at load. It also buried the feet of whoever stood there. A rebuild of the model should drop it.
- `scene/wave.mjs` (the wave pool only, `#ifndef OPEN_SEA`): the swash (`uSwash`), the wet sand it leaves (`uWetReach`), the
  breaker's foam, no sun glints on a wave. Drawing only. `waveclub.mjs` `wetShore` is gone: the model had no design for it.
- `scene/foam.mjs`: the one lace foam (the wave pool and the cruise's slosh). `scene/gull.mjs`: the one sky gull, one draw.
- water.mjs: two lines, `glintK` (a slope hook may soften the sun's sparkle).
