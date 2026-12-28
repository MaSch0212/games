import { expect, test } from 'vitest';
import { LEVELS } from '../levels';
import { compile } from './board.js';
import { campaignSlots, CHAPTERS, LENGTH } from './campaign.js';
import { rate, TIERS } from './classify.js';
import { FEATURES } from './features.js';
import { levelId } from './level.js';
import { isWon, replay, resultOf } from './play.js';
import { solve } from './solver.js';

type Slot = { key: string; chapter: string; tier: number; aim: number; features: string[]; teach?: string; wave?: number };
const slots = campaignSlots() as Slot[];

test('710 slots with keys of their own: a chapter for plain boxes and per extra, then waves', () => {
  expect(slots.length).toBe(LENGTH);
  expect(new Set(slots.map((s) => s.key)).size).toBe(LENGTH);
  expect([...new Set(slots.map((s) => s.chapter))]).toEqual([...CHAPTERS, 'waves']);
});

test('a chapter starts with three lessons that have its extra alone, and never has one that comes later', () => {
  for (const [c, chapter] of CHAPTERS.entries()) {
    const own = slots.filter((s) => s.chapter === chapter), extra = c ? [chapter] : [];
    expect(own.slice(0, 3).map((s) => [s.teach, s.features]), chapter).toEqual(Array(3).fill([chapter, extra]));
    for (const s of own) expect(s.features.filter((f) => FEATURES.indexOf(f) >= c), s.key).toEqual([]);
  }
});

test('the introduction is never Hard; the main part starts from Easy again, with Expert and Master late', () => {
  const start = slots.findIndex((s) => s.wave), at = (tier: number) => slots.findIndex((s) => s.tier === tier) / LENGTH;
  expect(start).toBe(150);
  expect(Math.max(...slots.slice(0, start).map((s) => s.tier))).toBe(2);
  expect(slots.slice(0, 40).every((s) => s.tier === 1)).toBe(true);
  expect(slots[start]!.tier).toBe(1);
  expect(at(4)).toBeGreaterThan(0.4); expect(at(5)).toBeGreaterThan(0.75);
});

test('no extra is used much more than the others, in the plan and in the levels', () => {
  for (const all of [slots, LEVELS]) {
    const uses = FEATURES.map((f) => all.filter((l) => l.features.includes(f)).length);
    expect(Math.max(...uses) - Math.min(...uses), FEATURES.map((f, i) => `${f} ${uses[i]}`).join(', ')).toBeLessThanOrEqual(8);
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

test('levels from all over the campaign can be won in their par, and are rated as they say', () => {
  for (let i = 0; i < LENGTH; i += 23) {
    const l = LEVELS[i]!, B = compile(l), r = solve(B, undefined, { beam: 400 });
    expect([l.slot, r.status], l.slot).toEqual([l.slot, 'solved']);
    expect(resultOf(r as { peak: number }), l.slot).toBeGreaterThanOrEqual(l.par);
    expect(isWon(B, replay(B, r.taps!)!), l.slot).toBe(true);
    const { tier, features } = rate(B);
    expect([l.slot, tier, features]).toEqual([l.slot, l.tier, l.features]);
  }
}, 120000);
