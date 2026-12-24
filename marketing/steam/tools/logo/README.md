# The logo: NO RUNNING!

Vector art, built by code, so it can be re-made at any size and nothing depends on an installed font.

- `make.py` is the one command: `/usr/bin/python3 marketing/steam/tools/logo/make.py` (needs `fonttools`, Pillow, Playwright's Chromium via `npm root -g`).
- `build_logo.py` draws it: Bowlby One (SIL OFL 1.1, `brand/fonts/`) turned to outlines, each letter its own sticker (white keyline, navy outline and
  extrusion, yellow face with a highlight and a shade cut out of the face by masks), the pool sign with Coach Waters running, and the water splashes.
  The tuning numbers sit at the top. `render.cjs` draws an SVG to a PNG; `sheet.py` makes the comparison sheet.
- The O of NO is the pool sign (the creator's choice; the version with a normal O was dropped). `RING` and `SLASH` in `build_logo.py` set the sign's red.
- Outputs in `brand/`: `logo-no-running.svg`, `logo-master.png` (4096 wide, transparent, tight), `logo-tight.svg/.png` (no splashes, for small capsules), `logo.webp`;
  and the game's `dist/assets/brand/logo.webp` (640 wide).

## The idle animation (main menu) and the trailer's film

- `pieces.py` cuts the same artwork into 44 layers (splash crowns and drops, one white keyline and one body per letter, the sign in four:
  base, whistle, runner, ring and slash) as small webp files in `dist/assets/brand/logo-idle/` (64 KB) and the geometry in
  `dist/logo-idle-pieces.mjs`. Laid back in order they are the still logo. Run it after `make.py` whenever the logo changes.
- `dist/logo-idle.mjs` lays them over the still logo in the menu's brand block and `style.css` ("The idle logo") moves them with
  `transform` and `opacity` only; Reduce motion (`html.no-motion`) keeps the still. `logo-idle-check.mjs` pins it.
- `film.py` (after `pieces.py --video`) films the loop (12 s, seamless) and the intro (1.5 s one-shot) as WebM with alpha, 1920 wide,
  60 fps, into `marketing/steam/trailer/logo/`, using the same CSS, one frame at a time (`film.html`, `film.cjs`).
