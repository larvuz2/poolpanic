# Steam achievements

The game knows 20 achievements (`dist/achievements.mjs`), written for the game as it ships (a run of weeks, Free Play, the pools' own
trouble), every one earnable in the Steam build with dev mode off. Steamworks has to be told about the same ones, by hand, before the game
is released: **Steamworks > your app > Stats & Achievements > Achievements > Edit**, then **Add** for each row below. This table and
`dist/achievements.mjs` are kept in step by `achievements-check.mjs`, which fails if one has an achievement the other does not (ids, names,
descriptions, hidden).

- **API Name** is the first column, exactly as written (capital letters and underscores). The game calls Steam with it.
- **Display Name** and **Description** are the next columns (what a player sees in Steam; the game shows the same words). Each is unique and
  all-ages, as Valve asks ("Achievement names and icons should be all-ages appropriate"); English only.
- **Hidden**: only `OCEAN_FUND` (it gives away the story's ending). A hidden one still needs a real icon and description.
- Each needs two pictures, **256 x 256** JPG: earned, and a greyed-out one for before (`ach_<API_NAME>.jpg`, `ach_<API_NAME>_locked.jpg`),
  uploaded in the achievement's edit form. Valve's page gives no size; 256 x 256 is the usual one, so check the form when uploading.
- After saving, open the **Publish** tab of the app in Steamworks and publish the changes: until then the game's unlock calls are ignored.
- Valve allows 100 achievements to begin with; 20 is well inside.

| API Name | Display Name | Description | Hidden | Icon files | Picture |
| --- | --- | --- | --- | --- | --- |
| `FIRST_SHIFT` | Clocked in | Finish your first shift. | no | `ach_FIRST_SHIFT.jpg`, `ach_FIRST_SHIFT_locked.jpg` | Coach Waters' whistle on a lanyard in front of a round wall clock showing nine o'clock |
| `FIRST_STAR` | Rising star | Earn a star on a shift. | no | `ach_FIRST_STAR.jpg`, `ach_FIRST_STAR_locked.jpg` | One big gold star rising out of a splash of pool water |
| `THREE_STARS` | Pool legend | Earn all three stars on one shift. | no | `ach_THREE_STARS.jpg`, `ach_THREE_STARS_locked.jpg` | Three gold stars in a row above a small gold trophy cup |
| `STREAK_TOP` | Unstoppable, mostly | Reach the UNSTOPPABLE streak in a shift: twelve good things in a row. | no | `ach_STREAK_TOP.jpg`, `ach_STREAK_TOP_locked.jpg` | A bright orange flame with a gold "x2.5" sticker burning on it (a lifebuoy in the flame, no text but the x2.5) |
| `FLAWLESS_SHIFT` | Nothing to report | Earn three stars in a shift with no accident in the water and nobody lost. | no | `ach_FLAWLESS_SHIFT.jpg`, `ach_FLAWLESS_SHIFT_locked.jpg` | A clipboard with one big green tick, a sparkle, and a perfectly clear blue pool tile behind it |
| `FIRST_DATE` | Pier pressure | Fill the Date Fund in week one and take Marina for ice cream on the pier. | no | `ach_FIRST_DATE.jpg`, `ach_FIRST_DATE_locked.jpg` | A two-scoop ice-cream cone with a small pink heart on top |
| `OCEAN_FUND` | Beach bound | Win the season finale at the Grand Gala Arena and take Marina on the ocean trip. | yes | `ach_OCEAN_FUND.jpg`, `ach_OCEAN_FUND_locked.jpg` | A gold trophy standing on a striped beach towel with a blue wave behind |
| `DELUXE_DATE` | Money to burn | Take Marina on a deluxe date. | no | `ach_DELUXE_DATE.jpg`, `ach_DELUXE_DATE_locked.jpg` | A gold gift box with a red bow and a big glittering diamond on the lid |
| `STAR_COLLECTOR` | Constellation | Earn thirty stars in all. | no | `ach_STAR_COLLECTOR.jpg`, `ach_STAR_COLLECTOR_locked.jpg` | A glass jar overflowing with gold stars |
| `POOL_CRAWL` | Pool crawl | Earn a star at ten different pools. | no | `ach_POOL_CRAWL.jpg`, `ach_POOL_CRAWL_locked.jpg` | A row of small coloured pool tiles joined by a dotted line, ending in a red map pin with a star |
| `GOLD_STANDARD` | Gold standard | Earn three stars at five different pools. | no | `ach_GOLD_STANDARD.jpg`, `ach_GOLD_STANDARD_locked.jpg` | A gold medal on a blue ribbon with five small stars round its rim |
| `RESCUE` | Lifeguard | Rescue a swimmer with a cramp. | no | `ach_RESCUE.jpg`, `ach_RESCUE_locked.jpg` | A red-and-white life ring floating on water |
| `CLEANUP` | Spotless | Clean up after an accident in the pool. | no | `ach_CLEANUP.jpg`, `ach_CLEANUP_locked.jpg` | A yellow sponge and a pool skimmer net with soap bubbles and a sparkle |
| `FISH_STOPPED` | Not on my watch | Stop the fish kid before he reaches the edge. | no | `ach_FISH_STOPPED.jpg`, `ach_FISH_STOPPED_locked.jpg` | A red plastic bucket with a fish tail sticking out and a big raised palm (a stop hand) in front |
| `FISH_CAUGHT` | Gone fishing | Net the fish that got loose in the pool. | no | `ach_FISH_CAUGHT.jpg`, `ach_FISH_CAUGHT_locked.jpg` | An orange goldfish flapping in a pool net |
| `DOG_OUT` | Good dog | Lead the loose dog out of a door. | no | `ach_DOG_OUT.jpg`, `ach_DOG_OUT_locked.jpg` | The game's dog, sitting and smiling, with a treat bone in front of it |
| `RED_CARD` | Red card | Red-card a cannonball man before he reaches the edge. | no | `ach_RED_CARD.jpg`, `ach_RED_CARD_locked.jpg` | A single big red card held up (a hand holding it), a splash behind |
| `KAREN_CALMED` | Customer service | Calm Karen down. | no | `ach_KAREN_CALMED.jpg`, `ach_KAREN_CALMED_locked.jpg` | Karen's face, half cross and half smiling, steam turning into a heart |
| `BREAKER` | Lights on | Reset the breaker before the lights go out. | no | `ach_BREAKER.jpg`, `ach_BREAKER_locked.jpg` | A grey fuse box with its lever flipped up and a yellow lightning bolt |
| `LOCAL_KNOWLEDGE` | Local knowledge | Solve a trouble only some pools have, such as a shark or a leak. | no | `ach_LOCAL_KNOWLEDGE.jpg`, `ach_LOCAL_KNOWLEDGE_locked.jpg` | A grey shark fin cutting through water, wearing a child's orange armband |

## How each is earned (and what does not count)

`FIRST_SHIFT`, `FIRST_STAR` (guided lessons count), `THREE_STARS`, `STREAK_TOP` (best streak 12) and `FLAWLESS_SHIFT` (three stars, no accident
in the water, no guest lost): any week or Free Play shift, the last three not in a guided lesson. `FIRST_DATE` (week one's date),
`OCEAN_FUND` (week four's date: the Gala finale), `DELUXE_DATE` (a deluxe date: the fund at 1.5 times the goal, or two conditions taken on). `STAR_COLLECTOR` (30 stars in all runs),
`POOL_CRAWL` (a star at 10 pools), `GOLD_STANDARD` (three stars at 5 pools): from the week's saved stars and each pool's best. The incident ones
(`RESCUE` to `BREAKER`, `LOCAL_KNOWLEDGE`) come from the simulation's saves, in any shift. Nothing is earned in a shift with a DEV-menu forced
incident, in a recording played back, or in the highlight replay. In co-op every machine earns what the crew's shift saves. An achievement
earned while Steam was off is sent again at every launch (`replay`). Retired ids from older builds (`CLUB_CLEARED`, `ALL_LEVELS`, `HEALED`)
are dropped from the saved list and must not be added in Steamworks.

## Trying them before the game has its own app

Valve's test app, **Spacewar (480)**, has its own achievements, so unlocking these ids there does nothing visible. To see a real unlock: create the
achievements on your own app first, put its app id in `desktop/steam.config.json`, run the Steam client, and start the desktop app (`desktop/README.md`).
Steam shows its own "achievement unlocked" pop-up over the game, and the achievement is listed on your profile. To try one again, the Steam
client's own console (open `steam://open/console` in a browser) has `achievement_clear <appid> <API name>` and `reset_all_stats <appid>`, which clear
achievements for your own account (check Valve's documentation if they have changed).
