// Makes the pictures that say what each guest wants (2 January 2027, for the tags over the guests: the emoji look different on
// every computer, and there is none for fins) and packs them into one sheet, dist/assets/hud/pictures.webp:
// 8 columns by 6 rows of 96 px cells, in the order of ORDER below, each picture centred and about 84 px across.
//
//   FAL_KEY=… node tools/hud/pictures.mjs             the grids not made yet (GPT Image 2.5 on fal, into tools/hud/raw/), then the sheet
//   … --only=one,two                                  only these grids (keys of GRIDS), made again with --again
//   node tools/hud/pictures.mjs --process-only        only cut and pack, from what is in raw/
//
// All are drawn several to a picture, so that they look drawn by one hand, and cut apart. Those of the game's own incidents
// and characters are drawn from its stickers (a grid's fourth entry: the stickers shown to the model), closer and simpler: a
// head, not a figure (cut straight out of a sticker they were mud at 34 px). A grid named in WHOLE is one picture drawn alone
// (a redrawn one), which takes that name's place.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";

const run = promisify(execFile);
const ENDPOINT = "openai/gpt-image-2.5/flare/edit";
const HERE = new URL("./", import.meta.url).pathname;
const RAW = HERE + "raw/";
const OUT = new URL("../../dist/assets/hud/pictures.webp", import.meta.url).pathname;
mkdirSync(RAW, { recursive: true });

// prettier-ignore
export const ORDER = [
  "turtle", "swimmer", "bolt", "splash", "dance", "hottub", "trampoline", "racer",
  "fins", "tube", "drops", "goggles", "drink", "sunbed", "cabana", "massage",
  "highten", "nervous", "tip", "cool", "cutting", "cold", "queasy", "selfie",
  "help", "cramp", "tummy", "wee", "dizzy", "hurt", "runner", "monkey",
  "karen", "dog", "carl", "fishkid", "leopard", "calm", "bye", "redcard",
  "mop", "chlorine", "skimmer", "net", "treats", "torch", "medkit", "ring",
];

const STYLE =
  "Game interface icons in a chunky glossy toy-like cartoon style, exactly the finish of the reference icons: ONE bold " +
  "simple shape each, a very thick very dark navy outline, two or three flat glossy saturated colours, no thin lines, no " +
  "small details, readable when shown only 34 pixels wide. People's faces have NO MOUTH at all (these characters have no " +
  "mouths: big white eyes with black pupils and thick eyebrows do all the acting). No text, no letters, no numbers, no " +
  "white sticker border, no frames, no shadows, no background: fully transparent ground.";
const sheet = (columns, rows, list) =>
  `A sheet of ${list.length} separate icons laid out in a strict grid of ${columns} columns and ${rows} rows, read left ` +
  "to right then top to bottom, each icon centred in its own cell, all the same size, with a wide empty margin between " +
  "them so that nothing touches. " +
  list.map(([, what], i) => `${i + 1}: ${what}.`).join(" ");

