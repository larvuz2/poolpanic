# No Running!: notes for the agent

A 3D pool-management game (three.js, ES modules, no build step, `dist/` is the game). `README.md` is the full brief and the module map; read the
parts that touch what you change. This file is what a new session needs before it starts: the goal, the order of work, how the creator works,
and how to check and ship.

## The goal

**Publish No Running! on Steam and make money with it.** It was Pool Panic until 24 December 2026, when the creator dropped the name (a live
US trademark). The name lives in `dist/name.mjs` (`node tools/set-name.mjs "New Name"` rewrites the files that cannot import it); the
repository, the site's address (`poolpanic.netlify.app`), the save keys (`pool-panic.*`), the `POOLPANIC_*` environment variables and the Godot
test keep the old name on purpose, and so do the notes below where they tell what happened then. Single player first, and online co-op for up to three over Steam (since 22
October 2026, below). Great graphics and lighting are wanted (the art pass, below). Everything is
weighed against: *does it make a player want one more shift?* The game has to be **addictive** and **spontaneous** (the same level never plays
the same twice: see `docs/incidents.md`).

## The order of work

1. **The game (now).** Systems, mechanics, characters, incidents, the loop. It has to work *perfectly*. This is where effort goes. The loop
   is **the run** (restructured on 16 October 2026; README, "The week: the main loop"): one START on the main screen; six shifts a
   week, Monday to Saturday, then Sunday is a date with Marina if the Date Fund is full, and the next week is harder; short on Saturday
   night is game over, and the next run starts at week 1. A new player's first shift is a gentle minute; every other shift is a pool from the
   week's rotation (`weekPools`, since 16 November 2026, README "Every pool from the first run": **every pool is in the weeks from
   the first run**, `LADDER` only the order a new player meets them in; a week is six different pools, the six played longest ago,
   `save.recent`, so no week repeats a pool and **a run that starts again never starts at the same pool**, the creator's: "I don't
   like to see the community pool all over and over… we have lots, so let's not be too repetitive"; a new venue joins by being
   added to `POOLS` and `LADDER`) at a level from the week's band (`WEEK_BANDS`, `tierFor`: difficulty by week), **with three
   guests in four of the level's crowd for one coach** (`SOLO_CROWD`, the creator: "too many swimmers… for a single player"; a
   crew has the whole crowd and more), with star targets made fair per pool
   (`scoreScale`) and smoothed across the levels (`TIER_SCALE`) by the coach bot. Week 4's Saturday is the season finale at the Grand
   Gala Arena, and its date the story's ending (credits, then endless). The pools: the Community Pool (since 28 October 2026
   dressed as the **Harbourside Community Swim Club**, the Godot test's building and props made cheap for this game, its own
   golden light: `dist/scene/harbourside.mjs`, README "The Community Pool as the Harbourside"; the classic pool stands in while it
   loads and with ?nomodels; since 30 October 2026 no locker rooms: the MEN's and WOMEN's doors flush in its back wall, and
   **no footprints at any venue's queue spots, ever**, the creator's), **Splash
   Park** (since 31 October 2026 dressed for real, three.js only: a Mediterranean park round a hotel, its assets made by
   `tools/venues/splash/`, `dist/scene/splashpark.mjs`, its own light at day, sunset and night, README "Splash Park dressed for
   real"; no lawn: tall trees round it and a painted horizon of hills, a village and mountains; no cabanas and no lockers: its
   changing rooms' doors are in the hotel's wall, the creator's; the classic park stands in while it loads), the **Sunset Lagoon** (since 31 October 2026 dressed for real like Splash Park, three.js only: a Polynesian beach club on a
raised boardwalk, a thatched beach house with the changing rooms' doors in its wall, tiki torches, a tiki bar, the beach with a
bonfire, `dist/scene/lagoonclub.mjs`, `tools/venues/lagoon/`; its light the game's own sliding hour, which the model follows),
the **Aquatic Centre** (indoor and competitive, where Marco "the Missile" always swims; since 31 October 2026 dressed for real,
three.js only: a competition hall on club championship day, `dist/scene/aquaticclub.mjs`, `tools/venues/aquatic/`, the changing
rooms' doors in its timing wall, the board, clocks, flags and crowd still the game's; **its crowd Meshy spectators**, five bodies
baked sitting and cheering at 450 triangles, instanced, every shirt its own colour, `dist/scene/crowd-models.mjs`, the creator: no
Blender-made characters, all Meshy or Tripo; and **two grumpy officials**, the Chief Judge and the Starter, seated at the officials'
table glaring round the hall, `dist/scene/officials.mjs`), the **Aqua
   Disco** (a party pool with no lanes: four zones of aqua dancers facing Valentina, the instructor, all on one dance routine and its
   own song, `dist/dance.mjs`, `dist/music.mjs`; every incident still comes; since 31 October 2026 dressed for real, three.js only:
   an art-deco nightclub round the pool, `dist/scene/discoclub.mjs`, `tools/venues/disco/`, what moves to the beat still the game's,
   the Rooftop Pool's DJ and bartender models, a ceiling for the Coach Cam only), the **Kids Pool** (only kids, who run all over the deck
   until the coach catches one, no lanes, one POOL button, chaotic paddling, floating toys, its own song; more wees and poos; since
   31 October 2026 dressed for real like Splash Park, a seaside playground with beach huts, a slide turret and a painted seaside town:
   `dist/scene/kidspool.mjs`, `tools/venues/kids/`, the shared kit `tools/venues/common/` and `dist/scene/dressed.mjs`),
   **Senior Aqua Fit** (a Victorian glass conservatory, the premium-dressed venue: photographs and Tripo models, golden light, clear
   water over a mosaic; only seniors, who walk stooped and slowly, a third in wheelchairs who stand up out of them when given a lane
   and sit back down on the way out; glass doors, no lockers; a tea-dance song; since 1 November 2026 dressed for real, three.js
   only: the Palm House Baths, a Victorian palm house with a salon hang on its back wall, clusters at every edge of play and a
   pleasure garden outside, `dist/scene/seniorclub.mjs`, `tools/venues/senior/`, the spa's water, the notes, the treats and the
   sun's shafts still the game's), the **Lazy River** (a jungle water park with no pool and
   no lanes: a river curves through the room, out of a cave behind a waterfall and into a jungle temple, and only that stretch is seen;
   every guest wants a tube from the rack, is sent on the lazy loop or down the rapids (a chiller or a thrill-seeker), gets on at the ALL ABOARD dock (TubeBoard), lies back in it (TubeFloat) round a loop out of
   sight and gets off at the EXIT dock, leaving the tube at the tube return for the coach to rack; a rope bridge and two stepping
   stones the coach jumps to, a jump that falls short lands him in the river; `dist/river.mjs`, `dist/river-ride.mjs`,
   `dist/scene/river.mjs`; a calypso song; since 1 November 2026 dressed for real, three.js only, with photographic materials: the
   Lost Temple of the Lazy River, a temple courtyard the jungle has taken back, the cave, the temple of the Lazy Idol, the bridge,
   the docks, the expedition's camp, `dist/scene/riverclub.mjs`, `tools/venues/river/`, the water, waterfall, flames, parrots and
   tubes still the game's), the **Wave Pool** (a surf park with a beach and no lanes: guests walk in and straight
   into the waves, the coach meets them with one of five tubes; every crest makes a bather dizzy, a dizzy one hit again is knocked
   under (a ring rescue); the WAVES button stops the machine and the bathers grow impatient; a monster wave announced by a siren;
   `dist/waves.mjs`, `dist/wave-pool.mjs`, `dist/scene/wave.mjs`; surf rock; since 1 November 2026 dressed for real, three.js only:
   a 1960s surf park in the late-afternoon sun round a streamline-moderne wave house, `dist/scene/waveclub.mjs`,
   `tools/venues/wave/`, the game's moving parts placed at the model's `Anchor_<Name>` places, the creator: "extra focus on
   environment design"), the **Rooftop Pool** (an infinity pool 185 m above a
   city at sunset, Marina Bay Sands style: nobody swims, guests come up two lifts at opposite ends and are seated by the coach (the water, a sunbed or a cabana, by their
   wish) to chill in chat groups in the water or on sunbeds and cabanas; margaritas on a tray of three from the SKY BAR, messy sunbeds to tidy, a tipsy guest's selfie on
   the infinity edge to talk down before they go over into the gutter and must be hauled back, the DJ's drop that slops water onto
   the deck; the coach can wade; lots of VIPs; 14 Tripo props, a Meshy DJ and bartender; `dist/rooftop.mjs`, `dist/roof-plan.mjs`,
   `dist/scene/rooftop.mjs`, `dist/scene/city.mjs`; deep house built round the drops; since 1 November 2026 dressed for real,
   three.js only, with photographic materials: the Sky Pool of Hotel Vertigo, quirky at its edges (the window cleaner's cradle,
   the phone net, the pigeons), its posters made with our coaches as references, `dist/scene/roofclub.mjs`, `tools/venues/roof/`,
   the water, the edge's flows, the lifts' doors, the LED wall, the neon, the city and the cast still the game's), the **Cruise Ship** (a physics level: the
   pool deck of a ship at sea that rolls, never in a rhythm: calm spells, then a swell leans her to one side, the big ones announced
   by the ship's bell; everything loose slides downhill, the people on deck, the coach, the sun loungers along their rows, which
   end up adrift until the coach straightens a row (E); someone at the pool's end slides in and must be helped out (E); the pool
   sloshes over its low end; a pool across the deck with two lap lanes and free water where half the guests chill as on the
   rooftop, margaritas from the Lido Bar; `dist/ship.mjs`, `dist/cruise-plan.mjs`, `dist/scene/cruise.mjs`; yacht pop on a steel
   pan; since 1 November 2026 dressed for real, three.js only, with photographic materials: the Lido Deck of the Panic of the Seas
   at golden hour, the kraken on the pool's floor, the Lido Bar, its own painted sky, the model rolling with the ship and the
   shader in its frame, `dist/scene/cruiseclub.mjs`, `tools/venues/cruise/`; the people in its pictures repainted as our own
   characters with GPT Image 2.5 and the coaches as references, the creator's), the **Mountain Hot Springs** (four natural hot springs on an icy terrace in the snow, SPRING 1–4 for the four springs:
   guests waiting in the snow grow cold and hug themselves (ColdHug) until sent to one, where they sit to the shoulders; snow
   monkeys come out of the forest for the warm water, shooed by running into them, and one that gets in makes the spring panic
   until shooed out from the rim; the coach skates and slides on the ice (IceSkate, IceSlide, `venue.ice`) and wades in the springs;
   `dist/onsen.mjs`, `dist/onsen-plan.mjs`, `dist/scene/onsen.mjs`, `snow-monkey.glb`; koto and shakuhachi; since 1 November 2026
   dressed for real, three.js only: a bathhouse of charred cedar and plaster under a snowy roof, stone lanterns, snowy cedars,
   wooden stations, `dist/scene/onsenclub.mjs`, `tools/venues/onsen/`, every place taken from the game's own plan by
   `tools/venues/onsen/plan.mjs`, the water, steam, snowfall and cast still the game's), the **Jumping Pool**
   (24 October 2026, last on the ladder: a country club's deep pool with no lanes and a diving station at each end, LOW 1 a green
   springboard, MID 2 a yellow 3 m platform, HIGH 3 a red 6 m platform, each with its stairs and a line; the boards open one by one
   in a shift; the right height for the guest's skill is clean points, too high wipes out (a beginner on HIGH 70% of the time: a
   wipeout is the cramp's ring rescue, then a massage bed or home) or chickens out, too low a bored pencil jump, few points and a
   cross guest; every jump drawn under gravity with its own launch, spin and entry; 😎 show-offs who say Pro (E checks them), 😤
   line-cutters (E sends them back), divers waiting for a clear landing; no chlorine, poo or vomit in the diving pool, but a hot
   tub, TUB 4, for guests who only come for it, with the springs' poo and wee; two massage beds (the near side, the camera's, kept narrow so the HIGH
   boards stay in view: a long rectangular tub and the beds end to end along the walk by the pool, the camera leaning toward the far
   side, `cameraFollow.biasX`); Carl and the leopard
   man come as divers (cannonballs, not incidents: no Carl, fish kid or dog incident there); its big moment THE DIVE SHOW;
   `dist/dive.mjs`, `dist/dive-plan.mjs`, `dist/scene/dive.mjs`, `dist/scene/dive-view.mjs`; a swing with a slide whistle;
   since 1 November 2026 dressed for real, three.js only, with photographic materials: the Splashworth Country Club (est. 1927),
   its CHICKEN-OUT ZONE, judges and SPLASH-O-METER, its Hall of Fame and founder's portrait made with our coaches as references,
   `dist/scene/diveclub.mjs`, `tools/venues/dive/`, the water, the springboards' planks, the tub's water, the gates' leaves, the flag
   and the divers still the game's) and
   the Grand Gala Arena (the season finale; since 2 November 2026 dressed for real, three.js only, with photographic materials:
   THE POOL PANIC AWARDS in a grand old domed arena, the trophy turning in a niche over the screen, opera boxes, the champagne bar,
   an ice swan, a press pen of rubber ducks, the royal box's empty throne (Reserved · M.), its pictures with our coaches as
   references, `dist/scene/arenaclub.mjs`, `tools/venues/arena/`; no locker rooms: the changing rooms' doors in the stage's wall,
   the creator's; the screens, marquee, drapes, trophy, crowd in its evening clothes, scoreboard, spotlights and balloons still the
   game's). **One fin station in every pool that hands out fins, by the pool's lower-left corner on screen** (since 18 November
   2026, the creator: "the fins should always be on top of the station… they're always in the same place… in the lower-left
   corner, really close to the lower-left corner of the pool"): the Community Pool's own table with the fins lying on top
   (`dist/scene/fin-station.mjs`, `tools/venues/common/fin_station.py`), at `finCorner(pool)` (spatial.mjs `FIN_CORNER`: the
   camera looks from the pool's −x side, so the screen's lower left is its −x, −z corner); a dressed venue's own baked rack is cut
   out as it loads (dressed.mjs `BAKED_FIN_RACKS`), and a new pool with fins puts its station there too (`fin-station-check.mjs`).
   Each venue has its own thing; the incidents are drawn afresh each shift, so the same one can come two shifts
   running (the creator wants that). Every shift opens with **the intro cinematic** (since 5 November 2026: 4.9 s before the countdown, the coach close up, a low sweep across the venue, the coach jumping and freaking out; a beat of the venue's own at four of them, `VENUE_SHOTS`: the snow monkey by its rock, Valentina on her stage, the DJ and the bartender, and the Jumping Pool's crane from low to high instead of the sweep; the shift held, any key skips, Settings > Intro cinematics turns it off, never in co-op, the Coach Cam or a replay; `dist/scene/intro-cinematic.mjs`, README "The intro cinematic"). In every pool **loose props react** (since 5 November 2026, on screen only, never the score: balls kicked away, boards and chairs shoved, pots and cones knocked over at a run, `dist/scene/loose.mjs`, README "Loose props"), and **one swimmer in five climbing out drips a wet spot** that never dries until the coach
   mops it (Q, `dist/incidents/wet.mjs`; the coach slips in one too, down for 1.3 s, unless he jumps over it), and a tummy ache can be a poo or **a wee** (yellow water, chlorine only). **Marco swims in
   more than half of all shifts, in every pool but the Kids Pool and the Rooftop Pool** (`STAR_CHANCE`, 0.66; at Senior Aqua Fit, the Lazy River, the Wave Pool, the Cruise Ship, the Mountain Hot Springs and the Jumping Pool, where he dives, too; at the Mountain Hot Springs nobody swims, Marco neither: every guest only relaxes, their tag ♨️ Hot tub, never a swimmer's skill, the creator's, 2 November 2026; a VIP or Marco arriving shows no message anywhere, they just appear), and **VIPs come in every
   shift**, more as the run goes on (the creator wants to see them often); incidents drawn by a director
   (`INCIDENT_ORDER` in `dist/week.mjs` is the creator's to reorder: after the lessons the opening brings them one, two and two a shift until all are
   met, then a fair mix where one that just came is less likely, `RECENT`). A shift not passed pays nothing but the week goes on. Marina's
   wishes for each shift, and (since 14 November 2026, the fun plan below) a door to pick before each shift and a perk to pick after
   each one passed, two of the three paid out of the Date Fund (one money). **FREE PLAY** (on the menu since 21 October 2026, `dist/free-ui.mjs`) is
   a window of every pool, like the coach's locker: the pools a run has worked at, at a difficulty a run has reached (Easy to
   Expert), a shift without the week (`freePlayShift`) with its own bests; **dev mode** (`dist/dev.mjs`, Settings > Developer, `?dev=1`/`?dev=0`, on by default for
   the creator's tests: `DEV_DEFAULT`; **since 24 December 2026 a Steam build locks dev mode, the Look tuner, playtest mode, reports and co-op off whatever `DEV_DEFAULT`, a save or an address says**, `dist/channel.mjs`: the release has no DEV item either, the reviewers' variant only the DEV menu) opens every pool and difficulty there. Since 6 December 2026 dev mode also shows a temporary **DEV** item on the main menu (`dist/dev-menu.mjs`, README "The Dev menu"): one click starts any pool, a challenge (`DEV_LINKS`, a line each: The Leak first) or an incident forced a few seconds in, and it goes when dev mode does. Marina never appears on the deck: only in texts, wishes and full-screen
   scenes, whose videos the creator will add (`VIDEOS` in `dist/marina.mjs`); until then each scene shows a still (`ART` in
   `dist/story.mjs`, generated from the creator's pictures). The coach is **Coach Waters** (renamed from Coach Panic on 15 October
   2026; his file is still `coach-panic.glb`). Since 21 October 2026 he has **a face that acts** (no mouth: eyes, lids, pupils,
   brows, moustache on 18 bones under `Face`, `tools/blender/coach_face.py`, run last on his file) and nine expressions the game
   picks from what happens to him (`dist/scene/coach-face.mjs`: alarm, panic, struggle, dizzy, relief…), with three clips of
   trouble: **Startle**, **FreakOut**, **Haul** (README, "Coach Waters — the coach's model"). The game always plays the new character models (no crash tier and no saved choice brings
   the classic ones back), the Coach Cam is off at every launch (Settings has its on/off switch too, 30 October 2026; the game is played from
   above and this view stays as an optional extra, "leave it!", the creator's, 2 January 2027: do not take it out), and the logo is top left.
   **The diagnostic and the plan (19 October 2026).** An analysis of the loop, the hook and the goals (the "Pool Panic Diagnostic"
   page) found the toy great and the game around it unfinished: nothing teaches it, the first hour asks too little then too much,
   nothing lasts between runs. Its plan, in phases, which the creator approved ("let's go with your recommendations"):
   **Phase 0** (fix what's broken: the booking bug, cramps spaced out, every pool's star targets recalibrated with cramps on, a
   30 s limit on held clocks, unique names, the results card at 720p, game-over wording, wishes and incidents met, signs only
   for met incidents, a short Help) is **done**. **Phase 1, the first ten minutes** (a guided first shift that teaches by doing,
   `dist/tutorial.mjs`, since 29 November 2026 three, all at the Community Pool in a pool one lane wide, then two (its basin as wide as its lanes, the Harbourside's coping, tile
   bands, ladders and deck brought in round it: `withLanes`, `narrowBasin`, `warpBasin`), with their own few
   guests and over when they have gone, `GUIDED`, `guidedShift`, `guidedDue` in week.mjs: the first shift one lane and four
   beginners; from the second, two lanes, beginners and Pros, passed only sorted, `save.sorting`; then
   two lanes, fins (the station by the waiting line) and a cramp rescue (done once the swimmer is out, then the first runner),
   `lessonDue`; **since 25 December 2026** the second is played once, passed or not (the third says the sorting again), and the
   third comes back once only if the swimmer was not saved (nobody is left standing in it: after 45 s the swimmer gets out alone); then
   **the opening adds a layer every shift** until all five incidents are met, whatever the run (`OPENING`, in `INCIDENT_ORDER`: the 1st;
   the 2nd and 3rd; the 4th and 5th), and what else is new waits its turn (`later`: no race, VIPs, tummy ache, high tens or nerves in the
   first of them; **a new thing goes in a later shift, never all at once**); its fins marked with metres like the life ring, `near` in coach.mjs; a card and a two-levels-easier shift the first time each pool appears, `POOL_INTROS`; the lane choice judged
   at once, `laneVerdict`; one meaning per key, the numbers for places, Z waves, B bar; the old map off the main screen; a calmer
   HUD, since 5 November 2026 less of it: the Water Check, the fins and the hand only when needed, no Interact button, tags only
   where who goes where is a choice or a guest needs the coach, and the HUD the Overcooked way: nothing over the pool, the shift's
   **Splash Coins** bottom left (+N green, −N red) and the clock bottom right, the venue and star targets in the pause menu; README "The first ten minutes") is **done**. **Since 13 November 2026 the HUD is stickers and no lane bar** (README "Stickers, and no lane bar"): no row of lane buttons (a guest is sent by clicking the place in the pool, which glows softly while a waiting guest is selected and brightens under the mouse; a few chips at the bottom only for what is no place in the pool: the river's two ways, the rooftop's seats, the bar, the wave machine), and every pending incident is a **sticker** at the top of the left column (25 of them, GPT Image 2.5 from the game's own characters, `tools/hud/stickers.mjs`), an exclamation mark at its corner, its card (a name and one short line, **never a key**: "Find Karen and calm her down") only under the mouse; no incident banner, no steps, no status box (`dist/incident-cards.mjs`). **Phase 2, a run worth repeating** (the pools as a ladder opened across runs,
   three to start and one more with every date; what lasts in the coach's locker: the dates album, coach gear opened by stars, the
   best stars per pool; difficulty by week with every level smoothed; one money, perks out of the Date Fund; the Gala as week 4's
   finale and the story's ending with credits, then endless; the goals tuned with the coach bots; README "A run worth repeating") is
   **done**. **Phase 3, depth and feel** (`dist/big-moment.mjs`: a big moment at about two thirds of every shift from the first
   Tuesday, one kind per pool, the race in the lane pools; `dist/tips.mjs`: coaching tips in the lap pools; the river's lazy loop or
   rapids and the rooftop's seating as their decisions; the streak's named tiers to ×2.5, fed by saves and tips; `dist/highlight.mjs`:
   the funniest moment replayed from the shift's own record at the end; star targets measured again; README "Depth and feel") is
   **done**: the expert bot idles 20 to 29% of a mid-level lane-pool shift, from about half. **The main menu** (20 October 2026,
   README "The main menu"): a 3D stage behind it, the Old Town Baths a moment before the doors open (`dist/scene/menu-stage.mjs`: a
   painted far wall, a real deck where Coach Waters paces, a dark mirrored pool), CLICK TO ENTER, recorded music and button sounds
   (ElevenLabs), one column (START, FREE PLAY, COACH'S LOCKER, SETTINGS, CREDITS), START opening the doors into the shift, Settings
   (volumes, brightness, grain, graphics, motion, full screen, Coach Cam mouse) and Credits (`dist/title.mjs`). Since 21 October
   2026: no CLICK TO ENTER (the menu and music at once), START only (never CONTINUE), no week on the menu, a click outside any
   window is its back button, and **real guests behind the doors** (`GUESTS`: the leopard man left, Cannonball Carl right, Marco in
   the middle, Valentina and three swimmers on their waiting clips; no fish kid, no Karen; nobody near enough to the doors to come
   through the glass), seen through the frosted glass as their shadows (a mask of them drawn each frame) and as they are when the
   doors open; the choices at the bottom left; in a browser, which holds sound until the first click, *Click anywhere for sound* in
   the corner until then. **Since 2 January 2027 everything on the menu's stage answers a click**, small and physical (the creator:
   "the world interacts… like if a fly was flying through the character… subtle details"): the coach and his fly (his clip SwatFly),
   the plants, the water, the mop, the clock and the rest (`dist/scene/menu-play.mjs`, `dist/menu-tap.mjs`; README "The main menu").
   Every reaction ends by itself and leaves the stage as it was, and START clears them all; a new thing on the stage gets one too.
   Its middle window shows only sky. **In a shift every message stands in a column on the left** (the incident's sting and the incidents' stickers, the
   tutorial's tip, the streak, the toasts, the selected guest: `#hud-rail`, 21 October 2026, "never block the central view"),
   inside the strip the camera keeps clear, so the middle of the view is the pool's alone. The creator's choices: the ladder, one money, an ending, a guided first shift, **no new pools until
   Phase 2 is done**, and **keep the reward (the Sunday date) as it is for now** ("we'll change it later").
   **Online co-op (22 October 2026, README "Online co-op")**: PLAY WITH FRIENDS on the menu, up to three players over Steam, the
   Overcooked way (a friends-only lobby, the overlay's invite or Join Game, a slot each with ◀ ▶ to pick a coach nobody else has, READY,
   the host picks the pool and difficulty and starts). Six coaches (`dist/crew.mjs`): **Coach Waters** (a single player is always
   him), **Coach Brooks** (the senior coach: shorter, rounder, grey moustache), **Coach Rivers** (a young woman coach), and since 23
   October **Coach Storm** (the tough coach: shaved head, tattoo sleeves, no moustache), **Coach Fontaine** (an afro, no cap) and
   **Coach Marsh** (the grumpy one, round as Carl and rigged like the leopard man, a scowl even at rest: `--temper`), the new ones with every one of Waters' clips and his face (no mouths); a new coach goes at the end of `COACHES`. **Many hands**
   (`dist/teamwork.mjs`, 23 October 2026): every coach holding E on a hold-E job fills its wheel faster (Karen: 8 s alone, 5 for two, 3 for three), and the
   wheel shows the faces of the coaches on it, a second ring once two are (no numbers); Karen first, then the massage, the same for any hold-E job to come. **The massage** (23 October 2026,
`dist/incidents/massage.mjs`, README "The massage"): a massage table in some pools only (the Sunset Lagoon, the Aquatic Centre,
Senior Aqua Fit, the Grand Gala Arena: `fixtures.massage`; and two beds side by side at the Jumping Pool, `fixtures.massageMore`, a
session per bed; the director draws it only there, `VENUE_INCIDENTS`, not one of the
five in `INCIDENT_ORDER`); the next swimmer out lies on it face down and their patience runs out (−100) unless a coach holds E at
the table (8/5/3 s, many hands, each coach at a place of their own); every coach has a **Massage** clip (hands pressing in turn,
like chopping a salad), each made for the table's height (`--massage-lift`), Coach Brooks on a little step. **The influencer**
(5 November 2026, `dist/incidents/influencer.mjs`, README "The influencer"): the rooftop's selfie brought to other pools, a venue
incident like the massage, drawn at random at the Wave Pool, the Aqua Disco, the Lazy River and the Grand Gala Arena only
(`selfieSpots`): a guest stands filming on the deck's busiest walk (the Selfie clip, the pink phone), guests and coaches who walk
into them trip, and a coach holds E (Karen's wheel, 8/5/3 s, many hands) until they put the phone away and leave. **The leak** (5 December 2026,
`dist/incidents/leak.mjs`, `dist/leak-plan.mjs`, `dist/scene/leak-view.mjs`, README "The leak"): the indoor pools with a plant
room only (the Aquatic Centre; since 2 January 2027 the Aqua Disco and Senior Aqua Fit too), a venue
incident like the massage; the pool's water drops (55 s to dry) and the swimmers with it, the coach walks into the PLANT ROOM door
and plays a little 3D platformer in the flooded plant room (since 11 December 2026 the creator's order in a room half as big
again: a real pendulum on the overhead pipe first, the hammer on the workbench's island, big pallets to hop with it, a slip in
the water, hold E at the leaking tank, Karen's times), its own camera; `?leak` in dev mode forces it. **One engine, a plant room
per pool** (the creator: "the exact same… but just a different kind of arrangement… the interior… in the same textures and
materials" as its pool): a room's arrangement is plain data (`dist/leak-rooms/<id>.mjs`; always a pipe before the hammer and only
platforms after it, hops of 1.7 m) and its look a dressing (`dist/scene/leak-rooms/<id>.mjs`, the hooks at the top of
`leak-art.mjs`), with the same tanks, heaters, pipes and hammer; a new one is those two files, a door in the venue (`leak`) and a
line in `DEV_LINKS`. A crew of two or three gets more guests, tips and incidents and higher
   star targets (`CREW`, measured with crews of bots, `CrewBot`). The network is `dist/net.mjs`: the host plays the seeded shift and
   shares every player's input stamped with its tick; each guest plays the same shift in step (hashes catch a drift). **Anything that
   changes the simulation must stay deterministic and go through an input method** (in `INPUTS`, replay.mjs), or co-op drifts;
   `net-check.mjs` plays whole shifts over a laggy network and compares every hash. The simulation has `sim.coaches` and `sim.actor`
   (whose coach `sim.coach` is); per-tick code that means "the coach" picks one (`focus`, `carrierIndex`, `nearestCoach`) or loops.
   Co-op is untested over Steam until the creator plays it on two machines (desktop/README.md, "Try co-op over Steam").
   **The day's screen is the pool, the goal and Start (5 December 2026, README "The day's screen")**: the creator found the
   doors screen "way too overwhelming… I just need to know the objective, and start": before a shift, the pool's picture and
   name, TODAY'S GOAL (the points to pass), one line only when there is something to know (a pool's first visit, a lesson, the
   overtime, a day's rule), Start, and the Date Fund as a thin line. No wishes, gear, build or days there (the wishes still pay
   and show on the results), and **the doors are off for now** (`PICK_A_DOOR` in week.mjs, false: the day's own door alone, on
   this screen and the results; the rules are kept for when the choice comes back). Do not add to this screen.
   **The fun plan (14 November 2026, `docs/fun-plan.md`, README "The fun plan, built")**: asked "what must change so every run
   feels fresh and a player wants one more shift", the creator approved all eight steps and the five recommendations ("ok
   implement all 8"). What a run is now: before each shift **a door** (a pool, a day rule and what it pays: the day's own pool, a
   pool from later in the week that swaps the two days, some days a mystery; 17 day rules in `RULES`, each only a setting of what
   the game has); after each shift passed **a pick** of three perks, one to take (two out of the Date Fund, one with a catch
   free), **a build of six that lasts the run** (31 perks in `PERKS`, the new ones change a rule); **the third star pays most**;
   **overtime** on a near miss (short by a fifth or less on Saturday night: one last shift, double pay, once a run); **half of
   what is over the goal starts next week**, and far over it is a **deluxe date** and a gift; a coach who has lost a run starts
   the next on a real shift with doors (no gentle minute), and **a veteran's Monday** from the third run has a perk on the house
   too (no harder levels: two levels up were tried and were too much); in every shift **the last call** (the last 25 s score ×1.5)
   and **making it up** (after a broken streak, 12 s: the next points double, half the streak back), a director that holds new
   trouble while three things are pending, breathes after trouble and fills a calm; **golden guests**, **crossovers** (the dog
   sees Karen off, the influencer films a cannonball) and **the scrapbook**; **coach's challenges** counted over every run that
   add perks and day rules to the decks; conditions for an endless week; a pool's intro cinematic once a run. The week's goals
   were raised for the richer run (`GOAL_SHARE`; and brought part of the way down on 16 November, when the creator found single
   player "too overwhelming": $260, $470, $650, $860; the day's own door is a regular day six times in ten and only ever a mild
   rule; no more than a quarter of the guests are VIPs), measured with `tools/fun-report.mjs`: **run it before and after anything that
   touches the loop's numbers** (`--lost 3` plays as a coach who has lost runs, the creator's case; its *pools* and *crowd*
   lines say how varied and how busy a run is). **The creator plays alone and in short sessions: when in doubt, fewer guests and
   another pool.** The simulation's new rules are switched on by the shift's config (`config.fun`), so a shift
   recorded before replays as it was. Not built: the Daily Shift (with the Steam work, the creator's choice). The creator has
   not ranked the perks, the day rules or the crossovers yet: they are theirs to reorder or cut, like `INCIDENT_ORDER`.
   **Always something to do (25 December 2026, README "Always something to do: the flow director")**: the creator, after playing with a
   friend: "there's always something to do, like you're never finished until the time runs out… There's no free time, but it's doable
   and achievable", alone, for two and for three; and of the start, "the one lane, two lanes, that's all perfect, but it's way, way too
   repetitive… keep adding another layer of complexity" (the opening, above). A director in the simulation (`dist/flow.mjs`) starts one
   small job when the deck is quiet and holds the guests back when it is full: **more small jobs, never more guests** (one coach still
   finds a crowd "too overwhelming"). Guests come to the last seconds, and nobody content is lost at the whistle. The small jobs are
   the runner (a kid runs, the coach's whistle: NO RUNNING!), high tens, nervous guests, tips, wet spots and each pool's own; two and
   three coaches get more guests and other kinds of incident on top (`CREW_FLOW`). **A new incident or job tells the director** what it
   wants (`open`) and whether it may be started by it (`filler`; docs/incidents.md §2). **Measure whatever touches a shift's rhythm**
   with `node tools/flow-report.mjs --crews 1,2,3 --bots person,casual` (test players at a person's pace, a slower one and `beginner`)
   and its star targets with `node tools/flow-stars.mjs`: the aim is under a tenth of a shift with nothing to do for one coach, next to
   nothing for a crew, about 2.5 stars for `person` and 2 for `casual`, 95% of shifts passed. All of them make every date, most by
   Thursday: the week's goals are as the creator set them on 16 November, and theirs to raise after playing.
   **Five things from watching people play (2 January 2027)**, all the creator's. **A hand shows where to click** in the guided
   shifts, the swimmer, then the lane, then a ✓ (`dist/hand-guide.mjs` decides, `dist/hand-view.mjs` draws; README "The hand that
   shows where to click"). **A guest's tag says one thing: one picture and at most one word**, their level if they want to swim, else
   what they want; of a first version that said more: "Number two has too much information!! Only that they want to swim and the
   level! Or the intent!! **Minimalist**" (`dist/intent.mjs` alone decides, `dist/tag-layout.mjs` keeps the tag beside its own guest,
   the pictures are our own, `dist/pictures.mjs`; README "What every guest wants"). **The reward after a shift has a full window of
   its own with the biggest text in the game** ("people are struggling to read": `dist/reward-ui.mjs`, README "The reward's window");
   nothing small and nothing else goes in it. **Whatever is in the hands goes down or flies, anywhere** (E puts it down, X or the
   right mouse button throws it), the next thing is taken straight away and **nothing has to go back to its place**; a guest who
   walks over it falls (−25), one who wants it catches it ("It's chaos": `dist/hands.mjs`, `FUN.drop`, README "Drop it, throw it").
   **Any station is dragged somewhere else with the mouse, at any moment, in every pool** ("Same as Overcooked"), each pool
   remembers it and the pause menu puts it all back (`dist/layout.mjs`, `dist/scene/station-drag.mjs`, README "Arrange the deck").
   **The Godot test (27 October 2026, `godot/README.md`)**: the creator wants to see how the game feels and looks in Godot instead
   of three.js, so `godot/` holds a Godot 4.7 project of one venue (the Community Pool), Coach Waters and one shift, no menu, built
   from numbers exported from `dist/` (`godot/tools/export-data.mjs`), with its own downloads (`godot-latest`). Nothing in the real game
   depends on it as it runs (the Community Pool's Harbourside files in `dist/assets/club/` are made from its Blender assets). Its venue was then dressed as a real step up in look (the creator: "AAA
   indie details… no empty spaces… use Blender for all the asset making"): the **Harbourside Community Swim Club**, every asset
   made by scripts in `godot/tools/blender/` (Blender 4.5), placed by `godot/data/placements/*.json`, lit in Godot (SDFGI,
   volumetric fog, a refractive water shader); its art direction is `godot/docs/look.md`. **The engine is three.js** (2 November 2026, the
   creator: "since we go for three.js, whenever you open, let's go to the main menu"): the web site's choice between the game and
   the Godot venue (27 October 2026) is gone, the site is the game alone, and every launch, web or desktop, goes from the loader
   straight to the 3D main menu, never the old menu's picture nor the pool behind it (README "The main menu"); the Godot web
   build stays on the `godot-latest` release only.
2. **Steam readiness.** The desktop app and Steam calls exist (`desktop/`, `dist/platform.mjs`, `dist/achievements.mjs`: 20 achievements), and
   since 24 December 2026 so does **the submission kit**: `marketing/steam/SUBMIT.md` is the whole road for the creator, step by step, with
   the store texts, capsules, screenshots, clips and icons it pastes from, and `.github/workflows/steam-build.yml` makes the release build
   and the reviewers' variant on Windows and tests them there (`desktop/README.md`, `desktop/scripts/`; the store page's pictures, clips and trailer were filmed again from the new look,
   30 December 2026, `marketing/steam/README.md`; `steam-qa.yml` and `tools/qa` play the
   packed app). **The first submission is Windows only and single player only** (co-op waits for a test on two machines over Steam). Still to
   do: controller and Steam Deck support, key rebinding (the Settings screen has the rest: volumes, brightness, graphics quality, full screen,
   motion), localisation, and the last pass before release (`desktop/steam/checklist.md`, section E: specs measured on a weak PC, a clean
   install from Steam, a long session, a rehearsed hotfix and rollback, the two-machine co-op test).
3. **The look: the art pass, done 25–26 December 2026** (the creator: "Think Overcooked for references… I need to see this game and
   think, wow, this is great quality stuff. Like AAA indie"): one picture pipeline, water, surface library, plant library, batch of
   props and set of effects for every venue, people repainted, the coaches' own first-person arms (README "The new look"; its rules
   and a target picture per pool: `docs/art/LOOK.md`). It must not change how the game plays. Venues are dressed in three.js only,
   never in the Godot test, the creator's; performance is key (theirs, 28 October 2026). A dressed venue's model keeps its positions
   as floats, never quantized (`venue-precision-check.mjs`). In dev mode F9 opens the Look tuner (`dist/look-tuner.mjs`,
   `dist/scene/look.mjs`), 36 live knobs kept per venue; the creator will send its *Copy settings* text to make a venue's values its
   own default look.
4. **Launch.** Store page, trailer, wishlists, a demo, review, release. **The creator's date (19 November 2026) was the February 2027
   Steam Next Fest; Valve cancelled it.** The next is **14 to 21 June 2027** (registration closes 25 April 2027; a game joins once, and only
   while unreleased). The creator has **not yet chosen** between waiting for it and releasing earlier (`marketing/steam/SUBMIT.md`, part F).
   Valve's announcement of 3 November 2026: a review takes up to 12 business days, a release comes 21 days after the app fee is paid and at
   least two weeks after Coming Soon. The investor deck (`marketing/deck/`) still says February: its plan waits for that decision.

What only the creator can do (do not pretend to do it, and remind them when it blocks something): the Steamworks account and the $100 app fee,
the app and depot ids, the store page, the price, written proof that the AI tools used allow commercial use, the Steam AI disclosure.
`marketing/steam/SUBMIT.md` is the whole road (`desktop/steam/checklist.md` keeps what it does not have).

## How we test: the desktop app, on the creator's Mac and Windows PC

- **The desktop app is the test target** (decided 5 October 2026, after days of chasing a crash that only an iPad's Safari showed). The game ships
  on Steam as the Electron app (`desktop/`: Chromium inside, a window, a saves file, the Steam calls), not as a web game, so what the creator plays
  is that app, on the Mac and the Windows PC they have (Windows is where most Steam players are; Linux and the Steam Deck come later). **Every
  push** to `main` or a working branch that changes the game or the app makes **tester builds** (Windows, macOS for Apple chips and for Intel,
  Linux: `.github/workflows/desktop-test-build.yml`) on one rolling pre-release, `https://github.com/larvuz2/poolpanic/releases/tag/desktop-latest`:
  the creator downloads, unzips and plays, and its release notes name the commit. A tester build starts in playtest mode and posts its log to the
  report service like a web playtest does (desktop/README.md, "Test it on your Mac or Windows PC"); it is not the Steam build, which has no
  `tester.json` and posts nothing. From the source: `cd desktop && npm run start:tester`. After a push, say which commit the download is, and
  watch the run (the GitHub tools list its jobs and logs): a failed pack is yours to fix before the creator is told to download.
- **What only a machine with Steam can test** is still at milestones, not every change: the overlay, a real achievement, Cloud, the Steam Deck,
  the first Steam build and each release candidate (and before trailer and screenshot capture). Until then `desktop-check.mjs` and
  `achievements-check.mjs` keep the bridge from rotting.
- **The web is for quick looks and for your own checks.** `npm start` serves `dist/`, and each push to a pull request branch still gets a Netlify
  deploy preview (`https://deploy-preview-<PR number>--poolpanic.netlify.app/`; `/version.mjs` on it names the commit). A deploy that fails keeps
  the last good preview up; after a merge to `main` the public site updates. **The iPad's Safari is not the target, but the creator still plays
  there, and the game must not die there:** since 16 October 2026 the browser draws its full pixels again (the creator asked; no pixel
  budget, no governor, no lighter tier after a crash; a touch device with WebKit keeps a 60 fps cap), and the tags over the swimmers and
  the crash log write less often (`dist/gfx.mjs`; README, "The browser's pixels back"; its `gfx` log lines say the plan). Its crash (the "45-second crash") is not proven solved: the README's crash paragraphs keep every test and lead, and nothing found so far says the desktop app has it
  (the same shift played through in Electron here, memory flat).
- **A play-through of the levels is a playtest.** For the creator to play many levels and for you to read what the incidents did (and what came before a crash), they play a tester build (it starts in playtest mode) or open the preview (or the site) with `?playtest` once. The 🐞 button flags a problem with a note, the log is sent to you while they play (no need to tap Send), and the panel shows the **device code**: ask for it once. Then read `https://<the host they play on>/api/report?device=<code>&latest=1` (a tester build posts to `poolpanic.netlify.app`) (the newest launch, replaced every few seconds while it runs) while they play, or after: *Flagged by the player* first, then *Playtest so far*, errors, the diary and the last shift's recording. `node tools/replay.mjs <saved report> --diary` plays that shift again exactly (level, seed and inputs decide everything). README "Playtest mode" has the rest. A new incident needs `describe` and `detail` (see `docs/incidents.md` §5).
- **No browser testing for now (13 October 2026, the creator: "this project is intended to be released on Steam, so let's not test on
  the browser for now").** The iPad's 45-second crash is parked again. What is known: three crashes on 12 October at three surface sizes
  down to 12 MB, without antialiasing or shadows, ruled the pixels out; `?bisect=play&playtest` is the hunt ready for it if it comes back
  (the creator plays and each launch takes one suspect out: sound, the character models, the tags over the swimmers, the log's saving, the
  splashes; `PLAY_PLAN` in `dist/bisect.mjs`). **An iPad plays the desktop app streamed from the Mac with Steam Link** (desktop/README.md,
  "On an iPad"), with Help's On-screen controls set to On, since Steam Link sends touches as mouse clicks.
- **A crash only a device shows is hunted by that device.** `?bisect=shift&playtest` plays the shift that crashed the iPad back twelve times by itself (a recording in `dist/hunt/`, one part of the game off per test, the iPad left awake and untouched, about 15 minutes; Safari reloads the page after each crash and the plan goes on), and its device code is read like any playtest's: the `hunt` lines of each launch say which test it was, and a launch that ends without closing is a test that crashed. Say plainly that a hunt is the device's answer and nothing else is; the README's "The 45-second crash" keeps what is known.
- **Crashes are synced live, while the creator plays.** There is no scheduled watch: a "Crash watch" session woken by a routine was tried on 4 October 2026 and stopped on 5 October at the creator's request (every wake pays for the whole conversation again, and they would rather say when they are playing). When they say they are playing, read their device's reports as they come (a tester build sends them too; the device code is in its 🐞 panel, one per install) (the playtest bullets above; the device code is per address, so a new address shows a new code), and `node tools/crash-triage.mjs CODE` sorts what has come in (a crash, an error, a stuck incident, a flag, a hunt test; `--issue 22` also reads the `handled:` tokens of the public log issue). Fix a crash only with evidence (a replay, a reproduction). `docs/crash-watch.md` keeps what was learned and how to start the watch again. When the 45-second crash is found and fixed, change `KNOWN` in `tools/crash-triage.mjs` in the same commit, or a new crash in that window will be taken for it. The repo is public: no device code and no whole report in an issue.
- **The suite is the gate on Netlify** (`npm test` runs in the deploy build, so one failing check fails the preview). A check must not depend on
  anything git does not track: a build machine adds files of its own (one broke `desktop-check` this way, from a `.toml` in `dist/`), and a
  clean clone will not show it. Read the Netlify log (the PR comment links it) before guessing.

## How the creator works with you

- **Since 1 December 2026 the work runs in the creator's own environment** (Claude Code through the Claude Agent SDK), no longer in
  claude.ai's cloud sessions: `docs/handoff.md` is the brief (where things stood, what is next, and what replaced each tool: `gh`
  for GitHub, `FAL_KEY` for fal, files instead of claude.ai pages), `docs/handoff/` its setup script, runners and data.
- Messages are often **voice dictated** from a phone or iPad: read for intent (a "Netflix" for "Steam", a sentence that restarts). Do the thing,
  and say plainly what you understood when it matters.
- They think in the game's terms (levels, incidents, characters, the map) and want to *see* and *rank* things: a contact sheet, a poster, an
  interactive page to rank or choose (Artifacts work well). Deliver files to them directly (a file card), not as a path.
- They test on the **desktop app on a Mac and a Windows PC**, and on an iPad through Steam Link from the Mac (they used to on an iPad's Safari, which crashed the game: see the README's crash hunt, parked). Chromium is what
  runs where you work, and the desktop app itself runs here too (Electron under a virtual screen with software drawing; `desktop/README.md`); a real WebKit (WebKitGTK) can be
  installed with apt and driven with `tools/webkit-run.py` (README: "Running the game in a real WebKit"). Neither has the creator's graphics card or Steam, so say what you could
  not verify on their machines and ask for a report. The crash dialog's **Send report** puts it where you can read it:
  ask for the **device code** shown in that dialog (eight characters, once: it names every report that device sends, and the creator can read it
  out or type it) and fetch `https://poolpanic.netlify.app/api/report?device=<code>&latest=1` (add `&id=<launch id>` for another, or leave
  `latest` out for the list; a deploy preview has the same address under its own host). **Copy report** and `?bisect` still work without it.
- Be honest about verification: say what was run and what was only checked by CPU, and never present a programmatic check as a visual or listening
  pass. The README's verification paragraphs are the model.
- **Always merge when the work is finished** (the creator, 16 October 2026: "Always merge when I ask for things! Even when I don't say
  it!"). Push to the branch you were given, run the whole suite, then open a pull request to `main` and merge it, without waiting to be
  told. Never merge with a failing check, and say what you merged (the PR and the commit).
- **What is finished is pushed at once** (30 December 2026: the machine was replaced overnight, and a finished set of ten store pictures that lay
  only on it was gone). What is too big for git (films) stays as a GitHub run's artifacts, a week, until it is in the creator's hands.
- They have asked for, and not yet decided on: the fish kid's walk versus run (CarryWalk normal, CarryRun harder), and whether the kids' random
  names (Timmy, Rosie, Benji, Lola, Arlo, Mina) should match the boy model. The incident ranking is theirs to make before the incident director
  is built.

## Rules of the code

- No framework and no build step for the game. `dist/` runs from a plain static server and, unchanged, inside the desktop app. Nothing in
  `dist/` may require Steam or Electron: Steam lives behind `dist/platform.mjs` and must do nothing in a browser.
- The simulation is authoritative and seeded; render animation must not move gameplay state, **nor may the page write on a live shift**: only its
  ticks and its recorded inputs move it, or its highlight, a playtest's replay and co-op break (24 December 2026: the menu's frame pushed the
  clock of every shift begun from it; `tools/perf/replays.cjs` plays every pool in the real page and compares). Every incident follows the same shape: a visible
  warning, a prevention window, a comic failure with a cost, a physical recovery. Add one only when all four are understandable.
- Characters have a classic (balls and boxes) fallback that plays when a model has not loaded; keep it working. `?nomodels` turns every model off
  for a page (crash hunting).
- **A coach on his feet holds up what he carries over his head with both arms, where the creator placed it on Coach Waters**
  (29 November 2026, the creator's: "both arms straight up and item is above head"; each coach's places from the Coach Carry Bench, 30
  November, from his own hands: `dist/scene/carry-places.mjs`, written by `tools/carry-places.mjs` from the bench's saves): every coach's file has CarryUp (`tools/blender/carry_up_clip.py`), laid over
  the arms of whatever clip plays (`lift`, `liftCarry` in `dist/scene/coach-model.mjs`); a new coach gets it too. Not in the
  water, at a job or sliding on ice (README "Coach Waters — the coach's model"). **What a coach carries is a Meshy model**, light (about 3,000
  triangles, a 512 picture on its rack and a 1024 one for the Coach Cam: `tools/carry_props.sh`, `dist/assets/props/carry-*.glb`), in the place of the code-built item, which
  stands in (`carriedModel` in `dist/scene/prop-models.mjs`, 29 November 2026, the creator's: "generated from Meshy… Very well
  optimized"); a new carried item gets one too, the same on its rack as in the hands. In the hands it **glows**
  (`dist/scene/item-glow.mjs`, `GLOW`: the creator picks the look in the Coach Carry Bench, which runs the same file), and the
  E prompt stands **under the coach's feet**, never over the item he holds up.
- **The coach swimming with the life ring plays SwimRing, never Swim or Run**: both arms held out still ahead of him round the ring, only the legs
  kick. It is the coach's alone and only while he holds the ring in the water (the dive included); the creator asked for this and wants it
  remembered (`CoachRig.update`, `coach-model-check.mjs`, `rig-check.mjs`).
- Save keys live in `localStorage` under `pool-panic.*`; the desktop app mirrors them to files. A new key that should survive goes in one of two
  lists in `desktop/lib.cjs` (`desktop-check.mjs` fails on one in neither): `PROGRESS_KEYS`, a player's (one folder per Steam account, what Steam
  Cloud syncs), or `MACHINE_KEYS`, this computer's settings, never in the Cloud (24 December 2026, Valve's rule); the crash log's keys never.
- **A venue loads when it is played and leaves the graphics card with it** (3 November 2026, README "Performance"): a new dressed
  venue joins `VENUE_LOADS` in app.mjs (never a load at launch; only the Community Pool is), and a picture only a shader reads goes in
  the world's `textures` so it is freed with the venue. Nothing per frame reads the page's layout (`viewSize`, not `clientWidth`).
- **Nothing of a pool stays when the next one is built** (24 December 2026: an hour's play grew by 31 MB a shift; README "Performance: what a
  pool leaves behind"). What waits for a model goes in a `Waiting` (scene/waiting.mjs), never a plain list; a scene's picture comes from
  `fetchPicture` (kit.mjs), never `new Image()` in a builder; a shape kept outside the scene is let go of in `disposeUnseen`, a light with its
  shadow map in `disposeScene`. Measure at the player's quality: Low has no shadows, and hid 32 MB a shift.
  `memory-check.mjs` plays every pool in turn and fails if one is kept; `tools/perf/retain.mjs` says who keeps it.
- **A sign whose numbers change is a `Readout`** (scene/readout.mjs, 24 December 2026; README "Performance: signs that change"), never a canvas
  drawn again: each time that sends the whole picture to the graphics card. `spawn-check.mjs` counts it in every pool.
- **Real-world sounds are recordings, musical cues are synthesised** (3 November 2026, README "Recorded sound effects"): a water,
  weather, animal, crowd or object sound goes in `tools/sfx/sounds.mjs` (ElevenLabs Sound Effects v3 on fal, `tools/sfx/make.mjs`)
  and is played from `PoolAudio.recorded` with its synthesised version kept as the fallback; its level matched to what it replaces.
  (The lights' flicker and the power coming back stay synthesised, the creator's.)
- **The mix is FMOD-style, in `dist/sound-mix.mjs`** (4 November 2026, README "Sound engineering"): buses, snapshots, ducking,
  voice limits, placement on the deck, a room per venue, loops driven by parameters (the ambience bed, the swimmers, a stranded
  swimmer's struggle), footsteps by surface, the coaches' efforts. A new venue gets a row in its `VENUES` (room, bed, floor); a new
  coach a voice in `VOICES`. **The coaches never speak**: efforts, yelps, screams and sighs only, every take checked with
  speech-to-text before it goes in.
- **Nothing compiles mid-shift** (4 November 2026, the creator: the dog's arrival "lags for a second"): the first frame of a shift
  draws everything once, unseen (`warmShaders` in scene.mjs), with one of every incident's visitors (`warmCast` in
  incident-view.mjs). A new incident's character or effect goes into `warmCast`, and a model it uses loads before the shift (behind
  the menu, or in the venue's `VENUE_LOADS`). The dog (`dog.glb`) and the river's macaws are models with their own skeletons
  (`tools/blender/dog_rig.py`, `bird_rig.py`), designed with Coach Waters as the style reference (README "The dog and the macaws").
  **Since 24 December 2026 nothing is made in an arrival's frame either** (the creator, of the hot springs' monkeys: "This lag should never
  happen in the app"): what a guest, an incident or a monkey needs is built ahead and only shown when it comes, its path and its sounds are not
  worked out in that frame, and a shift's models are asked for before it starts. A new one goes in `warmCast` and, if it has a rig, in
  `makeAhead`; `spawn-check.mjs` holds the limits, and a spare is never in a list the game picks from (`clickables`).
- **The game runs at one speed and is drawn between its ticks** (24 December 2026, `dist/pace.mjs`, `pace-check.mjs`): true to real time at any
  screen's rate, no slow motion and no frozen frame in a shift (`MOMENT_FEEL` is off: they looked like lag). A view reads the positions it is given
  inside `blended()` and never writes them back; whatever follows a person on the page (a tag, the prompt) is placed in there too.
- **What runs every frame reads nothing from the page, writes only what changed and makes nothing new** (13 November 2026, the
  creator: "whenever we have incidents appearing, sometimes I see a lag for a bit"; README "Performance: the second pass"). The
  HUD's writes go through `put`, `putHTML`, `putFlag` and `putStyle`, a tag's through `tagText` and its kin; no `offsetWidth`,
  `getBoundingClientRect` or `innerWidth` in a frame (`windowSize`, a tag's kept size, `placeTags`); no CSS variable written on
  the page's root in a frame; a picture already on the graphics card is never flagged `needsUpdate` for a setting
  (`setSharpness`), and a new character's pictures are sharpened before the shift's first frame; the log's housekeeping waits for
  an idle moment (`whenIdle`). Code that runs for everybody every tick (deck-physics.mjs) makes no list and no function, **and
  its sums and their order stay as they are**: a shift must replay to the last bit. **A slow frame writes a `hitch` line in the
  log** (`hitchWatch`: how long, which stage, what incident, a shader or picture sent just then): where the creator sees a lag,
  read those lines in their device's report before guessing; this machine has no graphics card to show it.
- **A new perk or day rule is a setting of what the game has** (14 November 2026, the fun plan): a line in `PERKS` or `RULES`
  (week.mjs) whose effect goes through `perkEffects`, `mixSim` and `buildShift` into the shift's config and perks, never a new
  branch in the screens; anything the simulation must do differently is read from `sim.perks` or `sim.fun`, so it replays.
  `fun-check.mjs` pins them, and `tools/fun-report.mjs` says what a change did to a run (stars, where a week is decided, how
  alike two runs are).
- **The HUD says that something is there, not how to deal with it** (13 November 2026, the creator: "minimize all of the text
  that is on the HUD… Do not add the 'Press E to interact' text. That's obvious"). A new incident needs a sticker (a line in
  `tools/hud/stickers.mjs`, drawn from the game's own character where there is one, and its key in `STICKERS`) and its words in
  `dist/incident-cards.mjs` (`WORDS`: a title of a word or three and one short line; `STING_LINES` for its sting):
  `stickers-check.mjs` fails without them, and for a line that names a key. No new banner, steps, status line or button row:
  a choice that is a place in the pool is made by clicking that place, which glows (`laneHighlights`).
- **Every screen stays bare** (2 January 2027, the creator's "Minimalist"): one picture and one word where that will do. A new thing
  a guest can want gets a line in `dist/intent.mjs` (a word of 12 letters at most, `intent-check.mjs`) and a cell in the sheet of
  pictures (`tools/hud/pictures.mjs`), never an emoji, a bar, a number or a second word on the tag.
- **`sim.venue` can change in the middle of a shift** (2 January 2027: a station dragged somewhere else makes a new plan,
  `setPlan`): ask it each time, never keep a station's place in an incident or a view. A new station is built inside `inPart`
  (scene/parts.mjs) and its furniture comes from the plan, or it cannot be moved (`layout-check.mjs`, `layout-view-check.mjs`). A
  new fixed place somebody must stand at or walk through goes in `usePlaces` (`dist/layout.mjs`), or a station can be set down on
  it; what is kept per plan is made ready again in idle time after a move (`prepare` in `dist/stations-app.mjs`), never in the
  frame somebody arrives in. A new thing a coach can carry gets its line in `dist/hands.mjs` (how long it lies, who catches it)
  and its picture on the Throw chip.
- **One look, shared** (26 December 2026): every venue, a new one too, uses the one picture pipeline, water, surface library, plant
  library and props batch, never a shader, sky or station of its own in their place; a new venue needs its grade (`grades.mjs`),
  water row (`WATER_LOOKS`), surface design (`VENUE_SURFACES`), planting and paint (README "Adding a pool in the new look").
- **Whatever is placed, moved or taken out of a pool is looked at from both sides at eye height** (26 December 2026: the player's camera and
  one Coach Cam view had hidden halves of old props, boards sunk in walls and a lawn that was never drawn): `tools/art/shoot.cjs --views
  stations,walk` (every station from both sides; the pool from twenty places); then the floors' shade is laid again
  (`tools/art/things/floor.cjs`, `floor_shade.py`; README "Props and stations"). `hanging-check`, `coplanar-check` and `lettering-check` hold it.
- **What is hidden while a pool is built, or moves later, goes in `liveProps`** (26 December 2026): joined with the still furniture, a stand-in
  monkey of balls stood among the hot springs' stones in every shift, and the Gala's trophy turned without its handles.
- **The first-person arms are each coach's own cartoon arms, never realistic** (the creator: "It's supposed to be just like the
  character… very relatable to each coach").
- **The quality levels (`dist/gfx.mjs`) are measured on a real card before they change** (`tools/perf/gpu-cost.mjs`, `perf.yml`):
  software drawing says nothing about speed. Nothing in the look may move the simulation.
- Fonts are bundled (`dist/assets/fonts/`). The game must not need the network once its files have loaded.
- Generated art (Meshy, fal, image models) is committed under `dist/assets/`, never linked: the CDN links expire.

## Commands

- `npm start` serves `dist/` at http://localhost:8000 (add `?debug` for `window.__pool`).
- `npm test` runs every `*-check.mjs` (about a minute and a half). Run the ones that cover what you changed, and the whole suite before a push.
- `npm run format` (Prettier, 110 columns) before committing; the checks and the desktop `.cjs` files are covered.
- `cd desktop && npm install && npm start` runs the Steam build in a window; `POOLPANIC_STEAM=0` leaves Steam out. See `desktop/README.md`.
- `node tools/set-name.mjs "New Name"` renames the game (`dist/name.mjs`; `name-check.mjs` pins it). `node marketing/steam/store/build.mjs "No Running!" --exe NoRunning.exe --save NoRunning` builds the store texts to paste from `store/final/single`.

## Where to look

| For | Look at |
| --- | --- |
| The brief, every system, the module map and the checks | `README.md` |
| The handoff to the creator's own environment (1 December 2026): the state, the next steps, the tools, the machine's setup | `docs/handoff.md`, `docs/handoff/` |
| Every incident, how a shift picks them, the level table, the director proposal | `docs/incidents.md` |
| The fun plan (14 November 2026, approved and built the same day: doors and day rules, a pick of perks, overtime, the last call), what each step became and what is still open | `docs/fun-plan.md`, README "The fun plan, built", `fun-check.mjs`, `tools/fun-report.mjs` |
| Whether there is always something to do: the flow director, the runner, the asks, the crews' numbers, and the reports that measure it | `dist/flow.mjs`, `dist/incidents/runner.mjs`, `dist/incidents/asks.mjs`, `tools/flow-report.mjs`, `tools/flow-stars.mjs`, README "Always something to do" |
| What a guest wants and their tags, the hand that teaches, throwing, moving stations, the reward's window (2 January 2027) | `dist/intent.mjs`, `dist/hand-guide.mjs`, `dist/hands.mjs`, `dist/layout.mjs`, `dist/reward-ui.mjs`; `intent-check`, `hand-guide-check`, `hands-check`, `layout-check`, `reward-check` |
| The week: chapters, the director, cards, wishes, pay, the shop, Marina's scenes | `dist/week.mjs`, `dist/week-ui.mjs`, `dist/marina.mjs`, README "The week" |
| The road to a Steam release, step by step for the creator (24 December 2026): the submission kit | `marketing/steam/SUBMIT.md`, `marketing/steam/desk/` (a page of it all, to keep open beside Steamworks), `desktop/steam/checklist.md` |
| The Steam build (release and reviewers' variant on Windows, the channel, the packed app tested), the upload, the achievements list | `desktop/README.md`, `desktop/scripts/`, `dist/channel.mjs`, `.github/workflows/steam-build.yml`, `steam-qa.yml`, `tools/qa/`, `desktop/steam/` |
| The Steam store page: texts, capsules and icons, gameplay screenshots, clips, trailer, the cast posters (and Marina's poster-only model), brand book, launch plan (and the tools that film and stage them) | `marketing/steam/` (`store/`, `store-assets/`, `shots/gameplay/`, `clips/`, `trailer/`, `tools/capture`, `tools/trailer`, `.github/workflows/film.yml`) |
| The game's name and logo | `dist/name.mjs`, `marketing/steam/tools/logo/` |
| The investor deck (ten pages as a PDF: the mechanic, the loop, comparable games, the cast, the incidents, the venues, the work in numbers, the team, the release plan) | `marketing/deck/` (`node marketing/deck/build.cjs`) |
| The look: rules, target pictures, what each artist left; the camera and the makers | `docs/art/`, README "The new look", `tools/art/` (`shoot.cjs`) |
| The character pipeline (Blender rigs, clips, grounding) | `tools/blender/README.md`, `tools/viewer/` (Anim Bench) |
| The Godot test (one venue in Godot, a feel and look test) | `godot/README.md`, `godot/docs/` |
| A crash on a device | the README's "Crash log", `dist/crashlog.mjs`, `dist/trace.mjs` (the shift's diary), `?bisect`, `docs/crash-watch.md` |

## Keeping this file true

When the goal, the order of work or the way of working changes, change this file in the same commit. When behaviour changes, change the README
too (its working agreement says so).
