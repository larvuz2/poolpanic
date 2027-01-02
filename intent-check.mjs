// What every guest's tag says (2 January 2027, dist/intent.mjs and dist/tag-layout.mjs), the creator's rule: one tag says one
// thing, one picture and at most one word. Shifts of all fifteen pools played by the test coach, easy and Expert, alone and in a
// crew, and on every second of each: never more than that, no word over 12 letters, a guest in line or with a problem is said,
// one walking off or leaving has no tag, and the asking changes nothing. Then the states a bot seldom meets, set up by hand; then
// the tags' places.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as W from "./dist/week.mjs";
import { PoolSimulation, swimmerLook } from "./dist/sim.mjs";
import { PICTURES, COLUMNS, ROWS, pictureName, CARRY_PICTURES, carryPicture } from "./dist/pictures.mjs";
import { intentOf, newIntent, kindOf, outOfSight, TONES, RANK, KINDS } from "./dist/intent.mjs";
import {
  startLayout,
  findPlace,
  takePlace,
  noteHead,
  noteWall,
  OVER,
  LEFT,
  RIGHT,
} from "./dist/tag-layout.mjs";
import { CoachBot, CrewBot } from "./check-bot.mjs";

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
  assert.ok(Object.hasOwn(PICTURES, i.icon), where + ": one picture of the sheet, not " + i.icon);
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
  const alike = s.venue.kids || s.venue.class || s.venue.onsen || p.type === "senior",
    tubes =
      (s.venue.river || s.venue.waves) &&
      (p.problem === "fins" || (s.venue.waves && p.needsFins && !p.hasFins));
  if (p.problem && !tubes)
    assert.ok(i.tone === "want" || i.tone === "trouble", where + ": a problem is " + i.tone);
  if (p.status === "queue" && !p.stomachWarning && !p.queasy && !alike && !tubes) {
    assert.equal(i.tone, "want", where + ": in line");
    assert.ok(i.word, where + ": in line, and no word");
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
      oneSpeaks(s, at);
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
// Where everybody wants the same, of all who share it one says the word, and the rest nothing until they are impatient.
function oneSpeaks(s, at) {
  if (!(s.venue.kids || s.venue.class || s.venue.onsen)) return;
  let words = 0;
  for (const p of s.people) {
    const i = intentOf(s, p, newIntent());
    if (
      ["Swim", "Dance", "Hot tub"].includes(i.word) &&
      i.tone === "want" &&
      s.selected !== p.id &&
      !p.tubOnly
    )
      words++;
  }
  assert.ok(words <= 1, at + ": " + words + " say the same");
}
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
  assert.equal(says(s, p, "want", "turtle", "Beginner").urgency, 0);
  p.h = 30;
  assert.ok(intentOf(s, p, newIntent()).urgency >= 0.6, "the edge warms as the wait runs out");
  Object.assign(p, { h: 5, waitLimit: 60 });
  assert.ok(intentOf(s, p, newIntent()).urgency >= 0.95, "the last five seconds shake");
  p.h = 100;
  Object.assign(p, { finsFirst: true, problem: "fins" });
  says(s, p, "want", "fins", "Fins");
  Object.assign(p, { finsFirst: false, problem: null, hasFins: true });
  says(s, p, "want", "turtle", "Beginner"); // (they have it: their level again)
  p.nervous = 3;
  says(s, p, "want", "nervous", "Nervous");
  Object.assign(p, { nervous: 0, status: "swim", lane: 1 });
  says(s, p, "calm", "turtle", "");
  for (const [problem, tone, icon, word] of [
    ["eyes", "want", "drops", "Eye drops"],
    ["goggles", "want", "goggles", "Goggles"],
    ["cramp", "trouble", "cramp", "Cramp"],
    ["injured", "trouble", "hurt", "Hurt"],
  ]) {
    p.problem = problem;
    says(s, p, tone, icon, word);
  }
  Object.assign(p, { problem: null, ask: { t: 2 } });
  says(s, p, "want", "tip", "Tip");
  Object.assign(p, {
    ask: null,
    stomachWarning: true,
    sickKind: "pee",
    sicknessTimer: 4,
    sicknessDuration: 10,
  });
  assert.ok(says(s, p, "trouble", "wee", "Wee").urgency >= 0.95);
  p.sickKind = "poo";
  says(s, p, "trouble", "tummy", "Tummy");
  Object.assign(p, { stomachWarning: false, status: "enter", lane: 2 });
  says(s, p, "none", "", ""); // (sent: walking there)
  Object.assign(p, { status: "exit", lane: null, served: true, path: [{}, {}] });
  says(s, p, "none", "", "");
  Object.assign(p, { status: "arriving", arrivalHold: 0.2, path: [{}, {}] });
  says(s, p, "none", "", ""); // (still behind the door)
  Object.assign(p, { arrivalHold: 0, path: [{}] });
  says(s, p, "want", "turtle", "Beginner");
  Object.assign(p, { status: "queue", vip: true });
  assert.equal(says(s, p, "want", "turtle", "Beginner").gold, true);
  Object.assign(p, { vip: false, golden: true });
  assert.equal(says(s, p, "want", "turtle", "Beginner").gold, true);
}
{
  const [s, p] = guest("roof", "advanced");
  Object.assign(p, { status: "queue", wish: "cabana" });
  assert.equal(intentOf(s, p, newIntent()).word, "Cabana");
  p.wish = "pool";
  assert.equal(intentOf(s, p, newIntent()).word, "Pool");
  Object.assign(p, { status: "enter", goal: "waitbed", bedWaitT: 3 });
  says(s, p, "want", "sunbed", "Sunbed");
  Object.assign(p, { goal: "bed" });
  says(s, p, "none", "", "");
  Object.assign(p, { status: "swim", goal: null, problem: "drink" });
  says(s, p, "want", "drink", "Drink");
  p.problem = "selfie";
  says(s, p, "trouble", "selfie", "Selfie");
  Object.assign(p, { status: "overboard", problem: "overboard" });
  says(s, p, "trouble", "help", "Overboard");
}
{
  const [s, p] = guest("cruise", "beginner");
  Object.assign(p, { status: "fell-in", problem: "fell-in" });
  says(s, p, "trouble", "help", "Help");
}
{
  const [s, p] = guest("river", "rider");
  Object.assign(p, { status: "queue", thrill: true, finsFirst: true, problem: "fins" });
  says(s, p, "want", "tube", "Tube");
  Object.assign(p, { problem: null, hasFins: true });
  says(s, p, "want", "bolt", "Rapids");
  p.thrill = false;
  says(s, p, "want", "turtle", "Lazy");
}
{
  const [s, p] = guest("wave");
  Object.assign(p, { status: "enter", needsFins: true, hasFins: false });
  says(s, p, "want", "tube", "Tube");
  Object.assign(p, { status: "swim", problem: "dizzy" });
  says(s, p, "trouble", "dizzy", "Dizzy");
}
{
  const [s, p] = guest("onsen");
  Object.assign(p, { status: "queue", cold: 0.9 });
  says(s, p, "want", "cold", "Hot tub");
  Object.assign(p, { status: "swim", lane: 0, cold: 0 });
  says(s, p, "none", "", "");
  p.h = 30;
  says(s, p, "calm", "hottub", "");
  p.monkeyScare = true;
  says(s, p, "trouble", "monkey", "Monkey");
}
{
  const [s, p] = guest("dive", "advanced");
  Object.assign(p, { status: "queue", type: "advanced", tubOnly: false, bluff: false });
  says(s, p, "want", "bolt", "Pro");
  Object.assign(p, { status: "dive", dive: "walk", board: 2, cutter: false });
  says(s, p, "none", "", "");
  Object.assign(p, { dive: "line", cutter: true });
  s.dive.cut = { id: p.id };
  says(s, p, "want", "cutting", "Cutting");
}
for (const [pool, type, word] of [
  ["kids", "child", "Swim"],
  ["disco", "aqua", "Dance"],
  ["senior", "senior", "Swim"],
]) {
  const [s, p] = guest(pool, type);
  says(s, p, "want", "splash", word); // (one speaks for all)
  const q = s.spawn({ type, sick: false });
  Object.assign(q, { status: "queue", path: [], problem: null, crampAt: Infinity, wait: 0 });
  p.wait = 5;
  says(s, q, "none", "", "");
  q.h = 40; // (impatient: the picture alone)
  says(s, q, "want", "splash", "");
  s.selected = q.id;
  says(s, q, "want", "splash", word);
  s.selected = null;
  Object.assign(q, { h: 100, nervous: 3 });
  says(s, q, "want", "nervous", "Nervous");
  Object.assign(p, { status: "swim", lane: 0 });
  says(s, p, "none", "", ""); // (content in the water: no tag)
  p.h = 30;
  says(s, p, "calm", "splash", "");
}
{
  const [s, p] = guest("lagoon");
  Object.assign(p, { status: "massage", massage: "walk" });
  says(s, p, "want", "massage", "Massage");
  Object.assign(p, { status: "injured", problem: "injured" });
  says(s, p, "trouble", "hurt", "Hurt");
  Object.assign(p, { status: "fleeing", problem: null });
  says(s, p, "trouble", "runner", "Running");
}
{
  const [s, p] = guest("resort", "daredevil");
  Object.assign(p, { status: "trampoline", jumpStage: "waiting", jumpPatience: 4 });
  says(s, p, "want", "trampoline", "Clear lane");
}

