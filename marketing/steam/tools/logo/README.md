# The logo: NO RUNNING!

Vector art, built by code, so it can be re-made at any size and nothing depends on an installed font.

- `make.py` is the one command: `/usr/bin/python3 marketing/steam/tools/logo/make.py` (needs `fonttools`, Pillow, Playwright's Chromium via `npm root -g`).
- `build_logo.py` draws it: Bowlby One (SIL OFL 1.1, `brand/fonts/`) turned to outlines, each letter its own sticker (white keyline, navy outline and
  extrusion, yellow face with a highlight and a shade cut out of the face by masks), the pool sign with Coach Waters running, and the water splashes.
  The tuning numbers sit at the top. `render.cjs` draws an SVG to a PNG; `sheet.py` makes the comparison sheet.
- Version A (the main one, `logo-no-running.svg`): the O of NO is the pool sign. Version B (`-b`): a normal O, the sign is the dot of the "!".
- Outputs in `brand/`: the two SVGs, `logo-master.png` and `logo-no-running-b.png` (4096 wide, transparent, tight), `logo.webp`;
  and the game's `dist/assets/brand/logo.webp` (640 wide).
