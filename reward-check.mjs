// The reward's window (dist/reward-ui.mjs, 2 January 2027): three big cards after a shift passed, and for a gift. The week's screens
// (dist/week-ui.mjs) are driven here over a page of stand-in elements: offered, taken, paid once, three others, no thanks, the full
// build, Esc, a reload in the middle and Marina's gift. The sizes of the letters are pictures' work; here only that the floors the
// creator asked for are in the style.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installWeek } from "./dist/week-ui.mjs";
import { ARM_MS, STAMP_MS, perkText } from "./dist/reward-ui.mjs";
import { PERKS, BUILD_SLOTS, WEEK_KEY, pickOffer, rerollPrice, chapterFor } from "./dist/week.mjs";

// ---- a page of stand-ins --------------------------------------------------------------------------------------------
function element(id) {
  const listeners = {};
  const set = new Set();
  return {
    id,
    open: false,
    hidden: false,
    disabled: false,
    textContent: "",
    innerHTML: "",
    style: { setProperty() {} },
    dataset: {},
    classList: {
      add: (c) => set.add(c),
      remove: (c) => set.delete(c),
      toggle: (c, on) => (on ? set.add(c) : set.delete(c)),
      contains: (c) => set.has(c),
    },
    focus() {},
    addEventListener: (type, fn) => (listeners[type] ||= []).push(fn),
    emit(type, e = { preventDefault() {} }) {
      for (const fn of listeners[type] || []) fn(e);
    },
    showModal() {
      this.open = true;
    },
    close() {
      if (!this.open) return;
      this.open = false;
      this.emit("close");
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    get firstElementChild() {
      return null;
    },
    offsetWidth: 0,
  };
}
function page(stored = new Map()) {
  const els = new Map(),
    $ = (id) => els.get(id) || (els.set(id, element(id)), els.get(id)),
    log = { started: [], menu: 0, sounds: 0, toasts: [] };
  let time = 0,
    waiting = [];
  const ui = installWeek({
    $,
    storage: { getItem: (k) => stored.get(k) ?? null, setItem: (k, v) => stored.set(k, String(v)) },
    startShift: (s) => log.started.push(s),
    returnMenu: () => {
      log.menu++;
      for (const e of els.values()) e.close();
      ui.dismiss();
    },
    playScene: (panels, then) => then(),
    toast: (t) => log.toasts.push(t),
    rewardSound: () => log.sounds++,
    clock: {
      now: () => time,
      later: (fn, ms) => waiting.push({ fn, at: time + ms }),
      cancel: (id) => (waiting[id - 1] = null),
    },
  });
  const wait = (ms) => {
    time += ms;
    for (let i = 0; i < waiting.length; i++)
      if (waiting[i] && waiting[i].at <= time) {
        const { fn } = waiting[i];
        waiting[i] = null;
        fn();
      }
  };
  // A press on something in the window: a card (`pick`, `drop`) or a button by its id.
  const press = (what) =>
    $("reward-dialog").onclick({
      target: {
        closest: () => ({
          id: what.id || "",
          disabled: false,
          dataset: what,
        }),
      },
    });
  const cards = () => [...$("rw-pick-cards").innerHTML.matchAll(/data-pick="(\w+)"/g)].map((m) => m[1]);
  const saved = () => JSON.parse(stored.get(WEEK_KEY));
  return { $, ui, log, wait, press, cards, saved, stored };
}
// A shift of a new run, passed, up to its results as app.mjs shows them.
const SAVE = { v: 2, chapter: 1, tutorial: true, sorting: true, lesson2: true, invited: [1] };
const seeded = (extra = {}) => new Map([[WEEK_KEY, JSON.stringify({ ...SAVE, ...extra })]]);
function pass(p, score = 1e6) {
  if (!p.$("week-dialog").open) p.ui.go();
  p.$("wd-cards").onclick({ target: { closest: () => ({ dataset: { card: "regular" } }) } });
  const res = p.ui.finish({ score, stars: 3, catastrophes: 0 }, {});
  p.$("results-dialog").showModal();
  p.$("next-level").textContent = p.ui.nextLabel();
  return res;
}
// (app.mjs: the results' main button)
const button = (p) => {
  if (p.ui.rewardDue) return p.ui.openReward();
  p.$("results-dialog").close();
  p.ui.next();
};

// 1) Offered: the results' button asks for the choice, and opens a window of three cards over the results.
{
  const p = page(seeded());
  pass(p);
  assert.equal(p.$("next-level").textContent, "Choose your reward →");
  button(p);
  assert.ok(p.$("reward-dialog").open && p.$("results-dialog").open, "over the results");
  assert.equal(p.$("rw-pick-title").textContent, "CHOOSE YOUR REWARD");
  assert.equal(p.$("rw-pick-sub").textContent, "It stays for the whole run.");
  assert.equal(p.cards().length, 3);
  assert.deepEqual(
    p.cards(),
    pickOffer(p.ui.save).map((o) => o.id),
  );
  assert.match(p.$("rw-pick-cards").innerHTML, /rw-price free">FREE</, "one is free");
  assert.equal(p.$("rw-skip").textContent, "No thanks");
  assert.match(p.$("rw-reroll").textContent, /Three others · \$/);
  assert.ok(p.$("rw-build").hidden, "nothing said about an empty build");

  // A press at once is the end of the last screen's double click: nothing.
  const first = pickOffer(p.ui.save).find((o) => o.free).id;
  p.press({ pick: first });
  assert.ok(p.ui.save.week.pick, "not yet armed");

  // Esc: back to the results, whose button still asks; nothing lost.
  p.$("reward-dialog").emit("cancel");
  assert.ok(!p.$("reward-dialog").open && p.$("results-dialog").open);
  assert.equal(p.$("next-level").textContent, "Choose your reward →");
  assert.ok(p.saved().week.pick, "the pick waits");
  button(p);

  // Taken: saved at once, once only; the stamp, and then on to the next day's screen.
  p.wait(ARM_MS);
  p.press({ pick: first });
  assert.deepEqual(p.saved().week.perks, [first]);
  assert.equal(p.saved().week.pick, null);
  assert.equal(p.log.sounds, 1);
  const fund = p.saved().week.fund;
  p.press({ pick: first });
  p.press({ id: "rw-reroll" });
  p.press({ id: "rw-skip" });
  p.$("reward-dialog").emit("cancel");
  assert.deepEqual([p.saved().week.perks, p.saved().week.fund], [[first], fund], "taken once");
  assert.ok(p.$("reward-dialog").open, "the stamp is on the card");
  assert.ok(!p.$("week-dialog").open);
  p.wait(STAMP_MS);
  assert.ok(!p.$("reward-dialog").open && !p.$("results-dialog").open);
  assert.ok(p.$("week-dialog").open, "the next day's screen, as the results' button went before");
}

// 2) Paid once from the Date Fund; three others for their price; one the fund cannot pay says what is short and is not taken.
{
  const p = page(seeded());
  pass(p);
  button(p);
  p.wait(ARM_MS);
  const price = rerollPrice(chapterFor(1)),
    before = p.ui.save.week.fund,
    hand = p.cards();
  p.press({ id: "rw-reroll" });
  assert.equal(p.ui.save.week.fund, before - price);
  assert.notDeepEqual(p.cards(), hand);
  assert.equal(p.$("rw-money").textContent.startsWith("$" + (before - price)), true, "the results keep up");
  p.press({ id: "rw-reroll" });
  assert.equal(p.ui.save.week.fund, before - price, "a double click on three others is one");
  p.wait(ARM_MS);
  const paid = pickOffer(p.ui.save).find((o) => !o.free);
  p.ui.save.week.fund = 5;
  p.ui.openReward();
  assert.match(p.$("rw-pick-cards").innerHTML, /disabled><span class="rw-key"/);
  assert.match(p.$("rw-pick-cards").innerHTML, /rw-price short">\$\d+ · \$\d+ more</);
  assert.ok(p.$("rw-reroll").disabled, "nor three others");
  p.wait(ARM_MS);
  p.press({ pick: paid.id });
  assert.deepEqual([p.ui.save.week.perks, p.ui.save.week.fund], [[], 5]);
  p.ui.save.week.fund = 200;
  p.ui.openReward();
  p.wait(ARM_MS);
  p.press({ pick: paid.id });
  assert.equal(p.ui.save.week.fund, 200 - paid.price);
  p.press({ pick: paid.id });
  assert.equal(p.ui.save.week.fund, 200 - paid.price, "paid once");
}

// 3) No thanks goes on to the next day, and takes nothing.
{
  const p = page(seeded());
  pass(p);
  button(p);
  p.wait(ARM_MS);
  const fund = p.ui.save.week.fund;
  p.press({ id: "rw-skip" });
  assert.deepEqual([p.ui.save.week.perks, p.ui.save.week.fund, p.ui.save.week.pick], [[], fund, null]);
  assert.ok(!p.$("reward-dialog").open && !p.$("results-dialog").open && p.$("week-dialog").open);
}

// 4) The build full: which one makes room? The new one big, the six to choose from; keep my build; Esc goes back to the three.
{
  const p = page(seeded());
  pass(p);
  const six = ["shoes", "whistle", "benches", "stretch", "tummy", "megaphone"];
  p.ui.save.week.perks = [...six];
  p.ui.save.week.fund = 500;
  button(p);
  p.wait(ARM_MS);
  const add = p.cards()[0];
  p.press({ pick: add });
  assert.equal(p.$("rw-pick-title").textContent, "Which one makes room?");
  assert.match(p.$("rw-pick-cards").innerHTML, new RegExp(`data-new="${add}"`));
  assert.equal([...p.$("rw-pick-cards").innerHTML.matchAll(/data-drop=/g)].length, BUILD_SLOTS);
  assert.equal(p.$("rw-skip").textContent, "Keep my build");
  assert.deepEqual(p.ui.save.week.perks, six, "nothing yet");
  p.wait(ARM_MS);
  p.press({ id: "rw-skip" });
  assert.equal(p.cards().length, 3, "back to the three");
  assert.ok(p.ui.save.week.pick);
  p.wait(ARM_MS);
  p.press({ pick: add });
  p.$("reward-dialog").emit("cancel");
  assert.equal(p.cards().length, 3, "Esc too");
  p.wait(ARM_MS);
  p.press({ pick: add });
  p.wait(ARM_MS);
  p.press({ drop: "benches" });
  assert.deepEqual(
    p.saved().week.perks,
    [...six.filter((x) => x !== "benches"), add],
    "one out, the new one in",
  );
  p.wait(STAMP_MS);
  assert.ok(p.$("week-dialog").open);
}

// 5) Quit or reload in the middle: the pick waits in the save, as it did; a window closed while the stamp is on takes it once and
// goes nowhere by itself.
{
  const p = page(seeded());
  pass(p);
  button(p);
  const reload = page(p.stored);
  assert.ok(reload.ui.save.week.pick, "the pick waits");
  assert.deepEqual(reload.ui.save.week.perks, []);
  p.wait(ARM_MS);
  p.press({ pick: pickOffer(p.ui.save).find((o) => o.free).id });
  p.$("reward-dialog").close(); // (a second Esc, or the menu)
  assert.equal(p.$("next-level").textContent, `Tuesday ▶`, "the results' button moves on now");
  p.wait(STAMP_MS);
  assert.ok(p.$("results-dialog").open && !p.$("week-dialog").open, "nothing happens by itself");
  assert.equal(page(p.stored).ui.save.week.perks.length, 1);
}

// 6) A gift (Marina's after a deluxe date, a veteran's Monday) is the same window: no three others, Esc keeps it, No thanks leaves
// it; there is no #shop-dialog any more.
{
  const p = page(seeded({ gift: true }));
  p.ui.go();
  assert.ok(p.$("reward-dialog").open && !p.$("week-dialog").open);
  assert.equal(p.$("rw-pick-title").textContent, "A GIFT FROM MARINA");
  assert.ok(p.$("rw-reroll").hidden);
  assert.equal([...p.$("rw-pick-cards").innerHTML.matchAll(/rw-price free/g)].length, 3, "all free");
  p.$("reward-dialog").emit("cancel");
  assert.equal(p.log.menu, 1, "to the menu");
  assert.ok(p.saved().week.pick.gift, "the gift kept");
  p.ui.go();
  assert.ok(p.$("reward-dialog").open);
  p.wait(ARM_MS);
  const id = p.cards()[1];
  p.press({ pick: id });
  p.wait(STAMP_MS);
  assert.deepEqual(p.saved().week.perks, [id]);
  assert.ok(p.$("week-dialog").open && !p.$("reward-dialog").open);
  assert.match(p.log.toasts.at(-1), new RegExp(PERKS[id].name));

  const q = page(seeded({ gift: true }));
  q.ui.go();
  q.wait(ARM_MS);
  q.press({ id: "rw-skip" });
  assert.equal(q.saved().week.pick, null);
  assert.ok(q.$("week-dialog").open);
  const html = readFileSync("dist/index.html", "utf8");
  assert.ok(html.includes('id="reward-dialog"') && !html.includes("shop-dialog"));
}

// 7) A shift not passed, and a Saturday, have no reward to choose.
{
  const p = page(seeded());
  pass(p, 0);
  assert.equal(p.ui.rewardDue, false);
  assert.equal(p.$("next-level").textContent, "Tuesday ▶");
}

// 9) A pick left behind (Back to the menu, the game closed) is offered at the next START, in the same window, once; Esc keeps it
// waiting, No thanks drops it; never one already taken, nor after a week that ended.
{
  const leave = (p) => {
    p.log.menu = 0;
    p.$("results-dialog").close();
    p.ui.dismiss();
  };
  for (const how of ["menu", "reload"]) {
    let p = page(seeded());
    pass(p);
    const hand = pickOffer(p.ui.save).map((o) => o.id);
    if (how === "menu") leave(p);
    else p = page(p.stored);
    p.ui.go();
    assert.ok(p.$("reward-dialog").open && !p.$("week-dialog").open, how + ": offered first");
    assert.equal(p.$("rw-pick-title").textContent, "CHOOSE YOUR REWARD");
    assert.deepEqual(p.cards(), hand, "the same three");
    p.$("reward-dialog").emit("cancel");
    assert.equal(p.log.menu, 1, "Esc: the menu");
    assert.ok(p.saved().week.pick, "still waiting");
    p.ui.go();
    p.wait(ARM_MS);
    const id = pickOffer(p.ui.save).find((o) => o.free).id;
    p.press({ pick: id });
    p.wait(STAMP_MS);
    assert.deepEqual(p.saved().week.perks, [id]);
    assert.ok(p.$("week-dialog").open && !p.$("reward-dialog").open, "then the day's screen");
    p.$("week-dialog").close();
    p.ui.go();
    assert.ok(p.$("week-dialog").open && !p.$("reward-dialog").open, "not twice");
    const again = page(p.stored);
    again.ui.go();
    assert.ok(!again.$("reward-dialog").open, "never one taken");
  }
  const p = page(seeded());
  pass(p);
  leave(p);
  p.ui.go();
  p.wait(ARM_MS);
  p.press({ id: "rw-skip" });
  assert.equal(p.saved().week.pick, null, "No thanks drops it");
  assert.ok(p.$("week-dialog").open);
  // (the week's last shift, lost: nothing waits in the next run)
  const q = page(seeded());
  pass(q);
  leave(q);
  q.ui.save.week.pick = null;
  q.ui.save.week.shift = 5;
  q.ui.save.week.fund = 0;
  pass(q, 0);
  assert.equal(q.ui.save.week, null);
  leave(q);
  q.ui.go();
  assert.ok(!q.$("reward-dialog").open, "a week that ended leaves nothing");
}

// 8) Every perk with a catch names the sentence that is its catch, and the card marks it; the sizes asked for have their floors.
{
  for (const [id, perk] of Object.entries(PERKS)) {
    // (a card holds its line in four rows at the sizes below: measured in a page with every perk, 70 characters the longest)
    assert.ok(perk.text.length <= 70, id + ": too long for its card");
    assert.equal(!!perk.down, !!perk.catch, id);
    if (!perk.down) continue;
    assert.ok(perk.text.includes(perk.down), id + ": the catch is a part of its line");
    assert.match(perkText(perk.text, perk.down), /<em>.+<\/em>/, id);
  }
  const css = readFileSync("dist/style.css", "utf8");
  for (const size of [
    "clamp(34px, calc(60 * var(--u))", // the title
    "clamp(28px, calc(56 * var(--u))", // a name
    "clamp(20px, calc(40 * var(--u))", // what it does
    "clamp(20px, calc(30 * var(--u))", // the price
    "clamp(44px, calc(96 * var(--u))", // the icon
  ])
    assert.ok(css.includes(size), size);
}

console.log(
  "Reward checks passed: offered from the results' button in a window of its own, taken and paid once, three others, no thanks, " +
    "the full build, Esc and a reload keeping the pick, Marina's gift in the same window, every catch marked.",
);
