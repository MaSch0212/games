// Endless-mode level generation (runs in a web worker, see endless-worker.js; also usable from Node).
// Picks a target difficulty, then generates random candidates until one is verified solvable, uses the requested
// features and lands on the target difficulty. After the time budget the closest valid candidate is returned.
import { parseLevel } from './engine.js';
import { makeRng, randInt, generateCandidate } from './generator.js';
import { solve, guidedEffort } from './analyze.js';
import { classify } from './classify.js';

export const SIZES = ['small', 'medium', 'large'];
export const FEATURES = ['color', 'ice', 'arrow', 'tele', 'hole', 'door'];
export const DIFFICULTIES = ['mixed', 'easy', 'medium', 'hard', 'expert', 'master']; // 'mixed' prefers hard to master
export const DEFAULTS = { size: 'medium', difficulty: 'mixed', feats: [] };

const SIZE_CFG = {
  small: { w: [6, 8], h: [6, 8], boxes: [1, 2, 2, 3], maxStates: 150000 },
  medium: { w: [8, 10], h: [7, 9], boxes: [2, 3, 3, 4], maxStates: 300000 },
  large: { w: [9, 11], h: [8, 10], boxes: [2, 3, 4, 4, 5], maxStates: 400000 },
};
// chance for each target tier (Easy..Master) when difficulty is "mixed"
const MIXED = [0.04, 0.08, 0.3, 0.33, 0.25];
const pick = (rng, a) => a[Math.floor(rng() * a.length)];

export function targetTier(rng, difficulty) {
  const i = DIFFICULTIES.indexOf(difficulty);
  if (i > 0) return i; // easy = 1 ... master = 5
  let r = rng();
  for (let t = 0; t < MIXED.length; t++) { r -= MIXED[t]; if (r < 0) return t + 1; }
  return 5;
}

// easier = how many boxes/rows/columns to drop: raised automatically when too many candidates fail verification
export function configFor(rng, { size, feats }, target = 3, easier = 0) {
  const sc = SIZE_CFG[size] ?? SIZE_CFG.medium;
  const boxes = Math.max(1, pick(rng, target >= 4 ? sc.boxes.slice(-2) : sc.boxes) - easier); // harder targets: more boxes
  let mech, colors;
  if (feats.length) {
    mech = feats.filter((f) => f !== 'color');
    colors = feats.includes('color') && boxes >= 2 ? randInt(rng, 2, Math.min(3, boxes)) : 0;
  } else {
    const pool = ['ice', 'ice', 'arrow', 'arrow', 'hole', 'hole', 'door', 'door', 'door', 'tele'];
    mech = [];
    const n = pick(rng, [0, 1, 1, 2, 2, 3]);
    for (let tries = 0; tries < 20 && mech.length < n; tries++) { const m = pick(rng, pool); if (!mech.includes(m)) mech.push(m); }
    colors = boxes >= 2 && rng() < 0.3 ? randInt(rng, 2, Math.min(3, boxes)) : 0;
  }
  return {
    w: Math.max(6, randInt(rng, sc.w[0], sc.w[1]) - easier), h: Math.max(6, randInt(rng, sc.h[0], sc.h[1]) - easier),
    boxes, mech, colors,
    pulls: randInt(rng, 4 + boxes * 3, 12 + boxes * 9),
    density: 0.03 + rng() * 0.15,
  };
}

// params: { size, difficulty, feats }, opts: { seed, budgetMs, shouldStop(), onProgress(tries) }
// Returns { rows, par, pushes, states, boxes, used, score, tier, label, exact, tries } or null when stopped early.
export function generateLevel(params, opts = {}) {
  const p = { ...DEFAULTS, ...params };
  const rng = makeRng(opts.seed ?? (Math.random() * 2 ** 32) >>> 0);
  const budget = opts.budgetMs ?? 7000;
  const sc = SIZE_CFG[p.size] ?? SIZE_CFG.medium;
  const target = targetTier(rng, p.difficulty);
  const t0 = Date.now();
  const seen = new Set();
  let best = null, tries = 0, failed = 0; // failed = candidates since the last valid one
  while (!(best?.exact) && (Date.now() - t0 < budget || !best)) {
    if (opts.shouldStop?.()) return null;
    if (Date.now() - t0 > budget * 3) break; // never hang when nothing valid shows up
    const cfg = configFor(rng, p, target, Math.min(3, Math.max(Math.floor(failed / 40), best ? 0 : Math.floor((Date.now() - t0) / (budget * 0.6)))));
    const rows = generateCandidate(rng, cfg);
    tries++;
    if (tries % 10 === 0) opts.onProgress?.(tries);
    if (!rows) continue;
    const key = rows.join('\n');
    if (seen.has(key)) continue;
    seen.add(key);
    const L = parseLevel(rows);
    if (L.errors.length) continue;
    const r = solve(L, { maxStates: sc.maxStates });
    if (!r.solvable || r.moves < 4) { failed++; continue; }
    failed = 0;
    const wanted = L.mech.filter((m) => m !== 'color');
    if (wanted.some((m) => !r.used.includes(m))) continue;
    if (p.feats.includes('color') && !r.used.includes('color')) continue;
    if (p.feats.some((f) => f !== 'color' && !L.mech.includes(f))) continue;
    const c = classify({ states: r.states, pushes: r.pushes, boxes: L.start.bp.length, used: r.used, guided: guidedEffort(L).expanded });
    const dist = Math.abs(c.tier - target);
    if (!best || dist < best.dist) {
      best = { rows, par: r.moves, pushes: r.pushes, states: r.states, boxes: L.start.bp.length, used: r.used, ...c, dist, exact: p.difficulty === 'mixed' ? c.tier >= target && c.tier <= target + 1 : dist === 0 };
    }
  }
  if (!best) return null;
  const { dist, ...out } = best;
  return { ...out, tries };
}
