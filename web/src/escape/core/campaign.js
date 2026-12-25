// The campaign's plan: what each of its 710 levels has to be. The build (tools/escape/build-levels.mjs) fills each slot with a
// generated level and keeps it by its key.
//
// First a chapter for plain blocks and one per extra: three lessons on tiny fields that show the extra alone, then nine levels
// from Easy to Hard with it, the later ones together with an extra met before. Then waves of 18 levels with every extra
// mixed: each rises from easier to a hard end and starts and ends a little harder than the one before.
import { drawFeatures, FEATURES } from './features.js';
import { makeRng } from './random.js';

/** How many levels the campaign has (as many as Crates' and Hive's). */
export const LENGTH = 710;
export const CHAPTERS = ['basics', ...FEATURES];
export const WAVE = 18;

/** The score a slot aims at (classify.js), by how its chapter's steps rise. */
const STEPS = [3.6, 4.6, 5.4, 6.8, 7.6, 8.6, 9.3, 10.8, 11.8];
/** The first levels of all: from two blocks on, the rules one at a time. */
const FIRST = [
  { sides: [[4, 3]], colors: [2, 2], fill: [0.3, 0.4], big: 3, aim: 1 }, { sides: [[4, 4]], colors: [2, 2], fill: [0.4, 0.5], big: 3, aim: 1.8 },
  { sides: [[4, 4]], colors: [2, 3], fill: [0.45, 0.6], big: 4, aim: 2.8 },
];
/** A lesson's field: tiny, few blocks, so the extra is what it is about. */
const TEACH = [
  { sides: [[4, 4]], colors: [2, 2], fill: [0.35, 0.5], big: 3, aim: 2.4 }, { sides: [[4, 4], [5, 4]], colors: [2, 3], fill: [0.4, 0.55], big: 3, aim: 3.2 },
  { sides: [[5, 4], [4, 5]], colors: [2, 3], fill: [0.45, 0.6], big: 4, aim: 4.2 },
];
const tier = (aim) => (aim < 6 ? 1 : aim < 10 ? 2 : aim < 14 ? 3 : aim < 18.5 ? 4 : 5);

/** The slots in play order: { key, chapter, wave?, tier, aim, features, teach?, plan? } (plan: what replaces the tier's own, generator.js PLAN). */
export function campaignSlots(length = LENGTH) {
  const slots = [];
  CHAPTERS.forEach((chapter, c) => {
    const own = c ? [chapter] : [], met = FEATURES.slice(0, Math.max(0, c - 1));
    (c ? TEACH : FIRST).forEach((p, i) => slots.push({ key: `${chapter}-t${i + 1}`, chapter, tier: 1, aim: p.aim, features: own, teach: chapter, plan: { sides: p.sides, colors: p.colors, fill: p.fill, big: p.big } }));
    STEPS.forEach((aim, i) => {
      const more = i >= 5 && met.length ? [met[(c * 5 + i * 3) % met.length]] : [];
      slots.push({ key: `${chapter}-${i + 1}`, chapter, tier: tier(aim), aim, features: FEATURES.filter((f) => own.includes(f) || more.includes(f)) });
    });
  });
  const n = length - slots.length, waves = Math.ceil(n / WAVE);
  for (let i = 0; i < n; i++) {
    const wave = Math.floor(i / WAVE), k = i % WAVE, q = waves > 1 ? wave / (waves - 1) : 1, last = Math.min(WAVE, n - wave * WAVE) - 1;
    // from the wave's start to its end, two steps up and one back; the campaign's last level is the hardest
    const low = 5 + 8 * q, high = 12 + 10 * q, back = k % 3 === 2 && k < last ? 1.6 : 0;
    const aim = Math.round((low + ((high - low) * k) / Math.max(1, last) - back) * 10) / 10, t = tier(aim);
    // (off a tier's edge, so the level made is of the tier the plan says)
    const inside = Math.min(Math.max(aim, [0, 1, 6.7, 10.7, 14.7, 19.2][t]), [0, 5.3, 9.3, 13.3, 17.8, 23][t]);
    slots.push({ key: `wave-${wave + 1}-${k + 1}`, chapter: 'mixed', wave: wave + 1, tier: t, aim: inside, features: drawFeatures(makeRng(7919 * (i + 1)), Math.max(2, t)) });
  }
  return slots;
}
