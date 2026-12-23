// Bubbles Endless mode: one generated level of a chosen difficulty, made in a web worker within a time budget
// (docs/bubbles-generator.md, round 3: Endless). The light pipeline: the generator's candidate (generator.js) with 8
// casual games; the level is searched once. Fallbacks, step by step:
//   [0, relaxAt) of the budget   every check, and a special feature in some levels (ENDLESS.featureChance)
//   [relaxAt, 1)                 plain bubbles; the best rejected candidate is kept
//   budget over                  the best rejected candidate (exact: false); none solved: a plain candidate, no checks
// A single solve never runs past solveCapMs (the solver's deadline), so one Master candidate cannot eat the budget.
// Deterministic from seed0 and the clock (which candidate wins depends on how many fit in the budget); the random
// seed0 comes from the caller (no Math.random in core/).
import { candidate } from './generator.js';
import { COUNT } from './features.js';
import { rand } from './engine.js';
import { LABELS } from './tiers.js';

export const DIFFICULTIES = ['mixed', 'easy', 'medium', 'hard', 'expert', 'master'];
/** How often "mixed" picks each tier. */
const MIXED = [0.12, 0.25, 0.3, 0.2, 0.13];

export const ENDLESS = {
  budgetMs: [6000, 6000, 6000, 6000, 10000], // per tier: Master needs longer
  relaxAt: 0.6,
  solveCapMs: 2500,
  beam: 120,
  featureChance: [0, 0.35, 0.5, 0.5, 0.5], // per tier: a level gets one feature
  features: ['blast', 'breaker', 'wild', 'stone', 'cloud', 'turn', 'countdown', 'chameleon', 'ice', 'clear', 'paint', 'key', 'firefly'], // pegs stay out of Endless (they need their tutorial first)
  bombChance: [0, 0, 0.15, 0.2, 0.25],
  powers: true, // every Endless level (and the server's daily and holiday levels) has the power meter
  // per tier, the chance a level of this feature is heavy (more of it: blast chains, ice clusters, glass panes); only
  // where a heavy level is cheap enough to find within the budget on a phone, 3 to 5 times slower than a desktop core.
  // Measured with every level heavy, one desktop core, 12 levels (2026-12-19): Easy and Medium p90 0.6 to 4.8 s, 11
  // or 12 of 12 exact; heavy ice on Hard and Expert p90 6 s, 9 and 10 of 12 (too slow for a phone). Heavy is tried
  // only before relaxAt, so a slow device falls back to a normal level of the feature.
  heavy: { ice: [0.35, 0.35, 0, 0, 0], blast: [0.35, 0.35, 0, 0, 0], clear: [0.35, 0.35, 0, 0, 0] },
};

/** The tier to aim for (1-5); `random` gives numbers in [0, 1). */
export function targetTier(random, difficulty) {
  const i = DIFFICULTIES.indexOf(difficulty);
  if (i > 0) return i;
  let u = random();
  for (let t = 0; t < MIXED.length; t++) { u -= MIXED[t]; if (u < 0) return t + 1; }
  return 3;
}

/** The special bubbles a player may choose among: a level has one of the features, and bombs on top. */
export const CUSTOM = ['blast', 'breaker', 'wild', 'stone', 'cloud', 'turn', 'countdown', 'chameleon', 'ice', 'clear', 'paint', 'key', 'firefly', 'bomb'];

/**
 * The light pipeline on one seed: the generator's result (see candidate) for an Endless level of `target`. `choice`
 * (a list from CUSTOM, maybe empty): the level gets one of its features (none: plain bubbles) and bombs if it names
 * them, in every phase; without it the features are drawn by chance (only while `features`). `allow` (Endless Options,
 * "Surprise me"): chance draws from these alone. `pick` ("Only my pick"): as `choice`, but its bombs come in every other
 * level when there is something else to have.
 */
export function lightCandidate(target, seed, { features = true, choice: given = null, allow = null, pick = null, collect = false, tests = true, deadline = Infinity, cfg = ENDLESS } = {}) {
  const u = (k) => rand(((seed * 2654435761) ^ Math.imul(k, 0x9e3779b9)) >>> 0)[1];
  const choice = pick ? pick.filter((f) => f !== 'bomb' || pick.length === 1 || u(16) < 0.5) : given;
  const may = allow ? cfg.features.filter((f) => allow.includes(f)) : cfg.features;
  const own = choice?.filter((f) => f !== 'bomb');
  const feature = own ? (own.length ? own[Math.floor(u(12) * own.length)] : null)
    : features && u(11) < cfg.featureChance[target - 1] ? may[Math.floor(u(12) * may.length)] ?? null : null;
  const bomb = choice ? choice.includes('bomb') : features && (!allow || allow.includes('bomb')) && u(13) < cfg.bombChance[target - 1];
  const heavy = !!feature && features && !collect && u(15) < (cfg.heavy?.[feature]?.[target - 1] ?? 0);
  const count = heavy ? null : feature ? COUNT[feature][target - 1][0] + Math.floor(u(14) * (COUNT[feature][target - 1][1] - COUNT[feature][target - 1][0] + 1)) : null;
  // stones also come in ordinary boards (chains, anchors): a choice without them has none
  const stones = choice ? choice.includes('stone') : !allow || allow.includes('stone');
  // heavy only where ENDLESS.heavy allows it (the profile's heavy counts); otherwise the plain counts
  return candidate(target, seed, { feature, count, heavy, bomb, stones, powers: !!cfg.powers, beam: cfg.beam, mode: 'light', deadline, collect, tests });
}

/**
 * A level for `target` within `budgetMs` (default ENDLESS.budgetMs of the tier): { cols, seed, rows, shots, par,
 * points, stars, solution, tier, label, exact, tries } or null. `now` can be given (tests).
 * `choice`, `allow`, `pick`: see lightCandidate.
 * @param {{ target: number, seed0: number, budgetMs?: number, choice?: string[] | null, allow?: string[] | null, pick?: string[] | null, now?: () => number, onProgress?: (tries: number) => void }} opts
 */
export function generateLevel({ target, seed0, budgetMs = ENDLESS.budgetMs[target - 1], choice = null, allow = null, pick = null, now = () => Date.now(), onProgress, cfg = ENDLESS }) {
  const start = now(), end = start + budgetMs, relax = start + budgetMs * cfg.relaxAt;
  let seed = seed0 >>> 0, best = null, tries = 0;
  const better = (a, b) => !b || a.why.length < b.why.length || (a.why.length === b.why.length && a.level.q > b.level.q);
  const out = (r, exact) => ({ ...r.level, label: LABELS[target - 1], exact, tries });
  while (now() < end) {
    seed = (seed + 1) >>> 0;
    tries++;
    const deadline = Math.min(end, now() + cfg.solveCapMs);
    const relaxed = now() >= relax; // plain bubbles, and every rule judged so a rejected level can still be kept
    const r = lightCandidate(target, seed, { features: !relaxed, choice, allow, pick, collect: relaxed, deadline, cfg });
    onProgress?.(tries);
    if (!r.level) continue;
    if (r.ok) return out(r, true);
    if (better(r, best)) best = r;
  }
  if (best) return out(best, false);
  // nothing solved in time: a plain candidate with no checks and no clock (rare)
  for (let k = 0; k < 20; k++) {
    seed = (seed + 1) >>> 0;
    tries++;
    const r = lightCandidate(target, seed, { features: false, choice, allow, pick, collect: true, tests: false, cfg });
    if (r.level) return out(r, false);
  }
  return null;
}
