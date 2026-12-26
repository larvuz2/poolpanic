// cam-page.js: runs in the game's page (film-multi.cjs injects it): a director's camera over the recorded shift.
// window.__camSpec = { hud: false, segs: [ { t0, t1, subject, a: {d,h,az,look,fov,side}, b: {…}, rel, ease } ] }   (t in record seconds)
//   subject  "coach" | "dog" | "<visitor kind>" (karen, kid …) | "person:<id>" | "name:<Name>" | "pt:x,z" | "a+b" (the middle of two)
//   a → b    the camera's start and end (linear, or smoothstep with ease:true): d metres from the subject, h metres high, az degrees (the direction
//            from the subject to the camera: 0 = the +z side, -90 = the -x side the game's own camera looks from; with rel:true it is added to
//            the way the subject faces, so 0 = in front of its face), look = height of the point looked at, fov = vertical degrees, side = metres the
//            camera slides to the right of its view.
//   room     true or false: the near wall, the ceiling and the sky up or not (left out: up when the camera stands inside the room)
// The camera is placed after the game's own sync and just before world.render (so the game's follow camera has already run), HUD hidden when hud is false.
(() => {
  const P = window.__pool, w = P.world, THREE_CAM = w.camera;
  const style = document.createElement("style");
  style.textContent = "body.__nohud * { visibility: hidden !important; } body.__nohud canvas { visibility: visible !important; }";
  document.head.appendChild(style);
  const ang = {}; // smoothed headings (rel:true)
  const ss = (u) => u * u * (3 - 2 * u);
  const lerp = (a, b, u) => a + (b - a) * u;
  function one(name) {
    const s = P.sim;
    if (name === "coach") return { x: s.coach.x, z: s.coach.z, y: s.coach.y || 0, angle: s.coach.angle || 0, k: "coach" };
    if (name.startsWith("person:")) { const p = s.people.find((q) => q.id === Number(name.slice(7))); return p && { x: p.x, z: p.z, y: p.y || 0, angle: p.angle || 0, k: name }; }
    if (name.startsWith("name:")) { const p = s.people.find((q) => q.name === name.slice(5)); return p && { x: p.x, z: p.z, y: p.y || 0, angle: p.angle || 0, k: name }; }
    if (name.startsWith("pt:")) { const [x, z] = name.slice(3).split(",").map(Number); return { x, z, y: 0, angle: 0, k: name }; }
    if (name === "fish" && s.fish && (s.fish.x || s.fish.z)) return { x: s.fish.x, z: s.fish.z, y: 0, angle: Math.atan2(s.fish.vx || 0, s.fish.vz || 0), k: name };
    if (name === "selected") { const p = s.people.find((q) => q.id === s.coach.selected); return p && { x: p.x, z: p.z, y: 0, angle: p.angle || 0, k: name }; }
    if (name === "queue") { const q = s.people.filter((p) => p.status === "queue"); return q.length ? { x: q.reduce((a, p) => a + p.x, 0) / q.length, z: q.reduce((a, p) => a + p.z, 0) / q.length, y: 0, angle: 0, k: name } : null; }
    if (name === "rescue" && s.rescue && Number.isFinite(s.rescue.x ?? s.rescue.person?.x)) { const r = s.rescue.person || s.rescue; return { x: r.x, z: r.z, y: 0, angle: r.angle || 0, k: name }; }
    if (name === "poo" && s.cleanup && Number.isFinite(s.cleanup.x)) return { x: s.cleanup.x, z: s.cleanup.z, y: 0, angle: 0, k: name };
    if (name === "shark" && s.shark) return { x: s.shark.x, z: s.shark.z, y: 0, angle: s.shark.angle || 0, k: name };
    const v = (s.visitors || []).find((q) => q.kind === name);
    return v && { x: v.x, z: v.z, y: 0, angle: v.angle || 0, k: name };
  }
  function subject(spec) {
    const parts = spec.split("+").map(one).filter(Boolean);
    if (!parts.length) return null;
    return { x: parts.reduce((a, c) => a + c.x, 0) / parts.length, z: parts.reduce((a, c) => a + c.z, 0) / parts.length, y: parts[0].y, angle: parts[0].angle, k: spec };
  }
  // ---- no stand-ins: every model a shot can show is fetched before the first frame, and every drawn frame is checked
  const mods = {};
  window.__standins = { n: 0, first: [] };
  window.__preload = (async () => {
    const imp = async (f) => { try { return await import("/scene/" + f); } catch (e) { console.error("preload", f, e); return null; } };
    const [sm, fm, dm, km, om, pm, mm] = await Promise.all(["swimmer-models.mjs", "fish-model.mjs", "dog-model.mjs", "karen-view.mjs", "onsen-view.mjs", "prop-models.mjs", "macaws.mjs"].map(imp));
    Object.assign(mods, { sm, fm, dm, km });
    const jobs = [];
    if (sm) for (const f of sm.FIGURES) jobs.push(sm.loadFigure(f.id));
    if (fm) jobs.push(fm.loadFishModel());
    if (dm) jobs.push(dm.loadDog());
    if (km) jobs.push(km.loadKaren());
    if (om && om.loadMonkey) jobs.push(om.loadMonkey());
    if (mm) jobs.push(mm.loadMacaws());
    if (pm) for (const n of pm.CARRY_PROPS) jobs.push(pm.loadProp(n));
    await Promise.allSettled(jobs);
    return { figures: sm ? sm.FIGURES.map((f) => f.id + ":" + sm.figureReady(f.id)).join(" ") : "", fish: fm?.fishModelReady(), dog: !!dm?.dogReady() };
  })();
  function checkStandins() {
    const s = P.sim, bad = [], sm = mods.sm;
    if (!sm) return;
    for (const p of s.people) { const g = w.people.get(p.id); if (g && sm.wantsModel(p) && !g.userData.model) bad.push(`guest ${p.id} ${p.type} ${p.name || ""}`); }
    const vs = w.incidentView?.visitors;
    if (vs) for (const g of vs.values()) {
      const k = g.userData.visitorKind;
      if ((k === "carl" || k === "kid" || k === "influencer") && !g.userData.model) bad.push("visitor " + k);
      if (k === "dog" && !g.userData.dogModel) bad.push("dog");
    }
    if (s.fish && s.fish.stage && s.fish.stage !== "prevented" && !mods.fm?.fishModelReady()) bad.push("fish");
    if (bad.length) { window.__standins.n++; if (window.__standins.first.length < 4) window.__standins.first.push(bad[0] + " @" + (window.__rig.ticks / 60).toFixed(1)); }
  }
  let room = null; // (what the director last asked for: null, the game's own)
  const gameRoom = w.closeRoom?.bind(w);
  function apply() {
    w.hall?.setCoach(room);
    w.sky?.setVisible(room && w.venue.id !== "onsen"); // (the springs have their own painted sky round them)
  }
  // (the game puts the room back as its own view wants it, also in the middle of a render when it takes the room's reflections: ours holds)
  if (gameRoom) w.closeRoom = () => (room === null ? gameRoom() : apply());
  function roomUp(up) {
    if (up === null && room === null) return;
    room = up;
    w.closeRoom?.();
  }
  w.__directed = false;
  const orig = w.render.bind(w);
  // (the first frame the rig draws is the game's warm-up: everything made ahead for the incidents is drawn once, unseen by a player. Drawn twice,
  // so that the picture taken is the second, the clean one)
  let drawn = false;
  const draw = () => {
    if (!drawn) {
      drawn = true;
      orig();
    }
    return orig();
  };
  w.render = function () {
    const spec = window.__camSpec;
    try { checkStandins(); } catch (e) { console.error("standin check", e); }
    // clear water: an attentive player keeps the chlorine up, the bot does not: the dirt shows only when the shot is about it (spec.clear === false)
    try { const un = w.water.material.uniforms; if (!spec || spec.clear !== false) un.uDirty.value = Math.min(un.uDirty.value, 0.1); } catch {}
    document.body.classList.toggle("__nohud", !!spec && spec.hud === false);
    if (spec && spec.segs) {
      const T = window.__rig.ticks / 60;
      const seg = spec.segs.find((q) => T >= q.t0 - 1e-6 && T <= q.t1 + 1e-6) || (spec.hold !== false && (T < spec.segs[0].t0 ? spec.segs[0] : spec.segs[spec.segs.length - 1]));
      // the game's own intro cinematic (scene/intro-cinematic.mjs) as the camera: record seconds t0..t1 play cinematic seconds c0..c1
      if (seg && seg.cine) {
        if (!w.cinematic) w.startCinematic(P.sim, { hold: true });
        const u = Math.max(0, Math.min(1, (T - seg.t0) / Math.max(1e-6, seg.t1 - seg.t0)));
        w.cinematic.hold = true;
        const tot = w.cinematic.plan.total, cc = seg.cine.map((c) => (c < 0 ? tot + c : c));
        w.cinematic.t = lerp(cc[0], cc[1], u);
        w.updateCinematic(0);
        return draw();
      }
      if (w.cinematic) w.endCinematic();
      const f = seg && subject(seg.subject);
      if (seg && f) {
        let u = Math.max(0, Math.min(1, (T - seg.t0) / Math.max(1e-6, seg.t1 - seg.t0)));
        if (seg.ease) u = ss(u);
        const a = seg.a, b = seg.b || seg.a, g = (k) => lerp(a[k] ?? 0, b[k] ?? a[k] ?? 0, u);
        let az = g("az");
        if (seg.rel) {
          const k = seg.subject, cur = f.angle, prev = ang[k] ?? cur;
          const d = Math.atan2(Math.sin(cur - prev), Math.cos(cur - prev));
          ang[k] = prev + d * (seg.smooth ?? 0.25);
          az += (ang[k] * 180) / Math.PI;
        }
        const r = (az * Math.PI) / 180, d = g("d"), h = g("h"), look = g("look"), side = g("side");
        const cx = f.x + Math.sin(r) * d, cz = f.z + Math.cos(r) * d;
        // slide to the right of the view: perpendicular to the (camera → subject) direction
        const dx = f.x - cx, dz = f.z - cz, n = Math.hypot(dx, dz) || 1;
        const px = cx + (dz / n) * -side, pz = cz + (-dx / n) * -side;
        const cam = w.camera;
        cam.clearViewOffset && cam.clearViewOffset();
        cam.fov = g("fov") || 45;
        cam.near = 0.08;
        cam.far = Math.max(cam.far, 400);
        cam.position.set(px, (f.y || 0) + h, pz);
        cam.up.set(0, 1, 0);
        cam.lookAt(f.x, (f.y || 0) + look, f.z);
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld(true);
        // The near wall, the ceiling and the sky, which the player's camera must not have in its way, are up for a camera that stands inside the
        // room (as for the Coach Cam and the intro's low shots: PoolWorld.closeRoom), or the picture ends in a plain sky where a wall should be. A
        // camera above the walls or outside the near one looks in as the player's does. seg.room: true or false says otherwise.
        const deck = w.venue.deck,
          inside = w.venue.id !== "cruise" && cam.position.y < 4.2 && px > deck.minX && px < deck.maxX && pz > deck.minZ && pz < deck.maxZ;
        roomUp(seg.room ?? inside);
        return draw();
      }
    }
    roomUp(null);
    return draw();
  };
  window.__camReady = true;
})();
