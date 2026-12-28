import { expect, test } from 'vitest';
import { starLimits, starsFor } from './stars.js';

test('three stars up to three marbles above the best result, two up to six or 60 %', () => {
  expect([1, 3, 9, 15, 24].map((par) => { const l = starLimits(par); return [l.three, l.two]; })).toEqual([[3, 6], [6, 9], [12, 15], [18, 24], [27, 38]]);
  expect([9, 12, 15, 18].map((made) => starsFor(made, 9))).toEqual([3, 3, 2, 1]);
});
