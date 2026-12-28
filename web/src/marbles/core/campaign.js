// The campaign's plan: what each of its 710 levels has to be. The build (tools/marbles/build-levels.mjs) fills each slot with a
// generated level and keeps it by its key.
//
// It is built like Hive's: an introduction that is never Hard, then a main part. The introduction starts with ten levels of plain
// boxes, then has a chapter per extra: three lessons on tiny boards that show the extra alone, then two levels with it that get a
// little harder from chapter to chapter, the second together with an extra met before. The main part starts from Easy again: waves
// of 20 levels with every extra mixed, each about as often as the others. Each wave rises from easier to a hard end, and starts and
// ends a little harder than the one before: Hard after a few waves, Expert from about 45 % of the campaign, Master in its last fifth.
import { tierOf } from './classify.js';
import { drawFeatures, FEATURES } from './features.js';
import { makeRng } from './random.js';

/** How many levels the campaign has (as many as the other games'). */
export const LENGTH = 710;
export const CHAPTERS = ['basics', ...FEATURES];
export const WAVE = 20;

const small = (boxes, sides, colors, room, full = 0) => ({ boxes, sides, colors, lanes: [2, 3], room, amount: 1, full });
/** The first levels of all: from three boxes on, the rules one at a time. */
const FIRST = [
  { aim: 0.6, plan: small([3, 3], [[3, 1]], [3, 3], [4, 4]) }, { aim: 1, plan: small([4, 6], [[3, 2]], [2, 3], [4, 4], 1) },
  { aim: 1.8, plan: small([6, 8], [[3, 3], [4, 2]], [3, 3], [4, 4], 1) },
];
/** And the rest of the first chapter: still small, the board grows step by step. */
const GROW = [
  { aim: 2, plan: small([6, 9], [[3, 3], [4, 3]], [3, 3], [4, 5], 1) }, { aim: 2.4, plan: small([7, 10], [[3, 3], [4, 3]], [3, 4], [4, 5], 1) },
  { aim: 2.8, plan: small([8, 12], [[4, 3], [3, 4]], [3, 4], [4, 6], 1) }, { aim: 3.2, plan: small([8, 12], [[4, 3], [3, 4], [4, 4]], [3, 4], [4, 6], 1) },
  { aim: 3.6 }, { aim: 4 }, { aim: 4.5 },
];
/** A lesson's board: tiny, few boxes, so the extra is what it is about. */
const TEACH = [
  { aim: 1.2, plan: small([5, 7], [[3, 2], [3, 3]], [2, 3], [4, 5]) }, { aim: 2, plan: small([6, 9], [[3, 3], [4, 3]], [3, 3], [4, 5], 1) },
  { aim: 3, plan: small([8, 12], [[4, 3], [3, 4], [4, 4]], [3, 4], [4, 6], 1) },
];
/** How near a score may be to its tier's ends, so the level made is of the tier the plan says. */
const LOW = [0, 0.6, 7.2, 11.2, 15.2, 19.1], HIGH = [0, 5.8, 9.8, 13.8, 17.8, 22];

const inTier = (aim) => { const t = tierOf(aim); return Math.round(Math.min(Math.max(aim, LOW[t]), HIGH[t]) * 10) / 10; };
/** How hard a wave ends, by how far into the main part it is (0 to 1): the score at some points, straight lines between them. */
const ENDS = [[0, 9], [0.12, 12.4], [0.33, 15.6], [0.72, 18.2], [1, 22]];
const endAt = (q) => { const i = Math.max(1, ENDS.findIndex(([x]) => q <= x)), [a, from] = ENDS[i - 1], [b, to] = ENDS[i]; return from + ((to - from) * (q - a)) / (b - a); };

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
    // the first extras stay Easy, the last ones reach the upper end of Medium
    const q = (c - 1) / (CHAPTERS.length - 2);
    (c ? [{ aim: 3.4 + 4.2 * q }, { aim: 4.4 + 5 * q }] : GROW).forEach((p, i) => {
      const more = c && i ? least(makeRng(104729 * c + i), 1, met) : [], aim = inTier(p.aim);
      add({ key: `${chapter}-${i + 1}`, chapter, tier: tierOf(aim), aim, features: FEATURES.filter((f) => own.includes(f) || more.includes(f)), ...(p.plan ? { plan: p.plan } : {}) });
    });
  });
  const n = length - slots.length, waves = Math.ceil(n / WAVE);
  for (let i = 0; i < n; i++) {
    const wave = Math.floor(i / WAVE), k = i % WAVE, q = waves > 1 ? wave / (waves - 1) : 1, last = Math.min(WAVE, n - wave * WAVE) - 1;
    // from the wave's start to its end, two steps up and one back; the campaign's last level is the hardest
    const low = 3.6 + 9.4 * q, high = endAt(q), back = k % 3 === 2 && k < last ? 1.6 : 0;
    const rng = makeRng(7919 * (i + 1)), aim = inTier(low + ((high - low) * k) / Math.max(1, last) - back), t = tierOf(aim);
    add({ key: `wave-${wave + 1}-${k + 1}`, chapter: 'waves', wave: wave + 1, tier: t, aim, features: least(rng, drawFeatures(rng, Math.max(2, t)).length, FEATURES) });
  }
  return slots;
}
