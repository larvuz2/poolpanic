// node render_many.cjs jobs.json   jobs: [{svg, out, width}]  (one browser for all of them; transparent PNGs)
const { chromium } = require("playwright");
const fs = require("fs");
(async () => {
  const jobs = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 800, height: 600 } });
  for (const j of jobs) {
    const svg = fs.readFileSync(j.svg, "utf8");
    const vb = svg
      .match(/viewBox="([^"]+)"/)[1]
      .split(/\s+/)
      .map(Number);
    const W = Math.round(j.width),
      H = Math.round((W * vb[3]) / vb[2]);
    await p.setViewportSize({ width: W, height: H });
    const body = svg.replace(/width="[^"]*" height="[^"]*"/, `width="${W}" height="${H}"`);
    await p.setContent(`<html><body style="margin:0;background:transparent">${body}</body></html>`);
    await p.screenshot({ path: j.out, omitBackground: true, clip: { x: 0, y: 0, width: W, height: H } });
  }
  await b.close();
})();
