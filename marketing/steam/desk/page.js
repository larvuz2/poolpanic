(function () {
  'use strict';
  var TEXTS = JSON.parse(document.getElementById('texts').textContent);
  var META = JSON.parse(document.getElementById('steps').textContent);
  var PH = META.ph, LABELS = META.labels;
  var STEP_IDS = META.steps.map(function (s) { return s.id; });
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ── local storage (always wrapped) ── */
  function lsGet(k, def) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var vals = lsGet('nrdesk.vals', {});
  var state = lsGet('nrdesk.state', null) || { ticks: {}, dates: {}, t: 0 };
  state.ticks = state.ticks || {}; state.dates = state.dates || {};

  /* ── placeholders ── */
  var PH_RE = new RegExp('\\b(' + PH.join('|') + ')\\b', 'g');
  function fill(raw) { return raw.replace(PH_RE, function (m) { return vals[m] || m; }); }
  function missing(raw) {
    var out = [], m, re = new RegExp(PH_RE.source, 'g');
    while ((m = re.exec(raw))) if (!vals[m[1]] && out.indexOf(m[1]) < 0) out.push(m[1]);
    return out;
  }
  function applyPh() {
    $$('.ph').forEach(function (el) {
      var k = el.getAttribute('data-ph'), v = vals[k];
      el.textContent = v || k;
      el.classList.toggle('filled', !!v); el.classList.toggle('empty', !v);
    });
  }
  $$('input[data-in]').forEach(function (inp) {
    var k = inp.getAttribute('data-in');
    inp.value = vals[k] || '';
    inp.addEventListener('input', function () {
      var v = inp.value.trim();
      if (v) vals[k] = v; else delete vals[k];
      lsSet('nrdesk.vals', vals);
      applyPh();
    });
  });
  applyPh();

  /* ── messages ── */
  function say(box, text, bad, link) {
    if (!box) return;
    clearTimeout(box._t);
    box.className = 'msg' + (bad ? ' bad' : '');
    box.textContent = text;
    if (link) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = link.text;
      b.addEventListener('click', link.fn);
      box.appendChild(document.createTextNode(' ')); box.appendChild(b);
    }
    box._t = setTimeout(function () { box.textContent = ''; box.className = 'msg'; }, bad ? 9000 : 2200);
  }
  function msgFor(el) { var a = el.closest('.act'); if (a) return $('.msg', a); var li = el.closest('li'); return li ? $('.msg', li) : null; }

  /* ── copy ── */
  function selectText(el) { try { var r = document.createRange(); r.selectNodeContents(el); var s = getSelection(); s.removeAllRanges(); s.addRange(r); } catch (e) {} }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy'); document.body.removeChild(ta); return ok;
    } catch (e) { return false; }
  }
  function writeClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function goInput(name) {
    var inp = $('#in-' + name); if (!inp) return;
    inp.scrollIntoView({ block: 'center' }); inp.focus();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button.copy'); if (!b) return;
    var id = b.getAttribute('data-copy'), raw = TEXTS[id]; if (raw == null) return;
    var box = msgFor(b), miss = missing(raw);
    if (miss.length) {
      var first = miss[0];
      say(box, 'Not copied. Fill in ' + miss.map(function (m) { return LABELS[m]; }).join(' and ') + ' first.', true, { text: 'Go to the box', fn: function () { goInput(first); } });
      return;
    }
    var text = fill(raw);
    writeClipboard(text).then(function (ok) {
      if (ok) {
        say(box, 'Copied', false);
        b.classList.add('copied'); if (!b.classList.contains('tag')) b.classList.add('ok');
        setTimeout(function () { b.classList.remove('ok'); b.classList.remove('copied'); }, 1600);
      } else {
        var src = $('[data-pre="' + id + '"]') || (b.closest('.val-line') && $('[data-valtext]', b.closest('.val-line')));
        if (src) selectText(src);
        say(box, 'Your browser blocked copying. The text is selected: press Ctrl+C or Cmd+C.', true);
      }
    });
  });

  /* ── downloads ── */
  var downloads = null;
  function offerSaves(on) {
    $$('.save, .save-all').forEach(function (b) { b.hidden = !on; });
    $$('.open-link').forEach(function (a) { a.hidden = on; });
    $$('.saveall').forEach(function (s) { s.hidden = !on; });
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function saveOne(p, name, tries) {
    tries = tries || 0;
    return fetch(p).then(function (r) { if (!r.ok) throw { code: 'missing' }; return r.blob(); })
      .then(function (blob) { return downloads.save({ filename: name, data: blob }); })
      .catch(function (err) {
        if (err && err.code === 'rate_limited' && tries < 4) return sleep(1500).then(function () { return saveOne(p, name, tries + 1); });
        throw err;
      });
  }
  function why(err) {
    var c = err && err.code;
    if (c === 'declined') return 'Not saved: you said no.';
    if (c === 'missing') return 'This file is not on the page yet.';
    if (c === 'host_unavailable' || c === 'unavailable') return 'This view cannot save files. Open the page in a browser.';
    return 'Not saved (' + (c || 'error') + ').';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button.save');
    if (b && downloads) {
      var box = msgFor(b); b.disabled = true; say(box, 'Saving…', false);
      saveOne(b.getAttribute('data-save'), b.getAttribute('data-name')).then(function () { say(box, 'Saved ' + b.getAttribute('data-name'), false); }, function (err) { say(box, why(err), true); }).then(function () { b.disabled = false; });
      return;
    }
    var a = e.target.closest('button.save-all');
    if (a && downloads) {
      var list = JSON.parse(a.getAttribute('data-all')), m = msgFor(a), prog = a.closest('.saveall').querySelector('.prog');
      a.disabled = true; prog.hidden = false; prog.max = list.length; prog.value = 0;
      var i = 0, saved = 0;
      (function next() {
        if (i >= list.length) { prog.hidden = true; a.disabled = false; say(m, 'Saved ' + saved + ' of ' + list.length, saved < list.length); return; }
        var it = list[i]; say(m, 'Saving ' + (i + 1) + ' of ' + list.length + ': ' + it.name, false);
        saveOne(it.path, it.name).then(function () { saved++; i++; prog.value = i; next(); }, function (err) {
          prog.hidden = true; a.disabled = false; say(m, why(err) + ' Stopped after ' + saved + ' of ' + list.length + '.', true);
        });
      })();
    }
  });
  if (window.claude && window.claude.use) {
    window.claude.use('downloads').then(function (d) { downloads = d; if (!d) offerSaves(false); }, function () { offerSaves(false); });
  } else offerSaves(false);

  /* ── ticks, counts, next ── */
  var ref = null, dbReady = false, saveTimer = 0;
  function touch() { state.t = Date.now(); lsSet('nrdesk.state', state); queueDb(); }
  function queueDb() {
    if (!ref || !dbReady) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { try { ref.set({ ticks: state.ticks, dates: state.dates, t: state.t }).catch(function () {}); } catch (e) {} }, 700);
  }
  function renderTicks() {
    $$('input.tick').forEach(function (c) { c.checked = !!state.ticks[c.getAttribute('data-key')]; });
    $$('.step').forEach(function (s) { s.classList.toggle('done', !!state.ticks[s.getAttribute('data-id')]); });
    var done = STEP_IDS.filter(function (id) { return state.ticks[id]; }).length;
    $('#done-n').textContent = done;
    $('#rope-all').style.width = (done / STEP_IDS.length * 100) + '%';
    META.parts.forEach(function (p) {
      var n = p.steps.filter(function (id) { return state.ticks[id]; }).length;
      var el = $('[data-count="' + p.id + '"]'); if (el && p.steps.length) el.textContent = n + ' of ' + p.steps.length + ' done';
      var ln = $('[data-ln="' + p.id + '"]'); if (ln) ln.textContent = n;
      var rp = $('[data-rope="' + p.id + '"]'); if (rp) rp.style.width = (p.steps.length ? n / p.steps.length * 100 : 0) + '%';
    });
    $$('[data-fail]').forEach(function (c) { c.classList.toggle('done', !!state.ticks[c.getAttribute('data-fail')]); });
    var next = META.steps.filter(function (s) { return !state.ticks[s.id]; })[0], a = $('#next');
    if (next) { a.textContent = next.id + '. ' + next.title; a.setAttribute('href', '#' + next.id); a.hidden = false; }
    else { a.textContent = 'Nothing. Every step is done.'; a.removeAttribute('href'); }
    $$('.fold').forEach(function (f) { var s = f.closest('.step'); f.setAttribute('aria-expanded', s.classList.contains('open') ? 'true' : 'false'); f.textContent = s.classList.contains('open') ? 'Fold step' : 'Show step'; });
  }
  document.addEventListener('change', function (e) {
    var c = e.target.closest('input.tick'); if (!c) return;
    var k = c.getAttribute('data-key');
    if (c.checked) state.ticks[k] = 1; else delete state.ticks[k];
    var s = c.closest('.step.step-tick, .step');
    if (c.classList.contains('step-tick')) { var st = c.closest('.step'); st.classList.remove('open'); }
    touch(); renderTicks();
  });
  document.addEventListener('click', function (e) {
    var f = e.target.closest('.fold'); if (!f) return;
    f.closest('.step').classList.toggle('open'); renderTicks();
  });

  /* ── jumps ── */
  var flashT;
  function jump(id, push) {
    var el = document.getElementById(id); if (!el) return false;
    if (el.classList.contains('done')) el.classList.add('open');
    renderTicks();
    el.scrollIntoView({ block: 'start' });
    try { el.focus({ preventScroll: true }); } catch (e) {}
    if (el.classList.contains('step')) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); clearTimeout(flashT); flashT = setTimeout(function () { el.classList.remove('flash'); }, 1700); }
    if (push) { try { history.replaceState(null, '', '#' + id); } catch (e) { try { location.hash = id; } catch (e2) {} } }
    return true;
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]'); if (!a) return;
    var id = a.getAttribute('href').slice(1); if (!id) return;
    if (jump(id, true)) e.preventDefault();
  });
  window.addEventListener('hashchange', function () { var id = location.hash.slice(1); if (id) jump(id, false); });

  /* ── dates ── */
  var DAY = 86400000;
  function parse(s) { if (!s) return null; var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; }
  function fmt(t) { return new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); }
  function fmtShort(t) { return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' }); }
  function renderClock() {
    var out = $('#clock-out'), fee = parse(state.dates.fee), soon = parse(state.dates.soon);
    if (fee == null && soon == null) { out.innerHTML = '<p class="cl-empty">Pick one or both dates. The earliest release day shows here.</p>'; return; }
    var rel = Math.max(fee != null ? fee + 21 * DAY : -Infinity, soon != null ? soon + 14 * DAY : -Infinity);
    var start = Math.min(fee != null ? fee : Infinity, soon != null ? soon : Infinity);
    var span = rel - start, pct = function (t) { return ((t - start) / span * 100).toFixed(2); };
    var h = '<p class="cl-res">' + (fee != null && soon != null ? 'Earliest release: ' : 'Earliest so far: ') + '<b>' + fmt(rel) + '</b></p>';
    h += '<div class="cl" style="--wk:' + (7 * DAY / span * 100).toFixed(3) + '%">';
    if (fee != null) h += '<div class="cl-lane"><span class="cl-lab">Fee paid ' + fmtShort(fee) + ', plus 21 days to ' + fmtShort(fee + 21 * DAY) + '</span><div class="cl-track"><i class="seg fee" style="left:' + pct(fee) + '%;width:' + (21 * DAY / span * 100).toFixed(2) + '%"></i></div></div>';
    if (soon != null) h += '<div class="cl-lane"><span class="cl-lab">Coming Soon ' + fmtShort(soon) + ', plus 14 days to ' + fmtShort(soon + 14 * DAY) + '</span><div class="cl-track"><i class="seg soon" style="left:' + pct(soon) + '%;width:' + (14 * DAY / span * 100).toFixed(2) + '%"></i></div></div>';
    var now = Date.now(), td = Date.UTC(new Date(now).getFullYear(), new Date(now).getMonth(), new Date(now).getDate());
    if (td > start && td < rel) h += '<i class="today" style="left:' + pct(td) + '%" title="Today"></i>';
    h += '<i class="relflag" style="left:100%" title="Earliest release"></i>';
    h += '<div class="cl-axis"><span style="left:0">' + fmtShort(start) + '</span><span class="r">' + fmtShort(rel) + '</span></div></div>';
    if (fee == null) h += '<p class="small muted">Add the fee day to see its 21 days.</p>';
    if (soon == null) h += '<p class="small muted">Add the Coming Soon day to see its 14 days.</p>';
    h += '<p class="small muted">Both reviews must also have passed.</p>';
    out.innerHTML = h;
  }
  $$('input[data-date]').forEach(function (inp) {
    inp.addEventListener('change', function () { var k = inp.getAttribute('data-date'); if (inp.value) state.dates[k] = inp.value; else delete state.dates[k]; touch(); renderClock(); });
  });
  function renderDates() { $$('input[data-date]').forEach(function (i) { i.value = state.dates[i.getAttribute('data-date')] || ''; }); renderClock(); }

  /* ── videos: only on screen, muted, still when motion is reduced ── */
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  $$('video.clip').forEach(function (v) {
    v.muted = true; v.loop = true; v.setAttribute('playsinline', '');
    if (reduce) v.controls = true;
  });
  function load(v) { if (!v.getAttribute('src')) v.src = v.getAttribute('data-src'); }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        var v = en.target;
        if (reduce) { return; }
        if (en.isIntersecting) { load(v); var p = v.play(); if (p && p.catch) p.catch(function () {}); } else if (v.getAttribute('src')) v.pause();
      });
    }, { threshold: 0.35 });
    $$('video.clip').forEach(function (v) { if (reduce) v.addEventListener('play', function () { load(v); }); io.observe(v); });
  }
  if (reduce) $$('video.clip').forEach(function (v) { v.addEventListener('click', function () { load(v); }); v.preload = 'none'; v.src = v.getAttribute('data-src'); v.preload = 'none'; });

  /* ── first paint ── */
  renderDates(); renderTicks();
  if (location.hash.length > 1) setTimeout(function () { jump(location.hash.slice(1), false); }, 50);

  /* ── the viewer's private database, when there is one ── */
  function mergeRemote(d) {
    if (!d) return;
    if ((d.t || 0) > (state.t || 0)) {
      state.ticks = d.ticks || {}; state.dates = d.dates || {}; state.t = d.t; lsSet('nrdesk.state', state);
      renderDates(); renderTicks();
    }
  }
  if (window.claude && window.claude.use) {
    Promise.all([window.claude.use('user'), window.claude.use('db')]).then(function (r) {
      var user = r[0], db = r[1]; if (!user || !db) return null;
      return user.id().then(function (id) {
        if (!id) return;
        ref = db.doc('data/users/' + id + '/desk');
        ref.onSnapshot(function (snap) {
          if (snap.metadata && snap.metadata.fromCache && !snap.exists) return;
          if (snap.exists) mergeRemote(snap.data());
          if (!dbReady) { dbReady = true; if (!snap.exists && state.t) queueDb(); else if (snap.exists && (state.t || 0) > (snap.data().t || 0)) queueDb(); }
        }, function () {});
      });
    }).catch(function () {});
  }
})();
