// Makes the big cartoon hand that shows a first-time player where to click (2 January 2027, the creator: "at least the very first
// play, we have to actually show a hand… very graphic on where to click") with GPT Image 2.5 on fal, the same way as the HUD's
// stickers (stickers.mjs):
//
//   FAL_KEY=… node tools/hud/hand.mjs                 four tries, into tools/hud/raw/hand-1.png … (not committed)
//   node tools/hud/hand.mjs --use=2                   the second try made ready: trimmed, 320 px, WebP under 40 KB
//
// The ready picture is dist/assets/hud/hand.webp. Where its fingertip is, as a share of the picture's width and height, is
// printed and is TIP in dist/hand-view.mjs: change it there with the picture.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const run = promisify(execFile);
const ENDPOINT = "openai/gpt-image-2.5/flare/edit";
const HERE = new URL("./", import.meta.url).pathname;
const RAW = HERE + "raw/";
const OUT = new URL("../../dist/assets/hud/hand.webp", import.meta.url).pathname;
mkdirSync(RAW, { recursive: true });

const PROMPT =
  "Make ONE cartoon pointing hand as a game cursor, centred, on a fully transparent background. A chunky, toy-like 3D " +
  "cartoon glove in cream white, exactly like a big mouse-pointer hand: the index finger is stretched straight and points " +
  "diagonally to the UPPER LEFT (towards 10:30 on a clock, 45 degrees), the other three fingers curled into the palm, the " +
  "thumb relaxed. The wrist and a short chunky bright coral-red cuff with one cream stripe are at the LOWER RIGHT. " +
  "Smooth rounded clay shapes, soft shading, a thick very dark teal outline (#0b3944) round the whole silhouette and the " +
  "finger creases, a thin clean white rim outside the outline, a small glossy highlight, in the same finish as the reference " +
  "icons. The fingertip is the top-leftmost point of the whole picture. Readable at 100 pixels. " +
  "No arm beyond the cuff, no face, no text, no letters, no sparkles, no motion lines, no shadow on the ground, no background.";

const curl = async (args) =>
  (await run("curl", ["-sS", "--max-time", "180", ...args], { maxBuffer: 1 << 28 })).stdout;
const authed = () => [
  "-H",
  "Authorization: Key " + process.env.FAL_KEY,
  "-H",
  "Content-Type: application/json",
];
const dataUri = (file) => "data:image/jpeg;base64," + readFileSync(HERE + "ref/" + file).toString("base64");

async function make() {
  if (!process.env.FAL_KEY) throw new Error("FAL_KEY is not set");
  const body = RAW + "hand.json";
  writeFileSync(
    body,
    JSON.stringify({
      prompt: "The reference pictures are two of the game's own icons: match their finish. " + PROMPT,
      image_urls: [dataUri("style-coin.jpg"), dataUri("style-stopwatch.jpg")],
      image_size: "square_hd",
      background: "transparent",
      quality: "high",
      output_format: "png",
      num_images: 4,
    }),
  );
  const queued = JSON.parse(
    await curl(["-X", "POST", ...authed(), "--data-binary", "@" + body, `https://queue.fal.run/${ENDPOINT}`]),
  );
  if (!queued.status_url) throw new Error("not queued: " + JSON.stringify(queued).slice(0, 300));
  for (let i = 0; i < 200; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const s = JSON.parse(await curl([...authed(), queued.status_url]));
    if (s.status === "COMPLETED") break;
    if (s.status === "FAILED" || s.error) throw new Error(JSON.stringify(s).slice(0, 300));
  }
  const result = JSON.parse(await curl([...authed(), queued.response_url]));
  if (!result.images?.length) throw new Error("no picture: " + JSON.stringify(result).slice(0, 300));
  for (const [i, image] of result.images.entries()) {
    await curl(["-L", "-o", RAW + "hand-" + (i + 1) + ".png", image.url]);
    console.log("made", "tools/hud/raw/hand-" + (i + 1) + ".png");
  }
}

// Trimmed to what is drawn, on a square with the drawing against its top left, 320 px; the fingertip is the drawn point
// furthest up and to the left.
const READY = `
import sys
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGBA")
r, g, b, a = im.split()
a = a.point(lambda v: 0 if v < 28 else v)
im = Image.merge("RGBA", (r, g, b, a))
im = im.crop(a.getbbox())
side = max(im.size)
sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
sq.alpha_composite(im, (0, 0))
sq = sq.resize((320, 320), Image.LANCZOS)
sq.save(out, "WEBP", quality=88, method=6)
px = sq.split()[3].load()
solid = [(x + y, x, y) for y in range(320) for x in range(320) if px[x, y] > 200]
low = min(s[0] for s in solid)
tip = [s for s in solid if s[0] <= low + 6]
x = sum(s[1] for s in tip) / len(tip)
y = sum(s[2] for s in tip) / len(tip)
print("TIP", round((x + 3) / 320, 3), round((y + 3) / 320, 3))
`;
const use = process.argv.find((a) => a.startsWith("--use="))?.slice(6);
if (use) {
  const done = await run(process.env.PYTHON || "python3", ["-c", READY, RAW + "hand-" + use + ".png", OUT]);
  console.log(done.stdout.trim(), readFileSync(OUT).length, "bytes");
} else await make();
