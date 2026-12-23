import { expect, test } from 'vitest';
import { rangeOf } from './DifficultyRange';

test('a stored range: two tiers, the lower first, else the full range', () => {
  expect(rangeOf([2, 4])).toEqual([2, 4]);
  for (const x of [null, 'x', [1], [4, 2], [0, 3], [2, 6], ['a', 'b']]) expect(rangeOf(x)).toEqual([1, 5]);
});

test('a sixth tier only where the game has one, and never by itself', () => {
  expect(rangeOf([3, 6], 6)).toEqual([3, 6]);
  expect(rangeOf([6, 6], 6)).toEqual([6, 6]);
  expect(rangeOf([3, 7], 6)).toEqual([1, 5]);
  expect(rangeOf(null, 6)).toEqual([1, 5]);
});
