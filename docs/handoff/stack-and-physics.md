# What Pool Panic is built with (30 November 2026)

Very few libraries. There's no framework and no physics library: physics, water, the sound mix, the networking logic and
the HUD are the game's own code on top of three.js and the browser.

## The game
| Layer | What | Version |
| --- | --- | --- |
| Language | JavaScript ES modules, no build step (`dist/` runs as plain files) | — |
| 3D | **three.js** (vendored in `dist/assets/`) + GLTFLoader, SkeletonUtils, BufferGeometryUtils, RoundedBoxGeometry | r170 |
| Graphics API | WebGL 2 | — |
| Sound | Web Audio API, with the game's own FMOD-style mixer (`dist/sound-mix.mjs`) | — |
| UI | Plain HTML and CSS | — |
| Fonts | Barlow Condensed, DM Sans (bundled) | — |
| Saves | localStorage, mirrored to a file in the desktop app | — |

## Desktop and Steam
| What | Version | For |
| --- | --- | --- |
| Electron | 44.5.1 | The Steam app |
| steamworks.js | 0.4.0 | Achievements, stats, rich presence, overlay; for co-op the lobbies and P2P messages |
| electron-builder | 26.15.3 | Packing Windows, Mac and Linux |

## Web, CI, development
| What | For |
| --- | --- |
| Netlify + @netlify/blobs 11 | The site, the deploy previews (which run the suite), the report service |
| GitHub Actions (checkout, setup-node, cache, upload/download-artifact v4) | The tester builds at `desktop-latest` |
| Node 22, Prettier 3.6, @napi-rs/canvas 0.1.80 | The checks and tools |
| Playwright + Chromium, WebKitGTK, Xvfb | Screenshots, game runs, a Safari-like engine |

## Asset pipeline
| What | For |
| --- | --- |
| Blender 4.5 (headless; `bpy`, `bmesh`, `mathutils`) | Rigs, clips, the coach's face, every dressed venue |
| Python 3 with numpy, scipy, Pillow | The belly jiggle, skin posing, textures, contact sheets |
| gltfpack 1.3.0 | Shrinking models |
| ffmpeg, ImageMagick | Video, audio, images |
| Meshy, Tripo | 3D models |
| fal (GPT Image 2.5, Nano Banana) | Pictures |
| ElevenLabs | Sound effects and music |
| Godot 4.7 | The Harbourside test only, not the game |

## Why no physics package
No decision was written down; the physics grew one venue at a time. Looking back, it was the right call.

1. **Co-op and replays need the same result on every machine.**
   - Co-op is lockstep: only inputs travel, and hashes compare the machines.
   - Replays, the highlight and `tools/replay.mjs` depend on the same.
   - Most physics libraries aren't built for exact repeatability. Rapier has a deterministic build, so it could be
     done, but every update would be a risk.
2. **Nothing here needs a rigid-body solver.**
   - What moves is simple: walking and bumping as circles, swimming in lanes, sliding on the tilted ship, dive arcs
     under gravity, waves as a height formula.
   - Each is a few dozen lines: `deck-physics.mjs`, `ship.mjs`, `dive.mjs`, `waves.mjs`, `wave-pool.mjs`, `river-ride.mjs`.
   - No library does swimming, floating or breaking waves anyway.
3. **Comedy has to be tuned, not left to chance.** "70% of beginners on HIGH wipe out" and "down for 1.3 s" are designed
   beats with set odds and timings.
4. **Speed.** The simulation runs in Node without graphics, so bots play hundreds of shifts for `fun-report` and 87
   checks replay shifts.

**Where one would fit:** visual-only effects, such as ragdoll falls or flying deck chairs, the way "loose props" already
work. They can't touch the score or co-op.
