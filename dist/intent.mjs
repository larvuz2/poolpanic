// What every guest wants, and the one thing the tag over them says (2 January 2027, the creator: "people need to know the
// intention of every swimmer", and then "too much information!! Only that they want to swim and the level! Or the intent!!
// Minimalist"). This is the only place that decides it: a tag (app.mjs updateBubbles) and the selected guest's card only draw
// what `intentOf` says, in every pool.
//
// One tag says one thing: one picture and at most one word.
//   - Wants to swim (out of the door, and in line): their level.
//   - Wants something else: that thing, instead of the level, until they have it.
//   - Wants nothing right now: the picture alone, small. Walking off after being sent, or leaving: no tag.
//   - Trouble (sick, hurt, stranded, running): the loudest.
//   - Where a pool's guests all want the same (kids, dancers, seniors, the springs): the picture alone.
//
// It reads the simulation and nothing else, and makes nothing new: it is asked every frame for everybody, so it writes into the
// object it is given and every word comes from a table made once.
import { CHILL } from "./rooftop.mjs";
import { TUB_LANE } from "./dive-plan.mjs";
import { shownType } from "./dive.mjs";
import { SOAK } from "./onsen.mjs";
import { TIPS } from "./tips.mjs";
import { ASK_TUNING } from "./incidents/asks.mjs";
import { MASSAGE_TUNING } from "./incidents/massage.mjs";

export const TONES = ["want", "calm", "trouble", "none"];
// Which tag keeps its word when there is no room for all of them (app.mjs placeTags): the higher, the later it loses it.
export const RANK = { trouble: 7, selected: 5, want: 3, calm: 1 };

// Who a guest is: one picture and one word each, the same everywhere (the pictures are pictures.mjs's names; their emoji are
// those of sim.mjs swimmerLook, which intent-check.mjs holds together).
const kind = (icon, word) => Object.freeze({ icon, word });
export const KINDS = Object.freeze({
  beginner: kind("turtle", "Beginner"),
  intermediate: kind("swimmer", "Intermediate"),
  advanced: kind("bolt", "Pro"),
  aqua: kind("splash", "Dance"),
  daredevil: kind("trampoline", "Trampoline"),
  child: kind("splash", "Swim"), // (a face is never a wish: the kids and the seniors want to swim)
  senior: kind("splash", "Swim"),
  rider: kind("tube", "Tube"),
  thrill: kind("bolt", "Rapids"), // (the Lazy River's two ways round)
  chiller: kind("turtle", "Lazy"),
  hottub: kind("hottub", "Hot tub"),
  showoff: kind("cool", "Show-off"),
  racer: kind("racer", "Racer"),
});
export function kindOf(sim, p) {
  if (sim.venue.onsen || p.tubOnly || p.soaker) return KINDS.hottub;
  if (p.bluff && shownType(p) !== p.type) return KINDS.showoff;
  if (p.racer) return KINDS.racer;
  if (p.type === "rider" && p.thrill !== undefined) return p.thrill ? KINDS.thrill : KINDS.chiller;
  return KINDS[p.type] || KINDS.beginner;
}
// Where everybody wants the same thing, one tag speaks for all (the creator, 5 November 2026: "all of them are going to the
// same activity"): the guest who has waited longest says it, with its word. The others say nothing until their patience is under
// half, or they are selected, or they want something of their own; for a tube, which the coach brings to each, they keep the
// picture. Which thing this guest shares with the rest, or null.
function shared(sim, p) {
  if (p.problem === "fins" ? sim.venue.river || sim.venue.waves : wavesTube(sim, p)) return "tube";
  if (p.status !== "queue" && p.status !== "arriving") return null;
  if (p.problem || p.nervous > 0 || p.highTen > 0 || p.queasy) return null;
  if (sim.venue.kids || sim.venue.class || p.type === "senior") return "swim";
  return sim.venue.onsen ? "soak" : null;
}
// (The Wave Pool's guests on their way in without a tube: the coach's chance to hand them one.)
const wavesTube = (sim, p) =>
  !!sim.venue.waves && p.needsFins && !p.hasFins && (p.status === "enter" || p.status === "arriving");
function speaks(sim, p, what) {
  const people = sim.people;
  let first = null;
  for (let i = 0; i < people.length; i++) {
    const q = people[i];
    if (!outOfSight(q) && shared(sim, q) === what && (!first || q.wait > first.wait)) first = q;
  }
  return first === p;
}

