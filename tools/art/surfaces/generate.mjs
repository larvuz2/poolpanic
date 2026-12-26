// The surface library's painted sources: one picture from the image model per material in prompts.json, saved in --out as NAME-1.png (raw, not
// in the repository; build.py turns them into the sets). Made again only for the names given.   node tools/art/surfaces/generate.mjs OUT [names…]
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
const [out, ...names] = process.argv.slice(2),
  P = JSON.parse(readFileSync(new URL("prompts.json", import.meta.url))),
  todo = names.length ? names : Object.keys(P).filter((k) => k !== "_style");
const fal = new URL("../fal.mjs", import.meta.url).pathname;
const one = (n) =>
  new Promise((done) => {
    const c = spawn(
      "node",
      [
        fal,
        "google/nano-banana-3",
        `${out}/${n}`,
        JSON.stringify({
          prompt: (n.startsWith("medal") || n.startsWith("d_") ? "" : P._style) + P[n],
          aspect_ratio: "1:1",
          resolution: "1K",
        }),
        "--tag",
        "surfaces",
      ],
      { stdio: "inherit" },
    );
    c.on("close", done);
  });
for (let i = 0; i < todo.length; i += 6) await Promise.all(todo.slice(i, i + 6).map(one));
