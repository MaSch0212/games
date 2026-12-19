import { expect, test } from 'vitest';
import { featuresOf, makeEndless, randomFeatures, targetTier } from './endless.js';
import { makeRng } from './random.js';

test('a chosen difficulty is its tier; mixed draws one of the five', () => {
  expect(targetTier(Math.random, 'expert')).toBe(4);
  for (let i = 0; i < 20; i++) expect([1, 2, 3, 4, 5]).toContain(targetTier(Math.random, 'mixed'));
});

test('line runs and holes bring line clues; counts always come', () => {
  expect(featuresOf(['hole'])).toEqual(['count', 'hole', 'line']);
  const rng = makeRng(3);
  for (let i = 0; i < 50; i++) {
    const f = randomFeatures(rng);
    if (f.includes('lineRun') || f.includes('hole')) expect(f).toContain('line');
  }
});

test('an Easy level comes with its par and features', () => {
  const l = makeEndless({ tier: 1, features: ['radius'], seed: 5 });
  expect(l).not.toBeNull();
  expect(l!.features).toEqual(['count', 'radius']);
  expect(l!.par).toBeGreaterThan(0);
  expect(l!.rows.length).toBeGreaterThan(0);
});

test('patches are among the features an Endless level may have', async () => {
  const { CUSTOM } = await import('./endless.js');
  expect(CUSTOM).toContain('patch');
});
