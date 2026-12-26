# The road to a Steam release

No Running!'s goal (Pool Panic until 24 December 2026) is a release on Steam, single player first. **The road itself, step by step, is
`marketing/steam/SUBMIT.md`** (written 24 December 2026; `marketing/steam/desk/` is a page made from all of it, to keep open beside Steamworks).
This file keeps what that one does not have: where the game stands, what the game still needs (section D) and the last pass (section E).
Sizes and rules below are Valve's as of writing: Steamworks' own pages (and https://partner.steamgames.com/doc/store/releasing) are the truth, so
check a number there before you make art for it.

## Where the game stands

| Stage | What it is | State |
| --- | --- | --- |
| **1. The game** | Systems, mechanics, characters, incidents, the loop that makes people play "one more shift" | **Now.** This is where the time goes: it has to work perfectly before anything is polished |
| **2. Steam readiness** | The desktop app, Steam calls, achievements, cloud saves, controller support, settings, a build pipeline | Started: the app, the bridge, 20 achievements, cloud-ready saves, SteamPipe scripts, bundled fonts. Left: controller, key rebinding, Deck, localisation. The Steam build for Windows is made and tested by `.github/workflows/steam-build.yml` |
| **3. Look** | Lighting, textures, the art pass ("pimping out") | Last, on purpose: nothing here should change how it plays |
| **4. Launch** | Store page, wishlists, demo, review, release | The store page can start long before stage 3 |

## A. Things only you can do (no code can do these)

1. **Steamworks account.** https://partner.steamgames.com/ . A person or a company; Valve checks identity, a bank account and tax forms (a W-9 in the
   US, a W-8BEN elsewhere). Allow a week or two: it is the slowest step, so start it now.
2. **Pay the app fee: $100 per app** ("Steam Direct"). It comes back once the game has earned $1,000.
3. **Create the app** in Steamworks. That gives the **app id** (put it in `desktop/steam.config.json`, and set `restartIfNeeded` to true) and the
   **depot ids** (one per system: Windows, Linux, macOS; put them in `desktop/steam/app_build.vdf`).
4. **Decide the name and the price.** The name is **No Running!** (24 December 2026; Pool Panic was a live US trademark): have a trademark
   lawyer clear it before the page goes to review (`SUBMIT.md`, the top and A12). Games of this size usually cost a few dollars up to about
   fifteen (`SUBMIT.md` proposes $14.99); it is easy to change before and after release.
5. **Rights to your own art.** Valve asks, and a publisher or a platform will too:
   - Steam makes you **disclose AI-generated content** in the store page's content survey: the Meshy, Seed3D and Tripo models, the Nano Banana and
     GPT Image pictures, the ElevenLabs music and sounds, the promo art. Say so honestly; it does not stop a release, hiding it can.
   - Check in writing that the plans you used (Meshy, Seed3D, Tripo, fal.ai, the image models, ElevenLabs for the menu's music and the buttons'
     sounds) allow **commercial use with no attribution**. A free tier often does not. Keep the invoices and the licence pages with the
     project.
   - The fonts (Barlow Condensed, DM Sans: SIL Open Font License) and three.js (MIT) are fine to ship; their licences are in `dist/assets/`.

## B. The store page (start it early: wishlists are the biggest thing a launch has)

**Ready to upload (24 December 2026): `marketing/steam/`** has the store texts (`store/`), every capsule, library picture and icon at Valve's
sizes (`store-assets/`), ten real-play screenshots (`shots/gameplay/`), the About section's clips, the trailer, a brand book and a plan;
`SUBMIT.md` says where each goes. (The four-November capsule proposals, posters and staged screenshots are earlier work.)

A page can be public as **Coming soon** for months before the game is done; people wishlist it, and Steam tells them at release. The page must be
live at least two weeks before release, and Valve reviews it first (Valve's announcement of 3 November 2026: up to 12 business days; and a release
comes no sooner than 21 days after the app fee is paid).

- **Capsule art** (Steamworks > Store Presence > Graphical Assets): header 920 x 430, small 462 x 174, main 1232 x 706, vertical 748 x 896, library
  capsule 600 x 900, library hero 3840 x 1240, library logo (transparent PNG), plus a page background if you like.
