#!/usr/bin/env node
// Builds the submission desk: desk/index.html + desk/files.json from the sources in marketing/steam.
//   node marketing/steam/desk/build.mjs
// Plain Node, no dependencies. Thumbnails (desk/thumbs) are made with ImageMagick and ffmpeg when missing or older than
// their source; if those tools are absent the thumbnails already on disk are used.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, '..'); // marketing/steam
const FONTS = path.resolve(SRC, '../../dist/assets/fonts');
const read = (p) => fs.readFileSync(path.join(SRC, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(SRC, p));
const SINGLE = 'store/final/single/';
const THUMBS = path.join(HERE, 'thumbs');
fs.mkdirSync(THUMBS, { recursive: true });

const warn = (m) => console.warn('WARN ' + m);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ───────────── files that get published (path as the page asks for it → source relative to marketing/steam) ───────────── */
const FILES = {};
const publish = (pub, src) => {
  if (!exists(src)) { warn('missing source ' + src); return pub; }
  FILES[pub] = src;
  return pub;
};

/* ───────────── thumbnails ───────────── */
const stale = (out, src) => !fs.existsSync(out) || fs.statSync(out).mtimeMs < fs.statSync(path.join(SRC, src)).mtimeMs;
function thumb(name, src, width) {
  const out = path.join(THUMBS, name);
  if (stale(out, src)) {
    try {
      execFileSync('convert', [path.join(SRC, src) + '[0]', '-resize', width + 'x>', '-quality', '78', out], { stdio: 'pipe' });
    } catch (e) { warn('no thumbnail for ' + src + ' (' + e.message.split('\n')[0] + ')'); }
  }
  return publish('thumbs/' + name, 'desk/thumbs/' + name);
}
function poster(name, clip) {
  const out = path.join(THUMBS, name);
  if (stale(out, clip)) {
    try {
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', '1', '-i', path.join(SRC, clip), '-frames:v', '1', '-vf', 'scale=640:-2', '-q:v', '5', out], { stdio: 'pipe' });
    } catch (e) { warn('no poster for ' + clip); }
  }
  return publish('thumbs/' + name, 'desk/thumbs/' + name);
}
const sizesCache = path.join(THUMBS, 'sizes.json');
let SIZES = {};
try { SIZES = JSON.parse(fs.readFileSync(sizesCache, 'utf8')); } catch {}
function imageSize(src) {
  try {
    const o = execFileSync('identify', ['-format', '%wx%h', path.join(SRC, src) + '[0]'], { stdio: 'pipe' }).toString().trim();
    SIZES[src] = o;
  } catch {}
  return SIZES[src] || '?';
}

/* ───────────── markdown pieces ───────────── */
const PH_NAMES = ['SUPPORT_EMAIL', 'DEVELOPER_NAME', 'APP_ID', 'DEPOT_ID', 'BETA_PASSWORD'];
const PH_LABEL = { SUPPORT_EMAIL: 'Support e-mail', DEVELOPER_NAME: 'Developer name', APP_ID: 'App id', DEPOT_ID: 'Depot id', BETA_PASSWORD: 'Beta password' };
const REF_RE = new RegExp('\\b(' + PH_NAMES.join('|') + ')\\b|\\bPart ([A-F])\\b|\\b([A-F]\\d{1,2}[a-z]?)\\b', 'g');
const phSpan = (n) => `<span class="ph" data-ph="${n}">${n}</span>`;
// a raw text (for a <pre>) with the placeholder words marked
const phRaw = (s) => esc(s).replace(new RegExp('\\b(' + PH_NAMES.join('|') + ')\\b', 'g'), (m) => phSpan(m));

let STEPSET = new Set();
function inline(md, self) {
  const stash = [];
  let s = md.replace(/`([^`]+)`/g, (_, c) => { stash.push(c); return '\u0000' + (stash.length - 1) + '\u0000'; });
  s = esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\u26A0/g, '<span class="warn" title="Dangerous step">\u26A0</span>');
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => '<code>' + esc(stash[+i]) + '</code>');
  let inCode = false;
  return s.split(/(<[^>]+>)/).map((seg) => {
    if (seg[0] === '<') { if (seg.startsWith('<code')) inCode = true; if (seg === '</code>') inCode = false; return seg; }
    return seg.replace(REF_RE, (m, ph, part, ref) => {
      if (ph) return phSpan(ph);
      if (inCode) return m;
      if (part) return `<a class="jump" href="#part-${part}">${m}</a>`;
      if (ref && ref !== self && STEPSET.has(ref)) return `<a class="jump" href="#${ref}">${ref}</a>`;
      return m;
    });
  }).join('');
}
const stripMd = (s) => s.replace(/`/g, '').replace(/\*\*/g, '');

