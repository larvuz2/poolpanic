# No Running!

> A playful 3D swimming-pool management game: three lanes, then five, endless little disasters, one more shift.

(The game was called Pool Panic until 24 December 2026, when the creator dropped the name: it is a live US trademark. The name is in one place, `dist/name.mjs`, and `node tools/set-name.mjs "New Name"` rewrites the files that cannot import it; `name-check.mjs` pins it. The repository, the public site's address (`poolpanic.netlify.app`), the save keys (`pool-panic.*`), the `POOLPANIC_*` environment variables and the Godot test keep the old name on purpose, and the dated notes below say "Pool Panic" where they tell what happened then.)

This README is the project brief and agent onboarding guide. It combines the creator's direction with the implemented prototype as inspected on September 26, 2026, updated on September 27, 2026 for the chaos incidents, the Splash Park (then called the Riviera Splash Resort) and levels 11–15, and on September 29, 2026 for the campaign map, chunks and acts, mid-shift twists, drills and bookings, and again for levels 16–20, the Sunset Lagoon and Grand Gala Arena, VIP guests, the storm twist and the Coach Cam environments, on October 3, 2026 for Karen, and again that day for the goal of a Steam release, the desktop app, the achievements and the incident catalogue. Read it before changing the game. Descriptions marked as current refer to the code; proposed possibilities are not commitments or implemented features.

## Vision and player fantasy

You are the coach running a busy public lap pool. Welcome swimmers, place them in suitable lanes, fetch equipment, keep the water usable, and rescue the day when small problems collide. The fun comes from reading the room, choosing priorities, and physically getting to the right place in time.

The intended experience is accessible arcade management with the spatial readability and busy, toy-like energy of an Overcooked-style game. It is a stylized 3D game of chunky, toy-like things ([The new look](#the-new-look-26-december-2026)), not a realistic swimming simulator. Swimmers should feel like little characters with needs, personalities expressed through movement, and obvious emotional reactions. Mistakes create visible comedy and recoverable chaos.

The core promise is: **easy to understand, satisfying to move through, increasingly difficult to keep under control.** A short successful first shift should make the player want another. Later shifts combine familiar systems rather than burying the player in explanation.

### Design pillars

- **Physical work:** the coach walks, jumps, dashes, carries one item, delivers help, swims during rescue, and returns equipment. A button should not silently complete a distant errand.
- **Readable cause and effect:** a problem must have a visible location, a clear cue, an understandable response, and a visible recovery.
- **Competing priorities:** lane compatibility, queue patience, limited fins, chemistry, equipment requests, and emergencies create decisions.
- **Playful feedback:** slips, angry emojis, bobbing swimmers, hinged doors, sounds, glows, and panic music explain state through the world.
- **Gentle onboarding:** the first swimmer and lane targets teach selection through shared visual cues. The opening shift is short and forgiving.
- **Continuity:** swimmers move through doors, around the deck, into water, out to benches, and back. Avoid teleportation and walking across the pool surface.

## The goal: a paid game on Steam

The game is being made to be **sold on Steam**, with great graphics and lighting in the end. The creator wants it to earn money, so every decision is weighed against two questions: *does this make a player want one more shift?* and *would a stranger who paid for it be happy with it?* Single player comes first; since 22 October 2026 there is also **online co-op for up to three over Steam** (PLAY WITH FRIENDS, [below](#online-co-op-play-with-friends-22-october-2026)).

The work goes in four stages, in this order, and the order is deliberate:

| Stage | What it is | State |
| --- | --- | --- |
| **1. The game** | Systems, mechanics, characters, incidents, and the loop that makes people play "one more shift". It has to work **perfectly** before anything is polished | **Now.** This is where the time goes |
| **2. Steam readiness** | The desktop app, Steam calls, achievements, cloud saves, controller support, a settings screen, a build pipeline | Started: see [The desktop app and Steam](#the-desktop-app-and-steam) |
| **3. The look** | Lighting, textures, the art pass ("pimping out") | Done on 25 and 26 December 2026 at the creator's request ([The new look](#the-new-look-26-december-2026)). It must not change how the game plays |
| **4. Launch** | Store page, trailer, wishlists, demo, review, release | The store page can start long before stage 3 ends |

What follows from that for anyone working on the game:

- **Spend effort on stage 1 first.** Do not rework lighting, textures or models unless asked; do make systems, incidents and the loop right, and make sure nothing crashes.
- **The game must be spontaneous.** The same level played twice should not play the same: a level 1 may bring one small incident or none, and which one changes every time. Levels and maps still decide what *can* happen. How a shift picks incidents today, the full list, and the plan for a director that draws them are in [`docs/incidents.md`](docs/incidents.md); the creator ranks the incidents before that is built.
- **Stay a browser game too.** The same `dist/` runs in a browser (the free demo, the itch.io page, a friend's iPad) and in the desktop app. Nothing in the simulation or the scenes may depend on Steam; the Steam calls live behind `dist/platform.mjs` and do nothing without it.
- **Know what only the creator can do.** The Steamworks account, the app fee, the app and depot ids, the store page and prices, and rights to the generated art are all theirs (`desktop/steam/checklist.md` has the whole road).

**The Steam submission kit (24 December 2026)** is `marketing/steam/SUBMIT.md`: the whole road through Steamworks for the creator, step by step, with everything it pastes from: `store/` (the texts: edit `store/src`, build with `node marketing/steam/store/build.mjs "No Running!" --exe NoRunning.exe --save NoRunning`, paste from `store/final/single`), `store-assets/` (every capsule, library picture and icon at Valve's sizes, 20 achievement icon pairs), `shots/gameplay/` (ten real-play screenshots in upload order), `clips/`, `trailer/`, `desk/` (a page made from all of it, to keep open beside Steamworks) and the tools that film real play (`tools/capture`, `tools/trailer`, `.github/workflows/film.yml`). The first submission is Windows and single player only.

**The Steam page kit (4 November 2026)**, the earlier work, is in [`marketing/steam/`](marketing/steam/README.md): five capsule proposals at Steam's sizes
(GPT Image 2.5 art from the game's own characters, Carl rendered from `carl.glb`, the real logo laid on top), nineteen 1920×1080 screenshots
staged in the real game (an incident forced, the simulation frozen, the camera placed, the interface hidden), ten 1170×260 looping
clips for the About section (GIF and MP4, each under Steam's 5 MB), three posters of the whole cast (every character's real model
with Coach Waters and Marina in the middle, as a party, the chaos and both at once; Marina's own model, made for them, stays out of
`dist/`: she never appears on the deck), three short descriptions, the About section in Steam's BBCode, 20
tags, a brand book (logo use, colours, type, voice, rules for pictures and clips) and a launch plan (Coming Soon page now, a demo in
spring, the June 2027 Next Fest, launch after it: the dates are still the creator's). Its `index.html` is the earlier review page, replaced by `SUBMIT.md` and `desk/`; `tools/photo.cjs` stages and films more moments
(one JSON a moment). Stage 4 can start on it as soon as the Steamworks app exists. The trailer, made later, is in `marketing/steam/trailer/`.

**The investor deck (19 November 2026)** is in [`marketing/deck/`](marketing/deck/README.md): ten 16:9 pages as a PDF, in the
poster's style (the main mechanic, the loop, comparable games with their Steam headers and review counts, the cast, the 25
incidents as stickers, the 14 venues from their intro cinematics, the work in numbers, the team of three at Phatty Acid, and the
release plan), made by `node marketing/deck/build.cjs`. It carries the creator's date of that day: **the February 2027 Steam Next Fest**
(22 February to 1 March), launch right after it. **Valve cancelled that Next Fest**; the next is **14 to 21 June 2027** (registration closes
25 April 2027; a game joins once, and only while it is unreleased), and the creator has not chosen yet between waiting for it and
releasing earlier (`SUBMIT.md`, part F). The deck is left as it was until they choose.

## Project locations and repository relationship

- Hosted game: https://pool-panic.larvuz.chatgpt.site
- GitHub repository: https://github.com/larvuz2/poolpanic
- Netlify: `netlify.toml` configures continuous deployment straight from the GitHub repository (see [Deploy on Netlify](#deploy-on-netlify)).
- The existing game source belongs to the ChatGPT Site's separate source repository. Its manifest is `.openai/hosting.json`.
- On September 26, 2026, the complete Site source and this README were copied into GitHub. Both now contain the game; future changes do **not** automatically synchronize between them.
- In the full Site checkout, `dist/` contains the editable runtime source, not merely disposable generated output. There is no build step. If this README is present but `dist/` is absent, you have the documentation-only checkout and must open the existing Site source before editing gameplay.

## The week: the main loop (11 October 2026, restructured 16 October 2026)

The game is played as a **run** of weeks (`dist/week.mjs` the rules, `dist/week-ui.mjs` the screens, `dist/marina.mjs` Marina's
scenes; `week-check.mjs`). The main screen has **one START** (CONTINUE when a week is under way) on a card that says it plainly:
*Ice cream on the pier with Marina · save $300 by Saturday*, the week's days, and two small links under it: **🏅 Coach's locker**
(what lasts across runs) and **🗺️ Free play**.

- **Six shifts, one a day, Monday to Saturday, then Sunday: the date.** Every shift pays into the **Date Fund**, the goal of the week,
  which is always in sight: in the top bar's pill (🍦 $120 / $300), on the menu card, before every shift and on every result. A shift
  only adds to it; the shop takes from it (one money, below). Full on Saturday night and Sunday is a date (a full-screen cinematic)
  and the next week starts, harder and better paid.
  **Short on Saturday night and it is game over**: a rain check from Marina, and the next START is a new run from week 1.
- **A shift that is not passed pays nothing, but the week goes on** (its day shows ✗). Its pass mark is half its first star (`passMark`),
  shown before the shift and in the HUD while the score is under it. Stars decide the pay: $15 for passing, $15 for each of the first two stars
  and $25 for the third (since 14 November 2026; every star paid $15 until then), times the week's pay and the door's. A week's
  goal is 300 × its pay × its share (`GOAL_SHARE`; pay 1 in week 1, +0.3 a week): $260, $470, $650, $860, $990, $1,130, …
  (they were $240, $420, $520, $620, $690 until 14 November 2026, then $270, $590, $860, $1,110, $1,290 for two days: see "The
  fun plan, built" for what that plan changed in the week (doors instead of cards, a pick of perks instead of the shop, overtime,
  what a week carries over, a veteran's Monday), and "Every pool from the first run" for why they came down again).
- **The first shift of a new player's first run is a gentle minute** (`FIRST_SHIFT`): level 1 stretched to 60 s, seven swimmers, no
  roaming incident, its stars doubled so a pass (150 points) is very easy. A coach who has lost a run starts the next one on a
  real shift (`week.returning`, 16 November 2026).
- **Every later shift is a pool from the week's mix at a difficulty from the week's band** (difficulty by week, Phase 2, 19 October
  2026; until then it climbed a level every shift and hit a wall in week 4). Each week has a band of levels (`WEEK_BANDS`: week 1
  levels 2–5, week 2 4–8, week 3 6–11, week 4 9–14, then 11–16, 13–18, 15–20, 17–20), Monday at its foot and Saturday at its top, a
  level either way at random (`tierFor(chapter, day)`). That level gives the shift its length, crowd and how many incidents and
  twists it has; its star targets are the level's own, scaled for the pool (`scoreScale`) and **smoothed across the season**
  (`tierScale`, below). Past the last band (`heatOf`) the weeks stay at the hardest levels and grow: 10% more swimmers and higher
  star targets every week (at most half as much again), and more incidents.
- **The pools: six different ones each week, the six played longest ago** (`LADDER`, `openPools`, `weekPools` in
  `dist/week.mjs`; the creator, 16 October 2026: "all of these pools… can appear in every week… random… you cannot repeat venue per
  week"; 16 November 2026: "I'm always seeing the kids' club or the community pool… we have lots, so let's not be too
  repetitive"). **Every pool is in the weeks from the first run** (`LADDER_START`; until 16 November 2026 a first run worked at
  three and every date opened one more, Phase 2's ladder). `LADDER` is now the order a new player meets them in: the Community
  Pool 🏫, Splash Park 🌴, the Kids Pool 🦆, the Sunset Lagoon 🌅, the **Aqua Disco** 🪩, the **Aquatic Centre** 🏅, the **Mountain
  Hot Springs** ♨️, the **Wave Pool** 🌊, **Senior Aqua Fit** 👵, the **Lazy River** 🛟, the **Cruise Ship** 🛳️, the **Rooftop
  Pool** 🌇, **Sharkfin Beach** 🏖️, the **Jumping Pool** 🤸 (the order is the creator's to change, like `INCIDENT_ORDER`). A week is **a rotation, not a
  draw**: the save keeps the pools in the order they were last played (`save.recent`), and a new week takes the six played longest
  ago, a pool never played before any other, on days in a random order; the week keeps its pools in the save. So a week never
  repeats a pool, two weeks running share none, a new player has worked at every pool by the end of week 3, and a run that starts
  again starts somewhere else. Only a new player's very first Monday is always the Community Pool
  (the gentle minute). The **Grand Gala Arena** 🏟️ is not on the ladder: it is the **season finale**, Saturday of week 4 (below),
  and joins the draw in the weeks after it. **Adding a venue** is an entry in `POOLS` (and its row in `SCORE_SCALE`) and a place on
  `LADDER`. The incidents are drawn afresh every shift, with no memory of the last one, so the same incident can
  come two shifts running (a cannonball, then another the next day) when the odds fall that way. The
  week's strip shows each
  day's pool. A pool gives the shift its venue, its look (the season level of that pool nearest the difficulty lends its lighting:
  Splash Park by day early on, at night later), its crowd mix and its own trouble (Splash Park's trampoline daredevils, as many as fit
  the crowd; the lagoon's storm; the Aquatic Centre's star VIP; the disco's class). **Star targets are fair in every pool**: where a level was not made
  for a pool's floor plan they are scaled (`scoreScale`), measured with the coach bot against the pools' own levels (five lanes serve
  the club's crowds about 1.3 times faster; the club's three lanes serve the five-lane crowds slower), so at a given difficulty every
  pool asks about the same of the player. **Recalibrated 19 October 2026** with an expert bot that rescues cramps (the old one
  switched cramps off, which flattered the pools with the most cramps), on 13 pools × 9 difficulties × 4 seeds against the median
  of all pools, then checked on fresh seeds: every pool now passes 92–100% of shifts for that bot (before, 60–100%) at 1.7 to 2.2
  stars. The table (`SCORE_SCALE` in `dist/week.mjs`, by difficulty): Community Pool 1 to 10, 0.75 after; Splash Park, the Lagoon
  and the Arena 1.2, then 1; Aquatic Centre 1.4, 1.25 to 13, 0.8 after; Aqua Disco 1.65, then 1.45; Kids Pool 1.4, then 1.1; Senior
  Aqua Fit 0.65; Lazy River 1, 0.65 to 13, 0.35 after (ten tubes cannot carry a top-difficulty crowd: a Phase 2 question); Wave Pool
  0.8, 0.6 to 15, 0.7 after; Rooftop 1.7, 1.3 to 15, 1.5 after; Cruise Ship 1, 0.8 to 13, 0.55 after; Hot Springs 1.7, 1.5 to 15,
  1.7 after. The measuring scripts are kept out of the repo (a harness around `check-bot.mjs`); the numbers above are what to beat.
- **The Aquatic Centre** (`AQUATIC` in `dist/spatial.mjs`, `dist/scene/aquatic.mjs`): an indoor competition pool, a little more
  serious. Splash Park's five-lane floor plan without the trampoline (a victory podium stands where the tower was, the snack kiosk is
  the officials' table), deep-blue tiles and black lane lines, red, white and blue racing ropes, an electronic timing board whose lane
  times run during the shift, two pace clocks, blue grandstands with a crowd, club flags, and in the Coach Cam glass walls and a white
  steel roof. Its crowd is competitive: few beginners, no aqua aerobics guest written in, mostly Intermediates and Pros, one more VIP
  than anywhere else, a smaller crowd (0.8) since a crowd of lane swimmers fills five lanes fast, swim teams more often, no aqua class
  and no storm. **Marco "the Missile"** (one of Anim Bench's five named characters, now in the game: `dist/assets/models/marco.glb`)
  always swims there (and often elsewhere: below): a VIP Pro of his own, 12% faster than any Pro, with his own model, tag ("🚀 VIP ·
  The Missile") and toast.
- **The Aqua Disco** 🪩 (16 October 2026; `DISCO` in `dist/spatial.mjs`, `dist/scene/disco.mjs`, `dist/dance.mjs`, `dist/music.mjs`):
  an aqua-aerobics party pool, a stage of its own and not a dressed copy of another. **No lanes: four zones** of one class, all facing
  **Valentina**, the instructor (one of Anim Bench's named characters, in the game since 16 October 2026: `models/valentina.glb`),
  who dances on a round stage past the pool's end. Everyone who comes is an aqua dancer, men and women (the simulation makes every
  guest `aqua` in a class venue, `venue.class`: VIPs and Marco too, who dances here instead of swimming, and is told as "joins the
  class! Find him a zone with room to dance"). The coach still sends each guest to a zone (the buttons read ZONE 01 to 04 with "N of 4
  dancers" and OPEN, ROOM, FULL or PACKED!), and the class spreads out: two to a row, the front row by the stage first, the rest
  behind, facing the stage. **Four to a zone** (`CLASS_ROOM`) is comfortable; a fifth and they bump elbows, everyone in that zone
  losing mood faster the more there are, and the player is told once in a while ("Zone 3 is packed! Spread the class out: four to a
  zone."). Every incident still comes (the dog, the fish kid, Carl's cannonball, chlorine, the power cut, cramps), and the words are
  zones there: "ZONE 2 CLOSED!", "Zone 2 is closed. Use another zone!" (`laneName` in the simulation, `zone` on the moment events).
  No starting blocks, no lane ropes or lines, no swim team and no aqua-class twist (the whole shift is one). **No locker rooms
  either** (the creator, 16 October 2026): one double door set flush in the back wall (screen left), in the middle, a leaf for each
  side of the line; guests, the dog and every visitor come out of the dark behind it and go back into it, and the toasts say "the
  door" (`doors.insideZ` in `dist/spatial.mjs`: a door crossed along z instead of a locker room's side door crossed along x;
  `venue.pastDoor`, `venue.doorWord`). **The dance** is one
  routine on the shift's clock (`danceAt` in `dist/dance.mjs`, 120 BPM, beat 0 at the go): the right arm two bars, the left arm two
  bars, both arms two bars, round and round for as long as the shift lasts; Valentina and every dancer in the water play the same
  clip at the same moment (`DanceRight`, `DanceLeft`, `DanceBoth`, below), so the class moves as one. **The song**
  (`dist/music.mjs`) is an original disco track made live in the game's audio on the same beat: four on the floor, claps on two and
  four, offbeat open hats, an octave bass, chord stabs, a hook, in A minor over Am F C G; four bars of intro, then round 24 bars
  (eight of groove, eight with the hook, four of breakdown with the kick out and the filter shut, four of build with a snare roll and
  a sweep). It waits through the countdown, keeps the shift's clock (it comes back to it after a pause or a slowed sting), plays an
  alarm over the top when the pool is in trouble, and **goes dead with the lights in a power cut** (a record winding down) and comes
  back with them. The usual music plays everywhere else. Star targets: `scoreScale` asks 1.65 times the level's up to difficulty 10
  and 1.45 after (recalibrated 19 October 2026, below) (a class of aqua dancers is the gentlest crowd, measured with the coach bot).
- **The Kids Pool** 🦆 (16 October 2026; `KIDS` in `dist/spatial.mjs`, `dist/scene/kids.mjs`, `paddle` and `roamKid` in
  `dist/sim.mjs`): an outdoor paddling pool in a park, where **only kids** come (the simulation makes every guest a `child` in a venue
  with `kids`, whatever the level's mix). Each kid is the fish kid's model in clothes of their own: `dressChild` in
  `dist/scene/swimmer-models.mjs` recolours his shorts, armbands, skin and hair in the shader (`CHILD_LOOKS`, a look per kid, the
  same in a replay) and hides his bucket; the creator will change the mesh later. **Kids do not wait in line: they run all over the
  deck** (`roamKid`: from place to place, at 2.1 to 3.1 m/s, stopping now and then, never through a bench or into the water), so
  picking one is the hard part: click a running kid (or their tag), or stand beside one and press E, and the deck's list only says
  how many are running loose. **There are no lanes**: one POOL button (or 1) sends the kid you caught to the emptiest part of the pool
  (`poolLane`, the middle first). **In the water they paddle anywhere** (`paddle`: a new direction every second or two, bouncing off
  the walls and each other, a chaos), and climb out after 20 to 28 s. More than ten at once (`KIDS_ROOM`) and the pool is packed:
  every kid in it gets cross, faster the more there are, and the player is told (while the birthday party, the big moment, is on,
  the pool has room for it too: `kidsRoom`). **A kid's points follow their mood** (20 October 2026, the creator: "fix the kids pool
  stars"; `KID_MOOD_PAY`): a happy kid pays in full, an unhappy one 0.6 of it, a cross one 0.3. Before, a packed pool of cross kids
  paid nearly as well as a happy one (165 points against 240), so stuffing it was the way to three stars (a play-through gave three
  stars to 13 served, 3 happy, 4 lost); now the decision is when to send the next kid in. Measured with the expert bot pacing the
  pool: the same share of the targets as before from level 5, about 1.4 times as much at levels 2 to 4, where the party had made
  every kid cross (the targets there were raised by as much, `SCORE_SCALE`); a coach who keeps stuffing it earns fewer stars (the
  good bot, which sometimes does, one star where it had three). Every incident still comes; a tummy ache is more
  likely (`sickRate` 0.32 against 0.2) and half of them are a wee (`peeShare`, below). There is no Marco (a VIP there is a kid too).
  The pool has a gate in a picket fence ("KIDS POOL", balloons; the dog's toasts say "the gate", `doorWord`) and no locker rooms, a
  slide, a lifeguard chair, a toy box, umbrellas, bunting and **toys floating in the water**: rubber ducks and swim rings (Tripo
  models made on fal from a line of text, `dist/assets/props/`) and beach balls, drifting and bobbing. **Its song** (`kidsScore` in
  `dist/music.mjs`) is a bouncy playground tune at 132 BPM in C major (C G Am F): a boom on one and three and a chick on two and four,
  an oom-pah bass, ukulele strums, a xylophone tune a child could sing, xylophone runs answering it, and now and then a boing or a
  slide whistle; it keeps the shift's clock and goes quiet in a power cut like the disco's. Star targets: `scoreScale` asks 1.4 times
  the level's up to difficulty 10 and 1.1 after (the bot catches a kid at once; a player has to chase one).
- **Senior Aqua Fit** 👵 (16 October 2026; `SENIOR` in `dist/spatial.mjs`, `dist/scene/senior.mjs`, `dist/scene/senior-view.mjs`,
  `pace`, `tickChair` and `reachChair` in `dist/sim.mjs`; the creator: "do not follow our venues' layout… no lockers… a stooped walk,
  or hunched-over walk… a wheelchair that has a senior swimmer sitting down, randomly… when we click and assign a lane it stands up
  and enters the pool… impress me"). A Victorian glass conservatory over a four-lane pool with **no starting blocks** and **no
  locker rooms**: the guests come and go through tall brass-and-glass doors in the back wall (crossed along z, like the Kids Pool's
  gate; the dog's toasts say "the glass doors"), wait in a **lounge** on two Persian rugs either side of an emerald runner (four to
  a row, 1.3 m apart, room for a wheelchair: `queue.perRow`), and find the kit on the far side (fins, water care, eye care, the fish
  net), the skimmer, bin and rest bench on the near side, a hydrotherapy spa, a pool hoist and the tea trolley (the loose dog's
  biscuits) at the near right, and a gramophone, a reading corner of cane armchairs and two loungers at the far end. **Only
  seniors** come (every guest is a `senior` in a venue with `seniors`; Marco "the Missile" still swims here, the one young
  swimmer), in four looks (`SENIOR_LOOKS`: a granny, a grandpa, a tall gran and a stout grandpa, Meshy models rigged on Coach
  Waters' skeleton, `dist/assets/seniors/`), and they are slow: they walk stooped (the **StoopedWalk** clip, 1.35 to 1.6 m/s
  against 3.3 to 5, `SENIOR`) and stand stooped (StoopedIdle), swim like beginners at a pace of their own, wait 30% longer, and
  some cramp more often (a senior with a low `shape` from level 2). **One in three comes in a wheelchair** (`wheelchair`, from
  numbers already drawn, so the shift's own stream does not move): they roll in pushing the wheels (WheelPush), wait sitting in
  it (Sit), and when given a lane they **stand up out of it** (`standUp`: 1.7 s on the spot, the StandUp clip at the
  simulation's time) and walk to the water; **the chair stays parked where they waited** (`chair`, its lounge spot kept for it)
  until they come back on the way out, wherever they leave from: they walk to it, **sit down** (StandUp played backwards,
  `sitDown`) and roll out through the doors. The chair is the scene's alone (`syncWheelchairs`: a Tripo model,
  `props/wheelchair.glb`, under the senior or parked and empty, gone with them). **Its song** (`seniorScore`) is a tea dance: a
  gentle swing at 104 BPM in F (Fmaj7 Dm7 Gm7 C7), a walking bass, brushes and a ride cymbal, piano on the Charleston beat, a
  vibraphone tune and eight bars of vibes, swung eighths (a note's `delay`) and a teacup's clink at the end of every eight, on the
  shift's clock like the others. Star targets: `scoreScale` asks 0.65 times the level's at every difficulty (recalibrated 19 October 2026, below) (slow
  walkers, a stand-up for every wheelchair and steady lengths serve fewer guests: the coach bot scored about half of what it does
  at Splash Park on the same targets).
- **The Lazy River** 🛟 (17 October 2026; `RIVER` in `dist/spatial.mjs`, `dist/river.mjs`, `dist/river-ride.mjs`,
  `dist/scene/river.mjs`, `dist/scene/river-view.mjs`; the creator: "the river must have curves, plants, and rocks, but it's not
  like a loop that I see… we only see a section… where the people get on and get off… you have to hand them a tube… the animation
  for laying down and getting on top of the tubes… a jungle kind of thing… a door to enter and exit… no swimmers… they go, they
  disappear… add some rocks in the middle so the coach can jump into, and cut corners… impress me with the mechanics"). **No pool
  and no lanes**: a river 6 m wide curves through the room in an S (a Catmull-Rom curve, `river.points`; a place in it is `s`, how
  far along, and `d`, how far across, `river.mjs`), out of a cave behind a waterfall in the far left corner and into a ruined jungle
  temple in the far right one. **Only that stretch is seen**: a rider who floats into the temple is `away` round the rest of the loop
  for `hidden` seconds (3) and floats back out of the cave. **Every guest is a tube rider** (`rider`) who wants a tube 🛟 before
  anything (the fins' plumbing: `finsFirst`, ten tubes on the **tube rack**, `venue.tubes`). Hand one over (F for the rack, then E by
  the guest), send them on the **LAZY LOOP** (1) or down the **RAPIDS** (2; the choice since Phase 3, in [Depth and feel](#depth-and-feel-phase-3-20-october-2026)) and they walk to the **ALL ABOARD** dock, sit into the tube (**TubeBoard**, 1.1
  s at the simulation's time) and float off on the current (1.35 m/s, `river.flow`), drifting across the river now and then,
  steering round the stepping stones, bumping tubes (a slowdown, a spin and a rubber bonk). On the second pass they get off at the
  **EXIT** dock (TubeBoard backwards), carry the tube to the **tube return** and drop it there (`tube-returned`): the coach carries
  used tubes back to the rack, or straight to the next guest who wants one. Lying back in the tube is **TubeFloat** (a slow loop:
  bottom down in the ring, legs over the front, arms over the sides, the head looking about, a hand trailing in the water).
  Ten tubes and a ride of about half a minute make the river's own pressure: a big crowd queues for tubes. **Across the river**:
  a rope bridge, or **two stepping stones** in the middle (`river.stones`) that the coach jumps to (Space, at a run: a full run-up
  carries him over the first stone to the second, a corner cut); a jump that falls short lands in the river (`coach-fell`: a splash,
  a sad trombone, `stats.fellIn`), where he swims with the current (55% of it) until he climbs out onto a bank or a stone. The
  river is a **visibility graph** of points along both banks and the bridge's ends (`route`, Dijkstra), so everyone walks round by
  the bridge and nobody wades. **The incidents all come**: a guest who flips off their tube (the cramp, `startCramp`: the pumps
  stop and the river holds; ring, dive from the bank, back on the river after a rest), a poo or a wee (everybody out onto the banks,
  skimmed and dosed from the bank), the fish kid at the bank, the cannonball man off the bank into the river and out onto his own
  bank, the dog (who may run off with a tube), Karen, the power cut; no twist that needs lanes (`twists: {closure: 0, team: 0, class:
  0}`). The river's guests draw their numbers from a stream of their own (`riverRandom`), and every river rule is a branch of its own
  (`venue.river`), so the other pools play exactly as before. **Its song** (`riverScore`) is a lazy calypso at 100 BPM in G (G Em C D):
  a log drum bass on the calypso beat, congas, a shaker, marimba chords, a steel drum tune, eight bars of marimba rolling, and a jungle
  bird now and then. Star targets: `scoreScale` asks the level's own up to difficulty 10, 0.65 to 13 and 0.35 after (recalibrated 19 October 2026, below) (a big crowd
  queues for ten tubes; calibrated with the coach bot).
- **The Wave Pool** 🌊 (17 October 2026; `WAVE` in `dist/spatial.mjs`, `dist/waves.mjs`, `dist/wave-pool.mjs`, `dist/scene/wave.mjs`,
  `dist/scene/wave-view.mjs`; the creator: "the wave can hit harder on someone, and we get a lot of dizziness here… we need to save a
  lot of people… we could stop the wave, but people start getting impatient and mad… if we don't shut down the wave and the wave hits
  a dizzy person, then it gets critical… if we hand out tubes, there is less probability that the people will get dizzy, but it's a
  challenge to hand out tubes to all… we don't click on the swimmers and assign them… we need to intercept the people and hand them
  the tubes… there are not a lot of tubes… the water needs to look amazing… nothing too heavy"). **A beach and no lanes**: a basin
  14.4 m across and 18.8 m along (`basin`), its near side a beach of sand that slopes down into the water (`floorAt`, `depthAt`: 0 at
  the shoreline, a metre deep at the shelf, 2.1 m against the wave house), the far side the **wave house** (solid, the whole far side
  of the room). **Nobody queues and nobody is sent**: a guest (a beginner, an intermediate or a pro; `batherType`) comes in through
  the surf gate, walks round the near end of the pool to the beach, drops a towel and wades in to a spot that suits them (the timid
  near the beach, the strong out in the deep, `BATHE.spots`). **The tubes** 🛟: five in the tube hut by the beach corner (the fins'
  plumbing, `venue.tubes`); the coach hands one to a guest on the way down (E by them, the real interaction), or to a bather from the
  water's edge; coming out, a bather leaves it on the sand to pick up again. A VIP who goes in without one grumbles and grows cross.
  **The waves** (`dist/waves.mjs`, the simulation's own): a program of sets (`program(level)`: a horn, a wave every few seconds for
  half a minute or so, a calm; longer sets, more big waves and, from level 5, a **monster** announced by a siren four seconds before
  it leaves the wave house). A crest runs faster in deep water (`speedAt`), grows as the water shallows (Green's law, `shoal`) and
  **breaks** where it is too tall for the depth: a small wave near the beach, a big one on the shelf, the monster out in the deep;
  broken it rolls in as white water and runs up the sand. **Every crest jolts every bather it passes** (once, `hitStrength`): a shove
  towards the beach and some **dizziness**, hardest in the impact zone just where it broke, a third as much in a tube, half again for
  a beginner, much less for a pro (Marco surfs). Dizziness wears off between crests and faster in the calm. **Woozy** (45) shows stars
  over the head; **dizzy** (70, `problem: "dizzy"`) staggers for the beach, slowly, mood draining: the coach **helps them out** from
  the water's edge (E: +50, a rest on a towel on the sand and back in), hands them a tube, or stops the waves. **A crest that hits a
  bather already dizzy knocks them under** (100): −150 and the cramp's rescue (ring, dive from the beach, tow, a rest on a towel), the
  machine stopped for it (`halted`) and started again with the horn when everyone is safe. **The WAVES button** (Z, or click it) stops
  the machine: no new wave leaves (the ones already out still roll in), a monster on its way is called off, the program waits; the
  bathers say "awww" at once (−4 mood each) and after a three-second grace their mood drains away the longer it stays off, and they
  chant for waves; pressed again, the horn sounds and the program goes on. A rescue, a closed pool, a panicking crowd or a blackout
  stops it too, at no one's patience. The bathers love the waves: each crest that does not leave them seeing stars cheers them up (a
  big one more, the monster most). Two jolted side by side **bump heads**; a monster or a big wave can **knock a bather off their
  tube**, and the lost tube rides the waves in and washes up on the sand (`lostTubes`, counted with every tube). **Coming out
  soaked**, a bather drips a wet spot on the deck past the sand more often than anywhere (`wetChance` 0.35), right where the guests
  walking in come past. **The incidents all come**: cramps (fewer: the waves bring rescues of their own), a poo or a wee (everybody
  up the beach, the machine stopped), the fish kid and his fish (everyone flees up the beach), the cannonball man off the beach,
  the dog, Karen, the power cut (no power for the machine); no twist that needs lanes. The machine's and the bathers' numbers come
  from a stream of their own (`waveRandom`), and every wave rule is a branch of its own (`venue.waves`), so the other pools play
  exactly as before. **Its song** (`waveScore`) is surf rock at 144 BPM in A minor (Am G F E): a surf beat with a galloping floor
  tom, a picked bass, chord chops on the off-beats, a twangy tremolo-picked lead through a spring-reverb echo, an octave up in the
  second half, a glissando into each half. Star targets: `scoreScale` asks 0.8 times the level's up to difficulty 10, 0.6 to 15
  and 0.7 after (recalibrated 19 October 2026, below) (guests walk straight in and the waves knock them dizzy: on the plain targets the coach bot only just made two
  stars, about 1.1 times the target, and fell short at difficulty 18; scaled, it makes them by about 1.3 to 1.4 times, 0.9 at 18).
- **Sharkfin Beach** 🏖️ puts the coach on lifeguard duty between two timber piers. Swimmers wade in on their own. Hand out
  tubes from the hut and watch for dizzy swimmers. The swells keep coming during rescues and there is no wave machine.
  When a shark crosses the buoy line, follow the bell marker to the lifeguard tower and press **E** to call everyone in
  for 150 points. If the shark reaches its target, grab a life ring, walk to the water and swim out to the marked guest.
  For a quick test choose **DEV → Shark sighting** or run `node beach-check.mjs`. The patrol lives in `dist/incidents/shark.mjs`.
  The shore and shark are built in `dist/scene/beach.mjs` and `dist/scene/shark.mjs`. The water uses one grid with its finest
  spacing in the swim zone. The shark is a model (`dist/assets/models/shark.glb`, 9,000 triangles,
  made by `tools/art/people/shark.py` from a Meshy mesh of a picture drawn like the coaches and the dog; `dist/scene/shark-model.mjs`),
  one mesh that swims in its shader, loaded with the beach; the shark of balls stands in while it has not loaded and with `?nomodels`.
  The model's wake is the water's own (a helper at the surface in `w.floaters` with `userData.wake`), with a few drops at the bow
  and off the dorsal fin; only the classic shark has the white beads.

- **The Rooftop Pool** 🌇 (17 October 2026; `ROOFTOP` in `dist/spatial.mjs`, `dist/roof-plan.mjs`, `dist/rooftop.mjs`,
  `dist/scene/rooftop.mjs`, `dist/scene/roof-view.mjs`, `dist/scene/city.mjs`; the creator: "it has to be epic… the Marina Bay
  Sands… infinity pool… umbrellas and chairs… guests… go into the pool, and they chill… they just talk to each other inside the
  pool… margaritas… a DJ set on the far right… the buildings down below… we don't get swimmers in this one… some go and lay down
  in the camastro… the water spilling on the floor"). **Nobody swims** (and since Phase 3 the coach seats every guest at the lift: the water, a sunbed or a cabana, in [Depth and feel](#depth-and-feel-phase-3-20-october-2026)): an infinity pool the length of the roof
  (`ROOF` in `roof-plan.mjs`: 6.8 by 20.4 m, 1.15 m deep), its far edge a knife edge into a catch gutter, a glass rail, and the city
  185 m below. A guest comes up in one of **two lifts at opposite ends** (`arrival.alongZ`: a lift's doors open along the deck, the
  door helper `arrival.at`/`sideOf`/`isInside` that every venue now uses) with a plan of their own (`p.plan`: the water, a sunbed,
  or one and then the other; a Sunbather, a Socialite or a Party animal, `guestType`) and keeps 10 s in hand to leave by closing
  time. **In the water** they stand chest-deep in little groups of up to four and chat (mood up; alone, a guest drifts to the edge
  to look at the city). **On a sunbed** (14 of them, `ROOF_BEDS`, two of them white cabanas the VIPs want) they lie back; getting
  off leaves the bed **messy**, nobody takes a messy bed, and the coach **tidies** it (E, +10); a guest who finds none free waits,
  minds, and gives up. **Margaritas** 🍹: now and then a guest orders one (`problem: "drink"`, the party animals most): one in the
  water wades to the near edge, one on a sunbed waits there; the coach takes a **tray of three** from the bar (E at the bar, the
  BAR button or B) and hands them out (E by the guest: +30, a VIP +60, mood up); one kept waiting grows cross. Two make a guest
  **tipsy** 🥴. **The selfie at the edge** 📸 (from level 2): a guest (a tipsy one above all) wades to the infinity edge, climbs
  up and leans out with a phone (4 November 2026, the creator: "it doesn't look like a selfie"): wading there they move like
  anyone in the water, no phone; only once they stand up on the edge does the selfie start, the **Selfie** clip (the phone in a
  hot-pink case held out at arm's length in front of the face, its lit screen to them, the free hand on the popped hip, then
  thrown up and out, a flash at each snap) and, past half their time, **SelfieWobble** (the knees going, the free arm
  windmilling, the phone still up), the whole body tipping back over the drop as the time runs out (`roofPose` in
  `dist/scene/roof-view.mjs`; the classic figure keeps its arm angles); the coach (who **can wade** in this shallow pool, at half speed, no dash, `wadeable` in
  `dist/coach.mjs`) has a few seconds to talk them down (E, +60, or +35 on the way there). Too late, and **over they go**: −150,
  waist-deep in the catch gutter, waving, and the coach must **haul them back** (E, +40) before, after 18 s, they storm out by the
  service stairs. **The DJ's drop**: every 14 to 20 bars (2 s a bar, the music's own) the set builds to a drop, announced four bars
  ahead; on it everyone in the water jumps and cheers (a hype that lifts the mood), the water slops over the near edge onto the
  deck (wet spots to mop, up to four), and anyone up on the edge for a selfie goes straight over. **The incidents all come**:
  cramps, a poo or a wee (everybody out over the near edge), the fish kid, the cannonball man, the dog, Karen, the power cut (the
  music and the LED wall go dark), drips by nearly one guest in three climbing out (`wetChance` 0.3); no twist that needs lanes, and
  **no Marco** (nobody swims). **Lots of VIPs**: two more than the run's count (`vipBonus`). The roof's numbers come from a stream
  of its own (`roofRandom`), and every rooftop rule is a branch of its own (`venue.roof`), so the other pools play exactly as
  before. **Its song** (`roofScore`) is deep house at 120 BPM in A minor (Am7 Dm7 Fmaj7 Em7), built round the drops the
  simulation has planned (`drops`, handed to the player in the clock's state): a four-on-the-floor kick, off-beat bass and hats,
  pads and a hook; four bars before a drop the bass leaves, a clap roll speeds up, a riser climbs, the filter opens and the last
  half bar is silence; then the drop, with stabs and the octave bass (`roofSection`, `barFilter`). The bot serves the drinks, talks
  the posers down, hauls, and tidies (`check-bot.mjs`), and wades only where its path has to (`check-helpers.mjs`: water costs 2.2
  times the deck). Star targets: `scoreScale` asks 1.7 times the level's up to difficulty 10, 1.3 to 15 and 1.5 after (recalibrated 19 October 2026, below) (the
  margaritas tip well and the VIPs are many: on the plain targets the coach bot made 4.6, 2.5, 2.2, 1.7, 2.0 and 1.15 times the
  two-star target at difficulties 3 to 18, against Splash Park's 2.2, 1.4, 1.3, 1.7, 1.2 and 1.0; calibrated 17 October 2026).
- **The Cruise Ship** 🛳️ (18 October 2026; `CRUISE` in `dist/spatial.mjs`, `dist/cruise-plan.mjs`, `dist/ship.mjs`,
  `dist/scene/cruise.mjs`; the creator: "this is a physics level because we can actually see the ship. The ship is moving left and
  right, not in a rhythmic way, but spontaneously. Sometimes it stays without movement, but then it swings to one side. All of the
  furniture on top, and even the people on deck running or waiting, start to go to the left if the ship leans to the left… a
  multi-use pool. It has two lanes on one half, and the other half is free. People go there and chat… the same mechanics of the
  infinity pool… the same incidents. But right here, the catch is the physics left and right"). **A pool deck at sea**: the camera
  looks forward along the ship from the stern, so her roll tips the deck left and right on screen. The pool lies across the deck
  (`CRUISE` in `cruise-plan.mjs`): its near half is **two lap lanes** (every venue's lane pool: the queue, fins, Marco, cramps), its
  far half **free water** past a rope of floats where guests stand and chat; three rows of eight **sun loungers** (24,
  `LOUNGERS`), the Lido Bar and a hot tub on the far deck, two stairway lobbies at the left end. **Half the guests chill**
  (`chill.share`; never Marco): they are the Rooftop Pool's guests, the same code (`dist/rooftop.mjs` now reads a venue's `chill`
  plan, `ROOF_CHILL` and `CRUISE_CHILL`, and `p.chill` marks a chilling guest), in the free water or on a lounger, ordering
  margaritas (a tray from the bar: the BAR button or B), half as quick to mind waiting as up on the roof (`patience`: the coach
  has the lanes to run too); no selfies, no DJ, no cabanas. **The roll** (`dist/ship.mjs`, a random stream of its own,
  `shipRandom`): calm spells of 9 to 15 s (5 to 9 late in a run) with a faint sway, then a swell leans her over to one side,
  holds her there for 1.4 to 4 s and lets her back, or, a big one now and then, throws her over to the other side first. Small
  swells (3.5 to 6.5°) just happen; **big ones** (7.5 to 9.5°, up to 14.5° late in a run; a third of the swells early, nearly three
  quarters late) are announced 2.6 s ahead: the ship's bell and the foghorn, a banner ("BIG SWELL IN 2!") and the SHIP gauge by
  the lane buttons, which shows the roll all the time. **What slides** (nothing below 3.5°, full from 13°): the **people on the
  deck** (walking, a queue a little less: they brace; back in line when she is level), **the coach** (his walk fights it: harder
  uphill, quicker down; not when he swims, wades or jumps), and **the loungers**, each along its row with friction: they stay put
  below 5.5°, then go, bump into each other and pile up at the row's low end. A lounger out of its place by 0.45 m is **adrift**:
  nobody takes it, a guest lying on one rides along and minds, and the coach **straightens the row** (E by it, 1.2 s, +6 a
  lounger, at most 30). **Into the pool** 🌊: someone on the coping at the end of the pool when a big lean (7.5° or more) slides
  them that way goes in (`fell-in`, at most two a swell, a VIP only from level 6: −40, mood down); the coach **helps them out** at
  the edge (E, +40) before, after 10 s, they climb out by themselves, furious and dripping. **The slosh**: the water rides up the
  low end of the pool (a spring that lags the roll) and, in a big lean, over it: a wet spot on the deck there to mop, once a swell.
  Lap swimmers go faster downhill and slower uphill (they bunch up), and the guests chilling in the water drift to the low end.
  **Every incident comes**; Marco swims here (he has the lanes); no lane-closing twist and no class. Every ship rule is a branch of
  its own (`venue.cruise`, `sim.ship`), so the other pools play exactly as before. **Its song** (`cruiseScore`) is Lido-deck yacht
  pop at 108 BPM in F (Fmaj7 Dm7 B♭maj7 C7): congas, shaker, ride and brush, a walking bass, electric-piano chords on the
  off-beats and the tune on a steel pan, then vibes rolling up the chords; the ship's bell in the first bars (not listened to:
  checked by CPU only). The bot helps guests out, straightens rows when she is level and puts the tray back when there are chores
  (`check-bot.mjs`). Star targets: `scoreScale` asks the level's own up to difficulty 10, 0.8 to 13 and 0.55 after (recalibrated 19 October 2026, below) (on the plain
  targets the coach bot made 1.6, 1.5, 1.8, 1.5, 0.9 and 0.8 times the two-star target at difficulties 3 to 18, against Splash
  Park's 2.0, 1.7, 1.3, 1.5, 1.1 and 1.2; calibrated 18 October 2026).
- **The Mountain Hot Springs** ♨️ (18 October 2026; `ONSEN` in `dist/spatial.mjs`, `dist/onsen-plan.mjs`, `dist/onsen.mjs`,
  `dist/scene/onsen.mjs`, `dist/scene/onsen-view.mjs`; the creator: "a snowy kind of natural hot springs in the mountains… several
  hot springs that the coach waters can assign guests to… the longer they wait outside of the natural hot springs, the colder they
  start to get… a self-hugging pose… the snow monkeys… Coach Waters has to stop them before entering… if they enter, people get
  nervous and they panic… minus points… it's icy on the deck, so the coach slides… the same incidents"). **A terrace in the snow**
  with **four natural springs** (`SPRINGS`: round, irregular basins of 5, 4, 5 and 3 seats, their steps on the walkable rim, flat
  rim stones, boulders round them that the walks go round, `onsenRoute`), the bathhouse at the left end (the guests come out of its
  door), a forest round the far side and the right end. **The springs are the lanes**: SPRING 1 to 4 (the keys, the buttons, a click
  on the water) sends the selected guest to that spring (`sendToSpring`): they walk there, step down into it by its steps, wade to
  a free seat and sit in it to the shoulders, facing the middle, soaking for 22 to 32 s (cut to fit late in a shift: nobody is in
  the water at closing), then out by the steps and home. A full spring refuses another guest; a settled guest stays put. Nobody
  swims here, so **every guest's tag says ♨️ Hot tub** (VIP · Hot tub for a VIP), never Beginner, Intermediate or Pro, as the
  Jumping Pool's hot tub guests' (2 November 2026, the creator: "they're not going to swim. They're just going to chill";
  `p.soaker`, `swimmerLook`), Marco's too (the creator: "marco too, hot tub! no swimming in mountain springs!! only relaxing!!":
  VIP · Hot tub; he just appears, with no message). **The
  cold**: waiting in the snow a guest grows colder by the second (`p.cold`, 0 to 1 in 24 s, `SOAK.coldFull`); past 0.3 it bites
  (`coldPenalty`: up to 1.5 mood a second more, a VIP 1.3 times) and they hug themselves, shivering (the ColdHug clip: the five
  swimmers and Marco); in the hot water they warm up again. **The snow monkeys** (`MONKEY`, their own random stream, `onsenRandom`):
  every 30 to 44 s early in a run (12 to 20 late; the first after 14 to 22 s; one at a time early, up to three late, never two for
  one spring) one comes out of the forest at a random place and makes for a spring (a busy one a little likelier), on all fours,
  stopping now and then to look about. The coach **runs into it** (or E beside it) before it gets there: it scampers back into the
  woods (+40, a save). One that gets there **hops in** (−50) and sits in the water up to its chin, and **everyone in that spring
  panics** (the Panic clip, standing up in the water; their mood falls 4.2 a second, a VIP 1.5 times, and nobody leaves) until he
  **shoos it out** from the rim (E, 0.6 s, +25) or wades up to it. **The ice**: on the terrace the coach's shoes barely grip
  (`venue.ice`: 11 m/s² to speed up or turn, 4.6 to slow down when he lets go, against 58 and 76 on a pool deck): he skates
  (IceSkate), turns wide and slides on (IceSlide; "Sliding on the ice!") about 7 m from full speed; in a spring he **wades** at half
  speed and the ice has no say. **Every incident comes**, in the springs: the fish kid tips his fish into a spring (the coach goes in
  with the net), the cannonball man bombs into one, the dog jumps in, a poo or a wee closes them all (everyone out, skimmed from the
  rim, the water care, reopened), Karen, the blackout; wet spots drip on the rim and freeze. Marco comes for a soak (no swim team,
  no class, no spring to close); a level's daredevils soak like anyone (no trampoline up here). **Its song** (`onsenScore`): a slow
  piece at 72 BPM on the Japanese in scale from D, a drone that changes each bar, a taiko, wind chimes and a temple bell, the tune on
  a plucked koto and then on a breathy shakuhachi (not listened to: checked by CPU only). The bot sends the coldest first to the
  spring with most room (none with a monkey in it), meets the monkeys and shoos them out (`check-bot.mjs`), and steers like a skater
  on the ice (`check-helpers.mjs` `steer`: a velocity it can brake from). Star targets: `scoreScale` asks 1.7 times the level's up
  to difficulty 10, 1.5 to 15 and 1.7 after (recalibrated 19 October 2026, below) (nobody swims laps, so a spring never jams: on Splash Park's targets the coach bot made
  3.1, 1.9, 1.7, 1.7, 1.9 and 1.3 times the two-star target at difficulties 3 to 18, against Splash Park's 2.2, 1.2, 1.1, 2.2, 1.3
  and 0.65; calibrated 18 October 2026).
- **The Jumping Pool** 🤸 (24 October 2026; `DIVE` in `dist/spatial.mjs`, `dist/dive-plan.mjs`, `dist/dive.mjs`,
  `dist/scene/dive.mjs`, `dist/scene/dive-view.mjs`; the creator: "an open-air country-club complex… one large, deep rectangular
  pool… no lanes… two diving stations on opposite sides… LOW: a flexible springboard… MEDIUM: a rigid platform… HIGH: a rigid
  platform reached by stairs… green, yellow and red… some guests look confident but are actually beginners… the existing
  cramp-rescue mechanic… No chlorine problem here!! no poo or vomit here!!… LETS ADD A HOTTUB… we do have poo and pee problem
  here… add leopard man and carl as jumping NPC. not incidents!!!… make sure that player can make a mistake an assign the beginner
  to the highest platform and that will increase the failed by a lot!!… an adnvaceed assign to a low end creates frusstration and
  little points… a nice gravity system here so the jumps are random and funny"). **A deep pool with a diving station at each end**
  (`BOARDS`, `boardAt`): at each end, side by side, the green **LOW** springboard (1 m, it bends and throws), the yellow **MID**
  platform (3 m) and the red **HIGH** platform (6 m), each with its own stairs from the deck and its own line at their foot (four
  places, `LINE_MAX`; past three it is crowded, `LINE_ROOM`). The guests come in through two garden gates at the near corners
  (`alongZ`, as the rooftop's lifts) and wait on the lawn. **The heights are the lanes**: LOW 1, MID 2, HIGH 3 send the selected
  guest to that height, to whichever of its two boards has the shorter line (`chooseBoard`, `sendDiver`); a guest walking to a line
  or standing in one can be sent elsewhere. **The boards open as the shift goes on** (the creator: "Opening: low only. Medium
  opens. High opens."): LOW from the start, MID at an eighth of the shift (8 to 25 s), HIGH at about a quarter (18 to 55 s), each
  announced (`DIVE_TUNING.opens`); until MID opens only beginners come, until HIGH no Pros. **A dive** (`tickDiver`): along the
  line, up the stairs, out along the board (slowly when frightened), a moment at the edge, then off: **gravity does the rest**
  (`planJump`, its own random stream `diveRandom`): every jump has its own launch (the springboard throws them 4.3 to 5.4 m/s up,
  a platform a hop of 1.8 to 3.1, a frightened diver barely 0.5), its own reach out over the water, its own drift, and falls under
  g = 9.8 into a landing spot of its own; its style is the diver's (a beginner's pencil jump or header, an intermediate's pike, flip
  or back flip, a Pro's double, triple or twisting flip off HIGH, Carl's cannonball), and **its outcome is drawn from the height
  against the skill** (`outcomeOdds`): at the right height mostly clean (66 to 68%), sometimes splashy, a belly flop now and then,
  a wipeout 7% off a platform; **one height too high: 40% wipe out**, 8% chicken out; **a beginner on HIGH: 70% wipe out**, 12%
  chicken out, 4% clean (a little more as the run goes on). The outcome sets the spin: the scene turns the diver through the turns
  the style means plus or minus how far from straight the entry ends (clean within 0.045 of a turn, splashy 0.07 to 0.14, a flop a
  quarter, flat on the water; a wipeout half a turn or more off, flailing), tucked and opening out, so no two dives look alike.
  **The points** (`scoreDive`): 120, 170 and 240 for LOW, MID and HIGH, +40 for a clean entry at the right height, ×0.75 splashy,
  ×0.45 a belly flop off the springboard (funny and harmless), ×0.4 a smack off a platform (it stings, −25 mood); **too low**: a
  bored pencil jump, ×0.35 one height under (×0.2 two) and 30 (50) mood gone, "Boring…" (a Pro on the springboard earns about a
  sixth of a clean HIGH dive and is cross); the usual bonuses for a happy, quick or VIP guest. **The failed jump** (`failed`): an
  uncontrolled tumble, a huge splash, −150 off MID, −220 off HIGH, and the diver winded in the water: **the cramp's rescue**, no new
  system (`sim.rescue.kind` `dive`; the ring, the swim, the ladder); anyone landed on needs a ring too. **When the time runs out** a jump
  already in flight lands before the shift ends (its points count: `DivingBoards.holdsClock`), and nobody new leaves a board. Out by a ladder, a rescued
  diver lies down on a free massage bed (`diverRescued`, `Massage.request`) or goes home. **A chicken** climbs back down (−60, the
  guest lost). **The landing**: a diver jumps only when the water below is clear (`landingClear`, `LANDING.reach` 1.5 m: a diver
  swimming out, a rescue, the coach); waiting at the edge they grow cross (the 🤸 "Clear the landing!" alert) and after 11 s jump
  anyway. **Waiting**: in a line a guest loses mood at about a third of the queue's pace, a bored Pro faster, everyone faster when
  the line is past three. **Show-offs** 😎 (from level 4, about one guest in six): they say they are Pros and the tag says
  "Show-off (Pro?)"; 60% are beginners, 15% intermediates, 25% really Pros. E beside one (0.6 s) checks them (`checkGuest`,
  `stats.checked`); believe one and send them HIGH, and it is a beginner on HIGH. **Line-cutters** 😤 (from level 5, every 26 to 44
  s when a line has two or more): the last in a line pushes to the front and argues there for 7 s, the line crosser by the second;
  E beside them sends them to the back (+40, a save: BACK OF THE LINE!), or they win and go first and the line is crosser still
  (`updateCut`, `sendBack`, the `line-cut` incident). **The hot tub** ♨️ (TUB, key 4, a long rectangle on the narrow near side by the coach, with the massage beds): a guest in five comes only for it (they say
  so, their tag ♨️ Hot tub, never a swimmer's skill; a diver sent there or a soaker sent to a board is refused), six seats, 20 to 30 s soaking; **only its guests have tummy
  trouble** (a third of them from level 3, a wee or a poo, `peeShare` 0.45), and a floater closes the tub, not the pool: the
  skimmer, the water care and the tub reopened as in the springs. **No chlorine, no poo and no vomit in the diving pool** (nobody
  who dives is sick, needs fins or cramps). **The massage corner**: two beds side by side (`MASSAGE_BEDS`, `fixtures.massage` and
  `fixtures.massageMore`; `dist/incidents/massage.mjs` keeps a session per bed, `tablesOf`): the massage incident can come here, and
  a rescued diver takes a free bed. **Carl and the leopard man dive** (not incidents: no Carl, fish kid or dog incident here,
  `venue.skips`): Carl or the leopard man (by the seed) comes as the guest at about 45% of the arrivals, the other at 78% from level
  9, an intermediate or a Pro (drawn), and does a **cannonball** (the leopard man often a flip into one, `flipball`): +60 at the
  right height, a splash that soaks the deck by the edge. Every other incident comes (Karen, the blackout, wet spots; the fish never),
  and Marco dives (an intermediate or a Pro; a triple). **The big moment** is **THE DIVE SHOW** (`showcase`): five big guests at once
  and 40 s to land them clean. **Its song** (`diveScore`): a 126 BPM swing in B♭ with a brass stab and a slide whistle (not listened
  to: checked by CPU only). The bot sends each guest to the height they can take and soaker to the tub, checks show-offs and sends
  cutters back when proactive, and rings wipeouts (`check-bot.mjs` `manageDive`). Star targets: `scoreScale` asks 2.2 times the level's up to difficulty 11, 1.5 to 13 and 1.7 after (calibrated 24 October 2026: on the plain targets the expert coach bot made 3.4, 2.9, 3.2, 1.9, 2.0 and 2.2 times the two-star target at difficulties 3 to 18; on these, 40 fresh shifts at difficulties 3 to 20 all passed, at 2.5 stars on average and 1.1 to 1.9 times the two-star target, about where Splash Park's and the Lagoon's bots sit).
- **VIPs in every shift** (the creator, 16 October 2026: "always"). `vipCount`: one even in the gentle first minute, two from the
  next shift, one more every three shifts, at most six; the Aquatic Centre one more. In free play every level that had none gets
  them too (one, and one more every six levels: `freePlayGuests`). A served VIP is worth +150 and a lost one costs 300: with more of
  them the coach bot scores a little more in every pool, and the pools stay level with each other.
- **Marco "the Missile" everywhere** (the creator, 16 October 2026: "more than half the time, in every location"). He always swims at
  the Aquatic Centre, and in 66% of the shifts of every other pool (the Cruise Ship's lanes included, and a soak at the Mountain Hot Springs) but the Kids Pool and the Rooftop Pool, where nobody swims
  (`STAR_CHANCE`, `MARCO` in `dist/sim.mjs`; raised from 60% when the Rooftop Pool joined the draw, so he still swims in more than
  half of all shifts), at a moment of his own. Free play has him in 66% of its shifts (not in level 1, whose four guests are written),
  drawn from the shift's seed; the shift's record keeps the guests it added (`guests`), so `tools/replay.mjs` builds the same
  shift, and a trial or a hunt (which replay old recordings) has none.
- **The shifts are built, not written** (the **incident director**, `directShift`): the level is the blueprint (its length, crowd, star
  targets and features). **How many incidents** follows the shift's length (25 December 2026, `incidentCount`): one in a minute, two
  in 90 s, three in 120 s or more, four from week 3 in the long ones (150 s or more), one more for a budget (a mystery, a rule, a
  perk) and for the weeks past the last band. Never the same kind twice in a shift while another is free. **A pool's own
  incident** (the massage, the influencer, the leak) comes in about three shifts in five at those pools (`OWN_SHARE`), never every
  shift (the creator, 5 November 2026); the shark patrols every ordinary beach shift. Windows are laid out round the big moment
  (`BIG_ROOM`), and twists from the ones the pool allows (the storm only at the Sunset Lagoon, the aqua class only at the club).
  **A fair mix** (the creator, 17 October 2026: "too many dogs… I never got Karen… I never got the cannonballs"): the five have the
  same weight, an incident that came in the last shift is less likely (×0.4) and one from the shift before a little less (×0.7),
  never ruled out, and one that came in both hardly ever (×0.02: no Karen three evenings running) (`RECENT`). The same week always draws the same shifts (its seed), so a shift can be replayed from a report.
- **The opening** (25 December 2026, `OPENING`, the creator: "it should feel like we keep adding another layer of complexity"):
  until all five have been met, every shift adds something on top of a new pool, in `INCIDENT_ORDER` (change that one list to
  change the order: dog, fish kid, cannonball man, power cut, Karen): the first shift after the lessons meets the 1st (level 3,
  90 s), the next the 2nd and 3rd (level 4, 120 s), the next the 4th and 5th (level 5, 120 s); from the second, one they know comes
  too. **What else is new waits its turn** (`later`): the first of them, already a new pool with more lanes, a dog and a wet floor, has no
  big moment, VIPs, tummy aches, high tens or nerves (a tester's had about ten new things in 90 s), the second all but the last two, the
  third everything; the first's star targets follow (`stars`). It goes by what is known, not by the day or the run: a coach who lost week 1, or played lesson 3 twice, carries on where
  they were. A pool that leaves one out takes the next, and what never started comes the next shift. Each is in the draw for good
  once met (`known`, kept across runs); a coach who knows all five has the director above.
- **The cards.** Before each shift the player picks a gig: a **Regular day**, from Wednesday a **booking** (tour group, stag
  party, kids' party, night swim: more trouble, better pay; only those whose trouble the player has met) and from Friday sometimes a
  **Mystery gig** (one more incident, ×1.3 pay, maybe the next surprise). A card's payout multiplies the pay, never the points, so
  a riskier gig is no easier to star (see Bookings).
- **Marina's wishes.** Every shift comes with two of her wishes (make N swimmers happy, nobody storms off, a happy streak, two stars, no
  collisions, a short wait, the mood, stop trouble early, clean water, the VIPs, trampoline flips: only those that fit the shift), shown
  before it and ticked on the results: each one met pays extra into the Date Fund (never in a shift that served nobody). Marina never walks onto the deck: she is in her texts,
  her wishes and the full-screen scenes.
- **The shop: one money** (Phase 2, 19 October 2026, the creator's choice; until then perks cost tips, a second money that never
  touched the fund). **Since 14 November 2026 the shop is a pick after a shift** (three perks after every shift passed, one to
  take, a build of six that lasts the run: "The fun plan, built"); what follows is the shop as it was, whose twelve perks are
  still in the deck at their prices. Between shifts the pool shop sells three perks for the rest of the week (running shoes, turbo whistle, shady
  benches, stretching poster, tummy alarm, megaphone, a No dogs or No bombs sign (offered only once that incident has been met), a
  tip jar (every VIP served tips $5 for the date), Marina's lucky charm, a local sponsor, a safety net that makes a failed shift pay
  half; 🎲 new stock for $10), **paid out of the Date Fund**: $20 to $40 in week 1, times the week's pay after (`perkPrice`), about
  half a shift's pay. Spend now to earn more (the sponsor, the tip jar and the charm pay back in a few shifts), or save for the date.
  The shop shows the fund, the pace and what each perk leaves in it; nothing is bought on credit. Marina's texts come once each, on
  the way up (`week.peak`). The perks the simulation reads are `perks` in
  `PoolSimulation` (1 for each, so without them the game is exactly as it was).
- **The dates.** Ice cream on the pier, movie night, dinner by the lagoon, the ocean trip, then new ones (picnic to sailing) for as long
  as the run lasts.
- **Marina's scenes** (`dist/marina.mjs`): the invite at the start of each week (the first with the prologue), the date when the fund is
  full, a rain check at game over. Each shows its still (`ART`) until a video is named for it in `VIDEOS`
  (`"date-icecream": "assets/video/marina/date-icecream.mp4"`, a file under `dist/`): then it plays full screen with its caption and
  moves on when it ends; a video that cannot play falls back to the still.
- **Free play, like a level select.** Every level a run passes opens on the level map (`unlocked` in the week save, copied into the
  map's records), for good, and the **🗺️ Free play** link shows the map with its own START and a **◀ The week** button back. Free
  play is the old campaign map (levels, drills and bookings, played on their own, outside the week). `?unlockall` opens every level
  for a test.
- **Saved** in `pool-panic.week.v1` (a save the desktop app keeps): the week of the run, the incidents met (those that really
  started in a shift, `summary().met`, not those only planned), the dates had, the runs
  played, the best week and fund, the levels opened, the week in progress. Leaving in the middle of a shift loses nothing: the week waits
  at that shift. A save from before the restructure (`v` under 2) keeps what was met and opened, and starts a new run.
- **Balance** (`week-check.mjs`, the coach bot through three weeks): it passes every shift of each and fills the fund each week.
  **Not verified:** how it feels to a person, which only playtests can say (the ramp, the goals and the prices are the first numbers to
  tune).

### Online co-op: PLAY WITH FRIENDS (22 October 2026)

The creator: "two secondary characters … a senior coach, and … a female, also a coach, same style … No mouths … everything that the
coach has, the struggles and everything … choose the characters like Overcooked … in the main menu screen, the multiplayer option …
it has to be very, very simple … in single-player, you're always Coach Waters, and for multiplayer, the host can pick whatever … if we
are two players, the scaling of the swimmers and incidents increases, and if we are three players, we increase again." Online, up to
three, over Steam.

- **The coaches** (`dist/crew.mjs` `COACHES`): **Coach Waters** (whom a single player always is), **Coach Brooks** (the senior coach:
  shorter and rounder, grey hair and moustache, navy cap and polo) and **Coach Rivers** (a young woman coach: yellow cap and polo with
  teal trim, a ponytail). Both new coaches were drawn with GPT Image 2.5 in Coach Waters' style, no mouths, made 3D with Meshy 7,
  rigged on Coach Waters' 24-bone skeleton (`rig_from_template.py`) and given **every one of his twelve clips** (`retarget_clips.py`:
  Run, Walk, the idles, Swim, SwimRing, Panic, IceSkate, IceSlide, Startle, FreakOut, Haul), Brooks with Carl's belly bones and his arms
  kept off his belly (`belly_bones.py`, `belly_jiggle.py`, `clear_limbs.py`), both grounded, and **his face**: `coach_face.py` now
  finds a face at another height (from the top of the model), takes `--no-stache` (Rivers: the moustache's three bones are kept and
  move nothing, so every coach has the same 18 face bones and nine expressions) and `--eye-grow` (Brooks' painted eyes bulge more:
  1.1). Files: `dist/assets/coach-brooks.glb`, `coach-rivers.glb`, and the portraits the character select shows
  (`coach-waters|brooks|rivers.webp`). `rig-check.mjs` holds both to the shared skeleton, every retargeted clip and the face; renders of
  every expression and clip were checked by eye here.
- **Two more coaches (23 October 2026)**, the creator: "one more coach, but without a mustache … a lot of tattoos, but it needs to
  have coaching cloth, same as others … like the tough coach. And … one more female, maybe with an afro, no cap." **Coach Storm** (the
  tough coach: a shaved head, heavy brows, no moustache, both arms in full tattoo sleeves and a tattoo on his neck, a charcoal polo with
  lime trim, black shorts with a lime stripe, the whistle) and **Coach Fontaine** (a big afro and no cap, gold hoops, a violet polo with
  mint trim, white shorts with a violet stripe). Made the same way (GPT Image 2.5, Meshy 7, Waters' skeleton, all twelve clips,
  `clear_limbs.py` for Storm's big arms, grounded, the face), at the end of `COACHES` so the crews' default picks are unchanged: five
  coaches to choose from, three at most in a crew. The face needed two new options in `coach_face.py`: `--brow-y LO,HI` (where the
  painted brows are looked for, in Waters' metres; Storm's sit higher) and `--brows-from-eyes` with `--brow-height` (Fontaine's painted
  brows are fine lines right under the afro's dark edge, which the brow finder took for a brow: her new brows are put where Waters' are
  over his eyes, finer, and nothing is painted out); a white texel next to a brow is painted out with it unless it is on an eye (the
  light edge Meshy baked round Storm's jutting brows). Files: `coach-storm.glb`, `coach-fontaine.glb`, `coach-storm|fontaine.webp`;
  both are on the Anim Bench, and `rig-check.mjs` holds them like the others (Storm's arms and legs, and Fontaine's knees by half a
  degree, as `clear_limbs.py` turned them: `adjusted` in the manifest). Every expression and the clips were rendered and checked by
  eye here; neither has been seen in a shift over Steam.
- **The grumpy coach (23 October 2026)**, the creator: "one more coach a grumpy overweight coach!! Make sure rigs and animation are
  similar to leopard man!! No mouth..use carl as reference." **Coach Marsh**: as round as Carl (whose T-pose picture was the second
  reference, with Coach Waters', for GPT Image 2.5), 1.66 m, bald with a grey-brown fringe, heavy scowling brows, no mouth and no
  moustache, a bottle-green polo with orange trim stretched over the belly, navy shorts with an orange stripe, the whistle on the
  belly. Rigged **like the leopard man and Carl**: Waters' skeleton plus the three belly bones (`belly_bones.py`), all twelve of Waters'
  clips, the belly's lag, bounce and breath baked into every clip (`belly_jiggle.py`, Startle played once), the arms swung out of the
  belly and the knees' bend cut where a shin would go into it (`clear_limbs.py --arm-max 62`; Swim more gently, `--arm-max 35
  --overlap 0.04`, or its stroke would no longer reach down past the body: a forearm brushes the belly under water), grounded; no
  Cannonball (he is a coach). His face has the 18 bones and nine expressions, and a **resting scowl**: `coach_face.py --temper` keeps
  a coach's own resting face in the `Face` bone's extras (his: the brows down at the middle, heavier lids) and
  `dist/scene/coach-face.mjs` lays it over every expression (`expressionFor(name, side, temper)`; the lids only where an expression
  leaves them open, so a fright still opens his eyes wide). Six coaches to choose from now, three at most in a crew. Files:
  `coach-marsh.glb`, `coach-marsh.webp`; on the Anim Bench; `rig-check.mjs` holds him to the skeleton, the clips, the belly bones and
  the face (his arms turned by up to 62 degrees, `adjusted`), `coach-face-check.mjs` the temper. Every expression and the clips were
  rendered and checked by eye here; he has not been seen in a shift over Steam.
- **The menu** (`dist/coop-ui.mjs`, the way Overcooked does it on Steam): PLAY WITH FRIENDS opens a window; **Host a shift** opens a
  friends-only Steam lobby of three; empty slots have **＋ Invite a friend** (the Steam overlay's invite). A friend joins from the
  invite, from **Join Game** on the host in Steam's friends list (the host's rich presence carries `+connect_lobby`), or by starting the
  game from the invite (`+connect_lobby` on the command line, `desktop/steam.cjs` `launchLobby`). Everyone has a slot with their coach,
  ◀ ▶ (or the arrow keys) to change it (**one each**: a coach someone has is skipped) and READY; the host picks the pool and difficulty
  (any pool the host has opened, as in FREE PLAY; every one in dev mode) and **Start the shift** once everyone is ready. After the
  shift everyone has the same results; **Back to the crew** returns to the lobby, **Leave the crew** to the menu.
- **The shift** is a free-play shift at the host's pool and difficulty, the same on every machine (built from the pool, difficulty,
  seed and the host's met incidents), with a coach per player. The simulation holds `sim.coaches` and an `actor` (whose coach `sim.coach`
  is); every input method is unchanged and `inputAs(i, name, …)` plays another player's; each incident's per-tick part runs as the
  coach carrying its item or the nearest (`focus`), the deck physics and the monkeys see every coach, the life rings remember who holds
  each. A single coach plays and replays exactly as before (replay-check's hashes unchanged).
- **A player who leaves** mid-shift: their coach stands where he is until they come back, and what he held falls where he stands
  (`standDown`, an input of the host's; chaos.mjs `letGo`; until 25 December 2026 it stayed in his hands, and with it the only mop). A
  slip or a fall in the river is told only on the screen of the player whose coach it was, and every player's own record of the shift
  plays again, so guests see their highlight too (`tickShift`: a guest's recorder counted every tick twice). All in `net-check.mjs`.
- **More of everything for a crew** (`crewConfig`, `CREW`): two coaches get 1.15× the guests, 1.5× the coaching tips, 1.05× the fins
  asks, 1.6× the incidents and one more at once; three get 1.3×, 1.9×, 1.1×, 2.2× and one more at once. Not many more guests: the lanes
  hold a shift's guests and an overfull lane makes its swimmers walk out, whoever is on the deck (a crew of bots lost 20 guests a shift
  with 1.9× the guests); the extra work is in the asks and the incidents, which more hands can answer. The star targets are 1.15× for
  two and 1.2× for three, measured with crews of coach bots (`check-bot.mjs` `CrewBot`: each bot a coach, a job nobody else is on,
  every frame its turn) over ten levels and three seeds: average stars 1.37 alone, 1.43 for two, 1.33 for three. (Since 25 December
  2026 the guests and the stars of a crew are `CREW_FLOW`'s, "Always something to do" below; the asks and the incidents still these.)
- **The network** (`dist/net.mjs`): the shift is seeded and ticks in fixed steps, so the host plays it for real and shares only the
  inputs: every player's input is applied on the host and stamped with the tick it came before, sent to the guests three ticks at a time
  (20 a second) with a hash of the shift every two seconds; each guest plays the same shift and applies the same inputs before the same
  ticks, a few ticks behind the host, so every machine shows the same shift (about 2.5 KB a second for three players). A guest's own
  input waits for the host; its coach is drawn a little ahead meanwhile (`Predictor`, render only). Only input methods with plain
  arguments are accepted from a guest. A guest who drops leaves their coach standing; coming back (same name), they get the whole log and
  play it through in a second. Other builds are turned away at the door (`PROTOCOL`, the build's commit). A co-op shift never pauses
  (the menu opens over it). Guidance toasts are the player's who pressed the key (`event.by`).
- **Steam** (`desktop/steam.cjs` `createNet`, `desktop/preload.cjs` `desktop.steam.net`, `dist/steam-net.mjs`): lobbies through
  `steamworks.js` matchmaking (friends only, three), the overlay's invite, `GameLobbyJoinRequested` and `+connect_lobby`, messages over
  Steam's relayed P2P (reliable, JSON), sessions accepted only from the lobby's members and messages read only from them.
  `desktop/steam.config.json` is still Valve's test app 480, which is enough to try lobbies and P2P between two Steam accounts.
- **The scene**: every coach in his own model, clips and face, each with his own moments (a startle is his own); the others wear a ring
  in their coach's colour and their player's name.
- **Verified here:** `net-check.mjs` (a host and two guests over an in-memory network with up to 18 frames of latency and jitter, random
  inputs from all three through whole shifts, every guest's shift the host's at every hash and at the end; a rejoin; the lobby's rules;
  crews of bots through whole shifts), `desktop-check.mjs` (the Steam bridge against a fake `steamworks.js`), and in Chromium two windows
  of one browser over a BroadcastChannel (dev mode: host, join, pick, ready, start, both coaches moving, both windows the same shift).
  **Not verified:** two machines over Steam. That needs two Steam accounts on two machines (the creator's Mac and Windows PC), with
  tester builds: host on one, invite the other, play a shift (desktop/README.md, "Try co-op over Steam").

### The main menu: the Old Town Baths before the doors open (20 October 2026)

The creator: a new 3D level behind the menu, "right before the coach opens the doors to the venue", a brand-new venue, a static camera,
Coach Waters walking slowly right and left at the back, the pool "with a layer of black, a little bit, not too much", "pretty indie
AAA", the calm before the storm; everything the menu had kept but sorted differently; Settings and Credits; music and sounds. Since 26 December 2026 the wall's relief, deck, basin and palms are built round the
painting and the stage goes through the picture pipeline ([The new look](#the-new-look-26-december-2026)).

- **The stage** (`dist/scene/menu-stage.mjs`, drawn by the game's own renderer while the menu is up, in place of the venue): the
  Old Town Baths at five to seven. The far wall is a painting (`assets/menu/hall-wall.webp`, GPT Image 2 with a style reference:
  arched windows on a sunrise, bunting, a clock at seven, OPEN 7:00, and the first guests' shadows waiting behind frosted doors),
  shaded in its shader so the room is dimmer up high and at the corners and warmer round the doors. The middle window, high over the
  doors, shows only sky (2 January 2027, the creator's: the roofs that had been painted along its sill were a mistake, and only the
  two side windows look out on the town): an image edit's sky, taken through a mask of those two panes (`tools/art/menu/sky.py`). In
  front of it everything is 3D:
  the tiled deck and side walls, the coping, three lane ropes riding a slow swell, light shafts from the windows, dust in them, and
  Coach Waters (his own model and clips: Walk at a stroll, IdleScan, IdleScratch) pacing the deck, stopping at the ends to look over
  the pool, sometimes at the doors. The water is a planar mirror (the hall drawn again from under it into a half-size target, only
  what is above the water) seen through a layer of black that lets the mirror show most at a glance: the windows, the doors and the
  coach are in it. One camera, never moving; on a wide screen the view slides right so the doors stand beside the menu's column, and
  a narrow screen gets a wider lens so the coach's walk still fits.
- **The guests behind the doors** (21 October 2026, the creator: "make this a reality"). The doorway is cut out of the painting and
  behind it is a real morning: paving, a bright sky over the town, the doorway's reveal, and seven guests waiting for seven o'clock
  (`GUESTS`): since the creator's second look (21 October 2026) the famous faces, the leopard man on the left and Cannonball Carl on
  the right, Marco "the Missile" in the middle with his watch, Valentina warming up, and three of the swimmers; the fish kid is gone
  (his bucket came through the closed door) and so is Karen. Each plays the clips they wait with in a shift's queue (IdleScan and
  IdleScratch, Marco's WaitWatch, Valentina's WaitWarmUp), impatient: one of their own clips now and then, a shuffle of a step or two
  and back, a look round (`updateGuest`). Everyone stands at least half a metre behind the doors, the two round men 0.7 m, and a
  shuffle never brings anyone nearer (`CLEAR`), so nothing of them comes through the glass. Their models are the game's (the swimmers
  load for the game anyway; the four figures, `GUEST_FIGURES`, are the files their shifts load, fetched with `loadFigure`); each
  comes in as it arrives.
  Through the doors they are only shadows: each frame the guests are drawn alone, black on white, from the camera into a half-size
  target (the mask, `renderMask`), and the doors' glass (the leaves' shader, `uLeaf`) reads it where it stands on the screen, blurred
  over a ring of taps, in the painting's colours: warm cream glass, deep brown shadows. So the shadows move as they do, and the water
  mirrors them too. The leaves have glass both sides and a brass push bar across each.
- **His feet** (7 November 2026): putting his lowest sole on the deck every frame (and contact shadows, a sharper door shadow) was
  tried for a gap the creator saw under him, and taken back the next day: "it broke the legs". Re-snapping his height each frame
  dropped the whole body by up to 2.5 cm whenever the lowest sole went from one shoe to the other, a jolt at every step. Do not
  ground him per frame; his clips stand on y = 0 at rest (measured) and lift up to 2.4 cm in the walk.
- **Everything on the stage answers a click** (2 January 2027, `dist/scene/menu-play.mjs`). A click or a finger on the picture
  (never on a button, the logo or an open window) does something small and physical, and every reaction ends by itself and leaves
  the stage as it was. **The coach**: a fly comes in, buzzes round his head, he stops, follows it with head and eyes, swats,
  misses, claps, opens his hands, and it sits on his cap until he shakes it off (`menu-coach-play.mjs`: the path is one table,
  `FLIGHT`, timed to the clip `SwatFly`; without that clip his IdleScratch and Startle stand in); the next clicks are a start and a
  wry look, then the fly again. **Palms** sway from where they were pushed and now and then drop a leaf; **the water** rings and
  bends its mirror; a **lane rope** dips and the wave runs along its floats; the **mop** falls, and hops back after a click or nine
  seconds; the **bucket** rocks and slops; the **clock's** hands whirl and come back with a ding; the **bunting** waves from the
  place touched; the **ring** and **towels** swing; the **OPEN sign** drops off one screw and swings back; the **doors** rattle and
  a guest or two comes closer; **birds** cross a window; a click on the **deck** sends the coach for a look; a **wall tile** tinks
  and glints. Picking is the camera's ray against plain shapes, never the models; a hand cursor shows over what can be touched
  (not the deck and the tiles, which are nearly everywhere). `dist/menu-tap.mjs` is the page's side, and in a browser the first
  click both lets the sound begin and gets its reaction. With reduced motion the reactions are smaller and the clock does not
  whirl. Its sounds go through `audio.menuTap(name)`: the recording `menu-<name>` when there is one, else a synthesised stand-in.
  START ends them all (`reset()` restores); at rest nothing of it is drawn or stepped but the sign, which is now a slab of its own.
  The pool that is built behind the stage takes no mouse meanwhile (`world.unseen`, scene.mjs `bindInput`): it used to answer the same
  click with a message over the logo, and the wheel zoomed it for the next shift.
  `menu-play-check.mjs` holds it: each thing hit on four screen shapes, each reaction ending and leaving the stage as it found it.
- **START** (once the shift is chosen, from the week or from FREE PLAY): the coach runs to the doors and turns to them, the view
  glides back to the middle, the doors swing open (1.3 s) and there the guests are, as they are, lit by a warm fill from the hall; they
  turn to the doors and step up, casting shadows into the hall now, while the coach sees who is coming, spins round and runs at the
  camera to the pool's edge (since 6 November 2026, the creator: stepping aside to the right "is a little bit weird… starts running
  towards the camera, and that's where it ends"; and the morning through the doors a third as bright as it was, its picture dimmed as
  they open, so the doorway and the pool's reflection of it no longer burn out to white); then the light fills the
  screen and the shift's countdown comes up behind it (about 3.5 s in all; a click goes straight to the doors; reduce motion, a restart
  and the crash hunt's trials start at once; should the stage stop drawing, a watch starts the shift anyway). If the stage cannot load
  (12 s at most, the loader up meanwhile; one that comes later still takes its place) or stops drawing, a plain backdrop
  (`#menu-art`) is behind the menu: never the old menu's picture of the coach at his pool, and `?oldmenu` is gone (2 November 2026).
- **Straight to the 3D menu** (2 November 2026, the creator: "whenever you open, let's go to the main menu… we don't ever show the
  old one"). The loader ("Filling the pool…") stays up until the menu's 3D stage has drawn its first frame (`revealGame` in app.mjs,
  30 s from the page's start at the very most, and then the plain backdrop is put up first: never the pool, 24 December 2026): the three frames that warm the scene up draw the pool behind them, which a slow first launch (shaders compiling)
  used to show for a moment as a pool with its swimmers and no menu. Measured in the desktop app here (Electron, software drawing):
  the loader, then the menu over the Old Town Baths, nothing between.
- **No first screen** (21 October 2026): CLICK TO ENTER is gone at the creator's word. The menu comes straight up and its music with it.
  The desktop app plays sound at once. A browser does not let any page play sound before the player's first click or key (Chrome
  lets a page that was clicked play at once after a reload); the game tries at load, takes every event a browser counts as a click
  (a touch's is its end), the fade-in waits with it, and while a browser holds the sound the menu's bottom corner says *Click anywhere
  for sound* (`watchSoundHold` in app.mjs; it never shows in the desktop app). The column comes in a line at a time.
- **The column** (`dist/title.mjs`): the logo at the top left and the choices at the bottom left (the creator, 21 October 2026),
  the logo whose one moving detail is a drop of pool water that gathers under it, falls and rings
  out every seven seconds, "By Phatty Acid Generative Studios", then START (always START, never CONTINUE: START shows the week, in the
  shift picker), FREE PLAY, COACH'S LOCKER, SETTINGS, CREDITS, and QUIT in the desktop app. The week's lines and days are not on the menu
  any more (21 October 2026; week-ui.mjs still fills them, hidden). A click on the dark round any window of the menu or of the ⚙ menu is
  its back button (`BACKS` in title.mjs: Settings, Credits, the locker, FREE PLAY, the shift picker, the bookings, Help, the pause menu). A hover or the keyboard's focus brightens a word, spreads its letters and draws a line under it, with a soft tick; a press
  clicks. Under it one tip a visit (a new player's first line says what the game is instead). The swimmers' models now load behind
  the menu: START reads LOADING 42% until they are in (12 s at most, then the classic swimmers stand in until they arrive); a trial or
  a hunt waits for them as before so every test plays the same characters.
- **Music** (`dist/audio.mjs` `startMenu`): two tracks made with ElevenLabs Music and looped seamlessly offline (an equal-power
  crossfade of the end into the start), with the empty hall's ambience under them (ElevenLabs Sound Effects): the theme when the game
  opens, and after a shift the second track, quieter (70%) and fading in over 6 s. The music fades out over 1.2 s as the doors open.
  The loop runs between the first and the last sound in the file, so an mp3's padding never makes a gap. The hover and click sounds
  are ElevenLabs Sound Effects too (`assets/audio/ui-hover.mp3`, `ui-click.mp3`).
- **Settings** (from the menu, and from ⚙ in a shift): master, music and effects volumes (music and effects are now two mixes under the
  master; the shifts' songs and the disco's are music, everything else effects; heard as a slider moves), brightness (the exposure of
  every venue and of the menu), film grain (a fine moving grain over everything, 20% to start), graphics quality and on-screen controls
  (moved here from Help), full screen, **Limit frame rate** ("Limit to 60 fps" until 24 December 2026; on by default since 3 November 2026: a 120 Hz or faster screen otherwise
  draws every frame twice as often; "Performance", below), in dev mode the **Look tuner** (F9; "The Look tuner", below), reduce motion (Settings' choice or the system's), and the Coach Cam: its view on or off
  (since 30 October 2026, the creator: "a settings change to coach view so I can toggle in and out"; the same switch as the shift
  card's and V, `setCoachCam` in app.mjs: a shift under way changes view at once; still off at every launch), its mouse sensitivity
  and Invert Y. They are kept with the other preferences (`pool-panic.settings.v1`, which the desktop app already saves).
- **Credits** roll by themselves (a wheel or a key takes over): a game by Gus Garza, Phatty Acid Generative Studios; made with Claude;
  built on three.js (MIT), Blender, Electron and Chromium, steamworks.js and the Steamworks SDK, Meshy and Tripo, GPT Image (OpenAI)
  and Nano Banana (Google) through fal, ElevenLabs (music, sounds and the coaches' yelps) with Whisper checking that no coach says a word, and the two typefaces, then
  where the licences are (since 24 December 2026: `dist/assets/LICENSES.txt`, with steamworks.js's and Electron's texts and a pointer to
  three.js's, the fonts', `LICENSE.electron.txt` and `LICENSES.chromium.html` beside the program). The making of it in numbers, counted on 20 October
  2026 and long out of date, is `.credits-stats`: it shows on the web and in tester builds and is hidden in both Steam builds (`LOCKED`, dist/channel.mjs). The game is not made with Unity, so Unity is not credited.
- **FREE PLAY** (21 October 2026, `dist/free-ui.mjs`, the creator: "a similar screen to the coach locker, where we see all of the
  venues that we can choose to play in"): a window of every pool as a card, a picture of each taken from the game itself
  (`assets/menu/pools/`), the ones a run has worked at to play and the others locked (since 16 November 2026; the ones the ladder
  had opened before); a difficulty (Easy, Normal, Hard, Expert: levels
  3, 8, 13 and 18, each open once a run has passed that level); PLAY. The shift is the week's own builder at that pool and difficulty
  (`freePlayShift` in week.mjs: a mid-run day, so the full crowd, VIPs, Marco and the big moment) without the week: no Date Fund, no
  wishes, no shop, no new pool. It ends on its own results (`finishFree`: stars, score, a new best for that pool and difficulty, kept
  in `pool-panic.free.v1`), and Play again plays it again. The cloud map of levels it replaces is still in the code, unused.
- **Dev mode** (21 October 2026, the creator: "I need a dev mode so I can test out all of the venues", `dist/dev.mjs`): while it is
  on, FREE PLAY opens every pool, the Grand Gala Arena too, at every difficulty (its window says *DEV MODE*, the menu's FREE PLAY
  says *15 pools · dev*); the run, the ladder and the coach's locker keep the player's real progress. A switch in Settings
  (Developer), saved with the settings; `?dev=1` or `?dev=0` in the address turns it on or off for one page. It is on by default for
  now (`DEV_DEFAULT`), while the creator tests the venues. **In a Steam build it is locked off** (24 December 2026, `dist/channel.mjs`): dev
  mode, the Look tuner, playtest mode, reports and co-op stay off whatever `DEV_DEFAULT`, a save or an address says, and the reviewers'
  variant has only the DEV menu.
- **The Dev menu** (6 December 2026, `dist/dev-menu.mjs`, the creator: "a temporary menu option there called Dev… I just need to
  click something and play the level so I can test it out"): **temporary**, and tied to dev mode: a **DEV** item at the foot of the
  menu's column only while dev mode is on (`devUi.sync()` on every change of the settings), so turning dev mode off for the Steam
  release takes it away with nothing more to do. Its window (a click outside is its back button) is a list of plain links, each a
  free-play shift at once (`startDev` → `startFree` → `freePlayShift`, the doors opening as for FREE PLAY, no day screen, **no intro
  cinematic**): **Venues**, every pool in `POOLS` whatever the save has opened, at a difficulty picked in the window (Easy by
  default, remembered in `pool-panic.devmenu.v1`, a convenience the desktop app does not mirror); **Challenges**, the sub-levels
  (`DEV_LINKS`: *The Leak*, *The Leak: Aqua Disco* and *The Leak: Senior Aqua Fit*, each pool with the leak forced three seconds
  in, what `?leak` does), a new one a single line
  `{ id, name, pool, level, force, at }`; **Incidents**, the playtest panel's nine (cramp, dog, fish kid, Carl, power cut and Karen
  at the Community Pool, the massage at the Sunset Lagoon, the influencer at the Wave Pool, the leak at the Aquatic Centre), each
  forced three seconds in. A forced incident (`forceStep`) waits until it can start (`chaosBlocker`; a cramp for a swimmer in the
  water; Carl and the fish kid for their models, 6 s at most), at most 60 s, and starts through the simulation's own inputs
  (`triggerChaos`, `startCramp`), so the shift's recording replays it and nothing in the simulation changed; `?leak` goes the
  same way now. Never in co-op or a replay. Check: `dev-menu-check.mjs` (the item only in dev mode, every pool listed, every
  link's pool, The Leak forcing the leak, and every link's incident really starting in a headless shift the coach bot plays).
- **Three stars** (24 December 2026, `dist/stars.mjs`): wherever three are shown (the results, the locker, Free Play, the Gala's scoreboard) the
  ones not earned are the same ★, dim (`.star-off`). They were the character ☆, which Windows takes from another font and draws so thick that a
  failed shift seemed to have earned three: seen in the pictures of the Windows tests, invisible on a Mac.
- **Checks** (`title-check.mjs`): the settings' defaults and limits, the tips and the loading label, the two mixes and Settings'
  volumes on a fake audio context, the menu music's loop points, fade in and out, and a stop cancelling a track still loading, the
  painting's size and where the doors and their glass are, the guests (each one's clips in its own file, all behind the doors and in
  their width), the doorway cut out and the mask drawn, no first screen, the windows' back buttons, FREE PLAY (the pools by the ladder,
  the difficulties by the run, a shift of every pool at every difficulty without the week, the bests kept, a picture for every card),
  the page's elements and the credits, and the app's wiring.
- **Verified in Chromium here** (software WebGL, so at about one frame a second): the menu at 1280×720, 1920×1080 and a 390×844 phone,
  hover, Settings, Credits, the locker, START from the week (the invite, the picker, the doors, the countdown), ⚙ → Settings in a shift,
  and the return to the menu with the second track and the doors shut again; on 21 October the guests' shadows on the closed doors, the
  doors open with the guests stepping up and the coach stepping aside, a click outside the locker closing it, FREE PLAY's window and a
  Kids Pool shift from it through the doors to its countdown.
  **Not verified:** the music and the sounds by ear (they were chosen by their numbers: loudness, the loop's seam), the frame rate on
  a real graphics card, and the look on the creator's Mac and PC.

### Depth and feel (Phase 3, 20 October 2026)

The diagnostic's third phase: *one big moment in each shift, at about two thirds of the way; in every pool a decision as good as
"which lane for which swimmer" (the river and the rooftop needed one); a highlight replay of the funniest moment; more life in the
streak; done when the coach bot is idle under 30% of a mid-difficulty lane-pool shift.* The creator: "Let's make this a very, very
fun game."

- **The big moment** ⭐ (`dist/big-moment.mjs`, the `BigMoment` system, first in `SYSTEMS`). Every shift of the week from the first
  Tuesday has one (`config.big = { at }`, drawn by `planBig` from the week's seed: 60 to 70% of the way through the shift, never in
  its first 28 s or its last 28 s, `bigTime`), and so does every free-play level from 2. Each kind of pool has its own (`bigKind`):
  - 🏁 **The race** (every lane pool): two racers walk out to the blocks of the race lane (the middle one, never the splash lane).
    Nobody new may go in it (the lane button says *RACE!*); the coach moves its swimmers to other lanes, walks to the blocks and
    blows the whistle (E). *On your marks…*, go, a length and back while the crowd roars, then *What a race!*
    (+300). Too slow (9 s on the blocks) and the starter goes without him (*They went without you*, +150); anyone still in the
    lane is swum into (−50 each, the streak broken, *Pile-up!*, −100).
  - 💃 **The encore** (Aqua Disco): five more dancers for Valentina's big number; when it ends, every zone with two to four dancers
    is in formation.
  - 🎂 **The birthday party** (Kids Pool): six party kids burst in; all of them in the pool before the cake.
  - 🎉 **The tube parade** (Lazy River): five guests at once, a tube each, all on the river before the drums stop.
  - 🌊 **The monster set** (Wave Pool): three monster waves in a row, five seconds apart: nobody knocked under (or stop the machine
    and play it safe, which only scores *good*).
  - 🎧 **The headline drop** (Rooftop Pool): the DJ's biggest drop of the night, with fireworks over the city: twice the hype, twice
    the slop. Nobody over the edge, and the deck mopped within 20 s.
  - 🔔 **The rogue wave** (Cruise Ship): the biggest roll of the voyage (`rogueSwell` in `dist/ship.mjs`): everyone who slides in
    helped out and every row of loungers straightened within 26 s.
  - 🐒 **The troop** (Mountain Hot Springs): four snow monkeys out of the forest at once; not one in a spring.

  Each goes waiting → announced (8 s: a sting of its own, a blue banner with what to do, a countdown) → live → done, graded
  **great** (+300, *SHOWSTOPPER!*), **good** (+150, *NICE ONE!*) or missed, with its words (*Best party ever!*, *Monkey business*).
  It waits out a rescue, a clean-up or a closed pool, and new incidents wait for it (`chaosBlocker`). Its random numbers come from a
  stream of its own (`bigSeed`), and the guests it brings come through the arrivals like a rush's, so a shift replays exactly.
- **A decision in every pool.**
  - The lane pools had one (which lane for which swimmer). Now **coaching tips** 📣 (`dist/tips.mjs`, the `CoachTips` system) give
    every quiet moment something worth doing: from level 2, now and then a lap swimmer asks for a tip (*How's my stroke?*, *Time my
    lap!*, a VIP's *Watch this, coach!*; 42% of them at level 2, 62% at level 20, 10 s, the tag's edge warming). The coach goes to the
    end of their lane and presses E as they come by: *High elbows!*, +40 (a VIP +80), happier, 12% faster for the rest of the
    workout, and one more for the streak. Unanswered, the ask lapses (−5 happiness). Not at the Kids Pool, the disco, the river,
    the Wave Pool, the rooftop, the Hot Springs or on the ship (busy enough already).
  - **The Lazy River's two ways round** (`ROUTES` in `dist/river-ride.mjs`): at the dock the coach sends each guest on the **LAZY
    LOOP** (1) or down the **RAPIDS** (2, out of sight past the cave). Every guest is a 🐢 chiller or a ⚡ thrill-seeker (45%; Marco
    always), on the card and the tag. The rapids are quicker (the guest comes back out of the cave at 1.8 times the current) and a
    thrill-seeker loves them (+14); a chiller comes back scared (−22) and may well flip off the tube (55%: the ring rescue). A
    thrill-seeker on the lazy loop gets bored; a chiller loves it. More than three riding the rapids at once and anyone may wipe out.
    The lane verdict says it at once (*Loves the rapids ⚡👍*, *Too wild for them 😬*, *They'll get bored 😬*, *Nice and lazy 🐢👍*).
  - **The Rooftop's seating** (`SEATS`, `seatVerdict`, `seatGuest` in `dist/rooftop.mjs`): a guest now waits by the lift for the
    coach to seat them: 1 the **WATER** (the chat groups), 2 a **SUNBED**, 3 a **CABANA** (there are two). Each guest wishes for one
    (💬, 🛏️ or 👑 on the tag and the card). Seated as they wished, they are happy (+10); somewhere else, less so (−12). A cabana
    delights anyone (+12), but a VIP's margaritas tip half as much again in one: given to someone else, the next VIP may find none.
    A sunbed sought with none tidy means a wait. Waiting by the lift wears their patience like any queue.
  - The other pools already had theirs (the disco's zones, the Wave Pool's machine, the ship's rows, the springs' sizes).
- **The streak, alive** (`STREAK_TIERS`, `bumpStreak`, `breakStreak`, `streakRisk` in `dist/sim.mjs`). Happy departures, **saves**
  (every incident put right, `save()`) and tips feed it; its tiers have names: ×1.2 *WARMING UP* at 3, ×1.5 *ON A ROLL* at 5, ×2 *ON
  FIRE* at 8, ×2.5 *UNSTOPPABLE* at 12. A tier reached flashes the badge, names it over where it happened and bursts there, and the
  music gets a hotter layer (`heat` in `dist/audio.mjs`). The badge says what the next tier needs, names the guest **putting it at
  risk** (the unhappiest one under 40 happiness: *⚠ Mo is tired of waiting: help them!*), and a broken streak (from 3) shatters it
  and says what broke it (*STREAK LOST · 7 · Broken by Ivy left cross*, *a pile-up in the race lane*). While an incident's or the big moment's banner is up, the badge waits just below it (they used to cover each other). Every incident's failure
  breaks it.
- **The highlight replay** 🎬 (`dist/highlight.mjs`). Every shift is recorded now (the playtest's recorder, `dist/replay.mjs`: the
  level, the seed, every input), and every funny or dramatic moment is noted with its tick and a weight (`clipOf`: a trampoline
  crash 10, a cannonball, a poo or a guest over the edge 9, a wee, the fish or the headline drop 8, a race 7, a cramp 5…). At the
  end, the results card offers *🎬 Watch the highlight · 💣 CANNONBALL!*, and a clip of weight 7 or more plays by itself (not with
  reduced motion or `?noreplay`). The shift is rebuilt from its record (`simFromRecord`, which `tools/replay.mjs` uses too), run fast
  to four seconds before the moment (*⏪ REWINDING…*, 1,500 ticks a frame) and played for ten seconds in letterbox, slowed to 0.4
  round the moment itself, the camera on it; any key or click skips it. It checks the record's checkpoints as it goes: a replay that
  stops matching is closed and logged, never shown wrong.
  **After a shift begun from the main menu it never played until 24 December 2026** ("This one can't be replayed, sorry": the first shift of
  every session, and every Free Play). The doors' last frame begins the shift from inside the menu's own frame, and that frame then went on
  to move the pool behind the menu, by now the new shift: its clock stood a sixtieth of a second ahead of its own recording from the first
  tick (in co-op, each machine's by its own frame). The menu's pool now moves only while the menu is up. In the Coach Cam the shift turns the
  coach as the record says, to the last digit. **Checked in the real page** (`tools/perf/replays.cjs`: the coach bot, stray keys and clicks and a
  pause, at real speed; then the record played again beside the shift, everybody's place compared at every tick, and the highlight watched to
  its end): all fifteen pools and a new player's first four shifts the same at every tick, every highlight offered played; and again with
  every incident a pool can have started one after another (`--incidents`), with nothing in the game's own list of errors it caught and
  kept quiet about. A cramp forced from the DEV menu or the 🐞 panel is recorded with the guest who has it (it was not, and that shift's
  highlight could not be played).
  `replay-check.mjs` counts what the page itself writes on the simulation, so a new line of that kind fails.
- **Star targets, again** (`SCORE_SCALE` in `dist/week.mjs`, `FREE_PLAY_SCALE` in `dist/sim.mjs`). The big moment, the tips and the
  streak's new tiers add points, so every pool was measured again with the expert bot (tiers 2 to 20 in all thirteen pools, before
  and after) and its targets raised by what it now scores: from about the same (the Sunset Lagoon, the arena, the resort late on)
  to about a third more (the river and the Wave Pool early in a run). Free play's targets were raised level by level the same way
  (they had also never been raised for its VIPs and Marco), so the coach bot managing lanes and incidents alone stays under three
  stars (`season-check.mjs`).

  **Measured** (20 October 2026, the harness's bots at tiers 8, 10 and 12, three shifts each, in the six lane pools). **Idle** (the
  share of the shift the bot had nothing to do): the expert 20 to 29% (the Aquatic Centre and Splash Park 20%, the Lagoon and the
  arena 24%, Senior Aqua Fit 28%, the Community Pool 29%), before 46 to 58%; the good coach 28 to 33%, before 46 to 57%. A tip is now
  a quarter to a third of the expert's time. **The goals** (`GOAL_SHARE`): with the targets raised by what the expert gains, the good coach (who
  gains less from tips and the big moment) made 3.5 dates a run instead of Phase 2's 4.3 (24 runs each, the same seeds; week 4 won
  13 of 21, week 5 4 of 13), its pay down 5 to 13% a week, so every week's goal came down by as much (0.85, 1.15, 1.15, 1.15, 1.1,
  1.1, 1.05 of six shifts' pay to 0.8, 1.08, 1.08, 1.08, 1.04, 1.04, 1). Measured again: 4.5 dates a run; weeks 1 to 5 won 23 of
  24, 23 of 23, 22 of 23, 17 of 22 and 13 of 17; on Saturday the fund held 1.36, 1.27, 1.20, 1.13 and 1.06 times the goal.

Checked by `phase3-check.mjs` (the streak's tiers and breaks, tips, the big moment's timing and every kind, the race start to finish,
the river's routes, the rooftop's seating, and a highlight played from a real record matching it tick for tick), and by
`week-check.mjs`, `river-check.mjs`, `rooftop-check.mjs`, `season-check.mjs`. In Chromium (software drawing, this machine) a level-10
shift was played with a script: the race's sting and banner, the race lane's *RACE!* button, the swim and a miss, the results card
offering the highlight, a highlight auto-playing, rewinding and replaying. **Not verified:** whether the big moment feels like a
climax to a player, whether tips feel like coaching or like chores, and the replay at full speed on a real graphics card (here it ran
at a few frames a second); only playtests can say.

### A run worth repeating (Phase 2, 19 October 2026)

The diagnostic found that nothing lasted between runs, that a good player filled the Date Fund by Thursday, and that the difficulty
hit a wall in week 4. Phase 2, on the creator's choices (the ladder, one money, an ending; the Sunday date kept as it is):

- **The pool ladder** (`LADDER`; **since 16 November 2026 every pool is open from the first run**, and the ladder is only the
  order they are met in: "Every pool from the first run", below. As it was built): a first run has three pools; every date opens the next one for good, in any run, with a panel in
  the date's scene and a banner on the results (*🔓 NEW POOL: SUNSET LAGOON*), and the new pool comes the very next week. A save
  from before keeps every pool it has played open (and one more for each week it ever reached).
- **The season finale and the story's ending**: Saturday of week 4 is at the Grand Gala Arena (`FINALE_WEEK`, `FINALE_POOL`), at the
  top of the week's band, its card shown and no gig to pick (*Start the finale 🏆*). Its date is the ocean trip: the first time, the
  date runs on into the ending (Marina sees the ocean and lets the postcard go), the credits roll the cast (`CAST` in
  `dist/marina.mjs`: a `credits` panel the cinematic player rolls up the stage), and *Thanks for playing*; later runs close with a
  shorter *The season is over* panel. The run goes on after it, endless: the arena joins the draw, the levels stay at the top and
  the crowds, targets and trouble grow every week.
- **Difficulty by week** (`WEEK_BANDS`, `tierFor`), with **every level's star targets smoothed** (`TIER_SCALE`): measured with the
  expert coach bot, 78 shifts a level in all thirteen pools and again in the weeks each level comes in, the season's levels were
  jagged (a dip at 8 and 10, a jump at 11 where the five-lane levels start, a wall at 17, 19 and 20); scaled, the expert makes a
  little less of each level's two-star target than of the one before, about 1.6 times it at level 2 and 1.15 at level 20.
- **One money**: the shop's perks come out of the Date Fund (above).
- **What lasts, in the coach's locker** (🏅 on the main screen): the pools (open, the next one, the best stars at each, `save.best`),
  the **gear** (`GEAR`: seven pieces opened by the stars of all runs, `save.stars`, from 5★ to 140★: a lucky cap, pool slides, a
  silver whistle, mirrored shades, a lifeguard vest, a golden clipboard, a Coach of the Year medal; each a smaller, lasting cousin of
  a shop perk; the coach wears one, picked in the locker; it is in the shift's perks, so a replay plays it the same; a new piece is
  announced on the results), and the **dates album** (`save.album`: every date ever had, with its still, to watch again, and the
  ending once seen). The four dates after the season (picnic, concert, karaoke, sailing) got their stills, made like the first four
  from the existing pictures (GPT Image 2, `fal-ai/gpt-image-2/edit`). A game over keeps all of it.
- **The goals, tuned** (`GOAL_SHARE`): with the coach bots playing whole runs through the harness (see below), week 1 is a learner's
  week ($260; $240 since Phase 3), and from week 2 a good coach ends Saturday a little over the goal, with something to spend in the shop.

  **Measured** (19 October 2026, the harness's skill bots playing whole runs up to week 10, buying in the shop like a careful player:
  one perk a visit, only while the fund stays on pace). The **good** coach (24 runs): week 1 won 24 of 24, week 2 23 of 24, week 3 21
  of 23, the finale week 16 of 21, week 5 9 of 16; on Saturday the fund held 1.42, 1.24, 1.20, 1.09 and 1.04 times the goal in weeks
  1 to 5 (1.9, 1.6, 1.4, 1.3, 1.2 earned, the rest spent); 4.3 dates a run. The **expert** (8 runs): 7.4 dates a run, 1.2 to 1.4
  times the goal. The **careful beginner** (24 runs): week 1 won 18 of 24, week 2 rarely. Most runs end on a week lost by a few
  dollars after shopping, or on a failed shift. Before (16 October's ramp, tips apart): the good coach's fund went 1.5, 1.3, 1.1,
  0.7 of the goal and its runs ended in weeks 4 to 6 on the difficulty's wall. The levels' targets measured the same way: the
  expert's share of the two-star target, level by level after the first round of smoothing, 1.7, 1.6, 1.5, 1.5, 1.7, 1.7, 1.7,
  1.7, 1.6, 1.6, 1.5, 1.2, 1.4, 1.4, 1.2, 1.1, 1.1, 1.2, 1.1 for levels 2 to 20 (before: 1.9 to 0.7, with steps); the second,
  smaller correction made from those numbers is in `TIER_SCALE` but was not measured level by level again (the whole runs above
  were played with it).

Checked by `progress-check.mjs` (and `week-check.mjs`, `onboarding-check.mjs`). **Not verified:** whether players start a second run
on their own, and whether a run ends on a shift they can name; only playtests can say.

### The first ten minutes (Phase 1, 19 October 2026)

The diagnostic of 19 October found that nothing taught the game and the first hour asked too little, then too much. Phase 1:

- **The main screen** (since 20 October 2026 the Old Town Baths behind it: "The main menu", above) says what the game is: the week card (over a picture of the coach at his pool until 20 October; since 2 November 2026 `#menu-art` is only a plain backdrop if the 3D stage cannot load), one line on the
  job (*send swimmers to the right lanes, fetch the gear, fix the chaos*), START. The old level map shows only in free play.
- **The guided shifts** (`dist/tutorial.mjs`; two since 5 November 2026, the creator: "let the first level only be assigning
  swimmers into the swim lanes, and then we have a second level, the third or fourth, for fins… make sure that we can repeat the
  same level… the fins closer to where the swimmers are coming out… and then also for a cramp. I think that's it for the
  tutorial"; **three since 29 November 2026**, the creator: "let's start on same venue but with a pool of only 1 lane so it's easy
  to understand… and be finished easy and quick after like 4 swimmers… then level 2 a pool of two lanes and swimmers with
  different speeds are introduced so if you assign the wrong lane you won't get enough points to pass level… so first level are
  all beginner swimmers… now level 3 is two lanes but now we have to deliver fins and a cramp… and that's it game continues as it
  is after this"). A yellow tip at the top of the column of messages on the left says the one thing to do next, step by step.
  All three are at the Community Pool (`LESSON_POOL`, whatever the week drew for the day, one door) in **a pool one lane wide,
  then two** (`config.lanes`: `withLanes` in spatial.mjs makes the variant, the same building round a basin as wide as its lanes,
  3.6 m across for one lane, 6.8 for two, as long as the usual one, a starting block at each lane's end; the pool's glowing places
  follow). Until the same evening the lanes were roped off in the middle of the usual basin; the creator: "I need to visually see
  a pool of only a one lane width, very thin… then 2 lane". The simulation's basin is the narrow one (the deck where the big
  basin's water was, the walks round it, the ladders, the blocks); on screen, in the Harbourside (`buildHarbourside`), the game draws the narrow
  basin in the model's look (`narrowBasin`: `buildPool` with the model's mosaic at the model's tile size, navy lines and band,
  blocks at the lanes, no coping, ladders or posts of its own) and the model's own surround is brought in round it, in that
  world's copy only (`warpBasin`; the creator, the same night: "There are some tiles that surround the pool and should be at the
  very edge of the pools… you need to adjust the white and blue mosaics and tiles so they are surrounding current pool"): the
  model's mosaic basin is hidden; everything along its long sides (the cream coping, the blue tile band, the grates, the white
  strip, the ladders, the flag posts, the waterline's tiles and lip, the lights under the water) slides in by the width the pool
  lost, as it is; the same strips along the ends are shortened to the narrow width, their tiles laid again at their own size
  (the model's tiles are mapped flat from above: `planarFit`); the deck, a few large triangles round a hole the size of the
  basin, has its hole brought in with them and covers the rest by itself, its tiles at their joints; what the narrow pool does
  not have (the blocks at the old lanes, the floor's lines, the ropes' anchors, the end walls' targets) is cut. A mesh that
  changes gets a geometry of its own (its positions and UVs copied, the rest shared), so every other shift's model is untouched,
  and the floor's paint and baked shading are read from where they were round the big pool (`narrowFloor`, the deck shader's
  `uNarrow`; the creator: "some labels on the floor that we need to reallocate, like the deep end and shallow end and also the
  2 circular black shadows… they go below the poles"): along the sides, out to 8.6 m, the DEEP END and SHALLOW END words, the
  flag posts' baked shadows, the drains' grates and the anchor slide in with the surround, a strip of bare floor filling the
  width lost; along the ends, within the pool's width, the blocks' shadows are read from the old lanes the new ones replace. The
  fin station stays by the waiting line and keeps its shade (`STILL`); no lane number nor no-diving mark at the shallow end, where
  they lay half under the medallion. **Its blocks, flag poles and ladder rails are the shared ones** (26 December 2026): the wide pool
  stands behind the menu before a lesson, and had taken its own out of the shape both share, so a new player's first pool had flag
  lines hanging from nothing, ladders without rails, a classic block with a stray "01" card and a dark smear by the fins. **Anything
  that changes a dressed model's shape is looked at in the lessons too** (`tools/art/shoot.cjs --pools lesson1,lesson2,lesson3`).
  The classic Community Pool (`?nomodels`,
  before the model is in) is built from the plan and is narrow by itself. Seen in Chromium with software drawing, all three
  lessons (and the classic one); `harbourside-check.mjs` and `onboarding-check.mjs` pin it. Each has its own few guests (`config.arrivals`, the
  types and the seconds they come at), is over as soon as the last of them has gone (`config.endWhenDone`; the third waits 25 s for the life ring the coach still has to
  hang up: until 24 December 2026 it ended under the tip that asked for it, and a player who had saved the swimmer got
  the whole lesson again the next day), and has no VIP, Marco,
  golden guest, incident, twist or big moment; nobody else asks for fins, nobody drips a wet spot, nobody loses goggles, and the
  simulation plays it at its own level whatever the week drew (`GUIDED` and `guidedShift` in week.mjs, `guidedDue` says which is
  next; week-ui builds the door and the shift from it). The door says *LESSON 1 OF 3 · ONE LANE* (… *TWO SPEEDS*, … *FINS AND A
  CRAMP*) with its one rule and one action. Measured 29 November 2026 with a script sending each guest as they wait:
  - **Lesson 1, one lane** (`config.tutorial` 1): the first shift of a player's first run (`!save.tutorial`, Monday of week 1; not
    a veteran's Monday). Four beginners, one every 4 s, into the one lane: select the waiting swimmer, the lane (*it glows*),
    *Send each swimmer in as they come*, then *That's the job, coach!* The four done, the shift is over in about 50 s with three
    stars (1,008 points against 400 / 700 / 900).
  - **Lesson 2, two speeds** (`config.tutorial` 3, from the second shift): two lanes, three 🐢 beginners and three ⚡ Pros
    (beginner, Pro, Pro, beginner, beginner, Pro, 4 s apart). In this lesson two of different speeds in one lane share one line
    (`config.sorting`: sim.mjs `updateLane` makes them swim in a circle, as three to a lane always do), so a Pro behind a beginner
    is held up, loses mood and collides, and the verdict over a swimmer sent says so for two (*Stuck behind slower swimmers 😬*).
    The tips, as short as they go since 2 January 2027: *🐢 slow, ⚡ fast: one lane each*, *⚡ Gus is a Pro: the other lane*,
    *🐢 with 🐢, ⚡ with ⚡, or you won't pass*, then *Sorted!* The pass is its own (`passScore` 1,100, the one-star target): sorted, 1,518 to 1,656
    points (three stars) whether each guest is sent at once or after 10 s, over in under a minute; every lane mixed 165 to 1,025;
    one swimmer in the wrong lane 340 to 1,245. Played once, passed or not: not passed, it pays nothing, and lesson 3 (two lanes, two speeds too) says the sorting again at its
    start (`save.sortingMissed`, `config.sortingReminder`).
  - **Lesson 3, fins and a cramp** (`config.tutorial` 2, `LESSON_STEP`, `lessonDue`: the third shift or later, once lesson 2 is
    passed): two lanes, eight guests (beginners and Pros, 5 s apart). Its second guest asks for fins before they will swim, and
    waits on the station's side of the line: the station stands a few steps from it, by the MEN's door (below), so the walk is
    short and plain. The fins have a marker with metres like the life ring's in a rescue (the loud alert, `collectAlerts` in
    coach.mjs): *🦶 Fin rack* while the guest waits, then the guest's name once the coach has a pair, shown from 1 m away (`near`;
    the other alerts from 4 m), and only in this lesson. Once that guest is sent, the swimmer longest in the water cramps three
    seconds later (`tickLessons` in sim.mjs; the fins guest if nobody else is in), and the tips walk through the rescue: a glowing
    ring from the wall, the edge (the coach dives in), the swim, the climb out. **Then the first runner** (25 December 2026, incidents/runner.mjs, `lessonRunnerDue`):
    *NO RUNNING!*, get close and blow the whistle; the shift is not over before the runner has been and gone. The ring back on its
    hook once the swimmer on the bench lets go of it is a tip, not a condition (a marker with metres on the ring, *🛟 Life ring*,
    then on *Its hook*); then *You're a real lifeguard now!* Played by the check's script, 2,351 points in 92 s (three stars
    of 700 / 1,300 / 1,700; its pass is 300: the lesson is what counts). It is done once the swimmer is out of the water (`summary().lessons`);
    not done, it comes back once, as a rematch. **Nobody is left standing** (25 December 2026; a tester who did not rescue the swimmer had
    125 s of one tip and eight guests lost): after 45 s without a ring in anybody's hands (75 with one) the swimmer gets to the edge alone
    and the lesson goes on (`LESSON_PATIENCE`, `savedThemselves`); a coach who climbs out with the ring has its tip again, and turning back
    to the edge dives in; the last tip gives way to the well done after 9 s; the results say what to do next time.
  - **A rematch** (lesson 3's only, when the swimmer was not saved: `config.rematch`, `save.lesson2Missed`): another order of guests
    (`GUIDED[2].again`), a line at the door saying it is different, and the runner in the middle, before the cramp, which waits
    for them. After it the lesson is done whatever happened, so the Community Pool is four days at the very most.
  - In all three, everyone waits 2.5 times longer and nobody falls ill or cramps unless the lesson says so; never on the finale
    Saturday nor the overtime. **Skip tips** stops them and marks that lesson done (`tutorial`, `sorting` or `lesson2`); a
    finished lesson is never shown again. A replay rebuilds the shift from its config, so a lesson replays exactly, and a shift
    recorded before (no `lanes`, `arrivals`, `endWhenDone` or `sorting`) plays as it did. A guided shift pays like any other by its
    stars (week.mjs `finishShift`), so a first week with its lessons passed is no poorer; a coach who mixes the lanes
    goes on to lesson 3. `tools/fun-report.mjs` plays runs past the lessons, so its numbers
    do not move.
- **A gig picker with one card is no choice**: a plain *Start the shift ▶* button.
- **A pool's first visit** (`POOL_INTROS`, `FIRST_VISIT_EASE` in `dist/week.mjs`; `seen` in the week save, every pool played): the
  picker shows a card, *NEW POOL · its name · a little easier the first time*, with the pool's one rule and the one action to learn,
  and that shift is one level easier (never below the week's band; two until 25 December 2026; an opening shift has its own
  level). The first Monday is not a first visit.
- **The lane choice judged at once** (`laneVerdict` in `dist/guidance.mjs`): a swimmer sent to a lane gets a floating word over them,
  green or orange: *Own lane 👍*, *Good match 👍*, *Sharing 👍*, *Stuck behind slower swimmers 😬*, *Too slow for this lane 😬*,
  *Aqua in the way 😬*, *OK 👌*. Nothing in a pool without lap lanes.
- **One meaning per key**: the numbers only send someone to a place; the wave machine is Z and the bar B (they were 1 and 3, which
  also meant lanes).
- **A calmer HUD**: eye relief, clean-up and the mop show only when something needs them (or the coach holds one); a happy swimmer
  with nothing to say wears its small picture; the deck heading and the status line sit on a cream pill, readable on any floor.
- **Less UI** (5 November 2026, the creator: "we don't need to see that chlorine always there. We just need to see it when we have
  a problem… for levels like the Aqua Disco… remove the tags… in hands, empty hands, there's no need for that. And the E to
  interact, also remove that. Too much UI"). In every pool (`updateUI`, `updateBubbles`, `updateContext` in app.mjs):
  - **The Water Check and the chlorine** show only when the water is a problem: cloudier than 30 (the guests mind it from 35,
    sim.mjs), chlorine over 75 (sore eyes), a cleanup, or the coach carrying the chlorine. **The fins** (the tubes, the tray) show
    when a guest asks for them, and always at the Wave Pool, where every guest wants a tube. **The hand** (IN HAND) shows only
    when it holds something. The panel goes when it has nothing in it. C, F and the other keys always work.
  - **No Interact button**: E does it, and the prompt under the coach's feet says what E will do when there is something to do
    (over his head until 29 November 2026, when it covered what he holds up there: the creator, "should not happen… put it
    somewhere else"). The on-screen controls keep their own Interact.
  - **The status box** at the bottom left shows only when it has news (an incident, a job's next step); its calm lines and the
    keys' reminder are gone, except in the first lesson.
  - **The floor's station names** (E · FIN RACK…) show within 6 m of the coach (`STATION_LABEL_NEAR`); **over the coach** nothing
    shows unless it has something to say (never just COACH, nor what he carries).
  - **A tag says one thing** (2 January 2027, "What every guest wants" below; until then some pools showed tags only for a guest
    who needed the coach). A zone or a spring clicked with nobody selected still takes the guest who has waited longest.
  - **Splash Coins** (the game's name for a shift's points) at the bottom left: a gold coin with a blue splash on it, the number,
    and under it SPLASH COINS, or the streak's multiplier (STREAK ×1.5) while it counts. A change rises from it as a small
    **+N in green or −N in red**, fading in a second, and the plaque glows faintly the same colour (`coinChange` in app.mjs:
    changes within a quarter second are one number, three at most on screen).
  - **The time** at the bottom right: the minutes and seconds, a bar that empties, red under 20 s, amber while an incident holds
    the clock, and a red swim coach's stopwatch.
  - **The pause menu** (`fillPauseShift`) now carries what the scoreboard did: the venue and the shift, the coins so far, and the
    coins to PASS (a shift of the week) and for each star, with what is still to go, or ✓.
  - The icons are GPT Image 2.5 (`openai/gpt-image-2.5/flare/edit`, the game's logo as the style reference, transparent),
    trimmed to 192 px WebP in `dist/assets/hud/` (17 and 14 kB). The coin: "a thick, glossy, chunky gold coin… embossed in its
    centre with a bold stylised water SPLASH… a dark navy outline like the logo's lettering… no text". The stopwatch: "a chunky
    swim coach's stopwatch… glossy bright cherry-red body… a white face with bold navy tick marks… one thick navy hand… a short
    looped white lanyard". Original designs in the game's own look, not Overcooked's.
  - The camera keeps less room at the top (`cameraBounds`: 72 px, was 105) and the column of messages ends above the plaques.

Checked by `onboarding-check.mjs`, which plays the tutorial through with a script. **Not verified:** whether a new player reads the
tips and learns the game from them; only a first-time player can say.

### The hand that shows where to click (2 January 2027)

The creator: "at least the very first play, we have to actually show a hand, like click on the swimmer and then click on the
lane… very graphic on where to click". In the guided shifts a big cartoon hand (`dist/assets/hud/hand.webp`, made by
`tools/hud/hand.mjs`) taps the waiting swimmer, and once they are picked glides to the lane and taps that, with as few words
as there can be beside it: **Click the swimmer**, **Click the lane** ("Tap" after a touch), then a **✓** (the creator:
"minimalist"). It is said once: while the hand is up in the first shift, the tip on the left is only its step and Skip tips.

- **First guided shift**: the first guest as soon as they stand in the waiting line, the second after 1.5 s in which the player
  did nothing useful, the third and fourth after 4 s. Their ring and the lane's glow are plainly stronger while it points.
- **Second and third**: only after 3 s of nothing, swimmer first, then the lane of their speed or the empty one, never one the
  game would call wrong. Never the fins guest before they have their fins, and nothing during the cramp.
- Never outside the guided shifts, with the tips skipped, in co-op, the Coach Cam, a replay, the countdown, a pause or behind a
  dialog. With reduced motion the hand and its ring stand still.

`dist/hand-guide.mjs` decides (it only reads the tutor and the simulation), `dist/hand-view.mjs` draws (a transform a frame,
the tap in CSS), `updateHand` in `dist/app.mjs` wires them, `handFocus` in `dist/scene.mjs` is the stronger ring and glow.
`hand-guide-check.mjs` plays the three guided shifts with it.

## Core loop

The loop is **the run** ([The week](#the-week-the-main-loop-11-october-2026-restructured-16-october-2026)); this is one shift of it.
(Until 19 October 2026 this section still described the old campaign map, which is now free play.)

1. On the main screen, **START** (or CONTINUE). Before a shift: the day's pool, the pass mark, Marina's two wishes and the gig
   cards (a booking pays more, with more trouble; it never scores more points).
2. A synchronized three-second countdown.
3. A door opens and a swimmer walks to the waiting area (their tag says who they are and what they need; since 20 October 2026 there is no list of the deck's guests on the left).
4. Select a swimmer by their world character, clickable name tag, or E beside them; a small chip on the left shows who is selected, with **Send home**.
5. Send them to one of the pool's places: a lane (three, five or two by pool), a zone at the disco, POOL at the Kids Pool, RIVER at
   the Lazy River, a spring at the Hot Springs; swimmers already in the water can be moved to another lane.
6. Move the coach to deliver equipment and treatments, recover dropped gear, mop wet spots, maintain the water and answer
   incidents, from cramps to a fish loose in the pool, with each pool's own trouble on top.
7. Swimmers finish, climb out and walk back out.
8. Points make stars, stars make pay into the Date Fund (nothing below the pass mark), wishes met pay extra; the shop between
   shifts sells perks out of the same fund.
   Saturday night decides: Sunday's date, or game over and a new run from week 1.

A lane assignment is a management action. Equipment pickup, handoff, cleanup, and rescue retain proximity and physical movement requirements.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrows | Move the coach relative to the screen; swim during a permitted rescue |
| Space | Jump; climb out near a pool edge during rescue |
| Shift | Short dash with an internal cooldown |
| E | Contextual nearby interaction: pickup, handoff, selection, disposal, return, or drop; a coaching tip to a swimmer asking 📣 as they pass the lane's end; the whistle at the blocks to start the race. **Hold** it next to Karen to calm her down |
| Click swimmer / swimmer tag | Select a swimmer |
| Click lane / lane button, or 1–5 | Assign the selected waiting swimmer, or move a selected swimmer who is already in the water. The numbers only ever send someone to a place (a lane, a zone, a spring, POOL, the river's LAZY LOOP 1 or RAPIDS 2, the rooftop's WATER 1, SUNBED 2 or CABANA 3) |
| Z | Stop or start the wave machine (Wave Pool) |
| B | Fetch a tray of margaritas from the bar (Rooftop Pool, Cruise Ship) |
| T / click the trampoline tower | Send the selected daredevil to the trampoline (Splash Park) |
| Click gear, a visitor or an injured swimmer | Act if the coach is in reach (grab the net, patch someone up); otherwise point the way |
| F / C / R | Guidance toward fins / chlorine / eye relief |
| P / Escape | Pause behavior through the game's input/UI routing |
| M | Toggle audio |
| V | Switch between the overview and the Coach Cam (first-person view) during a shift |
| Mouse wheel | Zoom the overview in and out (from 0.9 to 1.8 times; closer than the old 1.3 since 24 December 2026, to see the faces) |
| Mouse / drag in the Coach Cam | Look around; with the mouse captured, click acts on what the crosshair is on. ← / → turn instead of strafing, and the wheel sets the field of view |
| Touch controls | Movement and actions using the same gameplay intents |
| ⚙ (top right) | The one menu: in a shift it pauses (back in, how to play, sound, full screen, the camera's zoom and reset, restart); elsewhere it is the settings. The other corner buttons (pause, help, sound, full screen, zoom) moved into it on 20 October 2026 |
| Any key or click during a highlight | Skip the replay back to the results |

Dash lasts 0.16 seconds with a 0.82-second cooldown. There is deliberately no dash cooldown meter. It supports carrying and jumping, uses collision substeps, and has streaks and a swoosh. Directional input is normalized so diagonal movement is not faster.

## Space, camera, and art direction

The pool's long axis reads horizontally on screen. The camera is a close, elevated, across-pool view with gentle following and extra edge panning to keep the coach and nearby equipment visible. Preserve this orientation when adjusting the scene.

The camera eases out on its own when a big moment has to share the screen with the coach: while a daredevil is on the trampoline tower, and while crash victims wait in the water. It corrects only the axis that left the safe area, so it never drifts sideways.

The coach starts midway along the near deck. The starting blocks, queue, and arrival routes are at the left/locker-room end. Both locker bays are integrated into the wall, not isolated islands in the middle of the room. The office sits in the upper-right corner. The clubhouse end was extended to make room for arrivals and traffic.

Each pool has its own materials, colours and light ([The new look](#the-new-look-26-december-2026); the venues' own sections under [Environments](#environments-skies-weather-and-halls)). Lighting presets (`indoor`, `day`, `golden`, `sunset`, `dusk`, `night` and the arena's `gala`) set the sky, sun, fill, fog, image-based environment and water tint; underwater lamps light the pool after dark, and the open-air moods sit on one shared time-of-day scale. The classic venues, the stand-ins until a model loads, draw their textures from seeded canvases. The UI uses dark teal arcade scoreboard surfaces, yellow primary actions, swimmer passes, inventory slots, lane plaques, and emojis. Preserve the toy-like identity and readable game presentation.

Geometry, interaction hit volumes, collision proxies, camera framing, and routes must agree. The fin and chlorine fixtures were rotated 90 degrees for the horizontal presentation. Swimmers finishing at either end swim to the nearer end wall, climb out, and walk around the outside. Their water, climbing, and deck poses are distinct.

## The new look (26 December 2026)

The creator, 25 December 2026: "Let's do a complete pass on the 3D, the textures, the lighting, everything visually… Think
Overcooked for references… I need to see this game and think, wow, this is great quality stuff. Like AAA indie." The engine stays
three.js. The rules every piece is judged by are in [`docs/art/LOOK.md`](docs/art/LOOK.md), with a **target picture** painted over a
real screenshot of each pool (`docs/art/targets/`), what each pool needs in [`docs/art/pools.md`](docs/art/pools.md), and each
artist's note (what was left to do included) in `docs/art/notes/`. Water is the hero, everything touches the ground, things are
thick and readable, every surface has a hand on it, the light is film light, and the walking floor stays clear. All of it is
render-only: **nothing in the look moves the simulation**, a station, a wall or a path. Judged so far by software-drawn pictures and
some frame times on a real card, not yet on the creator's machines.

### The picture pipeline and the quality levels

`dist/scene/picture.mjs` draws the scene into a half-float target with its depth, then adds soft contact shadows, a glow on true
highlights and one last pass (exposure, film curve, the pool's grade, vignette, dithering); the Coach Cam's hands have a target of
their own. `dist/scene/grades.mjs` has one entry a pool (and `menu`, `plant`): what the venue's lights are multiplied by, then the
film. The room's own light and reflections are captured from the pool's middle once it is built (`captureRoom`), under the hour's own
sky, which is brought up to date for it (the player's camera never shows the sky, so nothing else keeps it current; until 26 December
2026 a pool that opened without its intro had a white one in its reflections: `cinematic-check.mjs`); painted clouds are in the sky dome, and still things' shadows are kept in a map and only copied each frame (`StillShadows`; not while the sun slides).
`?nopost`, a headless world or a device with no float targets draws straight to the canvas, as before. A new `ShaderMaterial`
writes display colours (the pipeline converts them) unless it is marked `userData.sceneLinear`.

The levels are `QUALITY` in `dist/gfx.mjs`:

| | Low | Medium | Standard | High | Ultra |
| --- | --- | --- | --- | --- | --- |
| Pixel ratio at most | 1 | 1.25 | 1.7 | 2 | 2.5 (1.5 × the screen's) |
| Pixels a frame at most | 1.1 M | 1.3 M | 2.6 M (Auto: more, below) | the screen's | 8.3 M |
| Edges | none | FXAA | FXAA | 4 samples | 4 samples |
| Sun's shadow map | none | 1024 | 2048 | 3072 | 4096 |
| What moves in it is drawn | | every 2nd frame | every 2nd frame | every frame | every frame |
| Contact shadows, glow | none | yes, one glow level less | yes | finer | finer |
| Water sees through, room reflections | no | yes (128) | yes (256) | yes (256) | yes (256) |

From Medium up the colour is kept in half-size pixels and the water reads a half-size copy; Medium and Standard also draw lighter
water and floor shaders and at most eight lamps a pixel. A sun's shadow is nine weighted reads. Low looks as the old game did.

**Auto**, the default: once the menu has stood a moment the card's own time for a few menu frames is measured (`scene.mjs`
`measureFrame`) and `chooseAuto` works out the best picture a pool can have within 12 ms on that card: Standard at as many pixels as
it can draw, up to the screen's own sharpness; High only where that holds at full sharpness too; Medium, then Low, on a weak one. It
is kept in `pool-panic.gfxauto.v1` (this computer's, never in the Cloud), never measured during a shift, and measured again when the
screen's size changes a lot or Auto is chosen anew. Until then Auto is Standard.

**What it costs**, measured on GitHub's Mac (about a good laptop's built-in graphics; 1600 × 900, Standard, the whole frame): 9 to
12 ms a pool, where the old game took 6 to 12. The first version took 19 to 28. What made the difference is worth knowing before
adding anything to a floor's shader: **pictures are cheap, what is worked out per pixel is dear**. The wet deck (a distance to the
pool's shapes with noise) took 2 to 4 ms until it became one picture made at load; the decals and bands 1.4 to 3.5 until a 20 × 20
grid said which squares have any; the light web on solid things 1 to 2 until a branch let everything above the water leave before
the first read; 4 samples 3 to 4; the sun's shadow pass 2 to 3 (half that, every second frame). High costs about 1.6 times Standard.
The card holds 520 to 600 MB at Standard (270 to 350 before), and it does not grow (`tools/perf/memory.cjs`). **It opens a little
slower** (89 shader programs and 140 pictures before the menu, where it was 50 and 60): on the same Mac the menu stands in 6 to 9 s
against 4.5 to 7, 22 to 26 against 15 to 18 the first time ever, and a pool from START in 4 to 13 s against 4 to 8
(`tools/perf/start.mjs`). A computer too slow for the loader's 30 s has a plain backdrop first, then the menu's stage as soon as it
has drawn. The next real cut would be to load the Community Pool behind the menu instead of before it.

**What pictures of a still pool did not show** (a review of real play, 26 December 2026; `picture-check.mjs` holds each): the ship's
kept shadows must lean with her (`drawKept`: the light's own *up*); how high a body stands is measured on its deck, not in the world
(`overDeck`, or a roll wets everybody on her low side); a graphics context lost and given back leaves blank whatever the card itself
drew once (`fillCard`, `StillShadows.forget`); and light painted on a floor, steam and falling water ask `world.incidentLight` or
`dimmers` how much light is left, or they stay bright in a power cut. What stands out of the
water is never bent in it, and a wave's own slope hardly bends anything (`water.mjs`, `vRise`; or a bather by a wave grows a tail of their
own dry leg: `water-check.mjs`). The busiest shader reads 15 pictures, and many cards allow 16:
one more in a lit floor will not compile there.

**Trials**: the address switches in `dist/tuning.mjs` say otherwise for one page: the ways (`aa=`, `rt=r11`, `split`, `glow=4`,
`pcf=5`, `water=lite`, `surf=lite`, `lamps=8`), the pipeline's parts (`noao`, `noglow`, `nocopy`) and one thing out of the lit
materials at a time (`noenv`, `nonormal`, `nosurf`, `nodecals`, `nowet`, `nolamps`, `noweb`, `noskin`, `noalpha`). **A level changes
only after it has been measured on a real card.** Checks: `picture-check.mjs`, `gfx-check.mjs`.

### Water

One shader for every pool, `dist/scene/water.mjs`: a row of `WATER_LOOKS` a pool (colour taken by depth, haze, the web of light,
glints, a painted deep end, ripples, swell, mirror, foam, wakes; also `tub`, `menu`, `leak`), and for a pool whose water has a shape
of its own a few lines of GLSL (`waterShape`, `waterFlow`, `waterSlope`, `waterDress`: river, waves and beach, roof, cruise,
springs). It refracts what is behind it through the pipeline's copy (Low blends over the basin instead), lays caustics along the
sun on whatever is under it (`addCaustics`, never by x and z alone) and keeps a height field of rings and wakes (`splashWater`; none
at Low). Whoever stands in it is seen clear. One surface draw a pool and one small ripple pass a frame. The cruise ship's ocean is
its own shader. Its two pictures: `tools/art/water-textures.py`; a bench: `tools/art/water-bench/`; check: `water-check.mjs`.

### Floors and walls (surfaces)

`dist/assets/surfaces/` is a painted library (colour, normal, roughness; `manifest.json`), `dist/scene/surface.mjs` the shading, and
`dist/scene/surface-designs.mjs` (`VENUE_SURFACES`, keyed by the venue's asset folder) each dressed venue's design: which tile set
of the model takes which library set, mosaic `bands`, painted `strips`, floor `decals` from the venue's atlas, a dance floor's
`lights`, and the **wet deck** (`wet`: darker and glossier round the water, never paler than the dry floor beside it). Every tile is
a little its own, so none is seen to repeat; every dressed venue also gets brush grain and soft variation on its flat colours. No
extra draw calls; 29 to 68 MB on the card a pool (`surface-check.mjs` holds it under 90). Sharkfin Beach uses the library without a
design (`beach-kit.mjs`). New sources: `tools/art/surfaces/generate.mjs` (paid), then `build.py`.

### Plants

`dist/scene/plants.mjs` is every tree, palm, hedge, flower and pot, on one atlas of painted leaf clumps
(`dist/assets/plants/leaves.webp`). Eleven pools are planted with it, each by its `dist/scene/<venue>-planting.mjs` (the Cruise
Ship and the Rooftop Pool share `deck-planting.mjs`; `planting.mjs` is what they share): `uproot` takes the model's old planting
out, `plants.place(w, species, places)` as often as it likes, then `plants.build(w, root)` once. The species and their settings are
listed in `docs/art/notes/plants.md` (pictured in `plants-sheet.webp`). At most three draws a pool, each a shadow draw too; Low
about half the leaf cards, Medium three quarters. The Community Pool, the Aquatic Centre, the Aqua Disco and the Gala keep their
own pots. Check: `plants-check.mjs` (budgets, floats, nothing in the pool or on the walking floor).

### One sign painter (26 December 2026)

Every word the game letters itself, on a plate, a board, a scoreboard or a neon, is in its own **Barlow Condensed**
(`scene/kit.mjs`): `letterPlate(ctx, words, x, y, width, height)` fits them to the plate, as large as it allows, with a little
letter-spacing, centred by their ink (`textPlane`, `placeSign` and `signTexture` use it, so a new sign only names its words). The
symbols the font has no glyph for (★ ● ◈ ▲ ▼ ⇩ ⚡ ♪) are painted, the same on every machine. `loadLettering` asks for the font at
launch and the first pool waits for it, 2.5 s at most. A readout's figures share one step, a point its own. Never set a canvas
font by hand: `lettering-check.mjs` fails on it, builds all the pools and measures that nothing spills off its picture.

**Words on floors and in the models are never mirrored.** The floors' painted words are part of the venues' `floor_paint.webp`
(the shells' `stencil_paint` took the letters' rows upside down once, and every word of the Jumping Pool, the Rooftop and the
Cruise Ship came out mirrored; `tools/venues/common/floor_words.py` mended the pictures where they were). A word near the pool
reads for the player's camera (from -x) or for whoever walks up from the pool; paint on a deck shows only on the venue's
`deckSet` tiles, and not clearly on its mosaic bands. `lettering-check.mjs` also goes through every printed triangle of the
venues' models and fails on a mirrored one, on one covered in its middle by a solid piece of its model, and on one turned to the
wall it lies on (the Jumping Pool's LOW, MID and HIGH boards had their posts up through the words, and three of the Wave Pool's
faced into the wall, so nobody had ever read them). What covers a sign is moved by the piece as the model loads (`movePieces` in
dressed.mjs), the model's file left as it is.

### Props and stations

The shared things are one file, `dist/assets/things/atlas.glb`, drawn as **one BatchedMesh a pool** (`dist/scene/things.mjs`), the
signs' lettering as one mesh: water care, eye care, bin, treats table, fuse cabinet, the life-ring, net and skimmer boards, medkit
cabinet, the fin station with its goggles box, starting block, bench, lounger, parasol, lifeguard chair, bunting pole, massage
table. Each pool paints them (`PALETTES`) and lights them with its lamps. `stations.mjs` places stations and boards and
`furniture.mjs` the rest, on the plan's places, taking the model's baked one out (`w.clearBaked`), and only where it had one. Floats,
pennants and loose props are one draw each (the lane floats have a round second shape, 280 triangles each, drawn only for a
camera below 6.5 m: the Coach Cam and the intro's low shots). The Cruise Ship's lounger (a prop of its own) is painted from its
shape, clean stripes on both cushions (`tools/art/things/lounger_paint.py`; run it again after any repaint of that model). To make
one: `tools/art/things/` (`concept.py`, `make.py`, `atlas.py`; an old model is
repainted by `retexture.py`; thin things are built, never decimated). Still the venues' own: ladders, rails, the trampoline tower
and the venue models' own furniture.
The ladders' rails are bent again as each model loads, round (`dist/scene/ladders.mjs`).

**A thing that takes a baked one's place is looked at from beside it, not only from the player's camera** (26 December 2026: the Coach
Cam and the intro's low shots had shown halves of old props, signs left in the air, boards sunk in a hedge or a brick wall, black
squares on the floor and, at the Kids Pool, trees standing on the sky). What a place gives up is cut by the triangle inside its box, or
**by the whole piece** (`whole`: furniture, and the Kids Pool's boards on their rope fence), so nothing is left hanging; a wall or
hedge that comes in further than the plan's has a row in `PROUD` (`stations.mjs`); a ground modelled facing down is turned over as it
loads (`faceUp`). The floors' baked shade is lifted where a place was cleared and laid under the new things by
`tools/art/things/floor.cjs` and `floor_shade.py` (**run both again after a venue's model is packed again or a station moves**).
Check: `clearance-check.mjs`.

**No two faces of a venue's model may lie on one plane and be painted differently**: they fight for the pixels (26 December 2026:
the Community Pool's whiteboard showed plain brown, its NOTICES half black). `tools/venues/common/settle.mjs` lifts what was laid
on the other (a print, else the smaller piece) 1.2 mm off it, wherever a camera can see it; the packing scripts run it, and the
prints' material wins by a polygon offset too. Check: `coplanar-check.mjs`.

**Nothing is left in the air** where an old thing was taken out: what stood outside the box it cleared (a thatched hut's roof, a
parasol's fringe, a crown's coconuts) is in `LEFTOVERS` (`furniture.mjs`), and the Mountain Hot Springs' old snowy roofs come down
onto our boards (`onsenclub.mjs` `snowRoofs`). `hanging-check.mjs` builds every dressed venue with its real model and fails on any
piece near a station that hangs in the air and is not named there as meant (a sign on posts, the DJ's truss). It
builds them planted, as a shift has them (the planting rewrites a model's triangles, and a cut must be worked out after it), and
where a board stands in the open nothing of the model's may fit inside the board's space (an old board left behind ours).

**Behind the changing rooms' doors** (the Community Pool, Splash Park, the Sunset Lagoon, the Aquatic Centre, the Gala, the Aqua
Disco) is a room, not flat black: `scene/doorways.mjs` puts one piece on the doorway's black panel whose shader looks into a
box (tiled walls in the venue's colours, towels on hooks, a bench, a lamp), so it has depth from every camera; one picture for
all (`tools/art/things/changing_room.py`), one draw a pool, dimmed with the venue's lights, covered by the leaves when shut.

### Effects

`dist/scene/effects.mjs`: every splash, puff, star, heart and puddle is a painted sprite from one atlas (`dist/assets/fx/`), drawn
by two instanced meshes from fixed buffers (900 particles, nothing made in play; fewer at Low and with Reduce motion). The floor
ring, the light that stands behind a chosen guest (never in front: it bleached them) and the places to click (added light with a golden edge, `placeFill`, `placeRim`) are there too. A rectangle's light thins out to its edges: a zone of the Aqua Disco, with no lane rope round it, looked like a pane of glass laid on the water.
Use `w.splash`, `bigSplash`, `sparkle`, `confetti`, `burst` as before; `w.fx.sprite` for one frame. The shift's warm-up draws one of
each unseen, then empties the buffers and stills the water, so none is left in the first picture shown. Check: `effects-check.mjs`.

### People and skin

People are the same characters, repainted and re-surfaced on the same skeletons, clips and file names, with separate chunky
fingers; never human skin and no mouths on the coaches. `dist/scene/skin.mjs` is the one addition to their material (warm
wrapped light on skin, a rim of sky colour, cloth sheen, **wet skin** after the water, a catchlight in a coach's eyes); a model
asks for it with `userData.skin`, and its third picture's blue channel says what each part is. Pipeline:
`tools/art/people/make.sh NAME` (it starts from the original file in git, never from our own output; `concept.py` is the paid
step). The coaches (about 16,800 triangles with face, hands and whistle, a 2048 px colour picture), the swimmers, the fish kid,
Karen, Carl, the leopard man, Marco, the four seniors, Valentina, the DJ, the bartender, the two officials (16,000, Karen
18,000, 1024 px) and the snow monkey are done; the dog, the macaws, the fish and the crowd's bodies are as they were (the shark is a
new model, above; the crowd's shirts had white cracks, closed in their mask by `tools/art/people/crowd_mask.py`). A
VIP's crown is `dist/scene/crown.mjs`: gold, five points, a velvet cap, in two draws.
The locker's portraits (`dist/assets/coach-<name>.webp`) are of the new models.
**A new or rebuilt character is looked at running, from the side, not only standing**: a straight limb reduced to its budget loses every
ring and breaks into shards at the knee (Coach Waters did, in the old models too). `people.py` has the cures: `remesh`, `even` (the reducer
keeps limbs evenly cut), `joints` (a knee and an elbow bend by one curve); `mend.py` closes small holes, `collar.py` builds a torn collar anew.
On a finished file: `joints.py` eases a torn elbow or knee (weights only), `touchups.py` repaints a named flaw (the torn edge of
Karen's top, now one smooth curve with a hem), `mend_shards.py`
makes a mesh of loose shards (the dog, the macaws) one skin again. A fold shallower than a finger's width casts no contact shadow
(`picture.mjs`): darkened facet by facet, a low-polygon arm read as carved wood.

### The first-person arms

The creator, 26 December 2026, on a first try with human skin: "way too realistic… It's supposed to be just like the character…
very relatable to each coach." The Coach Cam's arms are each coach's own: a smooth chunky cartoon arm and hand in their skin colour
and build, their polo sleeve in the corner (`dist/assets/arms/arm-<coach>.glb`, `skin-<coach>.webp`; `dist/scene/arms.mjs`:
`ARM_LOOKS`, finger `POSES`; `coach-cam.mjs`: where the hands are and how each item is held). Only the coach in play loads; capsule
arms stand in while loading and with `?nomodels`. Made by `tools/art/arms/` (redo `measure.py` when a coach's model changes); the
carried items have a 1024 px copy (`carry-<item>-hd.glb`) for the hands. Check: `arms-check.mjs`. Not yet judged in motion.

### Sharkfin Beach

No longer code shapes: `dist/scene/beach.mjs` is the build order, with `beach-kit.mjs` (boards, posts, rope; one mesh a material),
`beach-jetty.mjs`, `beach-shore.mjs` (sand, tide line, towels; flat wherever anybody walks), `beach-things.mjs` (generated models,
`dist/assets/props/beach-*.glb`, instanced), `beach-sea.mjs` (islands, boats, painted clouds) and `beach-planting.mjs`.

### One horizon (26 December 2026)

The Jumping Pool's is its country club's grounds (`assets/dive-club/horizon.webp`, `tools/venues/dive/horizon.sh`). A venue that paints its horizon keeps none of the general sky's land behind it (`w.ringLand`, scene/dressed.mjs `horizonRing`,
read by scene/sky.mjs): all round (Splash Park, the Kids Pool, the river), no hills, sea or lighthouse; on the land sides only
(the Sunset Lagoon, the Wave Pool), the painting's ends melt into the haze (`openEnds`), a few islands cut from the same painting
lie far out (`horizon.islands`, in the ring's own mesh: no draw call), and the Wave Pool's sand ends at the shore (`endSand`).

### The lip on a wave (26 December 2026)

Seen from the water a crest was a ruled cut in a pane of glass. The waves' shader (`dist/scene/wave.mjs`, `vCrest`) lays a thin
ragged thread of spray on each crest, broken along its length, with lace behind it: strong on a big wave, nothing on a gentle
swell, and quiet from the player's camera. No new draw call; the simulation is not touched. Halfway between two crests the nearest
one changes from one row of the mesh to the next, and the distance to it ran through nought there: a hairline of lip straight across
the pool, until the shader knew that row by its steepness (`whole`).

### The round hot tubs (26 December 2026)

The Cruise Ship's and Senior Aqua Fit's (`dist/scene/tub.mjs` `hotTubWater`): the shared water in its `spa` look, with round soft
bubbles that swell out of it and pop (moved on the card: nothing written in a frame but the time). Each takes two draw calls, as
the flat disc and its beads did.

### The plant room, the main menu, the venues' walls and views

- **The leak's plant rooms** (`leak-art.mjs`, `leak-light.mjs`, one dressing a room in `scene/leak-rooms/`): tiled walls, pipes,
  caged lamps and the shared water as the flood, lit by **its own painted light, no three.js light**. A new thing down there takes
  `kitMaterial`, `modelMaterial` or `ctx.lit`, or it is lit by the hall's sun. About 35 to 45 draw calls down there (it was about 280).
- **The main menu**: the painted far wall is kept and everything on it that should stand out is real (`menu-hall.mjs`: the camera
  never moves, so each front face wears its own pixels of the painting), with the wet deck, coping, basin, palms and clock hands
  (`menu-things.mjs`). Its mirrored water is its own. Made again with `tools/art/menu/wall.py`.
- **The Community Pool** has a painted harbour outside its windows (`assets/club/harbour.webp`, on half a cylinder 40 m out, so it
  slides as the coach walks), and its near wall, which only the intro's close shots see, the tiles and plaster of the others with a
  clock, pictures and towels (`harbourside.mjs`). **The Rooftop Pool's** city has furnished roofs, streets and a repainted skyline.
- **Senior Aqua Fit's near side** is only a low wall from the player's camera; for the Coach Cam and the low shots the far
  side's glazing is mirrored onto it (`seniorclub.mjs` `nearGlazing`), so the roof lands on columns all round.
- **The Aquatic Centre's name** is a lit sign on a navy board past the window frames, the model's letters set on it
  (`aquaticclub.mjs` `nameBand`).
- **The Gala, the Disco and the Kids Pool** got set pieces: the Gala's in a second model, `arena-club/finale.glb`
  (`tools/venues/arena/finale.sh`; the hall itself is not rebuilt), the Disco's and the Kids Pool's in their `shell.py` (a rebuilt
  venue needs `common/fin_shadow.py` run after packing).

### Photographing and measuring the game

- **Pictures**: `NODE_PATH=$(npm root -g) node tools/art/shoot.cjs --pools club,wave --views wide,eye --out PREFIX` takes the same
  shift, guests and frame every time, so before and after lie side by side (`--quality`, `--look <coach>`, `--carry <item>`; views
  `wide`, `eye`, `low`, `water`, `guest`, `coach`, **`stations`** (every station and board from two sides, on one sheet: look at it
  whenever a thing is placed, moved or taken out), **`walk`** (twenty pictures from the deck at eye height, out at every wall and along
  every walk, on one sheet: look at it after any change to a pool's room, views or light) or your own; a camera inside the room has
  the near wall, the ceiling and the sky up, as the Coach Cam has). Drawn in software: true to the shaders, silent about speed. One paid
  image or model job: `node tools/art/fal.mjs` (`FAL_KEY`; it logs what it cost). What is in a model: `tools/art/glb-info.mjs`.
- **A real card**: `tools/perf/gpu-cost.mjs --pool club --real [--parts] [--queries "&noaa|&noglow"] [--menu]` says what a frame
  costs the card in milliseconds and which part of the picture costs it. Without a card here, GitHub's Macs have one: a `mac` part
  in `tools/perf/queue.json` (its `defaults` and `jobs`, base against patch like the rest; a case with `"tool": "gpu"` runs gpu-cost,
  `"start"` runs `tools/perf/start.mjs`: how long the game takes to open, and each pool) runs in `perf.yml`, on a push to `claude/**`
  that changes the queue or by hand.

### Adding a pool in the new look

1. A target picture (`docs/art/targets/`) and its row in `LOOK.md`'s table.
2. A grade in `grades.mjs` and a water row in `WATER_LOOKS` (`createWater`, `addCaustics`; no water shader of its own).
3. A design in `VENUE_SURFACES`: bands round the pool and a `wet` deck.
4. A `<venue>-planting.mjs`, `loadPlants` in its `VENUE_LOADS` line, and the pool added to `plants-check.mjs`.
5. A `PALETTES` row; stations and furniture on the plan's places (`stations.mjs`, `furniture.mjs`), not baked into its model.
6. Nothing built or compiled mid-shift (`warmCast`), everything freed with the venue (`memory-check.mjs`).
7. Shoot it beside its target, at Low too; check draw calls and triangles against `LOOK.md`'s budgets.

## Coach Cam — optional first-person view

A switch on the welcome panel turns shifts into a physical first-person view, and **V** flips between it and the overview mid-shift. It is off at every launch (since 15 October 2026, the creator's word: a choice saved before is not brought back) and lasts for the session. The overview stays the default and the reference framing for the game.

- **The camera is the coach's eyes.** It sits at eye height (1.52 m), just above the water while swimming, and travels through dives and climbs. The coach's own body is hidden. The coach's own two arms ([The first-person arms](#the-first-person-arms)) and whatever the coach carries are drawn in a second pass with their own narrower field of view (56° vertical), so they read clearly and never clip into the world.
- **Field of view.** 92° horizontal at 16:9, adjustable from 80° to 105° with the mouse wheel, + and − or the ⚙ menu's camera row; its Reset restores 92°. The vertical angle is kept between 50° and 78°, so phones in portrait are capped instead of fish-eyed. Pitch is limited to ±80°.
- **Two motion systems.** The camera follows the coach directly and stays steady when the coach bumps into things. It only bobs 1–2 cm walking and about 3 cm dashing, dips about 3 cm on landing, kneels while bandaging, and tips back on a slip. The hands hang off springs that settle in roughly 100–200 ms:
  - they keep part of their place in the world on a fast turn and swing after the view;
  - walking, they swing and bounce 2–4× more than the camera;
  - they drop on a jump and squash on landing;
  - they reach toward whatever is grabbed or handed over, and hold up the red card;
  - they fly up on a slip.

  Reduced motion removes the head bob and hand sway.
- **Items live in the hands, not on the camera.** Fins, the chlorine bucket (heavy, so on slower springs), eye relief, goggles, dog treats and the medkit sit in the hands. The flashlight lights the hands during a blackout, the life ring is held in both hands, and the skimmer and fish net are held on poles. Dangling things swing like pendulums. With a fish in the net, the hoop comes right up to the coach's face and the fish fills the screen.
- **Looking and acting.** W / S walk along the view, A / D step sideways, ← / → turn. Clicking the pool captures the mouse for looking around, and Esc frees it. With the mouse captured, a click acts on whatever the crosshair is on, and the crosshair names it: select a swimmer, then look at a lane and click to send them there. Without capture, drag to look; on touch screens, drag to look and tap to act. E still uses the nearest interaction, but prefers anything within 45° of the view over what is behind.
- **HUD.** The E prompt sits just above the hands. It only shows when something is in reach, or when the coach is busy, swimming or slipping. Swimmer tags further than 16 m away are hidden.
- **Simulation contract.** The app mirrors the view's heading into `sim.coach.lookAngle`. While it is set, the coach faces where the player looks (walking and swimming) and `nearestInteraction` ranks options off to the side lower. With the Coach Cam off it is `null` and the simulation behaves exactly as before. `dist/scene/coach-cam.mjs` is pure view code: it reads the simulation and never changes it.

**At arm's length of the eye nothing is drawn** (26 December 2026, `dist/scene/near-eye.mjs`): at Sharkfin Beach a guest's swim tube filled the screen. A body standing in the eye's own space goes whole, so it is never seen from inside; any rigid thing worn or carried that comes within 0.55 m of the eye goes by itself. It is hidden for the drawing of the frame alone.

**A tag stands aside** (the same day: "Senior" was written across Karen's forehead). Each frame the screen boxes of the people within 5.5 m of the eye are worked out, as wide and tall as their heads with the hair (`TagCover`, numbers written into one array: nothing is read from the page); a tag that would lie on somebody much nearer than its owner, or on a near person's face, fades out and comes back as they move on. Its owner's own hold-E wheel is never faded.

## Coach Waters — the coach's model

The coach is Coach Waters, a Meshy-generated character (24 bones; repainted by the art pass, [People and skin](#people-and-skin)) with ten clips made in Blender (`tools/blender/README.md`): **Run**, **Walk**, **IdleScan** (head scanning left and right), **IdleScratch** (the same, then a head scratch), **Swim** (a freestyle crawl), **SwimRing** (his own: swimming with the life ring) and **Panic** (jumping without a pause with the hands up, which only the swimmers play); and since 29 November 2026 **CarryUp** (the arms raised over the head to hold up what he carries, laid over the other clips' arms: below). They can be previewed in the Anim Bench artifact (`tools/viewer/README.md`).

- **Run is every movement on foot** (walking, dashing), played faster or slower with his speed so the feet keep up with the floor. **Swim is the crawl**, played on his front in the water.
- **SwimRing is swimming with the life ring, and only that.** From the dive into the pool until the ring is handed to the swimmer he plays SwimRing, whether he is moving or floating: both arms are held out ahead of him round the ring, **still** (no windmill), the body does not roll and the face keeps to the front, and **only the legs kick**, a little faster as he swims faster (a gentle 0.85 times the clip's pace floating up to 1.3 times at his full swim speed of 4.2). It is the coach's alone (no other character has the clip, and a guest never holds a ring), and it is chosen by `ring` (he carries the life ring) and `prone` (he is swimming or diving) in `CoachRig.update`, ahead of every other rule: the ring on the deck is still Run and the idle scan, the fish net in the water is still the crawl, and once the ring is handed over the old rules are back. A file without the clip carries the ring with the crawl, as before. The clip is made in `tools/blender/character_clips.py --character coach` (the arms held by the same two-bone solver as the crawl's, straight and a little apart; the legs a six-beat flutter) and copied into the file by `transplant_clips.py`; `rig-check.mjs` holds it to what the brief says (the hands high and within 3 cm of the shoulder all through, the feet kicking in turn, no roll, the face ahead, the hips still, the feet on the floor) and `coach-model-check.mjs` to when it plays.
- **Walk is only the start of a shift.** While the 3-second countdown runs he walks in from a few steps away (3.6 units, at the walk clip's own speed) and is exactly on the spawn point when the countdown reaches zero. He comes from straight behind the spawn point when that ground is clear, else from the nearest clear diagonal or side (`planIntro`). Nothing in the simulation changes: only what is drawn.
- **Standing** plays IdleScan, with an IdleScratch after a few seconds of standing still (never while a job is in hand).
- **The classic coach stays, as a fallback only.** It is still built and posed, hidden behind the model. Since 15 October 2026 the game always plays Coach Waters (the creator: "make sure that we add always the new characters"): the *Switch to the classic coach* button is gone from How to play, no crash tier takes him away, a classic choice an older version saved is forgotten, and `?coach=classic` brings the classic coach back for that one page only (a test). (His file is still `coach-panic.glb` and his choice is still called `panic` in the code: only what the player sees was renamed.) If the model fails to load, or a clip throws, the classic coach plays.
- **Panic is in his file** (every rigged character has it, see The swimmers' models) but he never plays the swimmers' hop: he panics in his own way, below.
- **His face, and three clips of trouble (21 October 2026).** The creator: "more personality to the coach … face expressions and maybe like three more animations … chaos, struggle, panic. Like eyes wide open … we don't have mouth … so we have to be very expressive with the eyes and with the eyebrows when there's trouble." The Meshy model's face was paint, which cannot move, so `tools/blender/coach_face.py` gives him one that can: new smooth eye balls over the painted ones (a little bigger, hiding the painted dots), a black pupil with a white glint on each, an upper and a lower lid round each eye (skin shells with a dark line on the edge, tucked behind the face when open), two 3D brows where the painted ones were (painted out of the texture into forehead skin), and the moustache, his own, weighted to three bones. 18 bones under a `Face` bone under the head, whose frames at rest are the model's own (metres, x to his left, y up, z forward), and a second primitive with its own flat-coloured material; no clip keys them. `dist/scene/coach-face.mjs` poses them after the clips, every frame: nine **expressions** (`EXPRESSIONS`: neutral, focus, worried, alarm, panic, struggle, dizzy, dismay, relief) of eye size, lid heights, gaze, pupil size, brow ends, moustache curl, sag and bristle, eased from one to the next (a fright in a few frames), with blinks and glances when at ease, the pupils shaking and darting in a panic and circling when dizzy, the brows trembling in an effort and kept in front of a grown eye. **Which one** is `coachMood` (scene.mjs, render only: nothing in the simulation changes): just slipped on a wet spot, dizzy; a new incident (its sting), alarm for 1.3 s; a heavy job in hand (`HEAVY_JOBS`: hauling a guest back on the rooftop, helping one out of the cruise pool, straightening a lounger row, resetting the breaker) or towing a swimmer with the ring, struggle; a save, relief; a catastrophe or a broken streak, dismay; the loudest open problem at 80 or more, panic standing still and worried on the move; 55 or more, worried or focus; else focus on the move and neutral standing. The **clips** (`character_clips.py --character coach`, put in his file by `transplant_clips.py`, grounded): **Startle** (one shot, 1 s: a little hop back, the arms flung up by the head, frozen a moment, trembling), played from standing when an incident starts; **FreakOut** (a loop, 2 s: hands clamped to the sides of the head, twisting from side to side looking for help, stamping, the arms flying up once), when he has stood still for 0.8 s with something urgent unanswered; **Haul** (a loop, 1.33 s: feet braced, leaning back, heaving with both hands, trembling), through a heavy job; and since 23 October 2026 **Massage** (a loop, 2 s: bent over the massage table, the hands pressing a guest's back in turn; README "The massage"), while he massages. A run, a swim or the ice always comes first. Pictures: Anim Bench's Face panel (every expression, with the clip it goes with); checks: `coach-face-check.mjs` (the file's face bones, each expression on them, the mood, blinks and stillness), `coach-model-check.mjs` (when the new clips play), `rig-check.mjs` (the face's bones and mesh, kept apart from the skeleton the others share). Verified by CPU and in Chromium with software drawing (renders of every expression and clip, the startle and the haul fired in a shift); not yet seen on the creator's machines. In the overview the camera is above him and the cap's brim hides the brows: the eyes and the body do most of the work there.
- **What he carries, he holds up over his head with both arms (29 November 2026,** the creator: "let's duplicate the size of the
  objects the coaches grab so they are clearly visible… they grab it with both arms straight up and item is above head… add
  this rigged animations of uppering both arms with object"). Every coach's file has a clip of its own, **CarryUp**
  (`tools/blender/carry_up_clip.py`, plain Python, safe on a file with a face): his IdleScan with the eight arm bones (collar
  bones, upper arms, forearms, hands) turned to the raised pose, the collar bones shrugged 22°, each arm straight up from its
  shoulder (two-bone IK, the wrist right above the shoulder at 99.7% of the arm's reach: since 29 November 2026 "12 o'clock",
  the creator's, not the V wide of the head it was first; the arms brush the sides of the bigger heads, Coach Fontaine's afro
  most). The game does not play it as a clip: it lays
  its arm rotations over whatever plays (`lift` in `CoachRig.update`, coach-model.mjs `raiseArms`), so the legs run, walk or
  stand and the raised arms sway with the chest, going up and down over 0.2 s (`LIFT_TIME`). The item (`liftCarry`, render only)
  sits above his head between the hands: its middle over the hands' middle, its underside at the fingertips, or no lower than
  10 cm under the top of his head (`crown`, from his body at rest, so it rests on Coach Fontaine's afro instead of in it), twice
  its size (`LIFT_SIZE`) but no longer than 1.3 m (`LIFT_LONGEST`: the life ring, already 1.24 m across, and the poles stay their
  own size), a pole (the mop, the fish net, the skimmer: nearly twice as long as wide) turned to lie across from hand to hand.
  Every kind of thing he carries: fins (a tube at the river and the waves), the life ring on the deck, the flashlight, the medkit,
  the chlorine bucket, eye relief, goggles, the dog's treats, the mop, the fish net, the skimmer, and the bar's tray, which had
  no model on him before and now is a round silver tray with a margarita for each one still to serve. Not in the water (SwimRing
  is as it was, the ring ahead of him), at a job (mopping, a guest calmed, the massage, a heave), or sliding on the ice; then the
  item is where it was before. The classic coach raises his two arms and holds it at the same height. The Coach Cam's hands are
  unchanged. Checks: `coach-model-check.mjs` (with a stand-in skeleton: up in a fifth of a second, the clip's pose, twice the
  size, above the hands and the head, the run's legs under it, down at a job and in the water, the classic coach too, and the
  clip in all six files with IdleScan's tracks), `rig-check.mjs` (the clip stands on the floor like every clip). Seen in
  Chromium with software drawing on all six coaches (fins, the ring, a pole; standing and running) and with Coach Waters in a
  shift with every real item; not yet on the creator's machines.
- **What he carries is a model of its own (29 November 2026,** the creator: "you're adding old assets… Those are not the fins that
  we have… make one for the mop and for all of the assets… generated from Meshy or one of those. Very well optimized. I don't want
  heavy assets"). The thirteen things a coach carries were built from boxes and cylinders in code; each is now a model, drawn
  first by GPT Image 2.5 on fal in the game's chunky toy style (from a line naming the item, its colours as the old one's: the
  yellow fins with teal foot pockets, the orange ring with white bands, the red kit with its white cross…) and made 3D by Meshy 7.1
  (image-to-3D, about 3,000 triangles, a base colour texture, no PBR). `tools/carry_props.sh RAW_DIR` turns each Meshy file into
  the pose of the item it replaces (`tools/carry_props.py`: a root node, the mesh untouched; the turns are in the script),
  made its texture a 512 JPEG (repainted since, below) and quantized it (gltfpack), into `dist/assets/props/carry-<item>.glb`: 95 to 180 KB each then (the raw Meshy files, 2 MB each with 2,048 textures, are not kept). In the game (`dist/scene/prop-models.mjs`,
  `CARRY_PROPS`, `carriedModel`) each model takes the place and size of the code-built item, its box's middle where that one's was
  and its longest side as long, so every hold (the ring ahead in the water, the mop's head on the floor, the poles reaching
  forward, the torch's glow at its lens) and the overhead fit above work as they did; the code-built item stays as its stand-in
  until the model is in, and for good with `?nomodels` and in the checks (nothing asked the model to load). What the game shows
  or hides on an item is kept outside the stand-in: the fish in the net, the skimmer's catch, the tray's margaritas, the torch's
  glow. The models load behind the menu (app.mjs) and a shift's warm-up draws one of each (incident-view.mjs `warmCast`), so the
  first pickup sends nothing to the graphics card. The same model is the item wherever it is handled: in the coach's hands and
  the Coach Cam's (the net turned to reach away), on its rack (the flashlight, the medkit, the fish net, the skimmer, the mop in
  its bucket; since 26 December 2026 the treats on every bar and kiosk too, which kept the old plain box), the life rings on their mounts, thrown and hauled, the fins and goggles a guest left on the deck, the fins
  flying to a guest, and what the dog runs off with. Since the art pass they are repainted, with normal and roughness maps (WebP, under 600 KB each), and have 1024 px copies for the Coach Cam's hands. Not changed: the fin station's own fins (its model), the guests' tubes at
  the river and the waves (their colours tell them apart), the treats on Senior Aqua Fit's and the resort's tables. The
  **Coach Carry Bench** artifact holds these models over each coach's head for the creator to place them coach by coach; what
  is saved there becomes the game's numbers. Check: `carry-props-check.mjs` (each file and its `-hd` copy, under 600 KB and 4,000 triangles,
  quantized, three WebP pictures; the fit's middle and longest side, the stand-in hidden, what is kept outside it, the code-built item
  alone when nothing asked for the model). Seen in Chromium with software drawing (each model rendered from three sides, and
  every item over Coach Waters' head in a shift); not yet on the creator's machines.
- **What he carries glows (29 November 2026,** the creator: "let's add like a glow or something so we can emphasize more that
  they're items… sliders so I can move the parameters of the glow position or type… even with like colors"). Render only:
  `dist/scene/item-glow.mjs` gives the item in a coach's hands a glow when he picks it up (scene.mjs `syncOneCoach`, never the
  Coach Cam's hands, never in a headless world) in four layers, each on or off: a **halo** (a disc of light round the item,
  facing the camera: soft, a ring or rays), a **rim** (its edges lit, an additive overlay drawn on its own meshes), an
  **outline** (its meshes drawn again a little bigger from the inside, a solid line round it) and **sparkles** (stars
  twinkling round it), in one colour and strength, pulsing; the halo's and the sparkles' middle can be moved off the item's.
  Sizes are in item sizes (the mean of its two longest sides, so a pole's halo is not as long as the pole). `GLOW` is the look
  the game draws, the creator's, saved in the bench on 30 November 2026 (a soft gold halo one item size across, a gold rim and
  six sparkles, faint at strength 0.2, pulsing 35% at 1.2 a second): the **Coach Carry Bench** runs this same file and has a Glow panel (presets, the layers, the halo's shape, colours and any colour,
  sliders for strength, size, position, the rim's edge, the outline's width, the sparkles and the pulse, a day and a night
  backdrop) whose Save stores the look beside the placements. The glow is marked so the overhead fit leaves it out
  (coach-model.mjs `fitOverhead`); it is made again on a model that arrives after it; each frame only its numbers change; the
  shift's warm-up compiles it. Check: `item-glow-check.mjs`. Seen in Chromium with software drawing (the bench's presets, and
  the gold glow from the game's camera at the club and the Lazy River); the additive light depends on the tone mapping and the
  venue's light, so how strong it reads is for the creator's machines to judge.
- **Where each item sits over his head is the creator's (30 November 2026).** In the Coach Carry Bench they placed the items on
  Coach Waters ("apply the same settings for all as waters"), then on every coach ("I've applied all items for all coaches").
  `dist/scene/carry-places.mjs` (`CARRY_PLACES`, per coach and item) holds what they saved, written by `tools/carry-places.mjs`
  from the bench's saved placements (ArtifactData's list of the `placements` collection, saved to files): metres from the
  midpoint between the coach's hands (the hand bones) in the CarryUp pose, in his frame (x to his left, y up, z forward), a turn
  in degrees (Euler XYZ) and a size times the game's (the fins 1.5 times, the life ring three quarters, the tray, the kit and
  the flashlight bigger, the net small and lying across, the mop across with its head to his left). Only what they placed goes
  in. `liftCarry` puts each there from the coach's own hands, turned and sized as placed, easing in as the arms go up; an item a
  coach has no placement for takes Waters', exactly, and an item nobody placed (the river's and the waves' tube, but for
  Fontaine's) the game's own (`fitOverhead`, above), as does the classic coach. The skimmer is Waters' on every coach (the
  creator: "make sure the skimmer for all coaches is the exact same settings as waters!"; written into every coach's saved
  placements in the bench too, so the bench shows it). To change one: place it in the bench, Save, read the collection with
  ArtifactData into files and run the tool. `coach-model-check.mjs` pins the placement, turn and size, and Waters' for a coach
  without one. Seen in Chromium with software drawing: every coach holding every item in a shift (a grid of 78 pictures).
- `dist/scene/coach-model.mjs` is pure view code and `coach-model-check.mjs` covers it. The GLB comes from `tools/blender` (`smooth_joints.py`, `game_export.py`, then `ground_clips.py`, which stands his clips on the floor); replacing `dist/assets/coach-panic.glb` replaces him in both the game and the viewer.

## The swimmers' models

The guests are five Meshy characters, not balls and boxes: a boy (1.58 m), a tall man (1.84), a woman (1.70), a heavy-set man (1.56) and a tall woman (1.86), each with the goggles on their eyes (`dist/assets/swimmer-*.glb`, loaded in parallel with Coach Waters at the start; triangles and pictures: [People and skin](#people-and-skin)). They are rigged on Coach Waters' own skeleton, so they play his four clips. Which of the five a guest is comes from the guest's `skin` number, so it stays the same for the whole shift.

- **Clips.** Standing in the queue is IdleScan with an occasional IdleScratch, each swimmer a different moment into it so the queue does not move in step. Walking is Walk up to a brisk pace and Run beyond it (a little hysteresis, so a swimmer on the edge does not flicker), played at the speed that keeps the feet on the floor (each model has its own ground speeds). Swimming is **Swim**, a freestyle crawl made standing (like every clip; the world sync lays the swimmer on its front) and played at a stroke rate that follows how fast they swim, from a lazy two seconds a stroke for a beginner to under a second for a pro: each arm goes round the shoulder, pulling deep under the chest with the elbow high and coming back over the water with the elbow leading, the shoulders roll toward the pulling arm, the feet flutter in a six-beat kick, and the face is in the water and turns out to the side to breathe once a stroke. A swimmer at a problem strokes slowly, one fleeing or being evacuated flails. A model without the clip swims with Run.
- **Panic.** A swimmer who panics on the deck (the pool is closed for a fish, a dog or a cannonball, or there is a mess in the queue) plays **Panic**: a hop on the spot without a pause, both feet off the floor every half second, the hands and arms thrown up and flapping, the head tipped back and shaking, twisting one way and then the other on each hop. Each swimmer starts it at a different moment, so a crowd does not hop in step. It is the whole body, so the poses below are not laid over it, and the fins, which stay on the floor, are hidden while it plays. With reduced motion the swimmer stands with the hands up instead of hopping, and a model without the clip hops the way the classic swimmer does. A swimmer running away or in circles with the hands up is still Run with the arms posed.
- **Poses.** The world sync still poses the classic swimmer's arms and legs for what is going on, and the model copies them onto its own bones while they last (the "puppet" layer, `u.puppet` in `dist/scene/actors.mjs`): panic with the arms up, climbing out the ladder, treading water, sitting at rest, the trampoline and the leap away, the slip onto the back, and an injured swimmer lying on the deck. The copy is eased in and out, so a swimmer blends from a clip into a pose instead of snapping. The forearms, hands, knees and feet are straightened to the model's rest pose, since the classic swimmer has no elbows or knees. An aqua guest's warm-up arms (the aerobics) play only while they stand (in the queue, in the water): walking, every guest plays the plain Walk clip (17 October 2026: the warm-up laid over a walk made the "spaghetti" arms the creator saw at the Aqua Disco), and a disco dancer whose model has the routine's clip dances with its own arms. **Into the water** (18 October 2026, the creator: "they start perpendicular to the lane for half a second… the Aqua Aerobics swimmers… walk on top of the water"): a lap swimmer jumps in at the start of the near length, straight ahead of where they walked to and facing down the lane (circuit 0; it used to be 30, the turn across the near end, where every new swimmer lay side-on to the lane for most of a second), and an aqua guest jumps in at the edge and swims out to the spot face down (`aquaSwim` in `dist/sim.mjs`: the crawl, at the same 2.4 m/s they used to glide upright with the Walk clip playing), then stands up to work out; one with a problem swims back to the wall the same way (`shift-check.mjs` keeps both).
- **What rides on them.** The VIP crown (no sash since 4 November 2026, the creator's), the daredevil's star and cape, the sore eyes, bandage, fins and the queasy tint (green) are placed from each model's own numbers (the eye line, how far the chest reaches front and back) and scale with its height, so they sit on a 1.56 m guest and a 1.86 m one alike. The crown, star, sore eyes and bandage follow the head bone and the cape the chest bone (a mount, a child of the bone that stands for the swimmer as it is at rest), so they go up with a hop and tip with the head. A model's suit and cap are its own, so a guest's type is shown by the colour of the disc on the floor under their feet (green beginner, blue intermediate, red pro, purple aqua, orange daredevil, gold VIP) as well as by the tag over their head. The dog stays as it was; Carl, the leopard man and the fish kid are models of their own (see The cannonball men and The fish kid).
- **The classic swimmers stay, as a fallback only.** They are still built and posed, hidden behind the models. Since 15 October 2026 the models are always played: the *Switch to the classic swimmers* button is gone, no crash tier takes them away (`dist/gfx.mjs`), a classic choice an older version saved is forgotten, and `?swimmers=classic` brings the classic swimmers back for that one page only (a test). If a model fails to load (the game waits at most six seconds for them), or a clip or pose throws, that swimmer is the classic one.
- **The dances** (16 October 2026, for the Aqua Disco). Three clips, made on the Coach's skeleton by `character_clips.py` (`dance_clip`: a bar of four beats at 120 BPM, 48 frames; the arms only, pumping up on the beat and down on the half beat, the other hand on the hip, with a bounce, a sway, a nod and heel taps), transplanted onto the five swimmers, Marco and Valentina and grounded: **DanceRight** (the right arm up to the beat), **DanceLeft** (the left) and **DanceBoth** (both). The rig plays them at the time the routine gives (`SwimmerRig.update`'s `dance`: the clip's time is set, not run), never at its own pace, so every dancer is on the same beat; a dancer in trouble (a cramp, a panic) leaves the dance for its own clip.
- **Not in the game yet.** Three of the five named premium characters (Dona Berta, Nico, Bruno) and their waiting clips are still only in Anim Bench. Marco is in the game since 16 October 2026, as the Aquatic Centre's star VIP ("the Missile"), and Valentina since the same day, as the Aqua Disco's instructor.
- `dist/scene/swimmer-models.mjs` is pure view code and `swimmer-model-check.mjs` covers it (with stand-in skeletons, so it needs no GLB). The GLBs come from `tools/blender` the same way as the Coach's (`game_export.py --height`, `rig_from_template.py`, `retarget_clips.py`, `ground_clips.py`, and `transplant_clips.py` for Panic); replacing a `dist/assets/swimmer-*.glb` replaces that swimmer in both the game and the viewer, and the table at the top of the module holds the numbers measured from it.

## The cannonball men

The Cannonball incident (💣, from level 6) is done by one of two very round models with belly bones, **Carl** and the **leopard man** (a placeholder name): `dist/assets/carl.glb` and `dist/assets/leopard-man.glb`, about 1 MB each, with the six clips every character has and a heavy one-shot **Cannonball** jump into the water that only they have (`tools/blender/README.md`, "A character with a belly"; both can be previewed in Anim Bench).

- **One of them per level.** The levels take turns: Carl on the even levels (so level 6, where he is introduced, is his, then 8, 10, 14, 16, 18 and 20) and the leopard man on the odd ones (9, 13, 15, 17 and 19), in the same way for a drill or a booking. A shift's own `cannonball: "carl" | "leopard"` in its config wins over that (`cannonballMan` in `dist/incidents/carl.mjs`). All the cannonballs of a level are the same man, and what the player reads names him: the sting, the alert, the tag over his head, the toasts, the map's icon for the level, the stag party's card and the results tip, and the customer he turns into when he is red-carded before the edge (who is him in the queue and in the lane too). `?cannonball=carl` or `?cannonball=leopard` in the address puts that man in every Cannonball incident, whatever the level (to look at him). Only the one the level needs is fetched, when the level starts, long before the incident; without him (a model that did not load, or `?swimmers=classic`) the classic Carl plays.
- **Through the incident.** He comes in on Run (Walk when slow), by how fast the floor goes under him. At the edge he **crouches** with the arms swung back (the Cannonball clip, slowly, while the simulation winds him up and charges: he stays at the edge instead of backing away and running up again), pushes off, and **jumps**: the clip is made in place and is played frame by frame from where the simulation has him, so the take-off is the clip's take-off and the **splash is the clip's splash frame** (frame 37, when the water is reached) at the moment the simulation says it is. From the splash until he is out on the deck he plays **Swim**: he settles onto his front just after the splash, swims to the wall on the crawl (turning round to it, not at once), stands up as he climbs the wall, and runs on to the next spot (Run). `dist/scene/figure-pose.mjs` is the pure map from the visitor's state (status and timer) to the clip, its time, and how far he lies on the water.
- **The crowd panics while he is in the water**, from the splash until he is out on the deck, and only then. **The swimmers in the pool stop where they are**: the lanes stand still (as in a rescue, so nobody loses happiness or workout time to it) and each swimmer, standing up in the water to the waist (over a third of a second, and down again when it is over), hops with the hands up (the Panic clip). **Everyone idle outside the pool**, the swimmers waiting in the queue, hops with the hands up too, as in a cleanup. Swimmers walking on the deck (to the pool, or out of it), the coach and the fish kid are not part of it. Once he is out they go back to what they were doing. The stall and the goggles his splash costs the swimmers near it are still there. The simulation's part is `crowdPanic()` (an incident system can ask for it) and `heldInWater` in `dist/rescue.mjs`; the scene's is the Panic clip for those it holds and for the queue, and with reduced motion (or the classic swimmers) the same hands-up pose the classic swimmers strike.
- `dist/scene/swimmer-models.mjs` loads and rigs them like the five swimmers (`FIGURES`, `loadFigure`, the `figure` on the visitor), the incident view poses him (`poseFigure` in `dist/scene/incident-view.mjs`), and `swimmer-model-check.mjs` and `chaos-check.mjs` cover them with stand-in skeletons, no GLB needed.

## The fish kid

The kid of the 🐟 Fish Kid incident is a model too, with his bucket in his file: `dist/assets/fish-kid.glb` (a boy of 1.2 m, about 1.5 MB: Nico's mesh and skeleton, with his six clips, the four below and a Meshy 7 bucket, 6k triangles, made from a picture generated with Nano Banana Pro; its source is `tools/blender/assets/bucket.glb`). It is fetched when a shift that can have the fish incident begins (`loadFishKid` in `dist/app.mjs`; `?swimmers=classic` or a model that does not load leaves the classic kid with the classic bucket).

- **Four clips, made by `tools/blender/carry_clips.py`** from his own Walk, Run and IdleScan with the arms replaced by one hold in every frame, the bucket at his chest and a hand on each side, so it sways with his body: **CarryIdle** (standing, looking about, no head scratch with both hands full), **CarryWalk**, **CarryRun**, and the one-shot **BucketDump** (30 frames: a breath in, the bucket heaved up and out and tipped mouth-down past the horizontal while he leans over the edge, a shake, and lowered). The legs stay planted in the dump and the arms are two-bone IK to the bucket's sides.
- **The bucket goes where the hands go, in the file.** His skeleton has a node of its own, `BucketMount`, a child of the chest bone (not a joint) that the four clips key (position and rotation); under it `BucketFrame` undoes the bone's rest pose and the armature's scale, so what is inside is in metres in his own frame, and `Bucket` is the mesh, standing at the chest where the hands hold it at rest (extras: its height). So Anim Bench shows the bucket in his hands through every clip, and the game needs nothing but the file (`attachBucket` in `dist/scene/swimmer-models.mjs` hides the classic bucket, and the classic fish that rides in it: there is no fish in his bucket, it is not seen until it is out, in the pool).
- **In the incident** (`poseKidFigure` in `dist/scene/incident-view.mjs`): while he has the fish he is on a carrying clip, a **run** at his own pace (`toRun`: a child's stride is short, so the 2.3 m/s the incident walks him at is a run for this model); in `dumping` BucketDump is played over the second the incident takes (`dumpEnd`, frame 19: the bucket is fully tipped when the simulation lets the fish go, and only then does the fish show, in the pool: see The fish); then he cries with the classic hands-over-the-face arms (the puppet) and the empty bucket is taken out of the mount and lies on the deck beside him. Nothing in the simulation changed.
- `swimmer-model-check.mjs` covers the file (the mount, its frame and the bucket in it, each clip keying the mount), the rules (carry idle, walk, run, no scratching, dump scrubbed), the scene (the bucket in the mount with no fish in it, the bucket on the deck, a broken model giving the classic kid and his own bucket back) and the manifest. Anim Bench lists him as **Fish kid** (the same boy as Nico “Splash”, who has no bucket).

## The fish

The fish the kid lets go is a model too: `dist/assets/fish.glb`, a chubby olive-green cartoon fish with big white eyes, brown lips, buck teeth and a spotted flank (7.2k triangles, 360 KB: Meshy 7 from a picture supplied for it, one mesh and one 1024 px JPEG, no skeleton). It replaces the koi that `fishObject` (`dist/scene/props.mjs`) builds from balls.

- **Everywhere a fish is drawn.** The one loose in the pool, the one in the net on the rack and in the coach's hands, and the Coach Cam's net. `fishObject` still builds the koi and calls `dressFish` (`dist/scene/fish-model.mjs`): the model goes in beside the koi's parts, which stay under it, hidden. A fish made before the model came is dressed when it does (a few wait for it), so the koi plays when the file never does: a model that does not load, or `?swimmers=classic`, which never asks for it. The model is fetched with the fish kid, when a shift that can have the fish incident begins (`loadFishKid` in `dist/app.mjs`).
- **Seen only after the dump.** He carries the Meshy bucket with nothing seen in it, BucketDump tips it out, and the fish shows when the simulation lets it go (stage `loose`), in the pool, where the incident puts it. Nothing in the simulation changed: it still wanders inside the pool at 1.3 m/s, flees from the swimming coach at 3.9 and darts at 7 (the net still catches it), and it is gone from the pool when it is netted. (With the classic kid, `?swimmers=classic`, the classic koi still rides in the classic bucket.)
- **How it swims.** It is one rigid mesh, so it swims in the vertex shader: from the nose back the body bends sideways in a wave that runs to the tail and grows towards it. `swimModel` sets the wave's phase, which beats as fast as the koi's tail did, and its size, 9 % of the fish's length plus 1.5 % for each m/s it goes at, so a dart swings the tail further than a cruise (none with reduced motion). Every fish has its own copy of the material for its own wave; they share one program, one mesh and one texture.
- **The file's convention** is the nose to +z and the back to +y; its size and origin do not matter. The module stands the model in a group `FISH_LENGTH` (1.2 m) long with its middle at the origin, so a group's scale is the size of the fish (1.45 in the pool, 0.62 in the rack's net, 0.95 in the Coach Cam's; the koi is 1.4 m with its tail, but much slimmer), and makes it a little brighter: Meshy's colours come out darker than the picture they are made from, and the pool's water dims a fish in it. The wave works on the mesh's own coordinates, so the file's node carries no transform.
- **Making another.** A picture to `meshy/v7/image-to-3d` on fal (standard, about 7k triangles, textured, no PBR), then `tools/blender/run.sh tools/blender/game_export.py -- raw.glb dist/assets/fish.glb --height 0.65 --roughness 0.7` (matte material, JPEG texture, transforms baked; Meshy makes a fish face the front, which is +z). Replacing `dist/assets/fish.glb` replaces the fish.
- `fish-model-check.mjs` covers the file (one mesh, matte, no skeleton, no node transform; the nose to +z and the back to +y read from its vertices), the dressing (before the model and after it, once, the same size), the waves (a material and a wave each, one program), a model that does not load, and the fish seen only once the kid has let it go.

## Environments: skies, weather and halls

The overview shows the pool and its deck; the Coach Cam shows the world around them. Every venue is either open-air or a hall (`scenery` / `indoor` on the venue in `spatial.mjs`), and both are built to be looked at from eye height. All of it is presentation: the simulation never reads it, and every builder is headless-safe (the CPU checks build the world with a stub canvas).

**Since [the new look](#the-new-look-26-december-2026)** (26 December 2026) the floors, walls, water, planting, stations, furniture and film of every venue below are the shared ones. The sections that follow tell each venue's model and layout; where one names its own tile picture, tree, station, water or light settings, or counts draw calls and triangles, it tells how that venue was built, before the art pass.

**Open air: Splash Park and the Sunset Lagoon** (`dist/scene/sky.mjs`, colours from `dist/scene/daylight.mjs`). A sky dome, clouds, hills, the sea and a horizon surround the deck. They are drawn only in the Coach Cam, so the overview stays the clean tabletop it always was.

- **One time-of-day scale.** 0 noon, 0.3 afternoon, 0.52 golden hour, 0.68 sunset, 0.83 dusk, 1 night. The classic `day`, `sunset` and `night` moods sit on it, and a shift can slide along it (`daylight: [from, to]` in `SHIFTS`), so the sun sets *during* the three Lagoon shifts: the dome, sun disc, clouds, fog, light, water and lamps all follow one clock.
- **What is up there.** A three-band gradient dome with a sun disc and halo, and a moon and stars after dark; flat-shaded cartoon clouds that drift and take the colour of the hour; three rings of hills; a sea with a glitter road and foam; a lighthouse whose beam sweeps at night; sailboats, gulls with flapping wings and hot-air balloons; paper lanterns and fireflies once the light goes.
- **Storm.** The storm twist darkens the dome, brings in heavy clouds and GPU-drawn rain; lightning flashes light the whole scene and are followed by thunder.
- **Sunset Lagoon** (`dist/scene/lagoon.mjs`; the classic one, until the dressed lagoon below loads): a plank boardwalk around the pool with a beach house (thatch canopy, neon sign, portholes, surfboards, paper lanterns; the changing rooms' doors in its wall since 31 October 2026), a tiki bar with an animated bartender, palapa umbrellas, swaying palms (wind runs on the GPU), torches, a bonfire with embers, a flag mast with bunting, a volleyball net, a rowboat, a sandcastle, a surf shack and crabs.

**Halls: the Community Swim Club and the Grand Gala Arena** (`dist/scene/hall.mjs`, `hall-dressing.mjs`, `hall-kit.mjs`, `hall-art.mjs`). The whole building, built from one small spec each (`CLUB_HALL`, `ARENA_HALL`): a roof profile (the club's timber gable rises to 16.8 m, the arena's steel barrel to 28 m), trusses (timber or lattice), arched clerestory windows, skylights with light shafts, ridge flags (a 12-design flag atlas), bunting, banners, pendant lamps with pools of light, ceiling fans, ducts, signs and a gallery. In the overview the upper shell is cut away like a dollhouse so it never hides the pool; in the Coach Cam it is all there, up to the flags at the very top.

**The Community Pool as the Harbourside Community Swim Club** (28 October 2026, `dist/scene/harbourside.mjs`; the creator: "add
the assets that you made, the mosaic and all decor but for the original community pool running on ThreeJS, make sure assets are
optimized so game keeps running smoothly… improve the lighting, so it looks AAA indie… Performance is key… Only change that one
venue"). The building and the ~70 props made in Blender for the Godot test (`godot/docs/look.md`) dress the three.js Community Pool:
the 1960s seaside club with its glass-mosaic basin, sea-green tiled walls and navy band, the long wall of steel windows and the
radiators under them, the harbour mural washed by four picture lights, the café's viewing gallery, the changing rooms with their
banners, trophies, posters, plants, the compass rose and anchor on the deck. The layout is the game's
(the Godot venue was built round `dist/`'s numbers), so nothing in the play moves.
- **Made cheap** (`godot/tools/blender/three_club.py`, then `godot/tools/three-club-pack.sh`, into `dist/assets/club/`): the
  dense props simplified (510k triangles to 230k), everything static merged into one mesh per material class (matte, satin, gloss,
  metal, leaf, glow, glass, with and without shadows; one per tile set; one for the signs and posters, packed into one picture, and
  one for the cut-outs), the colours in the vertex colours; the deck's paint (the compass rose, the anchor, the words, the mats)
  baked into one picture the deck's shader lays on its tiles; ambient occlusion baked into the props' vertices and onto the floor
  (soft contact shadows, on the ambient light only). One quantized GLB (about 9 MB, read by three.js without a decoder: the
  desktop app's page allows no WebAssembly) and 0.7 MB of WebP pictures. About half the classic pool's draw calls (103 against
  184 to 200, measured in Chromium here), more triangles (278k drawn with the shadows, against 150 to 160k).
- **The game's own parts stay**: the water, the lane ropes and pennants (`buildPool`'s `basin`, `blocks` and `posts` off), the life
  rings (hung where the model's boards hold them: `world.ringAt`), the fins (the model's `Fins_1..3` are `finPairs`), the
  changing rooms' doors (the model's, swung by `sim.doors`), the skimmer, fish net, torch, fuse box and mop, every hit box and
  label (`props.mjs`'s builders with their stands off). `harbourside-check.mjs` builds both pools headless and holds them to the
  same hit boxes and labels.
- **The light** (`LIGHTING.harbour`): a low golden afternoon sun through the window wall and the skylight (the roof is drawn only
  into its shadow), its patches across the deck and the pool; a warm bounce in the ambient; soft shafts through every pane (a
  prism each, added, fading at the edges); dust sparkling only inside them; the lamps' glows as one cloud of points; caustics on
  everything under the water; the clocks' hands turning. No extra lights (and, until the picture pipeline, no post-processing). The Coach Cam sees the near wall
  and the roof as a ceiling with its skylight.
- **Loading**: behind the menu with the swimmers (START waits for both, 12 s at most); the classic pool stands in until it is in,
  and with `?nomodels`. The world builds it when the club's look is `harbour` (`defaultLighting`), so a shift already running keeps
  its pool and the next has the new one.
- **No locker rooms, no footprints** (30 October 2026, the creator: "remove the lockers and place the doors on the same axis as the
  wall… I don't want any footprints. Just keep normal floor"): the MEN's and the WOMEN's doors are flush in the back wall where the
  locker rooms stood (x ±10.7; `CLUB.doors` crossed along z, as the Aqua Disco's: inside at z −16.55 behind the wall, out at
  −14.85; the locker walls and benches are gone from the plan, `doorWord` "a changing-room door", the dog's way out "Door"). Each
  has a frame, a porthole, its sign and lamp, a bench with coat hooks toward the corner and a rinse shower toward the hall
  (`godot/tools/blender/props_doors.py`), and swings out onto the deck (`lockerDoors`); the classic pool has the same two doors.
  A guest reaches the line about 0.6 s later than from the locker rooms (5.5 s from the go). No venue paints footprints at its
  queue spots, now or later.
- **The fin rack by the line** (5 November 2026, the creator: "accommodate the layout so the fins are closer to where the swimmers
  are exiting or coming out from… an easy and fast walk"): `CLUB.stations.fins` and its hit box moved from the far side (x −10.3,
  z 7.8) to the open deck between the MEN's door and the left-hand line (x −8.2, z −11.0), 3.6 m from its first place. The model's
  rack is baked into its merged meshes, so `moveFinRack` (harbourside.mjs) moves its triangles there as it loads (those inside
  `BAKED_RACK`, above the floor, shared vertices left alone) and the `Fins_1..3` nodes with them; its contact shadow moved in
  `floor_ao.webp`. The classic pool's rack follows `stations.fins` by itself. (Since 18 November 2026 every pool's fin station
  stands where this one does from its own pool's corner, and is this one: "One fin station, by every pool's lower-left corner".)

**Splash Park dressed for real** (30–31 October 2026, `dist/scene/splashpark.mjs`; the creator: "do the same Harbourside treatment
for the next venue! same details, amazing lighting, new props!… always considering performance and triangle count… work on only 1
venue"). Three.js only: every asset is made by the scripts in `tools/venues/splash/` (Blender 4.5 for the meshes, numpy for the
tiling textures and cut-outs, Pillow for the signs; `tools/venues/splash/README.md`), which reuse the Harbourside's Blender kit
(`godot/tools/blender/lib.py`, `props_kit.py`, read only). A sun-bleached Mediterranean park: a travertine deck on a sandstone
plinth, a turquoise glass-mosaic pool with a cobalt band, bullnose coping, a steel gutter grate, new blocks, ladders and posts;
along the back a two-storey stucco hotel with arched windows, teal shutters, iron balconies, a terracotta roof and the
hand-painted SPLASH PARK sign; low walls with glass and stucco piers with lanterns down the long sides, a clipped hedge across the
open end; the trampoline tower, the lifeguard tower, the stations (water care, eye care, the fin rack, the skimmer board and bin,
the fish-net board, three ring boards, benches, the medical cabinet), a lounge corner (loungers, a fringed market umbrella, a
daybed, a towel cart, inflatables) and a snack shack; three palms on the deck in terracotta planters, their fronds cut-outs on bent
cards that cast dappled shadows.
- **No lawn, a horizon** (31 October 2026, the creator: "I don't want to see the grass. It looks cheap… it looks like we're on a
  platform in the middle of the sky"): the ground round the plinth is dark planting under tall trees (Italian umbrella pines,
  cypresses, coconut palms) behind the hotel, beyond the far wall and past the hedge (on the near side, under the game's camera,
  only palms well out of the overview); beyond them a painted Mediterranean panorama on a ring 62 m out (olive terraces, a white
  hill village with terracotta roofs, blue mountains in the haze; generated once on fal and keyed by `horizon.sh`, 118 kB),
  tinted by the hour, the sky dome and its clouds over it. One draw call.
- **No cabanas, no lockers** (31 October 2026, the creator: "I don't like lockers. Remove the lockers and just put doors within the
  wall"): the changing rooms' doors are flush in the hotel's front at x ±10.7 (`RESORT.doors` crossed along z: inside at −15.97,
  out at −14.27; no locker walls or benches in Splash Park's plan, `doorWord` "a changing-room door"), each a round-headed stone
  doorway with a fanlight that glows after dusk, a teal (MEN) or coral (WOMEN) door that swings out onto the deck, its plaque and
  lantern. Splash Park and, since the same day, the Sunset Lagoon (`WALL_DOORS`, `dist/spatial.mjs`: the doors in its beach
  house), the Aquatic Centre (in its timing wall) and, since 2 November 2026, the Grand Gala Arena (in its stage's wall). The
  classic Splash Park, Sunset Lagoon, Aquatic Centre and Grand Gala Arena have the same two doors in their back walls
  (`changingDoors`, `scene/club.mjs`).
- **Made cheap** (`tools/venues/common/export_three.py` and `pack.sh`, shared since the Kids Pool, into `dist/assets/splash/`): as the Harbourside's, one mesh per material class (the
  colours in the vertex colours, the ambient occlusion baked into their alpha and onto the deck from above), the tile sets as
  WebP with normal maps, one atlas for the signs and one for the cut-outs, the deck's paint (lane numbers, the splash zone's board,
  NO RUNNING) in one picture. About 200k triangles in a 7.8 MB quantized GLB and 0.6 MB of pictures; about 130 to 140 draw calls in
  a shift against the classic park's 200 to 210 (Chromium here). The UVs are kept as floats (`gltfpack -vtf`): quantized, they
  need a texture transform the game's own materials never read, which had squashed the Harbourside's tiles to a smear until it
  was repacked the same way on 31 October 2026.
- **The game's own parts stay**: the water, ropes and pennants, the trampoline's bed (`trampolineTower`'s `structure: false`), the
  medical kit (`medkitCabinet`'s `cabinet: false`), the rings (`world.ringAt`, on the model's boards), the fins (the model's
  `Fins_1..3`), the doors (`Door_A`, `Door_B`, swung by `sim.doors`), the treats on the shack's counter, the fish net, torch, fuse box
  and mop, every hit box and label. `splash-check.mjs` holds the model to the classic park's hit boxes and labels at every hour.
- **Its own light at each hour** (`SPLASH_LOOKS`, merged over `LIGHTING.day/sunset/night` for Splash Park only in `withDome`): a
  strong warm sun with soft blue shade and slow cloud shadows drifting over the park by day; a long low gold at sunset with the
  lamps coming on; a cool moon at night. The lamps are no lights to pay for: the lanterns' and bulbs' glass glows (`lamp`), the
  windows and fanlights light up (`nightglow`, added onto the picture), soft glows sit on every lamp, and their light falls on the
  deck and the walls in the venue's shader (`uLamps`, the 24 strongest); all of it dies in a power cut.
- **Loading**: behind the menu after the Harbourside (`loadSplashPark`, app.mjs); the classic park stands in until it is in, and
  with `?nomodels`; a shift already running there keeps its park (`setVenue` rebuilds when a venue's model came in since).

**The Kids Pool dressed for real** (31 October 2026, `dist/scene/kidspool.mjs`; the creator: "Now do the same treatment for the
next venue!"). The same way as Splash Park, three.js only, its assets made by `tools/venues/kids/` with the venue kit Splash Park's
pipeline became (`tools/venues/common/`: `kitbase.py`, `venue_textures.py`, `trees.py`, `export_three.py`, `pack.sh`, `horizon.sh`;
`dist/scene/dressed.mjs` on the game's side: the loader, the venue's shader, the classes' materials, the lamps, the glows, the
horizon). A sunny seaside playground round the paddling pool:
- **The deck** of soft poured rubber in sunny cream (one neutral picture, each colour a tint: `T_<set>@rrggbb`), with inlaid
  rubber shapes the kids run over (a sun, stepping-stone circles, a wave along the back, hopscotch) and a pink band round the pool;
  the aqua mosaic basin with a whale, starfish and fish laid in its floor, a pink waterline frieze and chunky ladders.
- **The fence and the gate**: a white picket fence with candy-coloured caps and a flowering hedge outside it; the gate's rainbow
  leaves (`Door_A`, `Door_B`, swung by `sim.doors`) under the KIDS POOL arch, the game's balloons on its posts.
- **Outside**: a row of pastel beach huts either side of a boardwalk from the gate, tall broadleaf trees, palms and cypresses
  round it (no lawn: the ground is level with the deck, dark planting), and a painted seaside town on the horizon (a harbour of
  pastel houses, a lighthouse, a Ferris wheel and a helter-skelter on the pier; 112 kB).
- **The play pieces and stations**, each on its game spot or against the fence (the kids roam the whole deck): a slide turret
  with a wavy chute, the lifeguard chair, a toy chest spilling toys, an ice-cream cart (its ledge carries the game's dog treats),
  a cloud-topped fin rack with three pairs of little fins (`Fins_1..3`), water care, eye care, a frog bin, ring boards, benches,
  shade sails over the corners and bunting over the pool; the floating toys stay the game's.
- **Its light**: always day (its style); `KIDS_LOOKS.day`, a bright seaside morning with crisp shadows and a slow drift of cloud
  shade, the water clear.
- **Cost**: about 168k triangles in a 5.7 MB GLB and 0.7 MB of pictures; 85 draw calls in a shift (Chromium here).
  `kids-check.mjs` holds it to the classic Kids Pool's hit boxes and labels; the classic pool stands in until it loads (after
  Splash Park, `loadKidsPool`) and with `?nomodels`.

**The Sunset Lagoon dressed for real** (31 October 2026, `dist/scene/lagoonclub.mjs`; the creator: "Now do the same treatment for
the next venue! AAA indie...lots of details and prioritizing performance"). The next venue on the ladder, the same way, three.js
only, its assets made by `tools/venues/lagoon/` with the shared kit. A Polynesian beach club on a lagoon:
- **The boardwalk**: the deck is weathered hardwood planks along the pool (a `boardwalk` tile set: 15 cm boards, staggered joints,
  nail heads over the joists) raised 1.95 m over the beach on round timber piles with braces; a teal and coral mosaic band round
  the lagoon-turquoise basin, a sea turtle laid in its floor, a coral-stone coping, bamboo pennant posts.
- **The beach house** along the back: woven bamboo walls between round timber posts lashed with rope, a deep thatched roof hipped
  at both ends with a straw fringe along its eave, a tall gable over the carved entrance (crossed horns at its apex, a lattice
  face, the SUNSET LAGOON board, two big paper lanterns), carved tiki posts either side of the door, windows with bamboo blinds
  propped open (they glow after dusk), paper lanterns along the eave, tiki masks, surfboards; the changing rooms' doors in its
  wall (no lockers: plank doors in timber frames with carved lintels, `Door_A`, `Door_B`).
- **Round the pool**: rope railings on timber posts along the long sides and the open end with tiki torches on them; the stations in
  bamboo and timber under little thatched roofs, the trampoline tower in timber with rope nets, a driftwood lifeguard chair under a
  straw parasol, the ring boards on posts, a woven basket for waste; the tiki bar at the kiosk (a bamboo-fronted counter carrying
  the game's treats, a thatched roof with its fringe, bottles, tiki mugs, pineapples, coconuts, the chalk menu); a palapa over the
  loungers, cocktails in coconuts; the floor plan's three deck palms growing through openings in the boardwalk. The massage table's
  spot is kept clear.
- **The beach**: wide steps down from the open end to the sand (no lawn: sand with low dunes, beach grass, sea-grape bushes;
  since 5 November 2026 its sand has ripples you can see, damp hollows, shells, pebbles and seaweed, and it faces the sky: it was
  built facing down, so from the deck the sky's own cream showed through it, "plain white", the creator; `faceUp` in
  lagoonclub.mjs turns a model built before then, and the pool's caustics stay in the pool's box, off the beach and the hedges); palms
  and sea-almond trees all round, rising over the thatch; a signpost of painted arrows, torches along the path, a sandcastle, a
  bonfire with log seats (`Light_Bonfire`), a volleyball court, a rowboat and an outrigger canoe drawn up, the surf school's shack
  with its boards, kayaks and striped umbrellas on the sea side; a painted tropical coast (palm groves, bungalows on stilts, volcanic
  peaks) on an arc round the land sides only (`horizon.arc`), since the sea side is the game's own sea, lighthouse and boats.
- **Its light is the game's**: the lagoon's shifts slide from golden hour into dusk and meet storms (`daylight`, the storm twist), so
  the model follows the hour every frame (`dressModel`'s `hour`, `hourLamps`, `horizonLight` in `scene/dressed.mjs`): no lamps in the
  golden light, every torch, lantern, window and the bonfire lit by dusk (their glows and their light on the deck), all out in a power
  cut; the painted horizon takes the hour's light and greys in a storm.
- **Cost**: about 195k triangles in a 7.4 MB GLB and 0.7 MB of pictures (the far trees are lighter: `trees.py`'s `light`); 393
  meshes to draw against the classic lagoon's 645 (counted headless), about 150 draw calls in a shift (Chromium here).
  `lagoon-check.mjs` holds it to the classic Sunset Lagoon's hit boxes and labels; the classic lagoon stands in until it loads (after
  the Kids Pool, `loadLagoonClub`) and with `?nomodels`.

**The Aqua Disco dressed for real** (31 October 2026, `dist/scene/discoclub.mjs`; the creator: "Now same treatment for next venue!!
You got this AAA indie …lots of good quality blender made assets that add lots to the scene !!"). The next venue on the ladder, the
same way, three.js only, its assets made by `tools/venues/disco/` with the shared kit. An art-deco nightclub round the pool:
- **The floor and the pool**: a dance floor of black glass squares wall to wall, some glowing softly from inside in the club's
  colours, gold inlay lines; the deep-blue glass basin with a mirror starburst in its floor, a mosaic mirror ball at its middle (`dist/scene/disco-floor.mjs`), a violet and gold band, a polished
  black coping with a chrome edge (the game's LED rim chases over its gutter), chrome ladders, the zones' numbers painted gold.
- **The walls**: a black gloss dado under a gold rail, buttoned velvet bays between mirror-mosaic columns with gold capitals, a gold
  cornice with a neon cove, acoustic slats above with gold deco fans; neon script words high on the far wall (Dance, Splash, Repeat),
  neon palms either side of the sign, neon waves at the stage end; posters of the club's nights in gold frames, sconces, the rules.
- **The entrance** in the back wall: a pair of padded velvet doors with chrome portholes that glow (`Door_A`, `Door_B`, swung by
  the game), a stepped gold surround, mirror pilasters, the chrome bezel round the game's equaliser and a marquee of bulbs round its
  neon sign; velvet banquettes with cocktail tables along the back wall either side.
- **The stage end**: a mirror arch with a gold sunburst behind Valentina, velvet drapes, the AQUA DISCO crest; the stage drum
  (chrome band, violet top, uplights round its foot), two truss towers with a crossbar of moving heads and strobes; the four
  speaker stacks turned to the pool (the game's cones pump in them), a moving head on each; palms in deco urns, gold floor lamps.
- **The DJ and the bar**: the DJ's riser with its cyan edge and a mirror booth (the game's panel in its window, an equaliser of
  little round lights that shows a new picture with each beat, `equaliser` in discoclub.mjs; its records
  spin on the model's turntables; mixer, laptop, headphones, a microphone, crates of records, the DJ BOOTH board), and the juice
  bar (a mirror counter with lime neon carrying the game's treats, a back bar of glowing bottles, the Juice Bar sign and menu, a
  blender, fruit, smoothies). The DJ and the bartender are the Rooftop Pool's dancing models (`buildCast` with `djAngle`, `djY`).
- **The aqua-fit kit**: a basket of pool noodles, a rack of foam dumbbells and kickboards.
- **The Coach Cam's ceiling** (the exporter's `COACH_PARTS`, merged as `C_<class>` meshes: hidden from the overview, which looks
  down into the room, and casting no shadow): a coffered vault with neon rings and a gold rose, the lighting truss with its moving
  heads, the near wall's upper part, and the game's mirror ball turning under the vault.
- **What moves to the beat stays the game's** (`dist/scene/disco.mjs`, its `onTheBeat`, `backWall`, `stage`, `speaker`, `ledRim`,
  `spotlights`, `sparkles`, `lasers` taking the dressed disco's options): the sweeping spots, the lasers, the LED rim, the sparkles,
  the sign and equaliser, the stage's ring, disc and bulbs, Valentina, the cones. Its light is `LIGHTING.disco` with every model lamp
  lit (`DISCO_LOOKS`: neon, sconces, marquee, bottles; their light pink on the floor, `lampColor`); a blackout puts them out.
- Since this venue, a lamp's glass glows in its own colour (`dressed.mjs`: the vertex colour on the emission), the neon pink and cyan,
  the lanterns of the earlier venues warm rather than white.
- **Cost**: about 125k triangles in a small GLB; `discoclub-check.mjs` holds it to the classic disco's hit boxes and labels; the
  classic disco stands in until it loads (after the Sunset Lagoon, `loadDiscoClub`) and with `?nomodels`.

**The Aquatic Centre dressed for real** (31 October 2026, `dist/scene/aquaticclub.mjs`; the creator: "Now same treatment for the
next venue!!! Remember AAA indie quality stuff and details … the textures, the details, the props, the decoration in the corners, on
the walls, benches, and towels, the uniqueness of the level … this game is goofy and a little bit weird"). The next venue on the
ladder, the same way, three.js only, its assets made by `tools/venues/aquatic/` with the shared kit. A municipal competition hall on
club championship day:
- **The plan changed for it**: no locker rooms (the creator's rule since 30 October 2026): the changing rooms' doors are in the
  timing wall at x ±10.7 (`WALL_DOORS`, `AQUATIC` in `dist/spatial.mjs`, Splash Park's and the Sunset Lagoon's doors), and the
  classic Aquatic Centre has them too (`changingDoors`), its pace clocks moved out to ±7 m of the board.
- **The deck and the pool**: white anti-slip tiles with a pale blue row every 1.2 m and the odd chipped one, a navy fascia down to the
  hall floor, the basin in blue glass mosaic with its navy band, touch pads, the starting blocks and the backstroke flags' posts;
  lane numbers and AQUATIC CENTRE painted on the deck.
- **The timing wall** (the back wall): glazed white tiles with a blue one here and there up to a red and a blue band, the board's
  navy frame and the pace clocks' housings round the game's own board and clocks, QUIET PLEASE · STARTER'S ORDERS · NO BOMBING, a
  mural over it (a swimmer doing butterfly: SWIM FAST. DON'T PANIC. (OKAY, PANIC A LITTLE)), high windows either side, navy
  pilasters, a mosaic frieze under the eaves; the changing rooms' steel doors with lit CHANGING boxes, mats and shoe-cover
  dispensers; the first-aid cabinet.
- **The hall**: blue-grey sports flooring; walls of pale aqua acoustic panels over a glazed tile dado, navy steel pilasters between
  tall windows in deep navy frames (two columns of panes: the town outside in the lowest, sky and clouds above; one view in five
  has the town's water tower, which is a giant rubber duck), white sills, cream roller blinds pulled down to wherever the last
  person left them (one in five hangs crooked), extract vents, a mosaic frieze and a red line under the eaves; the three clubs'
  banners (the Otters, the Seals, the Soggy Biscuits); concrete grandstands with moulded seats in blue, white and red where the
  crowd sits, yellow nosings, a glass front; the press box with CLUB CHAMPS TV and ON AIR.
- **The meet**: the victory podium (a giant cup, bouquets, medals), the officials' table at sitting height (monitors, a starter's
  horn, a megaphone, stopwatches, a bell, the rule book, the 6.0 / 5.9 / 3.2 scorecards in a pot), the team bench (towels, kit bags,
  swim caps, a cooler and a rubber chicken nobody claims), a palm, **Splashy** the giant rubber duck in his swim cap and goggles on a
  plinth (his NO RUNNING poster on an easel), the **Hall of Fame (ish)** (a golden flipper, a golden duck, golden goggles, a
  fish-skeleton cup), the pool records board (Carl holds the slowest lap), the ISO-SPLASH machine, a drinking fountain, DAYS
  WITHOUT A CANNONBALL: 0 (BEST: 0, SIGH.), the lane-rope reel, the leaning tower of kickboards, a bin of pull buoys, the POOL PANIC
  TV camera, cardboard Marco flexing, WET FLOOR boards; the stations are Splash Park's in navy, white and red.
- **The officials** (the creator, the same day: "two officials, very grumpy and tough … sit down and make simple animations of them
  looking around … their eyebrows always almost in a mad position … sitting on the table"): the **Chief Judge** (tall, a grey bun,
  half-moon glasses, a stopwatch) and the **Starter** (short and square, a grey walrus moustache, a cap; he sits on two cushions and
  his feet do not reach the floor), behind the officials' table (`dist/scene/officials.mjs`). GPT Image 2.5 designs from front
  renders of Coach Waters and Coach Marsh, Meshy 7 meshes (about 12k triangles, 1 MB each), rigged on Waters' skeleton
  (`rig_from_template.py`), each with one clip of their own (`character_clips.py --character judge|starter`): **JudgeWatch** (12 s:
  bolt upright, the hands flat on the table, a long glare to each side, a lean in with a squint, a slow disapproving head shake, the
  fingers drumming) and **StarterGlare** (10 s: slumped on his forearms like a bulldog, glaring, his head snapping round at a
  runner, the shoulders up in outrage, a huff). The scowls are painted in their textures, so they never soften. Scenery only: no
  simulation, no hit box.
- **The crowd** (the creator: "the people on the benches need to be proxies for models … very, very low triangles … all made from
  Meshy … five generic ones and then change some accessories and the color of the shirt … always optimized for performance"):
  `dist/scene/crowd-models.mjs`, `ModelCrowd`, in place of the classic sphere-people (`stands(ctx, { models: true })`). Five Meshy
  spectators in plain white t-shirts (a dad in a bucket hat, a mum with sunglasses on her head, a grandpa in a flat cap and braces,
  a teenager in a backwards cap, a super-fan in face paint and a bobble hat), rigged, posed sitting and cheering and baked into still
  meshes of 450 triangles a pose (`tools/blender/crowd_bake.py`, `dist/assets/crowd/`, 390 KB in all): one atlas for the five and a
  mask of the shirts beside it, so every person's shirt takes its own colour (club colours mostly); three in ten wave a little flag
  and one in ten a foam finger. Drawn instanced, about a dozen draw calls a stand, no shadows; the wave and the cheers swap a person
  from the sitting mesh to the cheering one, with a bounce. The classic crowd stands in until it loads (and in the classic hall).
- **What moves stays the game's** (`dist/scene/aquatic.mjs`, its `timingWall` and `stands` taking the dressed hall's options): the
  timing board with its lane times, the pace clocks' hands, the club flags, the crowds and their cheering, the scrolling ribbons.
  Its light is `LIGHTING.aquatic` with every model lamp lit (`AQUATIC_LOOKS`: the spots over the board, the CHANGING boxes; cool
  white light); the hall lamps are the roof's and do not glow.
- **The Coach Cam's roof** (`COACH_PARTS`: hidden from the overview, casting no shadow): the arched vault on lattice trusses, hanging
  lamps, skylights, the clubs' hanging banners, and the near stand with its own crowd.
- **Cost**: about 175k triangles in a 7 MB GLB (its pictures 0.5 MB), the crowd's 4.5k triangles drawn some 400 times (about 180k
  with the near stand hidden), the officials 25k; 330 draw calls headless against the classic hall's 430. `aquaticclub-check.mjs`
  holds it to the classic hall's hit boxes and labels and to its budgets; the classic Aquatic Centre stands in until it loads (after
  the Aqua Disco, `loadAquaticClub`, then the crowd and the officials) and with `?nomodels`. Measured here with software drawing
  only: the frame rate on a real graphics card is not yet measured.

**The Mountain Hot Springs dressed for real** (1 November 2026, `dist/scene/onsenclub.mjs`; the creator: "do the same for the next
venue!!! be careful of the placement of things!! nice good details please!!! good props from blender!!"). The next venue on the
ladder, the same way, three.js only, its assets made by `tools/venues/onsen/` with the shared kit. A snowy terrace in the mountains
at the blue hour:
- **Placed from the game's own plan**: `tools/venues/onsen/plan.mjs` writes the springs' outlines, steps and seats, the boulders the
  walks go round, the furniture, stations and fixtures and where the spout's water falls from `dist/onsen-plan.mjs` and
  `dist/spatial.mjs` into the work folder, and every script reads it: the terrace is cut exactly on each spring's outline, a rock of
  the model stands over every boulder at its size, every station and board on its hit box. Nothing tall on the near side (the
  camera's).
- **The ground**: icy flagstones (the classic's stone-path photograph, cooled, rime in its joints), the springs' rough rock basins
  and pebbled floors with a few stones on them, a double ring of river stones round each (some under snow) and its two wide step
  stones, the boulders capped with snow, more rocks out in the snowfield, drifts banked against the terrace; the snow lying on the
  terrace is the deck's paint (thick at the edges and round the rocks, rubbed thin along the paths trodden from the bathhouse door to
  every spring and round its rim; since this venue the paint's bake honours a picture's transparency, `export_three.py`).
- **The bathhouse**: a granite plinth, charred cedar boards under white lime plaster between dark posts and beams, latticed windows
  and the doorway glowing warm round the game's swaying 湯 curtain, a kawara roof under a quilt of snow with icicles along its
  eaves and a smoke hood on the ridge, the entrance canopy, two red chōchin, the plaque (温泉 MOUNTAIN HOT SPRINGS); at the door geta,
  red umbrellas in a stand, a pyramid of yellow bath buckets and stools; round the corner the drinks machine glowing (hot corn soup,
  banana milk) and a woodpile under its lean-to with an axe in the block; a snow shovel.
- **The garden**: the four stone lanterns (their paper glowing, `Light_Lantern`; the game's flames burn in their fire boxes at
  0.84 m), the bamboo spout on crossed legs aimed at where the game's thread of water lands, snowy cedars round the far side and the
  right end (where the monkeys come from) and a dark ring of firs under the painted mountains (the game's), the bench (towels, a tea
  tray, a crate of mikan the monkeys have clearly raided, peels in the snow), the towel shelf, buckets and a stool by every spring's
  steps and its plaque with its temperature on the outer rim stones (spring 4: 46°C, HOT HOT HOT), the rules board (6. THE MONKEYS
  ARE NOT GUESTS (THEY DISAGREE)), a signpost (MONKEYS (DON'T) →), CAUTION: MONKEYS (THEY WILL TAKE YOUR SEAT), SLIPPERY! VERY.;
  out in the snow a snowman wearing a towel on his head, and a little shrine with a red gate whose offering is a rubber duck.
- **The stations**, in wood: MINERALS (a cart of bath-salt sacks, a barrel of crystals, a ladle), EYE CARE (a washstand, ceramic
  basins fed by a bamboo pipe, little towels, eye drops, a mirror), their boards painted on both faces (the camera reads them from
  behind); the skimmer's board (the game hangs the skimmer on its hooks), the waste barrel, the three life-ring boards with snowy
  roofs (the game's rings hang on them: `LifeRing`), the fish net's board, the torch's post (`Flashlight`), the fuse box's backboard
  (the game draws the box and its lever), the dog treats' stand.
- **What moves stays the game's** (`dist/scene/onsen.mjs`, split for it: `onsenContext`, `water`, `mountains`, `noren`,
  `lanternFlame`, `spoutStream`, `steam`, `snowfall`, `pickVolumes`): the springs' water and its shader, the steam, the falling
  snow, the spout's water, the curtain, the flames, the springs to click; and the cast (`dist/scene/onsen-view.mjs`: the guests and
  the snow monkeys). Its light is `LIGHTING.onsen` with every model lamp lit (`ONSEN_LOOKS`: warm light on the snow).
- **Cost**: about 111k triangles in a 3.8 MB GLB, its pictures 1.1 MB (`dist/assets/onsen-club/`; the classic's photographs stay in
  `dist/assets/onsen/`); 213 draw calls headless against the classic springs' 311. `onsenclub-check.mjs` holds it to the classic's
  hit boxes and labels, to a rock over every boulder and open water in every spring, and to its budget; the classic springs stand
  in until it loads (after the Aquatic Centre's people, `loadOnsenClub`) and with `?nomodels`. Measured here with software drawing
  only: the frame rate on a real graphics card is not yet measured.

**The Wave Pool dressed for real** (1 November 2026, `dist/scene/waveclub.mjs`; the creator: "Impress me with props and
placements… extra focus on environment design… when I'm inside this venue, I can see, 'Wow… look at these details here, those
details there. Everything looks aesthetic and good'… and of course lighting"). The next venue on the ladder, the same way, three.js
only, its assets made by `tools/venues/wave/` with the shared kit: a 1960s surf park in the late-afternoon sun. Made the way an
environment artist works: one landmark that owns the skyline (the wave house), props in readable clusters that each tell a small
story, the density at the edges of play and the walks left calm and open, warm light against cool shade.
- **Placed from the game's own plan**: `tools/venues/wave/plan.mjs` writes the basin, the floor's profile (`floorAt`), the five
  chambers, the deck and room, the gate, the waiting rows, the towels the bathers rest on, the evacuation spots, the furniture,
  stations and fixtures from `dist/waves.mjs`, `dist/scene/wave.mjs` and `dist/spatial.mjs` into the work folder, and every script
  reads it. Nothing stands in anyone's way: the props live in the plan's furniture boxes, against the walls (the strips between the
  deck and the walls), on the wave house's terrace and outside; `waveclub-check.mjs` casts rays to prove it (the queue, the
  evacuation rows, the towels, the walks round the pool's ends, the boardwalk, the way in through the gate: nothing between 0.1 and
  1.9 m; open water over the whole pool; every chamber open to its surge).
- **The wave house**, the landmark: a streamline-moderne surf temple of cream stucco across the far side. The five chambers in arches
  of glazed Malibu tile (stars and quatrefoils, cobalt, sunshine, coral and teal), coral keystones with their numbers, riveted
  steel grilles, dark tunnels back into the machine, brass porthole lamps between them, DANGER: WAVE CHAMBER (NO SWIMMING IN HERE.
  SERIOUSLY.) and WHEN THE SIREN SOUNDS, HOLD ON TO YOUR TRUNKS; the wall below the water in glass mosaic with the waterline band.
  The terrace over them: a coral fascia with chrome speed lines and the machine's brass plate (WAVE-O-MATIC MK II · 1962), teak
  decking, a chrome rail with life rings, the judges' booth under a striped canopy (three score cards: 10, 9.5 and 2; a megaphone,
  binoculars, a clipboard, two director's chairs), a lifeguard's high chair under a red umbrella, two retro spotlights aimed at the
  waves, potted palms, a rack of boards. The upper storey set back, its corners rounded with speed stripes wrapping round them,
  portholes and vertical fins, and on its face the **mural** painted on fal (a smiling retro sun, a surfer and an octopus in
  sunglasses riding a giant wave, a whale's tail, palms) framed in teal with lamps over it. Two red-and-cream lighthouse turrets on
  the terrace's corners (galleries, rails, glass lanterns where the game's beacons turn, siren horns aimed at the pool), and on the
  roof the WAVE POOL sign in brush script on its steel truss (the game's bulbs chase round it), a neon wave curl over it, six flag
  poles, a water tank, vents. Its left end is the wave machine's: AUTHORISED STAFF ONLY · KNOCK LOUDLY on a steel door, two big
  intake pipes with flanges, red valve wheels and a gauge (its needle in the red, WAVES), a ladder to the terrace, a yellow pipe
  bridged over the walk to the water care's drum; the service yard behind it has pipes along its wall, a pegboard of tools,
  chlorine tubs and a coiled hose.
- **The ground**: a deck of sun-bleached coquina pavers (the classic's photograph, each paver its own warmth, shells and pits in
  the stone, sandy joints) with Malibu borders along the coping and the walls and two tile **sun medallions** in the ends' decks
  (WAVE POOL · EST. 1962 round a smiling sun); a boardwalk at the top of the beach; the beach and the pool's floor in one surface on
  the game's profile, sand then aqua glass mosaic along the classic's wavy line, and a **giant octopus in tile** on the deep floor
  (painted on fal, keyed into a cut-out: it waves up through the water); the ends tiled down to the floor with the waterline band,
  the bullnose coping with its depth plaques and NO DIVING; the deck's paint over the pavers and the beach both (`deckSet` takes a
  list since this venue): the wet sand at the water's edge, the wrack line of seaweed and shell bits, sand blown onto the pavers,
  damp patches where the bathers walk out and under the showers, grime at the walls' feet. The walls: a low capped wall on the near
  side (little pots along its top), **breeze-block screens** at the ends (stucco piers with sun-yellow balls, a Malibu base course),
  the service yard's solid wall; the surf gate (streamline pylons with speed stripes, the SURF GATE arch board, slatted teak leaves
  the game swings: `Door_A`/`Door_B`).
- **The gameplay furniture**, each on its hit box: the lifeguard tower (white legs, a sky-blue clapboard hut, LIFEGUARD and a red
  cross, today's flag board with the chalk tick always on WAVES, a rescue can, binoculars, the ring's board between its front
  legs); the tube hut, thatched, the game's tubes stacked on a **ring-toss peg** (its back open and its roof's near eave short, so
  the overview's camera sees the stack), its rules chalkboard (NO SITTING ON THE DUCK), a bell, a foot pump, a patch kit and one
  sad deflated tube over the rail; the Surf Shack (a striped awning, shave ice, three syrups, a till, a coconut cup, leis, a chalk
  menu in cents: A TUBE · ASK THE COACH; the game's treats on its counter); WATER CARE (a blue drum, a pH can, a test kit) and EYE
  CARE (a chrome beach shower, a green eyewash, a slatted grate); the near wall's ring boards, fish net board (FOR FISH. NOT
  OCTOPUSES.) and skimmer board; the waste bin, a fat teal fish with its mouth open (FEED ME); the torch's striped bollard; the fuse
  box's conduits.
- **The stories in the corners**: each of the five towels with its owner's things on the boardwalk side (a paperback face down and
  sunglasses; a tote, sunscreen and a sun hat; a boombox and a soda; a snorkel mask; a bucket and spade); the **sandcastle**, the
  wave house itself in sand with paper flags and a crab in sunglasses on its terrace; beach balls, shells, starfish, a message in a
  bottle in the wrack line; fringed umbrellas and striped deck chairs with a towel, a straw hat or a cocktail; along the right wall
  three beach showers, the **surf report** (TODAY: WAVES · TOMORROW: ALSO WAVES · WATER: WET · OCTOPUS: FRIENDLY), YOU MUST BE THIS
  TALL TO SURF on a grinning shark, SPF 9000, the **Hall of Wipeouts** (snapshots of splashes: TED '62, THE DUCK, MARCO?!, COACH
  '65), the lost & found (we only ever find one flip-flop) and a clutch of boards; along the left wall the rules (5. THE OCTOPUS IS
  NOT A LIFEGUARD), a chrome drinking fountain, a bench with a towel and a radio, the surf rack (six boards, each deck its own) and a
  clock; outside, palm groves on the sand, sea grape and hibiscus, bougainvillea against the screens, tiki torches by the gate, a
  ticket kiosk, three beach cruisers, a two-tone camper van with boards on its roof, a sandwich board, a hammock slung between two
  palms, a volleyball court; and round three sides the **painted horizon** (fal: a surf town of pastel bungalows, a chapel and a
  water tower under green volcanic peaks with a waterfall), the near side the game's own sea, lighthouse and boats.
- **What moves stays the game's** (`dist/scene/wave.mjs`, split for it: `waveContext`, `water`, `surges`, `ledBoard`, `beacon`,
  `signBulbs`, `flags`, `pennants`, `tubeStack`, `pickVolume`, `waveLife`), placed at the model's **anchors**: an object named
  `Anchor_<Name>` is left out of the model and its centre recorded (`export_three.py`, since this venue: `info.anchors.<Name>`),
  so the surges sit in their chambers, the LED board's words on its frame, the beacons in the lanterns, the bulbs round the sign,
  the flags on their poles and the tubes on their peg wherever the model puts them. Its light (`WAVE_LOOKS`): a low warm sun from
  behind the beach raking across the deck and gilding the wave house's face, long palm shadows, cool sky in the shade, slow clouds.
- **Cost**: about 170k triangles in a 6 MB GLB, its pictures 1.6 MB (`dist/assets/wave-club/`; the classic's photographs stay in
  `dist/assets/wave/`); 349 draw calls headless against the classic Wave Pool's 423 (78 against 131 drawn in the shift's first
  frame here). `waveclub-check.mjs` holds it to the classic's hit boxes and labels, to its placements and to its budget; the
  classic Wave Pool stands in until it loads (after the Mountain Hot Springs, `loadWaveClub`) and with `?nomodels`. Measured here
  with software drawing only: the frame rate on a real graphics card is not yet measured.

**Senior Aqua Fit dressed for real** (1 November 2026, `dist/scene/seniorclub.mjs`; the creator: "The exact same approach to how
the artist builds the scene: the props, the small clusters, the detail, edge of play, walkways, everything, and even better. More
attention to the detail"). The next venue on the ladder, the same way, three.js only, its assets made by `tools/venues/senior/` with
the shared kit: the Palm House Baths, est. 1926, a Victorian palm house of white cast iron and glass round the pool, for a gentle
crowd. The same discipline as the Wave Pool (a landmark, clusters that each tell a story, the density at the edge of play, the walks
calm), with more pieces per cluster and every surface given a second detail (a frieze, a bead, a pin, a rosette).
- **Placed from the game's own plan**: `tools/venues/senior/plan.mjs` writes the pool and lanes, the deck and room, the doors, the
  lounge's 24 waiting places, the 48 evacuation spots, the furniture, stations, fixtures and the massage table the game draws, and
  the classic's walls and roof lines. The props stand in the furniture's boxes, in the strips between the deck and the walls, on the
  sills and up on the columns, and outside; `seniorclub-check.mjs` casts rays to prove it (the waiting places, the evacuation
  columns, the corridors along the pool, the walks round its ends, the way in from the doors, the deck along the sides, the massage
  table's place: nothing between 0.1 and 1.9 m; open water over the whole pool).
- **The conservatory**: a travertine deck with an emerald-and-gold frieze and brass strips round the pool; the fan mosaic pool
  (the classic's photograph) with a **mosaic swan** on its floor (fal, keyed into a cut-out: a swan in a flowered swim cap and
  pearls), marble coping, steps and risers, brass ladders and depth plates; the lounge's two rugs either side of an emerald runner
  with brass stair rods from the doors and a SALVETE doormat. The glazing of the far side and the far end: a cream brick dwarf wall
  with a brass cap, white iron columns with brass necks and capitals, panes with mullions and transoms, a fanlight in every bay with
  iron lace in its spandrels, the eave beam and gutter. The back wall: cream stucco, fluted pilasters, a cornice with dentils, an
  emerald-tiled dado under a brass rail, the glass doors (`Door_A`/`Door_B`, swung by the game) in a brass frame under a pediment
  and the club's sign. The near side's low brick wall. The roof (glass slopes on iron rafters and purlins, the lantern on its
  ridge, cresting and finials, the gables, brass pendant lamps) is the Coach Cam's (`C_` classes), and its ribs' window pattern on
  the deck is still the classic's unseen casters (`roofShadows`).
- **The stations**, each a Victorian piece on its hit box: a mahogany fin rack with brass pegs (its three pairs the model's,
  `Fins_1..3`, hidden by the game as they are taken), WATER CARE an apothecary's cabinet of brass-bound mahogany (bottles of
  chlorine, a brass balance, a test kit, a feather duster), EYE CARE a marble washstand (porcelain basins, brass taps, eye baths, a
  mirror, folded towels), enamel boards on brass-capped posts; the ring boards, the fish net's board (a goldfish in a jar at its
  foot), the skimmer's board with today's paper, a bingo card and two notes pinned to it, a green cast-iron litter bin with a gilt
  band, the torch's brass pedestal, the fuse board. The spa's marble tub with its brass rail and steps; the hoist; the rest bench
  with a tartan blanket; the tea trolley (a knitted cosy on the pot, cups, a cake stand of scones with jam and cream, BISCUITS);
  the gramophone and its records; two emerald wing chairs with lace antimacassars, the brass standard lamp lit between them, the
  knitting (a swimming costume, half done), a side table of tea and large-print books; the steamer loungers with tartan blankets,
  an eye mask, a crossword.
- **The edge of play, the back wall hung like a Victorian salon**, bay by bay between the pilasters: TODAY'S MOVES on a chalkboard
  (the Flamingo, the Teapot, the Slow Wave) over an aspidistra on a pedestal and a basket of pool noodles and foam dumbbells; the
  slippers' corner (a bench, five pairs of slippers under it, a rack with two more and the pair of flippers that should be on the
  other rack, a handbag, a cardigan, SLIPPERS HERE, PLEASE), a coat stand with a straw sun hat and a towel; the station clock (it is
  always time for aqua fit); the lost property cabinet behind glass (one flipper, dentures in a glass, reading glasses, a hearing
  aid, a knitted cap, a toupee, a rubber duck, a handbag, a walking stick); **the founder**, Mrs. Edith Plumm, in oils (fal) in a
  gilt frame with rosettes, a brass picture light and her plate (1926 · SHE NEVER SPLASHED), and on a half-moon table under it a
  vase of roses, a candle and her flowered cap under a glass dome; the HONEST penny scale in red enamel; the umbrella stand; the
  conservatory rules (1. No bombing. This means you, Harold.) under **six photographs of the club** (fal: the leg kicks, the
  moustache with the trophy, six pairs of legs, the dive in pearls, the pyramid, the lady reading the paper afloat); **ZIMMER
  PARKING**, four walking frames with tennis-ball feet in painted bays (a basket of knitting, a bicycle horn, a garland, a learner's
  L); the bingo console (a brass cage and its balls, the called balls in a tray, cards, dabbers, a cup of tea) under AQUA BINGO and
  a shield of crossed flippers; TODAY'S PROGRAMME (13:00 NAP, COMPULSORY) over a Boston fern; a brass sconce with a tulip shade on
  every pilaster.
- **The glass and the corners**: by the end's glass, fern stands, QUIET PLEASE · NAP IN PROGRESS on an easel by the loungers, the
  CAP OF THE WEEK (DORIS, again) on an easel with the cap itself, the canary in a brass cage, a hamper of towels, watering cans, a
  stack of pots and a trowel; geraniums, lavender and orchids in pots along the sills; a hanging basket of fern and geraniums on
  every column; terracotta troughs along the near wall's cap; at the spa's corners a stool of towels with a rubber duck, the
  HYDROTHERAPY board (MAX. 4 BATHERS, 3 IF ONE IS HAROLD) and a bucket of ducks with one escaped; a tall fan palm in a
  blue-and-white jardiniere at the end.
- **The garden**, 1.95 m down past the terrace's stone face: a gravel walk along the far glass with Victorian lamp posts and
  benches (a newspaper, a forgotten handbag), standard roses with a topiary mother duck and three ducklings and a topiary swan, a
  yew hedge with a gap and the three-tier fountain seen through it between Irish yews; past the end, box and lavender, stone urns
  of geraniums, a topiary teapot pouring into a topiary teacup, a sundial, the bandstand (white iron, an emerald roof striped in
  cream, a gilt duck on its weathervane, music stands left on it), a row of Irish yews and limes beyond; three great limes over
  the back wall's cornice; and all round the painted English estate (fal: rose arches, a lily pond and gazebo, a walled kitchen
  garden, oaks and a copper beech, sheep on the hills, a village with a spire). No lawn: ground cover.
- **What moves stays the game's** (`dist/scene/senior.mjs`, split for it: `seniorContext`, `spa`, `teaTrolley`, `gramophone`,
  `readingLamp` with `body: false`, `roofShadows`, `sunlight`, `glowDimmer`), placed at the model's anchors (`Spa`, `Notes`,
  `Biscuits`): the spa's water, glow, bubbles and steam, the gramophone's notes, the tin of treats, the lamp's warm glow, the late
  sun's shafts and dust, the window pattern; the glass darkens in a storm (`windowGlass`); the pool's caustics stay inside the
  conservatory (`dressModel`'s `caustics` box, since this venue: its garden lies below the water's level). Its light (`SENIOR_LOOKS` over
  `LIGHTING.senior`): the game's golden late afternoon, the sconces, picture light, reading lamp and garden lanterns lit softly and
  warm, a few slow clouds.
- **Cost**: about 173k triangles in a 6.2 MB GLB, its pictures 1.5 MB (`dist/assets/senior-club/`; the classic's photographs stay in
  `dist/assets/senior/`), packed first with 16-bit positions (at 14 bits the garden's 70 m made steps bigger than a picture's 3
  mm in front of its board, and the signs flickered), with floats since 2 November 2026 ("No flicker", below); 263 draw calls headless
  against the classic's 418. `seniorclub-check.mjs` holds it to the classic's hit boxes and labels, to its placements and to its
  budget; the classic conservatory stands in until it loads (after the Wave Pool, `loadSeniorClub`) and with `?nomodels`. Measured
  here with software drawing only: the frame rate on a real graphics card is not yet measured.

**The Lazy River dressed for real** (1 November 2026, `dist/scene/riverclub.mjs`; the creator: "Do the same for next venue!!
Amazing AAA indie game environmental details!!! And textures and materials!!"). The next venue on the ladder, the same way, three.js
only, its assets made by `tools/venues/river/` with the shared kit: **the Lost Temple of the Lazy River**, an ancient temple
courtyard the jungle has taken back, the river wandering through it out of a cave behind a waterfall and into the temple of the
Lazy Idol. The same discipline as Senior Aqua Fit (a landmark at each end, clusters that each tell a story, the density at the edge
of play, the walks calm), and this time **photographic materials**.
- **Its materials are photographs**: seven painted once on fal as flat, even-lit material photographs (the courtyard's sandstone
  flagstones with moss in the joints, carved grey-green temple blocks with glyphs and sleepy faces, wet mossy river boulders, the
  river's bed of sand and pebbles, hardwood planks, lashed golden bamboo, the jungle's leaf litter; no lawn) and made seamless by
  `tools/venues/river/river_textures.py` (each blended with itself shifted by half in a noisy band along its edges, and a normal
  map from its own relief: the luminance less a blurred copy, so joints, grain and pebbles stand out). All seven are packed at 1024
  pixels (`SHARP_TILES`). The prompts are in `tools/venues/river/README.md`.
- **Placed from the game's own plan**: `tools/venues/river/plan.mjs` writes the river (its centreline every 0.25 m with the flow and
  the normal, its width, the seen stretch, the bridge, the stones, the docks and the tube return), the deck and room, the gate, the
  queue, the evacuation spots, the furniture, stations and fixtures; the scripts place everything in the river's own frame
  (`at(s)`, `point(s, d)`, `locate(x, z)`). The deck is cut exactly round the river. `riverclub-check.mjs` casts rays to prove the
  rest: nothing between 0.1 and 1.9 m over the queue, the evacuation spots, the spots along both banks the game sends visitors to
  (`edgeSpots`), the docks, the tube return (a low rack on a slatted floor, where the game drops the tubes), the bridge's ends and
  deck, and the whole deck between the furniture; open water over the river from the cave's mouth to the temple's, but for the
  docks' steps and the stones (the palms in the deck lean away from the river, `trees.palm`'s `away`, so no crown hangs over the
  riders; the pebbles round the stones are under the water and on the banks' side, the riders float between them).
- **The river**: its bed of sand and pebbles, its banks of wet river rock, a coping of carved temple stone along both banks. The
  **cave** at the back wall: an arch of mossy boulders, stalactites, a mound of rock closing the palisade's gap, bromeliads,
  heliconia and ferns on its ledges, lianas over the mouth, the dark inside, the game's waterfall falling across it. The **temple
  of the Lazy Idol** at the end: carved pillars, steps and torch bowls, TEMPLE RAPIDS cut into the lintel, and over them the idol
  (fal: a giant stone face yawning, heavy-lidded, a drool drip, a nightcap headdress) on its slab, stepped ruins either side, the
  dark beyond. The **rope bridge**: planks on two beams, carved posts, lanterns, rope rails sagging between them, drop ropes and a log
  under it. The two **stepping stones**: flat-topped boulders at the deck's height, mossy at the rim. The **docks**: planks, piles,
  steps into the water, bamboo arches with ALL ABOARD! (ONE BOTTOM PER TUBE) and EXIT, a tube on top, a rope coil and a bell; the
  **tube return** and the **tube rack** (bamboo, a slatted base, TUBES: the game's tubes stand in it). Torches round the deck and
  at the docks, iron baskets on bamboo poles.
- **The walls and the gate**: a lashed bamboo palisade at the back and the end (low along the near side, the camera looks over it),
  a ruined temple wall of carved blocks on the far side with broken crenellations and two collapsed bays with their rubble; the
  **jungle gate**: two carved pillars with the idol's face, LAZY RIVER on its board under a thatched hood, the bamboo leaves the
  game swings (`Door_A`/`Door_B`).
- **The stations and the stories at the edge of play**: WATER CARE a stone cistern with a brass hand pump and clay jars, EYE CARE a
  stone basin whose spout is a little idol's face, towels on a bamboo rail; the **Coconut Shack** (thatch on bamboo, a plank
  counter, the chalk menu with Temple Fries, coconuts with straws, a pineapple, a blender, a hand of bananas) with the dog treats on
  its crates; the rescue bench of split logs on carved stone feet; two tiki totems; palms in stone rings and a banana plant on the
  near side; boulders and a sunken idol's head; the ring boards, the net's and the skimmer's boards, a carved litter urn, the
  torch's stone pedestal, the fuse board and DANGER. Along the back the **notice wall** (the explorer's map and a 1930s travel
  poster, both fal; MISSING: ONE TUBE), the expedition's crates (IDOL POLISH, BANANAS, a pith helmet, binoculars, rope), pots, a
  basket of coconuts, the **signpost** (TEMPLE, CAVE FALLS, SNACKS, WAY OUT?), the river's rules; along the end the **crocodile**
  (he is a log) and his sign, a dugout canoe on trestles with its paddles, a stone bench, NO SPLASHING THE IDOL; on the ruin SHHH!
  IDOL SLEEPING, lianas and moss on its standing bays; planters along the near wall. Through the ruin's gaps, **the expedition's
  camp**: a canvas tent, a table with the map, a lantern and a compass, folding chairs, crates, a camp fire with its pot.
- **The jungle**: palms in leaning groves, broadleaf giants hung with lianas, bamboo groves, and under them banana plants, monstera,
  heliconia, bird of paradise, bromeliads, ferns, bushes and mossy rocks (the foliage cut from one fal sheet), low on the near side,
  never in the river's way where it runs on behind the walls; all round the painted horizon (fal: a lost stepped pyramid in the
  trees, a misty waterfall off a green cliff, karst peaks and volcanoes in the mist).
- **What moves stays the game's** (`dist/scene/river.mjs`, split for it: `riverContext`, `water`, `waterfall`, `flameSprites`,
  `tubeRack` with `rack: false`, `parrots`, `pickVolume`): the river's water and its flow, the waterfall and its mist, the flames
  (at the model's 16 `Anchor_Flame` places: the torches, the temple's bowls, the totems, the camp fire), the parrots, the tubes on the
  rack, the click strip and the guidance's highlight. Its light (`RIVER_LOOKS` over `LIGHTING.river`): the game's late-morning
  jungle light, the lanterns lit softly, slow clouds.
- **The shared kit**: a venue may pack its cut-outs at 2048 (`CUT_ATLAS` in its `kit.py`; `export_three.py` and `pack.sh` read the
  size from the model's json), as the river's fourteen cut-outs (the idol, the foliage, the lianas, the signpost's arrows) needed;
  `trees.palm` takes `away`, a place to lean away from.
- **Cost**: about 143k triangles in a 5.2 MB GLB, its pictures 3.6 MB (the photographic materials, over the other venues' 1.5 to 2.2
  MB: `riverclub-check.mjs` holds them under 4 MB), packed with its positions as floats (since 2 November 2026, below); 289 draw calls headless against
  the classic's 370. `riverclub-check.mjs` holds it to the classic's hit boxes and labels, to its placements and to its budget; the
  classic jungle stands in until it loads (after Senior Aqua Fit, `loadRiverClub`) and with `?nomodels`. Measured here with
  software drawing only: the frame rate on a real graphics card is not yet measured.

**The Cruise Ship dressed for real** (1 November 2026, `dist/scene/cruiseclub.mjs`; the creator: "Do the same for the next
venue!! … kin to detail! fun prompts! AAA indie scene and lighting this one!!!"). The next venue on the ladder, the same way,
three.js only, its assets made by `tools/venues/cruise/` with the shared kit: **the Lido Deck of the Panic of the Seas at golden
hour**, a 1930s ocean liner's glamour on a modern cruise ship.
- **The roll**: the whole ship rolls (scene/cruise.mjs turns the scene about x and turns the sea and the sky back level), so the
  model is built in the ship's frame and rolls with the scene, and the shared venue shader now works in an object's own frame when
  asked (`dressModel`'s `frame`, here the scene): the floor's paint, the lamps' pools and the pool's caustics stay put on the deck
  as it tips. The caustics stay in the pool's box (the lower deck aft and the hull lie below the water's level).
- **The sea** (`OCEAN_FRAGMENT` in scene/cruise.mjs, drawn again on 26 December 2026: it read as purple marble, then as cold grey):
  two trains of long swell with a lit line along each crest; **the evening in the water**: at a low angle it mirrors the sky it lies
  under (`skyAt`: orange and pink toward the painting's sun, `SKY.sun`, violet and deep blue away from it), and the sun's road runs
  from the horizon to the ship in strokes of gold; small waves go as they grow small on the screen (`fwidth`), so far off it lies in
  long quiet bands; the ship's white water along her side. A new painting says where its sun is (`sun`, across the picture).
- **Its materials are photographs**: eight painted once on fal (honey teak with black caulking, white riveted steel, blue-grey
  non-skid, iridescent glass mosaic, the hull's balconies, the superstructure's window bands holding the sunset, navy-and-cream
  canvas, deco mahogany), made seamless by `tools/venues/cruise/cruise_textures.py`: their repeats measured and cropped to whole
  periods (the window bays, the stripes), the teak's planks each turned round by their own amount so the wrap becomes staggered
  butt joints, then turned to run fore and aft. The prompts are in `tools/venues/cruise/README.md`.
- **The sky**: its own painted golden hour (fal: islands with a striped lighthouse, a yacht, a rival cruise ship, dolphins, a whale's
  spout, pink-and-gold clouds, the sun's glitter road), wrapped once round the sea by the game's `ocean` (now taking its picture, its
  horizon line, its turn so its one seam lies dead ahead behind the superstructure, and a cap: the painting fades into the sky's own
  colour overhead, drawn as the painting is, so the Coach Cam looking up never sees the ring's edge); the coach-only sky dome is
  hidden here (it would cover the painting). The light (`CRUISE_LOOKS` over `LIGHTING.cruise`): a low warm sun from ahead and to
  starboard, long shadows across the teak, a lilac fill, the festoons and sconces just glowing.
- **Placed from the game's own plan**: `tools/venues/cruise/plan.mjs` writes the pool, the lounger rows, the bar, the tub, the
  lobbies, the walkers' blocks, the ship's lines, the queue, the evacuation spots, the furniture, stations and fixtures;
  `cruiseclub-check.mjs` casts rays to prove it (the queue, the evacuation spots, the far walk, the way out of both lobbies and the
  whole deck between the furniture: nothing between 0.1 and 1.9 m; open water over the whole pool).
- **The deck and the pool**: the teak cut round the pool, the non-skid walks with their yellow lines, a brass strip between; the
  pool's glass mosaic, its lane half's navy lines, T's and targets, the free half's bench step and **the kraken on its floor** (fal:
  a mosaic octopus in a captain's hat hugging an anchor, holding a rubber duck and a cocktail), a navy-and-gold deco band, lamps,
  white coping with a navy inlay, depth plates, starting blocks with their numbers, chrome ladders; glass windscreens on white steel
  bulwarks with teak cap rails; the floor's paint (LIDO DECK 14, NO DIVING, the shuffleboard court, the wet ring and the slosh's
  spill at the ends, cocktail rings, the sun's silvering toward the rails).
- **The ship**: the hull's sides with their balconies down to the sea, the lower deck aft with bollards, a capstan and two
  ventilator cowls; the superstructure's tiers stepping back, the **Lido Café**'s glass front (double doors, brass sconces, a
  scalloped striped awning, SUNSET BUFFET · SHRIMP TOWER), the cinema screen's frame with speaker stacks (the movie is the game's),
  SAIL-AWAY CINEMA (TONIGHT: THE BIG SHARK, WE'RE SORRY) and the BELLY FLOP CHAMPIONSHIP banner on the windscreen, PANIC OF THE SEAS, the
  bridge with red and green navigation lights, the mast, radome and the halyards the game's signal flags hang from, the funnel
  raked aft with the line's crest and a brass whistle, the lifeboats on their davits (a gull's nest with two eggs on one), festoon
  lights along both rails.
- **The stations and the stories at the edge of play**: **the Lido Bar** (mahogany with brass portholes, a striped canopy, The Lido
  Bar, bottles before a mirror, the cocktail menu with the Kraken Colada, an ice swan melting on the counter, a seagull stealing a
  fry, a towel monkey off the canopy); the hot tub (teak staves, HOT TUB · MAX 6 · NO SEAGULLS, a towel octopus, champagne, a rubber
  duck); WATER CARE a marine locker with a brass dosing pump, EYE CARE an enamel eyewash fountain with a porthole mirror; the fin rack
  (its pairs the model's, `Fins_1..3`), the rescue bench, the first aid locker, the skimmer's board on the stern rail, the rings'
  and the net's boards, the torch on a ship's binnacle, the treats' table, the life jacket chests, the towel cart with a towel
  elephant and swan, planters with palms, furled umbrellas between the loungers; TODAY ON BOARD (15:30 BELLY FLOP CHAMPIONSHIP),
  the pool's rules (6. No cannonballs. This means you, Carl.), SEAGULL CROSSING with its gull, the shuffleboard's cue rack and
  pucks; **CAPTAIN FOR A DAY** with a smug gull on it, LOST & FOUND (somebody's husband), WET DECK; on the café's front **Captain
  Barnacle** in oils and the travel poster; at the bow the judges' table (9.5, 10, 2), the engine telegraph rung to PANIC, pool
  toys and a flamingo; aft the deck plan (YOU ARE HERE); seagulls on the festoon posts, the lobbies, a davit and the bridge. **The
  people in its pictures are our own characters**: Captain Barnacle and the photo board were repainted with GPT Image 2.5 (Flare
  Edit) with Coach Brooks and Coach Waters as references (the creator: "the human needs to be more like our characters").
- **What moves stays the game's** (`dist/scene/cruise.mjs`, split for it: `cruiseContext`, `basicMaterials`, `ocean`, `water`,
  `ropes`, `screen`, `mastLive`, `smoke`, `lobbies` with `house: false`, `loungers` with `umbrellas: false`, `hotTub` with
  `shell: false`, `shipBell`, `loose`, `syncCruise`): the sea, the pool's water and its slosh, the rope floats, the screen's movie,
  the radar and the flags, the funnel's smoke, the lobbies' sliding doors, the loungers (they slide), the tub's water and bubbles,
  the bell, the steamer chairs and balls, the bartender and the cast.
- **Cost**: about 88k triangles in a 2.9 MB GLB, its pictures 2.1 MB and the sky 0.3 MB (`dist/assets/cruise-club/`), packed with
  its positions as floats (since 2 November 2026: "No flicker", below); 523 draw calls headless against the classic's 618. `cruiseclub-check.mjs` holds it to the
  classic's hit boxes and labels, to its placements and to its budget; the classic ship stands in until it loads (after the Lazy
  River, `loadCruiseClub`) and with `?nomodels`. Measured here with software drawing only: the frame rate on a real graphics card
  is not yet measured.

**The Rooftop Pool dressed for real** (1 November 2026, `dist/scene/roofclub.mjs`; the creator: "Do the same for next venue!!!
Quirky! Use same character as references if you are adding posters or stuff"). The next venue on the ladder, the same way,
three.js only, its assets made by `tools/venues/roof/` with the shared kit: **the Sky Pool of Hotel Vertigo**, level 57, 185 m
above the city at golden hour, a five-star roof with a lot of nonsense at its edges.
- **Its materials are photographs**: ten painted once on fal (honey teak boards, ivory travertine pavers, an emerald glass mosaic
  with gold flecks, black granite, Calacatta marble, dark bronze fins, cream linen, rattan, white concrete, teal zellige), made
  seamless by `tools/venues/roof/roof_textures.py` (their periods measured: most came out a whole number of repeats across; the
  teak's boards each turned round by their own amount so its joints are staggered; the bronze's bright middle taken out row by
  row). The prompts are in `tools/venues/roof/README.md`. The light is the classic's golden hour (`ROOF_LOOKS` over
  `LIGHTING.roof`: the festoons, lanterns and the back bar's shelves glowing softly).
- **Placed from the game's own plan**: `tools/venues/roof/plan.mjs` writes the basin, the gutter, the rail, the beds and cabanas,
  the lounge, the bar, the DJ, the lifts, the walkers' blocks, the roof's lines, the queue, the evacuation spots, the furniture,
  stations and fixtures; `roofclub-check.mjs` casts rays to prove it (the queue, the evacuation spots, the way out of both lifts, the
  aisles, the walk along the coping and the whole deck between the furniture: nothing between 0.1 and 1.9 m; open water over the
  whole pool).
- **The roof**: teak with travertine round the pool, past the gutter's ends and in the lift lobbies, a bronze inlay between; the
  pool's emerald mosaic, its bench step (where the game puts the guests' feet, `roofFloorAt`), a line of light under the coping,
  **the hotel's emblem on its floor** (fal: a pigeon in gold aviators on a flamingo float, in glass tiles), depth plates (1.15 m;
  185 m TO THE STREET on the gutter's cap); the knife edge and the gutter in black granite; the slab's white concrete edges with a
  bronze lip and its downlit underside; frameless glass rails in a bronze shoe; the **lift cores** in bronze fins, a brass portal,
  the lit car behind the doors (a mirror, PLEASE DO NOT PRESS ALL THE BUTTONS, a pigeon riding up), ▲ 57 SKY POOL and HOTEL
  VERTIGO, a canopy with a line of light, the aircraft warning light (PLEASE DO NOT HANG TOWELS ON IT) and an anemometer; the
  floor's paint (SKY POOL · 57 in the lobbies, a red carpet out of the VIP lift, MIND THE EDGE, the wet ring, cocktail rings, a
  few pigeon splats by the rails; no footprints).
- **The furniture**: twelve sunbeds (teak, thick linen cushions, the back raised to the near wall; a guest lies at 0.5 m, the
  towels are the game's), the two VIP cabanas (a linen canopy and valances, curtains tied back, a day bed of pillows, velvet ropes
  and VIP ONLY · AND THEIR PIGEONS behind), furled parasols with festoons between them, marble side tables with hurricane candles,
  the lounge of rattan sofas round a granite fire table, **the Sky Bar** (a teal zellige counter, a Calacatta top, a brass foot
  rail, stools, a bronze back bar with a mirror and three lit shelves of bottles, the menu with the Free Fall Fizz, the tip jar for
  the PIGEON FUND, a pigeon with a cherry), **the DJ** (the riser, the booth with DJ SPLASH on its front, decks, mixer, gold
  headphones, the speakers on stands with a dancing pigeon on one, a truss of par cans over the LED wall), palms in concrete
  planters, bay balls in bronze pots by the lifts, rattan lanterns, champagne in ice buckets by the cabanas; WATER CARE and EYE
  CARE as zellige cabinets with marble tops, the skimmer's board on the near rail, the bin, the rings' and the net's boards, the
  torch on a brass pedestal, the fuse box's service column, the dog treats' table.
- **The stories at the edge of play**: **the window cleaner's cradle** hung off the far edge by the bar, its yellow machine on the
  corner and its jib over the drop (buckets, a squeegee, a thermos, a radio, WINDOW CLEANING · BACK IN 5 MINUTES (since Tuesday) ·
  PLEASE DO NOT WAVE. HE WAVES BACK., a pigeon asleep on its rail); **the phone net** off the far edge with what fell in it (fal: a
  cracked phone in a pink case, a flamingo flip-flop, a straw hat, a toupee, a duck in sunglasses, a selfie stick) and DAYS
  WITHOUT A PHONE GOING OVER THE EDGE: 0 on the rail over it; the coin binoculars (SEE YOUR HOUSE! · NO REFUNDS FOR FOG), a
  champagne tower by the bar's end, the bellhop's cart (suitcases, a golf bag, a flamingo float), the Sky Concierge's desk; the
  pool's rules (3. Do not feed the pigeons. They have a lawyer.), ALTITUDE 185 m · EARS MAY POP, PIGEONS ARE NOT GUESTS; pigeons
  (fal: six of them, in sunglasses and a gold chain, with a VIP lanyard, asleep, dancing…) on the rails, the cradle, the net, the
  canopies and a cabana. **The people in its pictures are our own characters** (GPT Image 2.5 Flare Edit, the coaches' pictures as
  references), framed in bronze on the lift cores: **HOTEL VERTIGO · DON'T LOOK DOWN** (an art-deco poster, Coach Brooks' kind on
  the infinity edge with a cocktail), **the Wall of Shame** (six polaroids of our characters losing their phones over the edge;
  TOTAL: 312), **DJ SPLASH · SUNSET SESSIONS** (Coach Storm's kind at the decks) and **the Employee of the Month** (Coach Waters
  before a laser backdrop: EVERY MONTH SINCE OPENING).
- **What moves stays the game's** (`dist/scene/rooftop.mjs`, split for it: `roofContext`, `syncRooftop`, `slabAndTower` with
  `slab: false`, `water`, `infinityEdge` with `stone: false`, `lifts` with `core: false`, `lounge` with `sofas: false`, `bar` with
  `counter: false`, `djStage` with `stage: false`): the water and its ripples, the sheets of water over the knife edge and along
  the gutter, the lifts' sliding doors, the fire's flames and light, SKY BAR's neon and the margaritas, the LED wall, its light
  and beams and the riser's lit edge, the tower's glass walls and the city below, the towels, the DJ and the bartender.
- **Cost**: about 78k triangles in a 2.6 MB GLB, its pictures 1.7 MB (`dist/assets/roof-club/`), packed with its positions as
  floats (since 2 November 2026, below); 382 draw calls headless against the classic's 461. `roofclub-check.mjs` holds it to the classic's hit boxes and
  labels, to its placements and to its budget; the classic roof stands in until it loads (after the Cruise Ship, `loadRoofClub`)
  and with `?nomodels`. Measured here with software drawing only: the frame rate on a real graphics card is not yet measured.

**The Jumping Pool dressed for real** (1 November 2026, `dist/scene/diveclub.mjs`; the creator: "Now do the same for next venue
!!! Same detailed environment enhancement"). The last venue on the ladder, the same way, three.js only, its assets made by
`tools/venues/dive/` with the shared kit: **the diving pool of the Splashworth Country Club** (est. 1927) on a bright summer's day.
- **Its materials are photographs**: seven painted once on fal for it (a cobalt glass mosaic, hand-painted majolica, the lawn with
  its mowing stripes, a clipped box hedge, lime-washed render, terracotta roof tiles, a racing-green-and-cream awning) and five of
  the Rooftop Pool's (travertine, marble, concrete, teak, linen), made seamless by `tools/venues/dive/dive_textures.py` (the lawn
  blended top to bottom only so its stripes stay whole; the majolica's one tile cut whole, a tile a repeat, its band on the pool's
  walls aligned to the tiles' grid). The prompts are in `tools/venues/dive/README.md`. The light is the classic's bright day
  (`DIVE_LOOKS` over `LIGHTING.dive`: a little cloud shade drifting over).
- **Placed from the game's own plan**: `tools/venues/dive/plan.mjs` writes the pool, the ladders, the six boards and their stairs
  and lines, the stations' blocks, the hot tub and its steps, the massage beds, the gates, the walkers' blocks, the queue, the
  evacuation spots, the furniture, stations and fixtures; `diveclub-check.mjs` casts rays to prove it (the queue, the evacuation
  spots, the way in through both gates, every board's line, the walks along the pool and the whole deck between the furniture:
  nothing between 0.1 and 1.9 m; open water over the pool but under the platforms).
- **The pool and the deck**: the lawns round the raised travertine deck; the deep pool's cobalt mosaic down to 4.2 m, a band of
  majolica at the waterline, white marble coping, lamps under the water, a target ring on the floor under each board in its
  height's colour, **the club's walrus on the floor** (fal: in a striped 1920s bathing suit mid swan dive, in a laurel wreath),
  chrome ladders, 4.2 m DEEP WATER plates; the floor's paint (each board's line as round spots in its colour, never footprints;
  DIVERS QUEUE HERE; DEEP WATER; the wet ring).
- **The stations**: the springboards' stands with their green bands and fulcrums (the boards themselves, which bend, are the game's),
  the MID 3 m platforms and the HIGH 6 m towers in board-formed concrete with their fronts in yellow and red, braced columns and
  landings, teak stairs with chrome handrails, LOW 1 / MID 2 / HIGH 3 on posts at their feet; the hot tub's teak cabinet, marble
  rim, turquoise bowl, steps and HOT TUB · MAX 6 (NO DIVING (OBVIOUSLY)); the massage corner's warm tiles, its shelf of towels, oils
  and stones, RELAX · MASSAGE (SHHH. THE PEACOCKS ARE NAPPING.); HOT TUB CARE and EYE CARE as cream cabinets with green doors and
  marble tops; the skimmer's board, the bin, the rings' and the net's boards, the torch's pedestal, the fuse box's cabinet, the
  treats' table; the rescue bench, the towel cart (TOWELS & FINS), the lifeguard's tall chair whose lifeguard is **a duck in swim
  goggles**, palms in planters, loungers and parasols behind the stations.
- **The garden and the clubhouse**: clipped box hedges with the gates' white posts under arches of red roses (the picket leaves
  that swing are the game's), flower beds outside them, broadleaf trees, cypresses; **the clubhouse** in lime-washed render under a
  terracotta hipped roof, a colonnade, two floors of windows with green shutters, striped awnings, a clock, SPLASHWORTH COUNTRY CLUB
  · MEMBERS AND THEIR CHICKENS, the flagpole (the flag is the game's), the terrace's tea tables under parasols and a croquet lawn.
- **The stories**: the **CHICKEN-OUT ZONE** beside each HIGH tower (a little hen house of rubber chickens: NO SHAME. SOME SHAME.),
  the **judges' table** with its scorecards up (9.5, 10, 2: THEIR DECISION IS FINAL. AND HURTFUL.), the **SPLASH-O-METER** (DRIP
  to CARL, the needle at CARL), the SPLASH ZONE's poncho stand, BEWARE OF THE PEACOCKS (THEY ARE MEMBERS), the diving rules (5.
  Chickening out is allowed. See the coop.), peacocks on the hedges (fal), a duck in swim goggles up on each HIGH tower's landing,
  mallards and ducklings at the gates. **The people in its pictures are our own characters** (GPT Image 2.5 Flare Edit, the
  coaches' pictures as references): the **HALL OF FAME · GREATEST BELLY FLOPS** under a little roof against the far hedge (six of
  our characters mid-flop; 10 · CARL; 0.5 · CHICKENED OUT), **DIVE INTO SUMMER** (the club's art-deco poster, a swan dive) by the
  gates and on the colonnade, and **Sir Reginald Splashworth**, the founder, in oils with a monocle and a stuffed peacock under the
  colonnade.
- **What moves stays the game's** (`dist/scene/dive.mjs`, split for it: `diveContext`, `diveWater`, `stations` with
  `built: false`, `hotTub` with `cabinet: false`, `clubhouse` with `building: false`, `gates` with `posts: false`,
  `pickVolumes`): the water, the springboards' planks, the tub's water, glow and steam, the gates' leaves, the flag, the pick
  volumes, highlights, rims and landing rings, the divers, the massage beds.
- **Cost**: about 106k triangles in a 3.3 MB GLB, its pictures 2.1 MB (`dist/assets/dive-club/`), packed with its positions as
  floats (since 2 November 2026, below); 288 draw calls headless against the classic's 435. `diveclub-check.mjs` holds it to the classic's hit boxes and
  labels, springboards, gates and flag, to its placements and to its budget; the classic pool stands in until it loads (after the
  Rooftop Pool, `loadDiveClub`) and with `?nomodels`. Measured here with software drawing only: the frame rate on a real graphics
  card is not yet measured.

**The Grand Gala Arena dressed for real** (2 November 2026, `dist/scene/arenaclub.mjs`; the creator: "Now do the same for the next
venue!!!! same about of deal!"). The season finale, the last venue dressed, the same way, three.js only, its assets made by
`tools/venues/arena/` with the shared kit: **THE GRAND GALA AWARDS**, the season's last night, in a grand old domed arena. **No sign in any venue says the game's name** (24 December 2026, the game is being renamed: the Aquatic Centre's TV is CLUB CHAMPS TV, the Arena's poster and awards say SEASON FINALE and THE GRAND GALA AWARDS, the Aqua Disco's crest AQUA AEROBICS CLASS, the classic Community Pool's COMMUNITY POOL; `tools/venues/arena/namefree.py` repaints the fal pictures; PANIC OF THE SEAS is the ship's own name).
- **No locker rooms**: the changing rooms' doors stand in the stage's wall at x ±10.7 since 2 November 2026 (`WALL_DOORS` in
  `ARENA`, as Splash Park's, the Sunset Lagoon's and the Aquatic Centre's: no locker walls or benches in its plan; the classic arena
  too, `changingDoors`), GENTLEMEN and LADIES, walnut leaves with a brass sunburst in stepped gold-leaf frames; the side screens
  moved in to x 0.4 ± 6.9 and the drapes out to clear them (`SIDE_SCREENS`, `DRAPES` in `scene/arena.mjs`).
- **Its materials are photographs**: ten painted once on fal for it (ivory terrazzo with brass strips, a navy and gold glass mosaic,
  an art deco sunburst band, black Nero Marquina marble, crimson velvet, a navy theatre carpet with gold fans, gold leaf,
  French-polished walnut, midnight damask) and three of the Rooftop Pool's (Calacatta, concrete, linen), made seamless by
  `tools/venues/arena/arena_textures.py` (the gold leaf's, the damask's and the velvet's slow shading taken out row by row; the
  band's one tile cut whole). The prompts are in `tools/venues/arena/README.md`. The light is the classic's warm spotlit evening
  (`ARENA_LOOKS` over `LIGHTING.gala`), the model's lamps lit all night.
- **The pool and the deck**: the terrazzo deck on its walnut-fronted platform with a gold lip and a row of marquee bulbs, a red
  carpet along the stage (paint, never footprints), the band of mosaic and black marble coping, the basin in navy and gold mosaic
  with the art deco band at its waterline, **the gala's emblem on its floor** (fal: a rubber duck in a bow tie and a crown holding
  up the trophy, in a laurel wreath; the lane lines broken round it), black marble starting blocks with gold tops, brass ladders and
  pennants' posts.
- **The stage's wall** round the game's screens: gold-leaf frames and a stepped crown, a crimson velvet pelmet with gold fringe, the
  drapes' rails; **the trophy's niche** over the main screen, where the game's trophy now turns on a Calacatta plinth before a gold
  sunburst, lit by two spots (`TROPHY_AT`, `stage`'s `trophyY` and `trophyZ`); THE GRAND GALA AWARDS over it; the pictures up high.
- **The hall**: the carpet, the far walls in damask with gilded pilasters, a walnut dado, a row of **opera boxes** (gold-leaf
  fronts, velvet rails and curtains, sconces) and arched windows on the night; the grandstands in navy with crimson, gold and navy
  velvet seats where the crowd sits, gold nosings, a walnut front with a brass rail where the game's ribbon scrolls. The crowd is
  the Aquatic Centre's Meshy spectators in their **evening clothes** (`ModelCrowd`'s `shirts` and `flags`, `GALA_CLOTHES` in
  `scene/arena.mjs`). For the Coach Cam only: the coffered vault in navy and gold on gilded trusses, two crystal chandeliers,
  hanging GRAND GALA banners, the near side's wall and stand.
- **The stations**: Splash Park's in the gala's colours (the trampoline tower in navy and crimson, the lifeguard's chair, WATER CARE
  and EYE CARE, the fin rack, the skimmer's board and the bin, the boards for the net and the rings on posts at the platform's
  edges, the benches), the first-aid cabinet in ivory and gold.
- **The stories**: the **CHAMPAGNE BAR** at the kiosk (IT'S SPARKLING POOL WATER; a tower of coupes, the game's dog treats on its
  marble), floral urns of lilies and roses, an **ice swan** melting into a bucket (PLEASE DO NOT LICK), the **VIP lounge**'s velvet
  chaises and champagne stand (STRICTLY NO SPLASHING), four **confetti cannons** (DO NOT LOOK DOWN THE BARREL) with gold star
  balloons, the **flamingo's memorial** on its easel (IN MEMORIAM · FLAMINGO · 2019 – 2026 · SHE FLOATED), the winner's **lectern**
  (AND THE WINNER IS…, its envelope sealed), tonight's programme (8:15 Carl (unscheduled); 9:05 Panic); off the platform, the
  **PRESS** pen of rubber ducks with their flashes (FLASH PHOTOGRAPHY ENCOURAGED) and the GALA TV jib, the **orchestra pit**
  (THE GRAND GALA PHILHARMONIC, tonight THE CANNONBALL OVERTURE: a duck in the tuba, a seal in a bow tie as the guest artist), the
  **ROYAL BOX** with one empty throne, a bouquet on it and a card on the rail: *Reserved · M.*, the **COACHES' TUNNEL** between the
  stands (WALK, DO NOT RUN. RUN IF IT'S CARL.). **The people in its pictures are our own characters** (GPT Image 2.5 Flare Edit,
  the coaches' pictures as references): **THE GRAND GALA** poster (Coach Waters in a tuxedo, the trophy over his head), **COACH OF
  THE YEAR · THE NOMINEES** (Waters, Brooks, Storm and Rivers in black tie) and **the red carpet**'s photograph (Coach Brooks in a
  too-small dinner jacket with a life ring for a handbag, Coach Rivers in sequins, a rubber duck photobombing).
- **What moves stays the game's** (`dist/scene/arena.mjs`, split for it: `stage` with `wall: false`, `stands` with `tiers: false`
  and `models: true`, `scoreboard`, `spotlights`, `balloons`, `crowdLife`): the LED screens and the chasing marquee, the drapes (in
  the overview too now), the trophy turning, the crowds and their ribbons, the scoreboard, the spotlights' rigs, beams and pools of
  light, the balloons. The scoreboard, the rigs, the balloons and the near stand's crowd are the Coach Cam's, as in the classic.
- **Cost**: about 176k triangles in a 6.5 MB GLB, its pictures 2.0 MB (`dist/assets/arena-club/`), packed with its positions as
  floats (7.6 MB since 2 November 2026: "No flicker", below); 394 draw calls headless against the classic's 462. `arenaclub-check.mjs` holds it to the classic's hit boxes and
  labels, its doors, trophy, crowds and Coach Cam parts and to its budget; the classic arena stands in until it loads (after the
  Jumping Pool, `loadArenaClub`) and with `?nomodels`. The pool's caustics now stay in the pool's box here and at the Aquatic
  Centre (`dressModel`'s `caustics`: they had shimmered on the stands' lower tiers, which lie below the water's level). Measured
  here with software drawing only: the frame rate on a real graphics card is not yet measured.

**No flicker: every dressed venue's positions exact** (2 November 2026; the creator, in the Kids Pool's top-down view: "I see
glitches everywhere… they're fighting for the same pixels, like the z-fighting maybe??? … make sure that we don't replicate this on
other levels"). gltfpack had quantized every mesh of a venue on one shared grid as wide as its widest mesh, and the Kids Pool's ground
runs 280 m out to the horizon: at 14 bits a step was 17 mm, so its pink band, the blue wave, the stepping stones, the hopscotch and
the sea creatures on the pool's floor, all 6 to 9 mm over their surfaces, fell onto them and the two fought for the pixels (the sea
creatures were hidden altogether). Splash Park (17 mm), the Mountain Hot Springs (16), the Sunset Lagoon (13) and the Wave Pool (8.5)
had the same grid; 16 bits would still have left 4 mm. So:
- **Positions as floats** (`tools/venues/common/pack.sh` and `godot/tools/three-club-pack.sh`: `-vpf`, `VENUE_VP` only to quantize
  again on purpose): every dressed venue repacked from its own export (each checked first to give the committed model back
  byte for byte at its old setting; Splash Park's export, newer than its model, re-exported from its parts and packed into the
  same pictures pixel for pixel, 199.7k triangles against 199.4k), about 17% larger files (the Kids Pool 5.7 to 6.6 MB, the
  Harbourside 8.9 to 10.6 MB: its budget 11 MB).
- **The overview camera's near plane at 1 m**, not 0.1 (`resize`, `dist/scene.mjs`: it never comes nearer than about 14 m), for
  ten times the depth buffer's precision on any graphics card; the Coach Cam keeps its own, close to the eye.
- `venue-precision-check.mjs` holds every dressed venue's model to float positions and the overview's near plane to 1 m. The Kids
  Pool's top-down view drawn here (software) before and after: the band and the path solid, the sea creatures back. Not yet seen on
  a real graphics card.

- **Grand Gala Arena** (`dist/scene/arena.mjs`, `crowd.mjs`; the classic one, until the dressed arena above loads; since 2 November 2026 the changing rooms' doors in its stage's wall, no locker rooms): a stage with an LED screen and a chasing-light marquee, a rotating trophy, three grandstands of instanced spectators who cheer on every save, scrolling LED ribbons, a hanging scoreboard cube that shows the live score, time and stars, two sweeping spotlight rigs with floor decals, balloons and confetti cannons.
- **Aquatic Centre** (`dist/scene/aquatic.mjs`, 16 October 2026): an indoor competition pool. The pool builder takes a dress (`buildPool`'s second options: tiles, lane lines, rope colours, block tops, pennants), here deep-blue tiles with black lines, red, white and blue racing ropes and navy blocks on a white deck; an electronic timing board on the back wall (five named lanes, their times running with the shift's clock, MARCO in orange) between two pace clocks, a row of club flags, blue grandstands with a crowd on two sides (a third for the Coach Cam), scrolling LED ribbons, a victory podium, the officials' table with timing screens, a team bench, and painted lane numbers. Its light is `LIGHTING.aquatic`, cool daylight with the underwater lamps on; its hall (glass walls, a white steel lattice roof, banners, bunting) is for the Coach Cam. `?pool=aquatic` (any pool id) plays every shift of the week there, for a look or a test.
- **Aqua Disco** (`dist/scene/disco.mjs`, 16 October 2026; the classic one, until the dressed disco below loads): a party pool built from scratch, every light on the routine's beat (`danceAt`, the shift's clock). A dark checkered deck, a glowing purple pool with no lines or ropes and a rim of LED tiles chasing round it in rainbow colours, a dark hall with AQUA DISCO banners, the back wall with its neon sign and equaliser over the entrance (a double door with a neon frame and porthole windows, whose leaves swing open as someone comes or goes), eight coloured spotlights sweeping the water left and right, sparkles, three laser emitters, a turning mirror ball, four speakers whose cones pump, a DJ booth with spinning records and a nodding DJ, a juice bar, and the stage: a round disc that pulses, a ring of bulbs chasing round an arch, and Valentina dancing (a classic figure with the same moves until her model is in). Its light is `LIGHTING.disco`, dark purple with the water glowing. A blackout dims all of it. With reduced motion every light holds still at one steady glow (no sweeping, no flashing).
- **Senior Aqua Fit** (`dist/scene/senior.mjs`, 16 October 2026): the first venue dressed with photographs and models rather than painted canvases (the creator: "improve lighting, textures and 3D models around the environment"). A Victorian glass conservatory: a travertine deck (`assets/senior/travertine.jpg`, GPT Image on fal) round a pool lined with an art-deco fan mosaic (`mosaic.jpg`, made seamless) under **clear water** (the water look's `clarity`: the basin shows through, and clouds over as the water gets dirty; the deck's foundation frames the basin instead of running under it, `buildDeck`'s `openBasin`, or the floor would be hidden), a marble coping, an emerald-and-gold frieze round it edged in brass, marble steps and brass handrails at the near end, brass ladders. White cast-iron glazing on the far side and the far end (a cream brick dwarf wall with a brass cap, fluted columns with ivy, glazing bars, a fanlight in every bay, hanging baskets of trailing flowers), with the garden beyond: box hedges, rose bushes in five colours and rows of lavender right outside the glass for the overview, and a garden panorama all round (`garden.jpg`) for the Coach Cam. The back wall is cream stucco with pilasters, an emerald tile dado, brass wall lamps and the sign (`sign.jpg`, "SENIOR AQUA FIT · SPA · SWIM · SINCE 1926") over the brass-and-glass doors, whose leaves swing open. Two Persian rugs (`rug.jpg`) and an emerald runner make the lounge; a teak bench with cast-iron scroll ends; a hydrotherapy spa (a marble tub that glows, with bubbles and steam); and Tripo models from fal for the wheelchairs, the pool hoist, two cane armchairs beside a brass standard lamp, the tea trolley, a gramophone on a mahogany table that floats a gold note now and then, two loungers and four monstera plants (`dist/assets/props/`, each with a stand-in until it loads). **The light** (`LIGHTING.senior`) is a low golden late-afternoon sun through the far end's glass: its mullions, and the roof's ribs (an unseen grid that only casts shadows, so the overview has them too), lay a window pattern on the deck, slanting shafts of light with dust turning in them hang in the air, and a cool fill comes from the garden side. The glass roof itself (two slopes on white ribs, cresting and brass finials, a fan of glazing bars in the far gable, brass pendant lamps) is for the Coach Cam only, like every indoor hall. A blackout dims every lamp, the spa's glow and the sun's shafts.
- **Lazy River** (`dist/scene/river.mjs`, `dist/scene/river-view.mjs`, 17 October 2026): an outdoor jungle water park in the late
  morning (`LIGHTING.river`, a soft green haze; the Coach Cam's sky has the `jungle` scenery: hills and palms, no sea). The deck is
  mossy sandstone pavers cut along the river's own curve (`sidePolygon`: each bank's line through the room, then round the walls).
  The river's bed is sand and pebbles under moving caustics, its banks stacked rock that darkens with depth under a mossy stone lip,
  boulders half in the water along them, and **the water flows**: its shader (`RIVER_FRAGMENT`) carries the ripples, long streaks and
  the foam at the banks and round the stepping stones downstream at the river's speed (`uPhase`), easing to a standstill when the
  pumps stop, darkening into the cave and the temple, clear enough to see the bed (`clarity`) until it gets dirty. Upstream, a rock
  arch with a dark mouth, vines and a **waterfall** the riders float out through, mist where it lands; downstream, **Temple Rapids**:
  carved stone pillars with tiki faces, a lintel, stepped blocks, a dark way in. A rope bridge of planks, two flat-topped stepping
  stones, two wooden docks with steps into the water and bamboo arches (ALL ABOARD, EXIT), the tube return, a bamboo tube rack of
  ten striped tubes, a bamboo palisade (low on the near side, so it never hides the deck) with the **jungle gate** (tiki posts, a
  thatched lintel, LAZY RIVER, two bamboo leaves that swing), tiki totems and torches with flickering flames, a thatched snack hut,
  boulders with ferns, and beyond it **the jungle**: swaying palms, banana plants, ferns, bushes with flowers, bamboo groves, and three
  parrots circling. A rider in a tube is placed by the river view (`riverPose`, `tubeState`): the tube on the water, the body seated in
  it by its own hip height, turning slowly with its spin and bobbing; out of the picture while away; a tube under the arm on foot.
- **Wave Pool** (`dist/scene/wave.mjs`, `dist/scene/wave-view.mjs`, 17 October 2026): a retro-tropical surf park at midday
  (`LIGHTING.wave`; the Coach Cam's sky has the `surf` scenery: the sea, sails, palms). Generated for it on fal: four pictures
  (`assets/wave/`: golden sand, an aqua mosaic floor, cream coral-stone pavers, all made seamless; and a retro surf-poster mural of a
  curling wave) and four Tripo models (`assets/props/`: the lifeguard tower, a surfboard, a beach umbrella, a deck chair), each with
  a stand-in until it loads. **The water** is a fine grid over the basin and up the sand whose vertex shader is moved by the crests
  the simulation has in the pool (`uWaves`, up to eight: where, how tall, broken, foam), with the very profile of `waveProfile` (drawn
  `WAVE.show`, 1.8, times taller than the simulation's heights, which the high camera would flatten), so what is drawn is what hits
  the bathers: swells that steepen, whitecaps on a wave about to break, a foaming face and white water rolling behind a broken one, a
  lacy line where it meets the sand, and run-up over the beach; its colour follows the real depth over the floor (clear turquoise
  over the sand, deep blue at the wave house), with sparkle, fresnel and caustics. The bed is one mesh: sand from the deck down under
  the water to a metre's depth, then the mosaic, blended along a wavy line, wet sand darker, caustics under the water. **The wave
  house**: a white stucco wall with five arched **wave chambers** at the waterline (dark mouths, grilles, the water in them surging
  as each wave is pushed out), a coral band with a terrace and railing, a striped awning, the **mural** on the upper storey, the
  WAVE POOL / SURF'S UP sign on the roof edged with chasing bulbs, flags, an **LED board** that says what the machine is doing
  (WAVES ON, NEXT SET 6, WAVES IN 3, MONSTER WAVE in flashing red, WAVES OFF), and two red-and-white **lighthouse towers** whose
  beacons turn (fast and red when a monster is coming, amber with the horn). Round it: the coral-stone deck, a teak boardwalk at the
  top of the beach, the lifeguard tower on the sand with a life ring, umbrellas, deck chairs, striped towels (the resting spots), a
  sand castle, beach balls, starfish and shells, pennants from the tower to the walls, the tube hut (a striped cabana; its stack of
  tubes is the hut's count), the Surf Shack (the dog treats) with surfboards against it, a surfboard rack by the gate, white stucco
  walls with coral caps (low on the near side), the surf gate whose slatted leaves swing open, and palms outside. **The bathers**
  (`wavePose`): standing in the shallows with their feet on the sloping floor, treading water with the head up out in the deep
  (sculling arms, kicking legs), or sitting in a tube (TubeFloat) that rides over each crest and tips with the slope; thrown back a
  little by a crest; stars circling over a woozy head and a sway; a dizzy one with an arm up; one knocked under down to the head and a
  waving hand in a stream of bubbles. Spray all along a crest the moment it breaks (`waveBreak`), a jolt of the camera for the
  monster, lost tubes bobbing in on the swell, and the coach riding the swell when he swims.
- **Cruise Ship** (`dist/scene/cruise.mjs`, 18 October 2026): the pool deck of a white cruise ship at sea in late-morning sun
  (`LIGHTING.cruise`, the time of day 0.4; the Coach Cam's sky has the `ocean` scenery, with gulls). **The roll** is the scene
  turning about the ship's centre line (`scene.rotation.x`, from `sim.ship.angle`), with the sea and the sky turned back so they
  stay level; the tags over the guests and every click on the deck follow it (`project`, `screenPoint` apply the scene's matrix),
  and the Coach Cam's horizon tips. **The sea** is a shader to the horizon 1.75 km out (swells, glints, a wake) and a panorama of
  sea and sky on a cylinder behind it. **The ship**: the hull's sides with two decks of balconies (a canvas texture) and orange
  lifeboats in their davits, the teak deck with non-skid walks, glass windscreens on white rails along both sides, and forward the
  superstructure: three white tiers with tall windows that hold the sky (a canvas facade), the name PANIC OF THE SEAS in navy
  letters, a giant outdoor screen playing a cartoon (generated), the bridge with its wings, a mast with radar and strings of signal
  flags, and the red funnel with a white band and a black top, smoking. **The pool**: a blue mosaic with caustics, the lane half
  deeper, a bench step along the free half's far wall, a red, white and blue lane rope and a blue and white float rope (instanced,
  riding the water), and **the water** a shader of its own that tips against the roll and stands up at the low end (the first mode
  of a sloshing tank, a lip of water over the coping, white froth there, the drained end darker; `uSlosh`, from the ship's slosh),
  with ripples round everyone in it. The loungers (each moved every frame to where the ship has slid it, a towel on each, furled
  navy umbrellas in deck sockets), the Lido Bar with its bartender and margaritas, the hot tub, the stairway lobbies with sliding
  glass doors, palms in planters, deck chairs and beach balls that slide about for show, and a guest who fell in treading water
  (`cruisePose`). Generated on fal for it: six pictures (`assets/cruise/`: teak, a pool mosaic, white ship's paint and non-skid
  deck, made seamless; a panorama of sea and sky; the cartoon on the screen) and eight Tripo models (`assets/props/`: the
  lounger, a steamer chair, a lifeboat, the pool bar, a towel cart, the ship's bell, a lifejacket box, the deck umbrella), each
  with a stand-in until it loads.
- **Mountain Hot Springs** (`dist/scene/onsen.mjs`, `dist/scene/onsen-view.mjs`, 18 October 2026): a terrace in the snow at the blue
  hour (`LIGHTING.onsen`, the time of day 0.74; the Coach Cam's sky has the `snow` scenery). **The terrace**: flagstones under a
  glaze of ice (the stone's picture, cooled, with a clear coat that catches the sky), and on it the snow, thick at the edges and
  round the boulders, rubbed away along the paths the guests tread from the bathhouse to every spring's steps (a painted mask);
  drifts banked against its sides, the snowfield all round. **The springs**: rock basins with a pale stone floor, flat rim stones
  (some capped with snow), wide stones for the steps, snow-capped boulders; the water one mesh with a shader of its own (milky
  turquoise, deeper toward the middle, slow swells, rings spreading from the bamboo spout, foam lapping at the rim, a glow from
  below) that the game's water uniforms drive like a pool's; **steam** rolling off every spring (puffs that rise, swell, drift and
  fade, moved on the GPU) and **snow falling** over everything. **Round it**: the timber bathhouse (a Tripo model) with its 湯
  curtain in the door and warm windows (they go out in a blackout), stone lanterns with flickering flames, a bamboo spout pouring
  a thread of hot water into the far spring, wooden buckets by the steps and the 湯 sign; snowy cedars round the far side and the
  right end and a ring of firs beyond, and the mountains painted all round (`mountains.jpg`, unfogged). The pictures and props are
  generated (`dist/assets/onsen/`, `dist/assets/props/`: stone-lantern, onsen-bucket, snowy-cedar, bamboo-spout, onsen-bench,
  bathhouse, yu-sign; the snow and the curtain made in code). **The cast** (`onsenPose`): a guest in a spring sits in it to the
  shoulders (settling down into it at the seat), wades waist-deep getting in and out, and stands up and panics when a monkey is in
  with them; a cold guest in the queue plays ColdHug (the classic figure crosses its arms) and shivers. **The snow monkeys**
  (`snow-monkey.glb`, Meshy, 11k triangles, on the Coach's skeleton, weighted by region so its face and back hold together when it
  walks on all fours (`monkey_skin.py`), with clips of its own: MonkeyWalk on all fours, MonkeyRun,
  MonkeyIdle, MonkeySoak, MonkeyHop; a monkey of balls stands in until it has loaded): walking, stopping to look about, hopping in,
  sitting in the water up to the chin, scampering off. **The coach** plays IceSkate on the ice and IceSlide when he slides.
- **The Jumping Pool** (`dist/scene/dive.mjs`, `dist/scene/dive-view.mjs`, 24 October 2026): a country club on a summer afternoon
  (`LIGHTING.dive`, the time of day 0.05; the Coach Cam's sky has the `garden` scenery). **The pool**: deep (4.2 m) and blue over a
  mosaic floor, a tile band, ladders on the long sides, pale pavers round it. **The stations**: at each end the green springboard on
  its fulcrum (it bends under a diver and rings on after the take-off, a damped spring), the yellow 3 m and red 6 m platforms on
  white towers with their height plates, steel stairs with rails, a painted mark for each line and a sign at each foot. **The near
  side is narrow** (the camera's side, where the coach starts; the creator, 24 October 2026: first "switch the hot tub and massage
  area… closer to camera where coach spawn", then "make the lower area of this pool thinner… a rectangular hot tub and rotate…
  the massage tables so they are parallel to pool… the ui blocks the tallest platform"): about 3.5 m from the pool's edge to the
  hedge, a walk along the pool and, along it, **the hot tub**, a long raised rectangle in a teak cabinet (two rows of three seats
  facing each other, steps at its end toward the beds; its own water, which clouds when soiled, steam, bubbles and a glow), with
  the skimmer on the hedge past its end and its water care before it, and **the massage beds**, end to end along the walk,
  lengthwise along the pool, on warm tiles open to the sky (a low shelf of towels and oils, a RELAX sign, a plant), the waste bin
  between them. The towels, the eye care, the rescue bench and the lifeguard's chair are on the far side. The camera stands back
  a little and leans toward the far side (`cameraScale` 1.5, `cameraFollow.biasX` 3.3, scene.mjs `followCoach`), so both
  HIGH platforms and a diver on them are clear of the score panel at the top while the tub and both beds stay clear of the
  buttons at the bottom. **Round it**: a striped lawn, clipped hedges and flower beds, round
  trees and cypresses, sunbeds and parasols, the white clubhouse with its green shutters and its sign, the garden gates. **The
  cast** (`divePose`): a diver in line, up the stairs, walking out (frightened: knees in, arms hugged; bored: hands on hips; a
  show-off strutting); at the edge a scared diver shakes and peeks over; in the air the body turns through its spin (tucked into a
  ball and opened out, piked, twisting, or flailing arms and legs on a wipeout; Carl and the leopard man in their Cannonball clip's
  ball), entering head or feet first, or flat; a landing ring on the water ahead of each diver at the edge, red while it is not
  clear; guests in the tub to the shoulders.
- **Rooftop Pool** (`dist/scene/rooftop.mjs`, `dist/scene/roof-view.mjs`, `dist/scene/city.mjs`, 17 October 2026): an infinity
  pool on a tower 185 m above a city, at golden hour going to dusk (`LIGHTING.roof`: a low warm sun, a pink haze, the time of day
  0.62; the Coach Cam's sky has the `skyline` scenery; the camera sees 3200 m here and 180 everywhere else). Generated for it on
  fal: eight pictures (`assets/rooftop/`: honey teak, a deep teal glass mosaic, travertine, marble, all made seamless; a dusk
  skyline panorama; three tower facades with lit windows) and fourteen Tripo models (`assets/props/`: the sunbed, the cabana, a
  furled parasol's canopy, the side table, the DJ booth, a speaker, the bar counter, a bar stool, the margarita, a palm in a
  planter, the lounge sofa, an ice bucket, a lantern, a potted plant), each with a stand-in until it loads; and two Meshy
  characters on Coach Waters' skeleton, **the DJ** (his clip DJ: hands on the decks, nodding to the beat; DanceBoth on the drop)
  and **the bartender** (Shake), who are not guests: they stand behind the booth and the bar (`FIGURES`, `buildRoofCast`). **The
  water** is a shader of its own: dark and mirror-like, the sky's zenith and horizon in it, ripples round everyone standing in it
  (up to sixteen), sparkle, and a slosh on the drop (`uSplash`); the basin has a mosaic with caustics, a bench step and a band of
  light; along the far side the **infinity edge**, a sheet of water flowing over the knife edge into the catch gutter (flow
  shaders), then a frameless glass rail and nothing but the city. **The city below** (`city.mjs`, cheap on purpose): streets lit
  with lamps and moving traffic (scrolling dashes on ribbons), three instanced meshes of towers with the facades laid on in world
  space (their windows coming on at dusk), a downtown of taller towers straight ahead of the edge, two supertall towers with
  blinking lights, a garden of glowing supertrees, an observation wheel turning slowly, a bay with the sun's glitter and a lit
  bridge, and the painted skyline round it all, fogged into the haze. **The roof**: the teak deck, travertine round the water, the
  cantilevered white slab with a bronze edge, two bronze lift cores whose doors slide open as a guest arrives or leaves, the
  sunbeds in pairs with side tables and furled parasols, two curtained cabanas with an ice bucket and lanterns, a lounge of sofas
  round a fire table, palms, potted birds of paradise, festoons of warm bulbs, the **SKY BAR** (a fluted teal counter with a
  marble top, stools, margaritas, a back bar of lit bottles, the name in neon) at the far left, and the **DJ's stage** at the far
  right: a riser with a lit edge, the booth, a speaker either side, beams that sweep, and an **LED wall** that plays bars of light
  to the music, counts down to the drop and goes wild on it. **The guests** (`roofPose`): chest-deep in the water (chatting, a
  bubble over a group), lying on a sunbed on a spread towel (TubeFloat), a hand up waiting for a drink, a glass in hand, the
  poser up on the edge leaning back with a phone, the one overboard waist-deep in the gutter waving (Panic), dancing on the drop;
  the towels on the beds rolled when free, spread when taken, crumpled with an empty glass when messy.
- **Kids Pool** (`dist/scene/kids.mjs`, 16 October 2026): an outdoor paddling pool in a park, by day. A yellow and sky-blue checkered deck, a pool with no lines, ropes or pennants inside a pink mosaic surround, grass and palms round it, a white picket fence with a "KIDS POOL" gate whose two leaves swing open (balloons on the posts), a slide, a lifeguard chair, a toy box, umbrellas and bunting, and toys floating in the water: three rubber ducks and two swim rings (Tripo models, `dist/assets/props/`; a Tripo whale was refused by its content filter, so two procedural beach balls instead), drifting and bobbing on the water. The mop bucket stands on its deck as on every other.
- **Lights.** A blackout dims everything that glows (`world.dimmers`), from pendant lamps to the marquee and spotlights, and lightning flashes reach into the halls too.
- **Reduced motion.** The scenery's clock stops (`updateEnvironment` in `dist/scene.mjs`): flags, palms, fans, waves, clouds, spotlights and the marquee hold one pose, the gulls stay away, lightning flashes are dropped and the crowd stays seated. What follows the game still updates: the scoreboard, the hour and the weather.

## Swimmers, lanes, and happiness

| Internal type | Player label | Cue | Behavior |
| --- | --- | --- | --- |
| `beginner` | Beginner | 🐢 / green | Slow; sensitive to crowding and sharing with Pros |
| `intermediate` | Intermediate | 🏊 / blue | Medium lap speed |
| `advanced` | Pro | ⚡ / coral | Fast; loses satisfaction when blocked by slower traffic |
| `aqua` | Aqua aerobics | 💦 / purple | Exercises in place and obstructs lap traffic |
| `daredevil` | Daredevil | 🤸 / orange | Act 2 only. Refuses lanes; only uses the trampoline |
| any lap type, `vip` | VIP · Pro / Intermediate / Beginner | 👑 / gold | Levels 17–20. Tips big, waits little (see below) |

The internal `advanced` identifier still maps to the visible label **Pro**. Keep the skill words beside the emojis so icons are not the only explanation.

With fewer than three occupants, lanes use split movement; at three or more, circle-swimming restrictions propagate the actual speed of swimmers ahead. Mixing speeds can produce queues, frustration, collisions, and lost goggles. Stationary aqua participants slow passing lap swimmers and dislike sharing with them. Fins increase lap speed by 30%, which also affects lane compatibility.

Happiness responds to waiting, blocked speed, crowding, water contamination, unresolved needs, collisions, and fin trips. Queue patience begins after arrival. Swimmers can abandon the visit when happiness runs out. Assigning lanes sensibly and responding promptly improves outcomes.

## Arrival, selection, and onboarding

- Every start, retry, and next shift begins with 3–2–1 and matching beeps. Gameplay movement, shift time, and arrivals wait for Go.
- The first door begins opening 3.4 seconds after Go. The swimmer walks through and becomes selectable at the queue within roughly five seconds of Go.
- Later arrivals alternate doors (the MEN's and the WOMEN's). Doors open for departing swimmers too, without the arrival chime.
- The first swimmer is **not automatically selected**. A shared yellow pulse links the waiting swimmer and their badge.
- Selecting a waiting swimmer produces a two-note sound and highlights the lane targets in both the world and HUD.
- Guidance advances as swimmers are assigned, lost, or sent home. Selected-swimmer assignment takes priority over a carried chlorine bucket.
- Queue slots are unique and reusable. The old waiting-position floor circles are hidden; useful selection glows remain.
- Help retains detailed controls, while the opening menu avoids a written tutorial step list: the first shift of a first run
  teaches by doing instead (see [The first ten minutes](#the-first-ten-minutes-phase-1-19-october-2026)).

## Equipment and physical service

The coach has **one carrying slot**. Inventory and ownership must survive assignment, abandonment, incidents, rescue, and exits.

| Equipment | Purpose and rules |
| --- | --- |
| Fins | Exactly three physical pairs total across rack, coach, swimmers, and deck. Deliver to swimmers requesting them before or during workouts; recover dropped pairs. **Fins first** (from level 2, about one swimmer in forty: none to a few a shift): a swimmer who asks in the queue (🦶 on the tag, "wants fins first" on the card) cannot be given a lane until the coach hands over a pair; a lane click says so. They have asked, so they wait half as long again before losing patience. Free play and the week alike (`finsFirst` in `dist/sim.mjs`; `service-check.mjs`; the coach bot fetches and delivers them). |
| Chlorine | Carry from the station to the water. Balances contamination against eye irritation. |
| Eye relief | Carry to an affected swimmer and deliver within reach. |
| Goggles | Recover dropped goggles and return them to the correct owner. |
| Pool skimmer | Pick up, scoop waste, empty at the bin, and return to wall hooks before chemical recovery. |
| Life rings | Three individually tracked rings. Carry one through rescue and recover it from the bench; throw it anywhere or hang it back. |
| Fish net | Hangs on its wall hook. Grab it when a fish is loose, dive in, net the fish, hand it back to the kid. |
| Dog treats | A jar on a table (club) or at the kiosk (Splash Park). Lures a loose dog; the treat is spent when the dog leaves. |
| Flashlight | Needed to find the right breakers in a blackout. Afterwards it may be thrown anywhere. |
| Medical kit | Splash Park cabinet. Carry it to each crash victim lying on the deck, kneel (E or click) to bandage them. |

Equipment handoff reach is 3.6 world units; ordinary station interaction is generally 1.8. Service supports either end of each lane and side access for the outer lanes. E delivers fins when possible; at their own rack it puts them back, elsewhere it puts them down ([Drop it, throw it](#drop-it-throw-it-grab-the-next-thing-2-january-2027)). Clicking distant equipment provides guidance, not remote fulfillment.

## Drop it, throw it, grab the next thing (2 January 2027)

The creator: "I need to be able to drop it anywhere. Same for all of the articles and things… people are getting mad that they have to go all the way back and put the broom in the same place. They should just be able to throw it and grab the next thing… It's chaos. And of course, if a swimmer walks over any item, they fall and we have minus points for that."

- **Anything in the hands goes down or flies** (fins, tubes, goggles, chlorine, eye drops, skimmer, life ring, mop, fish net, dog treats, torch, medical kit, tray; not the leak's hammer, and not while swimming, wading, sliding or busy). **X** throws it 3 m ahead; **hold the right mouse button** to aim (a dotted arc and a ring, gold on a guest who wants it) and let go; the chip by the hand says **Throw**. A throw reaches 5 m and never lands in water, off the deck or out of a coach's reach (over furniture if need be).
- **Caught:** a guest who wants just that (fins, tube, eye drops, their own goggles, a margarita off a tray) gets it as if handed over; in co-op a coach with free hands catches it. A thrown tray that nobody catches spills (a wet spot).
- **Taken again** by anyone: walk to it and press E, press its station's key (it swaps), or click it. E with full hands uses what he holds, puts it back if he stands at its station, does a job that wants empty hands (he drops it first), or takes another thing; else he puts it down.
- **Nothing walks home:** after the bin, chlorine; the fish net, torch, medical kit and life rings wait for nobody. A hint or marker for a tool points at where it lies. One mop, skimmer, net, torch and kit, three pairs of fins, as before; chlorine, eye drops, treats and trays are endless, at most ten lie about.
- **Guests fall over it:** −25 points, their mood and the streak, like a wet spot; the thing skids aside. Long things are fallen over along their length, and the same guest never twice over the same thing. Coaches only fall over what swimmers left (their fins), and inner tubes that riders leave trip nobody. On the Cruise Ship lying things slide with the swell; the dog may carry off small ones.
- **A station that is moved** (`makeRoom`) pushes what lies where it lands to the nearest free floor.
- **In the code:** `dist/hands.mjs` (the rules), `dist/scene/hands-view.mjs` (lying and flying things, the arc; built ahead), switched on by `FUN.drop` (an older shift or recording plays as before); `putDown` and `throwItem` are replayed and shared inputs. Checked by `node hands-check.mjs`.

## Incidents and recovery

### Dropped fins and slips

Dropped fin pairs are physical deck hazards for swimmers and the coach. Jumping can avoid them. A trip makes the character fall **backward onto their back**, briefly hold, then get up and continue. Do not revert to a sideways fall. Both coach and swimmers show a brief angry emoji. Swimmers lose six happiness points; cooldowns prevent repeated immediate trips. The fin owner has a short grace period when dropping fins after climbing out.

Ordinary deck contacts are different: characters gently separate, recoil, and lean briefly, without falling or scoring penalties. Passing sidesteps and corner approach zones prevent jams. Waiting swimmers ease back to their own queue slots.

### Lane collisions and goggles

Prolonged blockage in circle swimming can trigger a collision, temporarily stopping the involved swimmers and reducing score and happiness. Later-level collisions can create lost-goggle requests. Recover the correct goggles and deliver them physically. Preserve the difference between these incidents and harmless deck bumps.

### Water chemistry and eye irritation

Swimmers add contamination and chlorine decays over time. Dirty water reduces satisfaction; excessive chlorine produces visible sore/red eyes and an eye-relief errand. These numeric values are arcade variables, not real pool-maintenance measurements. Chemistry should create readable decisions and consequences.

### Cramp rescue — level 2 onward

Level 2 introduces an early cramp-prone swimmer. Later shifts vary susceptibility. Only one rescue can run at a time, and a rescue does not start during sanitation cleanup. **Cramps are spaced out** (19 October 2026, `CRAMP_GAP` and `crampCap` in `dist/rescue.mjs`): no new cramp starts within 30 s of the last one starting, and a shift has at most one for every 50 s of its length (one at least: 2 in a 90-second shift, 3 in 150 s, 4 in 180 s). A swimmer whose cramp is held back still has it coming after the breather. Back-to-back cramps used to freeze the water up to six times a shift at Senior Aqua Fit while the queue went home (an expert bot passed only 60% of its shifts there).

1. A swimmer cramps in the pool. Water activity stops, swimmers raise their hands, and a large life-ring cue identifies the victim.
2. The victim bobs more strongly, sways, and paddles their arms to look visibly distressed. Other swimmers gently bob while their simulation positions stay fixed.
3. Available wall rings gain rescue-only highlights and local lighting. Pick up a ring and approach the pool edge to enter automatically.
4. Swim with normal movement controls, holding the floating ring ahead. It transfers automatically within reach of the victim.
5. The coach swims back to an edge and climbs out, anywhere along it (where there is no room to stand, a step along: `EDGE_STEPS`, 25 December 2026). The victim floats to an end, climbs out, and walks to the recovery bench.
6. The pool resumes when the victim climbs out. The victim rests for four seconds, then returns to their original lane and unfinished workout with equipment preserved.
7. Retrieve the ring beside the bench, and throw it out of the way or hang it on its hook.

During rescue, water swimmers' workout, sickness, and frustration progression pause; the shift clock and arrivals continue. Ordinary lane assignment is blocked during the rescue. Water entry is a mission-specific capability (a life ring during a rescue, or the net while a fish is loose), not general free swimming. Rescue must not count as a completed customer or create duplicate score.

### Stomach trouble, evacuation, and cleanup — level 3 onward

Earlier brainstorming placed this at level 2; **the implemented rule is level 3 and later**. Levels 1 and 2 must not spawn it unless the creator deliberately changes that progression.

A swimmer develops a 💩 warning and a ten-second draining meter. Select the swimmer and use **Send to locker** to prevent contamination, with a physical exit route and a prevention bonus. Sending a healthy swimmer home is penalized.

If the warning expires:

1. A floating 3D mess appears; water progressively browns, score drops, and the happy streak breaks.
2. Swimmers evacuate to the deck and panic with raised hands/jumping. The affected swimmer returns to the locker. Others retain their workout, equipment, and original lane.
3. Music changes to a faster, dissonant alarm arrangement.
4. Fetch the wall skimmer, approach the water within reach of the drifting floater, and press E or SCOOP. A cast takes 0.42 seconds and can miss if the target or coach leaves the valid range.
5. Carry the loaded skimmer to the waste bin and empty it; the skimmer can be dropped anywhere.
6. Fetch chlorine and treat the water only after the skimmer workflow is complete. Incident doses add 22 chlorine and remove 60 contamination. The displayed chlorine target is 40–65.
7. Once contamination is at most 25, chlorine is at least 40, and evacuation is complete, allow a three-second settling period before reentry.
8. Swimmers return to their original lanes and resume unfinished workouts. Excess chlorine does not block reopening; it can create subsequent eye-treatment work.

There is no automatic timed cleanup. The player must perform the complete recovery. During cleanup the shift clock holds, while arrivals and queue patience continue. Preserve that deliberate pressure difference from cramp rescue.

**A wee** (🚽, 16 October 2026, the creator: "the same as the poo, same mechanic, just a different thing happening"): a sick guest has a poo or a wee coming, decided from numbers already drawn (`sickKind` in `dist/sim.mjs`: 35% a wee, half at the Kids Pool, `peeShare`). A wee shows a 🚽 tag ("GOTTA GO!") and is prevented the same way, by sending them home in time. Missed ("WHO PEED?!"): a yellow cloud spreads in the water from where they were and the whole pool turns yellow (`waterYellow`, the water shader's `uYellow`), everybody is out and it costs as much as a poo (−500), but **there is nothing to scoop**: the cleanup starts at the chlorine (`cleanup.kind = "pee"`, stage `treat`), one dose or two clears the yellow, and the pool opens once the water settles. The clock holds as for a poo.

### Wet spots and the mop (every pool, 16 October 2026)

The creator: "a probability that each swimmer that goes out of the pool leaves a wet spot… one out of five… it's always there, I can go grab a mop… if kids slip or walk or run over the wet spots they get mad and we don't get as much points" (`dist/incidents/wet.mjs`, `dist/scene/wet-view.mjs`). **One swimmer in five climbing out drips a wet spot** where they got out (`WET_TUNING.chance`, from a random stream of its own so the rest of the shift is the same), a glossy blue puddle with a rim that pulses; spots close together merge, there are never more than ten, and **a spot never dries**. A guest (a kid above all) who walks or runs over one **slips**, falls on their back, is cross (−12 mood) and it costs 25 points ("Slipped on a wet spot!"). **The coach slips in one too** (the creator, 17 October 2026: "if the coach steps over them, the coach needs to slip… a second or a second and a half"): on his back for 1.3 s (`WET_TUNING.coachSlip`), unable to move, then up again, and he can step off the spot he fell in without falling again; it costs time, not points. **Jumping over a spot** (Space) is safe, or go round it. **The mop** stands in a yellow bucket on every deck (`fixtures.mop`, a solid obstacle; the mop and its bucket are Tripo models): grab it with E at the bucket or with **Q** (the 🧽 Mop button, which shows how many spots are out and walks you to the bucket), walk onto a spot and press E to mop it (0.8 s, +10, "SQUEAKY CLEAN!"), and drop the mop where you like. The first spot of a shift is announced ("WET SPOT!"); it is a chore, never counted as one of the incidents a shift may run at once. The coach bot mops when it is coaching well.

## Chaos incidents — level 4 onward

Each shift from level 4 schedules incidents from a seeded plan (`chaos` entries in `SHIFTS`: which kinds, and a time window). A separate random stream drives them, so swimmer generation is identical with or without chaos. `maxChaos` caps how many run at once (1, or 2 on the legend levels); an incident that cannot start yet is retried a moment later, and none start in the last 14 seconds. Every incident follows the same shape: a visible warning, a prevention window worth a bonus, a comic failure with a cost, and a full physical recovery.

| Incident | Warning and prevention | If missed | Recovery |
| --- | --- | --- | --- |
| 🐟 Fish Kid | A kid walks in carrying a bucket with a big fish and dodges once. Catch the kid on the deck and press E (+100). | The fish goes in (−200). Everyone races to the walls, leaps out and runs around in panicked circles. The pool closes and the shift clock holds while queue patience keeps draining. | Grab the fish net and walk to the edge to dive in. The fish flees, darts when cornered and tires; cut it off and net it (+75). Swimmers return to their lanes and unfinished workouts. Hand the fish back to the kid (+50). |
| 🐕 Loose Dog | A dog trots in and starts sniffing around. | It steals fins and clutter (fins stay counted), bowls walkers over, jumps in and shakes out slippery puddles, and gets the zoomies. | Grab the treats; the dog follows while you keep them close. Lead it to a locker door (+150). |
| 😡 Karen | A woman in a pink tank top storms out of a locker door and marches **straight at the coach**, shouting. Everyone on deck within 3.3 m of her stops, covers their ears and loses points (−20 and 6 happiness each, once per person; the streak breaks). Run to her and hold E (+100, +50 if nobody was annoyed). | She never swims and never gives up: she follows the coach round the deck (to the pool edge when the coach is in the water) and keeps annoying everyone she passes. | Hold E beside her for eight seconds while the ring over her head fills (five with two coaches, three with three). Let go or step away and it drains. Calmed, she sighs and leaves through a locker door. See [Karen](#karen--level-4-onward). |
| 💣 Cannonball Carl | Carl (or the leopard man, on every other level) barrels toward the edge yelling. Red-card him first (E, +100) and he joins the queue as an ordinary customer. | Each cannonball costs 60 and breaks the streak, stalls nearby swimmers, knocks goggles onto the deck and floods the edge with puddles. While he is in the water the swimmers in the pool stand still and everyone idle on the deck panics. He climbs out and runs to a new spot. | Red-card him on dry land (+150) and he leaves. |
| ⚡ Power Outage | Lights flicker and the fuse box sparks for 7 seconds. A quick reset (0.8 s at the box) prevents the blackout (+100). | Blackout (−100): emergency lighting and lightning, swimmers bump into each other in the dark, lose goggles and grow grumpy. | Fetch the flashlight, flip the breakers (1.4 s, +100), return the flashlight. |

Puddles are deck hazards like dropped fins: anyone running across one slips, the coach included, until it dries. Visitors walk through the locker doors like everyone else. The music switches to the panic arrangement while an incident is at its worst.

## Act 2: Splash Park, the Sunset Lagoon and the Grand Gala Arena (levels 11 to 20)

Act 2 opens at Splash Park, a second venue (`resort` in the code; called the Riviera Splash Resort until September 29, 2026) with a five-lane pool and a trampoline tower on the far deck whose landing zone is in lane 5. `spatial.mjs` defines both venues from one pool-geometry function, so routes, collision boxes, service points and the camera adapt to the wider basin.

- **Daredevils** queue like everyone else but only want the tower. Select one and press **T** (or click the tower or the TRAMP button). They walk to the stairs and wait.
- **The splash lane.** While a daredevil waits, lane 5 is closed to new swimmers and glows orange. The moment it is empty, the daredevil climbs, bounces three times and lands a one-and-a-half front flip (+250, a served, happy customer).
- **Moving swimmers.** Select a swimmer who is already swimming and pick another lane: they duck under the ropes and keep their workout progress. This is how you empty lane 5 in time.
- **Crash.** A daredevil's patience runs out after 11–16 seconds (per shift). If anyone is still in lane 5 when they land, up to two swimmers are hit, along with the daredevil (−300). Every swimmer freezes and the shift clock holds.
- **A ring for every victim.** Carry a life ring to the edge, dive, and swim it to one victim; they swim out on their own. Climb out and fetch another ring for the next. The pool reopens when every victim is out of the water.
- **First aid.** Victims limp clear of the edge, lie down and slowly lose happiness. Fetch the medical kit, kneel beside each one (E or click them) to bandage them (+50 each). Healed lap swimmers return to their lane; the daredevil goes home happy anyway. Put the kit back.

### Sunset Lagoon and Grand Gala Arena

Both reuse Splash Park's floor plan exactly (`RESORT_SPEC` in `spatial.mjs`): the same five lanes, tower, stations, routes and collision, so every system works unchanged, dressed differently (see [Environments](#environments-skies-weather-and-halls)).

- **Sunset Lagoon** (`lagoon`, levels 17–19): an open-air boardwalk resort by the sea. The three shifts are one long evening: *Golden hour* (`daylight` 0.40–0.56), *Sunset splash* (0.56–0.74) and *Storm front* (0.74–0.90) slide the sun down the shared time-of-day scale, each ending where the next begins. Because the sky moves on its own, the night booking is not offered.
- **Grand Gala Arena** (`arena`, level 20, the Act 2 finale): an indoor showpiece with warm spotlights over a dark hall, a stage, grandstands and a scoreboard. 40 swimmers in 180 seconds, four incident windows (two at once) and three twists: a swim team at 22%, a lane closure at 48% and a rush of six at 72%.

### VIP guests — levels 17 to 20

A VIP is an ordinary lap swimmer in a gold suit with a crown (the crimson sash went on 4 November 2026, the creator's; `vipAt` in `SHIFTS` lists where in the arrivals they come; a VIP never takes a daredevil's slot). They tip big: **+150** on top of a served swimmer's points, before the streak multiplier. But they wait less (75% of the normal patience) and in the water being blocked, crowded or in dirty water costs their happiness 1.4× faster. A VIP who storms out costs **−300** instead of −100. They never come with sickness, cramps or a fin request. Their tag has a gold edge, no word (2 January 2027; the crown is on their head); it shows their level (`swimmerLook` in `dist/sim.mjs`); since 2 November 2026 a VIP, Marco too, just appears (a chime, their tag), with no message (the creator: "remove the … unnecessary text!!!"). Golden hour introduces them; the results screen counts them (`stats.vips`).

### Storm — level 19 and the Storm drill

The storm twist (see below) is weather the whole scene shares: `stormLevel()` in `dist/chaos.mjs` ramps 0→1 over six seconds and the sky, light, fog, water and lamps follow it, with rain from about 30% and lightning from 50%, each strike followed by thunder (reduced motion keeps the storm but drops the flashes). From 70% on, a rain puddle forms on the deck every 2.6–4.4 seconds, half of them where people walk to the water, never within 2.2 m of the coach, at most six at once. They are ordinary puddles: anyone who walks across one slips (a swimmer loses a little happiness), and jumping over them works. Each dries in about 14 seconds.

### Karen — level 4 onward

Karen (`dist/incidents/karen.mjs`) is the first incident you **hold a key for** and the first with a **radius of influence**. She appears once on level 4 (`Fin club`, 74–94 seconds in), after the dog.

- **She goes for the coach.** Out of the locker room she walks at 3.1 m/s to wherever the coach is and re-plans as the coach moves. She stops 1.25 m away and rants. If the coach moves more than 2.2 m off she follows. A coach in the water (a rescue) cannot be reached, so she stands at the nearest edge.
- **Annoyance.** Everyone standing or walking on the deck within 3.3 m (swimmers in the queue, arriving or heading for the water, people leaving, the kid and Carl; not people in the water) is annoyed: they **stop where they are**, **cover both ears**, **hunch forward** and **shake their head** in disgust. Each person costs 20 points and 6 happiness once, and the streak breaks. Walkers resume where they stopped half a second after she moves on, and ease back into whatever they were doing (idle, walking). A red circle on the floor shows her range.
- **Calming her.** E next to her (within 2 m) starts the calm-down: **hold E until the ring fills** (8 seconds alone; since 23 October 2026, the creator's numbers, it was 3). The coach plants their feet, faces her and pats the air in front of them with both arms, up and down. Let go or move out of reach and the ring drains in about 1.6 seconds. Clicking or tapping her, or the on-screen Interact button, starts a *latched* calm-down that carries on by itself until the coach moves. Calmed: +100 (+50 when nobody was annoyed), the "CALMED DOWN!" stamp, a sigh, and she leaves through the nearer locker door; her influence ends at once.
- **Her look.** Karen is a rigged 3D model (`dist/assets/models/karen.glb`, see [Karen's model](#karens-model)) with five clips: `Walk` (a furious march), `Complain` (left arm up and waving, then the right), `Point` (right arm out, jabbing), `Defeated` (once, a slump and a sigh) and `Idle`. While she rants the simulation cycles complain → point at the **pool** → complain → point at a **random spot** → complain → point at another random spot, turning her to face the target. Red, distorted words (`@#$%!`, `BLAH!`, `GRR!`…) spit out of her head. Until the model has loaded, or when it cannot (the headless checks), a stand-in built like the other characters plays the same states.
- **Many hands (23 October 2026, co-op).** The creator: "if two players hold E at same time on any incident it speeds things up … a
  progression wheel above incident … like Overcooked … a visual reference when a second player starts pressing E … (no numbers)."
  In a crew every coach who holds E beside her calms her too, each with their own hold (`coach.calming`, `coach.calmLatched`;
  she keeps the list of coaches on her, `helpers`, in the order they joined), and the ring fills faster with each one:
  her `calmTimes` [8, 5, 3] (the creator's): 8 seconds alone, 5 with two, 3 with three (`dist/teamwork.mjs` `teamTime`). Letting go takes that
  coach off and the ring slows down again; nobody holding, it drains. The ring is now an **Overcooked-style wheel with no
  numbers**: E before anyone holds, a hand while it fills. In a crew the wheel wears **the face of each coach on it**, in their
  colour, in a row over the wheel; from two coaches on it the wheel grows, a second ring goes round it in the new helper's colour
  (a third ring with three), the fill runs through their colours, the hand waves and the wheel pops as each one joins, with a
  rising "ba-dum!" (`team-up`). A single player's wheel has no faces and fills at the solo pace, unchanged. `karen-check.mjs` has a
  crew of three on her (the pace with one, two and three, the faces in order, one letting go); seen in Chromium in a co-op shift
  over the dev relay (the host's window, three coaches) and on a page of the wheel's states.
- **Audio.** Her voice is a procedural placeholder (a burst of nasal syllables every 1.3–2.4 seconds while she is loud). To use recordings, put them in `dist/assets/audio/` and list them in `dist/audio-files.mjs` (`AUDIO_FILES.karen`); each squawk then plays one at random.
- **Prevention is speed.** There is no warning window: the sooner she is calmed, the fewer people she annoys. The bot in `check-bot.mjs` runs to her and holds E; `karen-check.mjs` covers all of it.

### Karen's model

`tools/blender/karen_rig.py` turned the character art into the game asset. The steps, so it can be redone or reused for another character: the source image went to fal's **Meshy 7** (`meshy/v7/image-to-3d`, T-pose, 30,000 triangles, about $0.80; a first attempt with Hunyuan 3D looked wrong and was replaced); the GLB is scaled to 1.8 m with a 1,536 px JPEG texture, rigged with the 19-bone humanoid skeleton from `humanoid_rig.py` (bone positions measured from the mesh), and skinned in two ways: limbs by how far along the limb a vertex is (so thin arms and legs do not streak when they bend) and the rest by distance to the bones (Blender's bone-heat weights fail on a mesh with parts that do not touch). Weights are smoothed on welded points, because the importer leaves two vertices at every UV seam and smoothing them separately cracked the model along its seams. The clips are written by aiming each limb along a direction rather than setting bone angles. **Her arms hang about 50° out from her body** in Idle, Walk and the slump (`OUT` in the script): her bag is wider than her hip, and any closer her right arm goes through it. `tools/blender/karen_bagcheck.py` poses every frame of every clip and counts right-arm vertices inside the bag (Idle 3, Complain 11, Walk about 23 at the elbow crease, Point 0, against 100 to 170 with the arms at 20 to 30°). **Her soles lie flat on the floor** in every standing pose: the foot bones lie flat in the rest pose and the feet are aimed horizontally (an earlier version aimed horizontally at bones that sloped down, tipping the toes up about 25°). `tools/blender/karen_feetcheck.py` measures the planted foot's tilt in every frame of every clip (0.1° in Idle, Complain, Point and the slump; up to 6° in Walk at heel strike and toe-off) and how far the sole sits from the floor (within 1 cm), and renders a side view of the feet; run it after any change to her legs. Run `tools/blender/run.sh tools/blender/karen_rig.py -- raw.glb out.glb --debug DIR` to also render the fit and a few frames of every clip into `DIR`. Loading uses the vendored `GLTFLoader.js`, `SkeletonUtils.js` and `BufferGeometryUtils.js` in `dist/assets/` (three.js 0.170.0, MIT).

### The massage: the pools with a massage table

The creator, 23 October 2026: "lets create new incident for all the game!! its MASSAGE!! so we need a massage table on some levels …
a swimmer comes out and goes straight to massage table and lays down!! if no coach arrives, starts emptying the bar and gets
frustrated if goes to cero and we subtract points!!! so coach needs to go and presss and hold E for the massage session (same
duration as Karen) same progress bar!! 2 coaches, speed things up! … a standard massage animation for any coach … kind of overcooked
cutting salad animation!! … add this massage table in some venues !! not all!!" (`dist/incidents/massage.mjs`).

- **Where.** A massage table stands in four pools (`fixtures.massage` in `dist/spatial.mjs`: its middle, the way its head end
  points and its front side): the **Sunset Lagoon**, the **Aquatic Centre** and the **Grand Gala Arena** (behind the far end of the
  pool, lying across the deck, the same spot in all three: there the coach bots' routes do not pass, so no level's star targets
  move for it; a first spot by the relief station changed a route and dropped the Arena's bot below one star) and **Senior Aqua Fit** (the far deck between the glass doors and the
  fins rack). Only its legs are an obstacle (0.1 m either side of its middle line), so a coach can stand close enough to reach
  across the top. The table is drawn in `dist/scene/massage-view.mjs`: a padded top in teal leatherette, a towel with a mustard
  stripe, a rolled towel at the foot, a face cradle at the head end, turned wooden legs, on a rug, with a bottle of oil.
- **When.** The week's director draws it like any incident but only in a pool that has a table (`VENUE_INCIDENTS` in
  `dist/week.mjs`, beside the five every pool has: it is not in `INCIDENT_ORDER`, never a "surprise", and needs no meeting first):
  about one shift in three there, from the first one. The playtest panel's 💆 Massage starts it where there is a table.
- **The warning.** When it starts, the **next swimmer to climb out of the pool** (a grown-up: no child, nobody in a wheelchair, no
  racer) does not go home: they walk round the pool to the walk along its side and across to the table (`tableRoute`), climb on and
  lie **face down**, the head at the head end (the sting: MASSAGE TIME!, three soft spa bells). Their tag carries the hold-E wheel
  and a patience bar.
- **The prevention window.** 24 seconds of patience, running only while nobody is on it; under a third left, the bar turns red and
  they lift their head, pound the table and drum their feet.
- **The recovery.** A coach in reach of the table (within 0.95 m of its edge) holds E until the wheel fills: **8 seconds alone, 5
  with two coaches, 3 with three**, Karen's times and Karen's wheel (`dist/teamwork.mjs`: each coach on it fills it faster, their
  faces on it, a second ring and a pop as each joins, "ba-dum!"). Each coach steps to **a place of their own at the table** (`SPOTS`:
  the front side by the back, facing the camera; the far side by the back; the front by the legs; the far side by the legs; the one
  nearest them by the walk when they join), faces across it and works the back with both hands in turn: the **Massage** clip (below).
  **Never through the table, never through a coach** (5 November 2026, the creator: Coach Storm stood in the table in a picture, and
  two coaches leaning in side by side crossed over): the two places on a side are 0.95 m apart, wider than two coaches' shoulders
  with their arms on the guest; a coach walks there by the shortest open way (`stepTowards`: straight, out to a lane behind their
  side and along it, round one end of the table or round both), one that stays on the deck, keeps a body clear of the table and
  passes no coach already at their place, the one who pressed E first having the right of way; the lanes are as wide as the deck
  allows (`lanesOf`: the Sunset Lagoon's front strip is narrow, against its rail). Worked out afresh each tick from where everyone
  is, so it replays the same and co-op stays in step. Let go or step away and the wheel
  drains in 1.6 s; the patience then runs again. Relaxed: +120 (+80 more for a VIP), the BLISS! stamp, a sigh and a chime, sparkles,
  and they float off home.
- **The comic failure.** Patience gone: up off the table in a huff and off home, **−100** (−200 for a VIP), 60 happiness gone, the
  streak broken ("{name} gave up on a massage").
- **The Massage clip** (23 October 2026, `character_clips.py --character coach`, made on Coach Waters' body without his face, put in
  every coach's file with `transplant_clips.py`, grounded): a loop of 2 s, bent over the table, the hands flat (palms down) on the
  back, a hand coming down and pressing (3 frames), holding a moment and lifting while the other comes down, like a cook chopping a
  salad: a press every 6 frames, four a second; the shoulders rock toward the pressing hand, the back dips with every press, the
  head looks down at the hands, and the hands drift along the back and back again once a loop. **Every coach has it**: the coaches
  are of many heights and the table is one, so each coach's clip was made with its own `--massage-lift` (metres the hands go up or
  down on Coach Waters' body) so the pressed hands land at the height of a back on the table once moved onto that body (Waters and
  Fontaine as made; Rivers +0.06, Storm −0.12, Marsh −0.05, Brooks +0.06; the round ones' bellies jiggled and their arms kept off
  them, `belly_jiggle.py`, `clear_limbs.py`). **Coach Brooks**, the shortest, still falls 7 cm short: he works from a little wooden
  step (`massageStep` in `dist/crew.mjs`, drawn under him while he massages). The game plays the clip while the simulation says the
  coach is massaging (`coach.massaging`, `CoachRig`'s `massage`); a classic coach bends over the table with the arms going up and
  down in turn. `tools/blender/render_grid.py --box` renders it over a stand-in table.
- **Checks.** `massage-check.mjs`: the four tables where nothing else is, every coach's place and the guests' way on open deck, the
  walk there from both ends of the pool on the deck; the director (only there, about one shift in three, never a surprise); the whole
  of it with one coach (the sting, the loud alert, the patience a second a second and held while a coach is on it, the wheel's pace,
  the coach's place, the drain, the bliss and its points, home); the storm-off and a VIP's cost; two and three coaches (5 s, 3 s,
  each at a place of their own, their faces); the walk to the table at every venue that has one, crews of two and three pressing E
  from either side or the ends: never into the table, never off the deck, each at their own place, every two at least 0.85 m apart;
  no table no massage, no child; the same twice. The coach bot (`check-bot.mjs`) goes to
  the table and holds E. Seen in Chromium with software drawing (the table, a guest lying on it, a coach massaging: pictures sent to
  the creator); not yet on the creator's machines.

### What every guest wants (the tags, 2 January 2027)

The creator: "we need to show more the intent of every swimmer, maybe a little bit bigger", and on the first try, which said
more: "too much information!! Only that they want to swim and the level! Or the intent!! Minimalist". So **a tag says one thing:
one picture and at most one word** (12 letters), a cream pill with a dark-teal edge, the picture on the left and the word on the
right:

- **Wants to swim** (out of the door, and in line): only their level, Beginner, Intermediate, Pro.
- **Wants something else**: only that, instead of the level (Fins, Tube, Eye drops, Goggles, Drink, Sunbed, Cabana, Rapids,
  Lazy, Massage, a Tip, Nervous, High ten, Clear lane, Cutting). When they have it, the level is back.
- **Wants nothing**: in the water the small picture alone. Walking off after being sent, or leaving: no tag. Nor behind a door.
- **Trouble** (sick, hurt, stranded, running): a red pill, one word.
- **Where everybody wants the same** (kids and seniors: Swim; the disco: Dance; the springs: Hot tub), one tag speaks for all:
  the guest who has waited longest says it. The others say nothing until their patience is under half, or they are selected, or
  want something of their own. A **tube** is something the coach brings to each, so in the Lazy River and the Wave Pool every
  guest without one keeps the picture, and the longest waiting has the word.

Time running out is the edge, dark teal to orange to red, and a little shake in the last 5 seconds: no bar, no numbers, no name
over the head, no second badge. A VIP or a golden guest has a gold edge. The selected guest's tag glows, and their card says
their name and the same picture and word, with **Send home** (the happiness and pace line went). The visitors (Karen, the dog,
Carl) wear the same pill, one picture each; a running kid's says **Running!**.

**A tag never leaves its guest**: it stands over their head or beside it, its tail touching (beside first for one in line, on
the side away from the pool), and it never has a stem. When there is no room for the word the picture stands alone at the same
places; when there is none for that either, it stands over its own guest and overlaps, the more important in front. Tags keep
off the coins, the clock, the chips, the left column and the marker; and **while a guest's own tag is in the picture no marker
points at them**. One factor sizes them (`--tag`: 0.85 at a 720 px high window, 1 at 900, up to 1.45).

**The pictures are the game's own** (`dist/assets/hud/pictures.webp`, made by `tools/hud/pictures.mjs`; `dist/pictures.mjs`
names the cells and shows them), on the tags, the chips by the clock, the markers and the card, so a wish and the place that
answers it look the same; emoji stand in only until the sheet has loaded, or if it fails.

`dist/intent.mjs` alone decides what a tag says (`intentOf`: `{ icon, word, tone, urgency, gold }`, reading the simulation and
making nothing new); `dist/tag-layout.mjs` where it goes; `app.mjs` only draws. A new state, wish or incident is a line in
`intent.mjs` and in `intent-check.mjs`, which holds the rules. Seen in Chromium with software drawing, not on the creator's
machines, and not from a sofa.

### Stickers, and no lane bar (the HUD, 13 November 2026)

The creator: "I don't think we need to display all of the pool lanes. On the bottom of this screen, let's remove that. Instead,
whenever we click on a swimmer that is waiting to be assigned… we see a very, very subtle glow on the lanes on top of the pool.
It's very visual that I have to click on top of the lanes to assign the swimmer. Also, let's minimize all of the text that is on
the HUD… when Karen comes out, we see a lot of text displaying on a card saying, 'Go near, press E to interact.' I don't need to
know all that. The only thing I need to know on the HUD is that Karen is there, and maybe we show the card, and then we can just
minimize the card into an icon. We do need to have icons for all of the incidents, so make them on GPT Image Maker using FAL…
It should be like a sticker, so maybe I can see there are two or three remaining incidents that need my attention… if I hover
over the sticker… 'Find Karen and calm her down'… Do not add the 'Press E to interact' text. That's obvious."

- **No row of lane buttons.** A guest is sent by clicking the place itself: a lane, a zone, a spring, a board or the tub, the
  kids' pool, the river, the rooftop's water. While a waiting guest is selected each place glows: a soft golden frame lying on
  the water with a fainter fill, breathing slowly, and the one under the mouse brightens with its rim (`laneHighlights`,
  `laneSpots`, `laneGlowTexture`, `hoverLane` in scene.mjs). The lanes of the pools with a basin had had a highlight since the
  beginning, but it had never shown: it was drawn before the water, which painted over it; it is now drawn after. Where the
  whole pool is one place (the Kids Pool, the rooftop) the glow and the place to click are the whole pool. The numbers still
  send a guest (1 to 5), T the trampoline, Z the waves, B the bar.
- **What is left at the bottom** is a chip for each choice that is no place in the pool, there only while it is of use
  (`renderLaneControls`, `.lane-btn.chip`): the Lazy River's two ways round (🐢 1, ⚡ 2) and the rooftop's seats (💬 1, 🛏️ 2,
  👑 3, with what is free) while a waiting guest is selected; the bar (🍹 B, with the orders waiting or what is on the tray)
  while a drink is ordered, at the rooftop and on the ship; the wave machine (🌊 Z: ON, CALM, HORN, MONSTER!, STOPPED and its
  seconds) at the Wave Pool. The ship's roll gauge and the buttons' texts are gone.
- **Incidents are stickers** (`dist/incident-cards.mjs`, `renderStickers` in app.mjs). At the top of the column of messages, one
  sticker for every incident pending, the most pressing first: a rescue, a clean-up, a guest about to be sick, then Karen, the
  cannonball man, the fish kid, the dog, the blackout, the influencer, the massage, the daredevil, first aid, the big moment
  and the venues' own (the monkey, the monster wave, the swell, the DJ's drop, the line cutter). Until now the HUD showed one
  incident's banner at a time with its steps, and a status box that said it again with the keys; with Karen, Carl and a cramp
  at once it now shows three. Each sticker is a little askew, with an exclamation mark at its corner (yellow; red and pulsing
  for one that presses: a rescue, a clean-up, a fuse nearly burnt) and, when the incident is timed, a fuse under it. A sticker
  dealt with peels off.
- **Its card, only when asked**: the mouse over a sticker (or the keyboard's focus, or a tap, which keeps it until the next tap)
  shows a name and one line under the row: KAREN · "Find Karen and calm her down"; CANNONBALL CARL · "Stop him before he jumps";
  EVERYBODY OUT · "Get the skimmer", then "Skim it out", "Bin it", "Hang up the skimmer", "Chlorine the water". The line
  follows the job and never names a key (`stickers-check.mjs` reads every card of 28 bot-played shifts for one).
- **The sting** (the moment an incident begins) is its sticker and its name; one short line under them the first time a player
  meets it, the same as the card's (`sticker` and `line` on a sting, moments.mjs). No "Select · Send to locker", no lesson
  paragraph, no steps.
- **Gone**: the incident banner (`#closure`) with its steps, the status box at the bottom left (`#pool-status-box`: "Karen is
  complaining. Everyone is annoyed. · Run to Karen · then hold E"), the lane buttons' modes and counts. The selected guest's
  chip says who they are and how they feel, not what to press. What to do next is in the world, as before: the alert's marker
  or arrow, the prompt over the coach, the guests' tags.
- **The 25 stickers** are GPT Image 2.5 on fal (`openai/gpt-image-2.5/flare/edit`, quality high, transparent), made by
  `tools/hud/stickers.mjs`: each character's sticker is drawn from the game's own model (its head and shoulders and whole
  figure rendered from the GLB, `tools/hud/ref/`), with the HUD's coin as the finish to match, so Karen is Karen, with no
  mouth, her sunglasses in her hair and her bag; the incidents with no character are an object with the same eyes (the bulb,
  the poo, the duck on yellow water, the wave, the ship's bell, the trophy, the puddle, the cloud, the cone). Trimmed and made
  192 px WebP in `dist/assets/hud/stickers/` (406 kB in all), fetched when the game is up so the first sting has its picture; an
  incident's emoji stands in if a file is missing. A new incident needs its sticker (`STICKERS` in both files) and its words
  (`WORDS`, and `STING_LINES` for its sting) in incident-cards.mjs: the check fails without them.
- **The pictures for the tags over the guests** (`dist/assets/hud/pictures.webp`, 8 × 6 cells of 96 px, the order in `ORDER`)
  are made by `tools/hud/pictures.mjs`: what each guest wants, one bold shape each, drawn several to a picture (the game's
  characters from their stickers, as heads) so that they read at 34 px, and alike on every computer.

Checked by `stickers-check.mjs` (headless) and played in Chromium at the Community Pool, the Lazy River, the Rooftop Pool, the
Wave Pool, the Kids Pool, the Mountain Hot Springs and the Jumping Pool (pictures looked at: the glow with a guest selected and
under the mouse, the sting, three stickers at once, a card under the mouse, the chips), and from START through the doors into
the guided first shift. Not judged here: how subtle the glow reads on the creator's screens, which is theirs to say (its
strength is two numbers in scene.mjs's `sync`).

### The day's screen (5 December 2026)

The screen before each shift showed the week's bar and pace, the seven days, the pass mark, the gear, the build, a new pool's card, Marina's wishes and three doors to choose from; the creator: "way too overwhelming… I just need to know the objective, and start. That's it." It is now one small card (`#week-dialog`, `.day-modal`; `showDoor` and `openPicker` in `dist/week-ui.mjs`):

- the pool's picture (`assets/menu/pools/<pool>.webp`, drifting slowly; none when it does not load) with the week and day, NEW POOL on a first visit, and the pool's name;
- TODAY'S GOAL: the points to pass, large;
- one line only when there is something to know: a first visit's one action (`POOL_INTROS`), "Lesson n of 3", the overtime, or the day's rule when it is not a regular day;
- Start, the Date Fund as a thin bar with its figures, and Back to the menu. An endless week's conditions still show when they are open.

Marina's wishes are not listed before the shift (they still pay, and the results show them), nor the gear, the build and the days. **The doors are off for now** (`PICK_A_DOOR` in `dist/week.mjs`, false): the screen offers the day's own door alone (`dayDoors`' first: a regular day or a mild rule), and the results no longer list tomorrow's doors. `dayDoors`, the swaps and the mystery gig are as they were for when the choice comes back, and `fun-check.mjs` still pins them. So for now a week is its six pools in order. `tools/fun-report.mjs`'s bots still pick doors, so its numbers describe the game with doors.

Verified: the suite; the screen opened in headless Chromium (software drawing) at 1280×800 and 420×800 for a pool, a lesson and a long pool name. Not played on the creator's machines.

### The fun plan, built (14 November 2026)

The creator: "analyze the game and propose a plan to make it addictive fun… a gem of an experience, repeatable loop,
unexpectable, every run feels fresh and rewarding", then, on the plan (`docs/fun-plan.md`): "ok implement all 8! and for the 5
decisions go with the recommended". What the plan found: the toy was strong and the run around it flat. Two runs differed in what
happened to the player, not in who the player became (twelve perks that were flat bonuses, no build); only Saturday night decided
anything; a lost run restarted at its dullest; after week 1 nothing was new. What was built, step by step:

- **1. The fun report** (`tools/fun-report.mjs`): the coach bots play whole runs (an expert who stops trouble and answers tips, a
  steady one without the tips, a novice who only cleans up) taking doors and perks, and it prints what the loop's numbers do: the
  stars, how long the coach's body has nothing to do, how many things want him at once, the day a week is decided, where runs
  end, how alike two runs are. `node tools/fun-report.mjs --runs 8 --weeks 5`. **Run it before and after anything that touches
  the loop's numbers.** The bots are quicker and calmer than a person: read them against each other.
- **2. Stakes in every shift** (week.mjs):
  - **The third star pays most**: $15 to pass, $15 for each of the first two stars, $25 for the third (`PAY`; until now every star
    paid $15), and the results say how close the next star was (*120 short of ★★★*).
  - **Overtime**: short by a fifth or less on Saturday night (`OVERTIME_SHARE`), Marina waits for one last shift: Saturday's pool
    again with a draw of its own, at the top of the week's levels, paying double. Pass it into a full fund and the date is on;
    else the run is over. Once a run.
  - **The surplus counts**: half of what is over the goal starts next week's fund (`CARRY_SHARE`), up to the deluxe line: a week
    that ends at one and a half times its goal (`DELUXE`) is a **deluxe date** 💎 (gold in the album) and Marina has a gift on
    Monday (three perks, one to take, for nothing). (Esc goes back to the menu and keeps the gift for the next START; only *No, thanks* leaves it: until 24 December 2026 one press of
    Esc threw it away.)
  - **A veteran's Monday**: from the third run (`VETERAN_RUNS`), no gentle minute: Monday is a real shift, with doors from the
    first day and a perk on the house before it. (It was two levels up as well until 16 November 2026, which the creator found
    too much; and since then any coach who has lost a run skips the gentle minute and has doors from Monday, `week.returning`.)
  - **Making it up** (sim.mjs): a streak of three or more that breaks leaves 12 seconds; the next points earned count double, and
    the next good thing gives half the streak back (`make-up`, `made-up`).
- **3. The shift as a song** (sim.mjs, chaos.mjs; `config.fun`, `FUN`): **the last call**, the last 25 seconds, when everything
  earned counts half as much again (the clock beats in gold; the number that floats up is the number earned: every `sim.score +=`
  goes through one setter); a director that starts nothing new while three things want the coach (`pressure()`: incidents, a
  rescue, a cleanup, a queasy swimmer, wet spots piling up; one more for each coach more), takes a breath of 8 seconds after
  trouble ends, and from level 6 fills a calm of 10 seconds for the coach's body by bringing the plan's next incident forward, or
  having a swimmer ask for a tip. The star targets of every shift played by these rules are a tenth higher (`FUN_SCALE`).
  **A shift recorded before has no `config.fun` and replays as it was.**
- **4. Perks become a build**: 31 perks (`PERKS`), the 19 new ones each bending a rule, most with a catch: *Showboat* (the streak
  climbs twice as fast, no making it up), *Red carpet* (twice the VIPs, worth double, half the patience), *Roller skates* (30%
  faster on the hot springs' ice, everywhere), *Karen's manager*, *Dog walker* and *Carl's fan club* (that incident every shift, and
  it tips), *Hero's bonus*, *Open house* and *Members only* (the crowd), *High roller* (three stars pay double, under two nothing),
  *Double or nothing*, *Piggy bank*, *Last orders*, *Cool head*, *Second wind*, *Encore*, *Tipster*, *Mop on wheels*, *Marco's
  autograph*. **A pick, not a shop**: on the results of every shift passed, three to pick from and one to take; two cost what
  they cost out of the Date Fund (one money, the creator's), one with a catch is free; three others for $10. **Six slots**, a
  seventh takes the place of one, and **the build lasts the run** (a lost run keeps none).
- **5. The day's doors**: before each shift, two or three doors, each **a pool, a day rule and what it pays** (`dayDoors`). The
  first is the day's own pool; the second a pool from later in the week, and taking it swaps the two days, so a week is still six
  different pools, never two days running (the creator's rule); some days a third, a mystery. 17 day rules (`RULES`), each only a
  setting of what the game has: Heatwave, VIP night, Coach party, Wet floor day, Marco's fan day, Free entry day, Heavy legs,
  Power saver, Dog show, Double date, Quiet day, and behind challenges Health inspector, Golden day, Full moon, Half day, Carl's
  birthday, Complaints day. A door under the mouse shows its own pass mark and wishes. One door when there is no choice to make
  (a first run's first two shifts, the finale, a lesson, the overtime).
- **6. Surprise**: **golden guests** (about one shift in ten, a gold tag: sent home happy they pay a star's worth);
  **crossovers** (`CROSSOVERS`, `sim.find`): a loose dog that comes near Karen sees her off, Karen in a power cut carries half as
  far again, an influencer filming when the cannonball lands makes it go viral (+150), a VIP on the massage table; about one
  shift in six is planned so two such incidents are on the deck together (`pairUp`); and **the scrapbook** in the coach's locker,
  every day rule played, perk taken and crossover seen, with what is still to find left blank.
- **7. What lasts**: eleven **coach's challenges** (`CHALLENGES`: serve 25 VIPs, mop 20 wet spots, ten three-star shifts…),
  counted over every run, so a lost run still moves them; each one done adds perks and day rules to the decks for good, said on
  the results. After the story's ending, **an endless week's conditions**, taken on before Monday (`HEAT_RULES`: short tempers,
  double trouble, a packed house; a tenth more pay each, and two make a gold date). **Not built: the Daily Shift**, which waits
  for the Steam work (the creator's choice among the five).
- **8. The reward's feel**: a week's results sit beside the score, with the next day's doors under the fund; the pick has a
  window of its own (below); the shop's window is gone; a pool's intro cinematic plays the first time the pool comes in a run, not
  before every shift.

#### The reward's window

The creator (2 January 2027): "make the text bigger when we finish a run and have to choose between three different rewards.
That should be the biggest text size… the main and big thing because people are struggling to read." The pick was three small
cards squeezed into the results (a 10 px title, what each perk does at 10.5 px). Now the results stay short and their main
button says **Choose your reward →**, which opens a full window over them (`dist/reward-ui.mjs`; `week-ui.mjs` decides what each
press does, `week.mjs` the rules, unchanged):

- the title, then three big cards: the icon, the name, what it does, and the price on a pill (**FREE** in green; what it takes
  from the Date Fund otherwise; one the fund cannot pay is greyed and says *$20 more*). A perk with a catch says **With a catch**
  and has the sentence that is the catch in another colour (`down` in `PERKS`). At 1600x900 the names are 56 px and the lines 40 (four lines at most);
  at 1280x720, 45 and 32; at 1024x600, 36 and 26. On a window squarer than 16:9 (a Mac's, an iPad's) the cards are taller and their words grow
  with them, five lines at most: 56 and 40 at 1440x900, 51 and 36 at 1180x820. On a phone the cards stand one under the other;
- a slim line under them: the Date Fund, the build so far, **Three others** and **No thanks**;
- nothing is chosen when it opens; keys: 1, 2, 3, the arrows (or Tab) and Enter; **Esc** goes back to the results, where the pick waits. A press in the first third of a
  second is ignored (the end of the last screen's double click);
- a card taken jumps and is stamped, the others fade, and the next day's screen follows: two clicks, as before;
- **the build full**: *Which one makes room?*, the new one big, the six beside it; *Keep my build*;
- **a gift** (a veteran's Monday, Marina's after a deluxe date) is the same window; Esc keeps it for the next START;
- **a pick left behind** (Back to the menu, or the game closed) is not lost: the next START offers it first;
- with Reduce motion nothing jumps. The results' own small print is 14 px or more on a window of 901x700 and up.

`reward-check.mjs` presses it all through (taken and paid once, three others, no thanks, the full build, Esc, a reload, the
gift).

**The goals were raised** (`GOAL_SHARE`; and brought part of the way down again two days later, to $260, $470, $650, $860, $990:
"Every pool from the first run", below): a run now earns more as it goes, so the bots ended every week of the old goals at two
to three times the goal by Wednesday. They were set to $270, $590, $860, $1,110, $1,290, where they were $240, $420, $520, $620, $690: week 1 is still the
learner's week, and from week 3 a week asks about what three stars in every shift and both wishes pay on regular days, so a
build and a risky door are how a date is made.

**What the bots measured** (`tools/fun-report.mjs`, 8 runs of 5 weeks each, before and after; the bots take the best-paid door
they dare and a perk a shift):

| | Expert before | after | Steady before | after | Novice before | after |
| --- | --- | --- | --- | --- | --- | --- |
| Stars a shift | 2.66 | 2.85 | 2.60 | 2.82 | 1.83 | 2.10 |
| Weeks won | 40 of 40 | 40 of 40 | 40 of 40 | 40 of 40 | 27 of 34 | 34 of 37 |
| A week ends at (times its goal) | 1.76 | 1.95 | 1.74 | 1.92 | 1.30 | 1.35 |
| The date decided on Friday or Saturday | 15% | 5% | 20% | 8% | 65% | 57% |
| A deluxe date (reached on Friday or Saturday, mostly) | none | 90% | none | 90% | none | 30% |
| The coach's body with nothing to do | 52% | 39% | 66% | 53% | 94% | 93% |
| ...from level 6 | 49% | 34% | 64% | 50% | 94% | 93% |
| Two runs share (pools, day rules, perks) | 100% | 25% | 100% | 34% | 87% | 33% |

(Before: the game of 13 November, the bots taking a regular day and no perk, as its shop was not theirs to use. The novice only
cleans up what cannot be ignored and its body is idle by design; it is the nearest of the three to a person in what it earns.)

Read plainly: runs are no longer alike (two runs shared everything, now a quarter to a third); the coach's body has less dead
time; each bot ends a week about as far over its goal as it did, by design of the new goals. **The date itself is not decided
later for the two better bots** (still Wednesday to Friday): what keeps them playing to Saturday is the deluxe date, which they
reach on Friday or Saturday in nine weeks of ten. The plan's targets of an idle body 10 to 15% of the time and six weeks in ten
decided on Friday or Saturday are **not met for those bots**; the novice is at 57%. One more incident a shift was tried and
taken out again: it made the same incident come two shifts running too often for the creator's mix (`RECENT`).

**Not verified here**: how any of it feels to a person. The goals, what the perks pay and the deluxe line are tuned against bots
that play better than people, so the first thing to learn from the creator's play is whether week 2 and week 3 are too hard or
too easy; the numbers to turn are `GOAL_SHARE`, `DELUXE`, `OVERTIME_SHARE` and `FUN` in week.mjs. The perks, the day rules and
the crossovers are the creator's to rank, reorder or cut, like `INCIDENT_ORDER`. Checked by `fun-check.mjs` (every rule above,
a built shift played the same twice, a bot through a week of doors and picks) and played in Chromium from START through a
veteran's gift, the doors, a shift to its last call, the results with a pick taken, and on to the next day's doors (pictures
looked at; no errors).

### Every pool from the first run, and a calmer deck for one coach (16 November 2026)

The creator, after playing the fun plan alone: "The game feels too repetitive. I'm always seeing the kids' club or the community
pool. It's too overwhelming sometimes: too many swimmers, too many kids for a single player. I need more novelty on the maps. If
I want to do a quick session right now, I just click Start Game, and I don't like to see the community pool all over and over…
We have lots, so let's not be too repetitive." Why it was so: the ladder gave a first run three pools (each twice a week) and
opened one more only with a date, every run's Monday was the Community Pool, and a run that was lost began there again; and a
level's crowd was the same for one coach as it was before the fun plan added doors that add guests, with a veteran's Monday two
levels up on top. What changed:

- **Every pool is in the weeks from the first run** (`LADDER_START = LADDER.length`). The ladder is the order a new player meets
  the pools in, no longer something dates open; a date opens no pool now (no *NEW POOL* banner or panel), and the first visit to
  each pool still has its card and its two-levels-easier shift (`POOL_INTROS`). Lower `LADDER_START` to bring the opening by
  dates back.
- **A week is a rotation** (`weekPools`, `save.recent`): the save keeps the pools in the order they were last played, and a new
  week takes the six played longest ago, a pool never played before any other (those in the ladder's order, the gentle ones
  first), on days in a random order. A new player: the Community Pool on Monday (the guided shift) with Splash Park, the Kids
  Pool, the Sunset Lagoon, the Aqua Disco and the Aquatic Centre; six others in week 2; every pool by the end of week 3. After
  that each pool comes about every second week. **A run that starts again starts somewhere else**: only a new player's very
  first Monday is fixed at the Community Pool, and two runs lost one after the other share no pool. A save from before: the
  pools it has seen count as played (in the ladder's order), so its next week is six it has not seen; **a week under way with a
  pool on two days has its days still to come drawn again** from the rotation (`normalizeWeekSave`; the days played stay).
- **One coach has three guests in four** (`SOLO_CROWD = 0.75`, `config.solo`): a shift built for the week has three quarters of
  its level's crowd, and its star targets come down with it (they scale with the crowd, as a pool's own crowd always did). A
  crew of two or three scales from the level's full crowd as before (`crewConfig` divides the solo share out first), so co-op
  is as it was. The gentle minute and the guided shifts keep the crowd they were tuned with; FREE PLAY has the same three in
  four. The **Kids Pool** has a crowd of 0.85 of a lane pool's on top (every kid has to be caught on the deck).
- **No more than a quarter of a shift's guests are VIPs** (`baseVips`: it was up to seven whatever the crowd).
- **Calmer doors**: the day's own pool is a regular day six times in ten (it was 45%), and when it has a day rule it is a mild
  one (`danger` 1 at most; it was 2). The spicier rules are behind the second and third doors, where they are a choice.
  Heatwave is a tenth more guests and patience 0.8 (it was 15% and 0.75), Free entry day a quarter more guests (a third).
- **A coach who has lost a run starts the next on a real shift** (`week.returning`, from the second run): no gentle minute, and
  doors from Monday. The veteran's perk on the house is still from the third run (`week.veteran`), **without the two levels
  up**, which are gone (`VETERAN_LEVELS`).
- **The goals came part of the way down** (`GOAL_SHARE`): $260, $470, $650, $860, $990, $1,130 (two days at $270, $590, $860,
  $1,110, $1,290; $240, $420, $520, $620, $690 before the fun plan). Those of 14 November asked from week 3 for three stars in
  every shift and both wishes, which is the bots' game, not a person's.
- **FREE PLAY** opens a pool once a run has worked at it (`save.seen`; it was the ladder's count), the Community Pool always,
  and dev mode still opens everything. The coach's locker says how many pools have been worked at; the menu's card too.

**What the bots measured** (`tools/fun-report.mjs --runs 6 --weeks 4 --lost 3`: a coach who has lost three runs, the creator's
case; before is the game of 14 November; `--lost` and the lines *pools* and *crowd* are new in the tool, and a bot's runs now
follow one another in one rotation, as a player's do):

| | Expert before | after | Steady before | after | Novice before | after |
| --- | --- | --- | --- | --- | --- | --- |
| Different pools in a run's first twelve shifts | 4 | 12 | 4 | 12 | 4 | 12 |
| Shifts at the Community Pool or the Kids Pool | 46% | 16% | 46% | 15% | 46% | 15% |
| Guests a shift | 27.4 | 19.1 | 28.1 | 20.0 | 22.5 | 15.6 |
| Guests a minute | 16.9 | 12.5 | 17.2 | 12.8 | 13.7 | 10.0 |
| Stars a shift | 2.82 | 2.80 | 2.74 | 2.78 | 2.12 | 2.29 |
| Weeks won | 24 of 24 | 24 of 24 | 24 of 24 | 24 of 24 | 24 of 24 | 24 of 24 |
| A week ends at (times its goal) | 2.13 | 2.46 | 1.98 | 2.32 | 1.39 | 1.67 |
| The date decided on Friday or Saturday | 0% | 0% | 4% | 0% | 54% | 38% |
| Two runs share (pools, day rules, perks) | 26% | 12% | 34% | 15% | 36% | 38% |

Read plainly: the pools are no longer the same four; a shift has about three guests where it had four (the crowd, the milder
doors and the lift taken off together); the stars are where they were, since the targets came down with the crowd. **The date
is in less doubt than it was**: with the lower goals even the novice ends a week at 1.7 times its goal (1.9 in week 1, 1.4 in
week 4), and decides it on Friday or Saturday in four weeks of ten. That is deliberate for now (the creator's word was
"overwhelming"), and it is the first thing to turn back up if weeks feel too safe: `GOAL_SHARE`. The novice bot could not play
the Rooftop Pool at all (it served no margaritas, there or in the game of 14 November, where it never reached it): a reactive
coach now hauls back and serves at the rooftop (check-bot.mjs), which is what its 94% of shifts passed is measured with.

**Not verified here**: how the calmer crowd feels to a person, on the creator's machines. Three in four is a number chosen from
what the creator said and measured with bots that are never flustered; `SOLO_CROWD` is the one to turn (0.65 is calmer still,
1 is the crowd as it was). The strange pools (the hot springs, the wave pool, the river, the ship, the rooftop, the jumping
pool) now come in a new player's second and third week, each with its card and an easier first shift, but nobody new has
played them that early. Checked by `progress-check.mjs` (the rotation over three weeks, six lost runs that never start at the
same pool, a week under way redrawn, older saves), `week-check.mjs` and `fun-check.mjs` (the crowd, the VIPs, a returning
coach's Monday, the doors), `onboarding-check.mjs` (the lessons keep their crowd) and `title-check.mjs` (free play), and played
in Chromium (software drawing): START on a save with three lost runs to Monday's doors and through a shift, and a new save
into the guided first shift.

### One fin station, by every pool's lower-left corner (18 November 2026)

The creator: "in some levels, the fin station is different than the others… a rack where I don't even see the fins. The fins
should always be on top of the station, like we have it on some other levels… We always can see the fins from a top-down view.
It's a similar station, and they're always in the same place… The fin station should be in the lower-left corner, really close
to the lower-left corner of the pool, if you are seeing it from the top-down perspective." Until then the Community Pool had its
own table with the fins lying on it, by the waiting line, and every dressed venue a rack of its own (an A-frame with a FIN RENTAL
board, the fins hanging on its side, small blocks from the camera), most of them by the pool's lower-right corner, Senior Aqua
Fit's along the far wall.

- **One station** (`dist/scene/fin-station.mjs`, `dist/assets/models/fin-station.glb`): the Community Pool's own fins rack, the
  low timber-topped navy table with a pair of fins lying in each of its three bays and a crate of pull-buoys (the Harbourside's
  Godot prop, `godot/assets/venue/props/fins_rack.glb`, read only), made small by `tools/venues/common/fin_station.py` (Blender:
  simplified to 6,000 triangles, one mesh per material class with the colours and the occlusion in the vertex colours, the pairs
  `Fins_1..3` their own nodes; 266 kB) and loaded behind the menu with the dog. A dressed venue lends it its own materials, so
  it takes the venue's light (since 26 December 2026 the station drawn is the shared things' own, `sharedStation`; this file
  stands in until the things are in). Until it has loaded, and with `?nomodels`, the classic table of boxes stands in, its three pairs
  lying on its top too (props.mjs `finRack`).
- **One place**: the camera looks across the pool from its −x side, so the screen's lower-left corner is the pool's −x, −z
  corner. Every pool that hands out fins has the station as far out from that corner as the Community Pool's has stood since 5
  November (2.9 m nearer the camera, 2.35 m to the left, lying along the lanes' ends): `FIN_CORNER`, `finCorner(pool)` in
  spatial.mjs. The Community Pool's is where it was (−8.2, −11.0); Splash Park, the Sunset Lagoon, the Grand Gala Arena and the
  Aquatic Centre (−11.4, −11.0), the Aqua Disco and Senior Aqua Fit (−9.8, −11.0), the Kids Pool (−8.2, −11.0), the Cruise Ship
  (−6.6, −11.0; its walkers go round it, `CRUISE.fins` in cruise-plan.mjs). The Lazy River and the Wave Pool hand out tubes from
  their rack and hut, already by that corner; nobody needs fins at the Mountain Hot Springs or the Jumping Pool (towels there),
  nor at the Rooftop Pool.
- **The dressed venues' own racks are cut out as they load** (dressed.mjs `cutBaked`, `BAKED_FIN_RACKS`): every triangle of the
  model wholly inside the old rack's box and above the floor collapses to nothing, its `Fins_1..3` nodes go; the model's file is
  as it was. Their decks' contact shadows (`floor_ao.webp`) were redone once by `tools/venues/common/fin_shadow.py`: the old
  rack's shade filled in from round it, the station's own laid where it stands (baked under it by `fin_station.py`); each venue's
  JSON says it was (`finStation`).
- **Splash Park's and the Sunset Lagoon's deck palm in that corner is gone** (−14.7, −9.6: `BAKED_CLEARANCE`, and from their
  plans): its crown, 5 m up and nearest the camera, hid the pool's lower-left corner and anything standing there. Its planter, its
  trunk and its fronds are cut; the lifeguard tower and the railing beside it stay. The Grand Gala Arena keeps its urn there.

Checked by `fin-station-check.mjs` (the model's budget and shape, the fins lying on top and seen from straight above over most of
each pair, the place in all nine pools by the corner, nothing in its way and the coach able to walk up to it, the decks' shadows
redone, the classic table till the model is in) and the eight dressed venues' checks (`fin-station-kit.mjs`: the shared station
at the plan's place, the model's own rack and pairs gone), and played in Chromium (software drawing, pictures looked at) in the
nine pools with the coach by the station. The guided fins lesson is the Community Pool's, whose rack did not move. **Not
verified**: how it looks on the creator's machines.

### Always something to do: the flow director (25 December 2026)

The creator, after playing with a friend: "there's always something to do… you're never finished until the time runs out… There's no
free time, but it's doable and achievable", for one, two and three players. Every shift of a week, of free play and of a crew is built
with `config.fun.flow` (week.mjs `FUN`). A lesson has no director, and a shift recorded before plays as it did (75 shifts of one coach and
30 of three played side by side in the old build and the new, the same to the bit; the two exceptions: the third lesson no longer waits
for the ring to be hung up, and the coach climbs out where he used to be stuck). `dist/flow.mjs` holds the director and its constants
(`FLOW`).

- **Twice a second it counts what wants a coach.** Too quiet (fewer jobs for a body than coaches, one more for a crew of three, for 2 s;
  1.5 s from level 6, 1 s from 12 and for a crew) and it starts one small job from a shuffled bag: the plan's next incident brought forward, the next guest (or one
  more, once the schedule has run out and there is room), a swimmer's tip, a wet spot behind somebody walking, the runner, a high ten, a
  nervous guest, or a pool's own (a margarita on the roof and the ship, a monkey at the springs, a line-cutter at the Jumping Pool).
  Never the same twice running while another can. Too much (3 jobs a coach, 4 from level 6, 5 from 12) and the arrivals wait, 8 s a
  shift at most. **More small jobs, never a flood of guests** (the creator, 16 November 2026: "too many swimmers").
- **How a system joins in**: `open(sim)` says how many things of its own want a coach's body now (none given: one while it is active),
  and `filler` (`weight`, `quick`, `can(sim)`, `start(sim)`) is what the director may start. Both run in the simulation: no list, no
  string, and random numbers from a stream of their own.
- **To the last second.** Guests arrive until 12 s before the end (30 before), the first three 2 s apart. At the whistle a guest sent in
  and content goes home content; one still waiting after 6 s, or in trouble, costs.
- **A planned incident comes** (in 227 of 229 shifts; before, four in ten of a one-minute shift's): one kept waiting 10 s, or with under
  35 s left, no longer waits for the big moment or the breath after trouble, and the big moment waits for it. Below level 6 a coach alone
  never gets a second one on top, so there a long one can still push the last one out.
- **The Lazy River**, where every guest is a walk for the coach (a tube to each), has one incident fewer (`HANDS_FULL`) and nobody else
  comes while more than two guests a coach wait for a tube (`FLOW.unserved`): a slower player lost four guests in ten there, now one in
  six.
- **Wet spots**: with two a coach on the deck, or the deck full, no swimmer, wave or DJ's drop adds another (`wetEnough`): the rooftop and
  the ship had three or four at any moment, and a beginner passed half their shifts on the roof (all of them now).
- **A crew** has 1.35 times one coach's guests for two and 1.6 for three (it was 1.53 and 1.73; 1.25 and 1.5 on the Lazy River, which
  has its ten tubes), and its extra incidents are other kinds the pool can have (`config.spare`, `CREW_FLOW` in crew.mjs).
- **The coach climbs out anywhere along the edge**: when the place he swims to has no room to stand (a planter, a chair), he comes out a
  step along it (`EDGE_STEPS` in rescue.mjs), and with none for metres (under the Jumping Pool's boards, by the river's tunnel) pushing at
  the edge swims him along it to the nearest place (`alongEdge`). At Senior Aqua Fit a metre of the edge never let him out, at the
  Jumping Pool half of each end, and at the Lazy River no push at a bank ever did, only Space.
- **Stars** were measured again with a coach at a person's pace (`week.mjs FLOW_SCALE`, `crew.mjs CREW_FLOW.stars`; 2.5 on average):
  `node tools/flow-stars.mjs` (about three minutes) prints the factors, near 1.00 while they still hold. Measured again with the
  two new plant rooms (2 January 2027): the Aqua Disco's went from 1.56 to 1.49, since a leak there takes a coach's time, and Senior
  Aqua Fit's held. The Aquatic Centre's measured 4% higher, which is the test player's doing (it no longer dawdles at the PLANT ROOM
  door; recorded shifts there play back exactly as before), so its number stays.

Measured over all fifteen pools and three weeks with test players (`node tools/flow-report.mjs --crews 1,2,3 --bots person,casual`;
`person` thinks 0.8 s before a job and takes 1.2 s to send a guest, `casual` 1.8 s and 2.2 s with one guest in seven sent wrong). They
know the game; a person does not, so read the numbers against each other:

| | nothing to do | longest gap | kinds of job a shift | guests lost | stars | shifts passed |
| --- | --- | --- | --- | --- | --- | --- |
| one coach, before (`person`) | 31% | 19 s | 5 | 26% | | |
| one coach (`person`) | 11% | 4 s | 10 | 4% | 2.49 | 100% |
| one coach (`casual`) | 8% | 4 s | 10 | 5% | 2.21 | 100% |
| two, before (`person`) | 25% | 15 s | | 29% | 2.44 | |
| two (`person`) | 3% | 2 s | 13 | 7% | 2.53 | 100% |
| two (`casual`) | 2% | 2 s | 13 | 9% | 2.04 | 99% |
| three, before (`person`) | 24% | 14 s | | 28% | 2.69 | |
| three (`person`) | 1% | 1 s | 13 | 10% | 2.47 | 100% |
| three (`casual`) | 1% | 1 s | 14 | 13% | 2.11 | 100% |

(The numbers without "before" are of 2 January 2027, with things put down and thrown about the deck ("Drop it, throw it"): nothing has to be
carried back, which gives a coach alone a second or two more with nothing to do, and the test players' guests fall over what they leave
lying, so the targets were measured again and are lower in thirteen of the fifteen pools, most of all at Sharkfin Beach, Senior Aqua Fit, the Jumping
Pool and Splash Park. Somebody who takes care where they throw gets more stars than these players do: look again once people have played.)

A third test player, `beginner` (3 s to see a job, one guest in four sent wrong), passes 91% of one coach's shifts at 1.5 stars. In whole
runs (`tools/fun-report.mjs --bots person,casual,beginner`) all three make every date of the season, most of them by Wednesday or
Thursday: **the week's goals were left as the creator set them** on 16 November 2026, and are theirs to raise once people have played.
`flow-check.mjs` holds the limits. Before it went live four independent testers went through it (the first evening of a new player, crews of
two and three, all fifteen pools in the real page, the code), and what they found is in it. **Not verified**: how any of it feels to a
person, on a real graphics card, or over Steam; the new sounds were not listened to.

### Arrange the deck: drag any station (2 January 2027)

The creator: "If I want to bring the broom closer, I can just grab it and bring it closer. And same for every station… Same as
Overcooked." In every pool, at any moment of a shift (a closed pool too: that is when the chlorine or the net is wanted nearer),
the fin station, chlorine, eye care, mop, skimmer, bin, life rings, fishing net, dog treats, torch and medical kit can be picked
up with the mouse and set down somewhere else. There is no menu, mode or pause.

- **The hand** (`dist/scene/station-drag.mjs`): press a station and drag it (24 px at once, or 10 px after 0.15 s, so a hurried
  click on a ring is still a click), or hold it 0.2 s. It lifts, wobbles and follows the pointer; its footprint on the floor is
  green where it will land and red where it cannot (let go up to 3 m from a free spot, it lands there). On the rolling cruise ship
  the pointer is read on the leaning deck (`floorUnder` in `scene.mjs`, for a throw too). A lane or a diving board in front of a
  station is looked past (the Jumping Pool's mop stands behind the HIGH board), a guest is not; a short click is still the
  lane's. Let go: a thump and a puff. Nowhere to stand: it slides home. Esc or the right button puts it back. In the Coach Cam,
  hold the button on it, look where it goes (12 m at most) and let go.
- **Where it may stand** (`dist/layout.mjs`, pure): 0.7 m from other things, furniture and water; clear of doors, queue places,
  lane ends, docks, ladders, boards and evacuation spots. A station that is part of the building stays (the surf park's tube hut,
  the towel racks of the hot springs and the Jumping Pool). Moved boards turn to face the camera, and so do moved stations.
- **The shift** (`sim.moveStation`, `sim.resetStations`, inputs like any other, so replays and co-op follow): the plan the coach
  and guests walk by is rebuilt with the new furniture (`refurnished` in `spatial.mjs`; `setPlan` in `sim.mjs` is the only place
  the plan changes), and a walker slides round a moved thing. With nothing moved the plan is the venue's own object, so old
  recordings replay to the last bit.
- **The view** (`dist/scene/parts.mjs`): every station's builder records what it added (`inPart`), and `arrange` moves it
  rigidly. The pool is never rebuilt and nothing is made mid-shift. A new station must be built inside `inPart`.
- **Remembered** (`save.layouts`, by pool): week shifts and Free Play start arranged. Guided shifts start as drawn; co-op starts as
  drawn and shares moves live without keeping them. The pause menu's **Put the stations back** (shown once something moved)
  resets and forgets. Help has a line, and once in a save, after a walk of 8 m or more to a station, a card says *Too far? Drag a
  station closer.* (`dist/stations-app.mjs`).
- **Nobody is left inside a station.** When the plan changes (a shift starting with a saved arrangement, a move, Put the stations
  back), whoever stood on free deck and does not any more steps out to the nearest that is (`freeSpot`, the simulation's
  `stepOut`); a coach somehow inside one may walk out of it (`FUN.stepOut`).
- **Where somebody must stand stays free** (`usePlaces` in `layout.mjs`: the plant room's door and stairs, the massage tables, the
  selfie spots, the water's edge and the rest); `layout-check.mjs` sets every station down round each of them.
- **The next runner's lap** of a new arrangement is worked out in idle time (`prepareRunnerLap`), not in the frame the kid arrives.
- **A dressed model's own pieces go too** (2 January 2027: the Lazy River's tube rack stayed behind under nothing). Where a model
  bakes a part of a station into its furniture (the river's tube rack and TUBES sign, the treats' ice-cream cart, crates and tea
  trolley, the torches' pedestals, the ship's medicine cupboard), `takeBaked` (`dressed.mjs`) lifts those triangles out once as
  the venue loads and `ownBaked` (`parts.mjs`) puts them, with the venue's material, into the station's part.
- **A kid already running goes round a station** set down in the way, a little faster until back on their lap
  (`incidents/runner.mjs`).
- **The floor's painted shade** goes with a station (`dist/scene/floor-shade.mjs`: the dressed floors' shader is told where each
  one stood and stands).

Checks: `layout-check.mjs` (every pool: free places, whole shifts with things moved, replays, crews, co-op, the save) and
`layout-view-check.mjs` (every pool's scene: each station's parts move in one piece and nothing else does, and what is left
standing in its home box is on the check's named list of the venue's own furniture).

### The intro cinematic (every pool, 5 November 2026)

The creator: "a system that I can turn off later in a toggle for game cinematics as intro… a close-up of the coach always, and
then… one more one-shot of the environment cinematic, like with the camera moving at lower level, and then another one of the
coach with a nervous animation… like the minigames in Mario Party… very, very brief… for every venue". `dist/scene/intro-cinematic.mjs`
(the shots), `PoolWorld.startCinematic`, `updateCinematic`, `endCinematic` (scene.mjs) and `startCinematic` (app.mjs):

- **Before every shift's countdown, 4.9 s, three shots in real time in the venue as it is:**
  1. **The coach** (1.5 s, a 30° lens): a close-up of Coach Waters where he will walk in from (the walk-in's start, `planIntro`),
     the camera easing in on his face from in front of him; card: COACH WATERS · On duty.
  2. **The venue** (1.9 s, 46°): a low sweep round the pool's middle at about head height (1.45 to 1.9 m), kept inside the deck,
     starting from the side the game's camera looks from; the coaches step out of it; card: the venue's name and the shift.
  3. **Nervous** (1.5 s, 36°): the coach from low and close again: the Startle jolt, then the FreakOut, panic on his face (the
     rig's own clips and expressions, cued by the cinematic, not by the shift); card: HERE THEY COME…
- **Some venues have a beat of their own** (5 November 2026, the creator: "for the mountain hot springs… a close-up of the monkey…
  behind a rock… a second and a half… the Aqua Disco… the coach on the stage… the jumping pool… a crane shot… from low to high to
  see all of the [boards]… the rooftop pool… a close-up of the DJ and the bartender"): `VENUE_SHOTS`, between the sweep and the
  nervous coach, each framing a subject the venue's scene puts on the world (`world.cineSpots`; one the scene has not put there is
  left out, so a venue plays the common three):
  - **Mountain Hot Springs, the snow monkey** (1.5 s): one comes out from behind the boulder at the far side by the forest, the
    camera low by the rock, and sits looking about (MonkeyWalk, then MonkeyIdle; `cineMonkey` in scene/onsen-view.mjs, a monkey of
    its own, only while its shot runs); card: SNOW MONKEYS · They want the hot water too. 6.4 s in all.
  - **Aqua Disco, Valentina on her stage** (1.5 s), dancing the routine to the world's clock while the shift is held; card:
    VALENTINA · Tonight's routine. 6.4 s.
  - **Rooftop Pool, the DJ, then the bartender** (1.2 s each), the DJ playing to the world's clock; cards: THE DJ · Waiting for the
    drop, SKY BAR · Margaritas, three to a tray. 7.3 s.
  - **Jumping Pool, a crane** instead of the sweep (`CRANE`, 2.3 s, 40° widening to 56°): from 0.8 m on the near side, looking up
    at the right end's high boards, up to 13.5 m over the pool's near edge, tilting down until both diving stations, all six boards,
    are in view; card: the venue's name. 5.3 s.
  The coaches are in their own two shots only (`COACH_SHOTS`); every other shot is the venue's and its people's.
- **It opens from black** (6 November 2026, the creator: the first frames "almost like it glitches… from black towards the in-game
  cinematic… very smooth. And subtle"): the screen is black (`#cine-black`) while the venue's first frames draw (the first one warms
  every shader), the cinematic's clock held meanwhile (`hold`), then the picture eases in over 0.9 s
  (`cubic-bezier(0.4, 0, 0.2, 1)`) and the shots run from their start. No white flash on the first shot (it flashed at the very
  start before); the cuts keep theirs. A long frame never eats into a shot: the clock takes at most 1/20 s a frame. The overlay is
  `#intro-cine`: for a day it was `#cinematic`, the story's own dialog's id, so the Sunday dates and the credits found the overlay
  instead of their dialog; `cinematic-check.mjs` now holds every id in `index.html` to once.
- **And it ends in black** (6 November 2026, the creator: "add the fade to black at the end too"): its last half second
  (`FADE_OUT`) dips to black (`onCinematicDip`, the HERE THEY COME… card staying over it), the game's own view and the countdown
  come up under the black, and after three frames the black lifts off them over 0.7 s. A skip is still a plain cut.
- **The shift waits**: the simulation is held (the app ticks nothing) until it is over, then the countdown runs as before. Any key
  or click skips it (and does nothing else). Letterbox bars, a white flash at each cut, a name card sliding in for each shot, the
  HUD and the tags hidden; on the Cruise Ship the camera rides the deck as she rolls.
- **Settings > Intro cinematics** turns it off (`cinematics` in the settings, on by default). Never in co-op (the crew's machines
  start together), in the Coach Cam, in a replay, or with `?tune=nocine`.
- Render only: the simulation never sees it, so replays and co-op are as before.

Checked by `cinematic-check.mjs`: the three shots in order (and the venues' own: each subject put on the world by its scene, framed
close for a second and a half or less, the coach out of their shots; the crane from low to high), every camera in all 14 venues real, the coach's shots in front of him
and looking at his face, the sweep on the deck and low; the world's camera theirs while it runs and the overview's lens back after,
by itself or skipped; the jolt and the freak-out cued; the simulation held; the skip, the switch and where it never plays. Filmed in
Chromium with software drawing in all 14 venues (a frame of each shot of each), and the four venues' own beats again on 6 November. Not yet seen on the creator's machines; the Coach
Cam, co-op and replays go straight to the countdown.

**No confetti across the lens** (26 December 2026): the room is cleared of particles as a cinematic starts, and no paper within 4.5 m of its camera is drawn (`CLEAR_LENS`, `scene/effects.mjs`).

### Carl on the signs (6 November 2026)

The creator: "the slippery sign… the stickman… it's not good… a slippery man like falling off, but choose Carl as the model… if you
see other… stickman figurines replaced with actual characters, mostly Carl". Every painted stick figure in the dressed venues is now
**Cannonball Carl**, drawn by GPT Image 2.5 with renders of his own model (`dist/assets/carl.glb`) as the reference:

- **Mountain Hot Springs**, SLIPPERY! VERY.: Carl, a towel on his head, his feet gone from under him on the ice.
- **Aquatic Centre**, CAUTION · WET FLOOR, and **Cruise Ship**, CAUTION · WET DECK: Carl going over in a splash.
- **Cruise Ship**, MUSTER STATION B: Carl in a life jacket too small for him, thumbs up, seasick (once four little figures).
- **Senior Aqua Fit**, Today's Moves: the Flamingo, the Teapot and the Slow Wave as chalk sketches of Carl in the water.
- **Community Pool (the Harbourside)**: POOL RULES' six pictograms (Carl running, diving, bombing, eating a hot dog, showering,
  listening to the lifeguard, in the red or green rings), the NO RUNNING enamel sign, PLEASE SHOWER, and the club's faded 1974
  team photo (Carl kneeling in the middle with the cup, once grey silhouettes). These are the Godot test's textures too
  (`godot/assets/textures/props/`), so its venue has them as well.

The pictures are in `tools/venues/common/carl/` with `carl_art.py` (`paste_carl`), which the venues' `signs.py` and the Harbourside's
`props_dressing_textures.py` call where they used to draw a figure. The game's atlases (`atlas_signs.webp` of `onsen-club`, `aquatic`,
`cruise-club`, `senior-club`, `club`) were patched in place rather than rebuilt: each old sign found in its atlas by matching (scores
0.98 to 0.999), the new one pasted at the same pixels and size with the exporter's 4 px edge pad, so the models' UVs are unchanged and
a rebuild from the scripts gives the same signs. The changing rooms' MEN and WOMEN door figures stay pictograms on purpose. Checked by
eye in Chromium (the hot springs' board, both faces, in the game; every patched sign cropped from its atlas); not yet on the
creator's machines.

### Loose props: a deck that reacts (every pool, 5 November 2026)

The creator: "if I walk and hit them, they should move… and react to the hit. Also like the furniture… a pot, if I run, it falls
off. That doesn't affect the point system… all of the venues have physics and it's more alive". `dist/scene/loose.mjs`
(`LooseProps`, built with every venue in `PoolWorld.build`, updated at the end of each frame's `sync`, put back by
`resetActors` at every shift):

- **On screen only.** Nothing of it is the simulation's: the score, the replays and co-op's hashes never see a prop, and a prop
  never blocks anyone (the coach and the guests walk where the simulation says; the props are pushed out of their way).
- **Every venue has a kit of its own kind** (`VENUE_KITS`, 6 to 13 things): beach balls, kickboards, pool noodles, rubber ducks,
  garden chairs (moulded, with arms; in the dark rooms in the room's own colours, `CHAIRS`), potted plants, traffic cones, buckets (wooden ones at the Mountain Hot Springs), bottles (champagne green at the
  Gala, the Rooftop Pool and the Aqua Disco). Each is a few low-poly meshes made in code. They stand on free deck by the walls
  (`homeSpots`: a grid of the deck where two to five of eight directions a metre away are blocked, at least 2.2 m from every
  station, fixture, ring, door, place in the line and lane's way in, 2.4 m apart; seeded by the venue, so always the same places),
  balls and sliding things on the open stretches, pots and cones in the corners.
- **Three ways to move.** A **ball** kicked flies off faster than the foot (1 + its bounce), hops, rolls (turned about its middle as
  it goes), bounces off walls, furniture and the pool's edge, and in a plain rectangular pool (the Community Pool, Splash Park, the
  Lagoon, the Aquatic Centre, the Disco, the Kids Pool, Senior Aqua Fit, the Gala) may end up in the water and float there,
  bobbing. A **board, noodle, chair or duck** skids and turns (a glancing hit spins it) and soon stops. A **pot, cone, bucket or
  bottle** rocks at a nudge and **falls over at a run** (a closing speed of 4.2 m/s or more: the coach moves at 7.6, dashes at
  19, a guest walks at about 2), away from the hit, with a small lift so it lies on its side, and can then be shoved about; a
  hard knock from another prop topples it too.
- **The pushers** are every coach (a jump over a prop clears it) and every guest on foot, their speed read from where they were
  last frame. Props bump each other. Walls, furniture and the water's edge are `venue.isDeck`, the same test the coach walks by.
- **The Cruise Ship's** steamer chairs and beach balls (scene/cruise.mjs) are loose props too (`adopt`): the coach and the guests
  knock them about, and they still slide and roll with the roll, the slope's pull now the system's `tilt` (with the same
  static friction: a chair stays put until she leans far enough).
- **Cost**: a few dozen meshes per venue; a prop at rest costs nothing a frame.

Checked by `loose-check.mjs` (headless): a kit in every venue on free deck, apart, clear of the stations, the same places each
time; a ball kicked at a run rolls well away and stays on the deck or in the pool; a pot nudged at a walk only rocks and run into
falls over, lying on its side; a jump clears a kickboard and a run shoves it; a guest strolling into a cone does not topple it; a
new shift puts everything back; the cruise's chairs and balls joined and a ball rolls downhill as the ship leans; the simulation
never sees any of it. Filmed in Chromium with software drawing (the coach running through a ball, a pot and a steamer chair);
not yet seen on the creator's machines, and the dressed venues' own baked decorations are not loose (they are merged into the
venue's few meshes): a kit prop may stand by one.

### The influencer: filming in the middle of the deck

The creator, 5 November 2026, after the rooftop's selfie was fixed: "make this incident appear in other venues as well… like wave
venue, the aqua disco, the lazy river, the gala! they just stand there in the middle of deck and swimmers or coach can stumble… so
coach has to go and press E, like Karen same progress bar and then they leave!! … not always its random as well pool of incidents!"
(`dist/incidents/influencer.mjs`).

- **Where.** The **Wave Pool**, the **Aqua Disco**, the **Lazy River** and the **Grand Gala Arena**: each venue has three or four
  spots on its deck (`selfieSpots` in `dist/spatial.mjs`), picked from where the coach bots' guests walked most in three
  played shifts (a heat map of guests arriving, entering and climbing out), each open deck 0.6 m round and clear of the doors.
- **When.** Like the massage, a venue incident (`VENUE_INCIDENTS` in `dist/week.mjs`): the director draws it at random there, a fair
  mix with the others (about one shift in three with two incident slots, never every shift), never as the surprise and never
  anywhere else. The playtest panel's 🤳 Influencer starts it.
- **The warning.** A guest with a handle (@SplashQueen, @PoolBoi, @SelfieSam…) comes out of a door with a phone and walks to one of
  the spots (the sting: INFLUENCER ON THE DECK!, two shutter clicks). There they film themselves: one of the five guest models with
  the rooftop's **Selfie** clip and pink phone, flashing at each snap. Every 16 to 26 s they stroll to another spot for a better angle.
- **The failure.** Anyone who walks into them **trips** (0.6 m, middle to middle): a guest goes down as on a wet spot, once each,
  cross, −25; a coach on foot walking into them (faster than 0.8 m/s, closer than 0.5 m) goes down for 1.1 s, −15, and not again
  until he has stepped a metre away. Jumping over them is safe; standing still beside them is too.
- **The recovery.** A coach within 1.8 m **holds E**: Karen's wheel and times, **8 seconds alone, 5 with two coaches, 3 with
  three** (`dist/teamwork.mjs`), the coach planted with his palms out, talking them down (`coach.calming`, with `calmWho` saying
  whose: Karen's or the influencer's); while someone is on them they stop and listen. Full: they put the phone away (+90, +40 more if
  nobody tripped), sigh and leave by a door. Let go and the wheel drains.
- **Checks.** `influencer-check.mjs`: the four venues and their spots; the director (only there, about one shift in three, never a
  surprise); the sting, save and sound; at every venue a guest walking through trips once and it costs points, a coach walking in
  goes down and not again while he stands there, held E moves them on, they leave; let go and it drains; the clean bonus; a better
  angle when left alone; two and three coaches; seeded; the bot (`check-bot.mjs`) moves them on in whole shifts at all four venues;
  on screen the phone up while they pose. Seen in Chromium with software drawing at all four venues (the pictures and a clip of the
  coach tripping and moving one on were sent to the creator); not yet on the creator's machines.

### The runner and the asks on the deck (25 December 2026)

Two small jobs for every pool (docs/incidents.md has the numbers). **The runner** (`dist/incidents/runner.mjs`): a kid comes out of
a door and tears round the pool; get within about 3 m and blow the whistle (E) before they go flying and leave a wet spot; NO
RUNNING! stamps over the coach. From level 8 or with a crew, sometimes two playing tag (one tag with both names while they run
together). Two a shift at most (three for a crew), and one shift in four has none. **Asks** (`dist/incidents/asks.mjs`): a
happy guest on the way out wants a high ten (three in ten of them), a nervous one in the line a word (three in twenty). Neither counts
as one of the incidents a shift may run at once; both have a `filler` for the flow director and their own random streams. A kid on the
run is pointed out by the marker only while out of view (`away`). The sticker is drawn from the logo's own sign
(`tools/hud/runner-sticker.py`). `runner-check.mjs`, `asks-check.mjs`; the DEV menu has a line for each.

### The leak: the plant rooms (5 December 2026)

The creator's design: the pool leaks, its water visibly drops and every swimmer in it with it; a PLANT ROOM door; down stairs, in 3D,
to a plant room flooded by a leaking tank, played as a little 3D platformer ("think Super Mario 3D World"): the coach must not get
his shoes wet, swings across a stream on an overhead pipe (a real pendulum), takes the hammer and jumps from dry spot to dry spot
with it, and holds E at the tank; then back up the stairs and the water comes back (`dist/incidents/leak.mjs`,
`dist/leak-plan.mjs`, `dist/leak-rooms/`, `dist/scene/leak-view.mjs`). **Reordered and made bigger on 11 December 2026** after the creator played it
("it's kind of weird that we first go grab the hammer item and then we grab the pole… make bigger platforms so it's easier to
jump… increase the size of the overall room"): the pipe first, then the workbench and the hammer, then the platforms.

- **Three rooms** (2 January 2027, the creator: "let's work on 2 more on the indoor pools… the exact same, it's a leak, but… a
  different kind of arrangement. But it has to be the same mechanic"). One engine, each room's arrangement plain data
  (`dist/leak-rooms/<id>.mjs`, made into a plan by `makePlan`; a venue names its own with `leak.room` in `spatial.mjs`, and the
  simulation, the bots, the camera and the view ask `leakPlan(venue)`). In every room: the door, the stairs, the dry floor, the
  rules of the jumps, the pipe's pendulum, the hammer, the tank; always a pipe before the hammer and only platforms after it;
  hops of 1.7 m; no step skipped.

  | Room | The way from the dry floor | Pipes | Scripted / clumsy run |
  | --- | --- | --- | --- |
  | Aquatic Centre | pipe → workbench island → pallet → pallets → crate → tank's plinth (far right) | 1 | 22.8 / 32.7 s |
  | Aqua Disco | pallets → pipe → island with the workbench → pallets (right) → crate (back) → plinth (far left) | 1 | 21.9 / 30.6 s |
  | Senior Aqua Fit | pipe → island → pallets → a second pipe swung back to the left → pier with the workbench → pallets → crate → plinth (far right) | 2 | 26.1 / 34.8 s |

  In the two newer rooms the plan has `leans`: where a swing starts the camera slides along the pipe's way, so the landing is in
  the picture. A room's look is its dressing (`dist/scene/leak-rooms/<id>.mjs`; the hooks are written at the top of
  `leak-art.mjs`).
- **Where and when.** The pools with a plant room (their `leak` in `dist/spatial.mjs`), a venue incident like the massage
  (`VENUE_INCIDENTS` in `dist/week.mjs`, never in `INCIDENT_ORDER`), drawn at random among the others there. The playtest panel's
  💧 The leak starts it; in dev mode **`?leak`** starts it three seconds into any shift at one of these pools (FREE PLAY > Aqua
  Disco, say), so do the menu's three **DEV > Challenges > The Leak** lines (6 December 2026, "The Dev menu"), and with `?debug` **`__pool.leak()`** starts it at once (both through `triggerChaos`, an input: a recording replays it).
- **The warning.** The pool's water falls (55 s from full to dry, `LEAK_TUNING.clock`), the swimmers go down with it, the lane
  ropes too; the dressed hall's basin is lined with pale dry tiles while the water is down (a dark line where it stood), so the
  band it has left shows from above. The sticker 💧 (LEAK) carries the water left as its gauge; the sting THE POOL IS LEAKING!; the
  door's floor glows and its lamp blinks; the loud alert points at the door. The drain gurgles on the deck.
- **The door.** Past the deck's edge in the venue's far wall (the deck is as it was; at the Aquatic Centre in the timing wall
  between the pace clock and the WOMEN door, at the Aqua Disco and Senior Aqua Fit in a bay of the back wall). Walked
  into while the pool leaks, the coach comes out on the landing at the top of the plant room's stairs; walked into again from the
  landing, he is back on the deck. The hammer stays downstairs. The stick that took him through one door points into the other
  too (both are to the left on screen), so a door takes him only once that stick has let go (`upHeld`, `downHeld`): held, he
  stays where he came out.
- **The plant room** (the Aquatic Centre's, the first). A 17 × 16 m room (since 11 December 2026; it was 14 × 12) far from
  every deck in the simulation's world (`LEAK_BASE`). The way, in order: (1) the stairs (twelve steps of 0.2 m) down to the dry
  floor; (2) **the overhead pipe** (2.8 m up) over the first stream, 3.6 m wide, too wide for any jump: a running
  jump from the dry floor catches it; (3) the swing drops him on **the workbench island** (5.6 × 3 m), the workbench at
  its far end with the hammer; (4–6) with the hammer held overhead, **a chain of big platforms** across the flood (a
  pallet, a double pallet, a crate, each 2 × 2 m or more, every one a few pallets side by side in the view), every hop 1.7 to 1.8 m,
  about 60% of the running jump, and no hop can be skipped; (7) **the tank's plinth** (4 × 4.4 m), hold E at the crack.
  The coach is slower down here (4.5 m/s, a jump of about 2.85 m on the flat, `BELOW`, a little more control in the air than at
  first), so a jump is a choice. **Water underfoot** is the wet spot's slip (1.3 s down) and a scramble back to the last dry spot
  he stood on, the hammer still in his hands. **The pipe** is a pendulum in the simulation (`swingStep`: angle, angular speed,
  gravity; pushing left or right with the swing adds energy, against it takes it away, one way all the time builds nothing); a
  jump lets go with the swing's speed. It forgives: a grab 0.75 m either side of the pipe, and with the stick held the way he
  flies, any let-go from a modest swing on the way over lands on the island and none overshoots it, one on the way back lands on
  the dry floor where he started; let go at once, he lands in the water and scrambles back to the dry floor.
- **The fix.** The hammer from the workbench (E; a carried item with its Meshy model, `carry-hammer`), then **hold E** at the crack:
  Karen's wheel and times, 8 s alone, 5 for two, 3 for three (`dist/teamwork.mjs`; a hammer on the bench for each coach of a crew),
  the coach playing his **Hammer** clip with the hammer in his right hand, a clang at each of the clip's impacts. Fixed before the
  pool is dry: +210 (`reward` + `dry`) and the stamp LEAK FIXED!; the spray stops, the flood drains away in 3.5 s, the water comes
  back up over 6 s (the swimmers swim on at half), a toast "🔧 Leak fixed!".
- **The failure.** Dry: −150, the streak breaks, THE POOL IS EMPTY!; the swimmers stand on its floor, going nowhere (no laps, so no
  points), crosser by the second (−1 happiness a second; one who runs out storms off); no new cramp starts once the water is under 60%
  (`startCramp`, rescue.mjs). The fix still has to be made for the water to
  come back (then it pays +40). The shift goes on meanwhile: guests keep arriving.
- **The camera** (`followBelow` in `dist/scene.mjs`, its sum `belowRig` in `dist/leak-plan.mjs`): a platformer's, close behind the
  coach and above him, looking down the way the deck's camera looks (screen up is +x, so the controls mean the same: it is never
  turned, only the coach beyond the camera's clamp at the right wall turns it, 11.7 degrees at the most, less than before),
  easing after him, its height following the floor more slowly than his jumps. **Near the left wall (the door, the stairs, the dry
  floor) it stands to his right**, a smooth sidestep along z of 1.6 m with no turn, so the coach on the landing is in the left third
  of the picture and the pipe, the island and the tank are ahead of him (24 December 2026: from the door the first view was an empty
  navy left half, the camera standing outside the room's open side and above its walls). The shell round the room is closed: the floor and the side
  walls run back to `SHELL.nearX` (9 m behind the open side), a back wall behind the camera, and the walls go on dark up to 12 m
  (the camera on the landing stands above their 6.4 m and looks over them), so a picture's edge is the floor, a wall or dark wall,
  never the void. `leak-camera-check.mjs` sweeps each room: the camera at over 7,000 places (every reachable spot on the plan standing,
  mid-jump and on the pipe, at rest and running every way, in four window shapes), 96 rays along each picture's edge marched
  through the shell: 596k of 3.2M saw the void before, none now (`--before` reruns the old camera and shell). While a coach is
  down here the swimmers' and visitors' tags on the deck are not drawn (`updateBubbles`: this machine's coach, so in a crew it
  follows where that coach is); the leak's own pointer and wheel stay. The Coach Cam works down there too. Back on the deck the
  overview's lens returns.
- **The look.** The room's concrete, stairs, pipes and lamps are merged meshes in batches of their own, hidden unless a coach is
  down there; the asset agent's models (`dist/assets/leak/*.glb`, loaded with the venue in `VENUE_LOADS`) are fitted to the plan's
  boxes, each with a code-built stand-in; the wall and floor pictures are freed with the venue. No light of its own: the venue's sun,
  fill and sky light reach it; its lamps are glowing shapes. The streams and the tank's spray are shaders (nothing made in a frame).
  The deck's door is the `door.glb` model (PLANT ROOM on its plate). The walls stand a band beyond where the coach can go, and the
  band is full of machinery (intact tanks, boilers, pumps, barrels standing in the flood, crates and pallets, valves on pipe runs
  with brackets and elbows, cables, a gauge panel), one instanced mesh per model part, behind a yellow railing along the plan's
  walls: view only, out of reach and out of the camera's way. The leaking tank towers over the coach (4.2 m), its spray arcs out to a
  splash in the flood beside the plinth and its water runs off the plinth. **The flood is drawn its own way**, in `floodDress`
  (26 December 2026: the pools' fine ripples read as wet gravel down there): deep teal, broad soft swells with a lit crescent on
  each, a few lines of the caustics' web, a ragged rim of foam round whatever stands in it with a ripple leaving it, the lamps in long
  streaks, rings and foam where the jet lands. Every picture in it is read soft (`textureLod`): nothing fine. A new thing standing
  in the flood joins `buildFlood`'s boxes or drums, or it has no rim. The pool's drop reads from the overview: white tiles with dark
  grout under the water, a dark wet band just above the falling water, a dark line where it stood, the drain's whirlpool turning on
  the surface while it empties, and no sheet of water once it is dry.
- **A pipe's hangers thin away close to the camera** (2 January 2027): in Senior Aqua Fit's room the first pipe's far rod hung a metre
  before the camera and crossed the coach as he lined up the second swing. The uprights (`KIND.hanger` in `dist/scene/leak-light.mjs`)
  are whole from 2.7 m away and gone at 1.9, in every room, worked out in the vertex shader.
- **What is on the screen down there** (2 January 2027): the hammer's marker, then the tank's, and nothing that belongs to the deck:
  no pointer to a mop a pool's depth away (`loudestAlert` in `dist/coach.mjs`) and none of the deck's chips (the mop, the chlorine,
  the fins). The leak and a wet spot are marked with the splash; they had worn the eye drops' bottle.
- **Sounds.** `leak-spray` (a loop down there), `pool-drain` (a loop on the deck while it leaks), `hammer-hit`, `pool-refill`
  (ElevenLabs, `tools/sfx/sounds.mjs`), each with a synthesised stand-in.
- **The bots.** `check-bot.mjs` `leak$`: a scripted way through the room with the real input only (movement, jump, E): a run-up
  and a jump for the pipe, the swing pumped with it, the hammer, the platforms one by one from the spot it stands on to the next;
  bounded, it climbs back up after 90 s down there. A proactive bot goes at once, a reactive one once the pool is dry.
  `leakClumsy` (a check's) makes it fall short twice and let go of the swing once at once. **The clock** (11 December 2026): the
  scripted run fixes it 22.8 s after the leak starts (3.8 s of that on the deck, 8 s holding E), the clumsy one (three falls in the
  water) 32.7 s; the 55 s stays.
- **Numbers** (the coach bots, six seeds a row, an Aquatic Centre shift with the leak forced in or left out): the expert fixes it
  every time and scores 4,234 against 3,903 (easy), 6,517 against 6,108 (hard), stars 3.00 and 2.83 against 2.67; the novice, going
  only once it is dry, loses about 150 (stars 1.33 against 1.50 on hard). The star targets are left as they were. The fun report's
  numbers before and after are in the work's report.
- **Checks** (every one over all three rooms). `leak-check.mjs`: the plans (a bigger room; every hop 50 to 72% of the coach's real running jump, no hop skipped,
  every landing at least 2 m; the hammer only over a pipe), the pendulum (energy kept without a push, grown
  with it, lost against it; let go at once: the water; on the way over: the island; on the way back: the dry floor), a slip and the
  scramble back with the hammer kept, the doors not bouncing him back while the stick is held, a scripted run that takes the pipe
  before the hammer and fixes it in time and a clumsy one that still does, a pool run dry and fixed late, a recorded run replayed to the same hash, those three
  pools alone, two coaches hammering faster, its wiring. `net-check.mjs` plays crews' shifts at the Aquatic Centre and Senior Aqua Fit with the leak,
  the host's coach running and jumping about the plant room, every guest's shift the host's to the last tick. Seen in Chromium with
  software drawing (the pool going down, the door, the stairs, the room, the swing, the hammering, the water back; the reordered,
  bigger room again on 11 December 2026: the dry floor facing the pipe, the swing, the island, the hammer on the platforms, the
  hammering); not yet on the creator's machines. Its look and its cost since the art pass: [The new look](#the-new-look-26-december-2026).

#### The Aqua Disco's plant room: the machine room under the dance floor (2 January 2027)

The same challenge, engine and rules in a room of the nightclub's own (`dist/scene/leak-rooms/disco.mjs`, with
`disco-shell.mjs`, `disco-glow.mjs`, `disco-signs.mjs` and `disco-door.mjs`; its way is `dist/leak-rooms/disco.mjs`; target
paintings `docs/art/targets/leak-disco-*.webp`). Buttoned violet velvet over a dado of mirror tile, gold rails, cornices and
columns, neon, gold sconces, black marble with gold veins edged in little lit squares (the next two steps of the way brightest), a
dance floor under the flood whose squares glow through it, long neon streaks on the water, and a mirror ball whose specks wander
over everything. Three things to find: a duck in sunglasses, a boiler gauge that reads SLOW · GROOVY · TOO GROOVY and a padlocked
fuse box labelled BASS (and sequinned costumes drying, and a crate of spare mirror balls). On the deck its PLANT ROOM door stands
in the back wall, violet with a porthole in a stepped gold surround with running bulbs while the pool leaks; the two cocktail
tables move to its sides, the banquette between them goes and SYNCHRO NIGHT moves a bay along (`makeRoom` in `disco-door.mjs`).
It reuses the club's quilt, mirror tile and black marble pictures; its signs are painted on one canvas. Hooks it uses (all
optional): `door.leaf`, `door.upper`, `door.lampAt`, `door.halo: null`, and `flood.glsl` (a room's own shader code over the
flood). Measured in software: below, 42 to 55 draw calls and 235,000 to 254,000 triangles from six spots (with `?nomodels`, 71
calls and 52,000 triangles at the hammer); on the deck, no more draw calls than before (146 against 150 over the pool).

#### Senior Aqua Fit's plant room: the waterworks under the palm house (2 January 2027)

The same challenge, engine and rules in a room of the conservatory's own (`dist/scene/leak-rooms/senior.mjs`, with
`senior-kit.mjs` and `senior-door.mjs`; its way is `dist/leak-rooms/senior.mjs`; target paintings
`docs/art/targets/leak-senior-*.webp`). Cream stucco over bottle-green tiles with the club's gold-diamond band and a brass rail,
warm brick round the boilers, white fluted iron columns, fanlights onto the garden in the late sun, pale stone stands rimmed in
green and gold mosaic, clear emerald water over the pool's fan mosaic, ferns, and brass and copper kept bright. Three things to
find: knitted cosies on the pipes, a gauge that reads COLD · TEPID · LOVELY · TOO HOT FOR GERALD, and a deck chair under QUIET
PLEASE · NAP IN PROGRESS (and slippers at the top of the stairs). On the deck its PLANT ROOM door stands in the back wall, in
bottle-green panels with a cream surround and two opal globes; the club's photographs and rules and ZIMMER PARKING move aside for
it (`clearTheDoor` in `dist/scene/seniorclub.mjs`; ZIMMER PARKING keeps three frames of four). Its surfaces are the venue's own
pictures and the surface library: no new pictures. Hooks a room can use for this (all optional): `door.leaf`, `door.lampAt`,
`door.ownUpper`, `door.halo: null`, `shaft`, and on the flood `streaks` (long soft reflections) and `veil` (thicker water far off).

### View fixes of 24 December 2026 (the look check of every venue)

- **The leak's camera and tags**: see "The leak" (the camera): the room's shell is closed and the camera sidesteps near the left wall;
  no tag of the deck's people is drawn while this machine's coach is in the plant room.
- **Sharkfin Beach's far crest** (`dist/scene/wave.mjs`, the water's fragment shader, only with `OPEN_SEA`): its foam noise was
  stretched along the crest's trail and cut the white water into upright blocks that read as letters; the noise is now the same
  scale both ways with a softer edge, and the whitecap is thinned by the coarse noise, never cut by it. The Wave Pool's own foam is
  untouched (same program, the old numbers under `#else`).
- **The Wave Pool's near palms** (`dist/scene/waveclub.mjs` `NEAR_CROWNS`): it was always so (the first commit of the dressed
  venue, 1 November 2026, has the same fronds over the lower 40% of the picture when the coach stands on the near beach, where the
  TUBE HUT and the fins are). The cut-out fronds above 2.5 m of the nine crowns along the near wall and its corners are taken out
  of the model as it loads (`cutBaked`, as at Splash Park's corner palm), and so do their trunks (`NEAR_TRUNKS`: the matte columns found in the model's palm geometry, 17 of them); the potted plants stay.
- **The streak card and the left column** (`dist/style.css` `.hud-rail`): the column clips what runs past its foot, and it clipped
  the card's own pop (scaled 1.2 from its left edge, 270 px wide) and shake at the column's right edge. The column now has a margin
  of padding round the cards (24 px left, 16 right, 12 top, the box taken out again), the streak card is at most 90% of the column
  and pops to 1.1. Measured through the pop at 1280x720, 1920x1080, 2560x1440 and 1280x720 at 150%: the card's box stays 40 px
  inside the column's right edge.
- **Tags and the HUD** (`placeTags` in `dist/app.mjs`): a guest's tag that touches the coins, the clock, the pause button, the carried
  item's box or a chip steps up above it when its guest is in the picture and is not drawn when the guest is behind the HUD or off
  the screen. The boxes are measured in a ResizeObserver's callback (a size changes, the window changes), never in a frame. The
  stamp over a tag is not handled.

- **The Coach Cam's arms are the coach's own** (made again for the art pass: [The first-person arms](#the-first-person-arms)).

## Incident moments: stings, the loud alert, and payoffs

Chaos only feels funny when the player can read it, so every problem announces itself the same way, one thing at a time points to where to go next, and every save pays off.

- **The column of messages** (21 October 2026, the creator: the messages under the scoreboard blocked the view and each other, the tutorial's tip over an incident's banner; "never block the central view"). Every message of a shift stands in one column on the left, under the logo, where the guests' cards used to be (`#hud-rail` in index.html, `.hud-rail` at the end of style.css), one under the other in this order: the big moment's result, the incident's sting, its banner with the current step, the guided first shift's tip, the streak, the toasts, the selected guest. It sits inside the strip the follow camera keeps clear on the left (`cameraBounds`: up to 300 px, 22% of a narrower window; the column ends 10 px short of it), so the coach is never under it and the middle of the view is the pool's alone; nothing keeps the top any more (5 November 2026: the coins and the clock are at the bottom corners). On a phone held upright the column runs across the top instead, under the scoreboard. The highlight replay hides it with the rest of the HUD.
- **Stings.** When an incident starts or gets worse, a big sign slams in at the top of the column of messages and names it together with the action, e.g. "LOOSE DOG! Grab the treats · lead Biscuit out". The game does not slow down (it did until 24 December 2026: see "The game's clock", below), the overview camera glides over to make room for the incident, and each incident has its own sound. The sign then shrinks away and the incident banner takes its place in the column, keeping the current step. Stings replace the warning toast they would duplicate.
  - The first time a player meets an incident, the sting stays up longer (4.5 s, since 24 December 2026: it was 3 s and the game nearly stopped for the first 1.7 of them; the game now runs, so the words stay instead), and a one-line lesson explains how it works (a "NEW" tag marks it). Seen incidents are remembered per device in `localStorage` under `pool-panic.seen.v1`, so later stings are short.
  - Incidents that sting: cramp, tummy trouble, the accident in the pool, fish kid, fish in the pool, loose dog, Cannonball Carl, Karen, a guest on the massage table, flickering lights, blackout, a daredevil waiting over a busy splash lane, the daredevil jumping anyway, and a crash. A clean jump into an empty lane is not an incident.
  - Two incidents at once queue rather than stack. Reduced motion keeps the camera still and drops the bounce, but keeps the sign.
- **The loud alert.** Of everything going on, only the most urgent problem is loud (nearest first on a tie). A marker sits over its *next* target, not just the problem: the life ring before the victim, the treats before the dog, the flashlight before the fuse box in a blackout. When that target is off screen or under the HUD, an arrow at the edge of the safe area points to it, with the distance. In the Coach Cam, a target behind the player puts the arrow on the side to turn toward, sliding down to "behind you". Urgency, highest first:
  1. someone in the water waiting for a ring;
  2. flickering lights;
  3. the fish kid;
  4. Carl before his first cannonball;
  5. tummy trouble;
  6. a busy splash lane;
  7. Carl after a cannonball;
  8. the blackout;
  9. fish in the pool and first aid;
  10. the dog and the accident cleanup;
  11. returning the fish.
- **Fuses.** Timed threats drain a fuse on the incident banner: the flicker's seconds, the fish kid's and Carl's run to the edge, and a daredevil's patience. The fuse blinks red when it is nearly out.
- **Payoffs.** Every save is a stamp: no freeze (a hit-stop of 0.07–0.15 s until 24 December 2026). Confetti bursts from the spot, the crowd cheers, and a rubber stamp slams down with the points, replacing the usual "+points" pop. The stamps are: RESCUED!, GOOD CATCH!, ALL CLEAN!, SAVE!, GOT IT!, HAPPY KID!, GOOD DOG!, RED CARD!, LIGHTS ON!, STUCK IT! and PATCHED UP!. No two stamps lie on each other (`dist/stamps.mjs`, 26 December 2026: two runners caught at once drew NO RUNNING! over NO RUNNING!): two of a kind in the same place are one stamp with their sum, slammed down again, and another kind stands clear, under, over or beside. The small words that rise from the deck (a score, a verdict, the streak's new name) keep off each other the same way (`RisingWords`), a coin gain rises over the total and not on it, and the streak's card has the count on one line and the streak's name on the next.

How it is built:
- **The simulation reports facts.** `incident(kind, where)` and `save(kind, where, points)` emit events. Each layer and each incident's `alert()` hook feeds `loudestAlert()`.
- **`dist/moments.mjs` decides how they land, with no DOM:**
  - the sting and stamp text;
  - first sightings;
  - queueing;
  - the time scale (slow motion and hit-stop, both written and both switched off: `MOMENT_FEEL`, 24 December 2026);
  - the edge-arrow geometry.
- **The rest renders it.** The app draws everything. The world adds `focusMoment`, `screenPoint` and `burst`, and the audio engine adds `sting` and `cheer`.

Since 24 December 2026 the game runs at full speed through every incident and every save: `timeScale` is 1 (`MOMENT_FEEL` in `dist/moments.mjs` keeps `slowMotion` and `hitStop` as two switches, off, with the reason, so either can come back). The creator had called the moment an incident arrives "lag" three times (4 and 13 November, 23 December), and it was exactly that: the simulation ticks in whole 1/60 s steps and nothing was drawn between two ticks, so at 0.4 speed the picture moved 24 times a second, at 0.18 eleven, and a hit-stop stood it still, every time something new came; no frame was slow, so the two performance passes never saw it. The sticker, the sting's words, the stamp, the sound, the camera's nudge and the confetti stay; a first sighting's words stay 4.5 s instead of 3. The highlight's replay keeps its own slow motion, labelled as one, now drawn between ticks (below). Menus always run at full speed.

## Timing and pause rules

| State | Shift clock | Arrivals / queue | Pool activity |
| --- | --- | --- | --- |
| Countdown | Held | No active arrival progression | Held |
| Normal play | Advances | Advances | Advances |
| Cramp rescue | Advances | Advances | Water workouts and normal lane activity held |
| Sanitation cleanup | Held | Advances | Evacuation / manual cleanup / eventual reentry |
| Fish loose in the pool | Held | Advances | Everyone out, panicking on deck |
| Trampoline crash rescue | Held | Advances | Every swimmer frozen until all victims are out |
| Dog, Carl, flicker, blackout | Advances | Advances | Advances (with the incident's disruption) |
| Explicit pause or help pause | Held | Held | Held |

**A hold has a limit** (19 October 2026, `HOLD_LIMIT` in `dist/chaos.mjs`): whatever holds the clock (a mess, a fish loose, crash victims) holds it for 30 s at most; then the clock runs again, with a toast ("The clock is running again. Finish the clean-up!"), until the shift ends, the trouble still to fix. Before, trouble left alone held the clock for ever while the queue went home, and in a simulation 41% of the shifts nobody touched never ended (`pee-check.mjs`).

Changing tabs pauses active play/countdown. Pause must freeze doors and incident progression and clear held movement. Restart/menu transitions must clean up selection, effects, timers, and carrying state through a fresh simulation.

## Twenty-shift season and scoring

| Level | Shift | Venue · light | Seconds | Swimmers | Chaos | 1 / 2 / 3-star score |
| --- | --- | --- | ---: | ---: | --- | --- |
| 1 | Morning dip | Club | 30 | 4 | — | 150 / 300 / 400 |
| 2 | Lunch rush | Club | 60 | 8 | — | 600 / 1000 / 1400 |
| 3 | Peak panic | Club | 90 | 14 | — | 1100 / 1800 / 2500 |
| 4 | Fin club | Club | 120 | 20 | Dog | 1800 / 2900 / 3800 |
| 5 | Aqua hour | Club | 120 | 21 | Fish | 1800 / 2900 / 3900 |
| 6 | Fast company | Club | 120 | 22 | Carl | 2000 / 3100 / 4400 |
| 7 | Mixed company | Club | 135 | 23 | Outage | 2100 / 3300 / 4500 |
| 8 | The relay | Club | 135 | 24 | Dog or fish, then Carl or outage | 2200 / 3500 / 4700 |
| 9 | Championship day | Club | 150 | 26 | Three incidents | 2300 / 3700 / 5000 |
| 10 | Pool legend | Club | 150 | 27 | Three, two at once | 2400 / 3900 / 5300 |
| 11 | Splash landing | Park · day | 120 | 18 (3 daredevils) | Trampoline only | 2200 / 3400 / 4600 |
| 12 | Flip Friday | Park · day | 135 | 22 (4) | Fish | 2600 / 4000 / 5400 |
| 13 | Beach party | Park · sunset | 135 | 24 (3) | Carl, then dog | 3000 / 4600 / 6300 |
| 14 | Moonlight swim | Park · night | 150 | 26 (4) | Outage, then fish or Carl | 3300 / 5000 / 6800 |
| 15 | Lantern night | Park · night | 165 | 30 (5) | Three, two at once | 3500 / 5300 / 7200 |
| 16 | Midnight rush | Park · night | 165 | 34 (5) | Three, two at once | 3800 / 5700 / 7700 |
| 17 | Golden hour | Lagoon · golden hour | 135 | 26 (4) · 2 VIPs | Fish or dog, then Carl | 4600 / 6900 / 9200 |
| 18 | Sunset splash | Lagoon · sunset | 150 | 30 (4) · 3 VIPs | Carl or fish, then dog or outage | 3800 / 5700 / 7700 |
| 19 | Storm front | Lagoon · dusk, then storm | 165 | 34 (5) · 4 VIPs | Three, two at once | 5300 / 8000 / 10800 |
| 20 | Grand gala | Arena · gala | 180 | 40 (5) · 5 VIPs | Four, two at once | 5000 / 7500 / 10000 |

The Carl incidents are Carl's on the even levels and the leopard man's on the odd ones (see The cannonball men).

Star targets for levels 4–20 are checked against `season-check.mjs`: a bot that manages lanes instantly and handles every incident, but never delivers fins, eye relief or goggles, averages at least one star and fewer than three on every level. Three stars need service play on top. Splash Park targets were raised after these playthroughs showed that five lanes plus flips made the original numbers too generous; the Lagoon and Arena levels were tuned the same way, with the VIPs' tips counted in.

Level 1 is a warm-up: only Beginners and Intermediates, eight-second workouts, no equipment requests or sickness, and no closing score penalty for unfinished visits. Two happy completions can earn three stars. Preserve its easy, quick success rather than balancing it like later shifts.

Later levels vary the mix, count, duration, and fin demand. Core difficulty scaling is capped at level 3, preventing endless inflation of patience and frustration pressure.

A served swimmer starts from 100 points, with happiness and service-quality bonuses for low wait, no collision, little slowdown, and compatible lane peers. Happy departures, saves and coaching tips build the happy streak's multipliers (Phase 3): 1.2× at three (*WARMING UP*), 1.5× at five (*ON A ROLL*), 2× at eight (*ON FIRE*) and 2.5× at twelve (*UNSTOPPABLE*). Angry or middling departures, a guest lost and every incident's failure break the streak, and the badge says what broke it. Prevention adds 100; wrongful ejection costs 50; lane collision costs 50; a sanitation catastrophe costs 500. Chaos incidents add their own bonuses and costs (see above); a clean trampoline flip scores 250 with the streak multiplier. Outside the warm-up, unresolved visits at closing normally cost 100 each. The simulation is authoritative for exact scoring order.

One star clears a level and unlocks the next. **Playtesting (until further notice):** `UNLOCK_ALL` in `dist/progression.mjs` is `true`, so every built level is open to everyone and the map carries a small "ALL LEVELS OPEN FOR TESTING" note. Saved progress keeps recording real unlocks and stars, so setting it back to `false` restores star-gated progression without anyone losing progress; adding `?locked` to the URL previews that on any device. Best scores, unlocks and drill bests are device-local in `localStorage` under `pool-panic.records.v1` (older records migrate without reset, including ten-level saves and saves from before drills); reveals still waiting for the map are under `pool-panic.map.v1`. The HUD names the chunk ("WARM-UP · 2 OF 3", "ACT 1 · FINALE", "DRILL"). Results prioritize and focus **Next shift** when advancement is available (**Next area ↗** when a chunk was just cleared), with **Replay level X** secondary. There are no accounts or cloud leaderboards.

## The campaign map: acts, chunks, twists, drills and bookings

The menu is a map, not a list. Levels come in **chunks of three**; three chunks and a **finale** make an **act** of ten levels. The whole campaign is on the map at once, so the player always knows the next new place is at most three shifts away. The references were Overcooked's world map and Dear Passengers' routes.

| Act | Chunks (levels) | Finale |
| --- | --- | --- |
| 1 · Community Pools | Warm-up (1–3), Mischief (4–6), Showtime (7–9) | Pool legend (10) |
| 2 · Splash Park | Trampoline (11–13), Moonlight (14–16), Sunset (17–19) | Grand gala (20) |

All twenty levels are built. A slot the season has not built yet (`buildCampaign(n)` takes the number that exist) would still be drawn as a dashed "soon" ghost under clouds, so the shape of the campaign stays visible while it grows. Act 2 travels: Splash Park (11–16), the Sunset Lagoon (17–19) and the Grand Gala Arena (20).

- **Level numbers never move.** Saved records are keyed by level number. Acts and chunks are only a view over `SHIFTS` (`dist/campaign.mjs`), so a new shift fills the next ghost, and the layout, art and checks cover twenty levels.
- **The picture.** One floating isometric island per zone, in the game's own colours (sand, terracotta, teal, cream clouds). `dist/map-art.mjs` draws it as pure SVG strings and `dist/map.mjs` lays the buttons, tags and coach over it. Sky and vignette are CSS; three edge-cloud layers drift on the compositor, so the map costs no repainting.
- **The levels.** Each is a round button: cream when open, yellow with its stars when cleared, a pulsing ring where the coach stands (the first level you have not cleared), a lock or a dashed ghost otherwise. The route turns yellow behind cleared levels. Under each island a small tag names the chunk with three dots ("WARM-UP ●●○"); the selection panel and the results screen show the same dots ("WARM-UP · 2 OF 3").
- **Clearing a chunk.** One star or more on all three levels clears it, and the results button becomes **Next area ↗**. Back on the map the clouds lift off the next island, its pieces pop in and the coach walks on to it. The reveal is remembered until the map has been seen. Clearing a finale opens the next act and the map switches to it.
- **Layouts.** A wide staircase of islands on desktop and a tall zigzag that scrolls on phones, upright tablets and short windows. Two act tabs at the top switch acts and carry a thin progress bar. Tap a level to select it, tap it again (or START, or Enter) to play; arrow keys walk the route.
- **The 3D pool.** The map covers it, so after three warm-up frames the menu neither updates nor draws the scene until a shift starts.

### Mid-shift twists

Some way into a shift (from 22% to 74% of it) the room changes the rules, the way an Overcooked kitchen changes its layout. A twist is not an incident: there is nothing to fix or save, only a new condition for the rest of the shift, announced with a sting. `twist` entries in `SHIFTS` ride in the same plan as chaos (a check that empties `chaosPlan` empties them too), wait out a rescue, a cleanup or a closed pool, ignore `maxChaos`, and are skipped in the last 14 seconds (`dist/incidents/twist.mjs`). A shift may have up to three: Storm front (a rush, the storm, a swim team) and the Grand gala do.

| Twist | Effect | Levels |
| --- | --- | --- |
| 🚌 Rush | A crowd arrives together, woven into the arrivals still to come | 2, 12, 16, 18, 19, 20 (and the Tour group booking) |
| 🚧 Lane closure | Lane 2 goes out of service for the rest of the shift: nobody can be sent or moved into it, swimmers already in it finish. Never the splash lane | 8, 10, 14, 15, 20 |
| 🏅 Swim team | Most later arrivals are Pros | 10, 15, 16, 18, 19, 20 |
| 💦 Aqua class | Most later arrivals are aqua aerobics | 5 |
| ⛈️ Storm | The sky darkens and the rain arrives; rain puddles keep forming on the deck (see above) | 19 (and the Storm drill) |

### Drills

Every chunk has a **drill**: a short (75–80 second) bonus shift that repeats the chunk's trickiest idea with nothing else going on, with its own stars and best score. The dashed badge beside the chunk opens once the chunk is cleared with 5 stars in total (or while everything is open for testing). Drill scores live in `records.drills` and never affect level progress (`dist/drills.mjs`).

| Chunk | Drill |
| --- | --- |
| Warm-up | 🥪 Lunch line |
| Mischief | 🐟 Fish frenzy |
| Showtime | ⚡ Blackout drill |
| Trampoline | 🤸 Daredevil hour |
| Moonlight | 💣 Cannonball club |
| Sunset | ⛈️ Storm drill (the lagoon at dusk: a storm at 12%, two VIPs) |

### Bookings

From level 11 the club offers **three bookings** before every Act 2 shift: Regular plus two others from a seeded shuffle (the same shift always offers the same). A booking is pure data folded into a copy of the shift (`applyBooking` in `dist/bookings.mjs`): a payout and the extra trouble it brings. A bigger payout always means more trouble. **The payout multiplies the pay, never the points** (19 October 2026): it used to multiply every served swimmer's points as well, against the same star targets, so the riskiest gig was also the easiest to star (in simulated runs, always taking it won more dates and more stars). Now `scoreMultiplier` in `dist/sim.mjs` is the streak and the shop's megaphone only, and the payout counts once, in `shiftPay`.

| Booking | Payout | Trouble |
| --- | --- | --- |
| 🏊 Regular | ×1 | None |
| 🚌 Tour group | ×1.25 | A rush a quarter of the way in |
| 🎉 Stag party | ×1.35 | Cannonball Carl, 18–40% into the shift |
| 🌙 Night swim | ×1.4 | Night lighting and a power outage, 30–50% in (not offered on a night shift, on a shift whose sun sets by itself, or in the arena) |
| 🎈 Kids' party | ×1.45 | A fish kid (12–30%) and a loose dog (55–75%) |

Replay keeps the booking; Next shift asks again. Booked runs count toward the level's best score and stars like any other.

## Audio, accessibility, and feedback

**Flashing lights and Reduce motion (24 December 2026, a safety matter).** Nothing in the game may flash more than three times in any
one second over a large part of the screen. The power cut's flicker used to re-roll eleven times a second (up to four flashes in a second,
measured); `dist/flicker.mjs` now holds it to a slow, uneven stutter, one dip at most in each 0.6 s slot (so at most two and a half flashes
a second), its sound ticking on the same dips (`flickerTicks`). **Settings > Reduce motion ("Calmer lights and camera")** now reaches the whole
scene (`world.reducedMotion` is the app's own switch, not only the system's): the flicker becomes a 3.2 s fade, the blackout dies down over
1.5 s, a lightning strike in the dark a slow third-brightness glow (the thunder stays), the storm's sky has no bolts, the wave pool's alarm
lamps and LED board hold steady, the fuse box's sparks stop crackling, the intro cinematic's strong shake and white cuts go, and every
camera kick is skipped. All of it is the view's: the simulation's outage is not touched. `flash-check.mjs` plays a whole power cut through
the real light code at 60 Hz, counts opposite changes of 10% of the brightest light in every second (the old flicker: 4 flashes; now 2.5; with
Reduce motion 0.5) and reads the other sources from the code.

Music is intended from the menu onward, subject to browser audio permissions: the desktop app plays at once; in a browser the first click or key unlocks Web Audio (the menu says so while it waits). The shifts' music and the effects are procedural; the menu's music and its buttons' sounds are recorded (ElevenLabs, `dist/assets/audio/`). Music and effects are two mixes under the master, with Settings' sliders (and since 4 November 2026 a whole mix under them: "Sound engineering" below). Selection, countdown, doors, jumping, landing, dash, service, rescue, and sanitation provide synchronized cues. Panic changes the musical arrangement. Muting must work across those states.

**Recorded sound effects (3 November 2026).** The creator: "the splashing of the water whenever a swimmer dives in: it's very
mechanical now. We need a more natural splash… find other sound effects that will improve if we make them with some API using
FAL". Every effect was a synthesised tone or a burst of filtered noise; the 46 that are real-world sounds now play recordings made
with **ElevenLabs Sound Effects v3 on fal** (`tools/sfx/sounds.mjs` describes each; `FAL_KEY=… node tools/sfx/make.mjs` makes the
takes, trims their leading silence, makes them mono, fades their ends, brings them to −1 dBFS and encodes them at 64 kbps into
`dist/assets/sfx/`, 88 takes, about 1 MB):

- **Water**: the splash of a swimmer getting in or out (four takes; a small one, at the springs or the tub, softer), the cannonball,
  the belly flop (with the crowd's oooh), the clean rip entry, falling in (the coach at the Lazy River, the Cruise Ship, the
  Rooftop's edge), the plop into a tube, stepping into a hot spring, the Wave Pool's crest and its machine (a bigger wave louder
  and slower, so deeper), the slosh over the coping, a bather going under, the skimmer net.
- **Weather, machines and the sea**: thunder, the ship's timbers creaking, its bell and foghorn, the Wave Pool's air horn and the
  monster wave's siren, the blackout. (The power coming back and the lights flickering were recorded too, and went back to their
  synthesised sounds on 4 November 2026: the creator, "leave the original".)
- **The main menu's little things** (2 January 2027): a fly round the coach, a clap, the palm's rustle, a flick of the water, the
  mop, the bucket, the clock, the bunting, a knock on the doors, birds outside and a tap on a tile; eleven sounds of two takes each
  (about 220 KB), soft, loaded with the rest, played by `audio.menuTap("fly")`, which has a synthesised stand-in for each. The
  fly's buzz stops as the coach claps, so that he thinks he has it, and while it sits on his cap. A sound with an `end` in `sounds.mjs` is two generations, the second laid
  over the first (the clock's ding, which asked for in one go came before its ticking). One marked `even` (the fly) is
  levelled and joined end to end, so that it goes round for as long as the fly is near, and its level follows the fly: louder before
  his face, softer behind his head.
- **Animals**: the dog's bark (made again on 4 November 2026, the creator: "a more natural barking, a little bit more neutral or
  deep": a big friendly dog's two deep woofs), growl and shake; the snow monkeys' chatter and screech.
- **Crowds**: the cheer and the big roar for a save, laughter at a flop, a groan at a bored jump.
- **People and things**: the whistle (and Karen's red card), the race's starting beep, bumps and slips, the changing rooms' door,
  glasses clinking, the tray, the service bell, the selfie's shutter, towels, loungers scraping and knocked into line, flopping
  onto the massage table, rubber rings bonking, the springboard, the diver's whoosh.

`PoolAudio.recorded` (dist/audio.mjs) plays them ahead of the synthesised effects; a musical part some have (the trampoline's
chime, the sad trombone, the guest's door chime, the cheer's fanfare, the "whoa") stays synthesised over the recording. Each
sound picks one of its takes at random, never the same twice running, and plays it 6% higher or lower at random, so no two
splashes are the same (`sfx`). Every take is loaded when the sound starts (`loadSfx`); until then, or if one will not load, the
synthesised sound plays as before. Each sound's level (`SFX` in dist/audio-files.mjs) was set by rendering the synthesised
effect it replaces offline and matching its loudness, so the mix stays as it was. The game's musical cues (the countdown, the
chimes, the fanfares, the stings, the songs) stay synthesised. **Not verified by ear here**: the takes were checked by measure
(length, loudness, how much is silence, how bright and how noisy; two near-silent takes were made again) and by playing every
replaced effect through the game's own code; the "Pool Panic Sound Swap" page puts each old sound beside its new takes, with a
way to mark the takes to drop. Check: `sfx-check.mjs`.

**Sound engineering (4 November 2026).** The creator: "we need to give more life to the main character, to the coach Waters, and
to the coaches: some struggling noises, screaming, never talking, never dialogue, just sound effects. When I walk or when I run…
doors opening and closing… Take the best practices out of FMOD… and implement in our game the same sound mechanics, sound
systems, and sound engineering". The game has no middleware; what FMOD gives a sound designer is built on its own Web Audio, as
tables in `dist/sound-mix.mjs` that `PoolAudio` (dist/audio.mjs) reads:

- **A bus tree.** Under the master: the music (Settings' music slider), and the effects (the effects slider) in groups, the
  one-shots, the ambience, the footsteps and the voices, each with its own level (`BUSES`); the interface (the menu's buttons)
  beside them, never muffled or ducked. The game's own bus compressor is kept as it was, and a **limiter** (−2 dB, 20:1, 2 ms)
  follows it, so a pile-up never clips.
- **Snapshots** (`SNAPSHOTS`, `snapshotFor`): the mix of each moment, blended in. The menu has no venue's ambience, footsteps or
  voices; a shift has everything; **paused** is heard as through a door (the game's mix through a 700 Hz low-pass, quieter, no
  footsteps or voices); the results keep a little of the venue's air; the highlight replay lowers the music. The page hidden: the
  shift's sound waits silent (`away`).
- **Sidechain ducking** (`DUCKS`): the music and the ambience dip under the moments that must be heard (a cramp, a poo, the
  blackout, thunder, the monster wave, a coach falling in, the big moment, the race, the end of the shift, every incident's sting)
  and come back after a hold; a coach's effort leans the music back a little, like dialogue ducking.
- **Voice limits** (`LIMITS`, `VOICE_CAP`): so many of one sound at once (five splashes, one dog, one roar), a gap between two
  starts (twenty swimmers in on one tick are a few splashes, not a wall), the oldest stolen with a fast fade; 32 voices in all,
  footsteps giving way first.
- **Placed on the deck** (`placement`): an event that happens somewhere (they all carry a place) is panned to where it is across
  the screen (never hard to one side) and softer and duller the further it is from the player's coach. The app says where the ear
  is (`audio.listen`).
- **A room per venue** (`ROOMS`, `impulse`): a reverb sent from the one-shots, footsteps and voices, its room made from noise
  dying away: the Community Pool and the Aquatic Centre a tiled hall, the Grand Gala Arena a big one, Senior Aqua Fit glass, the
  Aqua Disco a club, the Lazy River's cave, the outdoor venues only a short slap.
- **Parameters driving loops**: each venue's **ambience bed** (`VENUES`: a 20-second seamless loop made with ElevenLabs' loop mode,
  fetched when the venue is played and let go of after, crossfaded: the hall, a Mediterranean garden, a beach, the seaside, a
  crowd waiting in the arena, a club, the glasshouse, the jungle, the city below the roof, the sea, the snowy mountain); **the
  swimmers' layer**, strokes and splashing whose level follows how many are in the water (none in an empty pool, all of it by a
  dozen: `swimmersLevel`), in the pools people swim in; and **a swimmer's struggle** (`cramp-panic`: thrashing and gasping, never a
  word) for as long as someone with a cramp, a wipeout or a knock under waits in the water for a ring (`sim.strandedVictims`),
  placed where they are, stopping with the rescue.
- **Footsteps** (`stepSurface`, `stride`): every coach, every stride, on what is under them: tiles, a wooden deck, stone, sand,
  snow, wading water (the rooftop's pool, a hot spring), skates on the hot springs' ice; none swimming, in the air, sliding or
  slipping. Running strides are longer and heavier than walking ones; another coach's steps are quieter and placed where they are.
  Each sound is eight single steps cut from a few seconds of walking (`slice` in tools/sfx/make.mjs).
- **The coaches' voices** (`VOICES`, `VOCALS`): never a word. A hup as he jumps, a huff into a dash, a yelp as he slips, a scream
  falling into the river, a strain at a heavy job (his Haul clip), a gasp when an incident starts (Startle), panicked breathing
  when he freaks out (FreakOut), a phew after a save, an argh at a poo or a broken streak, and after the slip's yelp an oof as he hits the floor. Each by chance and not
  too soon again, one at a time from one mouth. Coach Rivers has a woman's voice; the men their own pitch (Brooks older and lower,
  Storm the deepest, Fontaine a touch higher, Marsh gruff). Every take was run through speech-to-text (Whisper on fal) and the
  ones that said words ("Oh, my God") made again.
- **Doors**: a guest's door opening (as before) and now swinging shut behind the last one through (`door-close`, from
  `sim.doors`).

The new recordings are 118 takes (with the old ones, 206 takes, about 3 MB; the ambience beds, 1.4 MB of it, load one at a time).
Their levels were set from their measured loudness against the calibrated ones (footsteps a little under a splash, voices at a
cheer's level, the beds well under). **Not verified by ear here**: in Chromium a shift played with every part of it counted (the
bed and the room per venue, footsteps on tiles, sand, stone, wading and ice, the door closing after each arrival, the hup, the
yelp, the gasp and the panic at a cramp, the struggle starting and stopping, the swimmers' layer, the duck, the paused low-pass,
the menu with no loops), and `sound-mix-check.mjs` runs the engine on a stand-in audio context; how it sounds is for the
creator's ears. Checks: `sound-mix-check.mjs`, `sfx-check.mjs`.

**Every incident heard as it begins (4 November 2026).** The creator: "every time we have an incident, add a sound effect: the dog,
the barks. The cannonball, we need a signature sound for Carl." Each incident's sting is music; now the thing itself is heard too,
where it happens, as it starts (`INCIDENT_SOUNDS` in sound-mix.mjs, played on the `incident` event): the dog comes in barking twice,
the fish kid giggles, Karen gasps in outrage, a lost fish flops on the tiles, the lifeguard's whistle blows for a cramp and a lane
closure, the crowd goes "ewww" at a poo or a wee, a rush, a team or a class bursts in chattering, the queue groans at a line-cutter,
a dizzy bather gets an "oooh", a wet spot plops. The ones whose own first event already made a sound (the blackout, the monkey, the
selfie, a fall in, the storm, the monster wave) are left as they were. **Carl's signature** runs through his whole incident: a
booming belly laugh as he turns up, a war whoop on the run-up (`carl-charge`), a falling bomb's whistle while he is in the air
(`carl-jump`, in place of the rising synthesised tone), then the cannonball's boom and wall of water. Ten new takes (ElevenLabs on
fal), the voices among them run through speech-to-text: every one an interjection ("Ho, ho, ho", "Yee-haw!", "Hehehe"), no words.

Support keyboard and touch, native clickable swimmer tags, readable skill labels, help, pause, and responsive HUD/control placement. Keep tags inside the window (no scoreboard over the top since 5 November 2026). Do not let menus or controls obscure the coach on short or portrait displays.

Respect reduced motion: use steady selection cues, remove dash streaks/lean and repeated rescue bobbing, suppress panic jumping, and use a static back-on-deck slip pose. Preserve gameplay meaning and collision separation even when decorative animation is reduced.

## Technical architecture

Self-contained static browser game using ES modules, locally included **Three.js 0.170.0**, and procedural Web Audio. There is no build pipeline or backend requirement for the game itself. `package.json` only holds development scripts (`npm start`, `npm test`, `npm run format`) and two dev dependencies: Prettier and `@napi-rs/canvas` for the CPU scene check. The desktop app for Steam is a separate package in `desktop/` with its own `package.json` (Electron, electron-builder, steamworks.js); nothing in `dist/` imports it. The fonts (Barlow Condensed and DM Sans, SIL Open Font License) are bundled in `dist/assets/fonts/` and declared in `dist/style.css`, so the game asks the network for nothing once its own files have arrived (it used to `@import` Google Fonts, which blocks the first paint when the connection is poor). Three.js and RoundedBoxGeometry license information is in `dist/assets/THREE-LICENSE.txt`.

| File | Responsibility |
| --- | --- |
| `dist/index.html` | Game shell, HUD, menus, controls, dialogs (the crash dialog included), and a small script that reports a game that never started |
| `dist/style.css` | Arcade interface and responsive styling |
| `dist/app.mjs` | Runtime orchestration, UI, the map's selection panel and booking picker, results, pause, input routing, persistence, fixed-step loop, `?debug` QA hook |
| `dist/sim.mjs` | Seeded simulation, swimmer types, the twenty shifts (with their twists and VIP guests), lane traffic and lane moves, happiness, scoring, bookings and drills as options |
| `dist/coach.mjs` | Arcade coach movement, timed busy actions, ranked physical interactions |
| `dist/sanitation.mjs` | Stomach warning, evacuation, skimmer workflow, chemistry recovery |
| `dist/rescue.mjs` | Cramp and crash rescues, rings, water missions, recovery bench and return |
| `dist/chaos.mjs` | Incident scheduling, visitors, puddles, the storm's weather and rain puddles, fleeing swimmers, shared hooks, pointer shortcuts |
| `dist/flow.mjs` | The flow director: counts what wants a coach, starts one small job when the deck is quiet, holds the arrivals when it is full (`FLOW`, `flowStep`, `bodyJobs`, `topJobs`, `homeContent`) |
| `dist/incidents/*.mjs` | One module per incident: `fish`, `dog`, `carl`, `outage`, `trampoline`, `karen`, `runner` (the kid who runs, and the whistle), `asks` (high tens and nervous guests), `massage` (the massage table, in the pools that have one), `wet` (the wet spots and the mop); plus `twist` (the five mid-shift twists: rush, closure, swim team, aqua class, storm) |
| `dist/deck-physics.mjs` | Deck contacts, separation, passing and route cooperation |
| `dist/teamwork.mjs` | Co-op's many hands: a hold-E job fills faster with every coach on it (each job's times for one, two and three: `teamTime`), and the faces on its wheel (`teamTag`); Karen and the massage |
| `dist/crew.mjs` | Co-op: the six coaches (three at most in a crew), and the shift a crew of two or three plays (`crewConfig`, `CREW`) |
| `dist/net.mjs` | Co-op over the network: the lobby, the host and guests sharing stamped inputs, transports, `Predictor` |
| `dist/coop-ui.mjs` | PLAY WITH FRIENDS: host, invite, the three slots and their coaches, ready, the host's pool, start |
| `dist/steam-net.mjs` | Co-op's Steam transport: the lobby and relayed P2P through the desktop app (`desktop.steam.net`) |
| `dist/spatial.mjs` | The fourteen venues from one pool-geometry function by lane count (two: the Cruise Ship's lane half, its free half past the rope and routes round the loungers by `cruiseRoute`; three lanes: the club, the Aqua Disco and the Kids Pool with layouts of their own; four: Senior Aqua Fit; five: Splash Park, shared by the Lagoon, the Arena and the Aquatic Centre, which has no trampoline), the Wave Pool (a basin of its own size, `basin`, with a beach and the wave house) and the Lazy River (no pool: a river, `riverPlace`: its bridge, stones, docks, walkable test and routes) and the Rooftop Pool (a basin of its own with the infinity edge's gutter, two lifts at opposite ends, routes round the furniture by `roofRoute`); the door helper every venue uses (`arrival.at`, `sideOf`, `isInside`, `isDoorPoint`: a door on a side wall, or a lift along the deck, `alongZ`): stations, fixtures, rings, furniture, deck tests, routing, movement tuning |
| `dist/waves.mjs`, `dist/wave-pool.mjs` | The Wave Pool's waves (the basin's depth and floor, a crest's speed, shoaling and breaking, how hard it jolts, the surface's profile, the machine's program of sets and calms, the monster and its siren, stopping and starting, the LED board's words; pure) and its bathers (walking in to the beach, a spot to their liking, the jolts and the dizziness, the stars, staggering out, help out, knocked under, the tubes handed out, knocked off and washed ashore, the crowd's impatience while the waves are off, out by the beach dripping; the machine as a system: alerts, hints, the monster's banner, the diary) |
| `dist/dive-plan.mjs`, `dist/dive.mjs` | The Jumping Pool's plan (`DIVE`, `HEIGHTS`: LOW, MID, HIGH; `BOARDS`: six boards, their tips, stairs and lines; `STATIONS`; `LADDERS`; the hot tub, `TUB`, its seats and steps; `MASSAGE_BEDS`; the walks round it all, `makeDiveRoute`; `landingSpot`) and its life (`DIVE_TUNING`; the guests, `diveSpawn`: show-offs, soakers, Carl and the leopard man; sending them, `sendDiver`, `chooseBoard`; the dive itself, `tickDiver`, `planJump`, `outcomeOdds`, the points and the wipeout; the hot tub; the line-cutters; `DivingBoards`, the system the alerts, options and hints come from; its own random stream) |
| `dist/onsen-plan.mjs`, `dist/onsen.mjs` | The Mountain Hot Springs' plan (`SPRINGS`: four irregular basins, their steps and seats, `springLocal`, `springAt`; `BOULDERS`; the walks round them, `onsenRoute`; the springs as a place in the water for the incidents, `ONSEN_WATER`; the forest's edges) and the venue's life (`SOAK`: the cold in the queue, `tickCold`, sending a guest to a spring, getting in, soaking, getting out; `MONKEY`: the snow monkeys, `shooMonkey`, `SnowMonkeys`, the system the incidents' alerts, options, hints and banner come from; its own random stream) |
| `dist/cruise-plan.mjs`, `dist/ship.mjs` | The Cruise Ship's plan (`CRUISE`: the lane half and the free half, the deck, the bar, the hot tub, three rows of loungers, `LOUNGERS` and where each is now, `loungerSpot`; the blocks to walk round, `CRUISE_BLOCKS`, `cruiseRoute`; `CRUISE_CHILL`, the free half as a place to chill) and the ship (`SHIP`: the roll as a seeded state machine of calm, warning, lean, hold and back; what slides, `slide`, `driftDeck`, `coachDrift`, `swimLean`; the loungers sliding along their rows with friction, adrift, `straightenRow`; the slosh and the spills; into the pool and `helpOut`; `ShipDeck`, the ship as a system: alerts, the coach's options, hints, the swell banner, the diary; pure, its own random stream) |
| `dist/roof-plan.mjs`, `dist/rooftop.mjs` | The Rooftop Pool's plan (`ROOF`: the basin, the gutter and the rail, the lifts, the bar, the DJ; the fourteen beds, `ROOF_BEDS`; the furniture to walk round, `ROOF_BLOCKS`, and the shortest walk round it, `roofRoute`) and its guests (out of the lifts with a plan, the water in chat groups or a sunbed, the margaritas and the tray, tipsy, the messy beds and tidying them, the selfie at the edge, overboard into the gutter and hauled back, the DJ's drops on the music's bars, closing time, out by the lifts; the party as a system: alerts, hints, the panel, the diary; pure, its own random stream) |
| `dist/river.mjs`, `dist/river-ride.mjs` | The Lazy River's geometry (a curve sampled every 10 cm: a place as `s` along and `d` across, where the water is, the banks, clamping into the channel; pure) and its ride (a rider's spawn, the walk to the boarding dock, sitting in, floating with the current, the loop out of sight, bumping tubes, getting off at the exit dock, the tube return; the coach's service and water points at the river) |
| `dist/scene.mjs` | Three.js world: lighting presets, environment, batching, sync of characters, camera and picking |
| `dist/scene/*.mjs` | Scene kit, procedural textures, basin, props, characters, the club, resort, lagoon, arena, Aquatic Centre and Aqua Disco builders, incident visuals |
| `dist/scene/sky.mjs`, `daylight.mjs` | The Coach Cam's open-air world: sky dome, clouds, hills, sea, lighthouse, wildlife, rain and lightning, and the shared time-of-day scale that colours it all |
| `dist/scene/hall*.mjs`, `crowd.mjs`, `geom.mjs` | The indoor halls (roof profiles, trusses, windows, skylights, flags, bunting, pendants), instanced spectators, and shared geometry helpers (GPU-flutter flags and garlands) |
| `dist/scene/karen-view.mjs` | Karen on screen: the rigged GLB with its mixer (and a stand-in), the red scribbles, the annoyed pose everyone strikes near her and the coach's calming pose |
| `dist/scene/dog-model.mjs`, `dist/scene/macaws.mjs` | The loose dog's model (`loadDog`, `attachDogModel` on the classic dog, `dogClip` for what he does, `playDog`) and the Lazy River's macaws (`loadMacaws`, `macawModel`, `flyMacaw` between the wingbeat and the glide) |
| `dist/scene/coach-cam.mjs` | Coach Cam: first-person camera, look and field-of-view limits, spring-driven hands and where they hold each item, crosshair picking |
| `dist/scene/arms.mjs`, `dist/assets/arms/`, `tools/art/arms/` | The coaches' own first-person arms: loading, posing, finger poses, and how they are made |
| `dist/scene/skin.mjs`, `dist/scene/crown.mjs`, `tools/art/people/` | How people take the light (skin, cloth, wet), a VIP's crown, and the pipeline that repaints a character |
| `dist/scene/picture.mjs`, `dist/scene/grades.mjs` | The picture pipeline and each pool's grade and light |
| `dist/scene/water.mjs`, `dist/assets/water/` | The one water of every pool: surface, caustics, rings and wakes |
| `dist/scene/surface.mjs`, `surface-designs.mjs`, `dist/assets/surfaces/`, `tools/art/surfaces/` | The painted floors and walls, the wet deck, and each venue's design |
| `dist/scene/plants.mjs`, `planting.mjs`, `tools/art/plants/` | The plant library and what every planting shares |
| `dist/scene/splash-planting.mjs`, `dive-`, `lagoon-`, `kids-`, `river-`, `wave-`, `senior-`, `onsen-`, `beach-`, `deck-planting.mjs` | Each planted pool's garden |
| `dist/scene/things.mjs`, `stations.mjs`, `furniture.mjs`, `dist/assets/things/`, `tools/art/things/` | The shared props in one batch a pool, and their places |
| `dist/scene/effects.mjs`, `dist/assets/fx/`, `tools/art/fx/` | Splashes, feelings, puddles and floor markers |
| `dist/scene/foam.mjs`, `gull.mjs` | The one lace foam of whatever froths (the wave's edge and breaker, the ship's slosh) and the one gull of every open sky |
| `dist/scene/onsen-rocks.mjs`, `city-roofs.mjs` | The Hot Springs' boulders and flat stones, on the model's own places; what stands on the roofs below the Rooftop Pool, and its streets |
| `dist/scene/wires.mjs`, `trial.mjs` | Thread-thin wires drawn a little fatter at load, so that FXAA does not break them into dashes; the trial switches that take one thing out of the lit materials |
| `dist/scene/beach-kit.mjs`, `beach-jetty.mjs`, `beach-shore.mjs`, `beach-things.mjs`, `beach-sea.mjs` | Sharkfin Beach's boards, jetties, sand, things and sea |
| `dist/leak-rooms/*.mjs` | The plant rooms' arrangements as plain data (aquatic, disco, senior) |
| `dist/scene/leak-art.mjs`, `leak-light.mjs`, `leak-room-frame.mjs` | The plant rooms' engine: their things and their own painted light |
| `dist/scene/leak-rooms/*.mjs` | Each plant room's dressing (the hooks: top of `leak-art.mjs`) |
| `dist/scene/menu-hall.mjs`, `menu-things.mjs`, `tools/art/menu/` | The main menu's built wall, deck, basin and palms |
| `tools/art/shoot.cjs`, `fal.mjs`, `glb-info.mjs`, `clouds.py`, `water-textures.py`, `water-bench/` | The art pass's camera, paid generations with their cost log, what is in a model, the sky's clouds, the water's pictures |
| `tools/perf/gpu-cost.mjs`, `tools/perf/start.mjs`, `.github/workflows/perf.yml` | What a frame costs a graphics card, how long the game takes to open, and the measurement on GitHub's machines |
| `docs/art/` | The look book, each pool's needs and target picture, and the artists' notes |
| `dist/scene/coach-model.mjs` | Coach Waters: loads the Meshy character (`dist/assets/coach-panic.glb`), picks his clip from what the coach is doing (Run for every movement, IdleScan and an occasional IdleScratch standing, Walk for the walk in), plans the walk in, and swaps him in for the classic coach |
| `dist/scene/swimmer-models.mjs` | The five generic swimmers (`dist/assets/swimmer-*.glb`) Marco the Missile (`models/marco.glb`, the Aquatic Centre's star VIP) and Valentina (`models/valentina.glb`, the Aqua Disco's instructor), the two cannonball men (`carl.glb`, `leopard-man.glb`): which one a guest is, the clip they play (Walk and Run by foot speed, the swim, IdleScan and IdleScratch, Panic, the three dances, and the men's Cannonball), the classic poses copied onto the model's bones, what rides on the head and chest, and the swap for the classic swimmers |
| `dist/scene/figure-pose.mjs` | The cannonball man's clip from the incident: the Cannonball clip's time through the wind-up, charge and flight, the swim from the splash until he is out, and how far he lies on the water (pure) |
| `dist/scene/fish-model.mjs` | The fish (`dist/assets/fish.glb`): loads it, stands it in a group of the fish's size, dresses the classic koi `fishObject` builds with it (now or when it arrives), and gives each fish its own swim wave in the vertex shader |
| `dist/input.mjs` | Keyboard/touch intents and held input |
| `dist/intent.mjs`, `dist/tag-layout.mjs` | What every guest's tag says (one picture, at most one word), and where the tags go |
| `dist/pictures.mjs`, `dist/assets/hud/pictures.webp`, `tools/hud/pictures.mjs` | The one sheet of little pictures the HUD uses (what a guest wants, what is in the hands, what a marker points at): a cell by name or by emoji, the emoji itself until the sheet has loaded, and the tool that made it |
| `dist/hand-guide.mjs`, `dist/hand-view.mjs`, `dist/assets/hud/hand.webp`, `tools/hud/hand.mjs` | The hand that shows where to click in the guided shifts: what it points at and when (reads the tutor and the simulation, moves nothing), and drawing it |
| `dist/hands.mjs`, `dist/scene/hands-view.mjs` | Putting down and throwing what a coach holds: the rules (where it lands, how long it lies, who catches it, who falls over it, `FUN.drop`), and the lying and flying things on screen, built ahead |
| `dist/layout.mjs`, `dist/stations-app.mjs`, `dist/scene/station-drag.mjs`, `dist/scene/parts.mjs`, `dist/scene/floor-shade.mjs` | Moving stations during a shift: which move and where they may stand, the rearranged plan (`rearranged`), each pool's layout kept in the week save; the page's side; the drag; what belongs to each station on screen, and its soft shade on the floor |
| `dist/reward-ui.mjs` | The reward's own window after a shift: three big cards and no thanks |
| `dist/guidance.mjs` | Shared world/HUD guidance state and pulse |
| `tools/flow-report.mjs`, `tools/flow-jobs.mjs`, `tools/flow-stars.mjs` | The flow report: test players at a person's pace play every pool alone and as a crew, and it prints how much of a shift had nothing to do, the longest gap, the guests lost and the stars; what counts as a job; the star targets that give the average asked for |
| `tools/fun-report.mjs` | The fun report: the coach bots play whole runs taking doors and perks, and it prints what the loop's numbers do (stars, idle, pressure, the day a week is decided, deluxe dates, how alike two runs are, how many different pools a run sees and how big its crowds are; `--lost 3` plays as a coach who has lost runs). Run before and after anything that touches them |
| `dist/incident-cards.mjs` | What needs the coach now, as the HUD shows it: one card an incident pending (its sticker, a name, one short line), the sticker and the line of each sting; pure |
| `dist/moments.mjs` | Incident moments: sting and stamp text, first sightings, queueing, slow motion and hit-stop timing (written, switched off by `MOMENT_FEEL`), edge-arrow geometry |
| `dist/pace.mjs` | The game's clock (pure): the screen's rate measured from its frames, the frame limit counted in frames, ticks a drawn frame, drawing between ticks (`Smoother`, `TRACKS`) |
| `dist/progression.mjs` | Record normalization (levels and drills), stars, unlocks and the `UNLOCK_ALL` playtest switch |
| `dist/campaign.mjs` | Acts, chunks and the finale as a view over `SHIFTS`: zone progress, "you are here", level and drill states, panel icons. No DOM |
| `dist/drills.mjs` | The six chunk drills (pure data) |
| `dist/bookings.mjs` | Act 2 bookings and `applyBooking` (pure data) |
| `dist/map-art.mjs` | The map's layout and isometric SVG art, as strings. No DOM |
| `dist/map.mjs` | The map's DOM layer: buttons, tags, coach, clouds and reveal, driven by the campaign state |
| `dist/audio.mjs`, `dist/audio-files.mjs` | Procedural music and effects; the list of recorded sounds that replace placeholders (Karen's voice) |
| `dist/sound-mix.mjs` | The mix's tables: buses, snapshots, ducking, voice limits, placement, each venue's room, ambience bed and floor, footsteps, the coaches' voices ("Sound engineering") |
| `dist/scene/kids.mjs`, `dist/scene/wet-view.mjs`, `dist/scene/prop-models.mjs` | The Kids Pool's builder (the park, the fence and gate, the slide, the floating toys); the wet spots and the mop bucket on screen; small props as models (the mop's bucket, the duck, the swim ring, and Senior Aqua Fit's wheelchair, hoist, armchair, monstera, tea trolley, gramophone and lounger: Tripo meshes shrunk by `tools/glb_shrink.py`, with a stand-in until they load; and the thirteen carried items, Meshy models by `tools/carry_props.sh`, `carriedModel`) |
| `dist/scene/wave.mjs`, `dist/scene/wave-view.mjs` | The Wave Pool's builder (the beach and the mosaic in one bed, the basin walls, the water moved by the simulation's crests, the wave house with its chambers, mural, sign, LED board and lighthouse beacons, the beach dressing, the tube hut, the Surf Shack and surf rack, the walls and the surf gate; the water as the lane for picking); the bathers on screen (`wavePose`: standing, treading, in a tube, woozy, under; `syncLostTubes`) |
| `dist/scene/dive.mjs`, `dist/scene/dive-view.mjs` | The Jumping Pool's builder (the lawn, the deep pool, the two stations: the springboards, platforms, stairs and plates; the hot tub and the spa corner; the hedges, trees, sunbeds, clubhouse and gates; a highlight and a click target for each height and the tub) and its cast (`divePose`: the line, the stairs, the edge, the flight with its spin, the entry, the tub; the landing rings, the springboard's bend, the steam) |
| `dist/scene/onsen.mjs`, `dist/scene/onsen-view.mjs` | The Mountain Hot Springs' builder (the snowfield and drifts, the icy terrace and its snow mask, the basins, the water shader, the rim stones and boulders, the bathhouse, the lanterns, the bamboo spout, the cedars and firs, the mountains, the steam and the snowfall, a highlight and a click target for each spring) and its cast (`onsenPose`: guests sitting to the shoulders, wading, panicking; the snow monkeys, `loadMonkey`, their clips and stand-in) |
| `dist/scene/intro-cinematic.mjs` | The intro cinematic's shots ("The intro cinematic"): `SHOTS`, the venues' own (`VENUE_SHOTS`, the Jumping Pool's `CRANE`, `shotsFor`), `planCinematic` (where each shot's camera goes for this venue, this coach and the venue's subjects), `cinematicAt` (the camera at a moment) |
| `dist/scene/loose.mjs` | Loose props on screen only ("Loose props: a deck that reacts"): each venue's kit (`VENUE_KITS`) and where it stands (`homeSpots`), the props' looks, and `LooseProps`: balls that roll, boards and chairs that slide, pots and cones that rock or fall over, pushed by the coaches and the guests, bumping each other, a slope's pull (`tilt`), back in place each shift |
| `dist/scene/cruise.mjs` | The Cruise Ship's builder (the sea shader and panorama, the hull with its balconies and lifeboats, the teak deck, the basin and its sloshing water, the ropes, the rails, the superstructure with the screen, the name, the bridge, the mast and flags and the funnel's smoke, the lobbies, the sliding loungers, the Lido Bar with its bartender, the hot tub, the loose chairs and balls); the roll each frame (`syncCruise`: the scene tipped, the sea and the sky turned back, the water's slosh, the ropes riding it); a guest in the pool treading water (`cruisePose`) |
| `dist/scene/rooftop.mjs`, `dist/scene/roof-view.mjs`, `dist/scene/city.mjs` | The Rooftop Pool's builder (the teak deck and travertine, the cantilevered slab, the basin and its water shader, the infinity edge and the gutter's flow, the glass rail, the lifts and their sliding doors, the sunbeds, parasols and cabanas, the lounge and fire table, the SKY BAR, the DJ's stage with its LED wall and beams, palms and festoons); the guests on screen (`roofPose`: chest-deep, lying on a sunbed, a glass in hand, the poser on the edge, overboard in the gutter, dancing on the drop; chat bubbles; the towels; the DJ and the bartender, `buildRoofCast`); the city 185 m below (streets and traffic, instanced towers with generated facades, landmarks, the bay and bridge, the skyline) |
| `dist/scene/river.mjs`, `dist/scene/river-view.mjs` | The Lazy River's builder (the deck cut along the river, the bed, banks and flowing water, the cave and its waterfall, the temple, the bridge, the stones, the docks, the tube rack and return, the palisade and gate, the jungle and the parrots; the river's "lane" for picking and guidance); the riders and their tubes on screen (`riverPose`, `tubeState`: TubeBoard, TubeFloat, the tube on the water, under the arm, on the rack, on the deck) |
| `dist/scene/harbourside.mjs`, `dist/assets/club/` | The Community Pool as the Harbourside Community Swim Club ("The Community Pool as the Harbourside", above): the model's loading, its materials (the venue's shader: caustics under the water, the deck's paint and contact shadows), the game's own parts round it, the shafts of sun, the dust and the lamps' glows; the classic pool (`scene/club.mjs`) stands in until it loads |
| `dist/scene/splashpark.mjs`, `dist/assets/splash/`, `tools/venues/splash/` | Splash Park dressed for real ("Splash Park dressed for real", above): the model's loading, its materials (caustics, the deck's paint and contact shadows, the lamps' light after dusk, the clouds' shade by day), its own light at each hour (`SPLASH_LOOKS`), the horizon, the game's own parts round it; the scripts that make it; the classic park (`scene/resort.mjs`) stands in until it loads |
| `dist/scene/dressed.mjs`, `tools/venues/common/` | What every dressed venue shares: the model's loading, the venue's shader (caustics, the deck's paint and contact shadows, the lamps' light after dusk, the clouds' shade), the classes' materials, the glows, the painted horizon; the Blender kit, textures, trees, exporter, pack and horizon keying |
| `dist/scene/onsenclub.mjs`, `dist/assets/onsen-club/`, `tools/venues/onsen/` | The Mountain Hot Springs dressed for real ("The Mountain Hot Springs dressed for real", above): the terrace, the springs' basins and stones, the bathhouse, the garden and the stations round what moves (scene/onsen.mjs), placed from the game's own plan (`plan.mjs`); the classic springs stand in until it loads |
| `dist/scene/waveclub.mjs`, `dist/assets/wave-club/`, `tools/venues/wave/` | The Wave Pool dressed for real ("The Wave Pool dressed for real", above): the wave house, the deck and beach, the stations and the stories round what moves (scene/wave.mjs, placed at the model's `Anchor_` places), from the game's own plan (`plan.mjs`); the classic Wave Pool stands in until it loads |
| `dist/scene/seniorclub.mjs`, `dist/assets/senior-club/`, `tools/venues/senior/` | Senior Aqua Fit dressed for real ("Senior Aqua Fit dressed for real", above): the palm house, the stations, the salon hang on the back wall and the clusters at the edge of play, the garden, round what moves (scene/senior.mjs, placed at the model's `Anchor_` places), from the game's own plan (`plan.mjs`); the classic conservatory stands in until it loads |
| `dist/scene/riverclub.mjs`, `dist/assets/river-club/`, `tools/venues/river/` | The Lazy River dressed for real ("The Lazy River dressed for real", above): the Lost Temple, its photographic materials, the cave, the temple of the Lazy Idol, the bridge, the stones, the docks, the stations and the stories at the edge of play, the expedition's camp, the jungle, round what moves (scene/river.mjs: the water, the waterfall, the flames at the model's `Anchor_Flame` places, the parrots, the tubes), from the game's own plan (`plan.mjs`); the classic jungle stands in until it loads |
| `dist/scene/cruiseclub.mjs`, `dist/assets/cruise-club/`, `tools/venues/cruise/` | The Cruise Ship dressed for real ("The Cruise Ship dressed for real", above): the Lido Deck at golden hour, its photographic materials, the kraken, the Lido Bar, the hot tub, the stations, the stories at the edge of play, the superstructure, the funnel, the lifeboats, its own painted sky, in the ship's rolling frame (`dressModel`'s `frame`), round what moves (scene/cruise.mjs), from the game's own plan (`plan.mjs`); the classic ship stands in until it loads |
| `dist/scene/roofclub.mjs`, `dist/assets/roof-club/`, `tools/venues/roof/` | The Rooftop Pool dressed for real ("The Rooftop Pool dressed for real", above): the Sky Pool of Hotel Vertigo, its photographic materials, the emblem on the pool's floor, the Sky Bar, the DJ, the cabanas, the window cleaner's cradle, the phone net, the pigeons, the posters with our characters, round what moves (scene/rooftop.mjs), from the game's own plan (`plan.mjs`); the classic roof stands in until it loads |
| `dist/scene/diveclub.mjs`, `dist/assets/dive-club/`, `tools/venues/dive/` | The Jumping Pool dressed for real ("The Jumping Pool dressed for real", above): the Splashworth Country Club, its photographic materials, the walrus on the pool's floor, the diving stations, the hot tub, the hedges and the clubhouse, the CHICKEN-OUT ZONE, the judges, the SPLASH-O-METER, the Hall of Fame and the portraits with our characters, round what moves (scene/dive.mjs), from the game's own plan (`plan.mjs`); the classic pool stands in until it loads |
| `dist/scene/arenaclub.mjs`, `dist/assets/arena-club/`, `tools/venues/arena/` | The Grand Gala Arena dressed for real ("The Grand Gala Arena dressed for real", above): THE GRAND GALA AWARDS, its photographic materials, the duck with the trophy on the pool's floor, the stage's wall with the trophy's niche and the doors, the opera boxes, the grandstands, the champagne bar, the ice swan, the press pen, the orchestra, the royal box and the pictures with our characters, round what moves (scene/arena.mjs), from the game's own plan (`plan.mjs`); the classic arena stands in until it loads |
| `dist/scene/aquaticclub.mjs`, `dist/assets/aquatic/`, `tools/venues/aquatic/` | The Aquatic Centre dressed for real ("The Aquatic Centre dressed for real", above): the hall round the game's board, clocks, flags and crowd; the scripts that make it; the classic hall stands in until it loads |
| `dist/scene/crowd-models.mjs`, `dist/assets/crowd/`, `tools/blender/crowd_bake.py` | The crowd of Meshy spectators (`ModelCrowd`): five bodies baked sitting and cheering, 450 triangles a pose, instanced, each shirt its own colour; the dressed Aquatic Centre's stands |
| `dist/scene/officials.mjs`, `dist/assets/models/official-*.glb` | The Aquatic Centre's Chief Judge and Starter, seated at the officials' table on their clips (JudgeWatch, StarterGlare) |
| `dist/scene/discoclub.mjs`, `dist/assets/disco/`, `tools/venues/disco/` | The Aqua Disco dressed for real ("The Aqua Disco dressed for real", above): the room round what moves to the beat (scene/disco.mjs), the DJ and bartender models, the Coach Cam's ceiling; the scripts that make it; the classic disco stands in until it loads |
| `dist/scene/lagoonclub.mjs`, `dist/assets/lagoon/`, `tools/venues/lagoon/` | The Sunset Lagoon dressed for real ("The Sunset Lagoon dressed for real", above): the game's live parts round the model, which follows the game's sliding hour; the scripts that make it; the classic lagoon (`scene/lagoon.mjs`) stands in until it loads |
| `dist/scene/kidspool.mjs`, `dist/assets/kids/`, `tools/venues/kids/` | The Kids Pool dressed for real ("The Kids Pool dressed for real", above): its morning light (`KIDS_LOOKS`) and the game's live parts round the model; the scripts that make it; the classic pool (`scene/kids.mjs`) stands in until it loads |
| `dist/scene/senior.mjs`, `dist/scene/senior-view.mjs` | Senior Aqua Fit's builder (the conservatory, the garden, the pool's mosaic and marble, the lounge, the spa, the props, the roof for the Coach Cam, the sun's shafts and its shadow grid; photographs from `dist/assets/senior/` drawn into painted stand-ins once they load); the seniors' wheelchairs on screen and what a senior in one plays (`seatState`: Sit, WheelPush, StandUp) |
| `dist/dance.mjs`, `dist/music.mjs` | The Aqua Disco's beat (the routine of three dance clips at 120 BPM, on the shift's clock) and the songs of their own: the disco's, the Kids Pool's, Senior Aqua Fit's tea dance, the Lazy River's calypso, the Wave Pool's surf rock and the Rooftop Pool's deep house, built round the drops the simulation plans (`roofScore`, `roofSection`; `SONGS`: the scores, pure, and the player that keeps the one the shift names on its clock through a PoolAudio) |
| `dist/tuning.mjs`, `dist/bisect.mjs` | The URL switches for isolating a crash, and the crash hunt's plan and state (pure); the scripted runs themselves are in `dist/app.mjs` |
| `dist/week.mjs`, `dist/week-ui.mjs`, `dist/marina.mjs` | The week (pure: chapters and their goals, the pool ladder and the week's draw, the bands of difficulty and the smoothed levels, the incident director, cards, wishes, pay, perks out of the Date Fund, the coach's gear, the save and what lasts across runs), its screens (the menu card, the shift picker, the shop, the week on the results, the coach's locker) and Marina's scenes (the invite, the date with a new pool, the story's ending and its credits, the rain check; stills, and the videos that replace them) |
| `dist/gfx.mjs` | How hard the game drives the graphics on a device (pure): the quality the player chose in Help (Auto, Low, Medium, Standard, High, Ultra) and a 60 fps cap on a touch device with WebKit. The pixel budget, the governor and the crash tiers are still in the module but off since 16 October 2026 (only the played hunt draws at tier 2) |
| `dist/hunt/lunch-rush.json` | The shift that crashed an iPad, as the recorder kept it: what `?bisect=shift` plays back in every test (`replay-check.mjs` plays it through) |
| `dist/platform.mjs`, `dist/achievements.mjs` | The game's side of Steam: a bridge to the desktop app that does nothing in a browser (achievements, rich presence, quit), and the twenty achievements as pure rules (what earns each, kept on the device, told to Steam when it is there) |
| `dist/name.mjs`, `dist/channel.mjs`, `tools/set-name.mjs`, `tools/qa/` | The game's name in one place and the command that renames it (`name-check.mjs`); the build's channel (`steam`, `steam-review`, `desktop-test`, the web) that locks the developer features in a Steam build; the Windows tester that plays the packed app (`tools/qa/README.md`, `.github/workflows/steam-qa.yml`) |
| `desktop/` | The Steam build: an Electron window around `dist/`, the Steam calls, the progress file for Steam Cloud, packing and SteamPipe scripts, and the notes for Steamworks. Its own README says how to run and build it |
| `docs/incidents.md` | Every incident, how a shift picks them today, the level-by-level table and the proposed director |
| `dist/scene/menu-stage.mjs`, `dist/title.mjs` | The main menu's 3D stage (the Old Town Baths before the doors open: the painted wall, the deck, the mirrored pool, the coach pacing, the doors opening on START) and the title screen around it (the guests behind the doors, the buttons' sounds, Settings, Credits, the tips, START's LOADING %) |
| `dist/story.mjs`, `dist/cinematic.mjs` | The Ocean Fund's rules and the intro and ending scenes as data (pure), and the small full-screen cinematic player |
| `dist/crashlog.mjs`, `crashlog-hooks.mjs` | The crash log: breadcrumbs, errors, reports and GitHub issue links (pure), and its browser wiring (window errors, console, visibility, WebGL loss, Web Locks) |
| `dist/trace.mjs`, `dist/scene/footprint.mjs` | What the crash log is fed: the shift's diary (what changed in the simulation, in plain words, one line per change: the coach, the rescue, the rings, the swimmers in trouble, each running incident's stage through its own `describe`, the gear, the pool closing, a stage that has gone on too long, the shift's plan and a periodic pulse of where everything is) and the scene's footprint (nodes, meshes, lights, an estimate of the GPU memory for geometry, textures and shadow maps). Both pure |
| `dist/report-send.mjs`, `netlify/functions/report.mjs` | Sending a crash report to the developer: the device code, the player's say on sending by themselves, the POST (pure, with the fetch handed in); and the Netlify Function that keeps reports in Netlify Blobs and gives them back by device code |
| `dist/playtest.mjs`, `dist/replay.mjs`, `tools/replay.mjs` | Playtest mode (`?playtest`): the switch, the live copy's sender and the notes on what has been played and seen (pure); the recorder that makes a shift replayable (pure); and the command line that plays a recorded shift again, headless, and prints its diary |
| `tools/crash-triage.mjs`, `docs/crash-watch.md` | The crash watch: the reader that lists what the creator's devices have sent and sorts it (a crash, an error, a stuck incident, a flag, a hunt test), and the brief of the scheduled watch that was tried and stopped (kept for what it learned) |
| `tools/webkit-run.py` | Runs the game in a real WebKit (WebKitGTK, installed with apt) under a virtual display and prints the web process's memory and the game's state each second, and why the process ended if it did ("Running the game in a real WebKit", below). It has the same JavaScript engine as Safari, not the iPad's graphics or memory limits. |
| `dist/stamps.mjs` | Where a save's stamp goes when another is up: added together, or stood clear; and the small words that rise from the deck, never two on each other (`moments-check.mjs`) |
| `dist/version.mjs`, `stamp-version.mjs` | The build's identity (`dev` locally, the commit on Netlify) and the script that stamps it |
| `dist/assets/` | Bundled Three.js, rounded-box helper, the glTF loader with its two helpers, license, `fonts/` (the five font files and their licence), `models/karen.glb` and `audio/`; `coach-panic.glb` for Coach Waters, the five `swimmer-*.glb`, the cannonball men's `carl.glb` and `leopard-man.glb`, the fish kid's `fish-kid.glb` and the fish, `fish.glb` |
| `*-check.mjs`, `check-bot.mjs`, `check-helpers.mjs` | Deterministic regression and CPU scene checks; the coach bot and helpers they share |
| `artifacts/game-progress.md` | Historical sprint notes; some pending statements are historical, not current status |
| `artifacts/final-evidence.md` | Latest gameplay sprint verification record |
| `.openai/hosting.json` | Existing Site identity and static publishing directory |

Controller inheritance is `CoachController → SanitationController → RescueController → ChaosController → PoolSimulation`. Each incident module implements the same small hook interface (`init`, `isActive`, `start`, `update`, `interactions`, `returnItem`, `waterMission`, `onSwimStep`, `hint`, `panel`, `tag`, `alert`, and so on), so systems never reach into each other. Interactions are ranked options (`kind`, `label`, position, `rank`, `run`); E runs the lowest rank, and incident tiers outrank routine service. The simulation emits events consumed by the presentation layer. Keep render animation from accidentally advancing gameplay state. The app uses a 60 Hz fixed simulation update; movement uses acceleration/braking, gravity, and simple collision proxies rather than a general rigid-body engine. The seeded simulation enables reproducible checks.

World X/Z directions differ from screen directions: screen right maps to +Z and screen up to +X. Reuse `screenMovement` and shared spatial definitions instead of applying ad hoc coordinate fixes.

### Run locally

From the full source checkout, serve the static directory over HTTP:

```sh
python3 -m http.server 8000 --directory dist
```

Open `http://localhost:8000` (or run `npm start`). Do not open `index.html` through `file://`, which can block ES-module loading. No dependency installation or build is needed to play. Adding `?coach=classic` brings back the coach built from balls and boxes (see Coach Waters), and `?swimmers=classic` the swimmers (see The swimmers' models). Adding `?debug` to the URL exposes `window.__pool` for fast-forwarded repros and screenshots: `play(level)`, `step(seconds, drive)`, `end(score)` (finish the shift with a score), `coachCam(on)`, `unlockAll()`, `lockAll(on)` (see the star-gated map), `progress(n, stars)` (records as if levels 1..n were cleared), `menu()`, `select(level)`, `selectDrill(id)`, and read-only `sim`, `world`, `moments`, `records`, `selected`, `map`, `crashlog` and `playtest` (its parts: `on`, `coverage`, `live`, `recorder`, `open`, `close`, `flag`, `trigger`). Adding `?locked` previews the real star-gated map while `UNLOCK_ALL` is on.

### Crash log

The game keeps a black box of its own (`dist/crashlog.mjs`, wired to the browser in `dist/crashlog-hooks.mjs`), so that when it breaks on someone's device the report says what broke, where, on what, and what the game was doing, without anyone having to describe it. It exists because a shift once stopped when an incident kicked in and there was nothing to read afterwards.

- **What it records.** Uncaught errors and rejected promises; every error in a stage of the frame loop or in a single event; a lost WebGL context; three.js's own errors (a shader that did not compile) and every other console error or warning as a breadcrumb; a page that vanished in the middle of a shift (a tab crash, running out of memory, a freeze that ended in a forced close). The next launch can tell because that page's Web Lock is gone; a page in the background, one that closed, or one still running in another tab is not a crash. Also: how the frames are going and the GPU, scene and heap counts every 10 seconds and a few seconds after every save or incident (draw calls, triangles, geometries, textures and programs the GPU holds; the nodes, meshes, skinned meshes and bones, lights and shadow maps in the scene and an estimate of the megabytes their geometry, textures and shadow maps take; particles, people and page elements: a count that only climbs from shift to shift is a leak; the drawing surface's size, how many samples the browser really gave it and an estimate of the megabytes it holds (`surfaceMB`: 2322×1516 multisampled four times is about 148, without about 54) and the WebGL version are in the device line, and every resize of the page and of the visual viewport is a line of the trail with the surface's size then), the shift's state every 2 seconds (level, venue, lighting, view, clock, score, active incidents, the rescue's stage, where the coach is and what he carries, how many people are in each status, the shift's seed) and a trail of breadcrumbs (shift starts, every event the simulation reports with what it carries except the endless ones, pauses, view switches, world builds and how long they took, the player's clicks and presses of E, and any frame that took over 0.7 seconds).
- **The shift's diary.** `dist/trace.mjs` looks at the simulation after every frame and writes one plain line for each change that matters, so the last minute of a crashed shift reads like a story instead of a stack: `t7s swimming carrying lifering @-4.4,0`, `t7s life ring 0: coach → victim #1`, `t7s #1 Coco (intermediate) swim → exit (water)`, `t8s climb`, `t10s rescue over`, `t17s life ring 0: victim #1 → deck @-8.9,-0.2`. It follows the coach (what he carries and whether he is on the deck, in the air, diving, swimming or climbing), the rescue (stage, kind, who), each life ring, the incidents running, a cleanup in the water, and every swimmer in trouble or on an odd status; ordinary arrivals, swims and departures write nothing (a whole idle shift is a handful of lines). It only reads the simulation (a check proves the same rescue ends in exactly the same state with and without it), and if it ever throws it switches itself off with an error in the log instead of touching the game. `trace-check.mjs` drives it through a real rescue.
- **Where it lives.** Only on the device, in `localStorage`: `pool-panic.crashlog.v1` is the list of launches and `pool-panic.crashlog.v1.<id>` holds one launch each (so two tabs never overwrite each other). The last eight launches are kept (the ones that went wrong outlive the clean ones), each within 90 KB and 400 breadcrumbs (a playtest keeps a bigger budget: see Playtest mode). Saves, incidents, rescues and errors reach the disk at once (the page may be about to die); everything else within half a second.
- **Getting a report to the developer.** After a crash the next launch opens a dialog with the report: **Send report** (one tap: it goes to this site's own `/api/report`, see below), **Copy report** (paste it into the chat) or **Report on GitHub** (opens a prefilled issue in `larvuz2/poolpanic`, with the whole report on the clipboard because the link carries a shortened one). The Help dialog has "Open the game log" any time (it can send the log of a shift that did not crash, too), and `?log` opens it on load. An error that stops a shift opens the same dialog on the spot, with Restart and Back to the map. The box *Send crash reports by themselves from now on* is ticked the first time and is the player's say: tap Send with it ticked and every later report from this device goes by itself at the next launch (a toast says so; one that cannot be sent stays on the device and the dialog offers it as before), untick it and none does. Sending is only offered on a page served over http(s), never in the desktop app.
- **What is sent, and what is not.** The report as the dialog shows it (the build, the device's browser, screen and GPU, the error, the game's state and the diary) and the raw launch it was made from, nothing else: no name, no account, no address, no cookies; the server keeps the browser's user-agent line and never the IP address. The *device code* (eight characters, e.g. `K7Q2M5XA`, made on the device the first time it is needed and kept in `pool-panic.reports.v1`) is the only label: the reports a device sends are found by it. Anyone who knows the code can read that device's reports, so it is shown only in the dialog (with a **Copy code** button, to paste into the chat: reading letters out by voice goes wrong) and in the header of a report that is copied or sent.
- **Reading what a device sent (the developer's side).** `netlify/functions/report.mjs` is a Netlify Function at `/api/report` (the site's `[functions]` setting is in `netlify.toml`) that keeps each report in Netlify Blobs, at most 40 per device (the oldest go), and answers plain GET requests, so anyone who can open a URL can read them: `GET /api/report?device=K7Q2M5XA` lists them newest first, `&latest=1` is the newest as Markdown, `&id=<launch id>` one of them, and `&format=json` the raw record. Sending is limited (a size cap, 40 new reports an hour per device, 400 new reports and 2400 replacements of a report already held an hour for the whole site) and never takes the game down; a server that is not Netlify (`npm start`) answers the POST with an error and the dialog says the service is not there. Set `REPORT_ADMIN_KEY` in Netlify (Site configuration → Environment variables, with the **Functions** scope, then redeploy) to also list every device's newest reports at `?admin=<key>`; without it that path answers 404 as if it did not exist. There is no expiry and no delete endpoint: a device keeps its newest 40 reports, and test records can be removed in Netlify's Blobs page. `report-check.mjs` drives the function against an in-memory store and `report-send-check.mjs` the game's side.
- **Stopped is not crashed, in a Steam build** (24 December 2026). Steam's own STOP button, the task manager and a power cut end the game in the middle of a shift and leave the same trace as a crash, so the next launch said "The game had a problem last time", to a reviewer who had only pressed STOP too. The desktop app knows when its page really died (`render-process-gone`) and tells the page that takes its place (`desktop.crashed`); without that, a Steam build drops a launch that only ended, with no error in it, from what it offers (`dismissStopped`; it stays in the log). A tester build and the web still offer it. Checked by `crashlog-check.mjs` and `desktop-check.mjs`.
- **Errors no longer stop the game by themselves.** Each stage of the frame loop is guarded (`stage()` in `dist/app.mjs`): drawing, tags, alerts and the HUD log their error and are skipped, and each event in a batch is handled on its own. Only the simulation throwing, or a stage that fails for 1.5 seconds straight, pauses the shift and shows the report.
- **Which build.** `dist/version.mjs` says `dev` from a checkout. Netlify runs `node stamp-version.mjs` before the checks (see `netlify.toml`), which writes the commit, deploy context and branch into it, so a report names the exact build.
- **Reading one.** A report is Markdown: the build, device (user agent, viewport, pixel ratio, GPU, the drawing surface, cores, memory), the game's state, each error with its stack and the game state at the time, and the timeline (the newest 400 breadcrumbs, each with the seconds since the page opened and, in the diary's lines, the shift's own clock). `?debug` exposes `window.__pool.crashlog` for QA; `crashlog-check.mjs` drives the whole thing with a fake browser.

**Isolating a crash on a device.** A report says where the game stopped; these URL switches say why, by taking one suspect out at a time (add them to the address, e.g. `?nosound&dpr=1`; `dist/tuning.mjs` lists them): `nosound` (the audio never starts), `dpr=N` (cap the pixel ratio at N instead of 1.7), `noshadow` (no shadow maps), `noparticles` (no splashes, sparkles, bursts or confetti), `nohands` (no first-person hands layer), `nohall` (the indoor hall and roof stay hidden), `nolights` (no point or spot lights), `nopoints` (no glow points), `noaa` (no antialiasing), `nomodels` (no character model is fetched or drawn: the classic coach, swimmers, kid, Carl, fish and Karen, for this page only, where `?coach=classic` and `?swimmers=classic` are remembered), `overview` (the overview camera whatever the setting), `norender` (the 3D scene is updated but never drawn) and `nosync` (it is neither updated nor drawn: the simulation and the page go on), the last two to tell a crash in the graphics from one in the script, `notags` (no tag, bubble or label over the pool) and `nolog` (the crash log saved every 5 s and not every half second, and a playtest's log sent only when the shift is over), the two that are not graphics, and `safe` (all of them but `dpr`, `overview`, `norender` and `nosync`). The crash hunt gives a test the same words, and a number as `dpr=1`. The switches show up in a report's `Page:` line.

Two scripted runs make a crash easy to hunt on the device itself. Both play level 10 in the Coach Cam with the player idle (Carl's cannonball, then the fish kid) and show a banner on top:

- `?trial` plays it once with whatever switches the address carries (`?trial&noshadow`) and says whether the page survived (`?trial=shift` plays the recorded shift of the 45-second crash below instead).
- `?bisect` runs the whole plan in `dist/bisect.mjs` (`?bisect=hands` runs the hands plan below), one switch per test (everything on, the character models off, then each other suspect off, then all off), reloading between tests. The state lives in storage, so a test whose page dies is counted as a crash by the next page; open the same address again after a crash and it carries on. At the end it lists the results with a verdict ("the crash went away with: …") and a **Copy results** button. `?bisect=reset` starts over (`?bisect=shift` runs the shift plan below).

**The hands crash (Safari).** The crash hunt found that the Coach Cam's first-person hands layer crashed an iPad's Safari about 45 seconds into every Coach Cam shift, whatever was happening (with the hands off, or in the overview, nothing crashed; the earlier suspects made no difference). It is a second render pass (`CoachCam.render`: clear the depth, draw the arms and the held item with their own camera and lights), and no GL object is created per frame in it, so the cause is on the device. Until it is understood, Safari's engine (every browser on an iPhone or iPad) plays the Coach Cam without the hands (`isWebKit` in `dist/tuning.mjs`, a toast says so); `?hands` turns them back on. `?bisect=hands` runs a second plan that looks inside the layer, one change per test: no depth clear (`handsnodepth`), no shared reflections (`handsnoenv`), no lights of its own (`handsnotorch`), unlit colours (`handsbasic`), and drawn in the room's own pass (`handsinline`: the hands become children of the room camera, scaled to give the same picture, with no second render at all).

**The 45-second crash in a played shift (October 4, 2026), not understood yet.** The playtest (below) was played on an iPad Pro in Safari 26.6 (a 1366×892 page at 1.7 pixels, a 2322×1516 drawing surface, the overview, the character models) and the tab was killed five times in eight minutes (Safari reloaded the game within a second each time). Four were in a shift, **46.4, 46.1, 44.0 and 43.4 seconds after the go**, on levels 4, 7, 2 and 2 (three with an incident forced from the panel, and one, a level 2, a plain natural shift), and the fifth as the page came back from the background during a level 2 countdown (a tab killed while hidden looks the same); the 30 s shift of level 1 went through. The shifts play again exactly in Node (`tools/replay.mjs`: every checkpoint matched), so the simulation is not what stopped. What the log of the last seconds shows: the frame rate fell from 79–84 with nobody on the deck to 37–46 with eight to twelve skinned characters; the scene's own counts were flat (geometries, textures, programs, the megabytes they hold); and the crash came shortly after the first customers lost patience, which is just the time at which that happens, so it says nothing more than the clock. The menu is no evidence of safety: under the map the 3D scene is not drawn at all (`covered` in `frame()`), so the minute the creator spent on the title with eight models there cost the GPU nothing. What was checked instead, in Chromium (software WebGL): across a shift the GPU is called about 330 times a frame (583 matrix uploads, 307 vertex-array binds, 7 bone-texture uploads) and creates nothing per frame; the JS heap and what the renderer holds stay flat. The music makes about 70 Web Audio nodes a second (a new buffer nine times a second among them); they now disconnect themselves when they end and share one noise buffer (`dist/audio.mjs`), which is a guess made because the crash comes at much the same time whatever the scene holds, not a finding. To find it on the device, `?bisect=shift` (add `&playtest` to read it from here as it runs) plays the shift that crashed the iPad again in every test, in the overview: the level 2 of 4 October as the playtest's recorder kept it (`dist/hunt/lunch-rush.json`: the level, the seed and every input with the tick it came before), fed to the simulation through the game's own frame loop, so every test plays the very same shift (in Chromium it matches the recording at every checkpoint) and the tests differ in one switch only; the recording is of a shift that was played, with swimmers in the water, and it lasts 46 s, so the shift goes on idle after it until 56 s from the go, a long way past 43 to 46 (`?bot` plays a level 3 instead, with a bot that every 0.7 s sends the swimmer who has waited longest to the emptiest lane that will have them, from a seed that stays playable for 75 s, for when a recording is not wanted; a page that cannot fetch the recording does that too). The tests are: everything on, then the pixel ratio at 1, the 3D scene updated but never drawn (`norender`), the 3D scene not even updated (`nosync`; between them they tell the graphics from the script: a crash that survives `nosync` is in the simulation, the page or the log), the character models off, shadows off, antialiasing off, the hall off, particles off, extra lights off, all of them off, and the first test again. What a replay cannot give is the player's own touches on the page (the cards and lanes): if the replayed shift does not crash and a played one does, that is where to look next. The page holds the screen awake (the Screen Wake Lock), counts only the time it is in front of someone, presses play again if the page was hidden, and leaves a test it could not play through as `unclear` rather than `ok`. Safari reloads the page by itself after a crash and the plan carries on; at the end it lists the results with a verdict. `?trial=shift` plays one such shift with whatever switches the address carries.

**Running the game in a real WebKit (5 October 2026).** The sandbox has Chromium, but a real WebKit can be had too: `apt-get install` of `libwebkit2gtk-4.1-0`, `gir1.2-webkit2-4.1`, `python3-gi`, `xvfb` and a few more (the list is at the top of `tools/webkit-run.py`) gives WebKitGTK 2.52, the same engine family as Safari, which `tools/webkit-run.py` runs the game in under a virtual display (software GL, so a few frames a second; a PulseAudio null sink lets the page's Web Audio really run, `--audio`). It prints the web process's memory every second and says why the process ended. What was run, with `?trial=shift` (the shift that crashed the iPad, played by the recorder's inputs): the whole 56 s shift drawn (a 640×400 window, Web Audio running, 270 s of wall time) and the whole shift undrawn (`norender`, real time, Web Audio running with about 70 nodes a second that all end and are let go of); in none did the web process die, and its memory stayed flat after the first half minute (about 1.1 GB drawn, 0.9 GB undrawn: most of it the software renderer and the JIT). So the game's script, its DOM, the diary and the log, and Web Audio do not kill a WebKit 45 s into this shift. What this cannot say: it has none of the iPad's graphics (Metal, the GPU process) and none of iOS's memory limits, and a hunt nobody touches probably never starts the iPad's audio (Safari wants a tap first; not checked on the device), so the audio that ran here may not run there. The cause, if it is the iPad's, is in what only the iPad has. One lead, **not established**: Apple's developer forums and the three.js and Home Assistant trackers have reports of the iPad's GPU process (`com.apple.WebKit.GPU`) being killed for memory (`highwater`, 316 to 522 MB on a 4 GB iPad; `MREExceptionAdvisoryLimitActive` on an iPad Pro in iPadOS 26), and the game's drawing surface is large (2322×1516: four-times multisampling alone is an estimated 107 MB, about 148 MB with the buffers that are presented, before a texture is counted; estimated, not measured); the hunt's pixel-ratio-1, no-antialiasing and everything-off tests are the way to find out, and the iPad's own record (Settings, Privacy & Security, Analytics & Improvements, Analytics Data: a `JetsamEvent` or `com.apple.WebKit…` entry from the minute of a crash) would name the process and the reason. **Parked on 5 October 2026, at the creator's word: the game is for Steam, which runs the desktop app and not a web page, so it is tested there, on their Mac and their Windows PC (`desktop/README.md`, "Test it on your Mac or Windows PC"), and the iPad hunt stops here.** Nothing found says the desktop app has the crash: its own Chromium (Electron 44, Chromium 152) played the hunt's shift through 57 s in this sandbox (software drawing, the scene updated but not drawn) with the renderer's memory flat at about 440 MB. What would bring it back: a web demo that has to run on phones and iPads, or a Mac or Windows report of a page dying about 45 s into a shift. The hunt (`?bisect=shift`), the switches, the beat and the surface lines in the log are all still in the game.

**Unparked on 12 October 2026: the game has to work in the browser too.** The iPad died three more times in four minutes on 12 October, 41.7, 46.3 and 43.6 s after the go (levels 2, 2 and 6, the last in the Coach Cam), each launch drawing lighter after the one before had died (`dist/gfx.mjs`): a 1749×1142 surface with antialiasing and shadows, then 1464×956 without antialiasing (about 21 MB), then 1237×808 without antialiasing or shadows (about 12 MB). The frames came at 45 to 61 a second. So neither the number of pixels, nor antialiasing, nor shadows is the cause, and the GPU-memory lead above is answered: it is not the drawing surface. What is left is in a played shift and not in a menu: the clock is the time the 3D scene has been drawn (the music, which also plays on the menu, has run 26 to 152 s when the page dies; the shift, 36 to 46 s), and one page that played a whole level 1 first died 36.6 s into the level 2 after it, sooner than the rest. The suspects left: the character models (skinned, their bones uploaded every frame; the lightest tier, which the iPad reached after the third crash, takes them out), the splashes, the tags over the swimmers (page elements whose text, classes and place are written every frame), the sound (Web Audio, which Safari only starts after a tap, so the hunt left alone above never had it), and the playtest's log (saved to the device's storage up to twice a second, up to 240 kB a time, and sent every few seconds). `?bisect=play` (with `&playtest`, to read it from here as it goes) hunts them with a person playing: each launch takes one out (`PLAY_PLAN` in `dist/bisect.mjs`: everything else on, then sound off, classic characters, no tags (`notags`), the log saved every 5 s and sent only after the shift (`nolog`), no splashes, then all of them), all at the graphics of the lightest crash so far (tier 2), and a note in a corner counts the seconds. A test passes when a shift has been played 62 s with the page in front; a page that dies in it is a crash, and the reopened page goes on to the next test; a shift that ends sooner, or a page sent to the background, counts nothing and the test is played again. The iPad's own record of a kill (Settings, Privacy & Security, Analytics & Improvements, Analytics Data: a `JetsamEvent` from the minute of a crash) would name the process that died and why, if the creator can find one. **Parked again on 13 October 2026**, at the creator's word: the game is for Steam, so it is tested as the desktop app, and an iPad plays that app streamed from the Mac with Steam Link (`desktop/README.md`, "On an iPad"; Help's **On-screen controls: On** shows the walk pad and the action buttons for the mouse clicks Steam Link sends). `?bisect=play` stays ready.

**Graphics that stay within the device (11 October 2026).** The creator kept playing on the iPad's Safari, and the game kept dying "after the cramp": 11 of the 13 launches the iPad sent from 5 to 7 October stopped in the middle of a shift, 23 to 64 s after the go (a live copy that stopped and was never sent again: `tools/crash-triage.mjs` read those as clean until now, and now calls a copy that stopped mid-shift more than ten minutes ago a crash), always with the frame rate down at 32 to 46 and never with an error. The cramp is there because it comes at about that time in levels 2 to 5, and from the moment it starts the frame rate drops by a third. Measured here in Chromium over the whole recorded shift: the script's heap stays at 9 to 11 MB and the page's DOM flat, so the script is not what grows. What the device itself has shown: a second drawing pass and nothing else (the hands layer) killed it about 45 s into a shift. So the cause taken to be most likely, **not proven on the device**, is the graphics working flat out at the iPad's 2322×1516 surface, four times multisampled. What the game does about it now (`dist/gfx.mjs`, `gfx-check.mjs`): on a touch device with WebKit it draws at most about 2 million pixels (1750×1143 on that iPad, 1.28 pixels a point instead of 1.7, about 57% of the pixels) and at most 60 frames a second (its menu ran at 108 to 111 on a 120 Hz screen). A governor watches the frames of a shift and, every two seconds under 45 fps, takes 15% off the resolution, down to 70% at most, and never back up in that page. On any device, a shift being drawn leaves a mark on the device (`pool-panic.gfx.v1`, not a save key: it stays on the device), taken away when the shift ends or the page is hidden or closed. A launch that finds the mark still there knows the last page died in a shift, goes down a tier and says so in a toast. The tiers are: no antialiasing and fewer pixels, then no shadows, then no splashes (since 15 October 2026 never the classic characters: the iPad had reached that tier and the creator saw the old swimmers in the week). A crash hunt or a trial is never counted and plays at tier 0, and `?gfx=reset` goes back to full graphics. The log says the tier and every step of the governor (`gfx` lines), so the next report says whether the crash went with them. Checked here: the plan, the tiers, the mark and the governor in `gfx-check.mjs`; in Chromium posing as the iPad (its user agent, five touch points), the boot line, a page killed mid-shift followed by a launch at tier 1 with the toast and without antialiasing, and `?gfx=reset`; on a desktop, the same pixel ratio as before. **Not verified:** that the iPad no longer dies, and the governor on a real device (the sandbox draws too slowly: every frame looks like a stall, which it ignores on purpose). Only the iPad's next playtests can say.

**The browser's pixels back (16 October 2026).** The creator asked for the pixel cut on the browser to go: "we have to make it work for browser, find a way". The iPad had died at every surface size it was given (12 October, down to 12 MB, without antialiasing or shadows), so the pixels were never shown to be the cause. Now every device draws at its quality's own pixel ratio (Standard: 1.7 a point, the iPad's whole 2322×1516 surface), the governor is off (`govern: false`), and a page that died in a shift no longer makes the next launch lighter (the mark is still kept, and the next launch's `gfx` line says the last page died). Kept: the 60 fps cap on a touch WebKit device. Two changes aimed at what is left on the leads list, neither proven to be the cause: the tags over the swimmers now write to the page only when their text, place or look changes, and measure their size only when their text changes (they had set every tag's style and read its size every frame, which makes the browser lay the page out again each frame); and the crash log saves at most every 2 s instead of every half second (5 s with `?nolog`). **Not verified:** that the iPad no longer dies. If it does, `?bisect=play&playtest` is the hunt for it.

**Graphics quality (11 October 2026).** Help's **Graphics** row, later Settings': **Auto**, **Low**, **Medium**, **Standard**, **High** and **Ultra** (what each draws now: [the quality levels](#the-picture-pipeline-and-the-quality-levels)). The choice is kept in the settings (`pool-panic.settings.v1`, so the desktop app keeps it too) and takes a fresh start, at once on the menu or as soon as the shift is over (antialiasing is fixed when the drawing surface is made). A page that died in a shift once capped whatever was chosen (the tiers, off since 16 October 2026). Checked by `gfx-check.mjs`. **Not verified:** how High and Ultra look and run on the creator's own graphics cards.

**On-screen controls (13 October 2026).** Below the Graphics row, Help has **On-screen controls**: **Auto** (the default: the walk pad and the Dash, Jump and Interact buttons show during a shift on a touch screen, `pointer: coarse`), **On** (they show whatever the pointer, and the panels make room as on a touch screen: for an iPad playing the desktop app through Steam Link, which sends its touches as mouse clicks) and **Off** (never). The choice is kept in the settings (`settings.touchpad`, `pool-panic.settings.v1`, which the desktop app saves), and is a class on the page (`touchpad-on`, `touchpad-off`; `dist/style.css`). Checked in Chromium with a mouse: with On the pad shows in a shift and holding ▶ walks the coach; with Auto it does not show.

**A second iPad report (October 3, 2026), not understood yet.** The game "broke" when opened in Safari on an iPad, with no report to read, and it has not been reproduced: there is no WebKit where the game is developed, only Chromium. What was checked instead: the merged build (Karen, the character models, the fish) plays 26 incident cases in Chromium without a page error, in the overview and the Coach Cam, in all four venues; the graphics and script memory it uses (the models add about 35 MB of textures and geometry) is far below what an iPad allows; and the source uses nothing newer than iPadOS 15.4 supports. Two changes were made on suspicion and cost nothing: the fonts are bundled (the Google Fonts `@import` could hold up the first paint when the network was slow or out), and `nomodels` was added to the hunt so it can rule the character models in or out. To find the cause the game needs a report from the device: **Copy report** in the crash dialog if it appears, else the **Copy results** of `?bisect` (open the game's address with `?bisect` on the end and let it run; it reloads itself between tests and carries on after a crash), and the iPad's iPadOS version.

**A third iPad report (October 4, 2026), not understood yet: the page dies after an incident.** The creator was playing (they did not note the level) and, after a cramp, took the life ring, jumped in, gave it to the swimmer and, when the swimmer got out of the pool, the app crashed; they said it crashes a lot after incidents. It has not been reproduced. What was checked instead, in Chromium (software WebGL): the whole rescue (the cramp, the ring from the wall, the dive, the swim, the handoff, the swimmer climbing out, walking to the bench and resting, the ring back on the deck, the swimmer going back in) played by a script through the game's own frame loop, in the overview and in the Coach Cam, without a page error, an error in the log, a stall or a frozen page; with the GPU really drawing every sixth frame, what the renderer holds stayed flat from the shift's first seconds to the end (27 programs, 239 geometries, 48 textures, the scene's nodes back to where they began once the particles had gone), so a rescue leaks nothing; and every event, particle and effect it sets off shares its geometry and materials. One real bug did turn up in that flow and is fixed: the coach climbs out of the water on the very side the swimmer walks to the bench by, and when he stood in the way a collision pushed the swimmer into the margin of the pool's keep-out box, where the guard against stepping into the water threw them 4.5 m back to the end of the pool, again and again, so they never reached the bench (`moveAlong` in `dist/sim.mjs`; `rescue-check.mjs` holds the coach in the way for the whole walk on levels 3 and 12). The fix is only for that swimmer on purpose: every other walker who is pushed into the same margin is still sent to the end of the pool as before, because changing that moves the whole game's balance (level 10's bot scores shift by thousands of points) and belongs to a tuning pass of its own. It is not a crash, though. So the cause is likelier on the device (memory or the GPU) than in the logic, and what was built is what finds it next time: the shift's diary and the scene's counts in the crash log, and **Send report** (see Crash log). After the next crash, open the game once more and tap Send (the dialog opens by itself at launch), then read out the device code the dialog shows.

### The shift's warm-up (4 November 2026)

The creator: "every time the dog enters, we see a small glitch, like the game lags for a second… I don't know if it's only that
incident or other incidents… now that we're going to have the dog's model, we have to make doubly sure the game is smooth." It was
not only the dog. Measured in Chromium (the longest frame in the six seconds after each incident was started, against 3 to 7 ms
before it): the dog 528 ms, the blackout 742, Carl 765, Karen 1,067; the fish kid none. Each was one new shader the graphics card
had to compile the first time something was drawn (`renderer.info.programs` grew by exactly one at each: the dog's shadow, the
splash target Carl aims at, the sprites of Karen's shouted words), and Karen's model was also fetched only when she first came.

Now the first frame of a shift draws everything once, unseen (`warmShaders` in scene.mjs, asked for by `resetActors`): every
hidden thing shown, nothing left out for being off screen, the shadows drawn, and one of everything an incident brings onto the
deck (`warmCast` in incident-view.mjs: the dog with his model, Carl and the fish kid with theirs, Karen's model, her words, a
puddle, a dizzy star, a glow), then the frame is drawn again as it really is before the page shows it. The game never throws a
material away, so the shaders stay compiled; the dog loads behind the menu (app.mjs), the macaws with the river, Karen (never
for the menu) with the first shift's warm-up, and a model that arrives later asks for another warm-up. After: the dog 3 ms, Carl 11, the blackout 11, Karen 14 (with the dog's model,
10 to 21 ms), not one shader compiled mid-shift. The cost is paid once, at the start of the shift: about 1.2 s for nine shaders on
this machine's software drawing, far less on a graphics card, and about 20 ms for each shift after. A new incident's visitor or
effect goes into `warmCast`. Not measured on the creator's machines. Check: `animals-check.mjs`.

### The dog and the macaws (4 November 2026)

The creator: "in the lazy river, we see some macaws flying, but they're blocky. Let's make the 3D model, rig them, and animate
them… the same as the other models. Also, the dog… ask GPT 2.5 and maybe add a reference character… add Coach Waters so it's in
the same world as the dog, and we rig it and animate it." Both were designed with GPT Image 2.5 (`openai/gpt-image-2.5/flare/edit`)
with Coach Waters' picture as the reference for the style (the same glossy toy-like 3D cartoon, the same big eyes), made into meshes
with Meshy 7 on fal, and rigged and animated in Blender by scripts of their own (tools/blender/README.md, "A dog and a bird of their
own"):

- **The loose dog** (`dist/assets/models/dog.glb`, 12k triangles, 0.65 MB; one closed skin painted in flat colours, `tools/art/people/mend_shards.py`: Meshy's
  mesh had come apart into shards, seen as dark flecks and holes; `dist/scene/dog-model.mjs`): a golden mutt with a cream
  chest, floppy brown ears and a red collar with a yellow tag, the colours of the classic dog he replaces. His own skeleton (23
  bones: the back, the neck and head, an ear each side, a tail of three, three on each leg) and his clips: Idle (looking about, tail
  wagging), Walk, Run (a trot), Sniff, Swim (paddling, head up), Shake and Leap. What he does picks the clip (`dogClip`: zooming,
  stealing and leaving run, following the coach walks, waiting by him wags, sniffing, swimming, shaking, leaping in and climbing
  out), the legs kept up with the floor by his speed; the fins or goggles he steals ride in his mouth on his head bone. The classic
  dog of balls plays while he loads and with `?nomodels`.
- **The Lazy River's macaws** (`macaw-scarlet.glb`, `macaw-bluegold.glb`, 8k triangles and 0.55 MB each, made whole like the dog;
  `dist/scene/macaws.mjs`): a
  scarlet macaw and a blue-and-gold one (two scarlet and a blue-and-gold circle the jungle), laid level for flight, eight bones, a
  wingbeat (Fly: the downstroke quicker, the outer wing trailing the inner) and a glide they ease into now and then. They load with
  the river; the classic birds fly while they are not in.

Checked: contact sheets of every clip from the side and a three-quarter view (the dog's Sit was dropped: his folded back leg tore
along the floor), and in Chromium the dog playing his clips through an incident at the Community Pool and the three macaws flying
over the river. Check: `animals-check.mjs`.

### Performance (3 November 2026)

The creator asked for a performance check of the web game and the desktop app, ranked fixes that are cheap and pay a lot, and the numbers
before and after. Measured in Chromium and in the desktop app (Electron 44) under a virtual screen with no graphics card (Mesa's
llvmpipe draws on the CPU, a few frames a second, so drawing costs are read as percentages, never as fps), the same 13-venue tour each
time, back to the menu between venues (`renderer.info`, the processes' memory, the JS heap, the main thread's time per frame from
`requestAnimationFrame`, the network). Five fixes went in; none changes the look:

1. **The graphics memory leak between venues.** Taking a venue down (`disposeScene`, scene/kit.mjs) freed each material's colour map
   but not its normal and AO maps, the pictures a venue's own shader reads (the deck's paint and AO, the crowd's body and shirt mask)
   nor the characters' bones; every venue visited stayed on the graphics card, about 65 MB a venue. Now every texture a material
   holds (its slots and its uniforms), every skeleton, and every picture of a dressed venue (`dressModel` puts them in the world's
   `textures`) and of the crowd are freed with the venue, and sent again if it is played again. Textures after the tour 251 → 84,
   the graphics process 1,553 → 1,208 MB; in the desktop app, after seven venues, 170 → 77 and 1,132 → 958 MB.
2. **Venues load when they are played** (`loadVenue`, `VENUE_LOADS` in app.mjs). All thirteen dressed venues used to load one after
   the other behind the menu at every launch (about 100 MB, most of it never played). Now the Community Pool loads at launch, START
   loads the shift's venue while the doors open (a few tenths of a second from disk; the doors take 3.5 s, and START waits for it 15 s
   at most before the classic look plays), and the week's next pool is fetched behind the menu (`prefetchNextPool`). Page memory at
   the menu 846 → 498 MB in the browser (JS heap 220 → 90 MB), 858 → 488 MB in the desktop app.
3. **No forced layout in a frame.** Every guest's tag read the view's size (`clientWidth`) just after the previous tag had moved,
   which made the browser lay the whole page out again, once a guest, every frame (`cameraBounds` alone was a third of the game's
   script time). The size is kept (`viewSize` in scene.mjs, forgotten on a resize and by a ResizeObserver) and the tags' top margin is a
   fixed one (`scoreboardBottom`, since the scoreboard went on 5 November 2026; it was read twice a second). The main thread's time per frame fell 22% on average over the 13 venues (11.9 → 9.2 ms on
   this machine, lower in every one).
4. **The crowd draws only the pose each spectator is in** (scene/crowd-models.mjs). The other pose used to be drawn shrunk to nothing,
   every triangle still processed: the Grand Gala Arena 617k → 426k triangles a frame, the Aquatic Centre 556k → 403k.
5. **Limit to 60 fps** (since 24 December 2026 "Limit frame rate", counted in frames: "The game's clock", below), a Settings switch on by default (`cap60`, `frameCap` in app.mjs, beside the touch WebKit's own cap): a 120 Hz
   Mac or a 144 Hz monitor drew twice the frames the game needs. Worked out, not measured: this machine's screen is 60 Hz.

Three more would pay but change the look, so they are the creator's to choose: no antialiasing on a high-DPI screen (−31% drawing time
at the Aquatic Centre), lighter shadows (almost the whole venue is drawn again for the sun's shadow map each frame; −20% with none),
and a Retina pixel ratio of 1.5 instead of 1.7 (half the pixels measured −29%). Not measured here: real frame rates on the creator's
Mac and Windows PC. The report with its charts is the "Pool Panic Performance Pass" page.

### The game's clock (24 December 2026)

The creator said it a third time: "whenever we have incidents… I see a lag for a bit". The two passes above had found everything that costs a frame; this one found that the lag was not a slow frame at all but an **uneven picture**, and made the clock itself (`dist/pace.mjs`, pure, `pace-check.mjs`) smooth on every screen.

**What was uneven, and by how much** (a guest walking at a steady pace, steps from picture to picture, in a made-up clock with real-looking jitter; the check prints the table):
- *Slow motion and hit-stops.* `slow` 0.4 for 0.45 s, a first sighting 0.18 for 1.25 s, and a 0.07 to 0.15 s freeze for every save: the picture moved 24 times a second, or 11, or stood still, at the very moment something came. **Out of play** (`MOMENT_FEEL`, README "Incident moments").
- *Ticks and frames never met.* One tick is drawn as it is, so a screen at 72, 75, 90, 100, 144 or 165 Hz showed a step of 0, 1 or 2 ticks (up to ±100% of the step); a 60 Hz screen's frame times (16.2, 17.1 ms) put a frame with no tick and then one with two now and then, the commonest "stutter" of all.
- *The limit drew at 37.5 fps on a 75 Hz screen* (it skipped a frame when less than 13.67 ms had passed), 45 on a 90 Hz one (the Steam Deck OLED), 50 on a 100 Hz, 55 on a 165 Hz.
- *A stall was made up in a lurch* (the frame after a 200 ms stall ran several ticks at once, and the next was long too).

**The clock now** (`FrameRate`, `FrameLimit`, `Pacer`, `Smoother`):
1. *The screen's rate is measured from the animation frames themselves* (a median and a slow average of the last intervals: a hitch, a window dragged to another screen, 59.94 Hz and a screen that varies its rate are all within it).
2. *The limit is counted in frames*: every nth, n the largest whole number that still gives 58 a second (60→60, 75→75, 90→90, 100→100, 120→60, 144→72, 165→82.5, 240→60), so the drawn frames are evenly spaced; a new n is taken only after it has held for 45 frames. Off draws every frame of the screen.
3. *Even ticks.* On a screen whose drawn frames come every k/60 s ("locked": 60, 120, 180, 240 Hz with the limit on, also 59.94) a frame is drawn on its last tick and runs as many ticks as its own time is nearest to (exactly k at the screen's own beat; one dropped frame is two ticks, which is where things really are), the part of a step an odd frame leaves over carried so ticks and time agree within 1% over a minute on a PC that cannot keep up; only a stall is forgiven (no frame runs more than 4 ticks, nothing is made up in a lurch).
4. *Drawing between ticks* on every other rate and for the highlight's slow motion: the world is drawn between its last two ticks, one tick behind (at most 16.7 ms between a key and the picture there; none on a locked screen, which is the common case and costs nothing). `Smoother` keeps the place each moving thing had at the tick before (`TRACKS`: guests with their pose values, the coaches and a crew's, the plant room's pendulum, the dog, Karen, Carl and the other visitors, the loose fish, the shark, the snow monkeys, the lost tubes, the waves, the ship's roll, slosh and loungers, the shift's own clock), and for the length of `world.sync`, `world.render`, the tags and the alert puts the in-between values into the simulation's own objects and the exact originals back in a `finally`; nothing is made per frame; a step over a metre (a teleport, a respawn, a bounce through a door) and a pose value that jumps are not smoothed; angles take the short way round; statuses and timers that only count are never touched. A frame's own time (`worldDt`: the camera's ease, the water's clock) is made of ticks, never of the screen's jitter.
5. *The coach's own turn* eased 0.3 a frame (faster the more frames the screen drew); it is 0.3 a tick now.

**Proof the simulation is unchanged**: `pace-check.mjs` plays every pool (15 of them) for 45 s of a shift with the coach bot, once plain and once with a capture before every tick and a blend and restore after it at a random alpha (digested before and after: every number, string and flag of the whole simulation): the same hash at every tick and the same state at the end. Co-op: a guest captures before each tick it plays and blends by its clock's remainder; a host plays as a single player does.

**What only a real screen can tell**: that it looks and feels better (this machine's drawing is software and 2 frames a second, so only the count of ticks, steps and blends is measured here, exactly), the true jitter of Chromium's frame stamps on the Mac and the Windows PC, and Steam's overlay and a mixed-rate pair of screens in full screen. The log says what the clock settled on: a `pace` line ("144 Hz screen, every 2 frames drawn, between ticks"), and `hitch` lines as before.

### Performance: the second pass (13 November 2026)

The creator: "analyze the full game and make it better in terms of efficiency and performance… whenever we have incidents appearing,
sometimes I see a lag for a bit". Measured the same way as the first pass (Chromium under a virtual screen, no graphics card, so
what is counted is the game's own work: script time by stage, what is sent to the graphics card, the page's style and layout work,
memory made and thrown away; never frames a second), with an incident started on purpose and the two seconds after it profiled.
No shader was being compiled mid-shift (the warm-up of 4 November holds). What was found, and fixed; none of it changes the look or
how a shift plays:

1. **A visitor's pictures were sent to the graphics card twice.** `sharpenTextures` walked the scene every two seconds and, for any
   picture not yet at the wanted sharpness (anisotropy), set it and flagged the whole picture to be uploaded again. An incident's
   visitor arrives with pictures the walk has not seen, so one to two seconds after Carl, the dog or Karen walked in, their
   pictures (1024² and 1536², up to 4.7 million pixels for Karen) were uploaded a second time in the middle of a frame: 8 to 20 ms
   here, and 1.3 s once at the Wave Pool under load. Now a picture already on the card is made sharper there (one
   `texParameterf`, `setSharpness` in scene.mjs; three.js is told through its own record, so it does not upload it either), a
   picture not sent yet just takes the number, and the shift's whole cast is sharpened before the warm-up frame is drawn
   (`warmShaders`). Pixels uploaded in the five seconds after an incident: 2.1 to 4.7 million → 8 to 18 thousand (small labels).
2. **Every element's style was worked out again every frame.** The cues' pulse (`--cue`, the glow of a guided tag or lane button)
   was written on the page's root sixty times a second; a custom property is inherited, so the browser recalculated all 2,600
   elements each time: 4.9 to 6.2 ms a frame. Now it is written only on the two places that can pulse, and only while something
   in them does (`cueFrame`): 1.1 to 1.4 ms a frame.
3. **The tags over the guests read the page.** Every frame, every tag looked its dozen parts up again, read its own text to know
   whether to measure itself, and was measured if hidden (a hidden tag is 0 wide, which read as "not measured yet"); each measure,
   coming after the tag before it had been moved, made the browser lay the page out again. And the alert's marker asked the page
   where the guest's tag was (`getBoundingClientRect`) every frame of every incident. Now a tag's parts are found once
   (`tagParts`), what was last written to each is kept beside it and only a change is written, a hidden tag gets nothing but its
   `hidden`, the tags that changed are measured together before any is moved (`placeTags`), and the alert takes the tag's place
   from where the game put it. The window's size is kept from the last resize (`windowSize`). Layouts forced from script: every
   frame → none in steady play, one when a new tag appears. The tags' share of the two seconds after Karen arrives: 23 to 33 ms →
   4 ms.
4. **The HUD rewrote itself eight times a second.** `updateUI` set some 120 texts, lists, flags and styles whether or not they had
   changed; each lane button's dots were written as HTML and parsed again (207 times in six seconds). Every write now goes
   through `put`, `putHTML`, `putFlag` or `putStyle`, which write only a change (0 to 2 parses in six seconds), and a lane button
   is looked for among the lane buttons, not in the whole page.
5. **Shaders worked out again every frame, with none compiled.** (a) A see-through material drawn on both sides is drawn by three.js
   in two passes, and flagged as changed between them: its list of a hundred settings made and compared twice a frame, for the
   dozen rings and puddles on a floor. A flat one loses nothing drawn in one pass (`forceSinglePass`, set by `tendMaterial` for
   flat rings, discs and planes with a plain material): materials rebuilt a frame 8 → 0. (b) three.js draws every shadow with one
   depth material and works it out again whenever the kind of thing changes (a character on a skeleton, a bench, the crowd): 5
   times a frame at the Community Pool, 10 at the Grand Gala Arena. The characters and the crowd now have a depth material each
   (`shadowKind`; the same shaders): 0. (What is left: a dressed venue's glass, twice a frame, which would change how it looks.)
6. **Nothing made new for everybody on deck, every tick.** The deck's contacts (deck-physics.mjs) made two lists, a function and a
   few objects for every guest sixty times a second, a tenth of all the memory the game used up while playing; the loose props made
   a list, a set and three objects a person every frame. Both now reuse what they have. The sums and their order are untouched:
   28 bot-played shifts (two in each of the 14 venues) end the same to the last bit of every place, score and mood. Memory made
   while playing: 1.20 → 0.85 MB a second; the heap in a busy shift 108 → 81 MB.
7. **The log's housekeeping is done between frames.** Its count of the scene (a walk over everything, every 5 or 10 s), a playtest's
   copy of the log and its saves to the device now wait for a moment the page is idle (`whenIdle`, and the crash log's scheduler in
   crashlog-hooks.mjs: a quarter of a second later at most; a new error is still saved at once; Safari, which has no such
   moment, saves as before). (A tester build's copy of the log, every 3 s, was measured: 1.3 ms at the end of a shift. Not the lag.)

And a way to find the rest, since the machine this is written on has no graphics card: **a frame far longer than the ones around
it leaves a line in the log** (`hitchWatch` in app.mjs, the `hitch` lines of a report): how long, which stages of the frame took
the time (`stageMs`), what incident was going on, and whether a shader was compiled or a picture sent to the card just then.
"Far longer" is measured against the shift's own recent frames (2.5 times, and at least 34 ms of work or 110 ms between frames), at
most one line every four seconds and thirty a shift, so a slow machine does not fill its log. A tester build sends them like the
rest of its log: after a play-through with the lag in it, the device's report says where it was.

With these, the frame an incident begins in costs about twice an ordinary frame of script here (20 ms against 11, most of it the
drawing; the sting, its sound and the new tag's one layout are the rest), not five to ten times, and nothing follows it a second
later. Not measured, as ever: the creator's Mac and Windows PC. Whether the lag they see is gone is theirs to say, and the `hitch`
lines are there to say what is left. Checked by `perf-check.mjs` (sections 6 to 12).

### Performance: the third pass, the page, the sound and the log (24 December 2026)

The creator, a third time: "this lag should never happen in the app" (the Mountain Hot Springs, when incidents come). This part is
everything in a frame that is not the 3D picture. Measured in Chromium under software drawing (counts and Chromium's own trace; times
on this machine mean little). What was found:

1. **The launch on a slow, clean PC.** The loader came off after 8 s whatever happened, so a first start that compiled shaders for
   longer showed the pool with its swimmers behind the menu. Now it comes off only when the menu's stage has drawn (or the plain
   backdrop is really up: no stage); the cap is 30 s from the page's start, and at the cap the stage is dropped first. The loader's
   spinner and words run on the compositor, and a line (`First start: getting the pools ready…`) comes up by itself after 5 s
   (an opacity animation with a delay: no script needed). The launch is told in the log, in order, as `launch` lines with the time
   since the page began: scripts run, models fetched, the 3D world built, the menu's stage built, each of the venue's warm-up frames,
   the stage's first frame, the loader off and why. Here (software drawing): world 1.0 s, stage built 1.7 s, warm-up frames 2.2 s +
   0.03 + 0.01, the stage's first frame 0.9 s. What the first menu frame does not need (the dog, the fin station, thirteen carried
   props, the week's next pool) loads behind it, one step at a time when the page is idle (`behind`, `runBehindMenu`); START runs
   what is left at once. `launch-check.mjs`.
2. **Forced layouts when something happens.** A streak's tier, a broken streak, the Date Fund's bump and a team's ring played their
   animation again by reading `offsetWidth` between two class changes: the page's style and layout worked out inside the frame of the
   save. `restartClass` removes the class and puts it back at the next frame.
3. **A guest's tag was parsed from HTML for every arrival**; it is cloned from one parsed tag now.
4. **The coach's prompt was shown and hidden again every frame** (two attribute changes a frame while nothing was near, each working
   its style out again); its `hidden` is written once.
5. **The map's three clouds drifted all through a shift**, invisible (opacity 0), three animations restyled each frame and three
   layers kept: paused out of the menu (`body:not(.menu) .map-sky`).
6. **Stickers were fetched but not decoded**; each was decoded when its first sticker or sting was painted. They are now decoded
   and kept behind the menu, three at a time when idle (`warmStickers`).
7. **Sound.** Every take of the recorded effects (229 files, about 41 MB decoded) is fetched and decoded when the audio starts, the
   menu's two songs and ambience (about 88 MB decoded) behind the menu: nothing else is decoded in play except the shift's ambience
   bed (a 20 s recording, 3.4 MB decoded) and its swimmers' layer, which used to start decoding on the shift's first frames; they are
   now asked for while the doors open (`audio.warmBed`, from `start`). Decoded sound held: about 130 MB, of which the menu's songs
   are two thirds (the first song is only for the launch: left in memory, because freeing it would be a garbage collection in play).
   An incident's sting makes a few dozen sound nodes in one frame (read, not timed); the voice limits hold (`sound-mix-check.mjs`).
8. **The film grain's layer** (a full-screen layer blended over the picture every frame, at 3% by default) is hidden when Settings
   puts it at nothing. At its default it is left as it is: the look is the creator's.
9. **Log and saves.** The crash log writes its session (42 KB normal, 187 KB in a playtest, 0.2 / 1.0 ms to make as text) every two
   seconds when the page is idle, 250 ms at the latest; a new error is saved at once. The desktop app's copy of the saves now looks
   every two seconds when the page is idle too, so a change waits at most 3 s instead of 2 s (a power cut loses at most the changes
   of the last 3 s; a closing window keeps its own last copy). The diary (`trace`) costs 3 µs and 0.13 KB a frame; it is left alone.
   A Steam build has no tester log and posts nothing; it keeps the local crash log, the diary and the `hitch` lines.

Left alone, and why: the page's per-frame style recalculation and layout (about one of each a frame, 0.3 and 0.15 ms here) come from
the tags, the prompt and the alert following things on screen; moving them to transforms would change how text is drawn. The
filters and shadows of the HUD are small and still. Checked by `hud-perf-check.mjs` and `launch-check.mjs`. Not measured: a real
graphics card, a 4K screen, the desktop app's disk.

### Performance: nothing made when something arrives (24 December 2026)

The heart of it, and the creator's own case: the hot springs with their monkeys, "a lag sometimes where we spawn some of the incidents".
Found with a rig that plays a recorded shift frame by frame and counts what each frame sends and makes (`tools/perf/`, its README; it ran
all pools on GitHub's machines). Before: 59 of 76 guests who walked in had a 1024 px picture and 580 KB of shapes sent to the card in their
first frame, in twelve pools of fourteen; one or two shaders were made about six seconds into every shift; the frame an incident arrived in
cost 8 to 17 times an ordinary one; and at 60 Hz a frame came with nothing moved about every second and a half. After, over 31 cases in 14
pools: frames with nothing moved 427 to 0, a guest's picture and shapes in their first frame none, shaders after the shift's start none.

1. **Bodies are made ahead** (`makeAhead`, the stocks in swimmer-models.mjs, onsen-view.mjs, senior-view.mjs, scene.mjs's particles): a few
   of each swimmer, kid, senior with their chair, monkey, Karen's words, one at a time in frames with time to spare (judged by what the frame
   has cost so far); an arrival takes one and shows it. A spare is in none of the lists the game picks from: the first version left the
   warm-up's guests in `clickables`, unseen, taking the clicks of the lanes behind them (found by an independent reading, not by a player). A model that comes late reaches
   the monkeys already out too (26 December 2026), one a frame, shown when ready: before, one out ahead of its model stayed a figure of balls.
2. **A shift's models are in before it starts.** START asks for everything the shift can show (`shiftLoads`: Karen, the dog, the cannonball
   man, the fish kid, the star, the venue's own people, the props, the fin station, what the coach carries) and the doors wait for it, 10 s at
   most. A wait longer than a third of a second says *Filling the pool…* (`#pool-loading`, `whenVenue`): before, a slow disk left the light
   through the doors standing with nothing on it. What still comes late (a failing disk) is compiled and sent far under the floor, never seen
   (`admitLate`), and the warm-up waits 2.5 s for it (`holdWarmUp`).
3. **The warm-up draws the shift as it is.** Shown hidden things add lights, and a shader is made for a number of lights; so after the
   all-shown drawing it draws twice more as the shift really is (three.js draws the shadows with the lights of the frame before), with a plane
   of every cut-out material. `renderer.compile` starts all the shaders together first, so the driver can work on several at once.
4. **A guest's shadow had the wrong material for up to two seconds.** The characters' own depth material (the second pass, 8b) was handed out
   by the look over the scene every two seconds, so each newcomer was drawn with three.js's shared one until then: a shader made in the middle
   of play the first time, and that shared material worked out again twice a frame. It is given at the first shadow now (an accessor on
   `SkinnedMesh` and `InstancedMesh`, scene.mjs), whoever made the thing. Looked for in all fifteen pools, 30 s of play each, started as a
   player starts them: no shader made after the start in any.
5. **The monkey's way** (`onsenRoute`): the walk round the springs asked a hundred corners twice whether a line was clear, sampling each with
   sines. It skips what cannot matter and remembers what each destination sees: 0.57 ms to 0.18, and the same path to the last digit over
   30,000 pairs (`onsen-route-check.mjs`, `--long` for all of them).
6. **Sounds are put together between frames** (`audio.defer`, `later`): the sting, the cheer and every effect are made one sound per task,
   under 30 ms late. So is the log's count of the scene, which walks all of it.
   **A body's outline is not worked out as it walks in.** To sort what it draws, three.js asks a character on a skeleton for the sphere round it at
   its first draw, and works it out bone by bone for every corner of the body: 4 ms for the dog, 16 for Karen. A visitor or a coach, who is never
   left out of the picture by it, takes its shape's own (`computeBoundingSphere`, scene.mjs). And the next spare is not made in the third of a
   second after someone came (`newcomer`).
7. **Models are never joined with the furniture** (`batchStatic`). With the models in first, the Rooftop's twenty glasses were models when the
   venue was built, their shapes in packed numbers; joining them stopped the shift from starting. Models, characters and a prop's stand-in are
   left out now, which also ended an old fault: Sharkfin Beach drew its lifeguard's hut twice, the plain one inside the model.
   **Nor what is hidden when the pool is built, nor what moves later** (26 December 2026, met while filming the store page: every Mountain Hot
   Springs shift had a stand-in monkey of balls baked among its stones, and the Gala's trophy turned round without its handles). A thing that
   moves goes in `liveProps`; `memory-check.mjs` plays every pool and fails if a joined piece was hidden or moves.
8. **The page's young memory is larger in the desktop app** (`--min-semi-space-size=32`, desktop/main.cjs): in the same 24 s of the hot springs it
   is collected 5 times instead of about 70, a quarter of the time in all, for about 50 MB more memory.

On this machine (software drawing, the script's time only) the monkey's frame went from 54.7 ms (16.6 times the usual) to 22.4 (3.6 times)
and the dog's at the Community Pool from 55 to 33 before points 4 to 6; what is left in it is the sting, the sounds and the monkey's first
steps, code met for the first time. Checked by `spawn-check.mjs`, `perf-check.mjs` (8b, 8c), `ordinary-frame-check.mjs`. **What only a real
machine can say:** GitHub's Macs have a graphics device, but its frames jump by hundreds of milliseconds by themselves, so nothing could be
read from them; the creator's own log (`hitch`, `pace` and `venue` lines) is the test.

### Performance: what a pool leaves behind (24 December 2026)

Found by the hour-long test on Windows (`tools/qa/`): shift after shift, one pool after another, the page's own memory went from 116 to 365 MB,
the whole app's from 1.4 to 3.2 GB (about 31 MB a shift) and the shapes on the graphics card from 331 to 1,811. No frame was late for it in that
hour; on a small computer after an evening it would have been. Every change of pool left something of the old one behind, in five ways:

1. **What waits for a model kept its pool.** The classic fish and the plain props are dressed in their models when those come; a plain list of
   them, and `parent`, held the whole scene each stood in, and a model that is never fetched (the fish, in a shift without the fish kid) never
   let go. `Waiting` (`scene/waiting.mjs`) remembers them with weak references.
2. **A picture's handler kept its pool.** `image.onload` written inside a builder holds everything that function can see for as long as the
   picture is kept, and the venues' pictures are. `fetchPicture` (`scene/kit.mjs`) is the one place a scene makes an `Image`, and lets its
   handlers go when the picture is in.
3. **Shapes that were not in the scene when it was taken down** stayed on the card, about 45 each time: `disposeScene` frees what it finds. The
   kit's shared shapes, the spares and what the warm-up's cast had made for itself are let go of too (`disposeUnseen`, scene.mjs).
4. **Fields only some venues set** (the ropes, the trampoline's bed, the medkit on its rack, the parrots, the hot tub's light, the camera on the
   scene the Coach Cam walked in) pointed into the old pool until the next venue that has one. `forget` (scene.mjs) clears, at the end of every
   build, whatever on the world still points into the pool taken down, so a new field needs no line of its own.
5. **The sun's shadow map**, the biggest of all: every pool has its own sun, a light that casts shadows has a map of its own on the card (a picture
   and its depth: 32 MB at the standard quality, 128 MB at High and Ultra), and `disposeScene` freed shapes, pictures and skeletons, never a
   light. With the first four fixed the hour on Windows was flat in the page and still grew by 22 MB a shift outside it; the numbers taken here
   had missed it because they were taken on Low, which has no shadows. A light is let go of with its pool now (kit.mjs).

What the page has asked the card to hold after a shift at the Community Pool, on its first, second and third visit with two other pools between
(standard quality): 269, 381 and 477 MB before, 269, 285 and 285 after. On High, six shifts: 362 to 1,103 MB before, 362 to 463 after. Every pool twice: 266 to 423 MB on the first lap, 284 to 414 on the second, the
same pool within a few MB once the models all pools share are in.

Counted in Chromium, every pool in turn, twice (`tools/perf/memory.cjs`, the shift played at once, no graphics card), the Community Pool on its first visit
and on its second, fifteen pools later:

| | scenes alive | objects | shapes on the card | page memory |
| --- | --- | --- | --- | --- |
| before, first visit | 5 | 3,300 | 331 | 24 MB |
| before, second visit | 13 | 11,892 | 1,029 | 53 MB |
| after, first visit | 4 | 2,078 | 329 | 20 MB |
| after, second visit | 4 | 3,516 | 336 | 30 MB |

Four is what is on: the pool, the Coach Cam's and the menu's. What still rises on the first lap is what is loaded once and kept for the next visit (a pool's model
and its people); on the second lap nothing does (the Grand Gala Arena: 498 shapes on the 15th shift and on the 30th).

Checked by `memory-check.mjs` (every pool in turn, warmed up and played with its incidents: each scene collected, each shape and shadow map let go
of once the next is built; each of the five put back made it fail). To find who keeps something: `tools/perf/memory.cjs --snapshot FILE`, then
`tools/perf/retain.mjs FILE Scene`, which names the path from the page to each scene alive. `memory.cjs` also counts what the page has asked the
graphics card to hold, in bytes at the WebGL calls (`glbytes.js`, the `cardMB` column), and says what is still there from the pools before.

### Performance: signs that change (24 December 2026)

The Aquatic Centre's timing board was a canvas of 1024 × 448, drawn again and sent to the graphics card with all its smaller copies four to six times
a second; the Aqua Disco's equaliser one of 512 × 160, twelve times a second; the Gala's scoreboard one of 512 × 256, once a second in the Coach
Cam; the wave machine's board again for every flash of its colour. A canvas sent to the card holds the page up each time, on a weak PC for a few
milliseconds: a frame in ten late, all shift long, in those pools only.

- **Numbers are panes** (`scene/readout.mjs`, `Readout`): every letter is drawn once, in its cell of one picture made with the venue; a number is a
  row of panes that say which cell they show. A change is a few hundred bytes, so the lanes' times run fifteen times a second now instead of
  jumping four times. A sign with a number on it uses this, never a canvas drawn again. A score under nothing reads "-600", not "0-600".
- **The equaliser is 24 bars** of one shape, stretched (an `InstancedMesh`), every frame instead of every fifth.
- **The wave machine's words** are drawn white when they change and lit by their material.
- Found on the way: **the Gala's scoreboard had been black.** Its faces lay in the very sides of the box they are on, and the box is what showed;
  they stand 3 cm out of it.

In fifteen seconds of play the Aquatic Centre sent 76 pictures and the disco 227; now none. The script's time at the Aquatic Centre (this machine, the
drawing left out, the same shift twice each way): the slowest frame of a hundred 13.1 and 11.8 ms before, 9.0 and 10.6 after, the slowest of all 38 and 18
before, 12 and 14 after. What the card does with a picture sent is not in these numbers; it is what a weak PC feels most.

Over all fifteen pools a picture is sent again in play only for the wave machine's new words. Checked by `readout-check.mjs` (what each sign says, that
its panes face the reader, that nothing is sent) and `spawn-check.mjs` (`resent`, in every pool), and by eye, old beside new, in Chromium.

### Performance: the graphics card and a weak PC (24 December 2026)

**Which card (desktop app).** A Windows laptop with two cards runs a Chromium app on the weak built-in one unless told, and the page's
`powerPreference: "high-performance"` is only a request that Windows' own per-program setting may outrank. `desktop/main.cjs` now sets
Electron's `force_high_performance_gpu` (its documented switch: "force using discrete GPU when there are multiple GPUs available"; Chromium's
own `force-high-performance-gpu` is in the same binary, both are set) **on Windows only** (`lib.gpuSwitches`): a Mac has one card or already
gets the discrete one asked for by the page, Linux's drivers choose by their own variables, and with one card the switch does nothing. The
Steam overlay's switches (`in-process-gpu`, `disable-direct-composition`) are another list; the graphics process then runs inside the main one, and whether the card choice still holds there is for a two-card laptop with the overlay on to show. `POOLPANIC_GPU=default` (not
in a Steam build) leaves it to the system, `low` asks for the built-in one. After the window opens the log says **which card and driver the
game draws with and whether a second card exists** (`app.getGPUInfo("complete")`, `lib.describeGpus`: "Graphics: drawing with … driver …
[ANGLE …]; a second card exists: …"). Only a laptop with two cards can show that the switch picked the right one: ask for the log line.

**What a pool asks of the card** (1366×768 on a screen with a pixel ratio of 1, the busiest moment of a Hard shift forty seconds in, six
guests: each further guest adds about 10,000 triangles to the main pass and as many to the shadow pass; counted with `renderer.info`,
a probe of our own, the pools not listed were not counted). Software drawing (SwiftShader, 640×360, other work on the machine) is a stand-in
that only ranks: Low = 1.

| pool | draw calls main + shadow | triangles main + shadow | transparent | materials | textures (MB, all mipmapped) | software time Low : Medium : Standard |
| --- | --- | --- | --- | --- | --- | --- |
| Community Pool | 210 + 105 | 359 k + 329 k | 24 | 156 | 93 | 1 : 1.8 : 5.2 |
| Splash Park | 236 + 113 | 366 k + 316 k | 26 | 176 | 113 | 1 : 2.3 : 3.4 |
| Mountain Hot Springs | 136 + 67 | 284 k + 271 k | 25 | 109 | 83 | 1 : 3.4 : 4.2 |
| Cruise Ship | 337 + 163 | 248 k + 219 k | 40 | 191 | 151 | 1 : 1.9 : 3.0 |
| Senior Aqua Fit | 346 + 249 | 261 k + 234 k | 50 | 163 | 106 | 1 : 2.1 : 2.8 |
| Rooftop Pool | 263 + 117 | 244 k + 175 k | 54 | 221 | 143 | 1 : 1.6 : 2.9 |

Every pool has one shadow-casting light (the sun, 54 m square), four to six point lights, one spot, two directional and two hemisphere
lights per pixel. **The shadow pass is 42 to 49% of a Standard frame's triangles and about a third of its draw calls**; a guest is about 10,400
triangles and is drawn in both passes. Every picture has mipmaps; nothing is kept twice. (These numbers are from 24 December, before the art pass.) Low saves the whole shadow pass, the shadow lookups
in every lit pixel and the multisampling; Medium keeps the shadows at 1024 and (new) draws them every second frame, so its average
frame has half the shadow-pass work (measured: 237 draw calls, then 149, then 237…).

**Low and Medium after this.** Low's budget is 1.1 million drawing pixels (before, a 1080p screen was drawn whole at Low, 2.07 million): a
1366×768 laptop is drawn whole, 1080p at 73% of its pixels, softer. Medium's shadow map is updated every second frame (`shadowEvery`). The
picture of Standard and above was as it was (since the art pass Standard has a pixel budget too). A settled estimate for an Intel UHD 620 at 1366×768 (about 400 GFLOPS peak, shared memory), from
pixels, passes and triangles, not from a test: **Low about 45 to 60 frames a second** (1.05 million pixels, one pass, about 250 to 380
thousand triangles, 150 to 340 draw calls), **Medium about 35 to 45**, **Standard about 25 to 35** (four-times multisampling, a 2048 shadow
map and its soft filter). Sureness: low to middling, a factor of 1.5 either way; the real card decides, and the store page's minimum
should be written only after Low is played on one.

**The offer after a slow shift** (`gfx.mjs` `FrameWatch`, `lighterAdvice`, `app.mjs` `offerLighter`, `gfx-check.mjs`). The automatic
resolution governor stays gone. The page keeps the gaps between the screen's animation frames while a shift is played (so the game's own
frame limit and a 75 Hz screen's skipped draws never read as slow; the first five seconds, gaps over 250 ms and a hidden page are left
out). When at least 20 one-second windows were counted and 60% of them ran under 45 frames a second, the results say: "That shift ran
at about 34 pictures a second. Try lighter graphics?" with **Lighter graphics** (the next level down is saved in Settings and takes
effect as any new quality does, back on the menu) and **Keep it as it is** (never asked again). Once per level whatever the answer.
Only in the desktop app, never in co-op, in the lessons or in a hunt. The key `pool-panic.gfxadvice.v1` is mirrored with the saves.

**What Auto is.** Since 26 December 2026 Auto measures the card on the menu and picks Medium, Standard or High ([the quality levels](#the-picture-pipeline-and-the-quality-levels)); it never changes during a shift, and a shift that ran slowly is still followed by the one-line offer above.

### Performance: the ordinary frame (24 December 2026)

The fourth look, and the one that is not about an arrival: what a frame costs when nothing comes in, in script and in the garbage it
leaves, which is what a slow laptop misses its time on when a busy frame lands (30 guests, four incidents). Measured here with the
game's own tools (`tools/perf/`: `sync-alloc.mjs`, `scene-audit.mjs`, `frame-diff.mjs`, `run.mjs --profile`), in Chromium under
software drawing: bytes, objects and draw calls are exact anywhere, times are this machine's script and only for comparing two trees.

**Where a frame goes** (a busy Expert shift in the Community Pool, 7 guests, a CPU profile of 960 frames): of a frame's script (15 ms
median here) the drawing call is 77%, three's own JavaScript 7.2 ms and the WebGL calls 6.0 ms (software drawing: what a card's
driver does with them is what this machine cannot say), `world.sync` 11% (1.9 ms: the coach 39%, his rig, face, camera and prompts; the
guests 28%, two thirds of it their mixers, `AnimationMixer.update`, which interpolates and writes 72 tracks for each guest each frame;
the incidents' views 8%). The simulation's tick is 0.2 to 0.35 ms.

What was done, each with its count:

1. **The mixers' tracks that say nothing** (`scene/clip-prune.mjs`). Every clip of the five swimmers, the cannonball men, the fish kid
   and the six coaches has a position, a rotation and a scale track for every bone: 72 for 24 bones (80 with a belly's four). Every
   scale is 1 and every position but the hips' is the bone's rest position to a ten-thousandth of a centimetre, so about 47 of the 72
   write into the bones the numbers they already have. They are taken out when the file is loaded (only a track at rest in *every* clip
   of the file, so a blend has nothing to lose: the hips' travel, the bellies' jiggle and the fish kid's bucket mount stay). A
   swimmer's 14 clips go from 1008 tracks to 350 (72 to 25 a clip), Carl and the leopard man's from 717 to 273, the fish kid's from 804
   to 283, Coach Waters' (and Rivers', Storm's, Fontaine's) from 1152 to 400, Brooks' and Marsh's from 1278 to 487. Thirty guests' mixers
   for one frame: 0.279 ms to 0.128 ms (−54%, Node, same machine), every bone's world matrix after 2100 frames the same to 2·10⁻⁶ of
   the file's centimetres. It takes garbage out too: three's interpolants box a number for each value they read (`[three evaluate]` is
   the biggest maker of bytes in a frame).
2. **A guest need not be stepped every frame** (`SwimmerRig.thin`, `PoolWorld.thinFor`). A guest standing in the queue (the idle or
   the head-scratch clip, nothing posing its limbs, not the one the player picked nor the one the guide points at, never the coach) has
   its mixer run every second frame, alternating, the time not run owed to the next run; a guest more than 8 m outside the picture's
   frustum (a long evening shadow's length) is not stepped at all, and is stepped at once, with the time it missed (a second at most),
   when it comes back; a new rig is never thinned in its first four frames (never a guest in the model's bind pose). Off in the Coach
   Cam, the intro, the plant room and on the ship (`?nothin` turns it off for a comparison). `scene-audit.mjs` says how many are which
   (`rigThin`).
3. **A guest's skinned mesh has a bound of its own** (`bounded` in swimmer-models.mjs): all the models' meshes were marked never to be
   culled (their bind pose's sphere is wrong in a clip), so a guest outside the picture was still skinned, sent to the card (a bone
   texture) and drawn twice (the picture and the shadow). The five swimmers now have the bind pose's sphere grown by half; the largest
   reach of any vertex in any of their 14 clips is 1.12 of the bind sphere (`ordinary-frame-check.mjs` sweeps every clip and fails if one
   gets within a quarter of the edge). The cannonball men dive under the floor (1.9) and stay uncullable; the warm-up draws all, culled
   or not, as it does for everything hidden. In the overview camera the picture holds nearly every guest, so this is for the wide pools.
   **It was wrong until 26 December 2026**: worked out while the mesh was still marked never to be culled, the sphere was the shape's
   own, in metres, on a skeleton scaled by 0.01: 2 cm at the feet, so a guest vanished as soon as their feet left the picture (anybody
   close to the coach in the Coach Cam, and at the bottom edge of the overview). The check loads the bodies as the game does now.
4. **Garbage a frame.** `sync-alloc.mjs` samples the heap every 512 bytes through 900 frames after 1500 warm ones (what a long shift's
   frame makes once the engine has made the hot functions fast), the simulation stepping beside it: `world.sync` alone made
   **34.1, 47.8 and 39.9 KB a frame** in the Community Pool, the Kids Pool and the Aquatic Centre; it makes **19.5, 29.4 and 25.2 KB**
   (−43%, −39%, −37%). Gone: the coach's face made a new set of numbers, five lists and a closure for each eye each frame (it eases the
   same numbers in place now, bit for bit: the check hashes every bone of his face through 3000 frames); the follow camera made a
   dozen vectors, a raycaster, a plane, a list of points and a place on screen for each of them (`FOLLOW`); each guest made the
   rig's arguments, a spread of its seat state, the place it stood last frame and a closure for each limb; `seatState` and `bumpLean` return one
   shared object for the guests they say nothing of; the lane glows filtered the guests for each lane every frame; the loose props'
   `bump` called `Math.hypot` (which returns a new number each call) for every pair of props and made a list for each touching one; the
   crowds made a list of two for every spectator; `stockRigs` looked through both lists of models every frame to find them stocked; a
   set was made for the guests' ids each frame; the loudest problem's list was sorted and the coach's face read it every frame (now every
   twentieth of a second).
5. **Drawn for nothing.** The lane (and spring) glows, the dog's two door beacons and the fuse box's sparks have an opacity of nothing
   when they show nothing, and were drawn: a transparent draw call each, every frame. `visible` follows them now. Draw calls in the
   frame drawn after 24 s of a shift, before and after: Community Pool 122 to 117, Kids Pool 107 to 104, Aquatic Centre 202 to 195, Hot
   Springs 86 to 80, Wave Pool 134 to 131, Rooftop 181 to 178 (`scene-audit.mjs` lists what else is drawn at nothing: the near-zero scale
   of the carried props' meshes, 1.2·10⁻⁴, is their file's unit, not nothing).
6. **The same picture.** `frame-diff.mjs` draws the same frame (the shift's 24th second, a fixed clock and `Math.random`, the 3D
   picture alone) from the tree before and after, in six pools, and compares pixel by pixel; looked at side by side too. Pixels that
   differ by more than 6/255: Wave Pool 0, Kids Pool 0, Aquatic Centre 1, Community Pool 8 (largest 39), Hot Springs 20 (largest 18): a
   queueing guest's pose is one frame old on the frames its mixer skips, and the bones are 10⁻⁶ cm from where they were. The Rooftop's
   265 (largest 95) are its neon sign's random flicker: the same tree run twice differs by 268.
7. **What it came to, in script** (the game's own, 1500 warm frames and then 900, `sync-alloc.mjs`, this machine, one run each: read
   as ratios): `world.sync` and the simulation's tick together, Community Pool 0.84 to 0.67 ms a frame, Kids Pool 1.63 to 0.84, Aquatic
   Centre 1.13 to 0.93; and in a CPU profile of eight seconds of an Expert shift in the Community Pool (`run.mjs --profile`, the
   machine alone, before the engine has made the hot functions fast): script per frame median 6.1 to 5.2 ms, 95th 13.2 to 10.7, 99th
   19.2 to 15.3, `world.sync` 1.37 to 1.18 ms.

**Left alone, and why.** *Freezing what never moves*: the scenes are 660 to 1190 objects, a third to a half of them hidden, 250 to 500
that never move in a shift; `scene.updateMatrixWorld` for the whole scene is 60 to 130 µs a frame, and freezing every static root would
save 28 to 80 µs of it (`scene-audit.mjs matrixUs`, measured by doing it in a page that is thrown away): too little for what a frozen
thing that should move would cost (the walk cannot be cut for a root without knowing every writer of every node under it). *The simulation*:
its tick is 0.2 to 0.35 ms, `resolveDeck` makes 3 to 6.6 KB and `collectInteractions` 2 to 3 KB a frame, `sim.nearestInteraction` is
asked twice a frame (the coach's halo, the prompt); not touched, the order of its sums is the replay's. *three's own garbage*: the
uniform uploads (`setValueM4`, `setValueV3f`, `setValueM3`) make about 45 KB a frame at 130 draws, a quarter of all the heap
allocated; it follows the number of objects drawn, not our code. The game's script alone (simulation 18 to 27 KB, sync 20 to 29 KB) is
still 2.5 to 3.4 MB a second, not under 0.5: the three's mixers' boxed numbers, the deck physics and the interaction lists are what is left.

Checked by `ordinary-frame-check.mjs` (fast, Node). **What a real machine must tell:** the frame's script time on a Mac and a Windows
PC with 30 guests (half the mixers' bytes and calls are gone, the share of the frame is not known), whether the half-rate queue is seen
(`?nothin` to compare), and the garbage collector's pauses (`hitch` lines).

### The first ten minutes of a Steam reviewer: Esc, the pause menu, the way out (24 December 2026)

A tester played the packed build on Windows and found what a Valve reviewer meets first. Fixed, and kept by `esc-check.mjs`,
`desktop-check.mjs` and a Chromium probe (the frames at 1280×720, 1280×800, 1366×768 and 1093×614):

- **Esc never paused.** The pause menu opened during Esc's own key press, and the browser's default action for that same press closed
  the window that had just opened. `onShortcut` stops the default (`e.preventDefault()`) before `pause()`; the same branch serves
  the shift, the countdown and co-op. The other keys that open a window (the highlight's skip, the intro's skip, the story's Esc) already
  stopped it. Proved with real key presses in Chromium: Esc opens, stays open, Esc closes, ten rounds in a row.
- **The pause menu fits.** On a window 820 px wide or more it is two columns, the venue and its star targets on the left, the buttons
  on the right: BACK IN (first, focused), How to play, Settings, then Sound, Full screen and the camera's zoom as one row of small
  buttons, then Restart, **Main menu** and Quit to desktop, all in sight at 1280×720 (menu 386 px tall) and 1093×614. A tall narrow
  window gets the single column it had.
- **Main menu** leaves the shift as quitting does: the shift does not count, the day stays to be played again, the same
  `returnMenu` as the results' "Back to the menu" (what a pick of a door or a lesson's tip wrote is already saved when it starts).
  One line under the buttons says so where it matters (the week: "This shift does not count: the day waits to be played again";
  the overtime; a lesson "starts again next time"); none in free play. Never in co-op (Leave the crew is there).
- **Other windows**: Settings' Done and Help's "I've got this" were 200 to 1,400 px below the fold; they are pinned to the window's
  bottom edge when it scrolls. Credits, the locker, FREE PLAY, PLAY WITH FRIENDS, the day's screen, the results (with the pick and
  the lighter-graphics offer), the gift, the crash window and the story had their main button in sight at all four sizes already.
- **The desktop app no longer ends without a word when its data folder cannot be written** (`folderWritable` in main.cjs: the
  single-instance lock lives in the folder, and a lock that cannot be taken looks like "already running"): a system message names
  the folder ("Your progress cannot be saved. Check that the folder can be written to."), and the game plays on from a temporary
  folder, saving nothing that lasts; if that fails too, it leaves after OK.
- **QUIT is logged at the click** (`quit` crumb in the game's log, "Quit asked by the page" in the app's `main.log`, and "The app
  has quit N ms after QUIT was asked"); the window goes out of sight at once, so the seconds the page and the graphics process take
  to stop are not a game that seems to hang. Nothing else waits there (the three-second guard only runs after the last window closed).
  A window of this app goes on drawing while hidden (the shift's clock), so one that was leaving drew frames nobody saw and could close only
  between two of them: it stops drawing as it goes out of sight (`leave`, desktop/main.cjs). The build's test on Windows judges what a player
  sees and keeps: out of sight within two seconds, the last copy of the progress saved, the process gone within eight.
- **The interface grows with the window** (`pageZoom` in desktop/lib.cjs, `fitPage` in main.cjs). It is laid out for a window of 1920 × 1080, and
  on a 1440p or a 4K screen at 100% it stayed that size: at 4K the day's card was a stamp in the middle of the screen. Past 1920 × 1080 the app
  draws the page bigger, by the smaller of the two sides' ratios (1.33 at 2560 × 1440, 2 at 3840 × 2160, ultrawides by their height), at the start,
  full screen, maximised and as the window is dragged; never smaller. The 3D picture keeps the very pixels it had: the graphics plan asks the page's
  zoom (`desktop.zoom()`) and the screen's ratio each time (gfx.mjs), which also keeps it sharp when a window moves to another screen. In a browser
  nothing changes (its own zoom is the player's). Checked by `desktop-check.mjs` and `gfx-check.mjs`, and seen in the app in a 2560 × 1440 window.
- **Every screen at every window size** (24 December 2026). Each screen (the day's card, the shift's HUD, pause, Help, Settings, the results of
  every kind, the stories, the locker, Free Play, the crash window) was opened in windows from 1093 × 614 (a 1366 × 768 laptop at 125%) to
  3840 × 2160, photographed, and measured by a script (off the window, cut off, covered, overlapping, too small). What it changed, all at the
  end of `style.css`: from 901 px wide no word a player is meant to read is under 10.5 px and no capital label under 10; a full build's seven cards
  stand three to a row with *Keep my build* first, always in view (on a phone each perk is a row of its own); the column of messages makes room in a short window; the results' main button
  has its words in the middle, and the line over the stars breaks only after a dot, never inside a pool's name (`dotted`, stars.mjs); the
  tools' tiles stand clear of the Pause button; Help closes before the game log opens over it.

### The Look tuner (3 November 2026)

For the art pass, the creator asked for "a developer sidebar… a lot of sliders that alter the materials, the textures, and the
lighting, even this toggle for the anti-aliasing on Retina screens… see the changes in real time… on each venue, we might have
different default settings". In dev mode, **F9** (or Settings > Developer > *Look tuner*) opens a sidebar on the right
(`dist/look-tuner.mjs`); the view makes room for it and the shift goes on beside it, or stands still with *Freeze the shift* (the
simulation is not stepped; nothing is recorded). Its 36 knobs, in eight groups:

- **Light**: exposure, sun, sky light (the ambient), fill light, reflections (the environment), sun warmth (cool to warm), sun
  height, and the tone mapping (the game's film curve, ACES filmic, AgX, Neutral, Reinhard, Cineon, Linear).
- **Shadows**: on or off, darkness, the edges (soft PCF, the game's; filtered PCF; blurred VSM; hard), the shadow map's size, blur.
- **Materials**: texture brightness (only surfaces with a picture, never the game's flashes and markers), roughness, metalness,
  surface detail (the normal maps), contact shade (AO), glow (emissive).
- **Textures**: sharpness at an angle (anisotropic filtering, 1× to 16×).
- **Water**: brightness and caustics. **Air**: fog on or off and its distance.
- **Colour grade**: saturation, contrast, brightness, warm tint, hue shift, vignette, the shadows' and highlights' tints, the soft contact shadows and the
  highlight glow (taken by the picture pipeline's last pass; on the direct path, a CSS filter and an overlay).
- **Resolution**: the pixel ratio (0.5 to 2.5; a Retina screen draws 1.7), and **antialiasing** on or off, which restarts the game
  (it is chosen when the drawing surface is made; `antialiasOff`, read at launch).

Every value is seen at once: `scene/look.mjs` leans on the lights, exposure, fog and water for each drawing (`lookBefore`, inside the
world's `render()`) and puts the frame's own values back after it, so a venue's sliding hour, storm or blackout stays its own; what
lasts (tone mapping, shadows' kind and size, sharpness, pixel ratio, materials from their own values) changes once when its knob
does, and the game's own look comes back when every knob is at its default. **This venue / All venues** says what a slider changes:
each venue's own values over every venue's (a yellow dot marks a venue's own; antialiasing is for every venue). A double-click
resets a slider; *Reset this venue* and *Reset everything*; *Copy settings* puts the values that differ from the game's on the
clipboard (and in a box), one line a venue, to send so they can become that venue's own look. Kept in `pool-panic.look.v1` (with
the desktop app's saves). With dev mode off (`DEV_DEFAULT`, before the Steam release) none of it applies. Checks:
`look-tuner-check.mjs`.

### Playtest mode

`?playtest` on the address turns it on for that device (the device remembers: `pool-panic.playtest.v1`; `?playtest=off`, or **Turn playtest off** in its panel, ends it). It exists so that someone can play all twenty levels on a device with no console, on an iPad in Safari, and the developer can still see what every incident did, where a shift got stuck and what came just before a crash. Nothing in it exists for an ordinary player; it is `dist/playtest.mjs`, `dist/replay.mjs` and a section of `dist/app.mjs`.

- **A bug button.** 🐞 sits with the other buttons at the top right (on the map too). It pauses the shift and opens the panel: where the game is (level, clock, the incidents running), a row of kinds (stuck or frozen, looks wrong, unfair, confusing, slow or about to crash, other), a note (the keyboard's dictation works) and **Flag it and keep playing**. A flag keeps what the player said, its kind, the game's state at that moment and the last 14 lines of the diary, whole (the diary is a ring and moves on); it is sent at once, it is in the report under *Flagged by the player*, and it makes a launch worth sending even when nothing crashed. The panel also shows the device code (with **Copy code**), **Send the log now**, **Copy the report** and **Start the playtest notes over**.
- **The log is sent while the game runs.** A page that crashes cannot say anything, so a playtest sends the log again and again (`LiveSender`): every 20 seconds while something changed outside a shift, every 3 all through a shift being played (the countdown too: a *beat*, whether or not anything changed, so the last copy on the server says to within about three seconds when a page stopped; 1200 an hour of play against the 2400 replacements an hour the service takes for the whole site, `liveWant`), within 2 for a flag, a new error, a save or any incident moment and at a shift's start and end, doubling after each failure (up to two minutes), after the pause the service asks for, and once more when the page goes into the background; it never has two sends in flight and stops for good on a server with no report service (`npm start`). The service keeps one copy per launch and replaces it, so the stored data does not grow, and the copy on the server is seconds old when a page dies, and can be read while the shift is played. A playtest sends by itself without the box ticked (whoever turned it on is the one who reads it); the account, name and address rules of **Getting a report to the developer** are unchanged. A launch after a crash sends the crashed launch's final copy at once.
- **A longer, fuller diary.** The crash log's budget is 1000 breadcrumbs and 240 KB per launch (four launches kept) instead of 400 and 90 KB. Every incident module says where it stands through `describe(sim)` (a state that changes only when its stage does: the fish's `stage loose · kid crying · net wall · pool closed`, Karen's `stage ranting · ranting`, the outage's `stage dark · flashlight rack`, the dog's `stage loose · dog steal · carrying fins`, Carl's stage, step and cannonballs) and its numbers through `detail(sim)`; the diary writes a line each time the state changes (in a playtest every step, in an ordinary report only the stage). A new incident must have both, or its stages are not in the diary. The diary also says when the pool closes and reopens, when a lane is taken out of service or the storm begins, and where the fish net, the flashlight and the medical kit are whenever they move. **A state that has lasted 25 seconds of the shift's own clock** (a pause does not count) is written as `waiting …` with what the coach was doing, and again at 50, 100 and 200 seconds, so a stuck incident says what it is stuck in. Every 8 seconds, and every 2.5 while an incident or rescue runs, a `pulse` line gives the score, the coach, the crowd and each incident's `detail` (where the kid, the fish, the dog, Karen and Carl are, the fish's stamina, Karen's calm). Every shift starts with a `plan:` line (what the level has in store and when: `plan: fish@32s, outage@63s, twist@60s`), in every report, playtest or not.
- **A shift can be played again.** The recorder (`Recorder` in `dist/replay.mjs`) wraps the simulation's input methods (move, jump, dash, E, lanes, fetching, and an incident or cramp started from the panel) and keeps, for each shift, the level, the seed, the booking or drill, every input stamped with the tick it came before (movement as a number into a table of the nine or so vectors the controls make, so a 100-second shift is about 6 KB) and a hash of the simulation every five seconds. The newest shift's record is in the report under *Replay*, as one line of JSON. `node tools/replay.mjs <report.md> --diary` makes the same simulation, gives it the same inputs, checks every hash and prints the diary with every step (`--pulse` for the positions, `--until 74` to stop at a second, `--nth` to take an earlier shift). A shift played in Chromium with real keys and a trigger from the panel replays in Node with every checkpoint matching (`replay-check.mjs` does the same with a bot that gives every input). **Caveat:** two JavaScript engines may disagree about the last digit of a sine or an arc tangent, so a shift recorded in one may drift from its replay in another after a while; the replay says at which tick it did, and everything before is faithful. Safari's is not Node's, and neither is the desktop app's: Electron 44 and a current Chrome give the same digits as each other and not Node 22's (26 December 2026: of 60 shifts recorded in Node and replayed in the app's engine, 2 drifted), so a report from them is replayed with the app's own, after `cd desktop && npm install`: `ELECTRON_RUN_AS_NODE=1 desktop/node_modules/.bin/electron tools/replay.mjs <report.md>`. On one engine a shift replays to the last bit, which is what the highlight and co-op stand on (every player runs the same app). Everything a test player does to a shift is an input too (`dropCarriedFins`, `unselect`: no key gives them on their own).
- **What has been covered.** The notes (`Coverage`, kept on the device in `pool-panic.playtest.seen.v1` so they add up across reloads and crashes) count, for each level and drill, the runs and how many were finished, the best score, the incidents that began and the ones that were saved, every other event that is not routine (a dumped fish, a blackout, a crash) and the flags. They are in every report under *Playtest so far*, ending with the incidents never seen, and in the panel ("Seen so far / Not yet").
- **Make an incident happen now.** Cramp rescue, fish kid, loose dog, cannonball man, Karen and the power cut, in any level: each button says why it is not available (a rescue, a cleanup or another incident is going on, the pool is closed, nobody is swimming, the level is 1). It starts the incident the way the level's own plan would (`triggerChaos`, `startCramp`), writes `playtest trigger fish ok` in the log and is part of the recording. It changes the level being tested, which the log shows. A shift that does not plan the fish or Carl has not fetched their models as it began, so the panel fetches them first (the kid and the fish, the level's cannonball man; a few seconds at most) and the tester sees the models a player would, not the classic stand-ins. **Back to the map** (while a shift waits behind the panel) leaves the shift where it is for the map.
- **Reading it (the developer's side).** As for any report: `GET /api/report?device=<code>&latest=1` is the newest launch as Markdown (in a playtest that is the one being played, replaced every few seconds), the plain list of the device shows each launch's headline (`Playtest L7 · 2 flagged: fish kid froze · no errors`), and `tools/replay.mjs` reads the *Replay* out of the saved Markdown. The creator opens the game with `?playtest` once, reads out or copies the device code from the toast or the panel, plays, and taps 🐞 when something is wrong; a crash needs nothing more than opening the game again.
- **Checks.** `playtest-check.mjs` (the switch, the sender's timing, back-off and stopping, the notes), `replay-check.mjs` (recorded shifts of every kind replayed to the same state, a tampered record drifting, the command line), and the playtest parts of `crashlog-check.mjs`, `trace-check.mjs`, `report-send-check.mjs` and `report-check.mjs`. In Chromium (software WebGL, a fake report service): the panel at iPad size, flagging with a note, triggering an incident, the live copy's cadence (14, 9, 9, 9 seconds while an incident ran) and content, and every incident case of `all-incidents.mjs` run with `&playtest` without a page error. **Not verified:** iPad Safari (the panel's layout with the on-screen keyboard, the page going into the background, the log's writes on WebKit), the live copy against the real Netlify Function (it was driven against the check's in-memory store and a fake route), and replays recorded on WebKit.

### Crash watch (tried, then stopped)

On 4 October 2026 a scheduled Claude session was set up to read the creator's devices' crash reports and write them up (`docs/crash-watch.md` keeps the whole brief). It was **stopped on 5 October at the creator's request**: they would rather say when they are playing and sync the bugs live than pay for checks nobody needs (a run is paid for again in the whole conversation, which grows at every wake: about 10 to 40 cents a run, and rising). What stays, and is the way to work now: the game sends its crash log by itself in a playtest, the creator says when they are playing, and `tools/crash-triage.mjs` (`node tools/crash-triage.mjs CODE`: each launch of a device is a crash, an error, a stuck incident, a flag, a test of the crash hunt, or clean; what has been dealt with is named by a token such as `muu6aara97:c`, which `--issue 22` reads from the `handled:` lines, by the repo's owner, of the public log issue "Crash triage log") sorts what has come in. A tab killed 38 to 55 s after the go with no error is the known 45-second crash above and is only counted; a hunt run (`?bisect=shift`) is read together, with each test's outcome. The device code is per address (the preview, the public site and a desktop build each show their own). Checked on 4 October 2026: the session read the log and the real service, wrote a comment, pushed a branch and asked for a phone ping; the routine woke it by itself, in recreated containers too once the command made its own clone. Never checked: a real crash going through it (none arrived), and whether the phone buzzes. `crash-triage-check.mjs` reads reports made by the real crash log through a fake service.

**The logo (15 October 2026; new on 24 December 2026).** The first logo was the creator's Pool Panic one. The game's logo is now **NO RUNNING!**: vector art built by code (`marketing/steam/tools/logo/`, its README), yellow letters with a navy outline and splashes, a "no running" sign as the O, kept as `dist/assets/brand/logo.webp` (640 wide). In the main menu it is gently alive (`dist/logo-idle.mjs`: 44 layers in `dist/assets/brand/logo-idle/`, moved by `transform` and `opacity` only, the still when Reduce motion is on; `logo-idle-check.mjs`). It is the top bar's brand, top left on the map and in every shift (70 px high on a desktop, 44 on a phone), and in the top-left corner of every story scene. The week card on the map starts below it.

### The story and the Ocean Fund

*(Since 24 December 2026 the story the game tells is the week's: `INTRO` says Coach Waters looks after the town's pools, Marina has never seen the ocean, and a date costs money: six shifts a week fill the Date Fund by Sunday. The pay and the $1,500 below are the first campaign's, kept in `story.mjs` for old saves and the checks.)*

Coach Waters wants to take Marina to the ocean and has to earn the trip. The very first launch opens with a short, skippable cinematic (four scenes, about 15 seconds, click / Enter / Space for the next scene, **Skip** or Esc to leave) before anything can be played. It is not shown again, but the 🌊 pill in the top bar (menu), Help → "Watch the story again", or `?story` replay it.

- **The fund.** Every finished shift (and drill) pays: $10 for finishing plus $30 per star, times the booking's payout (bookings are the "gigs": a riskier one pays more). Only pay beyond a shift's best counts, so replays cannot farm it and the fund never goes down. The trip costs $1,500; a full season at three stars covers it. The results show what the shift paid and the fund's bar, plus a text from Marina at 25, 50, 75 and 100%.
- **The ending.** Filling the fund earns a short beach cinematic; "Watch what happens" then appears on every results screen.
- **Stills (15 October 2026).** Every scene of the story and of Marina's week (the invite, the date, the rain check) shows a still from `dist/assets/story/` (`ART` in `dist/story.mjs`): eleven 16:9 pictures, about 680 kB together as WebP, made with GPT Image 2 (`fal-ai/gpt-image-2/edit`) from the creator's own pictures of Coach Waters, Marina, the swimmers and the swim club, so the characters are theirs. They are Coach Waters at his pool (whistle up, the swimmers in the lanes), Marina dreaming of the ocean over a postcard, his daydream of the two of them on a beach, the Date Fund jar, Marina's text on his phone (two swimmers peeking), Marina ready on Saturday night, the four dates (ice cream on the pier, movie night, dinner by the lagoon, the ocean trip) and the rain check (alone under an umbrella). The first week's invite opens with a prologue (Marina has never seen the ocean; his daydream) for context. A still drifts in slowly (not with reduced motion), the speech bubbles are drawn over it, the emoji layers stay in the data as the fallback (the four later dates, picnic to sailing, have no still yet and show them), and a video named in `VIDEOS` (`dist/marina.mjs`) still plays on top. The logo is in a corner of every scene. `dist/story.mjs` holds the rules and every scene as plain data, and `dist/cinematic.mjs` plays them. What was seen and earned is kept in `localStorage` (`pool-panic.story.v1`). `?debug` sessions skip the intro.
- **Checked by** `story-check.mjs`: pay, sanitised saves, the no-farming rule, Marina's texts once each, well-formed scenes, every still a file in `dist/` and every chapter's date with one, the prologue the first week's alone, and the player's next, skip, keys and auto-advance.

### The desktop app and Steam

`desktop/` is the Steam build: the same `dist/` in an Electron window (Chromium inside, so no browser quirks), served from the player's disk with no network. `desktop/README.md` says how to run it (`cd desktop && npm install && npm start`), pack it (`npm run pack:win`, `pack:mac`, `pack:linux`, each on its own system, as a folder Steam can patch file by file) and upload it with SteamCMD; `desktop/steam/checklist.md` is the whole road to a release, including what only the creator can do on Valve's side; `desktop/steam/achievements.md` is what to type into Steamworks for the achievements.

- **Not a fork.** Nothing in the simulation or the scenes knows about it. The game talks to the desktop app through `dist/platform.mjs` (`window.desktop`, which only exists there; every call is a no-op in a browser), and the Steam calls sit behind `desktop/steam.cjs`, a wrapper that cannot throw: no Steam client, no native module or an unknown achievement all end in "no", and the game plays the same without Steam.
- **Saves.** The game keeps progress in the browser's storage, which no cloud can sync. In the desktop app the preload script copies the player's progress (records, story, week, coach, achievements; never the crash log) to `saves/<Steam id>/progress.json` when it changes (written atomically, the previous file kept as `progress.previous.json`) and puts it back before the game starts. The file wins, so a newer one from Steam Cloud is used. **One folder per Steam account, and no settings in the Cloud** (24 December 2026, both asked by Valve's Cloud page): without Steam the last account's folder is used, or `saves/local/`; when another account starts the game the page's storage is emptied of the last one's progress first; an older single `saves/progress.json` is moved, once, to the account that plays; volumes, graphics, full screen and the Look tuner's values are this computer's and live in `machine.json` beside the folder. QUIT and the window's X write a last copy before the window goes, and the app is gone at most four seconds later whatever the page does. The Auto-Cloud settings are in `desktop/README.md`.
- **Achievements.** `dist/achievements.mjs` holds twenty, earned from the saves the simulation already reports (rescues, the fish, the dog, Carl, Karen, the breaker, first aid) and from stars and the Ocean Fund. They are kept on the device and shown as a toast in any browser; in the desktop app each is also unlocked in Steam. Steamworks needs each name entered by hand (`desktop/steam/achievements.md`).
- **The window.** Esc is the game's pause, which has a **Quit to desktop** button in the desktop app; F11 or Alt+Enter toggles full screen. The page has no Node (`sandbox`, `contextIsolation`), can reach only `app://game/`, links leave only to GitHub and Steam, and its Content-Security-Policy allows nothing from the network. If the window's process dies it is reloaded (so the game's own crash dialog can say what happened), at most three times a minute, then left alone with a message.
- **The Steam build (24 December 2026).** `.github/workflows/steam-build.yml` makes the release build and the reviewers' variant (the same with the DEV menu on) for Windows, checks them and starts them on a clean runner (`desktop/README.md`, "The Steam build"; `desktop/scripts/`; the channel is `dist/channel.mjs`); `steam-qa.yml` and `tools/qa` play the packed app with real input. Windows only and single player only for the first submission. `marketing/steam/SUBMIT.md` is the creator's road through Steamworks.
- **Test builds (5 October 2026).** The desktop app is what the creator tests on their own Mac and Windows PC, because Steam players run it and not a browser. `npm run pack:tester:win|mac|linux` make a **tester build**: the same packed folder with a `tester.json` beside the game, which turns playtest mode on and lets the app post the game's log to the report service (the sandboxed page cannot talk to anything but its own files, so the preload gives it `window.desktop.sendReport` and the main process posts the text, to a fixed https address, only for the game's own window, at most the service's own size limit; `dist/report-send.mjs` `canSend` and `bridgeFetch`, `desktop/lib.cjs` `readTester`). The Steam build (`pack:win|mac|linux`) has no such file and posts nothing: a flag or an environment variable can only make a tester build from the source folder, never from a packed app. `.github/workflows/desktop-test-build.yml` makes the three tester builds (Windows; macOS for Apple chips and Intel, signed ad hoc; Linux) on every push to `main` or a working branch that changes `dist/` or `desktop/`, and replaces one rolling pre-release, `desktop-latest`, with their zips; the creator downloads one there (`desktop/README.md`, "Test it on your Mac or Windows PC"). Run here, as far as this sandbox goes (a virtual screen, software drawing): from the source with `--tester` the game started in playtest mode and its log reached a fake report service on this machine every three to four seconds while a shift was played, while the page itself could not post (its Content-Security-Policy); a packed Linux tester build started as a tester build in playtest mode (with its network cut, so it posted nothing). The Windows and macOS builds, and what CI makes of them, are unverified until the first run.
- **Verified here:** the packaged Linux app starts, plays a shift, writes the progress file and, with the browser's storage deleted, restores from it; the real `steamworks.js` loads and falls back with no Steam client; the wrapper against a fake `steamworks.js`; `desktop-check.mjs` and `achievements-check.mjs` (no Electron needed). **Not verified** (it needs a machine with Steam): the overlay, a real unlock, Cloud, the Steam Deck, the Windows and macOS builds. `desktop/steam.config.json` uses Valve's test app 480 (Spacewar) until the game has an app id of its own.

### Deploy on Netlify

`netlify.toml` holds every setting, so connecting the repository once is all it takes:

1. In Netlify choose **Add new site → Import an existing project → GitHub** and pick `larvuz2/poolpanic`.
2. Keep `main` as the production branch. Netlify reads the build command (`npm test`), the publish directory (`dist`) and the Node version (22) from `netlify.toml`, so leave the build fields in the UI as they are.
3. Deploy. From then on every push to `main` redeploys automatically, and every pull request gets its own deploy preview link.

There is nothing to bundle: the build step only runs the regression checks (about two minutes). If a check fails, that deploy fails and the previous version stays live. To publish without the checks, set `command = ""` in `netlify.toml`. The config also serves `.mjs` files with a JavaScript MIME type (the game loads as native ES modules) and adds `nosniff` and referrer-policy headers.

### Media generation (fal)

`.mcp.json` connects Claude Code to [fal's MCP server](https://fal.ai/docs), which runs 1,000+ image, video, audio and 3D models (key art, trailers, sound, textures) for this game and other projects. The key is never stored in the repo: the config reads it from the `FAL_KEY` environment variable.

- **Claude Code on the web:** add `FAL_KEY` as an environment variable in the cloud environment's settings (environment menu in the session title bar → Edit). New sessions pick it up.
- **Local Claude Code:** `export FAL_KEY=...` in your shell profile, then run `/mcp` to check that `fal-ai` is connected.

Generated media costs fal credits per run. Commit finished assets under `dist/assets/` rather than linking fal CDN URLs, which expire.

### Verify changes

`npm install` once, then `npm test` (or `node run-checks.mjs [filter]`) runs every `*-check.mjs` (113 at the time of writing) and prints a PASS/FAIL line for each. Choose checks relevant to the change, with broader regression only for affected shared behavior:

| Check | Coverage |
| --- | --- |
| `node arrival-check.mjs` | Doors, arrivals, queues, return routes, pause |
| `node shift-check.mjs` | Warm-up, shift progression, countdown and stars |
| `node sprint-check.mjs` | Dash and guidance |
| `node coach-check.mjs` | Movement, interactions and carrying |
| `node simulation-check.mjs` | Lane traffic, resources, chemistry, scoring and deterministic shifts |
| `node fin-station-check.mjs` | One fin station in every pool that hands out fins (18 November 2026): the model within budget, its fins lying on its top and seen from above, its place by each pool's lower-left corner on screen (`FIN_CORNER`) with nothing in its way, the dressed decks' shadows redone, the classic table until the model is in |
| `node sanitation-check.mjs` | Sickness prevention and complete manual recovery |
| `node rescue-check.mjs` | Cramp onset and physical pickup/swim/rescue/rest/return loop |
| `node deck-collision-check.mjs` | Deck contacts, crowded routes and destinations |
| `node exit-check.mjs` | Both-end exits, climbing, locker routes and fins |
| `node service-check.mjs` | Handoff rules and equipment behavior |
| `node scene-check.mjs` | CPU scene construction, poses, picking and camera math; every venue building headless with its sky or hall only in the Coach Cam, rebuilding for another venue without leftovers, blackout dimming, the Lagoon's sliding sun, storms and reduced motion |
| `node fish-check.mjs` | Fish Kid prevention, dump and panic, net/dive/chase/reopen/return, catchability over 40 seeds |
| `node chaos-check.mjs` | Loose Dog, Cannonball Carl and Power Outage prevention and recovery; Carl or the leopard man by level, and the crowd held and panicking while he is in the pool |
| `node trampoline-check.mjs` | Splash Park lanes, flips, splash-lane lock, lane moves, crash rings and first aid |
| `node season-check.mjs` | Coach bot plays levels 4–20 (twists, VIP guests and the storm included), every chunk drill and every booking (levels 11–20) end to end; star-target sanity, prevention beating a reactive coach, and crash recovery (`--table` for scores) |
| `node campaign-check.mjs` | Acts, chunks and the finale (every level in one zone, numbers stable, "soon" slots for a partly built season), star-gated progress and chunk completion, the Splash Park name, Act 2's three venues, drills that open at five stars, bookings that trade payout for trouble, the rush, closure, swim-team, aqua-class and storm twists through the real simulation, VIP scoring and the shared floor plan |
| `node map-check.mjs` | The map's layout and art: ten levels on four islands per act, no two buttons overlapping at any scale in the wide or the tall drawing, well-formed SVG with per-act ids, night moon, and each shift's preview icons |
| `node interplay-check.mjs` | Incidents colliding: goggles vs the fish net, early fish return, kid during a rescue, cramps mid-flip, second crash ring, healed victims rejoining, breaker race |
| `node moments-check.mjs` | Incident moments: every incident and save reported through real game flows, loud-alert targets and ranking, first sightings, sting queueing, slow motion and hit-stop timing, banner fuses, edge arrows (and behind-you), the camera nudge |
| `node hunt-check.mjs` | The crash hunt: the URL switches (`nomodels` included), the plan, surviving the crashes it hunts (a test left running counts as a crash), verdicts, damaged saves; the shift plan (the numbers a test hands the switches, its unclear tests and its repeat); the played plan (one suspect out per test, a shift that ends too soon counting nothing) |
| `node achievements-check.mjs` | The twenty achievements: what earns each, the saves that map to them, kept once and remembered, unknown names from a newer save ignored, every one named in `desktop/steam/achievements.md`, and the game's bridge doing nothing in a browser and passing calls on in the desktop app (a call that throws included) |
| `node desktop-check.mjs` | The desktop app without Electron (tester builds: the only build that posts, to a fixed address, never a packed Steam build; the CI that makes the test downloads, tester builds only and one job that writes): which file an `app://game/` address means (climbs, encoded slashes, backslashes, NUL bytes, other hosts and schemes refused), file types, what the save file may hold (the crash log never), which links may leave, where a window may reappear, the Steam wrapper against a fake `steamworks.js` (no module, no Steam, unknown names, a throwing call), and the settings that keep the window locked down and an upload from going live by itself |
| `node story-check.mjs` | The story: pay and payouts, sanitised saves, a fund that cannot be farmed, Marina's texts, well-formed scenes, the cinematic player against a fake dialog |
| `node trace-check.mjs` | The shift's diary: a whole cramp rescue read as a story (cramp, ring, dive, swim, handoff, climb, bench) from the real simulation, an ordinary shift quiet, looking changing nothing, events saying what they carry, every incident's stages in order (the short and the verbose diary, a `describe` that throws costing one line), a stage that goes on being said to be waiting at 25 and 50 seconds (a pause is not waiting), the pool, lane, storm and gear, the plan and the pulse, and the scene's footprint counting shared geometry once |
| `node playtest-check.mjs` | Playtest mode: the switch from the address and from the device, the live sender (gaps by reason, never two at once, back-off after failures, quiet when the service asks, stopped where there is no service, flush when the page goes) and the notes on levels played and incidents seen |
| `node week-check.mjs` | The run: six shifts Monday to Saturday and a Sunday date, six different pools a week drawn at random from all of them (any pool in any week and on any day, never one twice in a week, the first Monday at the Community Pool), the same incident able to come two shifts running, the Aquatic Centre's competitive crowd and Marco in every shift there, star targets scaled per pool, a difficulty that rises every shift (a gentle first minute, random levels from a rising band, the shifts past level 20 growing), more VIPs as the run goes on; the director gentle at first, bringing in only met incidents and the next in the order, never two surprises in a row, no two weeks alike, signs keeping their incident away, twists only where the pool allows; cards; a Date Fund that only goes up and that tips never touch; the pass mark, a failed shift paying nothing while the week goes on, the safety net, Saturday's game over, levels opening for free play; wishes that fit; the save (an old one starting a new run); perks in the simulation (and none changing nothing); the coach bot through three weeks; replays of a week's shift; Marina's scenes with and without video; the wiring |
| `node gfx-check.mjs` | The graphics plan: the quality levels, their pixel budgets and ratios, Auto (the level picked, kept, forgotten), the cheaper ways and the address's say, touch WebKit's 60 fps cap, `?dpr` winning, the unused tiers and governor, the offer after a slow shift, the game wired to it |
| `node picture-check.mjs` | The picture pipeline without a card: the film curve and its inverse, the wrapping of display colours, each level's share in `gfx.mjs`, a grade for every pool |
| `node water-check.mjs` | The shared water: every pool has its settings, the states other code writes exist, the old stripes are gone, no wall lit by x and z alone |
| `node surface-check.mjs` | The surface library: the manifest matches the files, every set a design asks for is there, designs within their limits, the size on the card |
| `node plants-check.mjs` | The plant library: every species within budget, the atlas, the planted pools' draws, triangles and memory, floats, nothing in the pool or on the walking floor |
| `node effects-check.mjs` | The effects: the atlas, the fixed buffers, every name the game calls, nothing made in play, quality and Reduce motion, the floor's markers |
| `node arms-check.mjs` | The coaches' arms: the files, joints, weight and size, a grip for every carried item, the poses, a posed wrist where it is told |
| `node crash-triage-check.mjs` | The crash watch's reader: reports made by the real crash log read as facts (the level, how long the shift had been played when the last word came with the time hidden left out, the final seconds), a live copy that stopped mid-shift read as a crash, the known 45-second crash told from another, errors, flags and stuck incidents with tokens, tokens handed back so nothing is looked at twice, a hunt read as one run, a failing service said and never read as nothing new, the digest naming a device by two characters |
| `node replay-check.mjs` | Recording a shift: levels of every kind, a booking, a drill, incidents and a cramp started by hand, played by a bot that gives every input and replayed to the very same state at every checkpoint; only outermost inputs recorded; a tampered record saying where it drifts; the record in the crash log and read back from a report; the command line; what the page itself writes on a shift, counted; the Coach Cam's turns the same in the shift and in its record |
| `node music-check.mjs` | The disco song: on the dance's beat (a bar per clip), its parts in order (intro, groove, hook, breakdown, build) for a two-minute shift, four on the floor (none in the breakdown), claps on two and four, the build's roll speeding up, the bass on the bar's root, the hook in its bars, every note in A minor, the alarm when the pool is in trouble; the Kids Pool's song (132 BPM, C major, a boom on one and three and a chick on two and four, the oom-pah bass on the root and fifth, the tune and the runs, every voice heard, the player switching songs from the top); the player silent in the countdown, the first kick on the go and every kick on a beat, nothing twice after a pause and back on the clock, quiet in a power cut and back with the lights, and the usual music before and after |
| `node harbourside-check.mjs` | The Harbourside: its files there and within budget (the model under 10 MB and 260k triangles, the pictures under 2 MB, every picture used, the textured meshes keeping their UVs), the classic pool until it is in, then the same hit boxes and labels as the classic pool, the fins going as they are rented, the doors swinging, the near wall for the Coach Cam only, fewer draw calls than the classic pool; and the lessons' narrow pools built after the wide one as in the game: their flag poles, one shared block a lane, their ladders' rails, no classic block's card |
| `node splash-check.mjs` | Splash Park dressed for real: its files within budget (the model under 10 MB and 230k triangles, the pictures under 2 MB, every picture used, the textured meshes' UVs kept as floats), the classic park until it is in, then the same hit boxes and labels as the classic park at day, sunset and night, the fins, rings, trampoline bed and medkit at work, the doors in the hotel's front swinging out onto the deck, no lockers, the Sunset Lagoon not taking Splash Park's model, fewer draw calls than the classic park |
| `node onsenclub-check.mjs` | The Mountain Hot Springs dressed for real: its files within budget (under 10 MB and 200k triangles, the pictures under 2 MB, every picture used, float UVs), the classic springs until it is in, then the same hit boxes and labels, the rings on the model's boards, the torch on its post at 1.24 m, a rock of the model over every boulder the walks go round and open water in every spring's middle, the net, skimmer and fuse lever, the four springs to click, the steam, snow, curtain, spout and flames, fewer draw calls than the classic springs |
| `node waveclub-check.mjs` | The Wave Pool dressed for real: its files within budget (under 10 MB and 200k triangles, the pictures under 2.2 MB, every picture used, float UVs), the classic Wave Pool until it is in, then the same hit boxes and labels, the anchors (a surge in every chamber at the water, the LED board over the middle one, two beacons, the flags and bulbs, the torch at 1.24 m, the tubes' peg in the tube hut), nothing between 0.1 and 1.9 m over the queue, the evacuation spots, the towels and the walks round the pool, open water over the whole pool and every chamber open, the rings, net, skimmer, fuse lever, the tubes and the gate's leaves, fewer draw calls than the classic |
| `node seniorclub-check.mjs` | Senior Aqua Fit dressed for real: its files within budget (under 10 MB and 200k triangles, the pictures under 2.2 MB, every picture used, float UVs), the classic conservatory until it is in, then the same hit boxes and labels, the anchors (the spa's water at 0.58 m, the gramophone's notes, the treats on the trolley where the classic has them, the torch at 1.24 m), nothing between 0.1 and 1.9 m over the waiting places, the evacuation columns, the corridors and walks, the way in and the massage table's place, open water over the whole pool, the model's fins, the rings, net, skimmer, fuse lever, the doors' leaves, the storm's glass, the sun's shafts and the roof's shadow casters, the roof for the Coach Cam alone, fewer draw calls than the classic |
| `node riverclub-check.mjs` | The Lazy River dressed for real: its files within budget (under 10 MB and 200k triangles, the pictures under 4 MB, every picture used, float UVs, the seven photographic materials), the classic jungle until it is in, then the same hit boxes and labels, the anchors (three rings, the torch at 1.24 m, a flame on every torch), nothing between 0.1 and 1.9 m over the queue, the evacuation spots, the spots along both banks, the docks, the tube return, the bridge's ends and deck and the whole deck between the furniture, open water over the river but for the docks' steps and the stones, the stones to land on, the model's gate leaves, the tubes on the rack, the rings, net, skimmer, fuse lever and the river's highlight, fewer draw calls than the classic |
| `node cruiseclub-check.mjs` | The Cruise Ship dressed for real: its files within budget (under 10 MB and 200k triangles, the pictures under 3 MB, every picture used, float UVs, the eight photographic materials), the classic ship until it is in, then the same hit boxes and labels, the anchors (three rings, the torch at 1.24 m), nothing between 0.1 and 1.9 m over the queue, the evacuation spots, the far walk, the way out of the lobbies and the whole deck between the furniture, open water over the whole pool, the model's fins, the net, skimmer, fuse lever and first aid kit, fewer draw calls than the classic |
| `node roofclub-check.mjs` | The Rooftop Pool dressed for real: its files within budget (under 10 MB and 200k triangles, the pictures under 3 MB, every picture used, float UVs, the ten photographic materials), the classic roof until it is in, then the same hit boxes and labels, the anchors (three rings, the torch at 1.24 m), nothing between 0.1 and 1.9 m over the queue, the evacuation spots, the way out of the lifts, the aisles, the walk along the coping and the whole deck between the furniture, open water over the whole pool, the net, skimmer, fuse lever and the city, fewer draw calls than the classic |
| `node diveclub-check.mjs` | The Jumping Pool dressed for real: its files within budget (under 10 MB and 200k triangles, the pictures under 3 MB, every picture used, float UVs, the twelve photographic materials), the classic pool until it is in, then the same hit boxes and labels, springboards, gates' leaves, highlights and flag, the anchors (three rings, the torch at 1.24 m), nothing between 0.1 and 1.9 m over the queue, the evacuation spots, the way in through the gates, the boards' lines, the walks along the pool and the whole deck between the furniture, open water over the pool but under the platforms, fewer draw calls than the classic |
| `node arenaclub-check.mjs` | The Grand Gala Arena dressed for real: the doors in the stage's wall (no locker rooms), its files within budget (under 8 MB and 200k triangles, the pictures under 2.2 MB, every picture used, float UVs), the classic arena until it is in (its doors in the wall too), then the same hit boxes and labels, fins, rings, the doors swinging out onto the deck, the screens on the wall, the trophy turning in its niche, the Meshy crowd, the vault, near stand, scoreboard and rigs the Coach Cam's only, fewer draw calls than the classic |
| `node venue-precision-check.mjs` | Every dressed venue's model keeps its positions as floats (never quantized: a band or an inlay a few mm over its surface would fall onto it and fight it for the pixels, the Kids Pool's z-fighting), and the overview camera's near plane is at 1 m |
| `node aquaticclub-check.mjs` | The Aquatic Centre dressed for real: its files within budget (under 10 MB and 200k triangles, every picture used, float UVs), the classic hall until it is in, then the same hit boxes and labels, the fins, rings, fish net, torch, fuse and pool lamps, the club flags and the timing board on the wall's face, the roof and near stand hidden from the overview and shown to the Coach Cam without shadows, the changing rooms' doors in the timing wall swinging out onto the deck, the crowd's files (five spectators, UVs kept, at most 500 triangles a pose, under 600 KB) and its instanced meshes cheering, the officials' clips and skins and their seats behind the table, fewer draw calls than the classic hall |
| `node discoclub-check.mjs` | The Aqua Disco dressed for real: its files within budget (under 10 MB and 200k triangles, the pictures under 2 MB, every picture used, float UVs), the classic disco until it is in, then the same hit boxes and labels, the fins, rings, fish net, torch, fuse and pool lamps, the spots sweeping to the beat, the ceiling and near wall hidden from the overview and shown to the Coach Cam without shadows, the entrance's leaves swinging out onto the deck, fewer draw calls than the classic disco |
| `node lagoon-check.mjs` | The Sunset Lagoon dressed for real: its files within budget (the model under 10 MB and 200k triangles, the pictures under 2 MB, every picture used, float UVs), its torches, lanterns and bonfire, the classic lagoon until it is in, then the same hit boxes and labels as the classic lagoon, the fins, rings, torch and sky, the horizon kept off the sea side, the lamps out at golden hour and lit at dusk, out in a power cut, the horizon dimming at dusk and in a storm, the doors in the beach house's wall swinging out onto the deck, fewer draw calls than the classic lagoon |
| `node kids-check.mjs` | The Kids Pool dressed for real: its files within budget (the model under 10 MB and 200k triangles, the pictures under 2 MB, every picture used, float UVs), the classic pool until it is in, then the same hit boxes and labels as the classic pool, the fins, rings, torch, the toys and balloons, the gate's leaves swinging out onto the deck, fewer draw calls than the classic pool |
| `node senior-check.mjs` | Senior Aqua Fit: its floor plan (four lanes, no blocks, glass doors in the back wall, no lockers, a roomy lounge all on the deck, every station reachable), its models, pictures and tea dance shipped (swung eighths, a walking bass); only seniors (and Marco) in four looks, a third in wheelchairs, the same for the same shift and the shift's own numbers unmoved; a slow walk in and a crowd through the doorway; up out of the wheelchair when given a lane (a moment on the spot), the chair parked and its lounge spot kept, back to it on the way out, down into it where it was left and out through the doors; lower star targets and the bot through a shift; every clip on each senior; and on screen (headless) the roof in the Coach Cam only, the glass doors swinging, a chair under each senior, parked and empty, gone with them |
| `node wave-check.mjs` | The Wave Pool: a beach sloping into a pool a metre deep at the shelf and deep at the wave house, the gate to the beach without wading, every station reached; waves sent by a program (the horn, a set, a calm), faster in the deep, growing in the shallows and breaking further out the bigger they are, gone up the sand, the same for a seed; guests who walk in through the gate and straight into the waves to a depth that suits them, nobody sent anywhere; tubes handed over on the way in, a VIP who grumbles without one, tubes left on the sand and every one accounted for; dizziness from the waves (the timid most, a tube least), a dizzy bather helped out to a towel and back in; a knockout rescued with the machine stopped; the WAVES button (awww, the grace, the chant, the horn, the monster called off); tubes knocked off by a monster and washed ashore; drips on the deck past the sand; a poo, the fish and a blackout; whole shifts played by the bot; in every week's draw with its song, stings and props; and on screen (headless) the water moved by the crests, bathers riding them, stars and a floating tube |
| `node dive-check.mjs` | The Jumping Pool: its plan (three heights in green, yellow and red, six boards over the water with their stairs and lines on open deck, four ladders, the hot tub's six seats, two massage beds a coach can work at and a guest can reach from every ladder); the odds (the right height rarely wipes out, one too high 40%, a beginner on HIGH most of the time, more so later; only the frightened chicken out; a higher board pays more, a Pro on LOW a fraction and cross); a dive through its stages, its flight under gravity, every jump drawn anew; a beginner on HIGH frozen at the edge, a wipeout as the cramp's rescue, the next diver waiting for the water, the coach's ring; a Pro bored on the springboard and a Pro's clean HIGH dive; a closed height refused, two boards a height, full lines; a show-off checked; a cutter sent back; the hot tub (its guests only, its own poo); no sick, finned or cramping divers; Carl and the leopard man diving; in the week (the ladder's last, its card, song, big moment, skips); whole shifts by the bot, the same seed twice |
| `node onsen-check.mjs` | The Mountain Hot Springs: four springs (5, 4, 5 and 3 seats) with steps on the rim, seats in the water, walks round the boulders; the cold in the queue and how it bites, warming up in the water; SPRING 1–4 (walk, step down, wade, sit, soak, out by the steps), a full spring refusing, a settled guest staying put, a late soak cut to fit; snow monkeys out of the forest, shooed on the deck (+40), in the water (−50) panicking the guests until shooed out from the rim (+25) or by wading, more of them later, never two for a spring, seeded; the coach skating and sliding on the ice against the club's grip, wading in a spring; every incident met in a spring (the fish caught in one, a floater skimmed from the rim and the springs reopened); whole shifts from the week played by the bot; in the week with its stars, song, stings, saves, props and pictures; and on screen (headless) the springs' highlights and clicks, the water's uniforms, a guest to the shoulders, the cold hug, a monkey to its chin |
| `node cruise-check.mjs` | The Cruise Ship: the pool across the deck (two lanes, free water past the rope), 24 loungers whose guests step up from the deck, walks round everything, the lobbies at the left end; half the guests chill, half swim, Marco swims; the roll seeded and never a rhythm (calm spells, swells to both sides at uneven times, the big ones announced, rougher later in a run); the coach and the loungers sliding downhill (still in a gentle lean, stopped at the row's end, never overlapping), adrift, straightened for points; a guest at the pool's end sliding in, helped out for points or climbing out furious and dripping; the slosh spilling onto the deck; swimmers quicker downhill; whole shifts from the week played by the bot; the same seed the same shift; in the week's draw with its stars, song, sting, save, props and pictures; and on screen (headless) the deck tipping while the sea stays level, the water standing up at the low end, the tags tipping with the deck |
| `node rooftop-check.mjs` | The Rooftop Pool: the lifts facing each other from the two ends, the infinity edge with its gutter and rail and no deck past it, fourteen beds and two cabanas reachable from the deck, walks round the furniture, every station within reach, the coach wading in (never into the gutter); guests from both lifts to what their plan says, nobody queued or sent, chat groups, a VIP in a cabana; margaritas ordered, a tray of three, served for a tip, two making a guest tipsy, the empty tray gone; messy sunbeds nobody takes, a guest waiting for one, tidied; the selfie at the edge talked down, or over into the gutter and hauled back, or left to storm off; the DJ's drops on the music's bars, announced, dancing, the water slopped onto the deck, a poser thrown over; closing time; a poo, the fish and Carl on the roof, the same shift for a seed; whole shifts played by the bot; in every week's draw with more VIPs, no Marco, its stars, its house set, stings, saves, props and pictures; and on screen (headless) the roof and the city 185 m down, guests chest-deep and lying down, the towels, the coach wading |
| `node river-check.mjs` | The Lazy River: a curving river with its mouths in the walls (only a stretch seen), places read back from where they are, the bridge and two stepping stones walkable and the rest water; both banks joined by the bridge and every station reached without wading; a guest who wants a tube, sits into it at the dock, floats with the current, goes round the loop out of sight, gets off at the exit dock and leaves the tube at the return, every tube accounted for; the coach landing on a stone at a run, falling short into the river, carried by the current and climbing out; a wipeout rescued with the pumps stopped; a poo and a wee cleaned from the banks; out of the water by the temple; a shift played by the bot; in every week's draw with its own stars; its calypso; the tube clips on every rider; and on screen (headless) the flowing water, the river as the lane, the rack's tubes, a rider boarding, floating and gone round the loop |
| `node kids-check.mjs` | The Kids Pool: its floor plan (three open zones, a gate, no lockers, its toys and song, every station reachable), only kids each in a look of their own, kids running all over the deck (never into the water or a bench) on a stream of their own, one POOL button to the emptiest part, chaotic paddling inside the walls and out when their time is up, a packed pool past ten (room for the party while it is on), a kid's points by their mood and the bot waiting for room, no Marco, more wees, its star targets, and the bot through a shift |
| `node progress-check.mjs` | A run worth repeating (Phase 2): the pool ladder (since 16 November 2026 every pool open from the first run, the arena the finale), the week's pools (the old draw from a list: a new pool at once, never two days running; the rotation in a run: six different pools, two weeks running sharing none, every pool by week 3, six lost runs that never start at the same pool, a week under way redrawn, an older save), difficulty by week and the smoothed levels, the first visit at the band's foot, the season finale, one money (perks out of the Date Fund, the tip jar and sponsors into it, Marina's texts once), the coach's gear by stars, what a run leaves and what a game over keeps, an older save carried over, the album's stills and scenes, the ending and its credits, and the screens wired |
| `node phase3-check.mjs` | Depth and feel (Phase 3): the happy streak's tiers (to ×2.5), saves and tips feeding it, its breaks with who broke it and the guest putting it at risk; coaching tips (asked once a workout from their own stream, the coach's E at the lane's end, faster and happier, lapsing); the big moment (scheduled at about two thirds of a shift, never too near either end, one kind for each pool, announced, graded and stamped, waiting for a rescue); the race played start to finish (the lane kept clear, the whistle, the starter going alone, the pile-up); the Lazy River's two ways round (the rapids quicker, loved by thrill-seekers, a chiller's wipeout, too many at once); the rooftop's seating (wishes, verdicts, the cabanas, a VIP's tip in one); and a highlight played from a shift's real record, matching it tick for tick |
| `node intent-check.mjs` | What a tag says, in every pool: one picture and at most one word of 12 letters, one speaking for all where all want the same, the rare states by hand; the pictures' cells; the tags always at their guest |
| `node hand-guide-check.mjs` | The hand that shows where to click, through the three guided shifts: the first guest at once, the swimmer, then the lane, the ✓; the later guests after 1.5 s and 4 s, only after 3 s in the second and third lessons; never a lane the game would call wrong, never the fins guest before their fins nor in the cramp; nothing outside the lessons, in co-op, the Coach Cam, a replay, a pause or a dialog; the shift is the same with and without it |
| `node layout-check.mjs` | Moving stations: in every pool each has plenty of places and is refused the water, the doors, the queue, the furniture and the others; its box, reach and use go with it; put back, the plan is the drawn one; whole shifts with things moved into the guests' way every few seconds leave nobody stuck; replays, crews, two games over the network and the save |
| `node layout-view-check.mjs` | The same on screen, in all 15 pools built as a shift has them: each station goes in one piece with its boards, signs, labels and clicks, nothing else stirs, nothing new is made, in a few milliseconds |
| `node onboarding-check.mjs` | The first ten minutes: a card and an easier first visit for every new pool (never the first Monday), the pools seen and the tutorial kept in the save; the three guided shifts (29 November 2026) as `guidedShift` builds them (the Community Pool's pool one lane wide or two, their own guests, over when they have gone, no VIP, Marco, golden guest or incident, the door's lesson card) and played through by a script: one lane and four beginners (select, lane, more, well done; over in under a minute with three stars; no fins guest, no wet spot), two lanes and two speeds (sorted it passes at once or slowly, mixed three ways it does not, the verdict says so for two of different speeds; the tips in order), two lanes with fins (the station within 4 m of the line, fins with their marker on the station then the guest, lane, then the cramp: ring, dive, swim, climb out, ring back on its hook, well done; no incident; passed); `guidedDue` in the week (the first shift, then the second until passed, then the third until done, never a veteran's Monday, the finale Saturday or the overtime; the save keeps `tutorial`, `sorting`, `lesson2`); an older shift without lanes plays the club's three; no fins marker outside the lesson; skipping; the lane verdicts; one meaning per key; the main screen without the old map and the one-card start; the calmer HUD; less UI (the Water Check, the fins and the hand only when needed, no Interact button, the status box with news only, station names near the coach, a tag on every guest, a zone or spring taking the longest-waiting guest) |
| `node wet-check.mjs` | Wet spots and the mop: a bucket in every pool, one in five swimmers climbing out dripping a spot (its own random stream), a spot that never dries, a slip and lost points for a guest, the coach down for 1.3 s when he steps in one (not again on his way off it; a jump clears it), the mop grabbed, used and put back (E or Q), spots that merge, and the bot mopping in every pool |
| `node pee-check.mjs` | The wee: a third of sick guests (half at the Kids Pool), the 🚽 warning and its prevention, a missed one turning the water yellow, emptying the pool and costing as much as a poo, cleared with chlorine alone; a poo still a poo |
| `node disco-check.mjs` | The Aqua Disco: its floor plan (four zones, no blocks, a stage past the pool, no locker rooms but one door in the back wall that guests and a dog come in and leave by, every station, fixture and queue spot reachable), a class of aqua dancers whatever the level wrote (Marco and the VIPs too, Marco's toast a dancer's), rows down a zone facing the stage with the front row by it, four to a zone comfortable and six packed (moods fall, one toast, in zones), zones not lanes in toasts and stings, the dance routine |
| `node audio-check.mjs` | The sound's chains of nodes: each one let go of when its source ends (a node that refuses breaks nothing), one shared noise buffer from a random place fading through the gain, the cheer and the music ending the same way |
| `node report-check.mjs` | The report service (`netlify/functions/report.mjs`) against an in-memory store that scrambles the order of a listing as the real one may: a good POST and every way to read it back, a report sent again replacing its earlier copy, the cap of 40 per device, every refusal (bad JSON, fields, device code, id, version, a body over the limit sent without a length, methods), the per-device and site-wide rate limits (and the separate budget for a report sent again), the admin list on and off and with a wrong key, no address or other header stored, a failing store answered with a JSON 500, and that `netlify.toml`, `package.json` and the lock still carry the function, its package and the format glob |
| `node report-send-check.mjs` | Sending a crash report: the device code, the player's say on automatic sending, where sending is offered (never in the desktop app), what is posted (the slim copy a playtest sends again and again, and a report too big for the service shrunk to fit with its newest lines kept), and every way a send can fail told plainly |
| `node crashlog-check.mjs` | The crash log: breadcrumbs and errors kept and capped, repeats counted, one storage key per launch, a page that vanished mid-shift told from the background, a closed page and another tab, reports and issue links that fit, a playtest's budget, flagged problems and recorded shifts, a full or broken storage, and the browser wiring against a fake browser |
| `node karen-check.mjs` | Karen: on level 4's plan, through a locker door to the coach, follows and stays off the water, annoys each person once (they stop, resume after), hold-E ring fills and drains, planted coach, latched click-to-calm, +100/+50, leaves and the influence ends, swimmers generated identically, and on screen: scribbles, her circle, hands over ears, the coach's pat |
| `node coachcam-check.mjs` | Coach Cam: facing follows the look, E prefers what is in view, view-relative movement, eye and water-level height with the body hidden, hand lag and settle, head bob (off with reduced motion), landing dip, items in hand, field of view, crosshair target |
| `node fish-model-check.mjs` | The fish model: the file's shape (one mesh, matte, no skeleton, nose to +z and back to +y from its vertices), fish dressed when the model comes or when they are made, each with a wave of its own and one program, a model that does not load leaving the koi, and the fish of the incident seen in the pool only once the kid has tipped it out |
| `node cinematic-check.mjs` | The intro cinematic: three shots in about five seconds in every venue (the coach's in front of him, the sweep low on the deck), the venues' own beats (the snow monkey, Valentina, the DJ and the bartender close up, the Jumping Pool's crane from low to high, the coach out of them), the world's camera and the coach's acting while it runs, the overview's lens back after (by itself or skipped), the shift held, the skip and the Settings switch, never in co-op, the Coach Cam or a replay |
| `node flow-check.mjs` | The flow director (25 December 2026): short shifts alone and in crews, played at a person's pace, always have something to do and lose few guests; the same seed is the same shift; no director without the flow; a system's `filler` drawn, arrivals held when the deck is full; jobs to the last seconds, content guests home content at the whistle; a crew's extra incidents of other kinds |
| `node runner-check.mjs` | The runner: the way round of every pool on dry deck (never water, a wall or a counter) and long enough; in every pool a coach on foot at a person's pace can stop one; left alone, the fall with its points, moods and wet spot; two playing tag stopped by one whistle, a crew, the director's limits; nothing else moved |
| `node asks-check.mjs` | High tens and nervous guests: a nervous guest will not go in, gets over it alone or with a word; a high ten stops the guest, missed they walk on; in every pool a coach on foot can give one, never where they do not fit; the director's limits; nothing else moved |
| `node fun-check.mjs` | The fun plan of 14 November 2026: the third star's pay; the day's doors (a later pool swaps the two days, never two days running, every rule fits its pool) and what each day rule makes of a shift; the pick (one free with a catch, six slots, a build that lasts the run) and what a build pays; overtime, the carry, a deluxe date and Marina's gift; a veteran's Monday; the challenges and the scrapbook; an endless week's conditions; the last call, making it up, the golden guest, the perks the simulation reads, the director's hold, breath and fill, the crossovers; a built shift played the same twice and a bot through a week of doors and picks; the page wired to it |
| `node reward-check.mjs` | The reward's window (2 January 2027): offered from the results' button, taken and paid once, three others, no thanks, the full build, Esc and a reload keeping the pick, Marina's gift in the same window, every perk's catch marked, the type sizes' floors |
| `node stickers-check.mjs` | The HUD of 13 November 2026: 25 stickers with their pictures, made by the tool from the game's own characters; a sticker and one line for every sting; one card an incident pending (three at once, the rescue first), a name and one short line that never names a key, in bot-played shifts in all 14 venues; the page with the stickers' row and card and no banner, status box or steps; no lane buttons, the chips that are left, and in every venue a place to click that glows softly while a waiting guest is selected and answers the mouse. |
| `node pace-check.mjs` | The game's clock: the limit counted in frames at every screen rate (60 to 240 Hz, with jitter), the rate measured from the frames, exactly k ticks a frame on a locked screen, steps even (under 2%) at every other rate, a dropped frame, a stall, a pause and a hidden page forgiven, the in-between values exact and restored (also when the draw throws), and every pool played with them on keeping the same hash at every tick |
| `node spawn-check.mjs` | Nothing made when something arrives: the stocks of bodies made ahead and what a spare may not be in (the lists of what can be clicked, over ten shifts), the warm-up leaving everything as it was, late models never seen, the props asked for before the shift, a body whose model fails given a plain one, the walk planner's budget |
| `node readout-check.mjs` | Signs whose numbers change in play: panes that pick their letters (left, right, middle, facing the reader), the timing board, the Gala's scoreboard out of its box, the equaliser's bars, the wave machine's words; none sends its picture again |
| `node memory-check.mjs` | Nothing of a pool stays when the next one is built: all fifteen one after another, warmed up and played a few seconds with their incidents; every scene can be collected, every shape drawn is let go of, the same few shared pictures stay; what waits for a model is remembered and not kept, and a scene's pictures are fetched in one place that keeps nothing |
| `node onsen-route-check.mjs` | The walk round the hot springs: the quick planner gives the old one's path, number for number (3,000 pairs; `--long` 30,000) |
| `node ordinary-frame-check.mjs` | A frame when nothing happens: the clips' tracks that say nothing taken out with every bone where it was, guests off screen stepped less, the coach's face the same to the bit, the crowds sent in thirds, the screens redrawn twelve times a second |
| `node hud-perf-check.mjs` | The page in a frame: no size asked of the page in a shift's frame, animations started again without a layout, one tag parsed for all |
| `node launch-check.mjs` | The loader: off only when the menu is really drawn (30 s at most), the launch told in the log, what can wait loading behind the menu |
| `node esc-check.mjs` | Esc in a shift opens the pause menu and the same key press never closes it |
| `node perf-check.mjs` | Performance, kept from coming back: a venue's every texture, shader picture and skeleton freed with it; venues loaded when played; no layout read per frame; the crowd drawing one pose; and the second pass: the cues' pulse set where something pulses, a picture on the card sharpened there (the cast's before the first frame), flat see-through things in one pass, a shadow material each for the characters and the crowd, the tags, alert, prompt and HUD reading nothing from the page and writing only changes, the log's housekeeping between frames, the hitch line, nothing made new by the deck's contacts and the loose props. |
| `node loose-check.mjs` | Loose props: a kit in every venue on free deck by the walls, apart, clear of the stations, the same places each time; a ball kicked away, a pot rocking at a walk and falling over at a run, a jump clearing a board, a guest strolling past toppling nothing, a new shift putting everything back, the cruise's chairs and balls sliding with the roll, the simulation untouched |
| `node swimmer-model-check.mjs` | The swimmer models (stand-in skeletons): the choice and its switch, who gets which look, the clip rules (walk and run by foot speed with hysteresis, swim, scratch, panic) and each model's own ground speeds, the poses laid over the clips (arm and leg directions, easing), the swap in the scene and back, the Panic clip and its fallbacks, the VIP crown (and no sash) and daredevil star and cape riding on the head and chest bones, the type disc, queasy tint and a model that breaks being dropped; the cannonball men: the Cannonball clip followed through the incident, the swim in the water, and the crowd's panic (swimmers held upright in the water, the queue hopping) with the models and with the classic swimmers |

Read the selected test's imports before running it in a new environment. CPU scene checks use the runtime's canvas dependency and are not GPU rendering tests. Historical checks passed during implementation, but that is not a claim that this documentation update reran every suite.

The latest gameplay sprint verified backward slip poses, angry cues, differentiated cramp animation, preserved simulation positions, and service/rescue behavior through CPU/deterministic checks. **Live browser/GPU rendering, real device performance, and actual audio playback remain unverified in the recorded evidence.** Do not describe programmatic checks as a visual or listening pass.

The September 27 update (chaos incidents, Splash Park, lighting) was additionally inspected in headless Chromium with software WebGL (SwiftShader) screenshots of every venue and lighting preset, the trampoline flip, a crash, first aid and a night blackout. That is a rendering pass, not a GPU performance test, and audio was not listened to.

The Coach Cam was checked the same way in headless Chromium:
- the menu switch at desktop, short-laptop and phone sizes;
- drag-to-look, walking along the view, arrow-key turning, V switching and the saved setting;
- the crosshair label;
- with the captured state faked, aiming at a queued swimmer 11 m away and clicking to select them, then clicking a lane to send them in;
- screenshots of the hands and the held items.

The browser's real pointer lock cannot engage headlessly, and there has been no GPU or real-device pass.

Incident moments were checked the same way, at 1280×800 and 390×844, in the club and in the night Splash Park:
- first and repeat stings, in both warning and danger colours;
- the banner fuse;
- the loud marker, and edge arrows including behind-you in the Coach Cam;
- save stamps, which replace the points pop;
- two chaos shifts fast-forwarded to the results screen with no page errors.

The new stings and cheers are procedural like the rest of the audio and were not listened to.

The September 29 update (the campaign map, twists, drills and bookings) is covered by `campaign-check.mjs`, `map-check.mjs` and the extended `season-check.mjs`. It was also driven through headless Chromium with software WebGL, in ad-hoc Playwright scripts that are not part of the repository:
- the map at 1920×1080, 1280×800, 1366×600, 1024×768, 900×800, 768×1024, 844×390, 390×844, 375×667 and 320×568, both acts, with every level open and with the real star-gated state (locks, clouds, coach, stars, yellow route);
- selecting by tap and by keyboard (arrow keys, Enter), the act tabs, and `?locked`;
- the booking picker (cards, Back, Replay keeping the booking), a drill from selection to results and back, and the chunk-clear flow through to the reveal, including Act 1's finale opening Act 2, with no page errors.

With software rendering the menu holds 60 frames a second. Real GPU and device performance, the reveal's timing on real hardware, and the new sounds have not been checked.

The levels 16–20 update (the Lagoon, the Arena, VIPs, the storm and the Coach Cam environments) is covered by the extended `campaign-check.mjs`, `season-check.mjs`, `shift-check.mjs` and `scene-check.mjs`. It was also driven through headless Chromium with software WebGL, again in ad-hoc scripts that are not in the repository:
- Coach Cam and overview screenshots of every venue: the Lagoon from noon to night and in a full storm, the club and the arena from the floor and looking straight up at the flags, an arena blackout;
- levels 16–20 played from the map through the booking picker (three cards, never a night booking) to the results screen, with the Coach Cam on and off, checking that only the outdoor venues get a sky and only the halls get a roof after every venue change, with no page errors;
- the map with all twenty levels at desktop size, and the level panel with the nine icons of the finale.

A frame issues roughly 320–520 draw calls in every venue and view (the Lagoon is the busiest), and 300,000–665,000 triangles with the shadow pass counted; the arena's Coach Cam is the heaviest (its crowd is about 300 triangles a person, its trusses plain boxes). Real GPU and device performance, how long a venue takes to build on a phone (about five seconds in software rendering, the same as before), and the new sounds (the storm sting, the VIP arrival) have not been checked.

The Karen update (October 3, 2026: the incident, her rigged model, the annoyed and calming animations) is covered by `karen-check.mjs` and the extended `season-check.mjs` and `scene-check.mjs`. It was also driven through headless Chromium with software WebGL (ad-hoc Playwright scripts, not in the repository): Karen walking, ranting, pointing, being calmed and leaving in the overview, the progress ring filling, a queued swimmer with hands over their ears seen close up from the Coach Cam, the coach's patting hands in the Coach Cam, and no page errors. Her model loads from `dist/assets/models/karen.glb`; real GPU performance with it (30,000 triangles, a 19-bone skin), real devices and the placeholder voice (never listened to) are unchecked.

The Steam and desktop update (October 3, 2026) is covered by `achievements-check.mjs`, `desktop-check.mjs` and the extended `hunt-check.mjs`, `coach-model-check.mjs` and `swimmer-model-check.mjs` (the `nomodels` switch). The desktop app was also run, not only checked: in a Linux machine with no graphics card (software drawing, a virtual screen) both from the source folder and as the packed folder, it started, showed the game with its own fonts, played a shift, wrote `saves/progress.json`, and, after the browser's storage was deleted, restored from the file; with no Steam client it fell back to "playing without it". The Steam overlay, a real achievement unlock, Cloud, the Steam Deck and the Windows and macOS builds need a machine with Steam and are unverified. The iPad crash is unverified too (see the second iPad report above).

## Direction already established by the creator

These decisions reflect iterative feedback and should survive future work:

- The game is for a paid release on Steam, single player first, with the look (lighting, textures) done last. Until then the work is the game's systems, mechanics, characters and a loop that makes people want one more shift (see [The goal: a paid game on Steam](#the-goal-a-paid-game-on-steam)).
- Incidents should be spontaneous: different on every play of a level, some limited to some venues. The creator ranks the catalogue in `docs/incidents.md` before the draw is rebuilt.
- Keep the pool horizontal, the camera close, and the experience game-like rather than a website surrounding a small game.
- Integrate locker rooms into the room boundaries; keep clear, audible door arrivals and practical routes.
- Start the coach at the middle of the near deck; keep waiting swimmers at the left starting-block end.
- Teach selection with swimmer/emoji glow, then lane glow. Make world tags clickable.
- Use emoji plus Beginner / Intermediate / Pro words for clarity.
- Keep a visible countdown, a brief breathing space before the first swimmer, and an easy 30-second first level.
- Preserve the level map (acts of ten levels, chunks of three, the coach on the level you are up to), the obvious level indicator, stars, and Next shift as the primary successful-result action.
- Keep the map minimal and aesthetic: an isometric island per chunk in the game's own style, soft clouds at the edges, very few letters. The resort is called Splash Park.
- Keep physical errands and a single carrying slot; equipment must not disappear during transitions.
- Make normal contacts gentle, fin slips backward and expressive, and rescue distress unmistakable.
- Let swimmers finish by swimming/climbing before walking around the deck.
- Let stomach failure visibly transform the pool and require a skimmer cleanup, disposal, return, and treatment.
- Keep music available from the menu and make emergencies audibly different.
- Offer the first-person Coach Cam as an opt-in switch in the menu, off by default; it never replaces the overview.

Earlier notes sometimes describe superseded behavior: three levels instead of the current twenty, a single life ring instead of three, narrower handoff reach, automatic cleanup, starting-end-only exits, or an at-wall cramp assist. The current systems above take precedence. Historical intent is useful context, not a reason to restore old implementations.

## The Godot test (27 October 2026)

`godot/` is a separate experiment, not the game: a Godot 4.7 project that rebuilds **one venue** (the Community Pool) with **Coach
Waters** and **one shift, no menu**, so the creator can judge how Pool Panic feels and looks in Godot against this three.js game. It
reads its layout, tuning and guest list from JSON exported from `dist/` by `godot/tools/export-data.mjs` (so both games use the same
numbers), copies its models from `dist/assets/`, and is checked and exported for Windows, macOS and Linux by
`.github/workflows/godot-test-build.yml` onto its own rolling release, `godot-latest`. Nothing in `dist/`, `desktop/` or the checks
depends on it. `godot/README.md` is its brief and plan; `godot/docs/` hold the coach, the gameplay and the venue as this game has them.
Its venue is dressed as the Harbourside Community Swim Club, every asset made in Blender by `godot/tools/blender/` and lit in Godot
(`godot/docs/look.md`).

**On the web site, a choice first (27 October to 2 November 2026).** For a week the site's first screen offered the game or the
Godot venue's web build (WebGL 2, Godot's Compatibility renderer: `godot/README.md`, "The web build"), which the Netlify build
fetched into `dist/godot/`. On 2 November 2026 the creator chose three.js ("there is no use for it now… whenever you open, let's go
to the main menu"): the choice, its build step and its check are gone, and the site is the game alone. The workflow still exports
the web build onto `godot-latest`, to unpack and serve by hand.

## Scope and future work

The implemented prototype is single-player, with twenty finite shifts across four venues (drawn on a two-act campaign map), five swimmer types plus VIP guests, three or five lanes, local progression, equipment errands, chemistry, deck/lane collisions, cramps, lost goggles, stomach emergencies, four chaos incidents, five mid-shift twists (one of them a storm) and the resort trampoline.

Levels beyond twenty, further venues, families, local (couch) multiplayer, accounts and network leaderboards are **outside the current prototype**, not promised features; the map has no slot for a third act. The release target is **Steam, single player first, as a paid game** (see [The goal](#the-goal-a-paid-game-on-steam)); the price, the launch date, a demo and any platform beyond Steam and the browser have not been decided, and those are the creator's to set.

Future design should deepen readable interactions and the one-more-shift feeling. Add an incident only when its warning, response, recovery, timing, and interaction with existing incidents are understandable. The incident-frequency question has an agreed direction (spontaneous draws, in `docs/incidents.md`) but no formula yet: it follows the creator's ranking, so do not invent one or expand scope based on guesses about past conversations.

## Working agreement for future agents

1. Read this brief, the actual affected modules, and relevant checks. Distinguish implemented behavior, historical requests, and your own proposals.
2. Confirm you have the full Site source. Verify that the checkout includes `dist/` and the supporting checks. Preserve the existing Site identity when editing or publishing.
3. Preserve established layout, controls, inventory conservation, local records, and incident timing unless the requested change explicitly alters them.
4. Update coordinates, meshes, hit targets, routes, and collision proxies together when moving equipment or architecture.
5. Preserve continuous physical movement and swimmer identity, lane, equipment ownership, and unfinished workout through recovery.
6. Keep simulation state authoritative. Bobbing and other cosmetic motion must not move frozen gameplay positions.
7. Use the smallest coherent change; do not add a framework, backend, another multiplayer system (co-op is `dist/net.mjs` over Steam), or unrelated redesign as routine cleanup.
8. Verify the concrete risk with relevant existing checks; for visual changes, distinguish CPU evidence from an actual browser pass.
9. Update this README when behavior or vision changes. Record what changed and any material verification limits.
10. Be explicit about where changes were saved: Site source and GitHub are separate unless a synchronization workflow is deliberately established.
11. Know the stage (see [The goal](#the-goal-a-paid-game-on-steam)): systems and the loop come first. The art pass is in ([The new look](#the-new-look-26-december-2026)): keep to its rules. Keep `dist/` free of anything that needs Steam or Electron; the desktop app and the Steam calls live in `desktop/` and behind `dist/platform.mjs`.
12. Read `CLAUDE.md` for how the creator works with agents, and keep it true when the way of working changes.

### Prior implementation references

Earlier work consulted Game Director, Gameplay Systems, Game UI Designer, and Graphics Builder guidance from https://github.com/majidmanzarpour/threejs-game-skills at revision `e5f301d548bb18c530afbece78cd25082f4cda9c`. This records provenance, not an installed dependency or a requirement to import a new framework. The current repository and creator's direction remain authoritative.
