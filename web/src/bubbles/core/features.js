// Bubbles: the special features. What a feature level asks for per tier, and the chapter layout of the campaign
// (tools/bubbles/build-levels.mjs builds it; generator.js makes each level). Plain JS, deterministic from the seed.
import * as E from './engine.js';

/** The features with a chapter, in play order (turned line breakers go after `breaker` once they exist). */
export const FEATURES = ['stone', 'blast', 'breaker', 'wild', 'pegs'];

/**
 * How many of a special a level asks for, per tier (Easy..Master) as [min, max]; fewer survive the prune (round 2:
 * blast 1.3-1.9 of 1-2 asked, breaker 1.1-1.4, rainbow 2.0-2.3 of 1-3). Stones are not pruned.
 */
export const COUNT = {
  stone: [[2, 3], [2, 4], [3, 5], [3, 5], [4, 6]],
  blast: [[1, 2], [2, 3], [2, 3], [2, 3], [2, 4]], // two or more can make a chain (specials.js: PLACE.blast.cluster)
  breaker: [[1, 1], [1, 2], [1, 2], [1, 2], [2, 2]],
  wild: [[1, 2], [1, 3], [2, 3], [2, 3], [2, 3]],
  pegs: [[1, 1], [1, 2], [2, 2], [2, 2], [2, 3]],
};
/**
 * What a feature asks of compose, with a chance: stone levels get the stone-hook ceiling (stones in the ceiling row: a
 * look); row-breaker levels a full-width shape (rows of 5+ bubbles to put a breaker in).
 */
export const COMPOSE_FOR = { stone: { force: { ceil: 'hooks' }, chance: 0.4 }, breaker: { force: { layout: 'shape' }, chance: 0.6 } };
/** Big bombs: in about one level in BOMB_SHARE from the middle of the campaign on (never in a tutorial), at most one. */
export const BOMB_SHARE = 0.25;

/**
 * The chapter layout. Every feature chapter: a tutorial level, then levels from Easy up; the last two mix the feature
 * with one feature from an earlier chapter (one of it). Basics and the challenge are plain (bombs aside).
 */
export const CHAPTER = {
  basics: { tiers: [1, 1, 1, 2, 2, 2, 2, 3] },
  feature: { tiers: [1, 1, 2, 2, 3, 3, 4, 4], mixFrom: 6 }, // slot 0 is the tutorial
  challenge: { tiers: [3, 3, 4, 4, 4, 5, 5, 5, 5, 5] },
};

/** The tutorial level of a feature: fits on one screen, one special (pegs: one), shown early and worth the most. */
export const TUTORIAL = {
  maxRows: E.LOW_ROW + 1, // the whole level on the first screen
  rows: [8, 11],
  count: 1,
  within: 3, // the solution sets it off within its first `within` shots
  minShare: 0.3, // and that shot earns at least this share of the solution's points (or is its biggest shot)
};

/** The campaign's slots in play order: { chapter, tier, feature, mix, tutorial, bomb, stones } (bomb: gets one). */
export function campaignSlots(seed = 1) {
  const slots = [];
  // the basics come before the stones' chapter: no stones there (the composer uses them as a look and in anchor
  // ceilings everywhere else)
  for (const tier of CHAPTER.basics.tiers) slots.push({ chapter: 'basics', tier, feature: null, stones: false });
  FEATURES.forEach((feature, k) => CHAPTER.feature.tiers.forEach((tier, i) => {
    const mix = i >= CHAPTER.feature.mixFrom && k > 0 ? FEATURES[(k - 1 + i) % k] : null; // an earlier feature
    slots.push({ chapter: feature, tier, feature, mix, tutorial: i === 0 });
  }));
  for (const tier of CHAPTER.challenge.tiers) slots.push({ chapter: 'challenge', tier, feature: null });
  // bombs: one slot in `every` from the middle on, spread (phase from the seed)
  const every = Math.round(1 / BOMB_SHARE), half = Math.floor(slots.length / 2), phase = Math.floor(E.rand(seed >>> 0)[1] * every);
  let n = 0;
  for (let i = half; i < slots.length; i++) if (!slots[i].tutorial && slots[i].tier >= 2 && n++ % every === phase) slots[i].bomb = true;
  return slots;
}

/** The counts a level asks for: { [feature]: n } from COUNT (u from the seed), a mixed-in feature gets one. */
export function wantFor(feature, tier, seed, { mix = null, bomb = false, tutorial = false } = {}) {
  const u = E.rand((seed * 2246822519) >>> 0)[1];
  const want = {};
  if (feature) { const [a, b] = COUNT[feature][tier - 1]; want[feature] = tutorial ? TUTORIAL.count : a + Math.floor(u * (b - a + 1)); }
  if (mix) want[mix] = 1;
  if (bomb) want.bomb = 1;
  return want;
}
