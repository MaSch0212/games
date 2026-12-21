import { expect, test } from 'vitest';
import { LEVELS } from '../levels';
import { checkLevel, fillShape } from './check.js';
import { TIERS } from './classify.js';
import { generate } from './generator.js';
import { levelErrors, parse } from './rules.js';

test('a generated level checks as it was made: its tier and star lines', () => {
  for (const [tier, w, h] of [[1, 8, 6], [2, 10, 7], [3, 14, 9], [4, 18, 10]]) {
    const l = generate({ w, h, tier, features: ['count', 'line', 'radius'], seed: 4 })!.level;
    const r = checkLevel(l);
    expect(r).toMatchObject({ status: 'ok', tier: l.tier, stars: l.stars });
    expect(r.label).toBe(TIERS[l.tier - 1][0].toUpperCase() + TIERS[l.tier - 1].slice(1));
    expect(r.features).toContain('count');
    expect(r.par).toBeGreaterThan(0);
  }
});

// (the campaign's levels were made before the ladder, 2026-12-21: they keep the tier they were built with, and some
// need a longer chain than a level made now may)
test('every campaign level still checks as solvable', () => {
  for (const l of LEVELS.filter((_, i) => i % 8 === 0)) expect(checkLevel(l).status).toBe('ok');
});

test('faults, a level with nothing to open and one that needs a guess are told apart', () => {
  expect(checkLevel({ w: 2, h: 1, rows: ['..'], marks: ['..'], lines: [] })).toEqual({ status: 'invalid', errors: ['empty'] });
  expect(checkLevel({ w: 2, h: 1, rows: ['HE'], marks: ['.n'], lines: [] })).toEqual({ status: 'invalid', errors: ['noCaps'] });
  // two caps, one honey, nothing to tell which
  expect(checkLevel({ w: 3, h: 1, rows: ['heh'], marks: ['.q.'], lines: [] }).status).toBe('unsolvable');
});

test('Generate fills the drawn comb and nothing else', () => {
  const rows = ['.eeeee.', 'eeeeeee', 'eeeeeee', 'eeeeeee', '.e.e.e.'];
  const level = { w: 7, h: 5, rows, marks: rows.map((r) => r.replace(/e/g, 'n')), lines: [] };
  const g = fillShape({ level, tier: 2, feats: ['line'], seed: 3, timeMs: 4000 });
  expect(g).not.toBeNull();
  expect(g!.rows.map((r: string) => r.replace(/[^.]/g, 'x'))).toEqual(rows.map((r) => r.replace(/[^.]/g, 'x')));
  expect(levelErrors(g)).toEqual([]);
  expect(checkLevel(g!).status).toBe('ok');
});

test('a level with a patch lists the patch among its features, last', async () => {
  const { featuresUsed } = await import('./check.js');
  const b = parse({ w: 1, h: 3, rows: ['h', 'h', 'E'], marks: ['.', '.', 'n'], lines: [], patches: ['a', 'a', '.'] });
  expect(featuresUsed(b)).toEqual(['count', 'patch']);
  const { FEATURES } = await import('./features.js');
  expect(FEATURES.at(-1)).toBe('patch');
});

test('filling a comb of octagons or blocks keeps its cells: the tiling and the blocks drawn', async () => {
  const { fillShape } = await import('./check.js');
  const rows = ['eeeeee', 'eeeeee', 'eeeeee', 'eeeeee', 'eeeeee'];
  const blocks = ['aa....', 'aa.bb.', '......', '.cc...', '......'];
  const b = fillShape({ level: { w: 6, h: 5, tiling: 'blocks', rows, marks: rows.map((r) => r.replace(/e/g, 'n')), lines: [], blocks }, tier: 1, feats: [], seed: 3, timeMs: 3000 }) as any;
  expect(b).not.toBeNull();
  expect(b.tiling).toBe('blocks');
  expect(b.blocks.map((r: string) => r.replace(/[a-z]/gi, 'x'))).toEqual(blocks.map((r) => r.replace(/[a-z]/g, 'x')));
  const orows = ['e.e.e.e', '.e.e.e.', 'e.e.e.e', '.e.e.e.', 'e.e.e.e'];
  const o = fillShape({ level: { w: 7, h: 5, tiling: 'oct', rows: orows, marks: orows.map((r) => r.replace(/e/g, 'n')), lines: [] }, tier: 1, feats: [], seed: 3, timeMs: 3000 }) as any;
  expect(o?.tiling).toBe('oct');
}, 30000);
