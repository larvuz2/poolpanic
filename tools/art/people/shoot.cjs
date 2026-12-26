// Pictures of characters on the people pass's bench (bench.html), drawn by the game's own three.js and shading.
//
//   node tools/art/people/shoot.cjs OUT.png --spec spec.json       (window.bench's spec; a url is relative to the repository, /dist/… , or /abs/… for a file)
//   node tools/art/people/shoot.cjs OUT.png --turn a.glb [b.glb…]  (front, three quarters, side, back, face, hand for each file)
//   node tools/art/people/shoot.cjs OUT.png --clips Walk,Run a.glb [b.glb]   (six frames of each clip, one row per file and clip)
//   node tools/art/people/shoot.cjs OUT.png --concept a.glb        (the rest pose, front, even light: what a concept is painted from)
const http = require("http"),
  fs = require("fs"),
  path = require("path");
const { chromium } = (() => {
  for (const p of ["playwright", "/opt/node22/lib/node_modules/playwright"])
    try {
      return require(p);
    } catch {}
  throw new Error("no playwright");
})();
const REPO = path.resolve(__dirname, "../../..");
const TYPES = {
  ".html": "text/html",
  ".mjs": "text/javascript",
  ".js": "text/javascript",
  ".glb": "model/gltf-binary",
  ".png": "image/png",
  ".webp": "image/webp",
};
function specFor(args) {
  const [mode, ...rest] = args;
  const url = (f) => "/file" + path.resolve(f);
  if (mode === "--spec") return JSON.parse(fs.readFileSync(rest[0], "utf8"));
  if (mode === "--concept")
    return {
      width: 1024,
      height: 1024,
      plain: true,
      bg: "#c4c4c4",
      items: [{ url: url(rest[0]), cell: [0, 0, 1024, 1024], ortho: true, el: 0 }],
    };
  const items = [];
  if (mode === "--turn") {
    const cell = 360;
    rest.forEach((f, r) => {
      const views = [
        { az: 0 },
        { az: 40 },
        { az: 90 },
        { az: 180 },
        { az: 8, focus: "face" },
        { az: 25, el: 25, focus: "hand" },
      ];
      views.forEach((v, i) => items.push({ url: url(f), ...v, cell: [i * cell, r * 520, cell, 520] }));
    });
    return { width: cell * 6, height: 520 * rest.length, items };
  }
  if (mode === "--faces") {
    // (every face from the front, both three-quarters and below; a coach's also with the eyes wide, nearly shut and the brows up)
    const views = [{ az: 0 }, { az: 45 }, { az: -45 }, { az: 0, el: -28 }];
    let row = 0;
    for (const f of rest)
      for (const face of /coach/.test(f) ? ["neutral", "alarm", "struggle"] : [undefined]) {
        views.forEach((v, i) =>
          items.push({ url: url(f), ...v, focus: "face", face, cell: [i * 460, row * 500, 460, 500] }),
        );
        row++;
      }
    return { width: 1840, height: 500 * row, items };
  }
  if (mode === "--clips") {
    const clips = rest[0].split(","),
      files = rest.slice(1);
    let row = 0;
    for (const clip of clips)
      for (const f of files) {
        for (let i = 0; i < 6; i++)
          items.push({
            url: url(f),
            clip,
            t: i / 6,
            az: 40,
            el: 8,
            span: 2.3,
            ty: 0.9,
            cell: [i * 260, row * 300, 260, 300],
          });
        row++;
      }
    return { width: 1560, height: 300 * row, items };
  }
  throw new Error("shoot.cjs OUT.png --turn|--faces|--clips|--concept|--spec …");
}
(async () => {
  const [out, ...args] = process.argv.slice(2);
  const spec = specFor(args);
  const server = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split("?")[0]);
    const p = u.startsWith("/file/") ? u.slice(5) : path.join(REPO, u);
    if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) return r.writeHead(404).end();
    r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" });
    fs.createReadStream(p).pipe(r);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch({
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
    ],
  });
  const page = await browser.newPage();
  page.on("console", (m) => /error|warn/i.test(m.type()) && console.log("CONSOLE", m.type(), m.text()));
  page.on("pageerror", (e) => console.log("PAGE", e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/tools/art/people/bench.html`);
  await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
  const { png, info } = await page.evaluate((s) => window.bench(s), spec);
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, Buffer.from(png.split(",")[1], "base64"));
  if (process.env.INFO) console.log(JSON.stringify(info));
  await browser.close();
  server.close();
})();
