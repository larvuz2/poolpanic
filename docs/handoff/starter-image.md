# A starter image for making web games (30 November 2026)

The creator asked what a pre-built environment should hold for anyone creating online games, on computers spawned on
demand without GPUs. The recommendation:
- One default stack.
- The command-line tools to make assets on a machine with no GPU.
- Ready starter templates, the biggest head start.

## 1. Base system
- **Ubuntu 24.04**, Node LTS, Python 3 with `uv`, git and **git-lfs**.
- **Software graphics, essential without a GPU:**
  - Xvfb (a virtual screen).
  - Mesa llvmpipe/lavapipe and Chromium's SwiftShader.

## 2. The game stack (npm packages cached in the image)
| Need | Package |
| --- | --- |
| 3D | three.js + add-ons (GLTFLoader, DRACO/KTX2/Meshopt decoders, EffectComposer) |
| Physics | Rapier (`@dimforge/rapier3d-compat`, and 2D), with its deterministic build for online games |
| Look | postprocessing (pmndrs), three-mesh-bvh |
| Animation | three's AnimationMixer, GSAP or tween.js |
| Sound | Howler.js |
| Debug | lil-gui or Tweakpane, stats-gl |
| Build | Vite + TypeScript, ESLint, Prettier |
| Tests | Vitest, Playwright + Chromium (so the agent can play and screenshot the game) |
| 2D option | Phaser |
| React option | @react-three/fiber + drei |

**The lighting setup is a template, not a package:**
- A sun, a sky and an HDRI environment.
- AgX or ACES tone mapping and tuned shadows.
- A Blender script that bakes light into the models.

## 3. Online play
| Need | Package |
| --- | --- |
| Rooms and game server (default) | Colyseus |
| Lower-level options | `ws`, geckos.io |
| Steam | steamworks.js |
| Desktop app | Electron + electron-builder (+ Wine to build Windows installers on Linux) |

## 4. Asset pipeline
- Blender, pre-installed and running headless.
- gltf-transform CLI and gltfpack.
- KTX-Software / basisu.
- ffmpeg, ImageMagick, sharp, Pillow + numpy + scipy.

## 5. Free content in the image (CC0 / OFL only)
- Poly Haven: HDRIs and textures.
- Kenney: props and UI.
- Quaternius: rigged characters with clips.
- Google Fonts.

Leave out Mixamo: its terms don't allow redistributing it.

## 6. AI services: keys, not installs
Meshy and Tripo (3D), fal (images), ElevenLabs (sound), as MCP servers or CLIs. Each user brings their own key through
secrets.

## 7. Templates and agent skills
- **Starter projects:**
  - "3D game": three.js + Rapier + Vite, the lighting rig, a character controller, gamepad input, saves.
  - "2D game": Phaser.
  - "Multiplayer": a Colyseus room with client prediction.
  - "Steam desktop": the Electron wrapper.
- **Agent skills:** headless Blender, run-and-screenshot, model optimising, plus a CLAUDE.md template.
- **CI templates:** GitHub Actions desktop builds and a web deploy.

## Leave out
Unity and Unreal, anything that needs a GPU, and non-redistributable assets.

## Size and variants
- **Full:** about 3–4 GB.
- **Slim** (web only): about 1.5 GB.
- An optional Godot 4 variant.

Pin each package's current version when building it. This list was written from knowledge that stops in mid-2026.
