# No Running!: what to type in Store Presence > Edit Store Page > Basic Info

Everything here is for the **co-op set**: use it only if the two-machine co-op test over Steam passed. Placeholders: `SUPPORT_EMAIL`, `DEVELOPER_NAME`, `APP_ID`, `DEPOT_ID`, `BETA_PASSWORD`.

## Names and legal

| Field | Type this | Why |
| --- | --- | --- |
| Game name (English) | `No Running!` | The same words, with the exclamation mark, in the capsules, the description and the build's window title. Valve rejects a placeholder or a different name anywhere. |
| Developer | `DEVELOPER_NAME` | The legal entity that signed up (the game's credits say Phatty Acid Generative Studios; type exactly what your Steamworks account shows). |
| Publisher | `DEVELOPER_NAME` | Self-published. |
| Legal lines | `Copyright (c) DEVELOPER_NAME. All rights reserved.` | Short only. Do not paste a EULA or a link here (Valve's review tip). |
| EULA | leave empty | The game shows none. |
| Website / social links | leave empty unless they exist | Valve tests every link; a dead one is a bounce. |
| Support (email) | `SUPPORT_EMAIL` | Valve requires a way to reach you. A mailbox you read: it also receives refund and bug mail. |
| Third-party accounts | none | Nothing needs a non-Steam account. |
| Third-party DRM, anti-cheat | none | The game has neither. |
| Genres | Casual, Indie, Simulation | |

## Languages (tick only what is in the build)

| Language | Interface | Full audio | Subtitles |
| --- | --- | --- | --- |
| English | **tick** | no | no |
| every other language | no | no | no |

Why: every word in the game is English (there is no language setting, and nothing is spoken: the coaches never speak and the sounds are
effects, music and non-verbal efforts, so there is nothing to subtitle or caption). Valve checks that every language you tick exists in the
build, so ticking one more is the surest way to be bounced. Add languages later, when the game really has them.

## Supported features

| Feature | Tick? |
| --- | --- |
| Single-player | **tick** |
| Steam Achievements | **tick** (20, all unlockable in the build; see `steamworks-settings.md`) |
| Steam Cloud | **tick** (and a save must be written from the submitted build first: see `SUBMIT.md`) |
| Multi-player: Online Co-op | **tick**, "up to 3 players" |
| Full or partial controller support, Steam Input API | **leave empty** (keyboard and mouse only; claiming it without a Steam Input set-up is a known rejection) |
| Captions available | leave empty (captions are for non-verbal audio; the game has none) |
| Steam Trading Cards, Workshop, Leaderboards, Stats, Remote Play Together, VR, In-App Purchases, level editor | leave empty |
| Shared/split screen, LAN, Online PvP, cross-platform multiplayer | leave empty |

Operating systems: **Windows only** (macOS and Linux unticked; the Steam Deck runs the Windows build through Proton and is not claimed).

## Tags (in this order: Valve weighs the first five most, and the first fifteen drive the store's filters)

Open **Basic Info > Tags > Tag Wizard**, search each word, add it, then drag into this order. If the wizard does not offer a word, skip it:
fewer than twenty is fine (five is Valve's minimum); never use a tag the game does not earn. Valve's text names the tag *kinds* but not every
spelling, so the words below are the store's usual tags and the wizard is the check.

1. Time Management
2. Management
3. Comedy
4. Online Co-Op
5. Casual
6. Co-op
7. Simulation
8. Funny
9. Cartoony
10. Cute
11. Colorful
12. 3D
13. Stylized
14. Fast-Paced
15. Resource Management
16. Replay Value
17. Multiplayer
18. Singleplayer
19. Roguelite
20. Arcade

Left out on purpose: **Family Friendly** (poo, wee and cocktails are in the game; a reviewer compares), **Romance** and **Dating Sim** (they
promise a dating game; the game's romance is a few pictures), **Controller**, **Relaxing**, **Cozy**, **Wholesome**. The last tags are the
weakest fits: drop them first if you doubt one.

## Mature content

Tick **only** "General Mature Content" (mild) and paste this description; leave frequent violence or gore, nudity or sexual content and Adult Only unticked.

> Cartoon toilet humour (a swimmer's poo or wee in the pool, cleared up with a net), cocktails served at two bars and bars as scenery in other pools, comic slapstick tumbles and swimmers in distress rescued with a life ring, swimwear, and a mild romance told in fully clothed still pictures. A cartoon shark circles a beach; it never hurts anybody. No nudity, no blood, no real gambling.

## Which file is which

| Field | File |
| --- | --- |
| Short description | `short.txt` (the best option; `short-options.txt` has all three) |
| About This Game | `about.bbcode` |
| Awards / reviews | leave empty (none yet; never put them in About) |
| Reviewer's notes (on the build submission, not the page) | `reviewer-notes.txt` |
| System requirements | `requirements.md` |
| Content survey, AI disclosure | `content-survey.md`, `ai-disclosure.md` |
| Every Steamworks setting | `steamworks-settings.md` |
