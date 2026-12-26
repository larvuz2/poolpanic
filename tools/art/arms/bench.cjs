// The arms alone, in a grid of pictures (bench.mjs):
//   NODE_PATH=$(npm root -g) node tools/art/arms/bench.cjs out.png cells.json [--cols 3] [--cell 640x360]
// cells.json: [{label, carry, look, coach:{…sim.coach fields}, speed, dash, air, react, after, frames, waves, cam, to, fov}]
const http = require("http"),
  fs = require("fs"),
  path = require("path");
const { chromium } = require("playwright");
const [out, file] = process.argv.slice(2),
  val = (n, d) => (process.argv.indexOf("--" + n) > 0 ? process.argv[process.argv.indexOf("--" + n) + 1] : d);
const [w, h] = val("cell", "640x360").split("x").map(Number);
const DIST = path.resolve(__dirname, "../../../dist");
const TYPES = {
  ".mjs": "text/javascript",
  ".js": "text/javascript",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".html": "text/html",
};
const server = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split("?")[0]);
  if (u === "/")
    return r
      .writeHead(200, { "content-type": "text/html" })
      .end('<!doctype html><body><script type="module" src="/bench/bench.mjs"></script></body>');
  const p = u.startsWith("/bench/") ? path.join(__dirname, path.basename(u)) : path.join(DIST, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) return r.writeHead(404).end();
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" });
  fs.createReadStream(p).pipe(r);
});
(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const b = await chromium.launch({
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
    ],
  });
  const page = await b.newPage();
  page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
  page.on("console", (m) => {
    if (/error|warn/.test(m.type()) && !/GPU stall|404/.test(m.text()))
      console.log("CONSOLE", m.text().slice(0, 1200));
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => window.benchReady, null, { timeout: 120000 });
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  const url = data.items
    ? await page.evaluate((k) => window.items(k), data.items)
    : await page.evaluate(
        ([cells, o]) => window.bench(cells, o),
        [data, { cols: Number(val("cols", 3)), w, h }],
      );
  fs.writeFileSync(out, Buffer.from(url.split(",")[1], "base64"));
  console.log("wrote", out);
  await b.close();
  server.close();
})();
