// Sokoban overview: "Levels" tab (next level on top, then all levels as one grid in play order) and
// "Endless" tab (generated levels, newest first, loaded lazily, plus buttons to generate new ones).
// The temporary "AI lab" tab lives in lab.js.
import { $, t, tr, applyI18n, save, isDone, starsOf, starsHTML, badgeHTML, pipsHTML, loadCampaign, maxUnlocked, ICON } from './common.js';
import { getSettings, setSettings, getPage, levelCount, generateNew } from './endless.js';
import { SIZES, FEATURES, DIFFICULTIES } from './endless-gen.js';
import { renderLab } from './lab.js';

applyI18n();

// ---------- tabs ----------
const TABS = ['levels', 'endless', 'lab'];
function showTab(name) {
  for (const tab of TABS) {
    $('panel-' + tab).hidden = tab !== name;
    $('tab-' + tab).setAttribute('aria-selected', String(tab === name));
  }
  if (name === 'endless') renderEndless();
  if (name === 'lab') renderLab(passes);
  window.history.replaceState(null, '', name === 'levels' ? location.pathname + location.search : '#' + name);
}
$('tab-levels').addEventListener('click', () => showTab('levels'));
$('tab-endless').addEventListener('click', () => showTab('endless'));
$('tab-lab').addEventListener('click', () => showTab('lab'));

// ---------- filters (shared by all tabs, remembered) ----------
const FKEY = 'sokoban.filters';
const filters = { stars: false, badge: false, ...(() => { try { return JSON.parse(localStorage.getItem(FKEY)) || {}; } catch { return {}; } })() };
const passes = (lv) => (!filters.stars || starsOf(lv) < 3) && (!filters.badge || !save.flawless[lv.id]);
const filtering = () => filters.stars || filters.badge;
function syncFilterUI() {
  $('f-stars').setAttribute('aria-pressed', String(filters.stars));
  $('f-badge').setAttribute('aria-pressed', String(filters.badge));
}
function toggleFilter(key) {
  filters[key] = !filters[key];
  try { localStorage.setItem(FKEY, JSON.stringify(filters)); } catch {}
  syncFilterUI();
  if (levelsData) renderLevels(levelsData);
  if (!$('panel-endless').hidden) renderEndless();
  if (!$('panel-lab').hidden) renderLab(passes);
}
$('f-stars').addEventListener('click', () => toggleFilter('stars'));
$('f-badge').addEventListener('click', () => toggleFilter('badge'));
syncFilterUI();
let levelsData = null;

// ---------- levels tab ----------
function levelButton(lv, number, href, locked) {
  const el = document.createElement(locked ? 'button' : 'a');
  el.className = 'lvl';
  el.dataset.tier = lv.tier;
  if (locked) {
    el.disabled = true;
    el.setAttribute('aria-label', t('levelLocked', { n: number }));
    el.innerHTML = `<span>${number}</span><svg class="i" aria-hidden="true"><use href="${ICON}#lock"/></svg>`;
    return el;
  }
  el.href = href;
  const n = starsOf(lv);
  el.innerHTML = `<span>${number}</span><span class="stars">${starsHTML(n)}</span>`;
  if (n) el.classList.add('done');
  el.insertAdjacentHTML('beforeend', `<span class="pips" title="${tr('label.', lv.label)}">${pipsHTML(lv.tier)}</span>`);
  if (save.flawless[lv.id]) { el.insertAdjacentHTML('beforeend', badgeHTML()); el.title = t('flawless'); }
  return el;
}

function renderLevels(levels) {
  levelsData = levels;
  const unlocked = maxUnlocked(levels);
  const doneCount = levels.filter(isDone).length;
  const next = levels[unlocked];

  const cont = $('continue');
  cont.hidden = false;
  if (doneCount === levels.length) {
    cont.removeAttribute('href');
    cont.innerHTML = `<div class="c-main"><div class="c-kicker">${t('progress', { done: doneCount, total: levels.length })}</div><div class="c-title">${t('allDone')}</div><div class="muted">${t('allDoneText')}</div></div>`;
  } else {
    cont.href = `play.html#l=${unlocked + 1}`;
    cont.dataset.tier = next.tier;
    cont.innerHTML = `
      <div class="c-main">
        <div class="c-kicker">${t('nextUp')}</div>
        <div class="c-title">${t('levelNo', { n: unlocked + 1 })}</div>
        <div class="c-meta"><span class="chip" data-tier="${next.tier}">${tr('label.', next.label)} <span class="pips">${pipsHTML(next.tier)}</span></span>
          <span class="muted">${t('progress', { done: doneCount, total: levels.length })}</span></div>
      </div>
      <div class="c-go"><svg class="i" aria-hidden="true"><use href="${ICON}#play"/></svg> ${t('play')}</div>`;
  }

  // one grid, in play order; the difficulty is the coloured dot on each level
  const grid = $('level-list');
  grid.replaceChildren();
  levels.forEach((lv, i) => {
    if (filtering() && (i > unlocked || !passes(lv))) return; // locked levels have nothing to filter on
    const b = levelButton(lv, i + 1, `play.html#l=${i + 1}`, i > unlocked);
    if (i === unlocked) b.classList.add('current');
    grid.append(b);
  });
  $('levels-nomatch').hidden = grid.children.length > 0;
}

