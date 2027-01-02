// The reward's own window (2 January 2027, the creator: "make the text bigger when we finish a run and have to choose between
// three different rewards. That should be the biggest text size… people are struggling to read"): three big cards and nothing
// else, over the results after a shift passed, or over the menu for a gift. It only draws what it is given and says what was
// pressed; the rules are week.mjs's and week-ui.mjs decides what each press does.

export const ARM_MS = 350; // a press this soon after the cards appear is the end of the last screen's double click, not a choice
export const STAMP_MS = 750; // the chosen card jumps and is stamped, the others fade, then on

const esc = (text) =>
  String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// A perk's line, with the sentence that is its catch marked (`down`, a sentence of the line).
export function perkText(text, down) {
  const at = down ? text.indexOf(down) : -1;
  if (at < 0) return esc(text);
  return `${esc(text.slice(0, at))}<em>${esc(down)}</em>${esc(text.slice(at + down.length))}`;
}

const body = (c) =>
  (c.down ? `<span class="rw-tag">⚠ With a catch</span>` : "") +
  `<span class="rw-icon" aria-hidden="true">${c.icon}</span>` +
  `<strong class="rw-name">${esc(c.name)}</strong>` +
  `<span class="rw-text">${perkText(c.text, c.down)}</span>`;
const key = (i) => `<span class="rw-key" aria-hidden="true">${i + 1}</span>`;
const price = (c) =>
  c.free
    ? `<span class="rw-price free">FREE</span>`
    : c.more
      ? `<span class="rw-price short">${esc(c.price)} · ${esc(c.more)}</span>`
      : `<span class="rw-price">${esc(c.price)} from the fund</span>`;

// The three on offer: { id, icon, name, text, down, free, price, more } (`more`: what the fund is short of, if it is).
export const offerHtml = (cards) =>
  cards
    .map(
      (c, i) =>
        `<button type="button" class="rw-card${c.down ? " catch" : ""}" data-pick="${c.id}" style="--i:${i}"${c.more ? " disabled" : ""}>` +
        `${key(i)}${body(c)}${price(c)}<span class="rw-stamp" aria-hidden="true">✓</span></button>`,
    )
    .join("");

// The build is full: the new one big, the six it could take the place of beside it.
export const fullHtml = (add, have) =>
  `<div class="rw-card rw-new${add.down ? " catch" : ""}" data-new="${add.id}"><span class="rw-ribbon">NEW</span>${body(add)}${price(add)}<span class="rw-stamp" aria-hidden="true">✓</span></div>` +
  `<div class="rw-six">${have
    .map(
      (c, i) =>
        `<button type="button" class="rw-card small${c.down ? " catch" : ""}" data-drop="${c.id}" style="--i:${i}">` +
        `${key(i)}<span class="rw-icon" aria-hidden="true">${c.icon}</span><strong class="rw-name">${esc(c.name)}</strong>` +
        `<span class="rw-text">${perkText(c.text, c.down)}</span><span class="rw-out" aria-hidden="true">✕ Out</span></button>`,
    )
    .join("")}</div>`;