// block markdown: paragraphs, bullets, nested numbered lists
function mdBlocks(lines, self) {
  const out = [];
  let para = [];
  let list = null; // {items:[{md, sub:[md]}]}
  const flushPara = () => { if (para.length) { out.push('<p>' + inline(para.join(' '), self) + '</p>'); para = []; } };
  const flushList = () => {
    if (!list) return;
    out.push('<ul>' + list.items.map((it) => '<li>' + inline(it.md, self) + (it.sub.length ? '<ol>' + it.sub.map((x) => '<li>' + inline(x, self) + '</li>').join('') + '</ol>' : '') + '</li>').join('') + '</ul>');
    list = null;
  };
  for (const raw of lines) {
    if (!raw.trim() || /^---+$/.test(raw.trim())) { flushPara(); flushList(); continue; }
    let m;
    if ((m = raw.match(/^(\s*)- (.*)$/)) && !m[1]) { flushPara(); list = list || { items: [] }; list.items.push({ md: m[2], sub: [] }); continue; }
    if ((m = raw.match(/^\s+\d+\. (.*)$/)) && list) { list.items[list.items.length - 1].sub.push(m[1]); continue; }
    if (list && /^\s+\S/.test(raw)) {
      const it = list.items[list.items.length - 1];
      if (it.sub.length) it.sub[it.sub.length - 1] += ' ' + raw.trim(); else it.md += ' ' + raw.trim();
      continue;
    }
    flushList();
    para.push(raw.trim());
  }
  flushPara(); flushList();
  return out.join('');
}

