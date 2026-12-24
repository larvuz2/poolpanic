// node render.cjs <in.svg> <out.png> <width> [bg css colour]   (transparent unless a colour is given)
const { chromium } = require("playwright");
const fs = require("fs");
(async () => {
  const [, , inp, out, w, bg] = process.argv;
  const svg = fs.readFileSync(inp, "utf8");
  const vb = svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
  const W = Math.round(+w), H = Math.round((W * vb[3]) / vb[2]);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: W, height: H } });
  const body = svg.replace(/width="[^"]*" height="[^"]*"/, `width="${W}" height="${H}"`);
  await p.setContent(`<html><body style="margin:0;background:${bg || "transparent"}">${body}</body></html>`);
  await p.screenshot({ path: out, omitBackground: !bg, clip: { x: 0, y: 0, width: W, height: H } });
  await b.close();
})();
