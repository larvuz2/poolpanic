// What every guest's tag says (2 January 2027, dist/intent.mjs and dist/tag-layout.mjs), the creator's rule: one tag says one
// thing, one picture and at most one word. Shifts of all fifteen pools played by the test coach, easy and Expert, alone and in a
// crew, and on every second of each: never more than that, no word over 12 letters, a guest in line or with a problem is said,
// one walking off or leaving has no tag, and the asking changes nothing. Then the states a bot seldom meets, set up by hand; then
// the tags' places.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as W from "./dist/week.mjs";
import { PoolSimulation, swimmerLook } from "./dist/sim.mjs";
import { intentOf, newIntent, kindOf, outOfSight, TONES, RANK, KINDS } from "./dist/intent.mjs";
import { startLayout, findPlace, takePlace, notePerson, NEAR } from "./dist/tag-layout.mjs";
import { CoachBot, CrewBot } from "./check-bot.mjs";

const pictures = new Intl.Segmenter("en", { granularity: "grapheme" });
const seenTones = new Set(),
  seenWords = new Set();
let asked = 0;

// The rule itself.
function rule(i, where) {
  assert.deepEqual(
    Object.keys(i),
    ["icon", "word", "tone", "urgency", "gold"],
    where + ": nothing else on a tag",
  );
  assert.ok(TONES.includes(i.tone), where + ": tone " + i.tone);
  assert.ok(i.urgency >= 0 && i.urgency <= 1, where + ": urgency " + i.urgency);
  assert.equal(typeof i.gold, "boolean", where);
  if (i.tone === "none") return assert.deepEqual([i.icon, i.word], ["", ""], where + ": no tag says nothing");
  assert.equal([...pictures.segment(i.icon)].length, 1, where + ": one picture, not " + i.icon);
  assert.ok(!/[a-z0-9]/i.test(i.icon), where + ": a picture, not " + i.icon);
  assert.ok(i.word.length <= 12, where + ": " + i.word);
  assert.match(i.word, /^([A-Z][a-z]*([ -][a-z]+)?)?$/, where + ": a word, not " + i.word);
  if (i.tone === "calm") assert.equal(i.word, "", where + ": wants nothing, no words");
}
function holds(s, p, at) {
  const out = newIntent(),
    i = intentOf(s, p, out),
    where = at + " " + p.status + (p.problem ? "/" + p.problem : "") + (p.dive ? "/" + p.dive : "");
  asked++;
  assert.equal(i, out, "written into the object given");
  rule(i, where);
  if (p.status === "gone" || p.away || outOfSight(p)) return assert.equal(i.tone, "none", where);
  if (p.problem) assert.ok(i.tone === "want" || i.tone === "trouble", where + ": a problem is " + i.tone);
  if (p.status === "queue" && !p.stomachWarning && !p.queasy) {
    assert.equal(i.tone, "want", where + ": in line");
    if (!s.venue.kids && !s.venue.class && !s.venue.onsen && p.type !== "senior")
      assert.ok(i.word, where + ": in line, and no word");
    else if (!p.problem && !p.nervous && !p.highTen) assert.equal(i.word, "", where + ": all want the same");
  }
  if (
    ["exit", "enter"].includes(p.status) &&
    !p.problem &&
    !p.stomachWarning &&
    !p.highTen &&
    !p.goal &&
    !s.venue.waves
  )
    assert.equal(i.tone, "none", where + ": walking off, no tag");
  seenTones.add(i.tone);
  seenWords.add(i.word);
}
// 1) Played shifts.
function play(pool, level, crew, seed) {
  const shift = W.freePlayShift(pool, level, seed),
    options = { config: shift.config, perks: shift.perks, person: true },
    team =
      crew > 1
        ? new CrewBot(shift.tier, seed, { ...options, crew: ["waters", "brooks", "rivers"].slice(0, crew) })
        : null,
    bot = team ? team.lead : new CoachBot(shift.tier, seed, options),
    bots = team ? team.bots : [bot],
    s = bot.s,
    gens = bots.map((b) => b.run$());
  for (const b of bots) b.cap = Math.ceil(s.config.duration * 60 * 3);
  const at = `${pool} ${level} ×${crew}`;
  for (let frame = 0; ; frame++) {
    let done = false;
    gens.forEach((g, i) => {
      const step = () => g.next();
      if ((bots.length > 1 ? s.as(i, step) : step()).done && i === 0) done = true;
    });
    s.tick(1 / 60);
    s.events.length = 0;
    bot.frames++;
    if (frame % 60 === 0) {
      const before = JSON.stringify(s.people);
      for (const p of s.people) holds(s, p, at + " t=" + Math.round(s.time));
      assert.equal(JSON.stringify(s.people), before, at + ": the asking moved something");
    }
    if (done || s.status === "ended" || frame > s.config.duration * 60 * 3) break;
  }
}
const pools = W.POOL_IDS;
assert.equal(pools.length, 15);
for (const [k, pool] of pools.entries()) {
  play(pool, "easy", 1, 31 + k);
  play(pool, "expert", 1, 57 + k);
}
for (const [k, pool] of ["club", "roof", "onsen", "dive", "kids"].entries()) play(pool, "expert", 3, 91 + k);
for (const tone of TONES) assert.ok(seenTones.has(tone), "never seen: " + tone);