// The seats of the roof, by a guest's wish (rooftop.mjs SEATS: the numbers' chips show the same pictures for the two to lie on;
// the water is a swimmer here, because a speech bubble over "Water" read as somebody asking for a drink of it).
const WISHES = Object.freeze({
  pool: kind("swimmer", "Pool"),
  bed: kind("sunbed", "Sunbed"),
  cabana: kind("cabana", "Cabana"),
});

export function newIntent() {
  return {
    icon: "",
    word: "",
    tone: "none",
    urgency: 0, // 0 to 1: how little time is left (the bubble's edge warms with it; from 0.95 on, the last five seconds)
    gold: false, // a VIP or a golden guest
  };
}
const SHARED = newIntent();
const share = (v) => (v > 1 ? 1 : v > 0 ? v : 0);
const LAST = 0.95,
  LAST_SECONDS = 5;

function set(out, tone, icon, word, urgency) {
  out.tone = tone;
  out.icon = icon;
  out.word = word;
  out.urgency = urgency;
  return out;
}
// (`left`: the seconds left where they are counted; the last five say so, and nothing earlier does)
const timed = (urgency, left) =>
  left >= 0 && left <= LAST_SECONDS ? Math.max(LAST, share(urgency)) : Math.min(0.9, share(urgency));
const want = (out, icon, word, urgency, left = -1) => set(out, "want", icon, word, timed(urgency, left));
const trouble = (out, icon, word, urgency = 0.8, left = -1) =>
  set(out, "trouble", icon, word, timed(urgency, left));
const none = (out) => set(out, "none", "", "", 0);
// Wanting nothing: the small picture alone, whose edge warms when their mood is low.
// (in a pool where everybody is doing the same, only one whose mood is low)
function calm(sim, p, out) {
  const low = p.h < 45;
  if (
    !low &&
    sim.selected !== p.id &&
    (sim.venue.kids || sim.venue.class || sim.venue.onsen || p.type === "senior")
  )
    return none(out);
  return set(out, "calm", kindOf(sim, p).icon, "", low ? Math.min(0.9, 1 - p.h / 100) : 0);
}

// A guest's patience while they wait (sim.mjs: their mood falls from 100 over `waitLimit` seconds).
const impatience = (p) => 1 - p.h / 100;
const secondsLeft = (p) => (p.waitLimit > 0 ? (p.h / 100) * p.waitLimit : -1);
// The session a guest has at a massage table (incidents/massage.mjs), found without a closure.
function massageOf(sim, p) {
  const list = sim.massages;
  if (list) for (let i = 0; i < list.length; i++) if (list[i].id === p.id) return list[i];
  return null;
}
const isVictim = (sim, p) => !!sim.rescue?.victims?.includes(p.id) && !p.rescueRecover;

// Gone, round the river's loop, or behind a door or not yet out of it.
export function outOfSight(p) {
  if (p.status === "gone" || p.away) return true;
  return p.status === "arriving" && (p.arrivalHold > 0 || p.path?.length > 1);
}

// What a guest's tag says, written into `out` (a shared object if none is given). The tone "none" is no tag.
export function intentOf(sim, p, out = SHARED) {
  out.gold = !!(p.vip || p.golden || p.star);
  out.tone = "none";
  if (outOfSight(p)) return none(out);
  if (hurt(sim, p, out)) return out;
  if (!wants(sim, p, out)) doing(sim, p, out);
  const what = out.tone === "want" ? shared(sim, p) : null;
  if (what && sim.selected !== p.id && !speaks(sim, p, what)) {
    // (a tube is something the coach must bring to each of them, so each still shows it: the picture alone)
    if (what !== "tube" && impatience(p) <= 0.5) return none(out);
    out.word = "";
  }
  return out;
}

