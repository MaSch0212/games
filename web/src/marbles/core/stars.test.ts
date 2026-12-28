import { expect, test } from 'vitest';
import { LEVELS } from '../levels';
import { starLimits, starsFor } from './stars.js';

test('three stars up to two thirds of the way from the best result to a full belt, two while it is not full', () => {
  const at = (par: number, room: number) => { const l = starLimits(par, room); return [l.three, l.two]; };
  expect([at(1, 4), at(9, 7), at(9, 6), at(6, 6), at(9, 10)]).toEqual([[6, 9], [15, 18], [15, 18], [12, 15], [21, 27]]);
  expect([15, 18, 21].map((made) => starsFor(made, 9, 7))).toEqual([3, 2, 1]);
});

test('on a belt with little to spare a step is three marbles still, and par always has three stars', () => {
  expect([starLimits(9, 4), starLimits(9, 5)]).toEqual([{ three: 12, two: 15 }, { three: 12, two: 15 }]);
  for (const l of LEVELS) expect(starsFor(l.par, l.par, l.room), l.id).toBe(3);
});
