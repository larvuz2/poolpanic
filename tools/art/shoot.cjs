// The art pass's camera (docs/art/LOOK.md): the same shift, the same guests and the same places every time, so a picture taken today and one taken
// after a change can be laid side by side.
//
//   NODE_PATH=$(npm root -g) node tools/art/shoot.cjs --pools club,kids --views wide,eye,low,water --out /path/prefix
//
//   --dist DIR       the game to photograph (this repository's dist/)          --size 1600x900   --quality high (Settings > Graphics)
//   --pools          any of the fifteen, and lesson1, lesson2, lesson3: a new player's first shifts, whose pool is one lane wide, then two
//   --views          wide    the player's own camera over the pool             eye    the Coach Cam (hands and all), looking across the pool
//                    low     a low camera over the deck toward the pool        water  close over the water, swimmers in it
//                    guest   the nearest waiting guest, close                  coach  Coach Waters, close, from the front
//                    stations  every station, board and rack from its left and its right at eye height, on one sheet (what a thing that was
//                            placed, moved or taken out is looked at with; --size 800x450 is enough)
//                    walk    twenty from the deck at eye height, out at every wall and along every walk, on one sheet (what a pool is looked at with
//                            after any change to its room, its views or its light; --size 800x450 is enough)
//                    or a camera of your own:  name=x,y,z>x,y,z@fov  (metres; the pool's middle is 0,0,0; the player's camera looks from -x to +x… see `wide`)
//   --carry mop      what the coach holds (mop, lifering, chlorine, fins, medkit, relief, goggles, skimmer, fishnet, flashlight, treats…)
//   --look waters    which coach (waters, brooks, rivers, storm, fontaine, marsh)
//   --secs 24        how far into the shift (a test player sends the guests in)    --seed 7    --level medium
//   --hud            the page as the player sees it, HUD and tags too (only for wide and eye)
//   --query "&nopost"   more of the address      --js "code"   run in the page before the pictures (P = window.__pool, w = the world, s = the shift)
//
// Prints for each picture what it cost to draw: draw calls, triangles, textures, shapes, programs. Everything is drawn in software here: a picture is
// true to the shaders, its speed says nothing about a graphics card.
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
const A = process.argv.slice(2),
  flag = (n) => A.includes("--" + n),
  val = (n, d) => (A.indexOf("--" + n) >= 0 ? A[A.indexOf("--" + n) + 1] : d);
const REPO = path.resolve(__dirname, "../.."),
  DIST = path.resolve(val("dist", path.join(REPO, "dist"))),
  OUT = path.resolve(val("out", "shot")),
  POOLS = val("pools", "club").split(","),
  VIEWS = val("views", "wide,eye").split(/,(?=[a-z]+(?:$|[,=]))/),
  [W, H] = val("size", "1600x900").split("x").map(Number),
  SECS = Number(val("secs", 24)),
  SEED = Number(val("seed", 7));
