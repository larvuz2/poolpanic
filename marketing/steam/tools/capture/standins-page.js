// standins-page.js: film.cjs runs it in the game's page BEFORE the shift is built. A model that is not here when the pool is
// built is played by the game's stand-in of balls and boxes (the right thing in play, never in a picture: the store's first
// snow monkey was made of balls). So every figure, animal and carried item is fetched first (window.__preload), and
// window.__checkStandins() counts into window.__standins any stand-in that is in the scene as a frame is drawn.
(() => {
  const P = window.__pool,
    mods = {};
  window.__standins = { n: 0, first: [] };
  window.__preload = (async () => {
    const imp = async (f) => { try { return await import("/scene/" + f); } catch (e) { console.error("preload", f, e); return null; } };
    const [sm, fm, dm, km, om, pm, mm] = await Promise.all(["swimmer-models.mjs", "fish-model.mjs", "dog-model.mjs", "karen-view.mjs", "onsen-view.mjs", "prop-models.mjs", "macaws.mjs"].map(imp));
    Object.assign(mods, { sm, fm });
    const jobs = [];
    if (sm) for (const f of sm.FIGURES) jobs.push(sm.loadFigure(f.id));
    if (fm) jobs.push(fm.loadFishModel());
    if (dm) jobs.push(dm.loadDog());
    if (km) jobs.push(km.loadKaren());
    if (om?.loadMonkey) jobs.push(om.loadMonkey());
    if (mm) jobs.push(mm.loadMacaws());
    if (pm) for (const n of pm.CARRY_PROPS) jobs.push(pm.loadProp(n));
    const done = await Promise.allSettled(jobs);
    return { loads: done.length, failed: done.filter((d) => d.status === "rejected").length };
  })();
  const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  window.__checkStandins = () => {
    const s = P.sim, w = P.world, bad = [], { sm, fm } = mods;
    if (sm) for (const p of s.people) { const g = w.people.get(p.id); if (g && sm.wantsModel(p) && !g.userData.model && shown(g)) bad.push(`guest ${p.id} ${p.type}`); }
    for (const g of w.incidentView?.visitors?.values() || []) {
      const k = g.userData.visitorKind;
      if ((k === "carl" || k === "kid" || k === "influencer") && !g.userData.model && shown(g)) bad.push("visitor " + k);
      if (k === "dog" && !g.userData.dogModel && shown(g)) bad.push("dog");
    }
    if (s.fish && s.fish.stage && s.fish.stage !== "prevented" && !fm?.fishModelReady()) bad.push("fish");
    // the snow monkeys: `stand` is the monkey of balls, shown until the model on the same group is ready
    w.scene.traverseVisible((o) => { const u = o.userData; if (u.stand && "model" in u && u.stand.visible && shown(o)) bad.push("monkey"); });
    // (and a stand-in baked into the venue's still geometry, scene.mjs batchStatic: the stand has then lost its meshes, and a ball monkey
    // stands frozen on the terrace whatever the groups show)
    w.scene.traverse((o) => { const u = o.userData; if (u.stand?.children && "model" in u && u.stand.children.length < 9 && !bad.includes("monkey (baked)")) bad.push("monkey (baked)"); });
    if (bad.length) { window.__standins.n++; if (window.__standins.first.length < 4) window.__standins.first.push(bad[0] + " @" + (window.__rig.ticks / 60).toFixed(1)); }
  };
})();