// Sick, hurt, stranded, running.
function hurt(sim, p, out) {
  if (p.status === "overboard") return trouble(out, "help", "Overboard", 1);
  if (p.status === "fell-in") return trouble(out, "help", "Help", 1);
  if (p.status === "injured" || p.problem === "injured")
    return trouble(out, p.healing ? "medkit" : "hurt", "Hurt");
  if (p.stomachWarning) {
    const urgency = p.sicknessDuration > 0 ? 1 - p.sicknessTimer / p.sicknessDuration : 1;
    return p.sickKind === "pee"
      ? trouble(out, "wee", "Wee", urgency, p.sicknessTimer)
      : trouble(out, "tummy", "Tummy", urgency, p.sicknessTimer);
  }
  if (p.problem === "selfie") return trouble(out, "selfie", "Selfie");
  if (p.problem === "cramp") {
    if (p.under) return trouble(out, "help", "Under", 1);
    return isVictim(sim, p) ? trouble(out, "ring", "Help", 1) : trouble(out, "cramp", "Cramp");
  }
  if (p.problem === "dizzy") return trouble(out, "dizzy", "Dizzy");
  if (p.diveFail && p.status === "swim") return trouble(out, "ring", "Winded");
  if (p.monkeyScare && p.status === "swim") return trouble(out, "monkey", "Monkey");
  if (p.status === "fleeing") return trouble(out, "runner", "Running");
  if (p.queasy && p.status === "queue") return trouble(out, "queasy", "Queasy", impatience(p));
  return null;
}

// Something from the coach, now: only that thing.
function wants(sim, p, out) {
  switch (p.problem) {
    case "fins": {
      const tube = sim.venue.river || sim.venue.waves;
      return want(
        out,
        tube ? "tube" : "fins",
        tube ? "Tube" : "Fins",
        impatience(p),
        p.status === "queue" ? secondsLeft(p) : -1,
      );
    }
    case "eyes":
      return want(out, "drops", "Eye drops", impatience(p));
    case "goggles":
      return want(out, "goggles", "Goggles", impatience(p));
    case "drink":
      return want(out, "drink", "Drink", impatience(p));
  }
  if (p.ask && p.status === "swim")
    return want(out, "tip", "Tip", p.ask.t / TIPS.limit, TIPS.limit - p.ask.t);
  if (p.nervous > 0)
    return want(out, "nervous", "Nervous", 1 - p.nervous / ASK_TUNING.nervous.wait, p.nervous);
  if (p.highTen > 0 && !p.cheering)
    return want(out, "highten", "High ten", 1 - p.highTen / ASK_TUNING.highTen.wait, p.highTen);
  if (p.status === "massage") {
    const m = massageOf(sim, p);
    return want(
      out,
      "massage",
      "Massage",
      m ? 1 - m.patience / MASSAGE_TUNING.patience : 0,
      m && p.massage !== "walk" ? m.patience : -1,
    );
  }
  if (p.status === "trampoline" && p.jumpStage === "waiting")
    return want(
      out,
      "trampoline",
      "Clear lane",
      1 - p.jumpPatience / (sim.config.jumpPatience || 15),
      p.jumpPatience,
    );
  if (p.status === "dive" && p.cutter && sim.dive?.cut?.id === p.id)
    return want(out, "cutting", "Cutting", 0.6);
  if (wavesTube(sim, p)) return want(out, "tube", "Tube", impatience(p));
  if (p.status === "enter" && p.goal === "waitbed")
    return want(out, "sunbed", sim.venue.cruise ? "Lounger" : "Sunbed", (p.bedWaitT || 0) / CHILL.bedGiveUp);
  return null;
}

// Nothing from the coach but, in line, a place to go.
function doing(sim, p, out) {
  switch (p.status) {
    case "queue":
    case "arriving":
      return waiting(sim, p, out);
    case "enter":
    case "exit":
    case "evacuating":
    case "racewalk":
      return none(out); // (walking off after being sent, or leaving)
    case "recovering":
      return p.recoveryStage === "resting" ? calm(sim, p, out) : none(out);
    case "trampoline":
      return none(out);
    case "dive":
      // (off the board and in the water they are in the picture again)
      return p.dive === "under" || p.dive === "swimOut" ? calm(sim, p, out) : none(out);
    default:
      // (swimming, soaking, floating, dancing, lying on a sunbed, waiting out a scare)
      return calm(sim, p, out);
  }
}

// In line: to swim, at their level; or the place they would like.
function waiting(sim, p, out) {
  const urgency = impatience(p),
    left = p.status === "queue" ? secondsLeft(p) : -1;
  if (sim.venue.roof) {
    const wish = WISHES[p.wish] || WISHES.pool;
    return want(out, wish.icon, wish.word, urgency, left);
  }
  if (sim.venue.onsen)
    return want(out, (p.cold || 0) > SOAK.coldFrom ? "cold" : "hottub", "Hot tub", urgency, left);
  // (a show-off says Pro until checked; a diver who only wants the tub says so)
  const who = p.tubOnly && p.lane !== TUB_LANE ? KINDS.hottub : kindOf(sim, p);
  return want(out, who.icon, who.word, urgency, left);
}
