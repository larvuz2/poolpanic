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

> Everything players see and hear in the game was made before release; nothing is generated while the game is played. We used AI tools to
> make: the 3D models of the characters and props (the models are then rigged and animated with our own scripts); pictures, textures,
> posters, interface stickers, story illustrations and the logo art (image models, always working from our own character designs as
> references); and the menu music and the sound effects. The coaches never speak: their efforts are non-verbal sound effects, each checked for
> stray words. The music during a shift is synthesised by the game's own code, not AI. Store page art was made the same way, and the
> screenshots and trailer are captured from the game itself. A person directed all of it, chose what shipped and checked every piece in the
> game; nothing went in unreviewed. The game's code was written with an AI coding assistant, which Valve's text treats as an efficiency
> tool. The in-game credits name the tools.

(About 1,100 characters. If the form has a smaller box, cut from the middle but keep the first sentence and the "No live generation" answer.)

## What stands behind each claim (so you can answer a follow-up)

| Claim | Where it is true |
| --- | --- |
| 3D models made with AI tools | Meshy (image to 3D) for characters and props, Tripo for some venue props; the rigs and clips are Blender scripts (`tools/blender/`) |
| Pictures, textures, stickers, stills, logo art | GPT Image and Nano Banana, from the game's own characters as references (`tools/hud/stickers.mjs`, `tools/venues/*`) |
| Lettering on signs | drawn by scripts, not the image models (`tools/venues/*/signs.py`) |
| Menu music, sound effects, efforts | ElevenLabs Music and Sound Effects; efforts checked with a speech-to-text tool |
| Shift music | synthesised in `dist/music.mjs` |
| No live generation | no network call for content at runtime |

## What only you can do

Valve's agreement says you promise the content is not infringing. Before the page goes public, **keep the written terms and invoices of
Meshy, Tripo, the image models and ElevenLabs showing that the plan you used allows commercial use** (`desktop/steam/checklist.md`, section A).
A free tier often does not. This kit does not claim a licence the files cannot show.
