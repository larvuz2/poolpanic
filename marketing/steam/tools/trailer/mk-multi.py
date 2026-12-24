#!/usr/bin/python3 -I
"""mk-multi.py: makes film-multi.cjs from ../capture/film.cjs (several ranges of one record in one page, as JPEGs: --ranges "name:from-to,…"). Re-run when film.cjs changes."""
import os
here = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(here, "../capture/film.cjs")).read()
a = s.index("    } else {\n      nFrames = Math.round((T1 - T0) * FPS) + 1;")
b = s.index("    const drift = await p.evaluate(() => window.__rig.drift);")
new = '''    } else {
      // (film-multi: --ranges "name:from-to,name:from-to" ascending in the shift; a range whose folder is complete is skipped)
      const ranges = String(val("ranges", "")).split(",").filter(Boolean).map((r) => { const [name, ft] = r.split(":"); const [f, t] = ft.split("-").map(Number); return { name, f, t }; });
      nFrames = 0;
      const EXT = flag("png") ? ".png" : ".jpg";
      for (const r of ranges) {
        const n = Math.round((r.t - r.f) * FPS);
        const dir = path.join(out, r.name);
        fs.mkdirSync(dir, { recursive: true });
        if (fs.readdirSync(dir).filter((x) => x.endsWith(EXT)).length >= n) { log("skip", r.name); continue; }
        await shoot(r.f, r.t, (k) => path.join(dir, "f" + String(k).padStart(4, "0") + EXT), n);
        nFrames += n;
        { const sd = await p.evaluate(() => { const r = window.__standins || { n: 0, first: [] }; window.__standins = { n: 0, first: [] }; return r; });
          if (sd.n) { STAND += sd.n; console.error("STANDINS in " + r.name + ": " + sd.n + " frames, e.g. " + sd.first.join("; ")); fs.writeFileSync(path.join(dir, "standins.json"), JSON.stringify(sd)); } }
        const s0 = Math.round(r.f * 60), s1 = Math.round(r.t * 60);
        globalThis.__STAND = STAND;
        fs.writeFileSync(path.join(dir, "events.json"), JSON.stringify(run.events.filter(([tk]) => tk > s0 && tk <= s1).map(([tk, e]) => ({ t: +((tk - s0) / 60).toFixed(3), tick: tk, ...e }))));
      }
    }
'''
s = s[:a] + new + s[b:]
c = s.index("    if (!single) {\n      const ev = run.events")
d = s.index("    if (drift) process.exitCode = 3;")
s = s[:c] + s[d:]
s = s.replace("    if (drift) process.exitCode = 3;", "    if (drift) process.exitCode = 3;\n    if (globalThis.__STAND) process.exitCode = 4;", 1)
s = s.replace('"--hide-scrollbars"],', '"--hide-scrollbars", ...(process.env.FILM_ARGS ? process.env.FILM_ARGS.split(" ") : [])],', 1)
s = s.replace('        if (/\\.jpe?g$/.test(file)) await p.screenshot', '        if (process.env.FILM_CDP) { const r = await (window_cdp ||= await p.context().newCDPSession(p)).send("Page.captureScreenshot", { format: /\\.jpe?g$/.test(file) ? "jpeg" : "png", quality: 95, optimizeForSpeed: true, captureBeyondViewport: false }); fs.writeFileSync(file, Buffer.from(r.data, "base64")); }\n        else if (/\\.jpe?g$/.test(file)) await p.screenshot', 1)
s = s.replace("    const times = [];", "    let window_cdp = null;\n    const times = [];", 1)
s = s.replace("// film.cjs: films", '// film-multi.cjs (made by mk-multi.py from film.cjs; several ranges of one record in one page, as JPEGs: --ranges "name:from-to,…"): films', 1)
# (Playwright's evaluate arguments change the last digit of some numbers and turn undefined into null: the record goes in as a JSON string)
s = s.replace("async ([run, hold]) => {", "async ([runJson, hold]) => {\n        const run = JSON.parse(runJson);", 1)
s = s.replace("      [run, { edits, noSlowmo", "      [JSON.stringify(run), { edits, noSlowmo", 1)
# --cam / --cams / --stills: the director's camera (cam-page.js) over the recorded shift
s = s.replace("    const dtMs = 1000 / FPS;", """    await p.evaluate(fs.readFileSync(path.join(__dirname, "cam-page.js"), "utf8"));
    log("preload:", JSON.stringify(await p.evaluate(() => window.__preload)));
    const CAMS = val("cams") ? JSON.parse(fs.readFileSync(val("cams"), "utf8")) : {};
    if (val("cam")) await p.evaluate((c) => (window.__camSpec = c), JSON.parse(fs.readFileSync(val("cam"), "utf8")));
    const dtMs = 1000 / FPS;""", 1)
s = s.replace("        const n = Math.round((r.t - r.f) * FPS);\n        const dir = path.join(out, r.name);", "        const n = Math.round((r.t - r.f) * FPS);\n        const dir = path.join(out, r.name);\n        if (val('cams')) await p.evaluate((c) => (window.__camSpec = c), CAMS[r.name] || null);", 1)
s = s.replace("      nFrames = 0;\n      const EXT", """      nFrames = 0;
      let STAND = 0;
      if (val("stills")) {
        // --stills file.json: [{name, t, cam}] (record seconds, ascending t): one still each, with that camera, at the size of --size
        fs.mkdirSync(out, { recursive: true });
        for (const it of JSON.parse(fs.readFileSync(val("stills"), "utf8")).sort((x, y) => x.t - y.t)) {
          await p.evaluate((c) => (window.__camSpec = c), it.cam || null);
          await shoot(it.t, it.t, () => path.join(out, it.name + ".jpg"), 1);
        }
      }
      const EXT""", 1)
open(os.path.join(here, "film-multi.cjs"), "w").write(s)
