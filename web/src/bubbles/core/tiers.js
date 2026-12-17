// Bubbles: what each difficulty is generated from, shared by the campaign build (tools/bubbles/build-levels.mjs), the
// Endless mode and the segments of Zen and Rush.
import { classify } from './classify.js';
import { initialState, loadLevel } from './engine.js';
import { makeLevel } from './generator.js';

/**
 * Per tier (Easy to Master): rows, colours, clumpiness, holes, the shots beyond par (a share of par, at least `min`)
 * and the fewest shots a level must need (`par`).
 */
export const TIERS = [
  { rows: [5, 7], colors: [3, 3], clump: [0.55, 0.7], holes: 0.03, slack: 0.6, min: 6, par: 3 },
  { rows: [7, 9], colors: [4, 4], clump: [0.45, 0.6], holes: 0.04, slack: 0.45, min: 5, par: 6 },
  { rows: [10, 13], colors: [4, 5], clump: [0.4, 0.55], holes: 0.05, slack: 0.35, min: 4, par: 10 },
  { rows: [13, 16], colors: [5, 5], clump: [0.35, 0.5], holes: 0.05, slack: 0.25, min: 4, par: 14 },
  { rows: [16, 20], colors: [5, 6], clump: [0.3, 0.45], holes: 0.04, slack: 0.25, min: 5, par: 18 },
];
export const LABELS = ['Easy', 'Medium', 'Hard', 'Expert', 'Master'];

export const pick = ([a, b], u) => a + (b - a) * u;

/** The generator settings of a candidate for `tier` from `seed` (the same seed always gives the same settings). */
export function settingsFor(tier, seed) {
  const cfg = TIERS[tier - 1];
  const u = (k) => ((seed * 2654435761 + k * 40503) >>> 0) / 4294967296;
  return {
    seed, rows: Math.round(pick(cfg.rows, u(1))), colors: Math.round(pick(cfg.colors, u(2))), clump: pick(cfg.clump, u(3)),
    holes: cfg.holes, mirror: u(4) < 0.5, ragged: 0.15,
  };
}

/**
 * A candidate level for `tier` from `seed`: generated, solved (narrow search: fast), given its shots and classified.
 * Null when it does not need enough shots for the tier or the solver found nothing. Its own tier may differ from
 * the one asked for: `level.tier` says what it is.
 */
export function candidate(tier, seed, { beam = 120 } = {}) {
  const cfg = TIERS[tier - 1];
  const settings = settingsFor(tier, seed);
  const lv = makeLevel(settings, { beam, slack: 0 });
  if (!lv || lv.par < cfg.par) return null;
  lv.shots = lv.par + Math.max(cfg.min, Math.round(lv.par * cfg.slack));
  const L = loadLevel(lv);
  const k = classify(L, initialState(L));
  return { cols: lv.cols, seed, rows: lv.rows, shots: lv.shots, par: lv.par, score: k.score, tier: k.tier, label: k.label, solution: lv.solution, winRate: k.winRate };
}
