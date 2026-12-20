import { expect, test } from 'vitest';
import { LEVELS } from '../levels';
import { checkLevel, fillShape } from './check.js';
import { levelErrors, parse } from './rules.js';

test('a campaign level checks as it was built: its tier, star lines and par', () => {
  for (const l of LEVELS.slice(0, 40).filter((_, i) => i % 8 === 0)) {
    const r = checkLevel(l);
    expect(r).toMatchObject({ status: 'ok', tier: l.tier, stars: l.stars, par: l.par });
    expect(r.label).toBe(l.label[0].toUpperCase() + l.label.slice(1));
    expect(r.features).toContain('count');
  }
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
