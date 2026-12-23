import { expect, test } from 'vitest';
import { formatDateRange, themeName } from './dates';

test('a theme is named by its special tiles, or as classic without any', () => {
  expect(themeName('ice')).toBe('Ice');
  expect(themeName('ice+belt')).toBe('Ice + Conveyor belts');
  expect(themeName('plain')).toBe('Classic');
});

test('a range of dates names what the two share once', () => {
  // Intl puts thin spaces around the dash
  const range = (from: string, to: string) => formatDateRange(from, to, { day: 'numeric', month: 'short' }).replace(/\s/g, ' ');
  expect(range('2026-12-14', '2026-12-20')).toBe('14 – 20 Dec');
  expect(range('2026-11-30', '2026-12-06')).toBe('30 Nov – 6 Dec');
});
