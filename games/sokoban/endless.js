// Endless mode: the list of generated levels (newest last in storage), the chosen generator settings, and
// generation through a web worker. Best scores and the flawless flag live in the normal save (common.js), keyed by level id.
import { DEFAULTS, generateLevel } from './endless-gen.js';

const KEY = 'games.sokoban.endless.v1';
const MAX_LEVELS = 1500; // oldest levels are dropped beyond this

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && typeof s === 'object') return { n: s.n | 0, levels: Array.isArray(s.levels) ? s.levels : [], settings: { ...DEFAULTS, ...s.settings } };
  } catch { /* ignore */ }
  return { n: 0, levels: [], settings: { ...DEFAULTS } };
}
const store = load();
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* storage full or unavailable */ }
}

export const getSettings = () => ({ ...store.settings, feats: [...store.settings.feats] });
export function setSettings(s) { store.settings = { ...DEFAULTS, ...s }; persist(); }
export const levelCount = () => store.levels.length;
// newest first, from `offset`, at most `limit` entries (lazy list)
export const getPage = (offset, limit) => store.levels.slice().reverse().slice(offset, offset + limit);
export const findLevel = (id) => store.levels.find((l) => l.id === id) ?? null;

// Returns { promise, cancel }. The promise resolves with the stored level definition, or null when cancelled/failed.
export function generateNew(settings, { onProgress, budgetMs = 7000 } = {}) {
  let worker = null, cancelled = false, finish;
  const promise = new Promise((resolve) => { finish = resolve; });
  const done = (gen) => {
    worker?.terminate();
    if (cancelled || !gen) return finish(null);
    const n = ++store.n;
    const def = { id: 'e' + n, n, rows: gen.rows, par: gen.par, score: gen.score, tier: gen.tier, label: gen.label, mech: gen.used, ts: Date.now() };
    store.levels.push(def);
    if (store.levels.length > MAX_LEVELS) store.levels.splice(0, store.levels.length - MAX_LEVELS);
    persist();
    finish(def);
  };
  try {
    worker = new Worker(new URL('./endless-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => (e.data.type === 'progress' ? onProgress?.(e.data.tries) : done(e.data.level));
    worker.onerror = () => { worker.terminate(); worker = null; setTimeout(() => done(generateLevel(settings, { budgetMs: 4000 })), 0); };
    worker.postMessage({ params: settings, budgetMs });
  } catch {
    setTimeout(() => done(generateLevel(settings, { budgetMs: 4000 })), 0); // no worker support: generate on the main thread
  }
  return { promise, cancel: () => { cancelled = true; worker?.terminate(); finish(null); } };
}
