import { expect, test } from 'vitest';
import { campaignSlots, tailTier } from './campaign.js';

test('the tail pauses every sixth level with a Medium or Hard one', () => {
  const tiers = Array.from({ length: 60 }, (_, i) => tailTier(i, 600));
  for (let i = 5; i < 60; i += 6) expect([2, 3]).toContain(tiers[i]);
  expect(tiers.filter((t) => t === 2).length).toBeGreaterThanOrEqual(5);
});

test('the tail gets harder: more Master at the end than at the start', () => {
  const masters = (from: number, to: number) => Array.from({ length: to - from }, (_, k) => tailTier(from + k, 600)).filter((t) => t === 5).length;
  expect(masters(500, 600)).toBeGreaterThan(masters(0, 100));
});

test('about 717 levels with a tail of 646, keys unique', () => {
  const s = campaignSlots(646);
  expect(s.length).toBe(717);
  expect(new Set(s.map((x) => x.key)).size).toBe(717);
});

test('the patch chapter comes after the hole chapter, before the challenge, which keeps to the earlier features', () => {
  const s = campaignSlots(30), keys = s.map((x) => x.key);
  const from = keys.indexOf('patch-t1');
  expect(keys.slice(from, from + 7)).toEqual(['patch-t1', 'patch-t2', 'patch-1', 'patch-2', 'patch-3', 'patch-4', 'patch-5']);
  expect(keys[from - 1]).toBe('hole-5');
  expect(keys[from + 7]).toBe('challenge-1');
  expect(s.filter((x) => x.chapter === 'patch' && (x as { teach?: string }).teach).map((x) => x.features)).toEqual([['count', 'patch'], ['count', 'patch']]);
  for (const x of s.filter((y) => y.chapter === 'challenge')) expect(x.features).not.toContain('patch');
  expect(s.filter((x) => x.chapter === 'tail' && x.features.includes('patch')).length).toBeGreaterThan(20);
});