// (the tube: every guest who has none shows it, the one who has waited longest with its word)
for (const pool of ["river", "wave"]) {
  const [s, first] = guest(pool, pool === "river" ? "rider" : "intermediate");
  const four = [first, ...[1, 2, 3].map(() => s.spawn({ type: first.type, sick: false }))];
  four.forEach((p, i) =>
    Object.assign(p, {
      status: pool === "river" ? "queue" : "enter",
      path: [],
      thrill: false,
      wait: 10 - i,
      h: 90,
      crampAt: Infinity,
      needsFins: true,
      hasFins: false,
      finsFirst: pool === "river",
      problem: pool === "river" ? "fins" : null,
    }),
  );
  const tags = () => four.map((p) => intentOf(s, p, newIntent())).map((i) => [i.icon, i.word]);
  assert.deepEqual(
    tags(),
    [
      ["tube", "Tube"],
      ["tube", ""],
      ["tube", ""],
      ["tube", ""],
    ],
    pool,
  );
  Object.assign(first, { hasFins: true, finsFirst: false, problem: null });
  assert.deepEqual(
    tags().slice(1),
    [
      ["tube", "Tube"],
      ["tube", ""],
      ["tube", ""],
    ],
    pool + ": three are left",
  );
  if (pool === "river") assert.deepEqual(tags()[0], ["turtle", "Lazy"]);
}

