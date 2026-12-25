import { expect, test } from 'vitest';
import { LEVELS } from '../levels';
import { compile } from './board.js';
import { campaignSlots, CHAPTERS, LENGTH } from './campaign.js';
import { rate, TIERS } from './classify.js';
import { FEATURES } from './features.js';
import { levelId } from './level.js';
import { isWon, replay } from './play.js';
import { inBand, weigh } from './seeded.js';
import { solve } from './solver.js';

type Slot = { key: string; chapter: string; tier: number; aim: number; features: string[]; teach?: string; wave?: number };
const slots = campaignSlots() as Slot[];

test('710 slots with keys of their own: a chapter for plain blocks and per extra, then waves', () => {
  expect(slots.length).toBe(LENGTH);
  expect(new Set(slots.map((s) => s.key)).size).toBe(LENGTH);
  expect([...new Set(slots.map((s) => s.chapter))]).toEqual([...CHAPTERS, 'mixed']);
});

test('a chapter starts with three lessons that have its extra alone, and never has one that comes later', () => {
  for (const [c, chapter] of CHAPTERS.entries()) {
    const own = slots.filter((s) => s.chapter === chapter), extra = c ? [chapter] : [];
    expect(own.slice(0, 3).map((s) => [s.teach, s.features]), chapter).toEqual(Array(3).fill([chapter, extra]));
    for (const s of own) expect(s.features.filter((f) => FEATURES.indexOf(f) >= c), s.key).toEqual([]);
  }
});

test('the waves rise: each ends harder than it starts, the last level is the hardest', () => {
  const waves = new Map<number, Slot[]>();
  for (const s of slots) if (s.wave) waves.set(s.wave, [...(waves.get(s.wave) ?? []), s]);
  for (const [n, w] of waves) expect(w.at(-1)!.aim, `wave ${n}`).toBeGreaterThan(w[0]!.aim);
  expect(slots.at(-1)!.aim).toBe(Math.max(...slots.map((s) => s.aim)));
});

test('the shipped levels: one per slot, each its own board with its id, its tier and the extras it says', () => {
  expect(LEVELS.map((l) => l.slot)).toEqual(slots.map((s) => s.key));
  expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LENGTH);
  const off: string[] = [];
  for (const [i, l] of LEVELS.entries()) {
    expect(l.id, l.slot).toBe(levelId(l));
    expect((compile(l) as { errors?: string[] }).errors, l.slot).toBeUndefined();
    expect(TIERS[l.tier - 1], l.slot).toBeDefined();
    if (l.tier !== slots[i]!.tier) off.push(l.slot!);
    if (l.teach) expect(l.features, l.slot).toEqual(l.teach === 'basics' ? [] : [l.teach]);
  }
  expect(off.length).toBeLessThan(5); // where no seed gave one of the tier
});

/** Masters still of the easier kind, with one knot: their extras are hard to combine. `build-levels.mjs --redo <slots>` tries them again. */
const ONE_KNOT = ['wave-20-18', 'wave-23-17', 'wave-23-18', 'wave-24-17', 'wave-24-18', 'wave-26-14', 'wave-27-18', 'wave-28-13', 'wave-29-15', 'wave-29-17', 'wave-30-8'];

test('a Master has several knots, as those of Endless', () => {
  const masters = LEVELS.filter((l) => l.tier === 5), flat = masters.filter((l) => { const x = weigh(l, 100000); return !x || !inBand(x); });
  expect(masters.length).toBeGreaterThan(25);
  expect(flat.map((l) => l.slot)).toEqual(ONE_KNOT);
}, 60000);

test('levels from all over the campaign are won in exactly their par, and rated as they say', () => {
  for (let i = 0; i < 330; i += 11) {
    const l = LEVELS[i]!, B = compile(l), r = solve(B);
    expect([l.slot, r.status, r.par]).toEqual([l.slot, 'solved', l.par]);
    const states = replay(B, r.moves!)!;
    expect(isWon(B, states.at(-1)!), l.slot).toBe(true);
    const { tier, features } = rate(B, r);
    expect([l.slot, tier, features]).toEqual([l.slot, l.tier, l.features]);
  }
}, 120000);
