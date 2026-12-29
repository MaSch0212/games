import { expect, test } from 'vitest';
import { compile } from '../core/board.js';
import { LEVELS } from '../levels';
import { couplings } from './way';

test('a bar is seen while either of its trays is, once', () => {
  const B = compile(LEVELS.find((l) => l.id === 'm1czyp2y0i4')!); // tray 13 on the left with tray 9 on the right
  const bar = { lane: 0, tray: 13, to: 1, other: 9 };
  expect(couplings(B, [8, 5], 2)).toEqual([]);
  expect(couplings(B, [9, 9], 2)).toEqual([bar]); // the left one is still behind the foot
  expect(couplings(B, [13, 5], 2)).toEqual([bar]); // the right one is
  expect(couplings(B, [13, 9], 2)).toEqual([bar]); // both are seen
  expect(couplings(B, [14, 9], 2)).toEqual([]); // the left one is gone
  expect(couplings(B, [13, 10], 2)).toEqual([]); // the right one is
});
