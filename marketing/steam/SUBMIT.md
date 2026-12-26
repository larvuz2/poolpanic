# Getting No Running! through Steam: the whole road, in order

Written 24 December 2026 for someone who has never done this. One step a line; tick the box when it is done. Valve's own pages are the truth:
if a button is not where this says, trust the screen and Valve's page named in brackets.

**Before you start, three things that matter**

- **Have a trademark lawyer clear the name "No Running!" before step B17 (Mark as ready for review)**: US, EU and UK, classes 9 and 41 (games
  and entertainment). Valve locks the name once a page has been through review, so a conflict found later means a new app and a new $100
  fee. The search so far found no live mark (the only hit, "NO RUNNING, NO LIFE", is a cancelled clothing mark) and Steam search
  returns nothing, but a search is not clearance. The old name was dropped for exactly this reason.
- **A review round costs days or weeks.** Valve's documentation page still says 3 to 5 business days, but Valve's announcement of 3 November
  2026 says up to 12: plan for the longer. A build that fails Valve's automated tests waits longer. Everything below is arranged so the first round passes. Do not skip a step marked ⚠.
- Everything you paste is in **`marketing/steam/store/final/single/`** (the single-player set: the first submission). The `coop/` set is only
  for after your two-machine co-op test over Steam passes. Make `final/` with `node marketing/steam/store/build.mjs "No Running!"`.

## The words only you can fill in

