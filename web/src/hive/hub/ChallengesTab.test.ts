import { expect, test } from 'vitest';
import { themeLine } from './ChallengesTab';

test('a week names its cells', () => {
  expect(themeLine('hexagons')).toBe('Cells of the week: Hexagons');
  expect(themeLine('octagons')).toBe('Cells of the week: Octagons');
  expect(themeLine('line')).toBe('');
  expect(themeLine('blocks')).toBe('Cells of the week: Blocks');
});
