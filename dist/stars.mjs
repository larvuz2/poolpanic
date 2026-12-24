// Two small pieces of the results screens (pure, so a check can read them): the stars, and the line at the top.

// Three stars, the ones earned lit and the rest dim (24 December 2026). An empty star used to be the character ☆: Windows takes it from another
// font, so thick that with the results' shadow a failed shift's three empty ones looked like three gold ones (seen in the Windows tests; a Mac and
// Linux draw a thin outline). Now every star is the same ★, and the ones not earned only have another colour (style.css `.star-off`).
// A string of HTML; `gap` goes between the stars.
export function starRow(earned, { of = 3, gap = "" } = {}) {
  const n = Math.max(0, Math.min(of, Math.floor(Number(earned) || 0))),
    row = (k) => Array(k).fill("★").join(gap);
  return row(n) + (n && n < of ? gap : "") + (n < of ? `<em class="star-off">${row(of - n)}</em>` : "");
}

// The line over them ("WEEK 1 · WEDNESDAY · COMMUNITY POOL · SHIFT COMPLETE"), which on most windows takes two lines: it may only be broken after a
// dot, never inside a name ("COMMUNITY / POOL"). Plain text, with no-break spaces inside each part.
export function dotted(text) {
  return String(text)
    .split(" · ")
    .map((part) => part.replaceAll(" ", "\u00a0"))
    .join("\u00a0· ");
}