| Placeholder | What it is | Where it appears |
| --- | --- | --- |
| `SUPPORT_EMAIL` | a mailbox you read (never put it in a file in the repository) | store page Support, notes to the reviewer |
| `DEVELOPER_NAME` | your legal name or company exactly as the Steamworks account shows it (the game's credits say Phatty Acid Generative Studios) | developer, publisher, legal line |
| `APP_ID` | the number Steamworks gives your game (Part C) | build scripts |
| `DEPOT_ID` | the number of the Windows depot (Part C) | build scripts, packages |
| `BETA_PASSWORD` | a password you make up for the reviewers' beta branch | the notes to the reviewer, the branch |
| `upload\UPLOAD.bat` | the double-click file inside each build zip | Part C |

---

## PART A: before anything (the slowest part: start today)

- [ ] **A1. Create your Steamworks account.** Go to `partner.steamgames.com`, sign in with the Steam account you will keep for ever, and follow "Join Steamworks" / Steam Direct. [Valve: Onboarding]
- [ ] **A2. Fill in who you are.** Your legal first and last name (no nicknames), or the company's legal name exactly as on your bank and tax papers. ⚠ A name that does not match the bank account is the commonest onboarding delay.
- [ ] **A3. Sign the digital agreements** (the Non-Disclosure Agreement and the Steam Distribution Agreement) in Steamworks.
- [ ] **A4. Bank details.** Account number, routing number (or your country's equivalent), the bank's address. The account holder name must match A2.
- [ ] **A5. Tax form.** A US person fills a W-9; elsewhere a W-8BEN. Valve says the tax check can take up to 30 days. Keep the information handy.
- [ ] **A6. Identity check.** Upload what Steamworks asks for. Valve says bank, tax and identity together take 15 to 30 days, and its 30 November post says onboarding is slower than normal.
- [ ] **A7. Pay the $100 app fee** (Steam Direct; it comes back once the game has earned $1,000). Use any card or method Steam offers (not Steam wallet funds). ⚠ **The 21-day clock starts on the day you pay.** You cannot release before it ends, so pay as early as Steamworks allows: you can pay while paperwork is still being checked.
- [ ] **A8. Wait for the email** that says you can create the app. While waiting, do A9.
- [ ] **A9. Look at what is ready.** Every picture, clip and text is made: `marketing/steam/store-assets/`, `marketing/steam/shots/gameplay/`, `marketing/steam/clips/`, `marketing/steam/store/final/single/`, and the trailer (`no-running-gameplay-trailer.mp4`, sent to you as a file because it is too big for the repository). The Windows build is made and tested by the GitHub workflow "Steam build (Windows)"; until it knows your two numbers its zips say `NOT-FOR-UPLOAD` (C2). Watch the trailer with sound and look at every picture now, while there is time to change one.
- [ ] **A10. Decide the business questions** (they are yours): the price (`store/final/single/steamworks-settings.md` proposes $14.99), single-player first, and the release date (Part F).
- [ ] **A11. Keep the paper trail.** Save the written terms and invoices of Meshy, Seed3D (ByteDance, used through fal), Tripo, the image tools and ElevenLabs showing that your plan allows commercial use. Valve's agreement says you promise nothing in the game infringes. ⚠ A free tier often does not allow commercial use.
- [ ] **A12. Clear the name** with a trademark lawyer **before B17 (Mark as ready for review)**, not only before B19: Valve locks the name once a page has been through review (see the top).

**How long Part A takes:** 15 to 30 days for the paperwork, in parallel with the 21 days after the fee. Plan about a month before you can do Part B for real.

---

## PART B: the store page, then send it to review

Everything is in Steamworks, in your app: **Store Presence > Edit Store Page** (Valve: Store Page).

- [ ] **B1. Create the app.** On the Steamworks home page: **Create new app...** (it appears once the fee is paid). Name it `No Running!`. You get the **APP_ID**: write it down. Open your app's page ("landing page"): its right-hand side shows the two checklists, Store Presence and Game Build.
- [ ] **B2. Basic Info.** Type what `store/final/single/basic-info.md` says: name, developer, publisher, legal line, support email, the language row (English interface only), genres. ⚠ The English name must be exactly `No Running!`, everywhere.
- [ ] **B3. Supported features.** Tick only: Single-player, Steam Achievements, Steam Cloud. ⚠ Leave controller support, captions, and everything else empty: Valve tests every ticked feature against the build.
- [ ] **B3b. Controller Support wizard.** Basic Info > Controller Support: run the wizard and answer that there is **no controller support** (keyboard and mouse only). Do not tick Steam Input. ⚠ It is a required checklist item; the checklist will not complete without it.
- [ ] **B4. Supported systems.** Tick Windows only (Application > General Application Settings).
- [ ] **B5. Tags.** Basic Info > Tags > Tag Wizard. Add the words from `tags.txt` in that order, then **Publish** the tags (a separate publish button).
- [ ] **B6. Description tab.** Paste `short.txt` into the Short description. Paste `about.bbcode` into About This Game (BBCode mode). For the Awards and Reviews boxes leave empty.
- [ ] **B7. About-section clips.** Valve's page "Store Page Extra Asset Management" says you can upload images and videos as PNG, JPG, GIF, WEBP, MP4 and WEBM, that animations show only in About This Game and announcements, that each animated asset is at most 12 seconds, and that 1170 px wide is best. The description page adds: each image under 5 MB, and all screenshots and clips together under 15 MB. Valve's pages do not give the tag the editor writes into the text, so do it this way: (1) upload the seven MP4s (`hero`, `shift`, `incidents`, `venues`, `shark-leak`, `dive`, `marina`, 1170 x 488, under 12 MB together) as extra assets in the store page editor, each as its own group; (2) paste `about.bbcode`: the seven places marked `[img]{STEAM_APP_IMAGE}/extras/clip-NAME.mp4[/img]` show as broken pictures at first; (3) at each one, put the cursor there, insert the uploaded clip of that name with the editor's own insert button, and delete the marker line; (4) press **Preview**: seven moving clips, no broken square, no marker left. The GIF versions (780 x 325, seven under 14 MB together; `about.gif.bbcode`) are only for the case that the editor refuses an MP4. ⚠ Do not upload any clip that is not one of these seven.
- [ ] **B8. System requirements.** Type the Minimum and Recommended columns from `requirements.md` into the Windows tab. Leave Network empty.
- [ ] **B9. Graphical assets** (Store Presence > Graphical Assets). Upload from `marketing/steam/store-assets/`: header 920 x 430, small 462 x 174, main 1232 x 706, vertical 748 x 896, the page background 1438 x 810 (optional; Steam puts it behind the page), library capsule 600 x 900, library header 920 x 430, library hero 3840 x 1240, library logo (transparent PNG), the shortcut icon (256 or 512 PNG) and the app icon (184 x 184 JPG). ⚠ Each shows only the art and the name `No Running!`. Anything else (quotes, "wishlist now", a date, a rating) is a bounce. Look at each at its smallest size: the name must still be readable.
- [ ] **B10. Library logo placement.** In the library assets page use the placement tool to see the logo laid over the hero; fix it if the name is covered.
- [ ] **B11. Screenshots.** Upload at least **five** from `marketing/steam/shots/gameplay/` (1920 x 1080), and tag every one **Gameplay** and **all ages**. ⚠ Only real play: no concept art, no pre-rendered still, no duplicates, none blank. Upload the ten files in number order, `01` first: the first five (the everyday view first) are the ones Steam shows across the store.
- [ ] **B12. Trailer.** Store Page Admin > **Trailers**: upload `no-running-gameplay-trailer.mp4` (55 seconds, 87 MB, sent to you as a file). ⚠ Set its category to **Gameplay**, wait until Steam finishes processing it, then set it **Visible on Store**. Put it first. If Steam asks for a still picture, `trailer/trailer-poster-1920x1080.jpg`. It is already encoded the way Valve asks (1920 x 1080, 60 fps, H.264 at 12 Mbps, AAC at 48 kHz: a wrong sample rate is the commonest processing failure). If you ever change it: real gameplay first, no co-op, no price or date, no other platform's name, no old name, no end card naming other stores.
- [ ] **B13. Content survey.** Store Presence > Content Survey & Age Ratings. Follow `content-survey.md` question by question, tick **only** "General Mature Content" and paste the description (leave frequent violence or gore, nudity or sexual content and Adult Only unticked), and fill the AI section from `ai-disclosure.md` (pre-generated: yes; live-generated: no). ⚠ An empty or inaccurate survey is a bounce; the AI section must be filled.
- [ ] **B14. Release date.** Basic Info > Release date: choose a month or "to be announced", never a day you cannot keep (Part F).
- [ ] **B15. Price.** On your app's landing page click **Adjust pricing**; propose the price you decided, in all currencies (do not leave one empty). Publish it when Valve approves it.
- [ ] **B16. Check the page like a stranger.** Open the page preview. Is the name the same in the title, the capsules, the text, the screenshots? Does any text say a date, a price, "coming soon", a link, another game? Does it say 15 pools everywhere? Is nothing about co-op there (single-player set)?
- [ ] **B17. Publish your changes** (Steamworks > your app > Publish). Then on the landing page click **Mark as ready for review** for the Store Presence checklist. ⚠ Valve reviews the page before the build; submit it at least 7 business days before you want it live; the review takes up to about 12 business days now.
- [ ] **B18. Wait for the email.** If Valve asks for changes, make exactly those, publish, and mark ready again.
- [ ] **B19. When the page is approved and the name is cleared (A12), press the green Post as Coming Soon button.** ⚠ Do not wait for the build: this is the moment wishlists start, and the two-week clock (E2) starts here too. The name is already locked by the review (B17), so A12 had to be done before it.

---

## PART C: the build

- [ ] **C1. Create the depot.** Steamworks > your app > SteamPipe > Depots: a depot is usually made for you; open it, rename it "No Running! Windows" (OS Windows). You get the **DEPOT_ID**.
- [ ] **C2. Give the two numbers to the build.** You run no commands. On GitHub open the repository > **Actions** > **Steam build (Windows)** > **Run workflow**. Type the app id (`APP_ID`) into "Steam app id" and the depot id (`DEPOT_ID`) into "Windows depot id"; leave the third tick box (upload) off; press the green button. (Or send the two numbers to the assistant in chat.) ⚠ If the ids are missing the zips' names end in `-NOT-FOR-UPLOAD` and have no upload file: that means the numbers were not typed.
- [ ] **C3. Installation settings.** Application > Installation > General: install folder, launch option (the executable), and the **redistributable** from `steamworks-settings.md`. ⚠ **Tick Visual C++ 2015-2022 x64.** Without it the Steam connection silently fails on a clean machine, which is exactly the machine Valve tests on.
- [ ] **C4. Packages.** Application > Associated Packages & DLC: open the store package AND the **Developer Comp** package and add `DEPOT_ID` to both (and to any other package listed). ⚠ If the two differ, Valve's check fails, and Steam downloads nothing for the reviewer.
- [ ] **C5. Steam Cloud.** Application > Cloud: quota, files, the Auto-Cloud row (subdirectory `NoRunning/saves/{64BitSteamID}`, typed exactly so), and **untick "Enable cloud support for developers only"**, from `steamworks-settings.md`. Save, then Publish.
- [ ] **C6. Achievements.** Stats & Achievements > Achievements: add the 20 rows from the table in `steamworks-settings.md`, each with both pictures from `marketing/steam/store-assets/achievements/`. Publish. ⚠ Until you publish, the game's unlock calls are ignored; a placeholder icon holds up review.
- [ ] **C7. Create the two branches.** SteamPipe > Builds > **Create new app branch**: name `reviewers` with the password `BETA_PASSWORD`. (`default` already exists.)
- [ ] **C8. Download the zips.** About 20 minutes later open the finished run's page on GitHub (you must be signed in) and, under **Artifacts**, download `Steam-release-windows` and `Steam-REVIEW-windows`. Unzip each into its own folder on the Windows PC, straight under `C:\`, for example `C:\SteamUpload\release` and `C:\SteamUpload\review`. ⚠ Valve's uploader refuses a path with accented letters, so not on the Desktop of an account named José or Zoë. Each has two folders side by side: `content` (the game) and `upload`.
- [ ] **C9. Upload the release build.** In the release folder, double-click **`upload\UPLOAD.bat`** (Windows may warn about a downloaded .bat: choose More info, then Run anyway). It fetches Valve's steamcmd itself and asks for the account name; steamcmd then asks for the password and the Steam Guard code. Use a separate build account with only the "Edit App Metadata" and "Publish App Changes To Steam" permissions, or your own for now. `UPLOAD-PREVIEW.bat` is a dry run that uploads nothing. It never sets a build live; it prints the links to click next. [Valve: Uploading to Steam]
- [ ] **C10. Upload the reviewers' variant.** The same, from the `Steam-REVIEW-windows` folder (it has the DEV menu). It goes to the `reviewers` branch only.
- [ ] **C11. Set the build live.** Steamworks > SteamPipe > **Builds**: next to the release build choose **Set build live for branch... default**, then **Preview Change**, then **Set Build Live Now**. For the variant choose `reviewers`. ⚠ Upload never sets `default` live by itself, and a build not live on `default` is the commonest "Steam downloads nothing" failure.
- [ ] **C12. Publish.** Steamworks > your app > **Publish** > review the list > **Publish to Steam**. ⚠ An "invalid app config" error means something here is unpublished.
- [ ] **C13. Install it from Steam, on a clean machine** (a PC or a new Windows user that never ran the game; ideally a PC with no Visual C++ installed). Steam > Library > the game appears in your Library because you own the Developer Comp. Click **Install** and then the green **Play**.
- [ ] **C14. Play five minutes from the Play button.** ⚠ Valve counts this: five minutes within the last 7 days (any account counts), launched with Play, not by double-clicking the exe. Play the first shift to the end.
- [ ] **C15. Check Steam is connected, then unlock an achievement.** Open Settings in the game: it shows "Steam: connected as <your name>". If it says "Steam: not connected", the Visual C++ box (C3) is unticked or Steam was not running; the reason is in `%APPDATA%\NoRunning\logs\steam.txt`. Finish the first shift: "Clocked in" should pop up and show on your Steam profile. If nothing pops up: the Steam connection failed (the redistributable, C3) or the achievements are unpublished (C6).
- [ ] **C16. Write a cloud save.** Play until the game has saved (finish a shift; the file appears in `%APPDATA%\NoRunning\saves\<your Steam number>\`), quit with the in-game menu, and check Steam > Library > right-click the game > Properties > General shows Steam Cloud as synced. Then install on a **second PC (or a second Windows user)**, press Play and confirm the progress arrived and Properties > General shows "synced": Valve checks that saves sync between two computers. Valve also requires a team member to have written a save from the submitted build.
- [ ] **C17. Check quit and screens.** Esc > Quit to desktop, and QUIT on the main menu: the game closes without a crash. Try full screen (F11).
- [ ] **C18. Check the reviewers' branch.** Properties > Game Versions & Betas > enter `BETA_PASSWORD` > pick `reviewers`. The main menu should have a DEV item. Switch back to `default`: the DEV item must be gone. ⚠ A DEV item in the default build is a "looks unfinished" bounce.

---

## PART D: send the build to review

- [ ] **D1. Fill the notes.** On the landing page, Game Build checklist > **Mark as ready for review**: paste `reviewer-notes.txt` into the notes field, with `BETA_PASSWORD` and `SUPPORT_EMAIL` typed in.
- [ ] **D2. Walk the Game Build checklist.** Every item should be ticked: platform support matches, pricing, trailer, app configuration, depot, build live on default, played five minutes, install directory, redistributables, depot languages, packages match, achievements, Cloud, **the Controller Support wizard (B3b)**. [Valve: Review process]
- [ ] **D3. Mark as ready for review.** ⚠ The store page must have been submitted first; submit the build only after the page was sent (B17).
- [ ] **D4. Wait, and answer any question the same day.** If the review says "game failed to launch", first retry C13 on a clean machine, and check C3, C4, C11.

---

## PART E: Coming Soon and the release button

- [ ] **E1. Coming Soon is already up (B19).** Keep posting to it (announcements, the trailer) while the build review runs.
- [ ] **E2. Keep it Coming Soon for at least two weeks.** Valve will not let a new game release sooner; the weeks count from B19.
- [ ] **E3. Check both ticks.** Page approved, build approved, 21 days since the fee, two weeks since Coming Soon.
- [ ] **E4. Release.** On the day you choose, press **Release App** (it appears at the top of the landing page), then **Publish Now** and **Release Now**. The game does not release by itself.
- [ ] **E5. After release.** Watch the first reviews and the crash reports; keep the previous build handy so you can roll back (set the older build live on `default`).

---

## PART F: Steam Next Fest, June 2027, and what it does to your date

Valve's June 2027 edition runs **14 to 21 June 2027** (14 June at 10:00 a.m. Pacific). The February edition was cancelled.

- **Registration closes 25 April 2027** (11:59 p.m. Pacific). Your store page must be public (Coming Soon, step E1) and you need a **playable demo**; the demo is its own entry made from your app (Valve: Demos). Valve asks for the demo and page in review by 10 May for Press Preview and 24 May at the latest.
- **A game can join Next Fest only once, ever**, and it must **not be released before the festival ends** (the festival's rule: released any time after 21 June 2027).
- So there are two honest choices, and the date follows from the choice:
  1. **Use the festival:** register by 25 April, build a demo (a first week of the run is the plan in `marketing/steam/README.md`), keep the game unreleased until after 21 June 2027, release in the summer or autumn.
  2. **Skip it:** release as soon as the clocks allow (the later of: 21 days after the fee, two weeks after Coming Soon, both reviews passed). That may be February or March 2027 if every review passes the first time. You then give up the festival for good.
- Either way, **submit the page and the build now**: an approved page and build cost nothing and give a free choice later. Say the month only on the store page (B14).

---

## The ten steps where people fail (check these twice)

1. **A7** The 21-day clock: pay the fee as early as you can.
2. **C3** The Visual C++ x64 redistributable ticked.
3. **C4** The Developer Comp package holds the same depot as the store package.
4. **C11** The build is set live on `default`, and the changes are published (C12).
5. **C14** Five minutes of play launched with the Play button, not the exe.
6. **C5 and C16** Cloud: "developers only" unticked, a save written from this build.
7. **C6** The 20 achievements have real icons and are published; one unlocks in the build.
8. **B11 and B12** Five real gameplay screenshots tagged Gameplay; a trailer categorised Gameplay and Visible on Store.
9. **B2, B9** The same name, `No Running!`, everywhere, and nothing but art and the name on the capsules.
10. **B13** The content survey and the AI section complete and honest.
