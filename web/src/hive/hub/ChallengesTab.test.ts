import { expect, test } from 'vitest';
import { themeLine } from './ChallengesTab';

test('a week names its clue, or its cells in a tiling week', () => {
  expect(themeLine('plain')).toBe('Clue of the week: Counts only');
  expect(themeLine('octagons')).toBe('Cells of the week: Octagons');
  expect(themeLine('blocks')).toBe('Cells of the week: Blocks');
});
