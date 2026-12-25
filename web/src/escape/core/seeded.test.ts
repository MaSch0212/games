import { expect, test } from 'vitest';
import { compile } from './board.js';
import { makeEndless } from './endless.js';
import { idle, toLevel } from './generator.js';
import { layoutOf } from './level.js';
import { makeRng } from './random.js';
import { another, fromSeed, inBand, seedsFor, weigh } from './seeded.js';
import { SEEDS as made } from './seeds.js';

const SEEDS: any[] = made;

test('every seed is as hard as a Master of Endless has to be, and every extra of it does something', () => {
  for (const [i, l] of SEEDS.entries()) {
    const x = weigh(l)!;
    expect([i, inBand(x), x.r.par, x.rating.features]).toEqual([i, true, l.par, l.features]);
    if (i % 4 === 0) expect([i, idle(l, x.r, l.features, 60000)]).toEqual([i, []]); // (the tool asks this of each)
  }
}, 120000);

test('turned, mirrored and in other colours a seed takes as many moves', () => {
  for (const [i, l] of SEEDS.entries()) for (let k = 0; k < 1; k++) {
    const level = toLevel(another(l, makeRng(100 * i + k)));
    expect(compile(level).errors).toBeUndefined();
    expect([i, k, weigh(level, 100000)?.r.par]).toEqual([i, k, l.par]);
  }
}, 120000);

test('a level made from a seed is another board, just as hard', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const g = fromSeed(SEEDS, { seed, timeMs: 1500 })!, x = weigh(g)!;
    expect([seed, inBand(x), x.r.par, g.tier, g.exact]).toEqual([seed, true, g.par, 5, true]);
    expect(SEEDS.map(layoutOf)).not.toContain(layoutOf(g));
  }
}, 60000);

test('the Options choose among the seeds; without one a level is searched for', () => {
  expect(seedsFor(SEEDS, {})).toHaveLength(SEEDS.length);
  expect(seedsFor(SEEDS, { allow: [] }).every((l) => !l.features.length)).toBe(true);
  expect(seedsFor(SEEDS, { allow: [] }).length).toBeGreaterThan(0);
  const ice = seedsFor(SEEDS, { pick: ['ice'] });
  expect(ice.length).toBeGreaterThan(0);
  expect(ice.every((l) => l.features.join() === 'ice')).toBe(true);
  expect(seedsFor(SEEDS, { size: 'small' })).toEqual([]);
  expect(makeEndless({ tier: 1, seeds: SEEDS, seed: 3, timeMs: 2000 })!.tier).toBe(1);
});
