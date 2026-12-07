// TEMPORARY: the "AI lab" tab of the overview (data: compare-levels.json from tools/build-compare.mjs, ratings of the
// comparison rounds: compare-ratings.json). Only the level tiles are shown; board preview and texts appear on hover or
// keyboard focus, on touch screens through the small info button of a tile.
import { $, t, tr, save, starsOf, starsHTML, badgeHTML, pipsHTML, ICON } from './common.js';

// ---------- board preview ----------
const COL = { '#': '#262c3d', ' ': '#1b1f2b', '~': '#2b4a66', O: '#05060a', x: '#3a3f55', y: '#3a3f55', z: '#3a3f55', X: '#6b5b3a', Y: '#6b5b3a', Z: '#6b5b3a' };
const HUE = { A: '#ff7b7b', B: '#7ec8ff', C: '#5ed39a' };
function drawPreview(rows) {
  const w = rows[0].length, h = rows.length, size = Math.min(22, Math.floor(260 / w), Math.floor(220 / h));
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = w * size; c.height = h * size;
  const txt = (ch, x, y, col) => { g.fillStyle = col; g.font = `bold ${size * 0.62}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, x * size + size / 2, y * size + size / 2 + 1); };
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    g.fillStyle = COL[ch] ?? COL[' '];
    g.fillRect(x * size, y * size, size, size);
    if (ch !== '#') { g.strokeStyle = '#232838'; g.strokeRect(x * size + 0.5, y * size + 0.5, size - 1, size - 1); }
    const cx = x * size + size / 2, cy = y * size + size / 2;
    if (ch === '.' || ch === '+') { g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(cx, cy, size * 0.18, 0, 7); g.fill(); }
    if ('abc'.includes(ch)) { g.strokeStyle = HUE[ch.toUpperCase()]; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, size * 0.26, 0, 7); g.stroke(); g.lineWidth = 1; }
    if (ch === '$' || ch === '*' || 'ABC'.includes(ch)) { g.fillStyle = HUE[ch] ?? '#d9954a'; g.fillRect(x * size + 3, y * size + 3, size - 6, size - 6); }
    if (ch === '@' || ch === '+') { g.fillStyle = '#7ec8ff'; g.beginPath(); g.arc(cx, cy, size * 0.32, 0, 7); g.fill(); }
    if (ch === 'O') { g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, size * 0.36, 0, 7); g.fill(); }
    if ('^v<>'.includes(ch)) txt({ '^': '↑', v: '↓', '<': '←', '>': '→' }[ch], x, y, '#9aa3bd');
    if ('xyz'.includes(ch)) txt(ch.toUpperCase(), x, y, '#ffb547');
    if ('XYZ'.includes(ch)) { g.strokeStyle = '#ffb547'; g.strokeRect(x * size + 3.5, y * size + 3.5, size - 7, size - 7); txt(ch, x, y, '#ffb547'); }
    if ('123'.includes(ch)) txt(ch, x, y, '#c58bff');
  }));
  return c;
}

// ---------- popup ----------
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
let tip = null, owner = null, pinned = false; // pinned: opened by a tap, stays until tapped elsewhere

function hideTip() {
  if (tip) tip.hidden = true;
  owner = null;
  pinned = false;
}

function showTip(anchor, content, pin = false) {
  if (!tip) {
    tip = el('div', 'lab-tip');
    tip.id = 'lab-tip';
    tip.setAttribute('role', 'tooltip');
    document.body.append(tip);
  }
  owner = anchor;
  pinned = pin;
  tip.replaceChildren(...content());
  tip.hidden = false;
  // below the tile if it fits, else above, always inside the window
  const a = anchor.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, vw = document.documentElement.clientWidth;
  let top = a.bottom + 8;
  if (top + h > innerHeight - 8) top = a.top - h - 8;
  tip.style.top = Math.max(8, top) + 'px';
  tip.style.left = Math.max(8, Math.min(vw - w - 8, a.left + a.width / 2 - w / 2)) + 'px';
}

function hoverTip(target, content) {
  target.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') showTip(target, content); });
  target.addEventListener('pointerleave', () => { if (owner === target && !pinned) hideTip(); });
  target.addEventListener('focus', () => { if (target.matches(':focus-visible')) showTip(target, content); });
  target.addEventListener('blur', () => { if (owner === target && !pinned) hideTip(); });
}

function tapTip(button, content) {
  button.addEventListener('click', () => { if (owner === button) hideTip(); else showTip(button, content, true); });
}

window.addEventListener('scroll', hideTip, { passive: true });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(); });
window.addEventListener('pointerdown', (e) => { if (pinned && !owner.contains(e.target) && !tip.contains(e.target)) hideTip(); });

function levelInfo(set, lv, rating) {
  const spec = set.specs?.[lv.n - 1];
  const column = set.columns.find((c) => c.id === lv.model).label;
  const head = el('div', 'lab-head');
  head.append(el('b', '', lv.name ?? `${column} #${lv.n}`));
  const chip = el('span', 'chip');
  chip.dataset.tier = lv.tier;
  chip.innerHTML = lv.broken ? 'unsolvable' : `${tr('label.', lv.label)} <span class="pips">${pipsHTML(lv.tier)}</span>`;
  head.append(chip);
  const out = [head, drawPreview(lv.rows)];
  if (spec) out.push(el('div', 'muted', `${spec.size} · ${spec.feats} · wanted ${spec.want}`));
  if (!lv.broken) out.push(el('div', 'muted', [`${lv.par} moves`, `${lv.pushes} pushes`, `${lv.boxes} boxes`, `${lv.rows[0].length}×${lv.rows.length}`, ...lv.mech].join(' · ')));
  if (lv.idea) out.push(el('div', '', lv.idea));
  const rate = el('div', 'lab-rating');
  if (rating) rate.append(el('b', '', `${rating.score}/10 `), rating.notes);
  else rate.append(el('span', 'muted', 'Not rated yet'));
  out.push(rate);
  return out;
}

function roundInfo(set, ratings) {
  const table = el('table', 'lab-sum');
  const row = (name, f) => {
    const tr_ = table.insertRow();
    tr_.append(el('th', '', name));
    for (const c of set.columns) tr_.append(el('td', '', f(set.levels.filter((l) => l.model === c.id), c)));
  };
  row('', (ls, c) => c.label);
  row('Levels', (ls) => ls.length);
  row('Solvable', (ls) => ls.filter((l) => !l.broken).length);
  if (set.specs) row('Rated as wanted', (ls) => ls.filter((l) => !l.broken && l.label === l.want).length);
  row('Rater score (average)', (ls) => {
    const v = ls.map((l) => (l.rating ?? ratings[l.id])?.score).filter((x) => x != null);
    return v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : '–';
  });
  return [table];
}

// ---------- tiles ----------
function tile(set, lv, rating) {
  const cell = el('div', 'lab-cell');
  const a = el(lv.broken ? 'button' : 'a', 'lvl');
  a.dataset.tier = lv.tier;
  const n = starsOf(lv);
  a.innerHTML = `<span>${lv.n}</span><span class="stars">${starsHTML(n)}</span><span class="pips">${pipsHTML(lv.tier)}</span>`;
  if (n) a.classList.add('done');
  if (save.flawless[lv.id]) a.insertAdjacentHTML('beforeend', badgeHTML());
  if (lv.broken) a.disabled = true;
  else a.href = `play.html#t=${lv.id}`;
  a.setAttribute('aria-label', `${lv.name ?? t('levelNo', { n: lv.n })}, ${tr('label.', lv.label)}`);
  a.setAttribute('aria-describedby', 'lab-tip');
  const content = () => levelInfo(set, lv, rating);
  hoverTip(a, content);
  const info = el('button', 'lab-more');
  info.type = 'button';
  info.setAttribute('aria-label', `Details for level ${lv.n}`);
  info.innerHTML = `<svg class="i" aria-hidden="true"><use href="${ICON}#info"/></svg>`;
  tapTip(info, content);
  cell.append(a, info);
  return cell;
}

let loaded = null;
const load = () => (loaded ??= Promise.all([
  fetch('compare-levels.json').then((r) => { if (!r.ok) throw new Error(r.status + ' ' + r.statusText); return r.json(); }),
  fetch('compare-ratings.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
]));

// passes: the overview's filter; also called again whenever the filters change.
export async function renderLab(passes) {
  const root = $('lab-list');
  let data, ratings;
  try {
    [data, ratings] = await load();
  } catch (e) {
    loaded = null;
    root.textContent = t('loadError', { msg: e.message });
    return;
  }
  hideTip();
  root.replaceChildren();
  let shown = 0;
  for (const set of data.sets) {
    const section = el('section', 'lab-set');
    const title = el('h2', '', set.title);
    const about = el('button', 'lab-about');
    about.type = 'button';
    about.setAttribute('aria-label', `Results: ${set.title}`);
    about.innerHTML = `<svg class="i" aria-hidden="true"><use href="${ICON}#info"/></svg>`;
    const content = () => roundInfo(set, ratings);
    hoverTip(about, content);
    tapTip(about, content);
    title.append(about);
    section.append(title);
    for (const col of set.columns) {
      const levels = set.levels.filter((l) => l.model === col.id && passes(l));
      if (!levels.length) continue;
      const grid = el('div', 'level-grid');
      for (const lv of levels) grid.append(tile(set, lv, lv.rating ?? ratings[lv.id]));
      if (set.columns.length > 1) section.append(el('h3', '', col.label));
      section.append(grid);
      shown += levels.length;
    }
    if (section.querySelector('.level-grid')) root.append(section);
  }
  $('lab-nomatch').hidden = shown > 0;
}
