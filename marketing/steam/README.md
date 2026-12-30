# The Steam page kit (4 November 2026; the submission kit added 24 December 2026)

Everything for the Steam store page of **No Running!** (Pool Panic until 24 December 2026), ready to upload once the Steamworks account and app
exist. **Start with the submission kit** (24 December 2026), which is the whole road and everything it pastes from; the rest of this folder is the
earlier work (4 November), kept because its pictures and tools are still used.

## The submission kit (24 December 2026)

| Where | What |
| --- | --- |
| `SUBMIT.md` | **The whole road through Steamworks, step by step, for the creator**: the account and the app fee, the store page, the build, the review, Coming Soon, the release, and Steam Next Fest (part F). The first submission is Windows only and single player only |
| `desk/` | A page made from all of it (`node marketing/steam/desk/build.mjs`), to keep open beside Steamworks: every step with its tick box, every text to copy, every picture to save, the trailer to watch |
| `store/` | The store texts: edit `store/src`, build with `node marketing/steam/store/build.mjs "No Running!" --exe NoRunning.exe --save NoRunning`, paste from `store/final/single` (`store/final/coop` only after the two-machine co-op test passes) |
| `store-assets/` | Every capsule, library picture and icon at Valve's sizes, and the 20 achievement icon pairs (`achievements/`); `tools/build_store_assets.py` makes them |
| `shots/gameplay/` | Ten real-play screenshots in upload order (and `spares/`) |
| `clips/` | The clips for the description: the seven `SUBMIT.md` (B7) names |
| `trailer/` | The gameplay trailer, 55 s, 1080p60 (its README says what is in it and how to make it again). The films are 40 to 90 MB, so git leaves them out: they are handed over as files |
| `tools/capture/`, `tools/trailer/`, `tools/logo/`, `.github/workflows/film.yml` | How real play is filmed, how the trailer is made, the logo (its README), and the workflow that films on GitHub's machines |

## The earlier kit (4 November 2026)

Five capsule proposals, nineteen staged screenshots, ten ultra-wide clips for the About section, three posters of the whole cast, the short and
long descriptions, tags, a brand book and a launch plan. `index.html` is its review page, **replaced by `SUBMIT.md` and `desk/`** (it still opens in a
browser: every picture, clip and text of the earlier kit in one place). The capsule proposals, the posters and the staged screenshots below are earlier
work, not what is submitted.

## What is here (the earlier kit)

