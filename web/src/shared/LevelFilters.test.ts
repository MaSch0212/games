import { expect, test } from 'vitest';
import { nextUpOf } from './LevelFilters';

type L = { done?: boolean; stars?: number; flawless?: boolean; optimal?: boolean };
const pick = (list: L[], next = 0) => nextUpOf(list, (l) => !!l.done, next, (mode, l) =>
  mode === 'stars' ? (l.stars ?? 0) < 3 : mode === 'flawless' ? !l.flawless : !l.optimal);
const full = { done: true, stars: 3, flawless: true, optimal: true };

test('the campaign comes first, then 3 stars, Flawless and Optimal, then nothing', () => {
  expect(pick([{ done: true, stars: 1 }, {}], 1)).toEqual({ i: 1, goal: null });
  expect(pick([full, { done: true, stars: 2 }, { done: true, stars: 3 }])).toEqual({ i: 1, goal: 'stars' });
  expect(pick([full, { done: true, stars: 3, flawless: true }, { done: true, stars: 3 }])).toEqual({ i: 2, goal: 'flawless' });
  expect(pick([full, { done: true, stars: 3, flawless: true }])).toEqual({ i: 1, goal: 'optimal' });
  expect(pick([full, full])).toBeNull();
  expect(pick([])).toBeNull();
});
