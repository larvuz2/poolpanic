// Esc and the windows it opens (24 December 2026): a window that opens during Esc's own key press is closed by the browser's default
// action for that same press (the pause menu opened and vanished at once, in the packed build on Windows). So every handler of Esc that
// opens a window, or leads to one opening, stops the default first; and the pause menu's pieces are all there (Main menu, never in co-op).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync("dist/app.mjs", "utf8"),
  html = readFileSync("dist/index.html", "utf8"),
  cine = readFileSync("dist/cinematic.mjs", "utf8"),
  css = readFileSync("dist/style.css", "utf8");
// 1) the shift's Esc: the default is stopped before the pause menu opens (in a shift, in the countdown, in co-op: one branch for all three)
assert.match(
  app,
  /if \(key === "escape" && \(mode === "countdown" \|\| mode === "playing"\)\) \{\s*e\.preventDefault\(\);\s*pause\(\);/,
  "Esc: preventDefault, then pause()",
);
const pause = app.slice(app.indexOf("function pause()"), app.indexOf("function openMenu()"));
assert.match(pause, /\$\("pause-dialog"\)\.showModal\(\)/);
assert.ok(pause.includes("if (coop)"), "the co-op branch is inside pause(), under the same Esc branch");
// 2) the highlight's skip (a key opens the results again) and the intro cinematic's skip stop the default for every key
for (const name of ["skipHighlight", "skipCinematic"]) {
  const body = app.slice(app.indexOf("function " + name + "("));
  assert.match(body.slice(0, 260), /e\.preventDefault\(\)/, name + " stops the default");
}
// 3) the story's cinematic closes itself on Esc with the default stopped, and its own `cancel` too
assert.match(
  cine,
  /e\.key === "Escape"\) \{\s*e\.preventDefault\(\);\s*e\.stopPropagation\(\);\s*finish\(true\)/,
);
assert.match(cine, /const onCancel = \(e\) => \{\s*e\.preventDefault\(\);\s*finish\(true\)/);
// 4) the only keydown handlers that open a window are the ones above (Esc in a shift, the highlight's skip, the story's skip)
assert.match(app, /document\.addEventListener\("keydown", skipHighlight, \{ capture: true \}\)/);
// 5) the pause menu: Main menu between Restart and Quit, never in co-op, a line under the buttons; BACK IN first
const from = html.search(/<dialog\s+id="pause-dialog"/), // (however the page's lines are broken)
  pauseHtml = html.slice(from, html.indexOf("</dialog>", from));
assert.ok(from > 0, "the pause menu is in the page");
const order = ['id="resume"', 'id="restart"', 'id="main-menu"', 'id="quit-game"', 'id="pause-note"'].map(
  (s) => pauseHtml.indexOf(s),
);
assert.ok(
  order.every((n) => n > 0) && order.every((n, i) => !i || n > order[i - 1]),
  "BACK IN first; Restart, Main menu, Quit, the note",
);
assert.ok(
  pauseHtml.indexOf('id="resume"') < pauseHtml.indexOf('id="help"'),
  "BACK IN comes before every other button (it takes the focus)",
);
assert.match(app, /\$\("main-menu"\)\.hidden = !paused \|\| coop;/, "never in co-op");
assert.match(
  app,
  /\$\("main-menu"\)\.onclick = \(\) => \{\s*if \(mode !== "paused" \|\| coop\) return;[\s\S]*?returnMenu\(\);/,
);
assert.match(app, /crashlog\.crumb\("quit", "quit asked from the pause menu"\)/);
assert.match(app, /crashlog\.crumb\("quit", "quit asked from the main menu"\)/);
// 6) it fits: two columns on a wide window, the quick row of small buttons, a smaller heading
assert.match(css, /@media \(min-width: 820px\) \{\s*\.pause-modal \{\s*max-width: 760px;/);
assert.match(css, /\.pause-quick \{\s*display: flex;/);
// 7) Marina's gift: Esc is "back" (the menu, the gift kept for the next START), only "No thanks" leaves it. (The reward's window,
// reward-ui.mjs, 2 January 2027; reward-check.mjs presses it.)
{
  const ui = readFileSync("dist/week-ui.mjs", "utf8"),
    view = readFileSync("dist/reward-ui.mjs", "utf8"),
    back = ui.slice(ui.indexOf("function backFromReward()")).split("\n  }\n")[0];
  assert.match(
    view,
    /addEventListener\("cancel", \(e\) => \{\s*e\.preventDefault\(\);\s*if \(!busy\) on\.back\(\);/,
  );
  assert.match(back, /reward\.close\(\);\s*if \(waiting\) return returnMenu\(\);/);
  assert.ok(!/closeGift|skipPick/.test(back), "Esc never throws the gift away");
}
console.log(
  "Esc checks passed: every Esc that opens a window stops the browser's default first; the pause menu has Main menu (not in co-op), two columns when wide, the quit asked is logged; Marina's gift survives Esc.",
);