// 3) The pictures: every name has its own cell of the sheet and an emoji to stand in for it; one guest, one picture, the same
// as the queue's (sim.mjs swimmerLook).
const cells = Object.values(PICTURES).map((p) => p.cell);
assert.equal(new Set(cells).size, cells.length, "no two on one cell");
assert.equal(cells.length, COLUMNS * ROWS);
assert.ok(cells.every((c) => c >= 0 && c < COLUMNS * ROWS));
for (const [name, p] of Object.entries(PICTURES)) assert.ok(p.emoji && !/[a-z]/.test(p.emoji), name);
assert.equal(PICTURES.fins.cell, 8);
assert.equal(PICTURES.mop.cell, 40);
for (const name of Object.values(CARRY_PICTURES)) assert.ok(PICTURES[name], name);
assert.deepEqual(
  [carryPicture("fins"), carryPicture("fins", true), carryPicture("relief")],
  ["fins", "tube", "drops"],
);
for (const type of ["beginner", "intermediate", "advanced", "daredevil", "rider"]) {
  const name = KINDS[type].icon;
  assert.equal(PICTURES[name].emoji, swimmerLook({ type }).icon, type);
  assert.equal(pictureName(swimmerLook({ type }).icon), name, type);
}
assert.equal(kindOf({ venue: {} }, { type: "advanced", soaker: true }), KINDS.hottub);
for (const k of Object.values(KINDS)) assert.ok(k.word.length <= 12 && PICTURES[k.icon], k.word);

// 4) The tags' places: always touching their guest (over the head or beside it), none over another or under the HUD, beside
// first for one in line, away from the pool.
{
  // a guest in line: head at (800, 520), the foot of a tag over them at 500, away from the pool to the left
  const ask = (w, inLine = 1, last = -1) => findPlace(800, 500, 800, 520, 20, w, 46, inLine, LEFT, last);
  startLayout([], 1600, 4);
  let at = ask(120);
  assert.deepEqual([at.spot, at.left, at.top], [LEFT, 720, 543]);
  assert.equal(ask(120, 0).spot, OVER, "one not in line: over the head");
  const got = [];
  for (let i = 0; i < 4 && (at = ask(120)); i++) {
    got.push(at.spot);
    takePlace(at.left, at.top, 120, 46);
  }
  assert.deepEqual(got, [LEFT, RIGHT], "at its guest or nowhere: never farther off");
  // (a neighbour's face is kept clear while one of the places allows it)
  startLayout([], 1600, 4);
  noteHead(730, 520, 12);
  assert.equal(ask(120).spot, OVER);
  // (a marker is kept clear)
  startLayout([], 1600, 4);
  noteWall(640, 500, 790, 560);
  assert.equal(ask(120).spot, OVER);
  // (and it keeps the side it had while that stays free)
  startLayout([], 1600, 4);
  assert.equal(ask(120, 1, RIGHT).spot, LEFT, "back to the first when there is room to spare");
  startLayout([], 1600, 4);
  takePlace(720, 543, 120, 46);
  assert.equal(ask(120, 1, RIGHT).spot, RIGHT);
  // a line of eight, 46 px apart down the screen: every one finds room beside its own head
  startLayout([], 1600, 4);
  for (let i = 0; i < 8; i++) noteHead(500, 200 + i * 52, 12);
  for (let i = 0; i < 8; i++) {
    const y = 200 + i * 52,
      p = findPlace(500, y - 20, 500, y, 19, 130, 46, 1, LEFT);
    assert.ok(p, "guest " + i);
    assert.ok(Math.abs(p.top - 23 - y) <= 1 || p.top === y - 20, "touching its own guest");
    takePlace(p.left, p.top, 130, 46);
  }
}
assert.ok(RANK.trouble > RANK.selected && RANK.selected > RANK.want + 1 && RANK.want > RANK.calm);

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