/* ───────────── SUBMIT.md ───────────── */
const submit = read('SUBMIT.md').split('\n');
const PARTS = [];
const FAILS = {};
let cur = null, intro = null, inTen = false, beforeStart = [];
let phase = 'top';
for (const line of submit) {
  let m;
  if ((m = line.match(/^## PART ([A-F]): (.*)$/))) { cur = { id: m[1], title: m[2], items: [] }; PARTS.push(cur); phase = 'part'; continue; }
  if (/^## The words only you/.test(line)) { phase = 'skip'; continue; }
  if (/^## The ten steps/.test(line)) { phase = 'ten'; cur = null; continue; }
  if (phase === 'top') { if (/^\*\*Before you start/.test(line)) phase = 'before'; continue; }
  if (phase === 'before') { if (/^## /.test(line)) phase = 'skip'; else beforeStart.push(line); continue; }
  if (phase === 'ten') {
    if ((m = line.match(/^\d+\. \*\*(.+?)\*\* (.*)$/))) for (const id of m[1].match(/[A-F]\d+[a-z]?/g) || []) FAILS[id] = m[2];
    continue;
  }
  if (phase !== 'part' || !cur) continue;
  if ((m = line.match(/^- \[ \] \*\*([A-F]\d+[a-z]?)\. (.*?)\*\*(.*)$/))) {
    cur.items.push({ type: 'step', id: m[1], titleMd: `**${m[1]}. ${m[2]}**`, restMd: m[3].trim(), md: line.slice(6) });
    continue;
  }
  const last = cur.items[cur.items.length - 1];
  if (last && last.type === 'md') last.lines.push(line); else cur.items.push({ type: 'md', lines: [line] });
}
const STEPS = PARTS.flatMap((p) => p.items.filter((i) => i.type === 'step').map((s) => ({ ...s, part: p.id })));
STEPSET = new Set(STEPS.map((s) => s.id));
for (const id of Object.keys(FAILS)) if (!STEPSET.has(id)) warn('failing-step list names unknown step ' + id);
if (read('SUBMIT.md').split('\n').filter((l) => /^\d+\. \*\*[A-F]\d+/.test(l)).length !== 10) warn('expected ten failing-step lines');
const placeholderHints = {};
{
  const t = read('SUBMIT.md').split('\n');
  for (const l of t) { const m = l.match(/^\| `([A-Z_]+)` \| (.*?) \| (.*?) \|$/); if (m && PH_NAMES.includes(m[1])) placeholderHints[m[1]] = m[2]; }
}

/* ───────────── the texts (the registry that Copy reads from) ───────────── */
const TEXTS = {};
let nText = 0;
const reg = (raw, id) => { id = id || 't' + ++nText; TEXTS[id] = raw; return id; };
const btn = (label, id, cls = '', aria) =>
  `<span class="act"><button type="button" class="btn copy ${cls}" data-copy="${id}"${aria ? ` aria-label="${esc(aria)}"` : ''}>${esc(label)}</button><span class="msg" role="status"></span></span>`;

function pasteBlock({ title, raw, label, id, meta = '', cls = '' }) {
  id = reg(raw, id);
  return `<div class="paste ${cls}"><div class="paste-head"><h4>${esc(title)}</h4>${meta}${btn(label, id)}</div><pre class="paste-body" data-pre="${id}">${phRaw(raw)}</pre></div>`;
}

/* tables and sections of the single-player texts */
function sections(file) {
  const out = [];
  let c = { title: '', lines: [] };
  for (const l of read(SINGLE + file).split('\n')) {
    const m = l.match(/^#{1,3} (.*)$/);
    if (m) { out.push(c); c = { title: m[1], lines: [] }; } else c.lines.push(l);
  }
  out.push(c);
  return out;
}
const sec = (file, start) => { const s = sections(file).find((x) => x.title.toLowerCase().startsWith(start.toLowerCase())); if (!s) { warn(`no section "${start}" in ${file}`); return { title: start, lines: [] }; } return s; };
function table(lines) {
  const rows = lines.filter((l) => l.startsWith('|')).map((l) => l.replace(/^\||\|\s*$/g, '').split(/\s\|\s|\|/).map((c) => c.trim()));
  rows.splice(1, 1); // the --- row
  return { head: rows[0], rows: rows.slice(1) };
}
function quote(lines) {
  return lines.filter((l) => l.startsWith('>')).map((l) => l.replace(/^>\s?/, '')).join(' ');
}
function copyOf(cell) {
  const m = cell.match(/^`([^`]+)`/);
  if (m) return m[1];
  if (/\*\*/.test(cell)) return null;
  if (/^(leave|none|empty|tick|untick|do nothing)/i.test(cell)) return null;
  if (cell.length > 90 || /\(or /.test(cell)) return null;
  return stripMd(cell);
}

/* rows: field on the left, value on the right with its own Copy button */
function rows(list, { valueLabel = '' } = {}) {
  const h = list.map((r) => {
    const items = (Array.isArray(r.values) ? r.values : [{ md: r.md, copy: r.copy, tag: '' }]).map((v) => {
      let cp = '';
      if (v.copy != null && v.copy !== '') {
        const id = reg(v.copy);
        cp = btn('Copy', id, 'sm', `Copy ${stripMd(r.label)}${v.tag ? ' ' + v.tag : ''}`);
      }
      return `<div class="val-line${cp ? '' : ' nocopy'}">${v.tag ? `<span class="vtag">${v.tag}</span>` : ''}<span class="val" ${v.copy != null && v.copy !== '' ? 'data-valtext' : ''}>${inline(v.md)}</span>${cp}</div>`;
    }).join('');
    return `<div class="row"><dt>${inline(r.label)}</dt><dd>${items}${r.note ? `<p class="note">${inline(r.note)}</p>` : ''}</dd></div>`;
  }).join('');
  return `<dl class="rows">${h}</dl>`;
}
const kv = (label, md, copy, note) => ({ label, md, copy, note });
function tableToRows(t, { label = 0, value = 1, note = [2] } = {}) {
  return t.rows.map((r) => ({
    label: r[label], md: r[value], copy: copyOf(r[value]),
    note: note.map((i) => r[i]).filter(Boolean).join(' '),
  }));
}

/* ───────────── per-step "the thing itself" ───────────── */
const A = {}; // step id → html
const add = (id, h) => { if (!STEPSET.has(id)) { warn('attachment for unknown step ' + id); return; } A[id] = (A[id] || '') + h; };
const label = (s) => `<h4 class="sub">${esc(s)}</h4>`;

// B1
add('B1', rows([kv('App name', '`No Running!`', 'No Running!')]));

// B2: basic info
{
  const t = table(sec('basic-info.md', 'Names and legal').lines);
  add('B2', rows(tableToRows(t, { label: 0, value: 1, note: [2] })));
  const lang = table(sec('basic-info.md', 'Languages').lines);
  add('B2', label('Languages') + `<div class="scroll"><table class="grid"><thead><tr>${lang.head.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${lang.rows.map((r) => `<tr>${r.map((c, i) => `<${i ? 'td' : 'th scope="row"'}>${inline(c)}</${i ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</tbody></table></div>`);
  const mature = quote(sec('basic-info.md', 'Mature content').lines);
  add('B2', pasteBlock({ title: 'Mature content description', raw: mature, label: 'Copy the mature content description', id: 'mature' }));
}
// B3: supported features
{
  const t = table(sec('basic-info.md', 'Supported features').lines);
  const rs = t.rows.map((r) => {
    const yes = /^\*\*tick\*\*/i.test(r[1]);
    const note = r[1].replace(/^\*\*tick\*\*\s*/i, '').replace(/^leave empty\s*/i, '');
    return { label: r[0], md: yes ? '**Tick**' : 'Leave empty', copy: null, note };
  });
  add('B3', `<dl class="rows ticks">${rs.map((r) => `<div class="row"><dt>${inline(r.label)}</dt><dd><div class="val-line nocopy"><span class="pill ${r.md === '**Tick**' ? 'yes' : 'no'}">${r.md === '**Tick**' ? 'Tick' : 'Leave empty'}</span></div>${r.note ? `<p class="note">${inline(r.note)}</p>` : ''}</dd></div>`).join('')}</dl>`);
}
// B4: platforms
{
  const t = table(sec('steamworks-settings.md', '1. Application and platforms').lines);
  add('B4', rows(tableToRows(t, { label: 0, value: 1, note: [2] })));
}
// B5: tags
{
  const tags = read(SINGLE + 'tags.txt').split('\n').map((s) => s.trim()).filter(Boolean);
  const all = reg(tags.join('\n') + '\n', 'tags-all');
  add('B5', `<div class="paste"><div class="paste-head"><h4>The ${tags.length} tags, in this order</h4>${btn('Copy all ' + tags.length + ' tags, one per line', all)}</div>
<ol class="tags">${tags.map((t, i) => `<li><button type="button" class="tag copy" data-copy="${reg(t)}" aria-label="Copy tag ${i + 1}: ${esc(t)}"><span class="n">${i + 1}</span><span class="t">${esc(t)}</span></button><span class="msg" role="status"></span></li>`).join('')}</ol></div>`);
}
// B6: short + about with preview
const shortTxt = read(SINGLE + 'short.txt');
const shortLen = [...shortTxt.replace(/\n+$/, '')].length;
add('B6', pasteBlock({
  title: 'Short description', raw: shortTxt, label: 'Copy the short description', id: 'short',
  meta: `<span class="count${shortLen > 300 ? ' over' : ''}" aria-label="${shortLen} of 300 characters"><b>${shortLen}</b> of 300 characters<span class="meter"><i style="width:${Math.min(100, (shortLen / 300) * 100).toFixed(1)}%"></i></span></span>`,
}));

const aboutRaw = read(SINGLE + 'about.bbcode');
const aboutGif = read(SINGLE + 'about.gif.bbcode');
const CLIPS = ['hero', 'shift', 'incidents', 'venues', 'shark-leak', 'dive', 'marina'];
function bbcode(src) {
  const inl = (s) => esc(s).replace(/\[b\](.*?)\[\/b\]/g, '<b>$1</b>').replace(/\[i\](.*?)\[\/i\]/g, '<i>$1</i>');
  const out = []; let para = [], inList = false;
  const fp = () => { if (para.length) { out.push('<p>' + para.map(inl).join('<br>') + '</p>'); para = []; } };
  for (const l of src.split('\n')) {
    let m;
    if (!l.trim()) { fp(); continue; }
    if ((m = l.match(/^\[img\]\{STEAM_APP_IMAGE\}\/extras\/(clip-[\w-]+)\.mp4\[\/img\]$/))) {
      fp(); const n = m[1];
      out.push(`<video class="clip" muted loop playsinline preload="none" data-src="files/clips/${n}.mp4" poster="thumbs/poster-${n}.jpg"></video>`);
      continue;
    }
    if ((m = l.match(/^\[h2\](.*)\[\/h2\]$/))) { fp(); out.push('<h2>' + inl(m[1]) + '</h2>'); continue; }
    if (l === '[list]') { fp(); inList = true; out.push('<ul>'); continue; }
    if (l === '[/list]') { out.push('</ul>'); inList = false; continue; }
    if (inList && l.startsWith('[*]')) { out.push('<li>' + inl(l.slice(3)) + '</li>'); continue; }
    para.push(l);
  }
  fp();
  return out.join('');
}
add('B6', `<div class="about">
${pasteBlock({ title: 'About This Game (BBCode)', raw: aboutRaw, label: 'Copy the About text (BBCode)', id: 'about', cls: 'tall' })}
<div class="preview"><div class="paste-head"><h4>How it will look</h4><span class="small muted">The clips play here the way Steam will play them.</span></div><div class="steam-skin">${bbcode(aboutRaw)}</div></div>
</div>`);

// B7: clips
{
  const lines = aboutRaw.split('\n');
  const cards = CLIPS.map((n) => {
    const i = lines.findIndex((l) => l.includes(`/clip-${n}.mp4`));
    if (i < 0) { warn('clip ' + n + ' not in about.bbcode'); return ''; }
    let heading = null;
    for (let j = i + 1; j < lines.length && j < i + 4; j++) { const m = lines[j].match(/^\[h2\](.*)\[\/h2\]$/); if (m) { heading = m[1]; break; } }
    const slot = lines[i];
    const mp4 = publish(`files/clips/clip-${n}.mp4`, `clips/clip-${n}.mp4`);
    publish(`files/clips/clip-${n}.gif`, `clips/clip-${n}.gif`);
    poster(`poster-clip-${n}.jpg`, `clips/clip-${n}.mp4`);
    return `<li class="clipcard"><video class="clip" muted loop playsinline preload="none" data-src="${mp4}" poster="thumbs/poster-clip-${n}.jpg"></video>
<div class="clipinfo"><b class="fname">clip-${n}.mp4</b>
<p class="note">${heading ? `Goes right above the heading <q>${esc(heading)}</q>.` : 'Goes at the very top, before the first paragraph.'}</p>
<code class="slot">${esc(slot)}</code>
<div class="btns">${saveBtn(mp4, `clip-${n}.mp4`, `Save clip-${n}.mp4`)}${btn('Copy the slot line', reg(slot), 'sm')}</div></div></li>`;
  }).join('');
  const names = CLIPS.map((n) => ({ path: `files/clips/clip-${n}.mp4`, name: `clip-${n}.mp4` }));
  add('B7', `<ol class="clips">${cards}</ol>${saveAll('Save all 7 clips', names)}
<details class="fallback"><summary>If the editor rejects the MP4 slot</summary>
<p class="note">Use the GIF version of the About text instead, and these seven GIFs (they are bigger than Valve allows, so shrink them first).</p>
${pasteBlock({ title: 'About This Game with GIF slots', raw: aboutGif, label: 'Copy the About text with GIF slots', id: 'about-gif' })}
<div class="btns">${CLIPS.map((n) => saveBtn(`files/clips/clip-${n}.gif`, `clip-${n}.gif`, `Save clip-${n}.gif`, 'sm')).join('')}</div></details>`);
}

function saveBtn(pathname, name, label, cls = '') {
  return `<span class="act"><button type="button" class="btn save ${cls}" data-save="${esc(pathname)}" data-name="${esc(name)}">${esc(label)}</button><a class="open-link" hidden href="${esc(pathname)}" target="_blank" rel="noopener">Open ${esc(name)}</a><span class="msg" role="status"></span></span>`;
}
function saveAll(label, list) {
  return `<div class="saveall"><span class="act"><button type="button" class="btn save-all" data-all='${esc(JSON.stringify(list))}'>${esc(label)}</button><span class="msg" role="status"></span></span><progress class="prog" hidden value="0" max="1"></progress></div>`;
}

// B8: requirements
{
  const min = table(sec('requirements.md', 'Minimum').lines).rows;
  const rec = table(sec('requirements.md', 'Recommended').lines).rows;
  const fields = [...new Set([...min.map((r) => r[0]), ...rec.map((r) => r[0])])];
  const list = fields.map((f) => {
    const a = min.find((r) => r[0] === f), b = rec.find((r) => r[0] === f);
    const mk = (r, tag) => r ? { md: r[1] || '*(empty)*', copy: r[1] && !/^leave empty/i.test(r[1]) ? stripMd(r[1]) : null, tag } : { md: 'not asked', copy: null, tag };
    return { label: f, values: [mk(a, 'Minimum'), mk(b, 'Recommended')] };
  });
  add('B8', rows(list));
}

// B9: graphic assets
const ASSETS = [
  ['Header capsule', 'capsule_header_920x430.png'], ['Small capsule', 'capsule_small_462x174.png'], ['Main capsule', 'capsule_main_1232x706.png'],
  ['Vertical capsule', 'capsule_vertical_748x896.png'], ['Page background', 'page_background_1438x810.jpg'], ['Library capsule', 'library_capsule_600x900.png'], ['Library header', 'library_header_920x430.png'],
  ['Library hero', 'library_hero_3840x1240.png'], ['Library logo', 'library_logo_1280.png'], ['Shortcut icon', 'shortcut_icon_512.png'], ['App icon', 'app_icon_184.jpg'],
];
{
  const t = table(sec('steamworks-settings.md', '6. Store graphics').lines);
  const where = (box) => (box === 'Shortcut icon' || box === 'App icon') ? 'Community icons (these show once the page is Coming Soon)' : 'Graphical Assets';
  const cards = ASSETS.map(([box, file]) => {
    const pub = publish('files/store-assets/' + file, 'store-assets/' + file);
    const th = thumb('asset-' + file.replace(/\.\w+$/, '.webp'), 'store-assets/' + file, 560);
    const size = imageSize('store-assets/' + file).replace('x', ' × ');
    const lab = box === 'Library logo' ? 'logo' : '';
    return `<li class="asset"><div class="thumb ${lab}"><img loading="lazy" src="${th}" alt="${esc(box)} preview"></div>
<div class="assetinfo"><h5>${esc(box)}</h5><p class="note">Steamworks: <b>${esc(where(box))}</b> › the <b>${esc(box)}</b> box. ${size} px${/png$/.test(file) && box.includes('logo') ? ', transparent' : ''}.</p>
<div class="fname-row"><code class="fname">${esc(file)}</code></div>${saveBtn(pub, file, 'Save ' + box.toLowerCase())}</div></li>`;
  }).join('');
  add('B9', `<ul class="assets">${cards}</ul>${saveAll('Save all ' + ASSETS.length + ' pictures', ASSETS.map(([, f]) => ({ path: 'files/store-assets/' + f, name: f })))}`);
}

// B11: screenshots
{
  const dir = path.join(SRC, 'shots/gameplay');
  const shots = fs.readdirSync(dir).filter((f) => /^\d\d-.*\.jpg$/.test(f)).sort();
  if (shots.length !== 10) warn('expected 10 screenshots, found ' + shots.length);
  const cards = shots.map((f) => {
    const pub = publish('files/shots/' + f, 'shots/gameplay/' + f);
    const th = thumb('shot-' + f.replace(/\.jpg$/, '.jpg'), 'shots/gameplay/' + f, 640);
    return `<li class="shot"><img loading="lazy" src="${th}" alt="Screenshot ${esc(f.slice(0, 2))}"><div class="shotinfo"><b class="num">${f.slice(0, 2)}</b><code class="fname">${esc(f)}</code>${saveBtn(pub, f, 'Save screenshot ' + f.slice(0, 2), 'sm')}</div></li>`;
  }).join('');
  add('B11', `<p class="note">Upload them in this order. Valve wants 1920 × 1080; each is tagged <b>Gameplay</b> and <b>all ages</b>.</p><ol class="shots">${cards}</ol>${saveAll('Save all ' + shots.length + ' screenshots', shots.map((f) => ({ path: 'files/shots/' + f, name: f })))}`);
}

// B12: trailer
{
  const row = table(sec('steamworks-settings.md', '6. Store graphics').lines).rows.find((r) => r[0] === 'Trailer');
  const NAME = 'no-running-gameplay-trailer.mp4', POSTER = 'trailer-poster-1920x1080.jpg';
  // (a small copy to watch on this page, made from the master when it is here; both are left out of git: .gitignore)
  const small = path.join(THUMBS, 'trailer-preview.mp4');
  if (exists('trailer/' + NAME) && stale(small, 'trailer/' + NAME)) {
    try {
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', path.join(SRC, 'trailer/' + NAME), '-vf', 'scale=960:-2,fps=30', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-preset', 'slow', '-crf', '26', '-maxrate', '1600k', '-bufsize', '3200k', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-movflags', '+faststart', small], { stdio: 'pipe' });
    } catch (e) { warn('no small copy of the trailer'); }
  }
  const poster = publish('files/trailer/' + POSTER, 'trailer/' + POSTER), still = thumb('trailer-still.jpg', 'trailer/' + POSTER, 960);
  const watch = fs.existsSync(small)
    ? `<video class="watch" controls playsinline preload="none" poster="${still}" src="${publish('thumbs/trailer-preview.mp4', 'desk/thumbs/trailer-preview.mp4')}" aria-label="The trailer, a small copy"></video><p class="note">A small copy to watch here, with sound. Do not upload this one.</p>`
    : `<img class="watch" loading="lazy" src="${still}" alt="A frame of the trailer">`;
  add('B12', `<div class="trailer">${watch}
<p><b>The file to upload is not on this page.</b> It is too big for it (87 MB), so it was sent to you as a file. Look for this name:</p>
<div class="rows"><dl class="rows"><div class="row"><dt>File name</dt><dd><div class="val-line"><span class="val" data-valtext><code>${NAME}</code></span>${btn('Copy', reg(NAME), 'sm', 'Copy the trailer file name')}</div></dd></div>
<div class="row"><dt>Still picture</dt><dd><div class="val-line"><span class="val" data-valtext><code>${POSTER}</code></span>${saveBtn(poster, POSTER, 'Save the still picture', 'sm')}</div></dd></div></dl></div>
<p class="note">${inline(row ? row[1] : '1920 x 1080 MP4')}. In Steamworks: Store Page Admin › <b>Trailers</b>.</p>
<ol class="setup"><li>Set the category to <b>Gameplay</b>.</li><li>Wait until Steam finishes processing it.</li><li>Set it <b>Visible on Store</b>.</li><li>Put it first.</li></ol></div>`);
}

// B13: survey
{
  const qrow = (qs, i, a, facts) => {
    const yes = /^\*\*yes/i.test(a);
    return `<li class="q"><label class="qtick"><input type="checkbox" class="tick" data-key="B13.${qs}.${i}"><span class="sr">Answered</span><span class="box" aria-hidden="true"></span></label>
<div class="qbody"><div class="qtopic">${inline('**' + stripMd(facts.topic) + '**')}</div><div class="ans ${yes ? 'yes' : 'no'}">${inline(a)}</div>${facts.note ? `<p class="note">${inline(facts.note)}</p>` : ''}</div></li>`;
  };
  const t1 = table(sec('content-survey.md', '1. General Content').lines);
  const t2 = table(sec('content-survey.md', '2. Mature Content').lines);
  const q1 = t1.rows.map((r, i) => qrow('g', i, r[1], { topic: r[0], note: r[2] })).join('');
  const q2 = t2.rows.map((r, i) => qrow('m', i, r[1], { topic: r[0], note: '' })).join('');
  const mature = quote(sec('content-survey.md', '2. Mature Content').lines);
  const aiq = table(sec('ai-disclosure.md', 'No Running!: the AI disclosure').lines);
  const q3 = aiq.rows.map((r, i) => qrow('a', i, r[1], { topic: r[0], note: '' })).join('');
  const aiTxt = quote(sec('ai-disclosure.md', 'The description to paste').lines);
  add('B13', label('1. General Content') + `<ol class="qs">${q1}</ol>` + label('2. Mature Content') + `<ol class="qs">${q2}</ol>` +
    pasteBlock({ title: 'Mature content description', raw: mature, label: 'Copy the mature content description', id: 'mature-2' }) +
    label('3. Generative AI') + `<ol class="qs">${q3}</ol>` +
    pasteBlock({ title: 'AI disclosure description (pre-generated content)', raw: aiTxt, label: 'Copy the AI description', id: 'ai-text', meta: `<span class="count"><b>${[...aiTxt].length}</b> characters</span>` }));
}
// B14, B15
{
  const s8 = sec('steamworks-settings.md', '8. Release date');
  add('B14', `<div class="prose">${mdBlocks(s8.lines)}</div>`);
  const s7 = sec('steamworks-settings.md', '7. Price');
  const price = (s7.lines.join(' ').match(/\$(\d+\.\d\d)/) || [])[1];
  if (!price) warn('no price found in steamworks-settings');
  add('B15', rows([{ label: 'US price', values: [{ md: `**$${price}**`, copy: price, tag: 'Number' }, { md: `$${price}`, copy: '$' + price, tag: 'With $' }] }]) + `<div class="prose">${mdBlocks(s7.lines)}</div>`);
}

// C2, C7, C8-C10 : the names and numbers to type
add('C2', rows([
  { label: 'Steam app id', md: '`APP_ID`', copy: 'APP_ID' },
  { label: 'Windows depot id', md: '`DEPOT_ID`', copy: 'DEPOT_ID' },
]));
add('C3', rows(tableToRows(table(sec('steamworks-settings.md', '2. Installation').lines), { note: [2] })));
add('C4', rows(tableToRows(table(sec('steamworks-settings.md', '3. Depots and packages').lines), { note: [2] })));
add('C5', rows(tableToRows(table(sec('steamworks-settings.md', '4. Steam Cloud').lines), { note: [2] })));
add('C7', rows([kv('Branch name', '`reviewers`', 'reviewers'), kv('Branch password', '`BETA_PASSWORD`', 'BETA_PASSWORD')]));

// C6: achievements
{
  const t = table(sec('steamworks-settings.md', '5. Achievements').lines);
  if (t.rows.length !== 20) warn('expected 20 achievements, found ' + t.rows.length);
  const cards = t.rows.map((r, i) => {
    const api = r[0].replace(/`/g, ''), disp = r[1], desc = r[2], hidden = /^yes/i.test(r[3]);
    const e = r[4], l = r[5];
    const pe = publish('files/achievements/' + e, 'store-assets/achievements/' + e), pl = publish('files/achievements/' + l, 'store-assets/achievements/' + l);
    const cell = (lab, v) => `<div class="val-line"><span class="vtag">${lab}</span><span class="val" data-valtext>${v === api ? '<code>' + esc(v) + '</code>' : esc(v)}</span>${btn('Copy', reg(v), 'sm', `Copy ${lab.toLowerCase()} of ${disp}`)}</div>`;
    return `<li class="ach"><div class="icons">
<figure><img loading="lazy" width="72" height="72" src="${pe}" alt="Earned icon of ${esc(disp)}"><figcaption>${saveBtn(pe, e, 'Save earned', 'sm')}</figcaption></figure>
<figure><img loading="lazy" width="72" height="72" src="${pl}" alt="Locked icon of ${esc(disp)}"><figcaption>${saveBtn(pl, l, 'Save locked', 'sm')}</figcaption></figure></div>
<div class="achtext">${cell('API name', api)}${cell('Display name', disp)}${cell('Description', desc)}
<div class="achfoot"><span class="pill ${hidden ? 'yes' : 'no'}">${hidden ? 'Hidden: tick the box' : 'Not hidden'}</span>
<label class="mini"><input type="checkbox" class="tick" data-key="C6.${api}"><span class="box" aria-hidden="true"></span> Added in Steamworks</label></div></div></li>`;
  }).join('');
  const all = t.rows.flatMap((r) => [r[4], r[5]]).map((f) => ({ path: 'files/achievements/' + f, name: f }));
  add('C6', `<ol class="achs">${cards}</ol>${saveAll('Save all ' + all.length + ' icons', all)}`);
}

// C8..C11: build steps
{
  const spans = (id) => (STEPS.find((s) => s.id === id).md.match(/`([^`]+)`/g) || []).map((x) => x.slice(1, -1));
  const c8 = spans('C8');
  if (c8.length < 4) warn('C8: expected 4 code names');
  add('C8', rows([kv('First download', '`' + c8[0] + '`', c8[0]), kv('Second download', '`' + c8[1] + '`', c8[1]), kv('Unzip the first into', '`' + c8[2] + '`', c8[2]), kv('Unzip the second into', '`' + c8[3] + '`', c8[3])]));
  const c9 = spans('C9');
  add('C9', rows([kv('Double-click', '`' + c9[0] + '`', c9[0]), kv('Dry run, uploads nothing', '`' + c9[1] + '`', c9[1])]));
  add('C10', rows([kv('Double-click, in the `Steam-REVIEW-windows` folder', '`' + c9[0] + '`', c9[0]), kv('Goes to the branch', '`reviewers`', 'reviewers')]));
  const b = (STEPS.find((s) => s.id === 'C11').md.match(/\*\*(?!⚠)([^*]+)\*\*/g) || []).map((x) => x.slice(2, -2)).filter((x) => !/^C11\./.test(x));
  add('C11', `<ol class="ladder">${b.map((x) => `<li>${esc(x)}</li>`).join('')}</ol><p class="note">Buttons to press, in order. For the variant, choose <code>reviewers</code> instead of <code>default</code>.</p>`);
}
// C15, C18
add('C18', rows([kv('Beta password', '`BETA_PASSWORD`', 'BETA_PASSWORD'), kv('Branch to pick', '`reviewers`', 'reviewers')]));
// D1: reviewer notes
add('D1', pasteBlock({ title: 'Notes for the reviewer', raw: read(SINGLE + 'reviewer-notes.txt'), label: 'Copy the reviewer notes', id: 'reviewer-notes', cls: 'tall' }));

// Which attachments exist but have no step
for (const id of Object.keys(A)) if (!STEPSET.has(id)) warn('attachment without step ' + id);

/* ───────────── the page ───────────── */
const logoSrc = thumb('logo.webp', 'brand/logo-tight.png', 360);
const logoData = fs.existsSync(path.join(THUMBS, 'logo.webp')) ? 'data:image/webp;base64,' + fs.readFileSync(path.join(THUMBS, 'logo.webp')).toString('base64') : logoSrc;
const font = (f, w, family) => `@font-face{font-family:'${family}';font-weight:${w};font-style:normal;font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(FONTS, f)).toString('base64')}) format('woff2')}`;
const fontCss = font('barlow-condensed-800.woff2', 800, 'Barlow Condensed') + font('dm-sans-variable.woff2', '100 1000', 'DM Sans');

const doneKeys = (p) => p.items.filter((i) => i.type === 'step').map((s) => s.id);

function stepHtml(s) {
  const fail = FAILS[s.id];
  const rest = s.restMd ? `<p class="s-text">${inline(s.restMd, s.id)}</p>` : '';
  return `<article class="step${fail ? ' hot' : ''}" id="${s.id}" data-id="${s.id}" data-part="${s.part}" tabindex="-1">
<div class="s-head"><label class="s-check"><input type="checkbox" class="tick step-tick" data-key="${s.id}"><span class="box" aria-hidden="true"></span><span class="sr">Done: ${esc(stripMd(s.titleMd))}</span></label>
<div class="s-title">${inline(s.titleMd, s.id)}${fail ? '<span class="flag"><span class="warn">\u26A0</span> Check twice</span>' : ''}</div>
<button type="button" class="fold" aria-expanded="false">Show step</button></div>
<div class="s-rest">${rest}${fail ? `<p class="reason"><b>Why people fail here.</b> ${inline(fail, s.id)}</p>` : ''}${A[s.id] ? `<div class="thing">${A[s.id]}</div>` : ''}</div></article>`;
}

const partsHtml = PARTS.map((p) => {
  const n = doneKeys(p).length;
  const body = p.items.map((i) => i.type === 'step' ? stepHtml({ ...i, part: p.id }) : `<div class="prose">${mdBlocks(i.lines)}</div>`).join('');
  return `<section class="part" id="part-${p.id}" data-part="${p.id}" tabindex="-1"><header class="part-head"><span class="plate" aria-hidden="true">${p.id}</span><div><h2><span class="sr">Part ${p.id}: </span>${inline(p.title.charAt(0).toUpperCase() + p.title.slice(1))}</h2><p class="part-count" data-count="${p.id}">${n ? `0 of ${n} done` : 'no boxes to tick'}</p></div></header>${body}</section>`;
}).join('\n');

const lanes = PARTS.map((p) => `<a class="lane" href="#part-${p.id}" data-lane="${p.id}"><span class="plate" aria-hidden="true">${p.id}</span><span class="lane-n">${doneKeys(p).length ? `<b data-ln="${p.id}">0</b>/${doneKeys(p).length}` : "read"}</span><span class="rope"><i data-rope="${p.id}"></i></span><span class="sr">Part ${p.id}</span></a>`).join('');

const inputs = PH_NAMES.map((n) => {
  const type = n === 'APP_ID' || n === 'DEPOT_ID' ? 'inputmode="numeric" pattern="[0-9]*"' : n === 'SUPPORT_EMAIL' ? 'inputmode="email" autocapitalize="off" spellcheck="false"' : 'autocapitalize="off" spellcheck="false"';
  return `<div class="field"><label for="in-${n}">${PH_LABEL[n]}</label><input id="in-${n}" data-in="${n}" type="text" autocomplete="off" ${type}><p class="hint">${inline((placeholderHints[n] || '').replace(/^./, (c) => c.toUpperCase()))}</p></div>`;
}).join('');

const css = fs.readFileSync(path.join(HERE, 'page.css'), 'utf8');
const js = fs.readFileSync(path.join(HERE, 'page.js'), 'utf8');
const ids = STEPS.map((s) => ({ id: s.id, title: stripMd(s.titleMd).replace(/^[A-F]\d+[a-z]?\.\s*/, '') }));
const jsonForScript = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

const html = `<title>No Running! submission desk</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="claude:search" content="A checklist and paste desk for sending a small game through Steamworks: every step in order with tick boxes, every text to copy, every picture to save, and a calendar of the earliest release day. Kept open beside another window. Also called a launch checklist or submission tracker.">
<style>${fontCss}
${css}</style>
<div id="top" class="wrap">
<header class="head">
<img class="logo" src="${logoData}" alt="No Running!" width="180" height="85">
<div><h1>Steam submission desk</h1>
<p class="lede">Do the next step, tick it, and copy from the box inside the step.</p></div>
<nav class="lanes" aria-label="Parts">${lanes}</nav>
</header>
<div class="bar" id="bar"><p class="bar-count"><b id="done-n">0</b> of <b id="all-n">${STEPS.length}</b> steps done</p><span class="rope big"><i id="rope-all"></i></span><p class="bar-next">Next: <a id="next" class="jump" href="#A1">${esc(ids[0].id)}. ${esc(ids[0].title)}</a></p></div>
<p class="fails" id="fails"><span class="warn">\u26A0</span> Check twice: ${Object.keys(FAILS).sort((a, b) => STEPS.findIndex((s) => s.id === a) - STEPS.findIndex((s) => s.id === b)).map((id) => `<a class="chip" href="#${id}" data-fail="${id}">${id}</a>`).join('')}</p>
<div class="two">
<section class="panel" id="only-you" tabindex="-1"><h2>Only you know these</h2>
<div class="fields">${inputs}</div>
<p class="small muted">Typed once, filled in everywhere below. They stay in this browser only and are never saved to the page's database.</p></section>
<section class="panel" id="clock" tabindex="-1"><h2>The clock</h2>
<div class="fields dates"><div class="field"><label for="d-fee">Day the $100 fee was paid</label><input id="d-fee" data-date="fee" type="date"></div>
<div class="field"><label for="d-soon">Day Coming Soon went up</label><input id="d-soon" data-date="soon" type="date"></div></div>
<div id="clock-out" class="clock-out" aria-live="polite"></div></section>
</div>
<section class="before"><h2>Before you start</h2><div class="prose">${mdBlocks(beforeStart)}</div></section>
${partsHtml}
</div>
<script type="application/json" id="texts">${jsonForScript(TEXTS)}</script>
<script type="application/json" id="steps">${jsonForScript({ steps: ids, parts: PARTS.map((p) => ({ id: p.id, steps: doneKeys(p) })), ph: PH_NAMES, labels: PH_LABEL })}</script>
<script>${js}</script>
`;

fs.writeFileSync(path.join(HERE, 'index.html'), html);
fs.writeFileSync(path.join(HERE, 'files.json'), JSON.stringify(Object.fromEntries(Object.entries(FILES).sort()), null, 1) + '\n');
fs.writeFileSync(sizesCache, JSON.stringify(SIZES, null, 1) + '\n');

for (const f of fs.readdirSync(THUMBS)) if (f !== 'sizes.json' && !('thumbs/' + f in FILES)) fs.unlinkSync(path.join(THUMBS, f));
let total = 0;
for (const src of Object.values(FILES)) total += fs.statSync(path.join(SRC, src)).size;
console.log(`steps ${STEPS.length} · texts ${Object.keys(TEXTS).length} · files ${Object.keys(FILES).length} · published ${(total / 1048576).toFixed(1)} MB · page ${(html.length / 1024).toFixed(0)} KB`);
