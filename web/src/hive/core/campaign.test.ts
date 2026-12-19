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

test('about 710 levels with a tail of 646, keys unique', () => {
  const s = campaignSlots(646);
  expect(s.length).toBe(710);
  expect(new Set(s.map((x) => x.key)).size).toBe(710);
});