// 2) States set up by hand, each in its pool.
function guest(pool, type = "intermediate") {
  const s = new PoolSimulation(5, 3, { venue: pool });
  s.schedule = [];
  s.start();
  const p = s.spawn({ type, sick: false });
  Object.assign(p, { needsFins: false, midFins: false, finsFirst: false, problem: null, crampAt: Infinity });
  return [s, p];
}
const says = (s, p, tone, icon, word) => {
  const i = intentOf(s, p, newIntent());
  rule(i, word);
  assert.deepEqual([i.tone, i.icon, i.word], [tone, icon, word]);
  return i;
};
{
  const [s, p] = guest("club", "beginner");
  assert.equal(says(s, p, "want", "🐢", "Beginner").urgency, 0);
  p.h = 30;
  assert.ok(intentOf(s, p, newIntent()).urgency >= 0.6, "the edge warms as the wait runs out");
  Object.assign(p, { h: 5, waitLimit: 60 });
  assert.ok(intentOf(s, p, newIntent()).urgency >= 0.95, "the last five seconds shake");
  p.h = 100;
  Object.assign(p, { finsFirst: true, problem: "fins" });
  says(s, p, "want", "🦶", "Fins");
  Object.assign(p, { finsFirst: false, problem: null, hasFins: true });
  says(s, p, "want", "🐢", "Beginner"); // (they have it: their level again)
  p.nervous = 3;
  says(s, p, "want", "😰", "Nervous");
  Object.assign(p, { nervous: 0, status: "swim", lane: 1 });
  says(s, p, "calm", "🐢", "");
  for (const [problem, tone, icon, word] of [
    ["eyes", "want", "👁️", "Eye drops"],
    ["goggles", "want", "🥽", "Goggles"],
    ["cramp", "trouble", "🦵", "Cramp"],
    ["injured", "trouble", "🤕", "Hurt"],
  ]) {
    p.problem = problem;
    says(s, p, tone, icon, word);
  }
  Object.assign(p, { problem: null, ask: { t: 2 } });
  says(s, p, "want", "📣", "Tip");
  Object.assign(p, {
    ask: null,
    stomachWarning: true,
    sickKind: "pee",
    sicknessTimer: 4,
    sicknessDuration: 10,
  });
  assert.ok(says(s, p, "trouble", "🚽", "Wee").urgency >= 0.95);
  p.sickKind = "poo";
  says(s, p, "trouble", "💩", "Tummy");
  Object.assign(p, { stomachWarning: false, status: "enter", lane: 2 });
  says(s, p, "none", "", ""); // (sent: walking there)
  Object.assign(p, { status: "exit", lane: null, served: true, path: [{}, {}] });
  says(s, p, "none", "", "");
  Object.assign(p, { status: "arriving", arrivalHold: 0.2, path: [{}, {}] });
  says(s, p, "none", "", ""); // (still behind the door)
  Object.assign(p, { arrivalHold: 0, path: [{}] });
  says(s, p, "want", "🐢", "Beginner");
  Object.assign(p, { status: "queue", vip: true });
  assert.equal(says(s, p, "want", "🐢", "Beginner").gold, true);
  Object.assign(p, { vip: false, golden: true });
  assert.equal(says(s, p, "want", "🐢", "Beginner").gold, true);
}
{
  const [s, p] = guest("roof", "advanced");
  Object.assign(p, { status: "queue", wish: "cabana" });
  assert.equal(intentOf(s, p, newIntent()).word, "Cabana");
  p.wish = "pool";
  assert.equal(intentOf(s, p, newIntent()).word, "Pool");
  Object.assign(p, { status: "enter", goal: "waitbed", bedWaitT: 3 });
  says(s, p, "want", "🛏️", "Sunbed");
  Object.assign(p, { goal: "bed" });
  says(s, p, "none", "", "");
  Object.assign(p, { status: "swim", goal: null, problem: "drink" });
  says(s, p, "want", "🍹", "Drink");
  p.problem = "selfie";
  says(s, p, "trouble", "📸", "Selfie");
  Object.assign(p, { status: "overboard", problem: "overboard" });
  says(s, p, "trouble", "🆘", "Overboard");
}
{
  const [s, p] = guest("cruise", "beginner");
  Object.assign(p, { status: "fell-in", problem: "fell-in" });
  says(s, p, "trouble", "🆘", "Help");
}
{
  const [s, p] = guest("river", "rider");
  Object.assign(p, { status: "queue", thrill: true, finsFirst: true, problem: "fins" });
  says(s, p, "want", "🛟", "Tube");
  Object.assign(p, { problem: null, hasFins: true });
  says(s, p, "want", "⚡", "Rapids");
  p.thrill = false;
  says(s, p, "want", "🐢", "Lazy");
}
{
  const [s, p] = guest("wave");
  Object.assign(p, { status: "enter", needsFins: true, hasFins: false });
  says(s, p, "want", "🛟", "Tube");
  Object.assign(p, { status: "swim", problem: "dizzy" });
  says(s, p, "trouble", "💫", "Dizzy");
}
{
  const [s, p] = guest("onsen");
  Object.assign(p, { status: "queue", cold: 0.9 });
  says(s, p, "want", "🥶", "");
  Object.assign(p, { status: "swim", lane: 0, cold: 0 });
  says(s, p, "calm", "♨️", "");
  p.monkeyScare = true;
  says(s, p, "trouble", "🐒", "Monkey");
}
{
  const [s, p] = guest("dive", "advanced");
  Object.assign(p, { status: "queue", type: "advanced", tubOnly: false, bluff: false });
  says(s, p, "want", "⚡", "Pro");
  Object.assign(p, { status: "dive", dive: "walk", board: 2, cutter: false });
  says(s, p, "none", "", "");
  Object.assign(p, { dive: "line", cutter: true });
  s.dive.cut = { id: p.id };
  says(s, p, "want", "😤", "Cutting");
}
for (const [pool, type, icon] of [
  ["kids", "child", "🧒"],
  ["disco", "aqua", "💦"],
  ["senior", "senior", "👵"],
]) {
  const [s, p] = guest(pool, type);
  says(s, p, "want", icon, ""); // (all want the same: the picture alone)
  Object.assign(p, { status: "swim", lane: 0 });
  says(s, p, "calm", icon, "");
}
{
  const [s, p] = guest("lagoon");
  Object.assign(p, { status: "massage", massage: "walk" });
  says(s, p, "want", "💆", "Massage");
  Object.assign(p, { status: "injured", problem: "injured" });
  says(s, p, "trouble", "🤕", "Hurt");
  Object.assign(p, { status: "fleeing", problem: null });
  says(s, p, "trouble", "🏃", "Running");
}
{
  const [s, p] = guest("resort", "daredevil");
  Object.assign(p, { status: "trampoline", jumpStage: "waiting", jumpPatience: 4 });
  says(s, p, "want", "🤸", "Clear lane");
}

