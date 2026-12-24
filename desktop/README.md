# No Running! for Steam: the desktop app

The game (`../dist`) in a window of its own, with Steam when the Steam client is running. It is the same game: nothing in the
simulation or the scenes knows about it. What the desktop app adds is a window that works like a game's (full screen on F11, a quit
button, remembered size and place), the game served from files on the player's disk (no network, no browser quirks: it is
Chromium inside), the player's progress copied to a plain file that Steam Cloud can sync, and the Steam calls (the overlay,
achievements, rich presence). With no Steam it plays exactly the same, so the same build also serves an itch.io page or a friend.

## Test it on your Mac or Windows PC

Steam players run this app, not a web page, so this is how the game is tested. Two routes.

### 1. Download a test build (nothing to install)

Every push that changes the game or the app makes a **test build** for Windows, macOS (Apple chip and Intel) and Linux, and puts them on one
page that is replaced each time:

**https://github.com/larvuz2/poolpanic/releases/tag/desktop-latest**

| You have | Download | Then |
| --- | --- | --- |
| Windows | `PoolPanic-windows-x64.zip` | Unzip it (right-click, Extract All) and open `NoRunning.exe` in the folder. Windows asks once ("Windows protected your PC"): **More info**, then **Run anyway**. |
| A Mac with an Apple chip (2020 or later) | `PoolPanic-mac-apple-silicon.zip` | Needs macOS 13 or newer. Unzip, move **NoRunning** to Applications, open it. macOS says it cannot check the app: **System Settings, Privacy & Security, Open Anyway** (if that does not show, in Terminal: `xattr -dr com.apple.quarantine /Applications/NoRunning.app`, then open it again). |
| An older Mac with an Intel chip | `PoolPanic-mac-intel.zip` | The same. |
| Linux, or a Steam Deck | `PoolPanic-linux-x64.zip` | Unzip, and in the folder run `./NoRunning --no-sandbox`. |

The builds are not signed (there is no Apple or Microsoft certificate yet), which is why each system asks once. The release's notes name the
commit the build was made from, and the game's own reports name it too. A newer push replaces the page, so download again to test the newest.

A test build is **not the Steam build**: it starts in **playtest mode** (the 🐞 button flags a problem, and the panel shows the **device code** to
read out once), and as you play the game posts its log to the report service, as a web playtest does, so the developer can read what happened
and what came before a crash. The Steam build has no `tester.json` (the file that makes a test build) and never sends anything.

### Try co-op over Steam (PLAY WITH FRIENDS, two machines)

