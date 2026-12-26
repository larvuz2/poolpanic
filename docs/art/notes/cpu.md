# The processor's share of a frame (art pass, 26 December 2026)

## Fixed
- three.js r170 looked up the shader of every BatchedMesh without colours at every draw (it asks `colorTexture`, keeps
  `_colorsTexture`): answered in `scene/kit.mjs`.
- The shadow pass switched one depth material between batches and everything else: batches have their own (`scene.mjs`).
  Together: about 6 program lookups a frame fewer in every pool (club: none left).
- The particle layers sent their whole 75 KB buffer every frame: only the instances in flight now (`scene/effects.mjs`).

## Measured
- Main-thread CPU time (CDP `ThreadTime`, draw calls stubbed) is what to compare: wall-clock "script" around `render()`
  also holds the waiting for a busy graphics card. Old against new that way: see the lead's report; noise about 0.5 ms.
- 3600 frames each of the Cruise and the Arena: no shader linked, no shadow bake, no room capture, no big upload but the
  particles'; only the new bone textures of arriving guests.

## Left
- Two-sided see-through glass (`dressed:glass`, a few on the roof) is still looked up twice a frame.
- About 175 to 235 KB of garbage a frame, most of it from three.js setting uniforms.

## The start
- `world.compileAhead(menuStage)` asks for the venue's and the stage's shaders together before either is drawn; it gains
  only where KHR_parallel_shader_compile is (not in software drawing: not measured, measure on a real card).
- Tried and taken out: the same in `warmShaders` before the room's capture left one shader to be linked mid-shift.
- The loader's 30 s cap no longer gives the stage up: backdrop, then the stage at its first drawn frame.
- Left: in software drawing most of the start is the card's work (drawing and 250 MB of pictures). Loading the
  Community Pool behind the menu instead of before it would be the next cut.