// 3) One guest, one picture, the same as the queue's and the lane buttons' (sim.mjs swimmerLook).
for (const type of ["beginner", "intermediate", "advanced", "aqua", "daredevil", "child", "senior", "rider"])
  assert.equal(KINDS[type].icon, swimmerLook({ type }).icon, type);
assert.equal(new Set(["beginner", "intermediate", "advanced"].map((t) => KINDS[t].icon)).size, 3);
assert.equal(kindOf({ venue: {} }, { type: "advanced", soaker: true }), KINDS.hottub);
for (const k of Object.values(KINDS)) assert.ok(k.word.length <= 12, k.word);

// 4) The tags' places: none over another while there is room, none under the HUD, never lower than its own guest.
{
  const hud = [0, 300, 250, 600],
    placed = [];
  startLayout(hud, 1600, 4);
  let none = 0;
  for (let i = 0; i < 16; i++) {
    const at = findPlace(800, 500, 90, 50);
    if (!at) {
      none++;
      continue;
    }
    const r = { l: at.left - 45, r: at.left + 45, t: at.top - 50, b: at.top };
    // (never over its own guest's face: higher than their head, or clear to one side of it)
    assert.ok(at.top <= 500 || Math.abs(at.left - 800) - 45 >= 10, "clear of its guest's face");
    for (const q of placed) assert.ok(r.r <= q.l || r.l >= q.r || r.b <= q.t || r.t >= q.b, "no overlap");
    placed.push(r);
    takePlace(at.left, at.top, 90, 50);
  }
  assert.ok(placed.length >= 7 && none >= 1, "a crowd: " + placed.length + " whole, the rest shrink");
  startLayout(hud, 1600, 4);
  const at = findPlace(200, 500, 90, 50);
  assert.ok(!at || at.left - 45 >= 250 || at.top <= 300, "clear of the HUD");
  // (it keeps the place it had rather than hop, and goes back when there is clear room)
  startLayout([], 1600, 4);
  takePlace(800, 500, 90, 50);
  const up = findPlace(800, 500, 90, 50);
  assert.ok(up.spot > 0);
  const last = up.spot;
  startLayout([], 1600, 4);
  takePlace(800, 500, 90, 50);
  assert.equal(findPlace(801, 500, 90, 50, last).spot, last);
  startLayout([], 1600, 4);
  assert.equal(findPlace(800, 500, 90, 50, last).spot, 0);
}
assert.ok(RANK.trouble > RANK.selected && RANK.selected > RANK.want + 1 && RANK.want > RANK.calm);
// (with its word a tag only goes one place up; then the word goes)
startLayout([], 1600, 4);
takePlace(800, 500, 90, 50);
takePlace(800, 448, 90, 50);
assert.equal(findPlace(800, 500, 90, 50, 0, false, NEAR), null);
assert.ok(findPlace(800, 500, 54, 38));
// (and clear of the other guests while there is room)
startLayout([], 1600, 4);
notePerson(800, 500, 30, 46);
notePerson(800, 450, 30, 46);
const beside = findPlace(800, 500, 90, 50);
assert.ok(beside.top - 50 >= 496 || beside.left - 45 >= 815 || beside.left + 45 <= 785 || beside.top <= 452);

