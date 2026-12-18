import { beforeEach, expect, test, vi } from 'vitest';

const level = (holiday: string, year: number, n: number, from: string, to: string, day: string) => ({
  id: `bholiday-${holiday}-${year}-${n}`, holiday, year, n, from, to, day,
  cols: 11, rows: ['11'], shots: 5, par: 2, tier: 3, solution: [{ deg: 90, swap: false }], stars: [1, 2, 3],
});

let mod: typeof import('./holiday-levels');
beforeEach(async () => {
  vi.resetModules();
  localStorage.clear();
  const xmas = Array.from({ length: 19 }, (_, i) => level('christmas', 2026, i + 1, '2026-12-01', '2026-12-26', `2026-12-${String(i + 1).padStart(2, '0')}`));
  const past = level('valentine', 2026, 1, '2026-02-14', '2026-02-14', '2026-02-14');
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ levels: [...xmas, past, { id: 'broken' }] })));
  mod = await import('./holiday-levels');
  await mod.refreshHolidays();
});

test('takes the levels from the server, labelled, and keeps them on the device', () => {
  expect(mod.holidayLevels()).toHaveLength(20);
  expect(mod.holidayLevels()[0].label).toBe('Hard');
  expect(JSON.parse(localStorage.getItem('games.bubbles.holidays.v1')!)).toHaveLength(20);
});

test('finds the set that is on, those that are over and the next open level', () => {
  const xmas = mod.holidaySetOn('2026-12-18')!;
  expect(xmas.holiday).toBe('christmas');
  expect(mod.pastHolidaySets('2026-12-18').map((s) => s.holiday)).toEqual(['valentine']);
  expect(mod.nextHolidayLevel(xmas.levels[16], '2026-12-18')?.n).toBe(18);
  expect(mod.nextHolidayLevel(xmas.levels[17], '2026-12-18')).toBeNull(); // door 19 opens tomorrow
});