// key: [columns, rows, [[name, what to draw]], the stickers shown as references]
export const GRIDS = {
  swim: [
    3,
    3,
    [
      ["turtle", "a green turtle seen from the side, big domed shell, cute eye"],
      [
        "swimmer",
        "a swimmer doing front crawl seen from the side: head in a red swim cap and goggles, one arm arched high over a " +
          "thick blue wave",
      ],
      ["bolt", "one fat bright yellow lightning bolt"],
      ["splash", "a big crown-shaped splash of blue water with three drops flying up"],
      ["dance", "a silver mirror ball hanging, with two big yellow four-point sparkles"],
      ["hottub", "a round wooden barrel hot tub full of water with three thick curls of steam"],
      ["racer", "a black and white chequered racing flag waving on a short thick pole, big squares"],
      [
        "tube",
        "a pink and white striped inflatable swim ring seen at an angle (pink and white only, no red)",
      ],
      ["drink", "a margarita cocktail glass with lime green drink, a slice of lime and a thick red straw"],
    ],
  ],
  things: [
    3,
    3,
    [
      [
        "fins",
        "a pair of blue and yellow rubber swimming fins (diving flippers) side by side: long wide flat blades fanning " +
          "out with ribs, a foot pocket opening at the top. They are equipment, NOT feet, no toes, no skin",
      ],
      [
        "drops",
        "a small white eye drop squeeze bottle with a blue cap, one big blue drop falling from its tip",
      ],
      ["goggles", "a pair of swimming goggles with two big blue lenses and a thick red strap"],
      ["sunbed", "a pool lounger seen from the side, reclined back rest, blue and white thick stripes"],
      ["cabana", "a little pool cabana tent with a pointed roof, orange and white thick stripes, open front"],
      [
        "highten",
        "two open cartoon hands slapping together in a high five, a yellow impact star between them",
      ],
      ["tip", "a shiny yellow sports whistle with three thick sound lines coming out of it"],
      ["redcard", "a hand holding up a plain red referee card"],
      ["bye", "one open cartoon hand waving, with two thick motion arcs beside it"],
    ],
  ],
  faces: [
    3,
    3,
    [
      [
        "nervous",
        "a round head of a person, eyes wide and worried, brows tilted up, one big blue sweat drop",
      ],
      ["cool", "a round head of a person wearing big black sunglasses, relaxed raised eyebrow"],
      [
        "cutting",
        "a round head of an angry person, whole face bright red, brows slammed down, two puffs of white steam",
      ],
      [
        "cold",
        "a round head of a shivering person, whole face ice blue, squeezed eyes, one big white snowflake",
      ],
      ["queasy", "a round head of a sick person, whole face bright green, half closed eyes, wobbly brows"],
      ["calm", "a round head of a happy relaxed person, eyes closed in two curved lines, rosy cheeks"],
      [
        "cramp",
        "one bent bare leg with its foot, seen from the side, with a big red jagged pain spark on the calf muscle",
      ],
      ["treats", "one big golden brown bone shaped dog biscuit"],
      ["ring", "a red and white life ring (lifebuoy), four thick bands, seen from the front"],
    ],
  ],
  gear: [
    3,
    2,
    [
      [
        "mop",
        "a string mop, diagonal, short thick wooden handle and a big fluffy head of thick white strands",
      ],
      [
        "chlorine",
        "a white plastic chlorine tub with a blue screw lid and a big blue water drop on its front",
      ],
      ["skimmer", "a pool skimmer: a large flat blue rectangular net frame on a short thick diagonal pole"],
      [
        "net",
        "a fishing net: a round orange hoop with a deep bag of thick mesh, on a short thick diagonal handle",
      ],
      ["torch", "a red flashlight switched on, diagonal, with a wide yellow beam"],
      ["medkit", "a white first aid case with a handle and a big red cross"],
    ],
  ],
  heads: [
    3,
    2,
    [
      [
        "karen",
        "only the big head of the woman in reference 3: blonde asymmetric bob, red sunglasses on top, angry brows",
      ],
      [
        "dog",
        "only the head of the dog in reference 4, facing us: long brown floppy ears, black nose, pink tongue",
      ],
      [
        "carl",
        "only the big head of the boy in reference 5: tall spiky dark brown curly hair, wide eyes, and under it a blue splash",
      ],
      [
        "fishkid",
        "only the head of the boy in reference 6 with his blue swim mask, and one orange fish beside his face",
      ],
      [
        "leopard",
        "only the big head of the man in reference 7: bald on top, dark hair at the sides, huge dark moustache, and a leopard print collar",
      ],
      [
        "monkey",
        "only the head of the snow monkey in reference 8: red face, fluffy grey fur, a folded white towel on top",
      ],
    ],
    ["karen", "dog", "carl", "fish", "leopard", "monkey"],
  ],
  states: [
    3,
    3,
    [
      [
        "trampoline",
        "a small blue trampoline, large and wide, with a tiny figure in blue shorts jumping high above it, arms up",
      ],
      [
        "massage",
        "two big hands pressing on a bare back lying on a white towel, seen from the side, nothing else",
      ],
      ["selfie", "one hand holding up a big pink phone with two camera lenses and a big white flash sparkle"],
      ["help", "only a head in a pink swim cap and one raised waving arm, above a thick blue wave"],
      [
        "tummy",
        "only a big sick face with bright green puffed cheeks and a green swim cap, eyes squeezed shut",
      ],
      ["wee", "a yellow rubber duck with side-glancing eyes sitting in a yellow puddle"],
      [
        "dizzy",
        "only a big head with purple spiral goggles and a pink swim cap, three big yellow stars circling above",
      ],
      [
        "hurt",
        "only a big head wrapped in a white bandage with a pink crossed plaster and one yellow star above",
      ],
      [
        "runner",
        "a round red and white NO RUNNING prohibition sign with a dark navy running figure, crossed out",
      ],
    ],
    ["trampoline", "massage", "influencer", "rescue", "tummy", "pee", "dizzy", "firstaid", "runner"],
  ],
};
// (one redrawn alone, simpler: name: what to draw; it takes the place of the grid's)
export const WHOLE = {
  runner:
    "a NO RUNNING sign: a big round white disc with a very thick red ring and one red diagonal slash, over one large, " +
    "simple dark navy running person that fills the disc. Nothing outside the circle, no drops, no speed lines",
  help:
    "a big red and white life ring seen at an angle with a swimmer in it: a large head in a pink swim cap with wide " +
    "worried eyes (no mouth) and both arms thrown straight up. Bold and simple, no water drops",
};

