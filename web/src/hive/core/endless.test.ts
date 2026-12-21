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

test('a drawn Easy level keeps to what Easy carries: counts and one simple kind of clue; the player\'s own pick stays', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const f = makeEndless({ tier: 1, seed })!.features;
    expect(f.length).toBeLessThanOrEqual(3);
    for (const x of f.slice(1)) expect(['line', 'together', 'apart']).toContain(x);
  }
});

test('patches are among the features an Endless level may have', async () => {
  const { CUSTOM } = await import('./endless.js');
  expect(CUSTOM).toContain('patch');
});

test('tilings are drawn 80 / 10 / 10 among those on; one alone is always it', async () => {
  const { TILINGS, pickTiling } = await import('./endless.js');
  expect(TILINGS).toEqual(['hex', 'oct', 'blocks']);
  const rng = makeRng(9), n: Record<string, number> = { hex: 0, oct: 0, blocks: 0 };
  for (let i = 0; i < 2000; i++) n[pickTiling(rng, TILINGS)]++;
  expect(n.hex / 2000).toBeGreaterThan(0.77);
  expect(n.hex / 2000).toBeLessThan(0.83);
  expect(n.oct / 2000).toBeGreaterThan(0.07);
  expect(n.blocks / 2000).toBeGreaterThan(0.07);
  const two = { oct: 0, blocks: 0 } as Record<string, number>;
  for (let i = 0; i < 1000; i++) two[pickTiling(rng, ['oct', 'blocks'])]++;
  expect(two.oct / 1000).toBeGreaterThan(0.4);
  expect(pickTiling(rng, ['blocks'])).toBe('blocks');
});

test('Endless with hexagons only draws what it drew; with blocks only, blocks', () => {
  for (let seed = 1; seed <= 5; seed++) {
    expect(makeEndless({ tier: 2, seed, tilings: ['hex'] })).toEqual(makeEndless({ tier: 2, seed }));
    const l = makeEndless({ tier: 2, seed, tilings: ['blocks'] }) as any;
    expect(l.tiling).toBe('blocks');
  }
});
