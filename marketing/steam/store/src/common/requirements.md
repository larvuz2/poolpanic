# {NAME}: system requirements (Store Presence > Edit Store Page > Basic Info > System Requirements, Windows tab)

Valve requires a minimum for every ticked system; the recommended column is optional. Type the right-hand column. The **Basis** column is for
you: **measured** means a number the game's checks or package gave; **estimate** means careful reasoning, not a test. **The frame rate has
never been measured on a weak machine** (`desktop/steam/checklist.md`, section E), so the minimum is a promise to test: play a busy shift
(the Cruise Ship or the Rooftop at a hard level) on the weakest PC you can find, on Low and on Auto, before the page goes public, and raise any
number that did not hold.

## Minimum

| Field | Type this | Basis |
| --- | --- | --- |
| OS | Windows 10 (64-bit) | Electron 44 and its Chromium need Windows 10 or later, 64-bit (Valve's own docs say Steam supports Windows 7+, but Chromium dropped 7 and 8): estimate from Electron's published support |
| Processor | Intel Core i3-6100 or AMD Ryzen 3 1200 | estimate (a dual-core 3.7 GHz and a quad-core class that runs Chromium and a three.js scene) |
| Memory | 8 GB RAM | estimate (a memory-flat shift was seen in Electron here, but no number was taken; one tab-sized Chromium plus venue models loaded on play) |
| Graphics | A graphics card that supports DirectX 11 and WebGL 2, such as NVIDIA GeForce GTX 650 or Intel UHD Graphics 620 (use the Low or Auto graphics setting) | estimate; the five graphics settings exist (`dist/gfx.mjs`, Settings: Auto, Low, Medium, Standard, High, Ultra) but their frame rates are not measured |
| DirectX | Version 11 | estimate (Chromium draws through ANGLE on Direct3D 11) |
| Storage | 1 GB available space | measured size, rounded up: Electron about 290 MB plus the game's `dist` 185 MB is about 475 MB on disk; replace with the zip's real size from the build report |
| Sound card | leave empty | |
@single | Network | leave empty | |
@coop | Network | Broadband Internet connection | |
| Additional notes | Keyboard and mouse. Integrated graphics runs best on the Low or Auto graphics setting. | |

## Recommended

| Field | Type this | Basis |
| --- | --- | --- |
| OS | Windows 10 or 11 (64-bit) | estimate |
| Processor | Intel Core i5-8400 or AMD Ryzen 5 2600 | estimate |
| Memory | 16 GB RAM | estimate |
| Graphics | NVIDIA GeForce GTX 1050 Ti or AMD Radeon RX 560 (4 GB) or better | estimate |
| DirectX | Version 11 | estimate |
| Storage | 1 GB available space | as above |
| Additional notes | Keyboard and mouse. The High and Ultra graphics settings want a recent dedicated graphics card. | |

@coop Network: "Broadband Internet connection" in both columns, and in Additional notes add "Online co-op needs Steam and a Steam friend."

Tell the creator's testers to write the real numbers over these if they find a card that does better or worse; Valve compares requirements
with the build only loosely, but players refund games that do not run.