| Folder | What | Steam's spec |
| --- | --- | --- |
| `caps/` | Five capsule proposals, each as `-main` (1232×706), `-header` (920×430), `-small` (462×174), and the small one at 184×69 and 120×45 to judge legibility | Store Presence > Graphical Assets; only art, the title and an official subtitle on a capsule |
| `shots/gameplay/` | **The store's gameplay screenshots (24 December 2026): ten real-play frames and their spares, 1920×1080 JPG, made by the capture rig (`tools/capture/`), not staged**: a bot plays a real shift, the real page plays it again with the game's own camera and HUD. These are the ones to tag as gameplay | 16:9, ≥ 1920×1080, real play |
| `shots/` (the numbered ones) | Nineteen staged screenshots (`01`–`21`, numbered as they were made, no `08` or `12`; the order to upload is below), 1920×1080, no interface | 16:9, ≥ 1920×1080, gameplay only, at least 4 marked all ages (all are) |
| `clips/` | Ten About-section clips, 1170×260 (the dive 1170×300), as GIF and MP4 | ≤ 5 MB each, ≤ 15 MB for the page, ≤ 12 s; GIFs become looping video |
| `posters/` | Three posters of the whole cast (the party at the Grand Gala Arena, the chaos at the Harbourside, both at once at Splash Park), each as `-hero` and `-group` (1920×1080) and `-portrait` (1440×1800, 4:5 for social posts); the cast stacked on a gradient in three options (`stack-1` the bleachers, `stack-2` the pyramid, `stack-3a`/`3b` the two through GPT Image 2.5; `-clean` without the comic marks); `marina-design.jpg` | Marketing, not the screenshot slots (Steam wants gameplay there) |
| `store/` | `short.txt` (three short descriptions, ≤ 300 characters), `about.bbcode` (the About section, ready to paste), `tags.txt` (20 tags) | |
| `brand/` | The logo as the game ships it, and two alternate-name logos in its style (`alt-coach-waters.png`, `alt-pool-patrol.png`), references only: the game is now No Running! (24 December 2026), its logo `logo-no-running.svg` and `logo-master.png` | |
| `tools/capture/` | **The capture rig** (real play filmed): `bot-run.mjs`, `scan.mjs`, `film.cjs`, `render-set.mjs`, `store-queue.json` (the ten screenshots), `store-clips-final.json` (the clips' shots, cut by `tools/trailer/clips.py`); README.md there | |
| `tools/` | How every picture was made, to make more: `photo.cjs` (stage a moment in the real game and photograph it, or film it frame by frame), `shots/*.json` and `gifs/*.json` (one file a moment), `mk.sh` (frames to GIF/MP4/WEBM), `compose.py` + `concepts.json` (capsule art + the real logo at Steam's sizes), `queue.sh` (two renders at a time), `poster/` (the cast posters: `make.py`, `poster-lib.js`, Marina's model) | |

## The picks

- **Capsule: 1, Panic Face** (Coach Waters' panicked face, the dog, Carl and the fish kid behind him). 2, Cannonball! is the runner-up. 4, Date
  Night tells the story (good for the library hero or a seasonal capsule); 5, Co-op Crew suits a co-op push (Next Fest, a co-op update).
- **Short description: A** ("You are Coach Waters, the only lifeguard at 14 ridiculous pools…", 258 characters).
- **Screenshot order (files):** 01 Carl's cannonball, 13 three coaches closing in on the dog, 06 the cruise ship's rogue swell, 11 the whole
  cast in a row (the first four show on hover across the store), then 15 the coach chasing the dog, 16 the rescue dive with the life ring,
  17 a poo clearing the pool, 21 the VIPs at the Grand Gala Arena, 20 three coaches on one massage, 18 the Lazy River jammed, 14 three
  coaches on the rolling deck, 03 Karen, 05 the rooftop selfie, 07 the monster wave, 10 three coaches sprinting, 19 the monkey in the hot
  spring, 09 the diver off the 6 m board, 04 the Gala's power cut, 02 the dog with the fins.
- **Clip order in the About section:** hero (Carl), shift, lineup, incidents (the dog), panic, co-op, venues (the cruise ship), dive, Marina,
  VIPs (at the Grand Gala Arena).
- **Upload the MP4s, not the GIFs:** each GIF is under 5 MB, but the ten come to 34 MB together, over the page's 15 MB; the ten MP4s are 13 MB.

## How the pictures were made

Every screenshot and clip is the real game (`dist/`) in Chromium, software-rendered under Xvfb: `photo.cjs` starts a free-play shift, runs a
shot's `setup` (spawn swimmers, trigger an incident), fast-forwards the simulation until its `until` is true, freezes it, places the people
and the camera by hand (`after`, `cameras`), hides the interface and the coach's rings, and photographs. The lineups (`tools/lib.js`, pasted into a shot's `after`) clear the deck, stand the cast in a row and pin each one's animation to a clip of its own. A clip (`gif`) installs Playwright's
clock before the page loads, pauses it, and steps it `step` ms a frame, so every frame is the same slice of game time however slow the
renderer is. The capsule art is GPT Image 2.5 (fal, `openai/gpt-image-2.5/flare/edit`) with the game's own character pictures as references
(Coach Waters, Carl, Karen, the dog, Marina, Coaches Rivers and Storm); `compose.py` lays the real logo on top. Nothing was checked on a
real Steam page, and the colours were judged on this machine's screen only.

To make another: serve the game (`npm start`, port 8000), then from this folder `POOL_URL=http://localhost:8000 node tools/photo.cjs
tools/shots/s01.json` (under `xvfb-run -a` on a machine without a screen; the paths in a shot's `out` are relative to where it runs).

## The posters

Every character's real model in one picture, staged in the game like the screenshots (`tools/poster/`): `poster-lib.js`
loads each character's file straight into a venue (the game's people and coaches cleared), stands it at its place in
`SPOT` (`make.py`: local x to the camera's right, z toward it, the same in every poster), freezes it in one frame of a
clip (a clip may come from another file, since every biped shares Coach Waters' skeleton: the coaches dance with a
swimmer's moves) and sets a coach's face to one of the game's expressions (`CoachFace`). The pool's starting blocks
are part of each venue's merged model, so a clipping box cuts them away (`CUT`, the venue's meshes only) and a patch
of the floor's own colour covers where they stood. Three casts in `make.py`: `HAPPY`, `CHAOS` and `MIXED`. To make
one again, from `tools/` with the game served: `python3 poster/make.py gala-party` (or `harbour-chaos`,
`splash-mixed`, and `-p` for the portrait), then `POOL_URL=http://localhost:8000 node photo.cjs
poster/shots/gala-party.json`. Each writes a picture per camera; the picks are camera 0 (group), 2 (hero) and the
portraits' 0, 1, 0.

**Stacked on a gradient** (`stack-a`, `stack-b` in `make.py`): no venue at all. `STUDIO` puts the cast and three
lights of its own (a hemisphere, a key with shadows, a fill and a rim) on layer 1, which is all the camera sees, and
paints a gradient behind them (vertical, or a glow from the middle: `bg`). Each character stands on its row's height
(`BLEACH`, `MOUND`: x, z and the row's height), a long lens stacking the rows. Karen's shout, Marco's anger mark and
Waters' sweat are drawn on top by `poster/overlay.cjs` (the heads' places from `poster/project.py`, which projects the
scene's points with the poster's camera), in Barlow Condensed 900, Panic Yellow and Lifeguard Navy. Option 3 is options
1 and 2 through GPT Image 2.5 (`openai/gpt-image-2.5/flare/edit`, `poster/refine-prompt.json`): the same picture, only
the textures and light refined in the same style; checked by eye that nobody moved and the coaches kept no mouths.

**Marina** had no model (she only appears in pictures, never on the deck): her design is GPT Image 2.5 from her story
picture and Coach Rivers' rest pose as references (`tools/poster/marina-design.png`, no mouth like the coaches), made
3D with Meshy 7 (`fal-ai/meshy/v7/image-to-3d`, T-pose, 14k triangles) and rigged like the coaches
(`game_export.py --height 1.66`, `rig_from_template.py`, `retarget_clips.py`, `ground_clips.py`):
`tools/poster/marina.glb`, served to the page by `photo.cjs`'s `routes`, kept out of `dist/`.

## The store pictures made from the game's own models (24 December 2026, no paid generation)

The name is **No Running!** (the game was renamed on 24 December; nothing here carries the old logo). The logo is one file,
`brand/logo-master.png` (and `brand/logo-tight.png` for the small capsule); every finished picture is made from it by one command:

    python3 marketing/steam/tools/build_store_assets.py [--logo PNG] [--tight PNG] [--sheet PATH]

It writes, into `store-assets/`, at Valve's exact sizes: `capsule_header_920x430.png`, `capsule_small_462x174.png`,
`capsule_main_1232x706.png`, `capsule_vertical_748x896.png`, `library_capsule_600x900.png`, `library_header_920x430.png`,
`library_logo_1280.png` (transparent), `library_hero_3840x1240.png/.jpg` (no logo: Steam lays it), `page_background_1438x810.jpg`
and `contact_sheet.jpg` (every picture, and the capsules at the sizes lists show them). It checks every size, file type and
transparency and exits non-zero if one is wrong. The wide capsules are laid out by a search: the lettering is made as large as it can
be (header 47%, main 48% of the width, vertical and library 80%) with the logo's whole rectangle clear of every face in `PROTECT`
(key-art pixels); if Carl is in the way he is cut out of the art's sky and set under the name (header). The art layers are
`caps/art/c1-panic.jpg` (wide), `c1-vertical-clean.png` and `c1-library-clean.png` (portrait, from the key art itself by
`tools/portrait_art.py`: the frame recomposed, the street lamp painted out, the sky extended up for the logo; Carl cut out for the
library capsule), the hero render and, for the page background, a blurred, navy-tinted copy of the hero.

- **Achievement icons** (20, `store-assets/achievements/ach_<API>.jpg` and `_locked.jpg`, 256 px): `tools/poster/studio.cjs` runs the
  game in a headless Chromium with a studio of its own (`tools/poster/icons-lib.js`: the game's carried props, characters and toy
  shapes built in three.js, one three-point light, soft shadow), photographs each subject twice on white and on black (an exact
  transparency), and `tools/build_achievements.py` lays it on a sunburst ground, one colour per kind (progress gold, rescues teal,
  trouble red, pools blue), with a navy outline, and greys the locked one. Judged at 64 and 32 px on `reports/achievements-sheet.jpg`.
- **The game's icon** (`desktop/build/icon.png`, `store-assets/shortcut_icon_512.png`, `shortcut_icon.ico`, `app_icon_184.jpg`):
  Coach Waters' panicked face (the studio's `WATERS_FACE`) on splash cyan with a navy edge, `tools/build_app_icon.py`.
- **The library hero**: staged in Splash Park at golden hour like the posters (same studio tool and `poster-lib.js`): `tools/poster/hero_wide.py`
  writes the job (the cast in three planes: Waters freaking out at the pool's edge, Carl falling at him, Karen pointing at Carl, the dog
  running at the camera, a coach slipping, the wheelchair lady; the venue's sign atlas and floor paint swapped for blanks through
  `studio.cjs`'s `swap`), `studio.cjs` renders it at 3840x1240, and `tools/finish_hero.py` paints the three door/name plates out of the
  wall (3D text in the venue model) and grades the lower left calmer for Steam's logo. No words anywhere. (An earlier all-toy set,
  `tools/poster/hero-lib.js`, was dropped: it read a class below the posters.)

To render again (the intermediate renders are not kept in the repository): serve `dist/` (`cd dist && python3 -m http.server 8231`),
write a job file (`{size, matte, libs, items}`, see the header of `tools/poster/studio.cjs`), then
`NODE_PATH=$(npm root -g) node tools/poster/studio.cjs job.json`; point `STORE_WORK` at the folder holding `ach/<API>.white.png` and `.black.png`, each turned into `<API>.png` by an
alpha-from-white-and-black merge (alpha = 1 - mean(white - black), colour = black / alpha), and `face.png`, for the build scripts. Software drawing: about 2.5 minutes to start and 6 to 40 s a picture.
Pieces that would gain from a paid image pass: the hero (a studio set, not a painted scene), the achievement icons' fine detail
(Karen, the dog, the shark fin), and the portrait capsules' extended sky.

## The brand book (short)

- **Logo:** `brand/logo.webp` as it is (640 wide; `logo-no-running.svg` and `logo-master.png`, 4096 wide, are the masters, from `tools/logo/`). Clear space of an "O" all
  round; over sky, water or the deep-pool navy; never stretched, recoloured or set over a face.
- **Colour:** Panic Yellow `#fdd106`, Lifeguard Navy `#022763`, Splash Cyan `#19b1f8`, Sunburn `#b54c05`, Cap Red `#c62828` (sampled from the
  logo and Coach Waters); the game's interface tokens Deep Pool `#092b38`, Ink `#103b48`, Lane Teal `#15717b`, Mint `#a9e6db`, Cream
  `#fff4cf`, Alert `#ff5a3c`; Pool Water `#3fc6d8`.
- **Type:** Barlow Condensed 800 in capitals for headlines, DM Sans for text (both bundled with the game).
- **Voice:** deadpan about the chaos, warm about Coach Waters and Marina, specific (185 metres, lane three), short sentences, British spelling.
  The coaches never speak, in the game or in the marketing.
- **Pictures:** one joke a screenshot, the "uh-oh" second; clips 1170×260, 4–7 s, looping, no text baked in; key art in one colour family with
  the red cap as the hot spot, our characters only, room left for the logo.

## The plan (proposed on 4 November; the dates are the creator's, and Valve's Next Fest dates changed)

Valve cancelled the February 2027 Next Fest; the June one (14 to 21 June 2027, registration closes 25 April) is the one below, and the creator has not
yet chosen between waiting for it and releasing earlier (`SUBMIT.md`, part F). Valve's announcement of 3 November 2026: a review takes up to 12
business days; a release comes 21 days after the app fee is paid and at least two weeks after Coming Soon.

1. **November 2026:** the Steamworks account and app fee, the app id; this kit uploaded; the Coming Soon page submitted (English and Simplified
   Chinese store text). Wishlists start the day it is public.
2. **December – March:** two vertical clips a week from the incidents (TikTok, Shorts, Reels); the trailer; third-party festivals that fit;
   creators who play Overcooked, PlateUp! and Two Point (Keymailer). Target 5,000 wishlists by March.
3. **By 25 April 2027:** register for the June Next Fest (one per game, ever); trailer for Valve's video by 3 May; demo in review by 10 May.
4. **Late May:** the public demo (one week of the run with co-op), about three weeks before the fest.
5. **14–21 June 2027:** Steam Next Fest. Target 15,000 wishlists by its end.
6. **September 2027:** launch at $14.99 with 15% off for the first week. Target 25,000 wishlists on the day (first-month sales now run
   about 0.22 a wishlist).

What only the creator can do: the Steamworks account and fee, the app id, the price and date, written proof that every AI tool used allows
commercial use (Meshy, Tripo, fal's models, ElevenLabs), and the AI disclosure in the content survey.

The research behind all this (Steam's documentation and the pages of fifteen comparable games, read on 4 November 2026) is summarised in
`index.html`'s last section.

## Real-play screenshots and clips (24 December 2026)

Valve compares the page's gameplay screenshots with the build and rejects staged stills tagged as gameplay. The nineteen numbered pictures in
`shots/` were staged on 4 November (camera and people placed by hand, interface hidden); the game has a new HUD since (stickers, the
logo top left), carried items, new pools and incidents. **They stay on the site as marketing, never tagged as gameplay.** The gameplay set is
`shots/gameplay/` (`01`–`10` in the page's order, and `spares/`), made by `tools/capture/` (README there): a bot plays a real free-play shift
(Expert, mid-shift, the water kept clear as an attentive player does), the page plays the same shift again frame by frame with the game's own camera
(the player's zoom, or the Coach Cam, a mode of the game) and its HUD, and the picked frame is the picture. Order (26 December 2026, the new look): 01 the Jumping Pool's dive show, 02 the Aqua Disco, 03 the hot springs and a
monkey, 04 Cannonball Carl taking off at the Sunset Lagoon (Coach Cam), 05 the Rooftop Pool, 06 the leak (the pallets and the leaking tank), 07 Karen in
your face (Coach Cam), 08 the shark at Sharkfin Beach (Coach Cam), 09 the Wave Pool, 10 the Kids Pool.
To make the set again after the game or its name changes: `tools/capture/store-queue.json`, one job a picture, here
(`node tools/trailer/film-job.mjs tools/capture/store-queue.json f-dive <dir>`, about 3 minutes each in software, three at once) or on the runners
(`film-remote.sh "<note>" tools/capture/store-queue.json`, then `tools/capture/fetch-artifacts.sh <run id> <dir>`). Drawn last on 30 December 2026.
The About clips are cut by `tools/trailer/clips.py` from ranges of real play (`tools/capture/store-clips-final.json`, named in `clips-chunkmap.json`); Marina's clip is the story's own
pictures, as before. The 15 pool pictures of the day's screen: `store-pools-queue.json`, then `crop-pool.py`.

**The older staged pictures** (all of them show the right characters and venues, none can be tagged as gameplay: low cameras, no HUD, people
placed): `03` (Karen at the Aquatic Centre), `05` (rooftop selfie), `06` (cruise ship), `07` (monster wave), `09` (the dive), `18` (Lazy River),
`19` (hot spring), `20` (massage), `21` (Gala) are still true to what the game shows, as art; `01`, `02`, `13`, `15`, `16`, `17` show the coach
carrying or chasing with the old pose (items now go over his head) and the old Community Pool light; `04` (Gala power cut), `10`, `11`, `14` pre-date
the venues' later dressing (judged from a contact sheet only). Captions and the clips may call them "art", never "screenshots".