export function installReward({
  $,
  sound = () => {},
  on, // { take(id), drop(id), keep(), skip(), reroll(), back(), closed() }
  now = () => performance.now(),
  later = (fn, ms) => setTimeout(fn, ms),
  cancel = (id) => clearTimeout(id),
}) {
  const dialog = $("reward-dialog"),
    grid = $("rw-pick-cards");
  let armed = 0, // when presses count from
    busy = false, // a choice made: its stamp is on the way
    timer = null,
    full = false;

  // The cards and the footer. `m`: { title, sub, cards } or { title, sub, add, have }, with fund, build ([{ icon, name }]), slots,
  // reroll ({ label, disabled } or null) and skip (the quiet button's words).
  function show(m) {
    full = !!m.have;
    busy = false;
    dialog.classList.toggle("full", full);
    dialog.classList.remove("chosen");
    $("rw-pick-title").textContent = m.title;
    $("rw-pick-sub").textContent = m.sub;
    grid.innerHTML = full ? fullHtml(m.add, m.have) : offerHtml(m.cards);
    $("rw-fund").innerHTML = m.fund;
    const build = $("rw-build");
    // (nothing to say about an empty build: 2 January 2027, the creator wants every screen minimalist)
    build.hidden = full || !m.build.length;
    build.innerHTML = build.hidden
      ? ""
      : `<b>Your build ${m.build.length} / ${m.slots}</b>` +
        m.build
          .map((p) => `<span title="${esc(p.text)}"><i aria-hidden="true">${p.icon}</i>${esc(p.name)}</span>`)
          .join("");
    const reroll = $("rw-reroll");
    reroll.hidden = !m.reroll;
    if (m.reroll) {
      reroll.textContent = m.reroll.label;
      reroll.disabled = m.reroll.disabled;
    }
    $("rw-skip").textContent = m.skip;
    armed = now() + ARM_MS;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    // Nothing looks chosen: the window itself has the focus until an arrow or Tab goes to a card (Enter before that does nothing).
    dialog.focus?.({ preventScroll: true });
  }
  // The chosen card jumps and is stamped, the others fade, and `then` follows. (Nothing else can be pressed meanwhile.)
  function stamp(id, then) {
    busy = true;
    dialog.classList.add("chosen");
    const card =
      dialog.querySelector(full ? "[data-new]" : `[data-pick="${id}"]`) ||
      dialog.querySelector(`[data-pick="${id}"]`);
    card?.classList.add("picked");
    sound();
    timer = later(() => {
      timer = null;
      if (dialog.open) then();
    }, STAMP_MS);
  }
  function close() {
    if (dialog.open) dialog.close();
  }

  const enabled = () => [...dialog.querySelectorAll("#rw-pick-cards button")].filter((b) => !b.disabled);

  dialog.onclick = (e) => {
    const b = e.target.closest("[data-pick],[data-drop],#rw-reroll,#rw-skip");
    if (!b || b.disabled || busy || now() < armed) return;
    if (b.dataset.pick) return on.take(b.dataset.pick);
    if (b.dataset.drop) return on.drop(b.dataset.drop);
    if (b.id === "rw-reroll") return on.reroll();
    return full ? on.keep() : on.skip();
  };
  // 1, 2, 3 (to 6 when the build is full) choose; the arrows move; Enter presses what has the focus.
  dialog.onkeydown = (e) => {
    // (a key still held from the results' button must not press a card)
    if (e.key === "Enter" && e.repeat) return e.preventDefault();
    const n = /^[1-9]$/.test(e.key) ? Number(e.key) : 0;
    if (n) {
      const card = dialog.querySelectorAll("#rw-pick-cards button")[n - 1];
      if (card && !card.disabled) {
        e.preventDefault();
        card.click();
      }
      return e.stopPropagation();
    }
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[e.key];
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    const cards = enabled(),
      foot = [$("rw-reroll"), $("rw-skip")].filter((b) => !b.hidden && !b.disabled),
      here = e.target,
      inCards = cards.indexOf(here),
      inFoot = foot.indexOf(here);
    let next = null;
    if (inFoot >= 0) next = Math.abs(step) === 1 ? foot[(inFoot + step + foot.length) % foot.length] : null;
    if (inFoot >= 0 && step < 0 && Math.abs(step) === 3) next = cards[0];
    if (inCards >= 0) {
      if (Math.abs(step) === 1) next = cards[(inCards + step + cards.length) % cards.length];
      else if (full && cards[inCards + step]) next = cards[inCards + step];
      else if (step > 0) next = foot[0];
    }
    if (inCards < 0 && inFoot < 0) next = cards[0] || foot[0];
    next?.focus?.();
  };
  // Esc is "back" here as everywhere: never a choice, and nothing while a choice is on its way.
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    if (!busy) on.back();
  });
  // Closed some other way (the menu, a second Esc): what was waiting to happen does not.
  dialog.addEventListener("close", () => {
    if (dialog.open) return; // (opened again before this came)
    if (timer !== null) cancel(timer);
    timer = null;
    busy = false;
    on.closed();
  });

  return {
    show,
    stamp,
    close,
    get open() {
      return !!dialog.open;
    },
    get busy() {
      return busy;
    },
  };
}
