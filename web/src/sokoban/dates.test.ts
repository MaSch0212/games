import { expect, test } from 'vitest';
import { themeName } from './dates';

test('a theme is named by its special tiles, or as classic without any', () => {
  expect(themeName('ice')).toBe('Ice');
  expect(themeName('ice+belt')).toBe('Ice + Conveyor belts');
  expect(themeName('plain')).toBe('Classic');
});
