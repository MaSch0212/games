import { expect, test } from 'vitest';
import { parseLevel } from './engine.js';
import { findTip, nextKeyMove, tipLimit } from './hint.js';

const tipFor = (rows: string[]) => { const L = parseLevel(rows); return findTip(L, L.start); };

test('the tip limit grows with the solution, and easy and medium levels get none', () => {
  expect([2, 39, 40, 79, 80, 120, 500].map((par) => tipLimit(par, 3))).toEqual([1, 1, 2, 2, 3, 4, 4]);
  expect([tipLimit(100, 1), tipLimit(100, 2), tipLimit(100, 5)]).toEqual([0, 0, 3]);
});

test('a tip walks to the next push', () => {
  expect(tipFor(['######', '#@ $.#', '######'])).toEqual({
    status: 'ok', tip: { route: [7, 8], dir: 3, kind: 'push', from: 8, to: 9, box: { from: 9, to: 10 } },
  });
});

test('a teleport is a move that changes something', () => {
  const r = tipFor(['#########', '#@ 1#1$.#', '#########']);
  expect(r).toMatchObject({ status: 'ok', tip: { route: [10, 11], kind: 'teleport', from: 11, to: 14, box: null } });
});

test('with every box home the tip is the walk to the exit', () => {
  expect(tipFor(['######', '#*@ %#', '######'])).toMatchObject({ status: 'ok', tip: { route: [8, 9], kind: 'walk', to: 10 } });
});

test('no tip for a dead position', () => {
  expect(tipFor(['#####', '#@ .#', '#$  #', '#####'])).toEqual({ status: 'stuck' });
});

test('a path that does not fit the position gives nothing', () => {
  const L = parseLevel(['######', '#@ $.#', '######']);
  expect(nextKeyMove(L, L.start, [0])).toBeNull();
  expect(nextKeyMove(L, L.start, [])).toBeNull();
});
