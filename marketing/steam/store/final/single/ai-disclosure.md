# No Running!: the AI disclosure (Content Survey, section 3)

Valve's text (the Content Survey page): **Pre-Generated** is any content that ships with the game and is consumed by players that was made
with the help of AI tools during development (art, sound, narrative, localisation). **Live-Generated** is content created while the game runs
(it needs a description of guardrails). **Efficiency tools, such as code assistants, are not the focus of the section.** Valve evaluates AI
output like any other content: it must not be illegal or infringing, and it must match the marketing.

| Question | Answer |
| --- | --- |
| Does the game use pre-generated AI content? | **Yes** |
| Does the game use live-generated AI content? | **No.** Nothing is generated while the game runs; the game makes no AI call at runtime. |

## The description to paste (pre-generated)

> Everything made with AI tools was made before release; the game generates nothing with AI while it is played. We used AI tools to make:
> the 3D models of the characters and props (then rigged and animated with scripts); pictures, textures, posters, interface stickers and
> story illustrations (image models, working from our own character designs as references); and the menu music and the sound effects. The
> in-game writing (jokes, incident and card text, Marina's messages, achievement names) and the store page texts were drafted with an AI
> assistant under the developer's direction, and the characters' rigs and animations were scripted with it. The coaches never speak: their
> efforts are non-verbal sound effects. The music during a shift is played by the game's own code, not made with AI. Store page art was made
> the same way as the game's pictures; the screenshots and the trailer are captured from the game itself. The logo is drawn as vector art,
> not by an image model. The game's code was written with an AI coding assistant, which Valve's text treats as an efficiency tool. The
> in-game credits name the tools.

(About 1,150 characters. If the form has a smaller box, cut from the end but keep the first four sentences.)

## What stands behind each claim (so you can answer a follow-up)

| Claim | Where it is true |
| --- | --- |
| 3D models made with AI tools | Meshy (image to 3D) for the characters and what the coach carries, Seed3D (ByteDance) for the pools' shared equipment and furniture (`tools/art/things/`), Tripo for some venue props; the rigs and clips are Blender scripts (`tools/blender/`) |
| Pictures, textures, stickers, stills (not the logo: it is vector art) | GPT Image and Nano Banana, from the game's own characters as references (`tools/hud/stickers.mjs`, `tools/venues/*`, `tools/art/`); some props repainted with Meshy |
| Lettering on signs | drawn by scripts, not the image models (`tools/venues/*/signs.py`) |
| Menu music, sound effects, efforts | ElevenLabs Music and Sound Effects; efforts checked with a speech-to-text tool |
| Writing: in-game text, Marina's messages, achievements, store texts | drafted with an AI assistant under the developer's direction (the credits name it) |
| Rigs and animations | scripted with an AI assistant (`tools/blender/`) |
| Shift music | synthesised in `dist/music.mjs` |
| No live generation | no network call for content at runtime |

## What only you can do

Valve's agreement says you promise the content is not infringing. Before the page goes public, **keep the written terms and invoices of
Meshy, Seed3D, Tripo, the image models, ElevenLabs and fal (which most of them were used through) showing that the plan you used allows commercial use** (`desktop/steam/checklist.md`, section A).
A free tier often does not. This kit does not claim a licence the files cannot show.
