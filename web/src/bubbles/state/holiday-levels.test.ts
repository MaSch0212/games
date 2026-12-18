import { expect, test } from 'vitest';
import { HOLIDAY_LEVELS, holidayLevelDay } from '../../sokoban/core/holidays.js';
import { initialState, isWon, loadLevel, shoot, swapped } from '../core/engine.js';
import { holidaySetOn, holidaySets, loadHolidays, nextHolidayLevel } from './holiday-levels';

test('every holiday set is whole, opens on Sokoban\'s days, and each solution wins', async () => {
  const levels = await loadHolidays();
  expect(new Set(levels.map((l) => l.id)).size).toBe(levels.length);
  for (const s of holidaySets(levels)) {
    expect(s.levels.map((l) => l.n)).toEqual(Array.from({ length: (HOLIDAY_LEVELS as Record<string, number>)[s.holiday] }, (_, i) => i + 1));
    for (const l of s.levels) {
      expect(l.day).toBe(holidayLevelDay(l.holiday, l.year, l.n));
      const L = loadLevel(l);
      let st = initialState(L);
      for (const m of l.solution) { if (m.swap) st = swapped(st); st = shoot(L, st, m.deg)!.state; }
      expect(isWon(st)).toBe(true);
    }
  }
});

test('finds the set that is on and the next open level', async () => {
  const levels = await loadHolidays();
  const xmas = holidaySetOn('2026-12-18', holidaySets(levels))!;
  expect(xmas.holiday).toBe('christmas');
  expect(nextHolidayLevel(xmas.levels[16], '2026-12-18', levels)?.n).toBe(18);
  expect(nextHolidayLevel(xmas.levels[17], '2026-12-18', levels)).toBeNull(); // door 19 opens tomorrow
});
