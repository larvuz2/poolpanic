// URL switches that take one suspect out of the game at a time, for isolating a crash on a device (see the README).
// The crash hunt (bisect.mjs) supplies the same switches itself, one test at a time. Pure: no DOM, no globals.
//
//   nosound      the audio never starts            noparticles  no splashes, sparkles, bursts or confetti
//   dpr=N        cap the pixel ratio at N          nohands      no first-person hands layer (Coach Cam)
//   noshadow     no shadow maps                    nohall       the indoor hall and roof stay hidden
//   nolights     no point or spot lights           nopoints     no glow points (lamp halos, dust, fireflies)
//   nopost       no picture pipeline: straight to the canvas (scene/picture.mjs)
//   noao, noglow, nocopy   the pipeline without its contact shadows, its glow, or the copy of the scene the water reads: what each
//                costs is measured with them (tools/perf, 26 December 2026)
//   cheaper ways, to be measured on a real card before they become the levels' own (scene/picture.mjs):
//   rt=r11       scene, copy and glow in R11F_G11F_B10F      aa=2 aa=4 aa=fxaa   the scene's samples, or FXAA instead
//   split        solid things resolved once, then water and see-through things; the water reads a half-size copy
//   glow=4       the glow from a quarter of the size, four levels      pcf=5   the sun's soft shadow from five reads
//   water=lite   one ripple layer and the web of light fewer          surf=lite  the deck's broad detail read dropped
//   lamps=8      at most eight of a venue's lamps light each pixel
//   trials, one thing out of the lit materials for one page (scene/trial.mjs): noenv, nonormal, nosurf, nodecals, nowet,
//   nolamps, noweb, noskin, noalpha; and pcf=1, the sun's shadow from one read
//   noaa         no antialiasing                   overview     the overview camera, whatever the setting
//   nomodels     the classic coach, swimmers, kid, Carl, fish and Karen: no character model is fetched or drawn (for this page
//                only: unlike ?coach=classic and ?swimmers=classic it is not remembered)
//   safe         all of the above off at once (except dpr and overview)
//   norender     the 3D scene is updated but never drawn      nosync   the 3D scene is neither updated nor drawn
//                (the last two split a crash into the graphics and the script; they are not part of `safe`)
//
// The crash hunt (bisect.mjs) hands its tests the same switches as plain words, and a number as `dpr=1`.
//
// The hands layer crashed an iPad's Safari (see the README), so Safari's engine leaves it off unless `hands` is
// given. The rest look inside it: handsnodepth (no depth clear before it), handsnoenv (no shared reflections),
// handsnotorch (no lights of its own), handsbasic (unlit colours), handsinline (drawn in the room's own pass).

export const SAFE = [
  "nosound",
  "noshadow",
  "noparticles",
  "nohands",
  "nohall",
  "nolights",
  "nopoints",
  "noaa",
  "nopost",
  "nomodels",
];
const PICTURE = ["noao", "noglow", "nocopy", "rt", "aa", "split", "glow", "pcf", "water", "surf", "lamps"];
// (one thing out of the lit materials at a time, to be measured: scene/trial.mjs)
const STRIP = ["noenv", "nonormal", "nosurf", "nodecals", "nowet", "nolamps", "noweb", "noskin", "noalpha"];
const HANDS = ["hands", "handsnodepth", "handsnoenv", "handsnotorch", "handsbasic", "handsinline"];
// Two that are not graphics, for the played hunt (bisect.mjs PLAY_PLAN): notags (no tags or bubbles over the people, which are
// page elements moved every frame) and nolog (the crash log saved every 5 s rather than every half second, and a playtest's log
// sent only when the shift is over).
const KNOWN = new Set([
  ...SAFE,
  ...HANDS,
  ...PICTURE,
  ...STRIP,
  "safe",
  "overview",
  "dpr",
  "norender",
  "nosync",
  "notags",
  "nolog",
]);

// Safari and every other browser that draws with Apple's WebKit (all browsers on an iPhone or iPad), which is
// where the hands layer crashed.
export function isWebKit(userAgent = "") {
  const ua = String(userAgent);
  return /AppleWebKit/.test(ua) && (!/Chrome|Chromium|Edg|Android/.test(ua) || /CriOS|FxiOS|EdgiOS/.test(ua));
}

export function readTuning(search = "", extra = []) {
  const query = new URLSearchParams(search),
    flags = new Set(),
    given = new Map(); // the numbers the hunt gave (`dpr=1`); the address wins over them
  for (const word of extra) {
    const [name, value] = String(word).split("=");
    flags.add(name);
    if (value !== undefined) given.set(name, value);
  }
  for (const key of query.keys()) flags.add(key);
  if (flags.has("safe")) for (const key of SAFE) flags.add(key);
  const raw = (name) => (query.has(name) ? query.get(name) : given.get(name));
  return {
    has: (name) => flags.has(name),
    // A word from the address (`aa=fxaa`), or "".
    text: (name) => raw(name) || "",
    // A number from the address (`dpr=1`) or the hunt, or the fallback when it is missing or not a number.
    number: (name, fallback) => {
      const value = raw(name),
        n = Number(value);
      return value !== undefined && value !== "" && Number.isFinite(n) && n > 0 ? n : fallback;
    },
    // The switches in force (not the other things an address may carry, like ?trial).
    list: () => [...flags].filter((name) => KNOWN.has(name)),
    // The same with their numbers (`dpr=1`), for the diary.
    describe: () =>
      [...flags]
        .filter((name) => KNOWN.has(name))
        .map((name) => (raw(name) !== undefined && raw(name) !== "" ? name + "=" + raw(name) : name)),
  };
}
