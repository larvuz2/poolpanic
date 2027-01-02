// The game's own little pictures for what guests want (2 January 2027): one sheet, dist/assets/hud/pictures.webp, 8 across and
// 6 down in cells of 96 pixels, used on the guests' tags, the chips by the clock, the markers and the selected guest's card, so
// a wish and the place that answers it show the same picture. Emoji look different on every computer and there is none for
// fins; they stand in only while the sheet has not loaded, or if it fails. The sheet is asked for when the page loads, never in
// a shift.

export const COLUMNS = 8,
  ROWS = 6;
// The cells, row by row from the first, each with its emoji.
const CELLS = `turtle 🐢,swimmer 🏊,bolt ⚡,splash 💦,dance 💃,hottub ♨️,trampoline 🤸,racer 🏁
fins 🦶,tube 🛟,drops 💧,goggles 🥽,drink 🍹,sunbed 🛏️,cabana 👑,massage 💆
highten 🙌,nervous 😰,tip 📣,cool 😎,cutting 😤,cold 🥶,queasy 🤢,selfie 📸
help 🆘,cramp 🦵,tummy 💩,wee 🚽,dizzy 💫,hurt 🤕,runner 🏃,monkey 🐒
karen 😡,dog 🐶,carl 💣,fishkid 🐟,leopard 🐆,calm 😌,bye 👋,redcard 🟥
mop 🧽,chlorine 🧪,skimmer 🥅,net 🎣,treats 🦴,torch 🔦,medkit 🩹,ring ⭕`;
export const PICTURES = Object.freeze(
  Object.fromEntries(
    CELLS.split(/[,\n]/).map((entry, cell) => {
      const [name, emoji] = entry.split(" ");
      return [name, Object.freeze({ cell, emoji })];
    }),
  ),
);
// What an incident module or a marker says in emoji, as a name. (Anything else stays the emoji it is.)
const BY_EMOJI = new Map(Object.entries(PICTURES).map(([name, p]) => [p.emoji, name]));
for (const [emoji, name] of [
  ["👁️", "drops"],
  ["🐾", "dog"],
  ["🥳", "highten"],
  ["😅", "runner"],
  ["😭", "fishkid"],
  ["🌊", "splash"],
  ["🤳", "selfie"],
  ["📱", "selfie"],
])
  BY_EMOJI.set(emoji, name);
export const pictureName = (icon) => BY_EMOJI.get(icon) || icon;

// What a coach can carry (coach.mjs `carry`), by picture; where the fins are tubes (the river, the waves) they show as one.
export const CARRY_PICTURES = Object.freeze({
  fins: "fins",
  goggles: "goggles",
  chlorine: "chlorine",
  relief: "drops",
  skimmer: "skimmer",
  lifering: "ring",
  mop: "mop",
  fishnet: "net",
  treats: "treats",
  flashlight: "torch",
  medkit: "medkit",
  tray: "drink",
});
export const carryPicture = (item, tubes = false) =>
  item === "fins" && tubes ? "tube" : CARRY_PICTURES[item] || null;

export const SHEET = "assets/hud/pictures.webp";
let ready = false;

function draw(el, name) {
  const p = PICTURES[name],
    sheet = ready && !!p;
  el.classList.toggle("pic", sheet);
  el.textContent = sheet ? "" : p ? p.emoji : name;
  el.style.backgroundPosition = sheet
    ? ((p.cell % COLUMNS) * 100) / (COLUMNS - 1) +
      "% " +
      (Math.floor(p.cell / COLUMNS) * 100) / (ROWS - 1) +
      "%"
    : "";
}
// Shows the picture `name` (or, for something with no picture, the text itself) in `el`, written only when it changes. The
// element is sized by its font, as an emoji is.
export function showPicture(el, name) {
  if (el._picture === name) return;
  el._picture = name;
  el.dataset.picture = name;
  draw(el, name);
}
// The same, as HTML for a card that is written whole.
export function pictureHTML(name) {
  const p = PICTURES[name];
  if (!p) return name;
  if (!ready) return p.emoji;
  const x = ((p.cell % COLUMNS) * 100) / (COLUMNS - 1),
    y = (Math.floor(p.cell / COLUMNS) * 100) / (ROWS - 1);
  return `<i class="pic" style="background-position:${x}% ${y}%"></i>`;
}
if (typeof Image === "function" && typeof document !== "undefined") {
  const sheet = new Image();
  sheet.onload = () => {
    ready = true;
    for (const el of document.querySelectorAll("[data-picture]")) draw(el, el.dataset.picture);
  };
  sheet.src = SHEET;
}
