// Shared by the level overview (index.html) and the game (play.html): language, saved progress, small helpers.
import { createI18n } from '../../shared/i18n.js';
import { STRINGS } from './strings.js';
import { starsFor } from './engine.js';

export const ICON = '../../shared/icons.svg';
export const $ = (id) => document.getElementById(id);
export const { t, apply: applyI18n } = createI18n(STRINGS);
export const tr = (prefix, name) => (t(prefix + name) === prefix + name ? name : t(prefix + name)); // translated name, or the name itself

// ---------- saved progress (campaign and endless levels share one record, keyed by level id) ----------
const STORE_KEY = 'games.sokoban.v2';
function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    if (s && typeof s === 'object') return { best: s.best || {}, flawless: s.flawless || {}, seen: Array.isArray(s.seen) ? s.seen : [] };
  } catch { /* ignore */ }
  return { best: {}, flawless: {}, seen: [] };
}
export const save = loadSave();
export function persist() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(save)); } catch { /* storage unavailable */ }
}
export const isDone = (lv) => save.best[lv.id] != null;
export const starsOf = (def) => (save.best[def.id] == null ? 0 : starsFor(save.best[def.id], def.par));

// ---------- markup helpers ----------
export function starsHTML(n) {
  let h = '';
  for (let i = 0; i < 3; i++) h += `<svg class="star${i < n ? ' on' : ''}" style="--n:${i}" aria-hidden="true"><use href="${ICON}#star"/></svg>`;
  return h;
}
export const badgeHTML = () => `<svg class="badge" role="img" aria-label="${t('flawless')}"><use href="${ICON}#badge-check"/></svg>`;
export const pipsHTML = (tier) => [1, 2, 3, 4, 5].map((i) => `<i class="pip${i <= tier ? ' on' : ''}"></i>`).join('');

// ---------- campaign levels ----------
export async function loadCampaign() {
  const res = await fetch('levels.json');
  if (!res.ok) throw new Error(res.status + ' ' + res.statusText);
  return (await res.json()).levels;
}
// A campaign level is playable once every level before it has been completed.
export function maxUnlocked(levels) {
  let i = 0;
  while (i < levels.length - 1 && isDone(levels[i])) i++;
  return i;
}
