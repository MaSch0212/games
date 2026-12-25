// The campaign's plan: a chapter for the basics (points, soon also collecting) and one for each other
// feature, which it teaches alone, then waves that mix them; after those, chapters for what comes late, and waves with that. tools/jewels/build-levels.mjs makes a level for each slot.
const EARLY = ['basics', 'collect', 'frost', 'puzzle', 'stone', 'chain', 'keys', 'turn', 'fuse'], LATE = ['lantern', 'treasure'];
export const CHAPTERS = [...EARLY, ...LATE];
const CHAPTER_TIERS = [1, 1, 1, 2, 2, 1, 2, 3, 2, 3];
/** From which slot on the basics ask for jewels to collect too, by turns: ten levels of points alone were dull. */
const VARIED = 3;
const WAVES = 12, LATE_WAVES = 2, WAVE_TIERS = [2, 2, 3, 2, 3, 4, 3, 4, 3, 5];
/** Pairs that play well together; the waves go through them in turn. */
const MIXES = [['collect', 'stone'], ['frost', 'chain'], ['turn', 'collect'], ['keys', 'stone'], ['frost', 'fuse'], ['turn', 'frost'], ['collect', 'chain'], ['keys', 'frost'], ['stone', 'fuse', 'collect'], ['turn', 'stone'], ['frost', 'stone', 'chain']];
const LATE_MIXES = [['treasure', 'collect'], ['lantern', 'turn'], ['treasure', 'chain'], ['lantern', 'collect'], ['treasure', 'turn'], ['lantern', 'stone'], ['treasure', 'lantern']];

/** The slots in play order: { chapter, tier, features }. The last level of each wave is a puzzle (of four swaps at most: more is no casual game), but not before a chapter or at the very end. */
export function campaignSlots() {
  const slots = [];
  const teach = (chapter) => CHAPTER_TIERS.forEach((tier, i) => {
    const own = chapter === 'basics' ? [] : [chapter], points = ['basics', 'turn', 'fuse'].includes(chapter);
    slots.push({ chapter, tier, features: points && i >= VARIED && i % 2 ? [...own, 'collect'] : own });
  });
  const mix = (from, count, mixes) => {
    for (let w = from; w < from + count; w++) WAVE_TIERS.forEach((tier, i) => {
      const puzzle = i === 4 || (i === 9 && w < from + count - 1);
      slots.push({ chapter: 'mixed', tier: puzzle ? Math.min(3, 2 + Math.floor(w / 5)) : tier, features: puzzle ? ['puzzle'] : mixes[(w * 3 + i) % mixes.length] });
    });
  };
  EARLY.filter((c) => c !== 'collect').forEach(teach);
  mix(0, WAVES, MIXES);
  LATE.forEach(teach);
  mix(WAVES, LATE_WAVES, LATE_MIXES);
  return slots;
}
