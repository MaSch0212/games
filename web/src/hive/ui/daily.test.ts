import { expect, test } from 'vitest';
import { daily, themeLine } from './daily';

test('a week names its cells', () => {
  expect(themeLine('hexagons')).toBe('Cells of the week: Hexagons');
  expect(themeLine('octagons')).toBe('Cells of the week: Octagons');
  expect(themeLine('line')).toBe('');
  expect(themeLine('blocks')).toBe('Cells of the week: Blocks');
});

test('a result: the time on the card, the mistakes too in the list of all', () => {
  const r = { rank: 1, username: 'Ann', stars: 3, mistakes: 1, seconds: 252 };
  expect(daily().result(r, false)).toBe('4:12');
  expect(daily().result(r, true)).toBe('1 mistake · 4:12');
});
