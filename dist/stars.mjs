// Three stars, the ones earned lit and the rest dim (24 December 2026). An empty star used to be the character ☆: Windows takes it from another
// font, so thick that with the results' shadow a failed shift's three empty ones looked like three gold ones (seen in the Windows tests; a Mac and
// Linux draw a thin outline). Now every star is the same ★, and the ones not earned only have another colour (style.css `.star-off`).
// A string of HTML; `gap` goes between the stars. Pure, so a check can read it.
export function starRow(earned, { of = 3, gap = "" } = {}) {
  const n = Math.max(0, Math.min(of, Math.floor(Number(earned) || 0))),
    row = (k) => Array(k).fill("★").join(gap);
  return row(n) + (n && n < of ? gap : "") + (n < of ? `<em class="star-off">${row(of - n)}</em>` : "");
}