// ---------- endless tab ----------
const PAGE = 48;
let shown = 0;
const sentinel = $('sentinel');
const observer = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) loadMore(); }, { rootMargin: '300px' });
observer.observe(sentinel);

function summary() {
  const s = getSettings();
  const feats = s.feats.length ? s.feats.map((f) => t('feat.' + f)).join(', ') : t('anyFeatures');
  return `${t('size.' + s.size)} · ${t('diff.' + s.difficulty)} · ${feats}`;
}

function renderEndless() {
  $('settings-summary').textContent = summary();
  $('endless-list').replaceChildren();
  shown = 0;
  $('endless-empty').hidden = levelCount() > 0;
  $('endless-nomatch').hidden = true;
  loadMore();
}

function loadMore() {
  if ($('panel-endless').hidden) return;
  const page = getPage(shown, PAGE);
  if (!page.length) { $('endless-nomatch').hidden = !(filtering() && levelCount() > 0 && !$('endless-list').children.length); return; }
  const list = $('endless-list');
  for (const lv of page) {
    if (!passes(lv)) continue;
    const b = levelButton(lv, lv.n, `play.html#e=${lv.id}`, false);
    list.append(b);
  }
  shown += page.length;
  // keep filling while the sentinel is still on screen
  requestAnimationFrame(() => { if (sentinel.getBoundingClientRect().top < innerHeight + 300) loadMore(); });
}

// ---------- generating ----------
function generateAndPlay() {
  $('gen').hidden = false;
  const job = generateNew(getSettings());
  let cancelled = false;
  $('gen-cancel').onclick = () => { cancelled = true; job.cancel(); $('gen').hidden = true; };
  job.promise.then((d) => {
    if (d) location.href = `play.html#e=${d.id}`;
    else { $('gen').hidden = true; if (!cancelled) alert(t('genFailed')); }
  });
}
$('new-btn').addEventListener('click', generateAndPlay);

// ---------- settings dialog ----------
let draft = null;
function seg(host, items, isOn, onPick, multi) {
  host.replaceChildren();
  for (const [value, label] of items) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.setAttribute('role', multi ? 'checkbox' : 'radio');
    b.setAttribute('aria-checked', String(isOn(value)));
    b.addEventListener('click', () => { onPick(value); b.setAttribute('aria-checked', String(isOn(value))); if (!multi) for (const o of host.children) o.setAttribute('aria-checked', String(o === b)); });
    host.append(b);
  }
}
function openSettings() {
  draft = getSettings();
  seg($('set-size'), SIZES.map((v) => [v, t('size.' + v)]), (v) => draft.size === v, (v) => { draft.size = v; });
  seg($('set-diff'), DIFFICULTIES.map((v) => [v, t('diff.' + v)]), (v) => draft.difficulty === v, (v) => { draft.difficulty = v; });
  seg($('set-feats'), FEATURES.map((v) => [v, t('feat.' + v)]), (v) => draft.feats.includes(v),
    (v) => { draft.feats = draft.feats.includes(v) ? draft.feats.filter((f) => f !== v) : [...draft.feats, v]; }, true);
  $('settings').hidden = false;
}
$('custom-btn').addEventListener('click', openSettings);
$('set-cancel').addEventListener('click', () => { $('settings').hidden = true; });
$('set-go').addEventListener('click', () => { setSettings(draft); $('settings').hidden = true; $('settings-summary').textContent = summary(); generateAndPlay(); });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('settings').hidden = true; });

// ---------- start ----------
try {
  renderLevels(await loadCampaign());
} catch (e) {
  $('level-list').textContent = t('loadError', { msg: e.message });
}
if (location.hash === '#endless') showTab('endless');
if (location.hash === '#lab') showTab('lab');
