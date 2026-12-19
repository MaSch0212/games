// The campaign's plan (spec "Campaign"): a chapter per feature, each a few levels that teach it alone and then Easy up
// to Hard or Expert with everything met so far; a challenge chapter; then a tail of Hard to Master levels. The build
// (tools/hive/build-levels.mjs) fills each slot with a generated level and keeps it by its key.

/** The chapters in play order: the help card each opens with and the features it adds. */
export const CHAPTERS = [
  { id: 'basics', adds: ['count'] },
  { id: 'radius', adds: ['radius'] },
  { id: 'line', adds: ['line'] },
  { id: 'together', adds: ['together'] },
  { id: 'apart', adds: ['apart'] },
  { id: 'hidden', adds: ['hidden'] },
  { id: 'lineRun', adds: ['lineRun'] },
  { id: 'hole', adds: ['hole'] },
  { id: 'patch', adds: ['patch'] },
  { id: 'challenge', adds: [] },
];

/** Board sizes per tier (smaller to larger within a chapter). */
export const SIZES = {
  1: [[7, 5], [8, 6], [10, 7], [12, 8]],
  2: [[10, 7], [12, 8], [14, 9]],
  3: [[14, 9], [16, 10], [18, 10]],
  4: [[18, 10], [20, 11], [22, 12]],
  5: [[22, 12], [26, 14], [33, 17]],
};
const TEACH = [[8, 6], [9, 7], [10, 7]];
/** Tiers of each feature chapter after its teaching levels. */
const STEPS = {
  basics: [1, 1, 1, 2, 2],
  radius: [1, 2, 2, 3, 3],
  line: [1, 2, 2, 3, 3],
  together: [2, 2, 3, 3],
  apart: [2, 3, 3, 4],
  hidden: [2, 3, 3, 4],
  lineRun: [2, 3, 3, 4],
  hole: [2, 3, 3, 4, 4],
  patch: [1, 2, 2, 3, 3],
};
const CHALLENGE = [3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5];

/**
 * The tail's tier at `i` of `n`: Hard and Expert at first, more Master towards the end, and every sixth level a breather
 * (Medium, then Hard, by turns) as a pause from the hard ones.
 */
export function tailTier(i, n) {
  if (i % 6 === 5) return Math.floor(i / 6) % 2 === 0 ? 2 : 3;
  const p = i / Math.max(1, n);
  const pool = p < 0.3 ? [3, 4, 3, 4, 5] : p < 0.65 ? [4, 5, 3, 4, 5] : [5, 4, 5, 5, 4];
  return pool[(i - Math.floor(i / 6)) % 5];
}

/**
 * The slots in play order: { key, chapter, tier, w, h, features, teach? }. `tail` adds that many Hard to Master levels
 * after the challenge (all features, sizes and tiers mixed by a fixed pattern).
 */
export function campaignSlots(tail = 0) {
  const slots = [];
  const have = [];
  for (const ch of CHAPTERS) {
    have.push(...ch.adds);
    // the challenge keeps to what came before patches (they came later, and its levels were built before them)
    const features = ch.id === 'challenge' ? have.filter((f) => f !== 'patch') : [...have];
    if (ch.id === 'challenge') {
      CHALLENGE.forEach((tier, i) => {
        const sizes = SIZES[tier], last = i >= CHALLENGE.length - 2;
        const [w, h] = last ? [33, 17] : sizes[i % sizes.length];
        slots.push({ key: `challenge-${i + 1}`, chapter: ch.id, tier, w, h, features });
      });
      continue;
    }
    // teaching levels: tiny, Easy (Medium for what needs two clues together), only this chapter's feature besides counts
    if (ch.id === 'basics') {
      [[7, 5], [8, 6]].forEach(([w, h], i) => slots.push({ key: `basics-t${i + 1}`, chapter: ch.id, tier: 1, w, h, features: ['count'] }));
    } else {
      const feat = ch.adds[0];
      const base = feat === 'lineRun' || feat === 'hole' ? ['count', 'line', feat] : ['count', feat];
      const tier = feat === 'hidden' || feat === 'lineRun' || feat === 'hole' ? 2 : 1;
      [0, 1].forEach((i) => slots.push({ key: `${ch.id}-t${i + 1}`, chapter: ch.id, tier, w: TEACH[i][0], h: TEACH[i][1], features: base, teach: feat }));
    }
    const steps = STEPS[ch.id];
    steps.forEach((tier, i) => {
      const sizes = SIZES[tier];
      const [w, h] = sizes[Math.min(sizes.length - 1, Math.floor((i / steps.length) * sizes.length))];
      slots.push({ key: `${ch.id}-${i + 1}`, chapter: ch.id, tier, w, h, features });
    });
  }
  const all = [...have];
  for (let i = 0; i < tail; i++) {
    const tier = tailTier(i, tail);
    const sizes = SIZES[tier];
    const [w, h] = sizes[(i * 7 + 3) % sizes.length];
    // most levels use most features: drop one or two now and then, never counts
    const drop = [null, 'hole', 'patch', 'lineRun', 'radius', null, 'hidden', i % 20 < 10 ? 'together' : 'apart', null, 'line'][i % 10];
    const features = all.filter((f) => f !== drop && !(drop === 'line' && (f === 'lineRun' || f === 'hole')));
    slots.push({ key: `tail-${i + 1}`, chapter: 'tail', tier, w, h, features });
  }
  return slots;
}