// 5) The page draws what intent.mjs says and decides nothing itself.
{
  const app = readFileSync("dist/app.mjs", "utf8"),
    css = readFileSync("dist/style.css", "utf8"),
    intent = readFileSync("dist/intent.mjs", "utf8");
  assert.match(app, /const intent = intentOf\(sim, p, tagIntent\),/);
  assert.match(app, /intentOf\(sim, p, cardIntent\)/, "the selected guest's card says the same");
  assert.doesNotMatch(app, /function problemIcon|function cardStatus|% happy|rescue-marker|label-name/);
  assert.match(
    app,
    /'<div class="ring" hidden><b><\/b><span class="team"><\/span><\/div><div class="face"><span class="type-icon"><\/span><span class="type-label"><\/span><\/div>';/,
    "a tag holds a picture and a word, and the wheel",
  );
  assert.match(css, /\.bubble\[data-tone="trouble"\]/);
  for (const c of ["warm", "hot", "gold", "soon", "selected", "quiet"])
    assert.ok(css.includes(".bubble." + c), c);
  assert.match(css, /\.bubble\.mini:not\(:hover\) \.type-label \{\n\s+display: none;/);
  assert.match(app, /setProperty\("--tag", tagScale/);
  assert.doesNotMatch(intent, /Math\.random|Date\.now|performance\.|document\.|window\./);
}
console.log(
  `Intent checks passed: ${asked} tags asked in ${pools.length} pools, alone and in crews, never more than a picture and a word; ` +
    `words: ${[...seenWords].filter(Boolean).sort().join(", ")}; the rare states by hand; the tags kept apart.`,
);
