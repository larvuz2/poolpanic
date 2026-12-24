# {NAME}: the content survey (Steamworks > your app > Store Presence > Content Survey & Age Ratings)

Valve's survey has three sections (General Content, Mature Content, Generative AI). The saved Valve text names the sections but not every
question's wording, and the form is behind your login: **the questions below are the usual ones, the answers are what the game does**, from
the content audit (24 December 2026). Where the form words a question differently, answer by the meaning. Answer honestly: Valve compares
the survey with the build, and a hidden item costs more than a disclosed one.

## 1. General Content (it makes the age ratings)

| Topic | Answer | The game's facts (where a reviewer finds them) |
| --- | --- | --- |
| Violence | Cartoon slapstick only; no injury shown | Slips on wet floors, cannonballs, wipeouts at the Jumping Pool, cramps and a dizzy bather knocked under by a wave: comic swimmers in distress, each rescued with a life ring. Nobody is hurt; no blood. |
| Blood and gore | None | grep of all strings and stickers: none |
| Fear, horror | None. (A cartoon shark with a smiling fin circles a beach; the player rings a bell and nobody is eaten.) | Sharkfin Beach |
| Sexual content, nudity | None | Marina's story is 15 still pictures, fully clothed; holding hands, ice cream, a picnic, sailing; a cartoon heart is the most affection shown |
| Language | None (no profanity anywhere in the text; nothing is spoken) | |
| Alcohol, tobacco, drugs | **Yes: alcohol, comic.** Cocktails are served at the Rooftop Pool and the Cruise Ship bars (a guest can become "tipsy" and wobble near the edge); bars appear as scenery in other pools (a tiki bar, a champagne kiosk, a disco bartender). No tobacco, no drugs. | Rooftop Pool: SKY BAR; Cruise Ship: the Lido Bar; scenery: Sunset Lagoon, Grand Gala Arena, Aqua Disco |
| Bodily humour | **Yes, mild:** a swimmer's poo or wee in the pool, cleared up by the coach (yellow water for a wee) | Any tummy-trouble incident: Community Pool onward |
| Gambling | None. Two perks are named "High roller" and "Double or nothing"; they are choices paid in the game's own money, no chance, no real money; High roller shows a slot-machine icon but pays by stars, not chance | `PERKS` in `week.mjs` |
@single | Online interactions, chat | None | |
@coop | Online interactions, chat | Friends-only Steam lobby, up to three players; no voice chat, no text chat, no player text except Steam names | |
| User-generated content | None | |
| In-game purchases, ads, loot boxes | None | Money in the game (Splash Coins, the Date Fund, perks) is earned by play only |
| Personal data collected | None: the game sends nothing over the network by itself in the Steam build (proved in the code and by a check) | `desktop/steam/checklist.md` |
| Flashing lights | Disclose if asked: the power-cut incident flickers the lights for several seconds, at most 2.5 flashes a second (about half of one with Reduce motion on); lightning in the dark stage is one flash every few seconds. | `scene/incident-view.mjs` `lightLevel` |

## 2. Mature Content (what customers' filters read)

| Question | Answer |
| --- | --- |
| Frequent violence or gore | No |
| Nudity or sexual content | No |
| Adult Only Sexual Content | No |
| General Mature Content | **Tick this one only** (mild), and paste the description below |

Description to paste (it is also in `basic-info.md`):

> Cartoon toilet humour (a swimmer's poo or wee in the pool, cleared up with a net), cocktails served at two bars and bars as scenery in other pools, comic slapstick tumbles and swimmers in distress rescued with a life ring, swimwear, and a mild romance told in fully clothed still pictures. A cartoon shark circles a beach; it never hurts anybody. No nudity, no blood, no real gambling.

**Make it easy to find** (Valve's tip): the notes to the reviewer say where each thing is, and the reviewers' beta branch (`reviewers`, password
`BETA_PASSWORD`) has a DEV menu that starts any pool in one click (the Rooftop Pool for the cocktails, the Cruise Ship's Lido Bar, Sharkfin Beach for the shark) and forces the cramp, the dog, Karen and the other incidents. Tummy trouble (poo or wee) comes from ordinary shifts: tell them to play a few minutes of any pool.

Suggested rating range, not an official rating: PEGI 7 to 12, ESRB E10+. The form generates the real ones.

## 3. Generative AI

Answers: **Pre-generated content: yes. Live-generated content: no.** The description to paste is in `ai-disclosure.md`.
