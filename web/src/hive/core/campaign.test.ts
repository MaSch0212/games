import { expect, test } from 'vitest';
import { campaignSlots, TAIL, tailTier } from './campaign.js';

test('the tail pauses every sixth level with a Medium or Hard one', () => {
  const tiers = Array.from({ length: 60 }, (_, i) => tailTier(i, 600));
  for (let i = 5; i < 60; i += 6) expect([2, 3]).toContain(tiers[i]);
  expect(tiers.filter((t) => t === 2).length).toBeGreaterThanOrEqual(5);
});

test('the tail gets harder: more Master at the end than at the start', () => {
  const masters = (from: number, to: number) => Array.from({ length: to - from }, (_, k) => tailTier(from + k, 600)).filter((t) => t === 5).length;
  expect(masters(500, 600)).toBeGreaterThan(masters(0, 100));
});

test('as many levels as Sokoban (710) with the full tail (two of them tiling intros), keys unique', () => {
  const s = campaignSlots(TAIL);
  expect(s.length).toBe(710);
  expect(new Set(s.map((x) => x.key)).size).toBe(710);
});

test('the full campaign is mostly Medium and Hard: Hard the most, then Medium and Expert, Easy and Master the fewest', () => {
  const n = [0, 0, 0, 0, 0, 0];
  for (const x of campaignSlots(TAIL)) n[x.tier]++;
  expect(n[3]).toBeGreaterThan(n[2]);
  expect(n[2] + n[3]).toBeGreaterThan(0.55 * 710);
  expect(n[2]).toBeGreaterThan(n[5]);
  expect(n[4]).toBeGreaterThan(n[5]);
});

test('the patch chapter comes after the hole chapter, before the challenge', () => {
  // (a tiling slot's key has the tiling's name after it)
  const s = campaignSlots(30), keys = s.map((x) => x.key.replace(/-(oct|blocks)$/, ''));
  const from = keys.indexOf('patch-t1');
  expect(keys.slice(from, from + 7)).toEqual(['patch-t1', 'patch-t2', 'patch-1', 'patch-2', 'patch-3', 'patch-4', 'patch-5']);
  expect(keys[from - 1]).toBe('hole-5');
  expect(keys[from + 7]).toBe('challenge-1');
  expect(s.filter((x) => x.chapter === 'patch' && (x as { teach?: string }).teach).map((x) => x.features)).toEqual([['count', 'patch'], ['count', 'patch']]);
});

test('the finale (challenge and tail) has nearly every clue: most levels all of them, the rest one or two fewer', () => {
  const fin = campaignSlots(120).filter((x) => x.chapter === 'challenge' || x.chapter === 'tail');
  const all = fin.filter((x) => x.features.length === 9).length;
  expect(all / fin.length).toBeGreaterThan(0.4);
  for (const x of fin) expect(x.features.length).toBeGreaterThanOrEqual(7);
});

type Slot = { key: string; chapter: string; tier: number; features: string[]; teach?: string; tiling?: string };

test('octagons come in after the together chapter, blocks after the hidden chapter, each with an Easy intro of counts', () => {
  const s = campaignSlots(TAIL) as Slot[], keys = s.map((x) => x.key);
  const oct = keys.indexOf('oct-intro'), blocks = keys.indexOf('blocks-intro');
  expect(s[oct - 1].chapter).toBe('together');
  expect(s[oct + 1].chapter).toBe('apart');
  expect(s[blocks - 1].chapter).toBe('hidden');
  expect(s[blocks + 1].chapter).toBe('lineRun');
  for (const [i, t] of [[oct, 'oct'], [blocks, 'blocks']] as [number, string][]) {
    expect(s[i]).toMatchObject({ tier: 1, features: ['count'], tiling: t });
  }
  expect(s.slice(0, oct).some((x) => x.tiling)).toBe(false);
  expect(s.slice(oct, blocks).some((x) => x.tiling === 'blocks')).toBe(false);
});

test('tiling slots: never teaching levels, never two in a row, about 10 % then 20 %', () => {
  const s = campaignSlots(TAIL) as Slot[], keys = s.map((x) => x.key);
  const oct = keys.indexOf('oct-intro'), blocks = keys.indexOf('blocks-intro');
  for (const [i, x] of s.entries()) {
    if (!x.tiling) continue;
    expect(x.teach, x.key).toBeUndefined();
    expect(s[i - 1].tiling, x.key).toBeUndefined();
  }
  expect(s.slice(oct + 1, blocks).filter((x) => x.tiling === 'oct').length).toBeGreaterThanOrEqual(1);
  const after = s.slice(blocks + 1), share = after.filter((x) => x.tiling).length / after.length;
  expect(share).toBeGreaterThan(0.17);
  expect(share).toBeLessThan(0.23);
  expect(after.filter((x) => x.tiling === 'oct').length).toBeGreaterThan(50);
  expect(after.filter((x) => x.tiling === 'blocks').length).toBeGreaterThan(50);
});

test('hexagon slots keep their keys and order; a tiling slot has a key of its own', () => {
  const s = campaignSlots(TAIL) as Slot[];
  const hex = s.filter((x) => !x.tiling).map((x) => x.key);
  // (today's keys: chapter-t1/t2, chapter-n, challenge-n, tail-n, in this order)
  for (const x of s.filter((y) => y.tiling && !y.key.endsWith('-intro'))) expect(x.key).toMatch(/-(oct|blocks)$/);
  const plain = s.map((x) => x.key.replace(/-(oct|blocks)$/, '')).filter((k) => !k.endsWith('-intro'));
  expect(plain.filter((k) => hex.includes(k))).toEqual(hex.filter((k) => !k.endsWith('-intro')));
  expect(new Set(s.map((x) => x.key)).size).toBe(s.length);
});

test('a new clue is practised on hexagons first: no tiling slot right after a teaching level', () => {
  const s = campaignSlots(TAIL) as Slot[];
  for (const [i, x] of s.entries()) if (x.tiling && !x.key.endsWith('-intro')) expect(s[i - 1].teach, x.key).toBeUndefined();
});

test('about one level in twenty may run long, all in the finale, spread out', () => {
  for (const tail of [30, 120, TAIL]) {
    const s = campaignSlots(tail) as (Slot & { long?: boolean })[];
    const long = s.map((x, i) => (x.long ? i : -1)).filter((i) => i >= 0);
    expect(long.length / s.length, String(tail)).toBeGreaterThanOrEqual(0.04);
    expect(long.length / s.length, String(tail)).toBeLessThanOrEqual(0.06);
    for (const i of long) expect(['challenge', 'tail']).toContain(s[i].chapter);
    for (const i of long) expect(s[i].tier).toBe(5);
    // never two long ones in a row
    for (let k = 1; k < long.length; k++) expect(long[k] - long[k - 1]).toBeGreaterThan(1);
  }
});
