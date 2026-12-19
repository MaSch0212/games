import { expect, test } from 'vitest';
import { LEVELS } from '../levels';
import { checkLevel, fillShape } from './check.js';
import { levelErrors } from './rules.js';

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
