# No Running!: every Steamworks setting, with the exact value to type

`APP_ID` and `DEPOT_ID` are the numbers Steamworks gives you (SUBMIT.md, Part C). Menu paths are Valve's names for them.

## 1. Application and platforms (Steamworks > your app > Application > General Application Settings)

| Setting | Value | Note |
| --- | --- | --- |
| Application type | Game | Valve's checklist item "App Configuration" must match the store page's type |
| Application name | `No Running!` | the same everywhere |
| Supported operating systems | **Windows: ticked.** macOS: unticked. Linux / SteamOS: unticked | Valve tests every ticked system. macOS needs Apple notarisation you do not have; the Deck plays the Windows build through Proton |
| Steam Deck | do nothing | no compatibility claim; Valve may test it on its own later |

## 2. Installation (Application > Installation > General)

| Setting | Value |
| --- | --- |
| Install folder | `NoRunning` (no spaces, no punctuation) |
| Launch option 1: Executable | `NoRunning.exe` (it is at the root of the depot; no sub-folder) |
| Launch option 1: Arguments | empty |
| Launch option 1: Working directory | empty |
| Launch option 1: Operating system | Windows |
| Launch option 1: CPU architecture | 64-bit (or "All" if the form has no 64-bit choice) |
| Launch option 1: Launch type | Launch (Default) |
| Launch option 1: Description / Beta | empty |
| Other launch options | none (one only) |
| Third-party DRM, anti-cheat | none |
| **Redistributables** (Installation > Redistributables) | **tick "Visual C++ 2015-2022 x64"**. Without it the Steam connection silently fails on a clean machine, because steamworks.js's native file needs `VCRUNTIME140.dll`. Reviewers use wiped machines. Leave the 32-bit one, DirectX and .NET unticked. |
| EULA (Installation > EULA) | none |

## 3. Depots and packages (SteamPipe > Depots; Application > Associated Packages & DLC)

