// Bubbles: what each difficulty is generated from, shared by the campaign build (tools/bubbles/build-levels.mjs), the
// Endless mode and the segments of Zen and Rush.
import { classify } from './classify.js';
import { featuresOf, initialState, loadLevel, rand, shoot, swapped } from './engine.js';
import { makeLevel } from './generator.js';

/**
 * Per tier (Easy to Master): rows (long levels are more common than short ones; wide shapes get fewer), colours,
 * clumpiness, noise and grain (pattern size) of the colours, the share of lone bubbles kept (below the ceiling row), holes, the shots beyond
 * par (a share of par, at least `min`) and the fewest shots a level must need (`par`).
 */
export const TIERS = [
  { rows: [7, 20], colors: [3, 3], clump: [0.55, 0.7], noise: 0.02, lone: 0, grain: 1.2, width: 0.9, holes: 0.02, slack: 0.6, min: 6, par: 3 },
  { rows: [9, 20], colors: [4, 4], clump: [0.45, 0.6], noise: 0.06, lone: 0.1, grain: 1, width: 1, holes: 0.03, slack: 0.45, min: 5, par: 4 },
  { rows: [12, 24], colors: [4, 5], clump: [0.4, 0.55], noise: 0.1, lone: 0.2, grain: 0.8, width: 1.2, holes: 0.04, slack: 0.35, min: 4, par: 6 },
  { rows: [14, 26], colors: [5, 5], clump: [0.35, 0.5], noise: 0.14, lone: 0.3, grain: 0.65, width: 1.35, holes: 0.04, slack: 0.25, min: 4, par: 9 },
  { rows: [16, 30], colors: [5, 6], clump: [0.3, 0.45], noise: 0.18, lone: 0.35, grain: 0.55, width: 1.5, holes: 0.04, slack: 0.25, min: 5, par: 12 },
];
/** How often each shape and colour pattern comes up (generator.js). */
const SHAPE_WEIGHTS = [
  { block: 0.04, pillar: 0.2, funnel: 0.12, wave: 0.14, beads: 0.16, twin: 0.08, snake: 0.14, strands: 0.12 },
  { block: 0.06, pillar: 0.12, funnel: 0.14, wave: 0.16, beads: 0.16, twin: 0.12, snake: 0.1, strands: 0.14 },
  { block: 0.14, funnel: 0.14, wave: 0.2, beads: 0.14, twin: 0.18, snake: 0.04, strands: 0.16 },
  { block: 0.22, funnel: 0.1, wave: 0.22, beads: 0.12, twin: 0.2, strands: 0.14 },
  { block: 0.28, funnel: 0.08, wave: 0.22, beads: 0.08, twin: 0.22, strands: 0.12 },
];
const PATTERN_WEIGHTS = [
  { clumps: 0.25, bands: 0.2, stripes: 0.12, chevrons: 0.15, rings: 0.14, checker: 0.14 },
  { clumps: 0.25, bands: 0.1, stripes: 0.14, chevrons: 0.17, rings: 0.17, checker: 0.17 },
  { clumps: 0.28, stripes: 0.16, chevrons: 0.18, rings: 0.18, checker: 0.2 },
  { clumps: 0.28, stripes: 0.16, chevrons: 0.18, rings: 0.18, checker: 0.2 },
  { clumps: 0.28, stripes: 0.16, chevrons: 0.18, rings: 0.18, checker: 0.2 },
];
/** Wide shapes hold more bubbles per row: they get this share of the rows. */
const WIDE = { block: 0.55, funnel: 0.8, strands: 1, wave: 0.8 };
const choose = (weights, u) => {
  for (const [k, w] of Object.entries(weights)) { u -= w; if (u < 0) return k; }
  return Object.keys(weights)[0];
};

export const LABELS = ['Easy', 'Medium', 'Hard', 'Expert', 'Master'];

/**
 * The special features (docs/bubbles-feature-ideas.md, ideas 1 to 6), each with its own chapter of the campaign: how
 * many of it a level gets (fewer in the easy levels).
 */
export const FEATURES = ['stone', 'blast', 'breaker', 'wild', 'pegs', 'portals'];
const FEATURE_COUNT = { stone: [2, 5], blast: [1, 3], breaker: [1, 3], wild: [2, 4], pegs: [1, 2], portals: [1, 1] };

export const pick = ([a, b], u) => a + (b - a) * u;

/** A colour pattern for a tier (Zen and Rush segments use them too). */
export const patternFor = (tier, u) => choose(PATTERN_WEIGHTS[tier - 1], u);

/** The generator settings of a candidate for `tier` from `seed` (the same seed always gives the same settings). */
export function settingsFor(tier, seed, feature = null) {
  const cfg = TIERS[tier - 1];
  const u = (k) => rand((seed * 2654435761) ^ Math.imul(k, 0x9e3779b9))[1]; // a number of its own per setting
  const shape = choose(SHAPE_WEIGHTS[tier - 1], u(5)), pattern = choose(PATTERN_WEIGHTS[tier - 1], u(6));
  const rows = Math.round(pick(cfg.rows, Math.sqrt(u(1))) * (WIDE[shape] ?? 1)); // sqrt: long levels more often
  return {
    seed, rows: Math.max(5, rows), colors: Math.round(pick(cfg.colors, u(2))), clump: pick(cfg.clump, u(3)),
    holes: cfg.holes, mirror: u(4) < 0.7, ragged: 0.15, shape, pattern, noise: cfg.noise, lone: cfg.lone, grain: cfg.grain, width: cfg.width,
    features: feature ? { [feature]: Math.round(pick(FEATURE_COUNT[feature], Math.min(1, u(7) * 0.6 + (tier - 1) * 0.2))) } : {},
  };
}

/**
 * A candidate level for `tier` from `seed`: generated, solved (narrow search: fast), given its shots and classified.
 * Null when it does not need enough shots for the tier or the solver found nothing. Its own tier may differ from
 * the one asked for: `level.tier` says what it is.
 */
export function candidate(tier, seed, { beam = 120, feature = null } = {}) {
  const cfg = TIERS[tier - 1];
  const settings = settingsFor(tier, seed, feature);
  const lv = makeLevel(settings, { beam, slack: 0 });
  if (!lv || lv.par < cfg.par) return null;
  if (feature && !featuresOf(lv).includes(feature)) return null;
  if ((feature === 'pegs' || feature === 'portals') && !usesFixtures(lv, feature)) return null;
  lv.shots = lv.par + Math.max(cfg.min, Math.round(lv.par * cfg.slack));
  const L = loadLevel(lv);
  const k = classify(L, initialState(L));
  return {
    cols: lv.cols, seed, shape: settings.shape, pattern: settings.pattern, rows: lv.rows, ...(lv.pegs ? { pegs: lv.pegs } : {}), ...(lv.portals ? { portals: lv.portals } : {}),
    shots: lv.shots, par: lv.par, score: k.score, tier: k.tier, label: k.label, solution: lv.solution, winRate: k.winRate,
  };
}

/** Whether the solution needs the pegs or the portals: at least two of its shots bounce off a peg or pass a portal. */
export function usesFixtures(def, feature) {
  const L = loadLevel(def);
  let st = initialState(L), n = 0;
  for (const m of def.solution) {
    if (m.swap) st = swapped(st);
    const r = shoot(L, st, m.deg);
    if (!r) return false;
    if (r.path.some((p) => (feature === 'pegs' ? p.peg : p.jump))) n++;
    st = r.state;
  }
  return n >= 2;
}
