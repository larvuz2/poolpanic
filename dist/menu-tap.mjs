// The mouse on the main menu's stage (2 January 2027, scene/menu-play.mjs): a click or a tap on anything there gets its answer,
// and over a thing that answers the pointer is a hand (the class `menu-hand` on the page's body). Never through a button, the
// logo, the footer's words or an open window, and not while the doors open. The canvas's place on the page is asked for when
// it can have changed, never in a frame; a hover is worked out at most once a frame, and only when the pointer has moved.
import { HANDS } from "./scene/menu-play.mjs";

// What of the page keeps its own clicks.
const KEEPS =
  "button, a, input, select, textarea, label, dialog, img, .ts-brand, .ts-week, .ts-footer, [role=button]";

// `stage()` the menu's stage (or null), `active()` whether the menu is up and free to be played with, `calm()` Reduce motion,
// `audio` the game's PoolAudio.
export function installMenuTap({
  stage,
  canvas,
  active,
  calm,
  audio,
  page = document,
  frame = requestAnimationFrame,
}) {
  let box = null,
    asked = false,
    hand = false,
    x = 0,
    y = 0,
    over = false;
  const sound = (name, seconds) => audio.menuTap?.(name, seconds);
  const free = (e) =>
    active() && stage() && !e.target?.closest?.(KEEPS) && !page.querySelector("dialog[open]");
  // The pointer's place as the camera has it (-1 to 1, up is +).
  const place = (cx, cy) => {
    box ||= canvas().getBoundingClientRect();
    return [((cx - box.left) / box.width) * 2 - 1, 1 - ((cy - box.top) / box.height) * 2];
  };
  const show = (on) => {
    if (on === hand) return;
    hand = on;
    page.body.classList.toggle("menu-hand", on);
  };
  const look = () => {
    asked = false;
    if (!over || !active() || !stage()) return show(false);
    const [u, v] = place(x, y);
    show(HANDS.has(stage().hover(u, v)));
  };
  page.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    over = !!free(e);
    x = e.clientX;
    y = e.clientY;
    if (!over) show(false);
    else if (!asked) {
      asked = true;
      frame(look);
    }
  });
  page.addEventListener("pointerdown", (e) => {
    if (e.button || !free(e)) return show(false);
    const [u, v] = place(e.clientX, e.clientY);
    stage().tap(u, v, { calm: calm(), sound });
  });
  const moved = () => {
    box = null;
    show(false);
  };
  globalThis.addEventListener?.("resize", moved);
  page.addEventListener("fullscreenchange", moved);
}