const curl = async (args) =>
  (await run("curl", ["-sS", "--max-time", "180", ...args], { maxBuffer: 1 << 28 })).stdout;
const authed = () => [
  "-H",
  "Authorization: Key " + process.env.FAL_KEY,
  "-H",
  "Content-Type: application/json",
];
const dataUri = (file) => "data:image/jpeg;base64," + readFileSync(HERE + "ref/" + file).toString("base64");

const sticker = (name) =>
  "data:image/webp;base64," +
  readFileSync(new URL(`../../dist/assets/hud/stickers/${name}.webp`, import.meta.url)).toString("base64");

async function make(key, prompt, wide, refs, again) {
  const raw = RAW + "pictures-" + key + ".png";
  if (!again && existsSync(raw)) return;
  const body = RAW + "pictures-" + key + ".json";
  writeFileSync(
    body,
    JSON.stringify({
      prompt:
        "The first two reference pictures are two of the game's own icons: match their finish. " +
        (refs.length
          ? "The others (numbered from 3) are the game's own stickers: keep its characters' faces and colours, without the " +
            "white sticker border. "
          : "") +
        prompt +
        " " +
        STYLE,
      image_urls: [dataUri("style-coin.jpg"), dataUri("style-stopwatch.jpg"), ...refs.map(sticker)],
      image_size: wide ? "landscape_4_3" : "square_hd",
      background: "transparent",
      quality: "high",
      output_format: "png",
      num_images: 1,
    }),
  );
  const queued = JSON.parse(
    await curl(["-X", "POST", ...authed(), "--data-binary", "@" + body, `https://queue.fal.run/${ENDPOINT}`]),
  );
  if (!queued.status_url) throw new Error(key + ": not queued: " + JSON.stringify(queued).slice(0, 300));
  for (let i = 0; i < 200; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const s = JSON.parse(await curl([...authed(), queued.status_url]));
    if (s.status === "COMPLETED") break;
    if (s.status === "FAILED" || s.error) throw new Error(key + ": " + JSON.stringify(s).slice(0, 300));
  }
  const result = JSON.parse(await curl([...authed(), queued.response_url]));
  const url = result.images?.[0]?.url;
  if (!url) throw new Error(key + ": no picture: " + JSON.stringify(result).slice(0, 300));
  await curl(["-L", "-o", raw, url]);
  console.log("made", key);
}

