// node studio.cjs job.json : the game's three.js in a studio of its own, for the store art that is not a stage in a venue
// (the achievement icons, the game's icon, the hero's cast on a background). One browser, one page load, many shots.
//   job = { size: [w, h], venue?: "club", libs: ["icons-lib.js"], items: [{ id, out, ...whatever the lib's show() reads }],
//           matte?: true, query?: "&nocine" }
// For every item the page's `window.__studio.show(item)` builds what is to be photographed and returns when it is ready;
// then the shot is taken. With `matte` the subject is photographed twice, on pure white and on pure black, and written as
// <out>.white.png and <out>.black.png; matte.py turns the pair into a transparent PNG (alpha = 1 - (white - black), exact
// for anything opaque or translucent over a flat colour, shadows included). Without it one picture on the studio's own
// background is written to <out>.
// Run it as: NODE_PATH=$(npm root -g) xvfb-less, headless; see store-assets/README in marketing/steam/README.md.
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const job = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const only = process.argv.slice(3);
(async () => {
  const [W, H] = job.size;
  const b = await chromium.launch({
    headless: true,
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
  });
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => (m.type() === "log" && m.text().startsWith("SHOT")) && console.log(m.text()));
  for (const [url, file] of Object.entries(job.routes || {}))
    await p.route("**" + url, (r) => r.fulfill({ path: file, contentType: "model/gltf-binary" }));
  // pictures of the game swapped for other files (the hero blanks the venue's sign atlas): { url-part: [file, content type] }
  for (const [url, [file, type]] of Object.entries(job.swap || {}))
    await p.route("**" + url, (r) => r.fulfill({ path: path.resolve(path.dirname(process.argv[2]), file), contentType: type }));
  await p.goto((process.env.POOL_URL || "http://localhost:8231") + "/?debug&dev=1&nocine" + (job.query || ""));
  await p.waitForFunction(() => document.getElementById("loading")?.hidden, null, { timeout: 900000 });
  await p.mouse.click(W / 2, H / 2);
  await p.waitForTimeout(1500);
  await p.evaluate(([v, l]) => window.__pool.startFree(v, l || "hard"), [job.venue || "club", job.level]);
  await p.waitForFunction(() => window.__pool.mode === "playing", null, { timeout: 900000 });
  await p.waitForTimeout(job.settle ?? 3000);
  const run = (code, arg) =>
    p.evaluate(
      ([code, arg]) => {
        const P = window.__pool, s = P.sim, w = P.world;
        const AF = Object.getPrototypeOf(async function () {}).constructor;
        return new AF("P", "s", "w", "arg", code)(P, s, w, arg);
      },
      [code, arg],
    );
  await run("s.__tick = s.tick; s.tick = () => {}; return true");
  await p.addStyleTag({ content: "body * { visibility: hidden !important; } canvas { visibility: visible !important; }" });
  for (const lib of job.libs || []) await run(fs.readFileSync(path.resolve(path.dirname(process.argv[2]), lib), "utf8"));
  console.log("canvas:", JSON.stringify(await run("const r = w.renderer; return [r.getPixelRatio(), r.getSize(new (await import('/assets/three.module.js')).Vector2()).toArray()]")));
  const wait = job.render ?? 1500;
  for (const item of job.items) {
    if (only.length && !only.includes(item.id)) continue;
    const t0 = Date.now();
    try {
      const info = await run("return await window.__studio.show(arg)", item);
      if (job.matte) {
        for (const c of ["white", "black"]) {
          await run("window.__studio.bg(arg)", c);
          await p.waitForTimeout(wait);
          await p.screenshot({ path: `${item.out}.${c}.png`, type: "png" });
        }
      } else {
        await run("window.__studio.bg(arg)", item.bg ?? null);
        await p.waitForTimeout(wait);
        const png = /\.png$/.test(item.out);
        await p.screenshot({ path: item.out, type: png ? "png" : "jpeg", quality: png ? undefined : 95 });
      }
      console.log("ok", item.id, ((Date.now() - t0) / 1000).toFixed(1) + "s", info ? JSON.stringify(info).slice(0, 1500) : "");
    } catch (e) {
      console.log("FAIL", item.id, String(e).slice(0, 300));
    }
  }
  console.log("errors", errs.slice(0, 3));
  await b.close();
})();