| Item | Value |
| --- | --- |
| Depot | one: `DEPOT_ID`, named "No Running! Windows"; OS Windows; architecture All; language [All Languages] |
| Store package ("No Running!" or "... Package") | must contain `DEPOT_ID` |
| **Developer Comp package** ("... Developer Comp") | must contain **the same** `DEPOT_ID`. Valve's checklist item "Store and Devcomp packages match" fails otherwise, and then Steam downloads nothing and the game does not launch |
| Any other package ("For Beta Testing", auto-grant, etc.) | add `DEPOT_ID` as well, or Steam warns that an OS depot is missing |
| Unused depots | none; every depot you make must be in a package (checklist: "All depots attached") |
| Build script | `desktop/steam/app_build.vdf` (made by `npm run steam:ids`); never upload `steam_appid.txt` or `tester.json` (the script already excludes them) |
| Branches | `default` (the build Valve reviews) and `reviewers` (password `BETA_PASSWORD`, the reviewers' variant with the DEV menu) |

After every change here click **Publish** (Steamworks > your app > Publish): "invalid app config" nearly always means unpublished changes.

## 4. Steam Cloud (Application > Cloud)

| Setting | Value |
| --- | --- |
| Enable cloud support for developers only | **UNTICKED** (ticked means players' saves never sync, and Valve checks) |
| Byte quota per user | `5242880` (5 MB; the save file is a few KB, a small quota only risks a silent failure) |
| Number of files allowed per user | `20` |
| Auto-Cloud: Root path | `WinAppDataRoaming` |
| Auto-Cloud: Subdirectory | `NoRunning/saves/{64BitSteamID}` (type it exactly like that, braces included: Steam puts each player's own number there) |
| Auto-Cloud: Pattern | `*.json` |
| Auto-Cloud: OS restriction | Cross-Platform (the default; Valve advises it even for one platform) |
| Shared Cloud App ID | `0` |

The game writes `%APPDATA%\NoRunning\saves\<your Steam number>\progress.json` (and `progress.previous.json`, the copy before the last write; both sync); graphics, volume and full-screen settings stay on the computer and do not sync, as Valve asks. Click
**Save**, then **Publish**. Before submitting the build, a team member must play the submitted build and write a save (Valve's rule).
When macOS or Linux ship, add their root rows from `desktop/README.md`.

## 5. Achievements (Stats & Achievements > Achievements > Edit > Add)

20 achievements. Each has a unique name, a description and two **256 x 256 JPG** pictures (earned, and the grey locked one). Placeholders hold up
review; the pictures are in `marketing/steam/store-assets/achievements/` as `ach_<API NAME>.jpg` and `ach_<API NAME>_locked.jpg`. Then open
**Publish** and publish: until then the game's unlock calls are ignored. "Hidden" ticked only for the one marked.

| API Name | Display Name | Description | Hidden | Earned picture | Locked picture |
| --- | --- | --- | --- | --- | --- |
| `FIRST_SHIFT` | Clocked in | Finish your first shift. | no | ach_FIRST_SHIFT.jpg | ach_FIRST_SHIFT_locked.jpg |
| `FIRST_STAR` | Rising star | Earn a star on a shift. | no | ach_FIRST_STAR.jpg | ach_FIRST_STAR_locked.jpg |
| `THREE_STARS` | Pool legend | Earn all three stars on one shift. | no | ach_THREE_STARS.jpg | ach_THREE_STARS_locked.jpg |
| `STREAK_TOP` | Unstoppable, mostly | Reach the UNSTOPPABLE streak in a shift: twelve good things in a row. | no | ach_STREAK_TOP.jpg | ach_STREAK_TOP_locked.jpg |
| `FLAWLESS_SHIFT` | Nothing to report | Earn three stars in a shift with no accident in the water and nobody lost. | no | ach_FLAWLESS_SHIFT.jpg | ach_FLAWLESS_SHIFT_locked.jpg |
| `FIRST_DATE` | Pier pressure | Fill the Date Fund in week one and take Marina for ice cream on the pier. | no | ach_FIRST_DATE.jpg | ach_FIRST_DATE_locked.jpg |
| `OCEAN_FUND` | Beach bound | Win the season finale at the Grand Gala Arena and take Marina on the ocean trip. | yes | ach_OCEAN_FUND.jpg | ach_OCEAN_FUND_locked.jpg |
| `DELUXE_DATE` | Money to burn | Take Marina on a deluxe date. | no | ach_DELUXE_DATE.jpg | ach_DELUXE_DATE_locked.jpg |
| `STAR_COLLECTOR` | Constellation | Earn thirty stars in all. | no | ach_STAR_COLLECTOR.jpg | ach_STAR_COLLECTOR_locked.jpg |
| `POOL_CRAWL` | Pool crawl | Earn a star at ten different pools. | no | ach_POOL_CRAWL.jpg | ach_POOL_CRAWL_locked.jpg |
| `GOLD_STANDARD` | Gold standard | Earn three stars at five different pools. | no | ach_GOLD_STANDARD.jpg | ach_GOLD_STANDARD_locked.jpg |
| `RESCUE` | Lifeguard | Rescue a swimmer with a cramp. | no | ach_RESCUE.jpg | ach_RESCUE_locked.jpg |
| `CLEANUP` | Spotless | Clean up after an accident in the pool. | no | ach_CLEANUP.jpg | ach_CLEANUP_locked.jpg |
| `FISH_STOPPED` | Not on my watch | Stop the fish kid before he reaches the edge. | no | ach_FISH_STOPPED.jpg | ach_FISH_STOPPED_locked.jpg |
| `FISH_CAUGHT` | Gone fishing | Net the fish that got loose in the pool. | no | ach_FISH_CAUGHT.jpg | ach_FISH_CAUGHT_locked.jpg |
| `DOG_OUT` | Good dog | Lead the loose dog out of a door. | no | ach_DOG_OUT.jpg | ach_DOG_OUT_locked.jpg |
| `RED_CARD` | Red card | Red-card a cannonball man before he reaches the edge. | no | ach_RED_CARD.jpg | ach_RED_CARD_locked.jpg |
| `KAREN_CALMED` | Customer service | Calm Karen down. | no | ach_KAREN_CALMED.jpg | ach_KAREN_CALMED_locked.jpg |
| `BREAKER` | Lights on | Reset the breaker before the lights go out. | no | ach_BREAKER.jpg | ach_BREAKER_locked.jpg |
| `LOCAL_KNOWLEDGE` | Local knowledge | Solve a trouble only some pools have, such as a shark or a leak. | no | ach_LOCAL_KNOWLEDGE.jpg | ach_LOCAL_KNOWLEDGE_locked.jpg |

## 6. Store graphics and community icons (Store Presence > Graphical Assets)

| Asset | Size | Folder |
| --- | --- | --- |
| Header capsule | 920 x 430 | `marketing/steam/store-assets/` |
| Small capsule | 462 x 174 | same |
| Main capsule | 1232 x 706 | same |
| Vertical capsule | 748 x 896 | same |
| Page background (optional) | 1438 x 810 | same |
| Library capsule | 600 x 900 | same |
| Library header | 920 x 430 | same |
| Library hero | 3840 x 1240 | same |
| Library logo | 1280 wide or 720 tall, transparent PNG | same |
| Shortcut icon (Community) | 256 x 256 or 512 x 512 PNG | same |
| App icon (Community) | 184 x 184 JPG | same |
| Screenshots | at least 5 tagged gameplay, 1920 x 1080 | `marketing/steam/shots/gameplay/` |
| Trailer | 1920 x 1080 MP4, 30 or 60 fps, set the category to **Gameplay** and "Visible on Store" | `marketing/steam/trailer/` |

Every capsule: art and the name `No Running!` only (no quotes, awards, "wishlist now", or dates). The community icon pages show only when the page is Coming Soon.

## 7. Price (Application > Adjust pricing; Valve reviews it with the page)

Propose **$14.99** (US dollars); let Steam convert the other currencies with its suggested method, and do not leave a currency empty (that
country cannot buy). One line of reasoning: a first run to the ending is about an hour (an estimate: nobody has timed it) and the game then goes on without end, 15 pools and 31 perks, which sits at the upper end of small management games; a price can be cut after release, while a rise must wait thirty days. **Your decision.**
No launch discount until you are sure.

## 8. Release date shown to players (Store Presence > Edit Store Page > Basic Info > Release Date)

Pick "Coming soon" with a **month only** or "To be announced"; do not promise a day. Valve asks for the page to be public at least two weeks
before release, and the 21-day wait after the app fee. Never write the date in the description.
