import { expect, test } from 'vitest';
import { generateHoliday, HOLIDAY_LEVELS, holidayPlan } from './holidays.js';

const difficulties = (holiday: string) =>
  Array.from({ length: (HOLIDAY_LEVELS as Record<string, number>)[holiday] }, (_, i) => holidayPlan(holiday, 2027, i + 1).difficulty);

test('the one-day holidays get four levels, one of each difficulty from Medium to Master', () => {
  expect(HOLIDAY_LEVELS.valentine).toBe(4);
  expect(HOLIDAY_LEVELS.aprilfools).toBe(4);
  expect(difficulties('valentine')).toEqual(['medium', 'hard', 'expert', 'master']);
  expect(difficulties('aprilfools')).toEqual(['medium', 'hard', 'expert', 'master']);
});

test('the big holidays get 24 levels, six of each difficulty, getting harder towards the end', () => {
  for (const holiday of ['christmas', 'newyear', 'easter', 'carnival', 'halloween']) {
    expect(HOLIDAY_LEVELS[holiday as keyof typeof HOLIDAY_LEVELS]).toBe(24);
    const d = difficulties(holiday);
    expect(d.slice(0, 6).every((x) => x === 'medium')).toBe(true);
    expect(d.slice(6, 12).every((x) => x === 'hard')).toBe(true);
    expect(d.slice(12, 18).every((x) => x === 'expert')).toBe(true);
    expect(d.slice(18).every((x) => x === 'master')).toBe(true);
  }
});

test('a Medium holiday level is Medium, in a medium room', () => {
  expect(holidayPlan('valentine', 2027, 1)).toMatchObject({ difficulty: 'medium', size: 'medium' });
  expect(holidayPlan('valentine', 2027, 4)).toMatchObject({ difficulty: 'master', size: 'large' });
  const l = generateHoliday('valentine', 2027, 1)!;
  expect(l).toMatchObject({ tier: 2, label: 'Medium' });
}, 120_000);