const TYPES = {
  ".html": "text/html",
  ".mjs": "text/javascript",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".glb": "model/gltf-binary",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".ktx2": "image/ktx2",
  ".wasm": "application/wasm",
};
// (the test player's files, which live beside dist/, are served under /bot/ with their imports pointed at the page's own modules)
const BOT = path.dirname(DIST);
const server = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split("?")[0]);
  if (u.startsWith("/bot/")) {
    const f = path.join(fs.existsSync(path.join(BOT, "check-bot.mjs")) ? BOT : REPO, path.basename(u));
    if (u.endsWith("assert.mjs"))
      return r
        .writeHead(200, { "content-type": "text/javascript" })
        .end("const a=()=>{};export default new Proxy(a,{get:()=>()=>{}});");
    const text = fs
      .readFileSync(f, "utf8")
      .replace(/"node:assert\/strict"/g, '"/bot/assert.mjs"')
      .replace(/"\.\/dist\//g, '"/')
      .replace(/"\.\/check-/g, '"/bot/check-');
    return r.writeHead(200, { "content-type": "text/javascript" }).end(text);
  }
  const p = path.join(DIST, u.replace(/\/$/, "/index.html"));
  if (!p.startsWith(DIST) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) return r.writeHead(404).end();
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" });
  fs.createReadStream(p).pipe(r);
});
// (runs in the page) Many small pictures on one sheet. `stations`: the pool's things that a coach walks up to, each from two sides, eight to a row.
// `walk`: twenty from the deck at eye height, four to a row: out at every wall from the pool's edge (three places a side), then along each
// walk, both ways.
function sheetOf(kind) {
  const w = window.__pool.world,
    v = window.__pool.sim.venue,
    cam = w.camera,
    shots = []; // [name or "", from, to, fov, column, row]
  if (kind === "stations") {
    const places = [],
      add = (name, p) => Number.isFinite(p?.x) && Number.isFinite(p?.z) && places.push([name, p.x, p.z]);
    for (const group of [v.stations, v.fixtures, v.sanitation])
      for (const [k, p] of Object.entries(group || {}))
        if (Array.isArray(p)) p.forEach((q, i) => add(k + i, q));
        else add(k, p);
    (w.ringAt || v.ringMounts || []).forEach((p, i) => add("ring" + i, p || v.ringMounts[i]));
    places.forEach(([name, x, z], i) => {
      const far = Math.hypot(x, z) || 1;
      for (const side of [-1, 1]) {
        const a = Math.atan2(-z / far, -x / far) + side * 0.75,
          from = [x + Math.cos(a) * 3, 1.75, z + Math.sin(a) * 3];
        shots.push([side < 0 ? name : "", from, [x, 1, z], 48, i % 8, Math.floor(i / 8) * 2 + (side > 0)]);
      }
    });
  } else {
    const d = v.deck,
      p = v.pool || {},
      x0 = p.minX ?? -8,
      x1 = p.maxX ?? 8,
      z0 = p.minZ ?? -10,
      z1 = p.maxZ ?? 10,
      Y = 1.62,
      along = (a, b, t) => a + (b - a) * t,
      add = (name, a, b, fov) =>
        shots.push([name, a, b, fov, shots.length % 4, Math.floor(shots.length / 4)]);
    for (const t of [0.12, 0.5, 0.88]) {
      const x = along(d.minX, d.maxX, t),
        z = along(d.minZ, d.maxZ, t);
      add("out, near side", [x0 + 0.6, Y, z], [d.minX - 1, Y, z], 72);
      add("out, far side", [x1 - 0.6, Y, z], [d.maxX + 1, Y, z], 72);
      add("out, left end", [x, Y, z0 + 0.6], [x, Y, d.minZ - 1], 72);
      add("out, right end", [x, Y, z1 - 0.6], [x, Y, d.maxZ + 1], 72);
    }
    for (const [side, x] of [
      ["near", (d.minX + x0) / 2],
      ["far", (x1 + d.maxX) / 2],
    ]) {
      add(side + " walk, to the right", [x, Y, d.minZ + 1], [x, Y - 0.25, d.maxZ], 66);
      add(side + " walk, to the left", [x, Y, d.maxZ - 1], [x, Y - 0.25, d.minZ], 66);
    }
    for (const [side, z] of [
      ["left", (d.minZ + z0) / 2],
      ["right", (z1 + d.maxZ) / 2],
    ]) {
      add(side + " walk, away", [d.minX + 1, Y, z], [d.maxX, Y - 0.25, z], 66);
      add(side + " walk, back", [d.maxX - 1, Y, z], [d.minX, Y - 0.25, z], 66);
    }
  }
  const [CW, CH] = kind === "stations" ? [320, 240] : [640, 360],
    sheet = document.createElement("canvas"),
    ctx = sheet.getContext("2d");
  sheet.width = CW * (1 + Math.max(...shots.map((s) => s[4])));
  sheet.height = CH * (1 + Math.max(...shots.map((s) => +s[5])));
  ctx.font = "13px sans-serif";
  const keep = { p: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov, near: cam.near };
  w.coachGroups?.forEach((g) => g && (g.visible = false));
  window.__draw = true;
  try {
    for (const [name, from, to, fov, column, row] of shots) {
      cam.position.set(...from);
      cam.fov = fov;
      cam.near = 0.05;
      cam.lookAt(...to);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
      w.sky?.dome.position.copy(cam.position);
      if (w.picture?.shadows) w.picture.shadows.key = null;
      w.render();
      const c = w.renderer.domElement,
        cw = Math.min(c.width, (c.height * CW) / CH);
      ctx.drawImage(c, (c.width - cw) / 2, 0, cw, c.height, column * CW, row * CH, CW - 2, CH - 2);
      ctx.fillStyle = "#fd3";
      ctx.fillText(name, column * CW + 6, row * CH + 16);
    }
  } finally {
    window.__draw = false;
    cam.position.copy(keep.p);
    cam.quaternion.copy(keep.q);
    Object.assign(cam, { fov: keep.fov, near: keep.near });
    cam.updateProjectionMatrix();
    w.coachGroups?.forEach((g) => g && (g.visible = true));
  }
  return sheet.toDataURL("image/jpeg", 0.88);
}

