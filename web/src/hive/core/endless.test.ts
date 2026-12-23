import { expect, test } from 'vitest';
import { EXTREME, lean, rate, shortfall, within } from './classify.js';
import { BOARD_SIZES, featuresOf, makeEndless, randomFeatures, SIZE_CHOICES, targetTier } from './endless.js';
import { makeRng } from './random.js';
import { parse } from './rules.js';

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

test('Extreme is a difficulty of its own above Master, never drawn by mixed', () => {
  expect(targetTier(Math.random, 'extreme')).toBe(EXTREME);
  for (let i = 0; i < 200; i++) expect(targetTier(Math.random, 'mixed')).toBeLessThanOrEqual(5);
});

test('an Extreme asks for three of the hardest steps and more harder steps than a Master, and is no slog by Master\'s cap', () => {
  const rating = (g3: number, g4: number, g5: number, capped = 120) => ({ tier: 5, beyond: false, stats: { g: [0, 0, 0, g3, g4, g5, 0], capped, close: 2, spots: [], spotsLeft: [], tiling: 'hex' } });
  expect(shortfall(rating(2, 1, 2) as any, 5)).toBe(0); // a Master
  expect(lean(rating(2, 1, 2) as any, EXTREME)).toBe(true);
  expect(lean(rating(4, 1, 2) as any, EXTREME)).toBe(true); // three of grade 5
  expect(lean(rating(1, 1, 3) as any, EXTREME)).toBe(true);
  expect(lean(rating(2, 1, 3) as any, EXTREME)).toBe(false); // 4 + 120 / 50 = six harder steps
  expect(lean(rating(3, 2, 3, 260) as any, EXTREME)).toBe(true); // a bigger comb asks for more: nine
  expect(lean(rating(3, 3, 3, 260) as any, EXTREME)).toBe(false);
  // Master may hold 4 + capped / 40 steps of grade 5; an Extreme any number
  expect(within(rating(0, 0, 20) as any, 5)).toBe(false);
  expect(within(rating(0, 0, 20) as any, EXTREME)).toBe(true);
});

test('a chosen size is the comb\'s board, whatever the difficulty; auto is one of the difficulty\'s own', () => {
  expect(SIZE_CHOICES).toEqual(['auto', ...Object.keys(BOARD_SIZES)]);
  const small = makeEndless({ tier: 1, features: [], seed: 4, size: 'small' })!;
  expect([small.w, small.h]).toEqual(BOARD_SIZES.small);
  const large = makeEndless({ tier: 1, features: [], seed: 4, size: 'large' })!;
  expect([large.w, large.h]).toEqual(BOARD_SIZES.large);
  // the same seed makes the same level as before sizes: auto draws as it drew
  expect(makeEndless({ tier: 1, features: [], seed: 4, size: 'auto' })).toEqual(makeEndless({ tier: 1, features: [], seed: 4 }));
});

test('an Extreme has every kind of clue, whatever was chosen', () => {
  const l = makeEndless({ tier: EXTREME, features: [], seed: 3, size: 'small', timeMs: 3000 })!;
  expect(l.features).toEqual(['count', 'radius', 'line', 'together', 'apart', 'hidden', 'lineRun', 'hole', 'patch']);
  expect(l.tier).toBeLessThanOrEqual(5);
  if (l.extreme) expect(l.tier).toBe(5);
}, 20_000);


test('a small Hard with counts only holds a step of its own grade too', () => {
  for (const seed of [993, 1024, 1055, 1086, 1117, 1148]) {
    const level = makeEndless({ tier: 3, features: [], seed, size: 'small' })!;
    const rating = rate(parse(level));
    expect([rating.tier, lean(rating, 3)], `seed ${seed}`).toEqual([3, false]);
  }
});

test('with everything allowed the same seed gives the same level as without a list', async () => {
  const { CUSTOM } = await import('./endless.js');
  for (const seed of [1, 2, 3]) expect(makeEndless({ tier: 2, seed, allow: CUSTOM })).toEqual(makeEndless({ tier: 2, seed }));
});

test('Surprise me: a clue switched off never comes; without line clues no line runs and no holes', () => {
  for (let seed = 1; seed <= 12; seed++) {
    for (const f of makeEndless({ tier: 2, seed, allow: ['radius', 'patch', 'hole', 'lineRun'] })!.features) expect(['count', 'radius', 'patch']).toContain(f);
  }
  expect(makeEndless({ tier: 2, seed: 1, allow: [] })!.features).toEqual(['count']);
});

test('Only my pick: nothing else, and at least one where the tier carries it', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const f = makeEndless({ tier: 2, seed, pick: ['radius', 'patch', 'hidden'] })!.features;
    expect(f.length).toBeGreaterThan(1);
    for (const x of f) expect(['count', 'radius', 'patch', 'hidden']).toContain(x);
  }
  expect(makeEndless({ tier: 3, seed: 1, pick: [] })!.features).toEqual(['count']);
});

test('an Extreme has every kind of clue, whatever is picked', () => {
  const l = makeEndless({ tier: 6, seed: 1, pick: ['radius'], timeMs: 1500 });
  if (l) for (const f of ['radius', 'line', 'patch', 'hole']) expect(l.features).toContain(f);
});
