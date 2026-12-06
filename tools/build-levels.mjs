// Merges hand-made and generated levels into games/sokoban/levels.json.
// Every level is re-verified here, so the shipped file never contains an unsolvable level.
//
// Order of the final list (the game unlocks levels one after another):
//   1. "Basics": 3 hand-built intros + plain levels that get harder
//   2. one chapter per special mechanic, in ORDER: 3 hand-built intros (tools/intros.mjs), then PER_CHAPTER generated
//      levels that use this mechanic plus earlier ones, evenly spread from easy to Hard
//   3. everything else, sorted by difficulty, in chapters named after the difficulty label
// Usage: node tools/build-levels.mjs [--cap 450]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseLevel } from '../games/sokoban/engine.js';
import { solve, replay, guidedEffort } from './solver.mjs';
import { classify, LABELS } from './classify.mjs';
import { HANDMADE } from './handmade.mjs';
import { INTROS } from './intros.mjs';
import { makeRng } from './generator.mjs';

const capArg = process.argv.indexOf('--cap');
const CAP = capArg > 0 ? Number(process.argv[capArg + 1]) : 450;
const ORDER = ['color', 'ice', 'arrow', 'tele', 'hole', 'door'];
const CHAPTER = { color: 'Colours', ice: 'Ice', arrow: 'Arrows', tele: 'Teleporters', hole: 'Holes', door: 'Doors' };
const BASIC_EXTRA = 12, PER_CHAPTER = 14, REST_MIN = 30;

const hash = (s) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h.toString(36);
};

const entries = [];
const seen = new Set();
function add(id, rows, metrics, extra = {}) {
  const key = rows.join('\n');
  if (seen.has(key)) return;
  seen.add(key);
  const L = parseLevel(rows);
  if (L.errors.length) throw new Error(`level ${id}: ${L.errors.join(', ')}`);
  const r = metrics ?? solve(L, { maxStates: 3000000 });
  if (!r.solvable && !metrics) throw new Error(`level ${id} is not solvable`);
  const m = metrics ?? { par: r.moves, pushes: r.pushes, states: r.states, used: r.used };
  entries.push({ id, rows, par: m.par, pushes: m.pushes, states: m.states, guided: guidedEffort(L).expanded, boxes: L.start.bp.length, used: m.used, feat: L.mech, ...extra });
}

HANDMADE.forEach((rows, i) => add('h' + String(i + 1).padStart(2, '0'), rows, null, { classic: true }));
const dir = new URL('./out/', import.meta.url);
for (const f of readdirSync(dir).filter((f) => /^gen-.*\.json$/.test(f))) {
  for (const g of JSON.parse(readFileSync(new URL(f, dir), 'utf8'))) add('g' + hash(g.rows.join('\n')), g.rows, g);
}
for (const e of entries) Object.assign(e, classify(e));
const bySimple = (a, b) => a.score - b.score || a.par - b.par;

// Spread the pool over the five difficulty labels so the shipped set is balanced.
const rng = makeRng(12345);
const quota = [0.22, 0.28, 0.24, 0.16, 0.1].map((q) => Math.round(q * CAP));
let pool = entries.filter((e) => e.classic);
LABELS.forEach((_, i) => {
  const list = entries.filter((e) => e.tier === i + 1 && !e.classic).sort(() => rng() - 0.5);
  pool.push(...list.slice(0, quota[i]));
});
// the curriculum may need levels outside the balanced sample (e.g. very easy ones for a rare mechanic)
const extra = entries.filter((e) => !pool.includes(e));
const available = () => [...pool, ...extra];

const final = [];
const taken = new Set();
function take(e, chapter) { taken.add(e); final.push({ ...e, chapter }); }

// Pick n levels spread evenly over the score range of the candidates, so they get progressively harder.
function spread(cands, n) {
  if (cands.length <= n) return cands;
  const out = [];
  for (let i = 0; i < n; i++) out.push(cands[Math.round((i * (cands.length - 1)) / (n - 1))]);
  return [...new Set(out)];
}
const MAX_SCORE = 44; // never above Hard in the learning chapters
const learn = () => available().filter((e) => !taken.has(e) && e.score <= MAX_SCORE && e.boxes <= 4 && e.par >= 5);

// Hand-built introductions come first in each chapter.
function intro(feature, chapter) {
  INTROS[feature].forEach((rows, i) => {
    const id = `i-${feature}-${i + 1}`;
    const L = parseLevel(rows);
    if (L.errors.length) throw new Error(id + ': ' + L.errors.join(', '));
    const r = solve(L, { maxStates: 3000000 });
    if (!r.solvable) throw new Error(id + ' is not solvable');
    const e = { id, rows, par: r.moves, pushes: r.pushes, states: r.states, guided: guidedEffort(L).expanded, boxes: L.start.bp.length, used: r.used, feat: L.mech };
    Object.assign(e, classify(e));
    seen.add(rows.join('\n'));
    take(e, chapter);
  });
}

// 1. basics: the three hand-built levels, then plain levels that get harder
intro('basic', 'Basics');
const plain = learn().filter((e) => e.feat.length === 0).sort(bySimple);
for (const e of spread(plain, BASIC_EXTRA)) take(e, 'Basics');

// 2. one chapter per mechanic: intros, then levels using only this and earlier mechanics
ORDER.forEach((m, k) => {
  const allowed = new Set(ORDER.slice(0, k + 1));
  intro(m, CHAPTER[m]);
  const cand = learn()
    .filter((e) => e.feat.includes(m) && e.feat.every((f) => allowed.has(f)) && (m === 'color' || e.used.includes(m)))
    .sort(bySimple);
  const picked = spread(cand, PER_CHAPTER);
  if (picked.length < PER_CHAPTER) console.warn(`chapter ${m}: only ${picked.length} levels available`);
  for (const e of picked) take(e, CHAPTER[m]);
});

// 3. the rest, easiest first (skipping levels that would feel like a step back)
for (const e of pool.filter((e) => !taken.has(e) && e.score >= REST_MIN).sort(bySimple)) take(e, e.label);

// final safety net: re-verify every level and its par
for (const e of final) {
  const L = parseLevel(e.rows);
  const r = solve(L, { maxStates: 3000000 });
  if (!r.solvable || r.moves !== e.par || !replay(L, r.path)) throw new Error('verification failed for ' + e.id);
}

const levels = final.map((e) => ({ id: e.id, rows: e.rows, par: e.par, score: e.score, tier: e.tier, label: e.label, chapter: e.chapter, mech: e.used }));
writeFileSync(new URL('../games/sokoban/levels.json', import.meta.url), JSON.stringify({ version: 2, levels }));

const hist = {};
for (const l of levels) hist[l.label] = (hist[l.label] || 0) + 1;
const mech = {};
for (const l of levels) for (const m of l.mech) mech[m] = (mech[m] || 0) + 1;
console.log(`wrote ${levels.length} levels`, hist, 'mechanics used:', mech);
console.log(levels.filter((l) => !['Easy','Medium','Hard','Expert','Master'].includes(l.chapter)).map((l, i) => `${i + 1}. ${l.chapter} ${l.id} (${l.label}, par ${l.par})`).join('\n'));
