// The campaign's plan: a chapter for the basics and one for each feature, which it teaches alone, then waves that mix
// them; after those, chapters for what comes late. tools/jewels/build-levels.mjs makes a level for each slot.
const EARLY = ['basics', 'collect', 'frost', 'puzzle', 'stone', 'chain', 'keys', 'turn', 'fuse'], LATE = ['lantern'];
export const CHAPTERS = [...EARLY, ...LATE];
const CHAPTER_TIERS = [1, 1, 1, 2, 2, 1, 2, 3, 2, 3];
const WAVES = 11, WAVE_TIERS = [2, 2, 3, 2, 3, 4, 3, 4, 3, 5];
/** Pairs that play well together; a wave goes through them in turn. */
const MIXES = [['collect', 'stone'], ['frost', 'chain'], ['turn', 'collect'], ['keys', 'stone'], ['frost', 'fuse'], ['turn', 'frost'], ['collect', 'chain'], ['keys', 'frost'], ['stone', 'fuse', 'collect'], ['turn', 'stone'], ['frost', 'stone', 'chain']];

/** The slots in play order: { chapter, tier, features }. The last level of each wave but the final one is a puzzle. */
export function campaignSlots() {
  const slots = [];
  const teach = (chapter) => CHAPTER_TIERS.forEach((tier) => slots.push({ chapter, tier, features: chapter === 'basics' ? [] : [chapter] }));
  EARLY.forEach(teach);
  for (let w = 0; w < WAVES; w++) WAVE_TIERS.forEach((tier, i) => {
    const puzzle = i === 4 || (i === 9 && w < WAVES - 1);
    slots.push({ chapter: 'mixed', tier: puzzle ? Math.min(5, 2 + Math.floor(w / 3)) : tier, features: puzzle ? ['puzzle'] : MIXES[(w * 3 + i) % MIXES.length] });
  });
  LATE.forEach(teach);
  return slots;
}
