// The campaign's plan: what each of its 710 levels has to be. The build (tools/marbles/build-levels.mjs) fills each slot with a
// generated level and keeps it by its key.
//
// First a chapter for plain boxes and one per extra: three lessons on tiny boards that show the extra alone, then seven levels
// from Easy to Hard with it, the later ones together with an extra met before. Then waves of 20 levels with every extra
// mixed, each about as often as the others: each wave rises from easier to a hard end and starts and ends a little harder than the one before.
import { tierOf } from './classify.js';
import { drawFeatures, FEATURES } from './features.js';
import { makeRng } from './random.js';

/** How many levels the campaign has (as many as the other games'). */
export const LENGTH = 710;
export const CHAPTERS = ['basics', ...FEATURES];
export const WAVE = 20;

/** The score a slot aims at (classify.js), by how its chapter's steps rise. */
const STEPS = [4, 5.4, 7.4, 8.4, 9.4, 11.6, 13];
const small = (boxes, sides, colors, room, full = 0) => ({ boxes, sides, colors, lanes: [2, 3], room, amount: 1, full });
/** The first levels of all: from three boxes on, the rules one at a time. */
const FIRST = [
  { aim: 0.6, plan: small([3, 3], [[3, 1]], [3, 3], [4, 4]) }, { aim: 1, plan: small([4, 6], [[3, 2]], [2, 3], [4, 4], 1) },
  { aim: 1.8, plan: small([6, 8], [[3, 3], [4, 2]], [3, 3], [4, 4], 1) },
];
/** A lesson's board: tiny, few boxes, so the extra is what it is about. */
const TEACH = [
  { aim: 1.2, plan: small([5, 7], [[3, 2], [3, 3]], [2, 3], [4, 5]) }, { aim: 2, plan: small([6, 9], [[3, 3], [4, 3]], [3, 3], [4, 5], 1) },
  { aim: 3, plan: small([8, 12], [[4, 3], [3, 4], [4, 4]], [3, 4], [4, 6], 1) },
];
/** How near a score may be to its tier's ends, so the level made is of the tier the plan says. */
const LOW = [0, 0, 7.2, 11.2, 15.2, 19.1], HIGH = [0, 5.8, 9.8, 13.8, 17.8, 22];

/** The slots in play order: { key, chapter, wave?, tier, aim, features, teach?, plan? } (plan: what replaces the tier's own, generator.js PLAN). */
export function campaignSlots(length = LENGTH) {
  const slots = [], used = Object.fromEntries(FEATURES.map((f) => [f, 0]));
  /** `n` extras of `from`, those used least so far first, with some chance so that they do not go in turns. */
  const least = (rng, n, from) => {
    const order = new Map(from.map((f) => [f, used[f] + 4 * rng()])), out = [...from].sort((a, b) => order.get(a) - order.get(b)).slice(0, n);
    return FEATURES.filter((f) => out.includes(f));
  };
  const add = (slot) => { slots.push(slot); for (const f of slot.features) used[f]++; };
  CHAPTERS.forEach((chapter, c) => {
    const own = c ? [chapter] : [], met = FEATURES.slice(0, Math.max(0, c - 1));
    (c ? TEACH : FIRST).forEach((p, i) => add({ key: `${chapter}-t${i + 1}`, chapter, tier: 1, aim: p.aim, features: own, teach: chapter, plan: p.plan }));
    STEPS.forEach((aim, i) => {
      const more = i >= 4 ? least(makeRng(104729 * c + i), 1, met) : [];
      add({ key: `${chapter}-${i + 1}`, chapter, tier: tierOf(aim), aim, features: FEATURES.filter((f) => own.includes(f) || more.includes(f)) });
    });
  });
  const n = length - slots.length, waves = Math.ceil(n / WAVE);
  for (let i = 0; i < n; i++) {
    const wave = Math.floor(i / WAVE), k = i % WAVE, q = waves > 1 ? wave / (waves - 1) : 1, last = Math.min(WAVE, n - wave * WAVE) - 1;
    // from the wave's start to its end, two steps up and one back; the campaign's last level is the hardest
    const low = 5.5 + 8 * q, high = 13 + 9 * q, back = k % 3 === 2 && k < last ? 1.6 : 0;
    const rng = makeRng(7919 * (i + 1)), aim = Math.round((low + ((high - low) * k) / Math.max(1, last) - back) * 10) / 10, t = tierOf(aim);
    add({ key: `wave-${wave + 1}-${k + 1}`, chapter: 'waves', wave: wave + 1, tier: t, aim: Math.min(Math.max(aim, LOW[t]), HIGH[t]), features: least(rng, drawFeatures(rng, Math.max(2, t)).length, FEATURES) });
  }
  return slots;
}