- **At least five screenshots** at 1920 x 1080 from the real game (nothing mocked up), and a **trailer** (the incidents are the hook: a fish
  kid dumping a fish, Carl's cannonball, Karen, a blackout, in the first ten seconds).
- Short description (300 characters), long description, tags (management, comedy, casual, 3D, family-friendly...), languages, system requirements.
- The **content survey** (age ratings), the **AI disclosure**, and the price.
- A **demo** is its own free app in Steamworks and the best tool for wishlists: levels 1 to 5 would do. Steam Next Fest puts
  demos in front of a lot of people: the February 2027 one was cancelled by Valve; the next is **14 to 21 June 2027** (registration closes
  25 April 2027; a game joins once, and only while unreleased). The creator has not chosen between waiting for it and releasing earlier
  (`SUBMIT.md`, part F).

## C. Builds

1. `desktop/README.md` : `npm run pack:win` (on Windows), `pack:mac`, `pack:linux`; upload with SteamCMD (`app_build.vdf`). **The first submission is
   Windows only and single player only**: `.github/workflows/steam-build.yml` makes the release build and the reviewers' variant and tests them.
2. Put the build on a private branch (`beta`), install it from your own library, and play it through on each system.
3. **Steam Cloud** settings (a table in `desktop/README.md`) and the **achievements** (`desktop/steam/achievements.md`, with 256 x 256 pictures).
4. Submit the build for **review** (Valve checks it starts and matches the page): up to 12 business days. A release needs the page approved, the build approved,
   and a date at least two weeks away from when the page went public.

## D. What the game itself still needs for a paid release (Stage 2)

Roughly in the order that costs a player the most if it is missing:

| Need | Why | State |
| --- | --- | --- |
| A game that does not crash, ever | Reviews decide the launch; the crash log and the hunt exist for this | The crash log is in; the iPad crash is not understood; the desktop app is Chromium, which has not shown it |
| **Controller support** (and the Steam Deck) | Many players use a pad; "Deck Verified" needs it, text readable at 1280 x 800, and a Steam Input layout | Not started: keyboard and touch only. Steam Input can map a pad to the keys meanwhile |
| A **settings screen**: volume (music and effects apart), graphics (shadows, antialiasing, resolution scale), full screen, key rebinding | Every PC player looks for one | In since 20 October 2026: master, music and effects volumes, brightness, film grain, graphics quality, reduce motion, full screen, Coach Cam mouse. Left: **key rebinding** |
| **Quit** in the main menu, and the pause menu | A window needs one | In both (QUIT shows in the desktop app only) |
| More **achievements**, and a list of them in the game | They keep people playing | 20 are in |
| **Saves** that cannot be lost | Players are furious about lost progress | Saved to a file, backed up (`progress.previous.json`); Auto-Cloud settings are in `desktop/README.md` |
| Accessibility: colour-blind safe tags, text size, reduced motion | Valve and players ask; reduced motion is in | Partly |
| **Localisation** | The first translations (French, German, Spanish, Portuguese, Chinese, Russian) buy a lot of sales | Not started; all text is in a few modules |
| Real **icon**, window title art, a proper **logo** | Valve and players see them first | **Done** (24 December 2026): the icon (`desktop/build/icon.png`, `marketing/steam/store-assets/`) and the new logo |
| **Dev mode off** by default | Dev mode (Settings, Developer) opens every pool and difficulty in FREE PLAY for testing; a player must earn them | **Done by channel** (24 December 2026): the Steam build (`context: "steam"`) has no dev mode at all, whatever a save or an address says (`dist/channel.mjs`); tester builds and the web keep `DEV_DEFAULT = true` for the creator's tests |

## E. The last pass before Release

Compared on 21 October 2026 with the Steam launch and release checklists of *Claude Code Game Studios* (an MIT-licensed template for Godot,
Unity and Unreal projects), keeping only what applies to a single-player game in an Electron window. Most of their list is already above;
these are the items it had and this file did not. Tick them on the release candidate, the build that goes to review.

**The build**

- [x] **Dev mode off**: the Steam release is a channel with no dev mode, no DEV item, no Developer section, no Look tuner (`dist/channel.mjs`; `steam-build-check.mjs`; a pack of the release was started here and its menu and Settings looked at). Still to see on the real install: FREE PLAY with 3 pools.
- [x] **No tester leftovers**: checked by `npm run steam:verify` on every pack (no `tester.json`, no `steam_appid.txt`, no secrets, no GitHub or
  Netlify address in reach, no `.pdb` or source maps), and by the game: no 🐞, no *Send report*, no link to GitHub, no address switches.
- [ ] **The Visual C++ Redistributable ticked** in Steamworks > Installation > Redistributables ("Visual C++ 2015-2022 x64"): the Steam module
  imports `VCRUNTIME140.dll`, which a clean Windows machine lacks (the verifier names it as an ACTION row). Without it Steam silently does not work.
- [ ] **Played from Steam's Play button for five minutes** from a beta branch, within seven days of submitting (Valve's checklist now asks).
  Settings shows *Steam: connected as …*.