// Cuts and packs. A grid is cut by its drawn pieces (each goes to the cell its middle is in, so a drop or a spark stays with
// its picture); a sticker is cropped, its white edge taken off from outside and a navy line put round what is left.
const PACK = `
import json, sys
import numpy as np
from PIL import Image, ImageFilter
spec = json.load(open(sys.argv[1]))
CELL, FILL = 96, 84

def clean(im, cut=40):
    a = np.array(im.convert("RGBA"))
    a[..., 3][a[..., 3] < cut] = 0
    return a

# The drawn pieces of a mask, touching pixels together: numbered from 1 (runs of each line joined to those of the line above).
def label(mask):
    h, w = mask.shape
    parent = [0]
    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    runs, above = [], []
    for y in range(h):
        edges = np.flatnonzero(np.diff(np.concatenate(([0], mask[y].view(np.int8), [0]))))
        here = []
        for x0, x1 in zip(edges[::2], edges[1::2]):
            n = 0
            for a0, a1, k in above:
                if a0 <= x1 and x0 <= a1:
                    k = root(k)
                    if not n:
                        n = k
                    else:
                        parent[k] = n
            if not n:
                n = len(parent)
                parent.append(n)
            here.append((x0, x1, n))
            runs.append((y, x0, x1, n))
        above = here
    out = np.zeros((h, w), np.int32)
    for y, x0, x1, n in runs:
        out[y, x0:x1] = root(n)
    return out

def pieces(path, columns, rows):
    a = clean(Image.open(path))
    # (a sheet can come with a faint haze on its ground: only what is near something solid is kept)
    near = Image.fromarray(((a[..., 3] > 150) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))
    a[..., 3][np.array(near) == 0] = 0
    labels = label(a[..., 3] > 0)
    h, w = labels.shape
    ys, xs = np.nonzero(labels)
    ids = labels[ys, xs]
    count = np.bincount(ids)
    cx = np.bincount(ids, xs) / np.maximum(count, 1)
    cy = np.bincount(ids, ys) / np.maximum(count, 1)
    cell = (np.minimum(cy * rows // h, rows - 1) * columns + np.minimum(cx * columns // w, columns - 1)).astype(int)
    cell[count < 60] = -1
    cells = [(cell[labels] == k) & (labels > 0) for k in range(columns * rows)]
    out = []
    for m in cells:
        b = a.copy()
        b[..., 3][~m] = 0
        out.append(Image.fromarray(b))
    return out

made = {}
for g in spec["grids"]:
    for name, im in zip(g["names"], pieces(g["path"], g["columns"], g["rows"])):
        made[name] = im
for name, path in spec["whole"].items():
    made[name] = Image.fromarray(clean(Image.open(path)))
order = spec["order"]
sheet = Image.new("RGBA", (8 * CELL, 6 * CELL), (0, 0, 0, 0))
for i, name in enumerate(order):
    im = made[name]
    box = im.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()
    if not box:
        raise SystemExit("nothing drawn for " + name)
    im = im.crop(box)
    k = FILL / max(im.size)
    im = im.convert("RGBa").resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS).convert("RGBA")
    sheet.alpha_composite(im, ((i % 8) * CELL + (CELL - im.width) // 2, (i // 8) * CELL + (CELL - im.height) // 2))
for q in (90, 86, 80, 74, 68):
    sheet.save(spec["out"], "WEBP", quality=q, alpha_quality=80, method=6)
    import os
    if os.path.getsize(spec["out"]) < 150 * 1024:
        break
print("sheet", os.path.getsize(spec["out"]), "bytes, quality", q)
`;

async function pack() {
  const spec = RAW + "pictures.json";
  writeFileSync(
    spec,
    JSON.stringify({
      order: ORDER,
      out: OUT,
      grids: Object.entries(GRIDS).map(([key, [columns, rows, list]]) => ({
        path: RAW + "pictures-" + key + ".png",
        columns,
        rows,
        names: list.map(([name]) => name),
      })),
      whole: Object.fromEntries(Object.keys(WHOLE).map((n) => [n, RAW + "pictures-one-" + n + ".png"])),
    }),
  );
  const done = await run(process.env.PYTHON || "python3", ["-c", PACK, spec]);
  console.log(done.stdout.trim());
}

if (import.meta.url === new URL(process.argv[1], "file://").href) {
  const args = process.argv.slice(2),
    only = args
      .find((a) => a.startsWith("--only="))
      ?.slice(7)
      .split(","),
    again = args.includes("--again");
  if (!args.includes("--process-only")) {
    if (!process.env.FAL_KEY) throw new Error("FAL_KEY is not set");
    const jobs = [
      ...Object.entries(GRIDS).map(([key, [c, r, list, refs = []]]) => [key, sheet(c, r, list), c > r, refs]),
      ...Object.entries(WHOLE).map(([name, what]) => [
        "one-" + name,
        "One single icon: " + what + ".",
        false,
        [],
      ]),
    ].filter(([key]) => !only || only.includes(key));
    await Promise.all(jobs.map((job) => make(...job, again)));
  }
  await pack();
}