(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const b = await chromium.launch({
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
    ],
  });
  const page = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
  page.on("console", (m) => {
    if (m.type() === "error" || /THREE\.WebGL(Program|Renderer)|shader/i.test(m.text()))
      if (!/GPU stall|404/.test(m.text())) console.log("CONSOLE", m.type(), m.text().slice(0, 1500));
  });
  await page.addInitScript(
    ([seed, quality]) => {
      // nothing is drawn until a picture is wanted (software drawing is slow; the shaders still compile, the pictures still load)
      const G = WebGL2RenderingContext.prototype;
      window.__draw = false;
      for (const n of [
        "drawElements",
        "drawArrays",
        "drawElementsInstanced",
        "drawArraysInstanced",
        "drawRangeElements",
      ]) {
        const f = G[n];
        G[n] = function () {
          return window.__draw ? f.apply(this, arguments) : undefined;
        };
      }
      // the same dice every time
      let a = seed >>> 0;
      window.__reseed = () => (a = seed >>> 0);
      Math.random = () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      localStorage.setItem("pool-panic.settings.v1", JSON.stringify({ intros: false, quality }));
    },
    [SEED, val("quality", "high")],
  );
  await page.goto(`http://127.0.0.1:${server.address().port}/?debug&dev=1&nocine${val("query", "")}`);
  await page.waitForFunction(() => window.__pool && document.getElementById("loading").hidden, null, {
    timeout: 240000,
  });
  await page.waitForFunction(() => !document.getElementById("wk-go")?.classList.contains("loading"), null, {
    timeout: 240000,
    polling: 300,
  });
  // (the shift's clock moves only when this script says so: the same tick, the same guests, every time)
  await page.evaluate(async () => {
    const { PoolSimulation } = await import("/sim.mjs");
    const real = PoolSimulation.prototype.tick;
    window.__go = false;
    PoolSimulation.prototype.tick = function (dt) {
      return window.__go ? real.call(this, dt) : undefined;
    };
  });
  for (const pool of POOLS) {
    const t0 = Date.now();
    await page.evaluate(
      async ([p, level]) => {
        const { freePlayShift, guidedShift } = await import("/week.mjs");
        window.__reseed();
        const now = Date.now,
          lesson = /^lesson([123])$/.exec(p);
        Date.now = () => 1766600000000;
        try {
          if (lesson) window.__pool.startShift(guidedShift(freePlayShift("club", "easy", 7), +lesson[1]));
          else window.__pool.startFree(p, level);
        } finally {
          Date.now = now;
        }
      },
      [pool, val("level", "medium")],
    );
    await page.waitForFunction(() => ["countdown", "playing"].includes(window.__pool.mode), null, {
      timeout: 240000,
      polling: 200,
    });
    // (another coach than Coach Waters: a single player never has one, so the body and the arms are asked for here)
    if (val("look", ""))
      await page.evaluate(
        async (look) => {
          const { coachInfo } = await import("/crew.mjs"),
            { loadCrewModel } = await import("/scene/coach-model.mjs"),
            { loadArms } = await import("/scene/arms.mjs");
          await Promise.all([loadCrewModel(look, coachInfo(look).model), loadArms(look)]);
          window.__pool.sim.coach.look = look;
        },
        val("look", ""),
      );
    await page.waitForTimeout(2500); // (the venue's model and pictures)
    await page.evaluate(
      async ([secs, carry, js]) => {
        const P = window.__pool,
          s = P.sim,
          w = P.world;
        const { CoachBot } = await import("/bot/check-bot.mjs");
        const bot = new CoachBot(1, 1, {});
        bot.s = s;
        bot.helper = false;
        let n = 0;
        const send = () => {
          if (n++ % 24 === 0)
            try {
              bot.manage();
            } catch {}
          if (s.contamination > 6) s.contamination = 6;
        };
        window.__go = true;
        P.step(3 + Math.max(0, secs - 1), send); // (three seconds of countdown first)
        if (carry) s.coach.carry = carry;
        if (js) await new Function("P", "w", "s", "return (async () => {" + js + "})()")(P, w, s);
        P.step(1, send);
        window.__go = false;
      },
      [SECS, val("carry", ""), val("js", "")],
    );
    await page.waitForTimeout(1200); // (the views' springs, splashes and fades catch up)
    if (!flag("hud") && !(await page.evaluate(() => window.__nohud)))
      await page.evaluate(() => {
        window.__nohud = true;
        const st = document.createElement("style");
        st.textContent = "body *{visibility:hidden!important}canvas{visibility:visible!important}";
        document.head.append(st);
      });
    // The room's light and reflections are made while nothing is drawn (above), so they are made again here, as the game has them.
    await page.evaluate(() => {
      const w = window.__pool.world;
      window.__draw = true;
      try {
        w.buildEnvironment();
        w.probedVersion = 0;
        w.captureRoom?.();
        w.lit = null; // (no late recapture: the game would make it while this tool is drawing nothing, and keep a blank one)
      } finally {
        window.__draw = false;
      }
    });
    // (a picture a --js snippet made for itself: window.__dump = () => dataURL, taken after the room is made)
    const dump = await page.evaluate(() => {
      window.__draw = true;
      try {
        return window.__dump?.() || null;
      } finally {
        window.__draw = false;
      }
    });
    if (dump) fs.writeFileSync(`${OUT}-${pool}-dump.png`, Buffer.from(dump.split(",")[1], "base64"));
    // The near wall, the ceiling and the sky, which the player's camera leaves out, are up for a camera that stands inside the room (as for the
    // Coach Cam), and a moment for the sky to come up.
    let up = false;
    const room = async (on) => {
      if (on === up) return;
      up = on;
      await page.evaluate((on) => {
        const w = window.__pool.world;
        w.hall?.setCoach(on);
        w.sky?.setVisible(on && w.venue.id !== "onsen"); // (the springs have their own painted sky)
      }, on);
      if (on) await page.waitForTimeout(800);
    };
    const inRoom = (from) =>
      page.evaluate(([x, y, z]) => {
        const d = window.__pool.sim.venue.deck;
        return y < 4.2 && x > d.minX && x < d.maxX && z > d.minZ && z < d.maxZ;
      }, from);
    for (const view of VIEWS) {
      const [name, custom] = view.split("=");
      const many = name === "stations" || name === "walk";
      await room(many || (!!custom && (await inRoom(custom.split(">")[0].split(",").map(Number)))));
      if (many) {
        const sheet = await page.evaluate(sheetOf, name);
        fs.writeFileSync(`${OUT}-${pool}-${name}.jpg`, Buffer.from(sheet.split(",")[1], "base64"));
        console.log(`${OUT}-${pool}-${name}.jpg`);
        continue;
      }
      if (name === "eye")
        await page.evaluate(() => {
          const P = window.__pool,
            w = P.world,
            c = P.sim.coach;
          P.coachCam(true);
          w.coachCam.yaw = Math.atan2(-c.x * 0.6, -c.z || 1);
          w.coachCam.pitch = -0.16;
        });
      if (name === "eye") await page.waitForTimeout(1500);
      const got = await page.evaluate(
        ([name, custom]) => {
          const P = window.__pool,
            w = P.world,
            s = P.sim,
            cam = w.camera,
            c = s.coach;
          const keep = { p: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov, near: cam.near };
          const aim = (from, to, fov = 40) => {
            cam.position.set(...from);
            cam.fov = fov;
            cam.updateProjectionMatrix();
            cam.lookAt(...to);
            cam.updateMatrixWorld(true);
            w.sky?.dome.position.copy(cam.position); // (the sky goes with the eye, as in play: left behind, the far plane cuts a disc out of it)
          };
          const lens = { target: w.target.clone(), auto: w.autoZoom, goal: w.zoomGoal };
          if (name === "wide" && !custom) {
            // (the player's camera where it comes to rest for the coach's place, whatever the frames before it were)
            w.autoZoom = 1;
            for (let i = 0; i < 8; i++) w.followCoach(c, 10);
          } else if (custom) {
            const [, from, to, fov] = custom.match(/^([^>]+)>([^@]+)(?:@(.+))?$/);
            cam.near = 0.06; // (as close as the Coach Cam's: what stands by the lens is in the picture)
            aim(from.split(",").map(Number), to.split(",").map(Number), Number(fov || 40));
          } else if (name === "low") {
            const b = s.venue.pool || { minX: -8, maxX: 8, minZ: -6, maxZ: 6 };
            aim([(b.minX ?? -8) - 5.5, 2.3, (b.minZ ?? -6) - 3.5], [2, 0, 1.5], 50);
          } else if (name === "water") {
            const near = s.people
              .filter((p) => p.status === "swim")
              .sort((p, q) => p.x - q.x || p.z - q.z)[0];
            const t = near || { x: 0, z: 0 };
            aim([t.x - 4.2, 2.6, t.z - 2.6], [t.x, 0, t.z], 45);
          } else if (name === "guest") {
            const near = s.people.filter((p) => p.status === "queue")[0] || s.people[0] || c;
            aim([near.x + 1.5, 1.5, near.z + 2.1], [near.x, 0.85, near.z], 40);
          } else if (name === "coach") {
            const f = c.facing ?? 0;
            aim([c.x + Math.sin(f) * 2.4 + 0.5, 1.5, c.z + Math.cos(f) * 2.4], [c.x, 0.9, c.z], 40);
          }
          window.__draw = true;
          // (the kept shadows may have been made by a frame in which nothing was drawn: made again for this picture)
          if (w.picture?.shadows) w.picture.shadows.key = null;
          let url;
          try {
            for (let i = 0; i < 2; i++) w.render();
            url = w.renderer.domElement.toDataURL("image/png");
          } finally {
            window.__draw = false;
          }
          w.target.copy(lens.target);
          w.autoZoom = lens.auto;
          w.zoomGoal = lens.goal;
          cam.position.copy(keep.p);
          cam.quaternion.copy(keep.q);
          cam.fov = keep.fov;
          cam.near = keep.near;
          cam.updateProjectionMatrix();
          const i = w.renderer.info;
          return {
            url,
            cost: `${i.render.calls} calls, ${Math.round(i.render.triangles / 1000)}k triangles, ${i.memory.textures} textures, ${i.memory.geometries} shapes, ${i.programs.length} programs`,
          };
        },
        [name, custom],
      );
      const file = `${OUT}-${pool}-${name}.png`;
      if (flag("hud") && (name === "wide" || name === "eye")) {
        await page.evaluate(
          () =>
            new Promise((r) => {
              window.__draw = true;
              let n = 0;
              const f = () => (++n >= 3 ? r() : requestAnimationFrame(f));
              requestAnimationFrame(f);
            }),
        );
        await page.screenshot({ path: file, timeout: 120000 });
        await page.evaluate(() => (window.__draw = false));
      } else fs.writeFileSync(file, Buffer.from(got.url.split(",")[1], "base64"));
      if (name === "eye") await page.evaluate(() => window.__pool.coachCam(false));
      console.log(`${file}  ${got.cost}`);
    }
    console.log(`${pool}: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  await b.close();
  server.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