- [ ] **A version number** in the build (`dist/version.mjs` names the commit) and the same commit **tagged in git** (`v1.0.0`; the build's stamp and the exe's version say 1.0.0 already), so a
  crash report or a review can be traced to the exact code.
- [ ] **Installs clean from a fresh account**: on a machine (or a new user account) that never ran the game, install from the beta branch
  and play the first shift. A test on the machine that built it can hide a missing file behind old saves.
- [ ] **A long session**: play a whole week, six shifts and the Sunday, in one sitting, and watch memory in the system's monitor stay flat
  (one shift's did in Electron during the crash hunt; do it again on the release build, on Windows).
- [ ] **No network needed**: unplug, start the game, play a shift (the rule in CLAUDE.md: nothing may need the network once the files
  are in).
- [ ] **Steam not running**: start the game without Steam open; with `restartIfNeeded` set to true in `desktop/steam.config.json`
  (section A, step 3) it should hand itself to Steam.
- [ ] **Sleep and switching away**: put the computer to sleep mid-shift and wake it, and Alt-Tab away; check the shift pauses (or is
  safe to come back to) and the music returns.
- [ ] **Saves in every state**: quit mid-shift, mid-week and on the Sunday, start again, and the run is where it was; Cloud on two machines
  if you have them.

**The machine it runs on**

- [ ] **Minimum and recommended specs measured, not guessed**: play a busy shift (the Cruise Ship or the Rooftop at a hard level) on the
  oldest and weakest machine you can find, on Low and on Auto, and write the store page's specs from what held 60 fps (and what held
  30). The quality tiers are in `dist/gfx.mjs`.
- [ ] **Screens**: 1280 x 720, 1920 x 1080, 2560 x 1440, 4K and an ultrawide; windowed and full screen; the HUD readable and nothing cut
  off, and the window's size and full screen remembered.
- [ ] **Co-op over two machines on Steam** (needed before co-op is offered; the first submission is single player only): the host and a guest
  play a shift (`desktop/README.md`, "Try co-op over Steam"), and the `coop/` store texts are used only after it passes.
- [ ] **The settings saved and restored** after a restart (volumes, graphics, full screen, reduce motion).

**The words and the first ten minutes**

- [ ] **Every line of text proofread** once, in the game (Help, the cards, Marina's texts, the incidents, the results, the credits).
- [ ] **The tutorial played by someone who has never seen the game**, watched without a word of help.
- [ ] **The credits complete**: every tool and licence used (section A), every person.

**Support and the day itself**

- [ ] **A support address** for the store page (Steamworks asks for one), and a pinned post in the game's Steam discussions: how to
  report a bug, the known issues.
- [ ] **A privacy line** if anything is ever collected: the Steam build collects nothing today, so the store page can say so; a crash
  report sent by hand (as the tester builds do) would need a privacy policy first.
- [ ] **Keys for press and streamers** (Steamworks gives review keys) sent a week or two before the date.
- [ ] **A hotfix rehearsed**: change one line, pack, upload with SteamCMD and set the build live on a test branch, timing it; and know how
  to **roll back** (in Steamworks, set the previous build live on the default branch).
- [ ] **Release notes** for the launch build posted as a Steam event, and the first patch's notes ready to write.

## F. Launch

- Release date set in Steamworks; **launch discount** and the price; announce to the wishlists.
- Watch the first reviews and the crash reports (`crashlog` in the game's own log; Steam also shows crashes by version).
- Plan a **first patch** in the first week: there will be one.

## Money, honestly

Valve keeps 30 % of every sale (less above $10 million). A first indie game on Steam sells modestly unless wishlists are high before launch: tens
of thousands of wishlists is a strong launch, a few thousand is normal. That is why the store page, the trailer and a demo come early, and why
the game loop (stage 1) matters more than the lighting (stage 3): people who play one shift and want another are the ones who tell their friends.
