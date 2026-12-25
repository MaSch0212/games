import { expect, test } from 'vitest';
import { levelErrors } from '../core/check.js';
import { asLevel, asPuzzle, blank, cellsOf, cleared, isClear, recolor, resize, setGoals, withCells, type Draft } from './grid';

const draft: Draft = { rows: ['a.*x##', 'geP.S2', '*.b.K.'], frost: ['010', '000', '200'], colors: 7, seed: 5, goals: { collect: { a: 9, g: 4 }, frost: true } };

test('a new level can be played as it is', () => expect([levelErrors(blank(3)), isClear(blank(3))]).toEqual([[], true]));

test('cells go into rows and frost and back', () => {
  expect(withCells(draft, cellsOf(draft))).toEqual(draft);
  expect(cellsOf(draft)[6]).toEqual({ text: '*.', frost: 2 });
  expect(withCells(draft, cellsOf(draft).map((c) => ({ ...c, frost: 0 })))).not.toHaveProperty('frost');
});

test('another size keeps the lower left corner', () => {
  const more = resize(draft, 4, 4);
  expect(more.rows).toEqual(['*.*.*.*.', 'a.*x##*.', 'geP.S2*.', '*.b.K.*.']);
  expect(more.frost).toEqual(['0000', '0100', '0000', '2000']);
  expect(resize(more, 3, 3)).toEqual(draft);
  expect(resize(asPuzzle(draft), 4, 3).rows[0]).toMatch(/__$/);
});

test('with fewer kinds of jewels the others become any, and are not collected', () => {
  const less = recolor(draft, 3);
  expect([less.colors, less.rows[1], less.goals]).toEqual([3, '*eP.S2', { collect: { a: 9 }, frost: true }]);
});

test('a puzzle has only jewels one can see, no special ones and no other goal', () => {
  expect(asPuzzle({ ...draft, rows: ['al*lT2aT'], frost: undefined }).rows).toEqual(['a.__S2aT']);
  const p = asPuzzle(draft);
  expect(p).toEqual({ rows: ['a.__##', 'g.__S2', '__b.K.'], colors: 7, seed: 5, goals: { clear: true } });
  const l = asLevel(p);
  expect([l.rows, l.goals.clear, levelErrors(l)]).toEqual([['a.*.##', '*.*.S2', '*.b.K.'], undefined, []]);
});

test('goals of nothing are none', () => {
  expect(setGoals(draft, { frost: false, lanterns: 0, collect: { a: 0, g: 4 }, points: 500 }).goals).toEqual({ points: 500, collect: { g: 4 } });
});

test('Clear leaves the size and the goals', () => {
  const c = cleared(draft);
  expect([c.rows, c.frost, c.goals, isClear(c), isClear(draft)]).toEqual([['*.*.*.', '*.*.*.', '*.*.*.'], undefined, draft.goals, true, false]);
});
