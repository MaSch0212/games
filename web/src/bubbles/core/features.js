// Bubbles: the special features. What a feature level asks for per tier, and the chapter layout of the campaign
// (tools/bubbles/build-levels.mjs builds it; generator.js makes each level). Plain JS, deterministic from the seed.
import * as E from './engine.js';

/** The features with a chapter, in play order. */
export const FEATURES = ['stone', 'blast', 'breaker', 'wild', 'pegs'];
/**
 * The features added later (2026-12-18): their chapters come after the challenge, so the levels before them keep
 * their places (and ids).
 */
export const LATER = ['cloud', 'turn', 'countdown', 'chameleon', 'ice', 'clear', 'paint', 'key', 'firefly', 'powers'];
/**
 * Chapters that are no special bubble of their own to mix into other levels: the fireflies are a goal, the powers the
 * power meter (on in every level of its chapter).
 */
export const NO_MIX = ['firefly', 'powers'];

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
  cloud: [[1, 1], [1, 2], [1, 2], [2, 2], [2, 3]],
  turn: [[1, 1], [1, 2], [1, 2], [2, 2], [2, 2]],
  countdown: [[1, 1], [1, 2], [2, 2], [2, 3], [2, 3]],
  chameleon: [[1, 2], [1, 2], [2, 3], [2, 3], [2, 4]],
  ice: [[1, 1], [1, 2], [1, 2], [2, 2], [2, 3]], // clusters of 1 to 3
  clear: [[1, 2], [1, 2], [2, 3], [2, 3], [2, 4]],
  paint: [[1, 1], [1, 1], [1, 1], [1, 2], [1, 2]],
  key: [[1, 1], [1, 1], [1, 1], [1, 2], [1, 2]], // keys; each with 1 or 2 locks
  firefly: [[4, 5], [5, 6], [5, 7], [6, 8], [7, 9]],
};
/** A countdown's number when the level starts, per tier as [min, max]: fewer shots on harder levels. */
export const COUNTDOWN = [[6, 8], [5, 7], [4, 6], [4, 5], [3, 5]];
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
  const all = [...FEATURES, ...LATER];
  LATER.forEach((feature, n) => CHAPTER.feature.tiers.forEach((tier, i) => {
    const k = FEATURES.length + n;
    // the first later chapters mix as they always did (their levels keep their places); from ice on a chapter mixes
    // the two special bubbles before it
    const earlier = all.slice(0, k).filter((f) => !NO_MIX.includes(f));
    const mix = i < CHAPTER.feature.mixFrom ? null : k <= all.indexOf('chameleon') ? all[(k - 1 + i) % k] : earlier[earlier.length - 1 - (i - CHAPTER.feature.mixFrom)];
    slots.push({ chapter: feature, tier, feature, mix, tutorial: i === 0, ...(feature === 'powers' ? { powers: true } : {}) });
  }));
  // bombs: one slot in `every` from the middle on, spread (phase from the seed)
  // (the middle of the campaign as it was before the later chapters, so the bombs of the levels there stay put)
  const first = CHAPTER.basics.tiers.length + FEATURES.length * CHAPTER.feature.tiers.length + CHAPTER.challenge.tiers.length;
  const every = Math.round(1 / BOMB_SHARE), half = Math.floor(first / 2), phase = Math.floor(E.rand(seed >>> 0)[1] * every);
  let n = 0;
  for (let i = half; i < slots.length; i++) if (!slots[i].tutorial && slots[i].tier >= 2 && n++ % every === phase) slots[i].bomb = true;
  return slots;
}

/** The counts a level asks for: { [feature]: n } from COUNT (u from the seed), a mixed-in feature gets one. */
export function wantFor(feature, tier, seed, { mix = null, bomb = false, tutorial = false } = {}) {
  const u = E.rand((seed * 2246822519) >>> 0)[1];
  const want = {};
  if (feature && COUNT[feature]) { const [a, b] = COUNT[feature][tier - 1]; want[feature] = tutorial ? TUTORIAL.count : a + Math.floor(u * (b - a + 1)); }
  if (mix) want[mix] = 1;
  if (bomb) want.bomb = 1;
  return want;
}

/** Levels of a feature made bigger than their tier's (rows and bubbles): the fireflies, spread through a longer level. */
export const SIZE_FOR = { firefly: 1.3 };