Online co-op (the main README, "Online co-op") goes over Steam, so it needs **two Steam accounts on two machines** (a free account is
enough; the app still uses Valve's test app 480, which every account has). On the Mac and the Windows PC:

1. Install Steam on both, and sign in with a **different account on each**. Make the two accounts **Steam friends**.
2. Download and unzip the test build on both (above), and **start Steam first**, then the game (a test build started outside Steam
   still finds the running Steam client).
3. On one machine: **PLAY WITH FRIENDS**, **Host a shift**, then **＋ Invite a friend**: Steam's overlay opens, pick the other account.
   (Shift+Tab also opens the overlay.)
4. On the other: accept the invite in Steam (or right-click the host in the friends list, **Join Game**). The game opens the host's
   lobby: pick a coach with ◀ ▶ (six to choose from: Waters, Brooks, Rivers, Storm, Fontaine, Marsh; the host can change theirs too), then
   **READY**.
5. The host picks a pool and a difficulty and presses **Start the shift**. Play it through, then **Back to the crew** for another.

Worth trying: both coaches doing the same job (one fetches fins while the other mops), one machine leaving mid-shift and coming back
(PLAY WITH FRIENDS, then join again: the coach waits), and the Coach Cam on the guest. Ask for both device codes (the 🐞 panel) after:
both logs say what each machine saw, and a line `out of step with the host` would be a bug to fix.

Without Steam the same lobby can be tried in **two windows of one browser** (dev mode on, `npm start`, open the game twice: host in one,
join in the other), which is how it was tested here; Electron's single window cannot do that.

### On an iPad: stream it from the Mac with Steam Link

There is no No Running! app for an iPad (an Electron app runs on Windows, macOS and Linux only), and the game is tested as the desktop app, not
in Safari. An iPad plays it by **streaming the Mac's app** with Valve's free **Steam Link** app, which is also how a Steam player would play it
on a tablet:

1. On the Mac: install Steam (https://store.steampowered.com/about), sign in (a free account is enough), and install the test build above.
2. In Steam on the Mac: **Games** menu, **Add a Non-Steam Game to My Library…**, **Browse…**, pick `/Applications/NoRunning.app`, then
   **Add Selected Programs**. No Running! is now in the Steam library.
3. On the iPad: install **Steam Link** from the App Store. With the iPad on the same Wi-Fi as the Mac (and Steam open on the Mac), open it,
   choose the Mac, and type the code it shows into Steam on the Mac.
4. On the iPad: **Start Playing**, then in the library **No Running!**, **Play**. The game runs on the Mac and its picture is streamed.
5. In the game: Help (**?**), **On-screen controls: On**. Steam Link sends a touch as a mouse click, so the walk pad and the Dash, Jump and
   Interact buttons only show when this is On (Auto shows them on touch screens only). A Bluetooth keyboard or a controller set up in
   Steam Link works too.

The crash reports come from the Mac's app, so they name the Mac, not the iPad. Not tried here: there is no Steam or iPad where the game is
developed.

### 2. Run it from the source (a terminal; set up once)

Needs Node 22 and git. Once: `git clone https://github.com/larvuz2/poolpanic`, then `cd poolpanic/desktop && npm install`. After that
`npm run start:tester` is the same as a download, from the files on your disk, and for a newer version `git pull` and `npm run start:tester`
again (`git checkout <branch>` first for a branch that is not `main`). `npm start` is the game with no playtest mode and no sending. On Windows
use PowerShell or Command Prompt; the commands are the same.

## Run it

Needs Node 22 or newer. Once:

```sh
cd desktop
npm install          # Electron, electron-builder and steamworks.js (about 250 MB, Electron's own download included)
```

Then, from `desktop/`:

| Command | What it does |
| --- | --- |
| `npm start` | Opens the game from `../dist` in a window (developer tools on: Ctrl+Shift+I; a folder `game/` left by a pack is used instead of `../dist`, and a Steam build's channel rules then apply) |
| `npm run start:tester` | The same as a test build: playtest mode on, and the game's log posted to the report service (`POOLPANIC_REPORTS=<address>` posts to a fake service of your own instead, for trying it) |
| `npm run start:software-gl` | The same with software drawing, for a machine with no graphics card (a server, a VM) |
| `POOLPANIC_QUERY="debug&dpr=1" npm start` | Adds an address query: the game's `?debug` hook, `?bisect`, any of its switches (`dist/tuning.mjs`) |
| `POOLPANIC_FULLSCREEN=1 npm start` | Starts full screen |
| `POOLPANIC_STEAM=0 npm start` | Leaves Steam out even if it is running |
| `POOLPANIC_DATA=/tmp/pp npm start` | Keeps the player's data (saves, window, Chromium's profile) in another folder: a fresh player |

F11 or Alt+Enter toggles full screen. Esc is the game's pause, which has a **Quit to desktop** button in the desktop app.

## Try the Steam side (before the game has an app of its own)

1. Start the Steam client and sign in.
2. `cd desktop && npm start`. The window title bar does not say so, but the terminal does: `[pool-panic] Steam is running: <your name>`.
   Shift+Tab should open the Steam overlay over the game.
3. `desktop/steam.config.json` holds `"appId": 480`, Valve's own test app (Spacewar), which every account has, so Steam accepts the game as
   running without any set-up. Achievements cannot be tried on it (they would have to exist in Spacewar): see `steam/achievements.md`.

No Steam? The terminal says `Steam did not start (...): playing without it` and everything else works.

## The Steam build (what goes to Valve)

Three kinds of build come out of this folder, and only the first two are Steam's:

| Build | Made by | What is different |
| --- | --- | --- |
| **The release** (`context: "steam"`) | `npm run pack:win` | The player's game. Dev mode is off and cannot be turned on (a saved `settings.dev`, `?dev=1`, an environment variable: none of them count), no DEV item on the menu, no Developer section in Settings, no Look tuner (F9), no playtest mode or 🐞 button, no reports, no `?debug`, `?bisect`, `?trial`, `?unlockall`, `?story` (the address is emptied before anything reads it), no link to GitHub (the crash dialog comes only after a real crash, never because the game was stopped from Steam or the task manager, keeps *Copy report* and tells the player to ask in the Steam Discussions: `SUPPORT_LINE`, or the `"support"` words in `steam.config.json`), no `POOLPANIC_DEV`, `POOLPANIC_QUERY`, `POOLPANIC_REPORTS` or `POOLPANIC_STEAM_APPID`. PLAY WITH FRIENDS is hidden and invites are ignored until `steam.config.json` says `"coop": true` (`npm run steam:coop -- on`). |
| **The reviewers' variant** (`context: "steam-review"`) | `npm run pack:review:win` | The release with the **DEV menu on**, so a Valve reviewer can open any pool, challenge or incident in one click. Still no playtest, no reports, no tester.json, no Look tuner. For a password-protected beta branch (Valve's own suggestion in its review notes, "Help us skip ahead"). |
| **A tester build** (`context: "desktop-test"`) | `npm run pack:tester:win` (CI does it on every push) | As it always was: playtest mode, reports, dev mode on. Never uploaded. |

Everything is decided in one place, `dist/channel.mjs`, from the stamp `scripts/prepare-game.mjs` writes into the game's `version.mjs`; `main.cjs` reads the same stamp for its own switches. Tester builds and the web behave exactly as before (`DEV_DEFAULT` is still `true` for them).

**Making a build, step by step** (on the Windows PC, or let CI do it: see below):

1. `cd desktop` and, once, `npm ci`.
2. Once Steamworks has given the ids: `npm run steam:ids -- --app <app id> --win <Windows depot id>` (add `--linux <id>` and `--mac <id>` only when those systems are on the store page; `--support "words"` sets the crash dialog's support line). It fills `steam.config.json` (and sets `restartIfNeeded`) and writes `steam/app_build.vdf` (the release) and `steam/app_build_review.vdf` (the reviewers' variant).
3. `npm run pack:win` and `npm run pack:review:win`. Each prepares the game, packs a folder (`out/win-unpacked`, `out-review/win-unpacked`), and **checks it** with `scripts/verify-build.mjs` before saying it is done. **While the app id is 480 (Valve's test app) or an id is missing, a release pack refuses to run.** For a build of our own that will never go to Valve (tests, the smoke test) add `--not-for-upload` (`npm run pack:win -- --not-for-upload`): it says so in its stamp and goes to `out-NOT-FOR-UPLOAD/`, a folder `app_build.vdf` never reads.
4. `npm run steam:verify -- out/win-unpacked` prints the table again whenever you like (`--review` for the reviewers' variant). It exits non-zero on any failure. It checks: the stamp's channel, no `tester.json`, no `steam_appid.txt`, a real app id and depot, `restartIfNeeded`, the game's files complete and byte-identical to `dist/` (minus what is left out on purpose: `dist/hunt/` and `.md` working notes), no `.pdb` or source maps, no secrets, no address of GitHub or Netlify in reach of the player, the exe's name, version, description and icon, Electron's fuses (no run-as-node, no `NODE_OPTIONS`, no `--inspect`), `steam_api64.dll` and the native module, the sizes, and **what every `.exe`, `.dll` and `.node` imports** (read from the PE headers).
5. `npm run steam:upload-kit -- out/win-unpacked` (and `-- out-review/win-unpacked --review`) makes the folder to hand over: `content/` (what goes into the depot, the `.exe` at its root) and, beside it, `upload/` with **`UPLOAD.bat`** (double-click: it downloads Valve's own steamcmd if it is missing, asks for the Steam build account's name, lets steamcmd itself ask for the password and the Steam Guard code, uploads, and says what to click next in Steamworks) and `UPLOAD-PREVIEW.bat` (lists what would go and uploads nothing). It never sets a build live.

**The Visual C++ Redistributable** (the one thing that fails silently on Valve's clean machines): `steamworksjs.win32-x64-msvc.node` imports `VCRUNTIME140.dll`, which is not part of Windows. Electron itself needs nothing of the kind. In Steamworks, **Installation > Redistributables, tick "Visual C++ 2015-2022 x64"**, or the native Steam module cannot load, the wrapper plays on "without Steam" and nothing says so: no achievements, no overlay, no Cloud. The verifier prints this as an `ACTION` row and the app now leaves a trace of it: `logs/steam.txt` and `logs/main.log` in the data folder say `Steam: not connected (reason)`, and with Steam's own start (`SteamAppId` in the environment) a `WARNING` line; Settings shows **Steam: connected as <name>** or **Steam: not connected**, so a build can be checked in ten seconds.

**CI** (`.github/workflows/steam-build.yml`, a Windows runner): by hand (*Actions > Steam build (Windows) > Run workflow*, with the app id and the Windows depot id, or the repository variables `STEAM_APP_ID` and `STEAM_DEPOT_WINDOWS`) and on pushes that touch `desktop/**`. It packs the release and the reviewers' variant, runs the verifier, **starts the packed app** with software drawing and a fresh data folder (`scripts/smoke.mjs`: the main menu draws, no uncaught error, the picture is not blank), starts it again with the overlay's command-line switches forced on (`electronEnableSteamOverlay`: `in-process-gpu` and `disable-direct-composition`, which every Steam player's build has), once as a player who played under the earlier name (the saves come across), and the very build that goes to Valve (no test hook in it) just to see its window and its log; then zips the two kits. The smoke test's hook exists only in a build marked **not for upload**, so when the ids are real CI packs a not-for-upload twin of the release for it. While the app id is 480 every artifact has `NOT-FOR-UPLOAD` in its name. An optional upload job (by hand, with the secrets `STEAM_BUILD_USER` and `STEAM_CONFIG_VDF`, a base64 copy of a logged-in steamcmd's `config/config.vdf`) uploads the release; without the secrets it is skipped, not failed. It never sets a build live.

**Before the first submission, on a machine with Steam** (nothing here can do this for you): install the build from a beta branch and press Play in Steam; **Valve's checklist wants the build started through Steam's Play button for five minutes within the last seven days**. Check Settings says *Steam: connected*, unlock one achievement, check Cloud wrote a file, and quit from the pause menu.

Launch options (Steamworks > **Installation > General**): Windows the game's `.exe` (`NoRunning.exe`, at the depot's root); Linux the same name without `.exe`, with the argument `--no-sandbox` (Steam's runtime on Linux and the Steam Deck does not give Chromium the privileged helper it would use otherwise); macOS `<name>.app`. Windows only for the first submission (macOS needs Apple's notarisation; the Steam Deck plays the Windows build through Proton).

The old `npm run pack:mac|linux` still make the other systems' folders (`out/mac-arm64`, `out/mac`, `out/linux-unpacked`); the game's files are the same, the Steam module is the system's own.

## The game's name

One setting: `dist/name.mjs` (`GAME_NAME`, and `GAME_SLUG`, the name with no spaces or punctuation, which names the executable, the data folder and the app's id). `node tools/set-name.mjs "New Name"` rewrites it, the files that cannot import it (`dist/index.html`, `package.json`, `electron-builder.yml`) and lists anything that still says the old name to a player. After a rename the first start copies the old data folder's saves across once (`LEGACY_SLUGS`). The Steam Cloud paths below follow the slug. `name-check.mjs` fails on a name typed where the constant should be read.

## For support: the graphics card

The game asks a Windows laptop with two graphics cards for the stronger one (a hybrid laptop on its built-in card draws badly). "The game does not start, or crashes, on a laptop with two graphics cards": in Steam, **Properties > Launch options**, type `--gpu=default` (the system chooses) or `--gpu=low` (the built-in card). It works in the Steam build; `logs/main.log` in the data folder says "Graphics card choice: …" at every start.

## Steam Cloud

The game keeps its progress in the browser's storage, which no cloud can sync. The desktop app copies the player's keys to plain files whenever they
change, and puts them back before the game starts (the file wins: a newer one may have come down from the cloud). Valve's Cloud rules ask that a save
path be "unique for the current Steam user" and that no "machine-specific configuration such as video settings" go in it, so there are two kinds of file:

- **One folder per Steam account**: `saves/<SteamID64>/progress.json` (levels, stars, the fund, the week, the story, achievements; with
  `progress.previous.json`, the file before the last write, and `progress.damaged.json` beside it). The id comes from Steam (steamworks.js,
  17 digits). Two accounts on one Windows user never see each other's run: when the account is not the one that played last, the app first removes
  the progress from the page's storage, then puts that account's file in. Without Steam (it did not start, or is turned off) the account that
  played last on the machine is used, and with none `saves/local/`.
- **This machine's settings**: `machine.json` in the data folder, beside `saves/`: volumes, graphics, brightness, the Look tuner's values. The same
  for every account on the machine, never in the Cloud.

Nothing is lost on the way up from the single `saves/progress.json` of earlier versions (the tester builds, and what the old name's folder brings):
it is *moved* once into the first account's folder (so a second account cannot take it as well), and `saves/local/` is moved into the first Steam
account that has no file of its own yet. A file that exists for an account always wins. The log (`logs/main.log`) says which kind of folder it is
using ("Saves: this Steam account's folder", "the last account's folder (no Steam)", "the local folder") and what was adopted, never the id.

In Steamworks > **Application > Cloud**, set a byte quota of 1 MB and 10 files, and add **Auto-Cloud** paths (root, subdirectory, pattern), one per
system (`{64BitSteamID}` is Steamworks' own placeholder):

| Root | Subdirectory | Pattern |
| --- | --- | --- |
| `WinAppDataRoaming` | `NoRunning/saves/{64BitSteamID}` | `*.json` |
| `MacAppSupport` | `NoRunning/saves/{64BitSteamID}` | `*.json` |
| `LinuxXdgConfigHome` | `NoRunning/saves/{64BitSteamID}` | `*.json` |

(What only a real Steam client shows: that Steam fills `{64BitSteamID}` with the account's id and syncs the folder between two computers.)

## How it fits together

| File | What it is |
| --- | --- |
| `main.cjs` | The Electron main process: the `app://game/` address (the game's files, nothing outside them), the window, F11, Steam, and the messages from the page |
| `preload.cjs` | Runs in the page before the game: restores the saved progress, keeps the copy, and gives the page `window.desktop` (platform, Steam calls, quit, full screen) |
| `lib.cjs` | The pure parts (which file an address means, file types, what the save file may hold, which links may leave, where a window may reappear) |
| `steam.cjs` | steamworks.js behind a wrapper that cannot throw: no Steam, no module, an unknown achievement all end in "no" |
| `steam.config.json` | The Steam app id (480, Valve's test app, until the game has its own) and whether Steam may relaunch the game |
| `electron-builder.yml`, `scripts/prepare-game.mjs`, `scripts/pack.mjs` | Packing (the channel stamp, the guard, the fuses, what is left out) |
| `scripts/steam-ids.mjs`, `steam-coop.mjs`, `verify-build.mjs`, `pe.mjs`, `make-upload.mjs`, `smoke.mjs` | The ids command, the co-op switch, the packed-folder verifier (and its Windows import reader), the upload kit and the smoke test of a packed app |
| `../dist/channel.mjs`, `../dist/name.mjs` | The release channel (what a Steam build hides) and the game's name |
| `steam/` | `app_build.vdf` (SteamPipe), `achievements.md` (what to enter in Steamworks), `checklist.md` (the road to a release) |
| `../dist/platform.mjs`, `../dist/achievements.mjs` | The game's side: a bridge that does nothing in a browser, and the list of achievements |
| `../desktop-check.mjs`, `../achievements-check.mjs` | The checks (`npm test` in the repository root runs them; no Electron needed) |

The window is locked down the way Electron's own guidance asks: the page has no Node (`sandbox`, `contextIsolation`), it can only reach
`app://game/`, links leave only to Steam (and, in a build that is not a Steam one, GitHub) over https, only full screen and copying are ever allowed as permissions, and the page's
Content-Security-Policy allows nothing from the network.

## What was tried here, and what was not

Tried (a Linux machine with no graphics card, software drawing, a virtual screen): the packaged Linux app of each channel starts full screen on a first run, draws the main menu, writes its logs, reports what its Settings show (the release has no DEV item, no Developer section and no playtest button; the reviewers' variant has the DEV item; the tester build has all three), restores progress from the file, copies the saves of an earlier name's folder across once, and starts with the overlay's command-line switches forced on; the real steamworks.js loads and, with no Steam client, falls back to "playing without it" with the reason written to `logs/steam.txt`; the verifier against every fault it knows (`steam-build-check.mjs`), against the real Linux folder, and its Windows import reader against the real `steamworksjs.win32-x64-msvc.node`; the wrapper against a fake steamworks.js; every other check in the repository.

**Not tried**, because it needs a machine with Windows, or with Steam on it: the Windows build itself (CI makes and starts it; the first run of `.github/workflows/steam-build.yml` is its first proof), the exe's name, version and icon stamped by electron-builder on Windows (the verifier reads them back), Electron's own imports on Windows (the verifier lists them), the overlay, a real achievement unlock, Cloud, the Steam Deck, the macOS build, the upload job's secrets, a monitor at 150%, sleep and wake, Alt+F4 in the middle of a shift on Windows, an install folder that is read-only, a user name with non-ASCII letters (paths are all handled as URLs and `path.join`, and only the data folder is written to), and co-op over real Steam (hidden in the Steam build until the creator's two-machine test passes).
