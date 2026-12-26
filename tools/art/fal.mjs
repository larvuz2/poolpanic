// One generation on fal.ai, for the art pass (docs/art/LOOK.md): sends the job, waits for it, saves what comes back, and notes what it cost.
//
//   node tools/art/fal.mjs ENDPOINT OUT_PREFIX '{"prompt":"…"}' [--image a.png] [--image b.png] [--field image_urls] [--tag kids]
//
// Local pictures given with --image go in as data (into `image_urls`, or `image_url` for an endpoint that takes one: --field). FAL_KEY comes from the
// environment and is never printed. Every file in the answer is saved as OUT_PREFIX-1.png, -2.glb…; the job's line goes into the spending log
// ($ART_LOG, else art-spend.jsonl beside the output), which is what the art pass's budget is read from.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";

const [endpoint, out, json = "{}", ...rest] = process.argv.slice(2);
if (!endpoint || !out) throw new Error("fal.mjs ENDPOINT OUT_PREFIX JSON [--image file]…");
if (!process.env.FAL_KEY) throw new Error("no FAL_KEY in the environment");
const images = [];
let field = null,
  tag = "";
for (let i = 0; i < rest.length; i += 2) {
  if (rest[i] === "--image") images.push(rest[i + 1]);
  else if (rest[i] === "--field") field = rest[i + 1];
  else if (rest[i] === "--tag") tag = rest[i + 1];
}
const MIME = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };
const data = (f) =>
  /^https?:/.test(f)
    ? f
    : `data:${MIME[extname(f).toLowerCase()] || "application/octet-stream"};base64,${readFileSync(f).toString("base64")}`;
const input = JSON.parse(json);
if (images.length) {
  const name = field || (images.length > 1 || /edit/.test(endpoint) ? "image_urls" : "image_url");
  input[name] = /s$/.test(name) ? images.map(data) : data(images[0]);
}
const headers = { Authorization: "Key " + process.env.FAL_KEY, "Content-Type": "application/json" };
const ask = async (url, options = {}) => {
  for (let k = 0; ; k++) {
    try {
      const r = await fetch(url, { headers, ...options });
      const text = await r.text();
      if (r.ok) return { body: JSON.parse(text), headers: r.headers };
      if (r.status < 500 || k > 4) throw new Error(`${r.status} ${text.slice(0, 600)}`);
    } catch (e) {
      if (k > 4 || /^\d{3} /.test(e.message)) throw e;
    }
    await new Promise((done) => setTimeout(done, 2000 * (k + 1)));
  }
};
const started = Date.now(),
  job = (await ask("https://queue.fal.run/" + endpoint, { method: "POST", body: JSON.stringify(input) }))
    .body;
let status;
do {
  await new Promise((done) => setTimeout(done, 3000));
  status = (await ask(job.status_url)).body;
} while (status.status !== "COMPLETED" && Date.now() - started < 30 * 60 * 1000);
const { body: result, headers: got } = await ask(job.response_url);
mkdirSync(dirname(out), { recursive: true });
// (every file in the answer, wherever it is)
const files = [];
(function look(v, key) {
  if (!v || typeof v !== "object") return;
  if (typeof v.url === "string" && /^https?:/.test(v.url)) files.push({ url: v.url, key });
  for (const [k, w] of Object.entries(v)) look(w, k);
})(result, "");
const saved = [];
for (const [i, f] of files.entries()) {
  const r = await fetch(f.url),
    type = r.headers.get("content-type") || "",
    ext =
      extname(new URL(f.url).pathname) ||
      (/png/.test(type) ? ".png" : /jpe?g/.test(type) ? ".jpg" : /webp/.test(type) ? ".webp" : ".bin"),
    name = `${out}-${i + 1}${ext}`;
  writeFileSync(name, Buffer.from(await r.arrayBuffer()));
  saved.push(name);
  console.log("saved", name, f.key ? "(" + f.key + ")" : "");
}
const log = process.env.ART_LOG || join(dirname(out), "art-spend.jsonl");
appendFileSync(
  log,
  JSON.stringify({
    at: new Date().toISOString(),
    endpoint,
    tag,
    units: Number(got.get("x-fal-billable-units")) || null,
    seconds: Math.round((Date.now() - started) / 1000),
    files: saved.length,
    out,
  }) + "\n",
);
if (!saved.length) console.log(JSON.stringify(result).slice(0, 800));
