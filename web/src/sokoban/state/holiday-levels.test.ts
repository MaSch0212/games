import { describe, expect, it } from 'vitest';
import { AHEAD_DAYS, holidayPlan, holidaysAround, PER_HOLIDAY } from '../core/holidays.js';
import { holidaySetOn, holidaySets, type HolidayLevel } from './holiday-levels';

const level = (holiday: HolidayLevel['holiday'], year: number, n: number, from: string, to: string): HolidayLevel =>
  ({ id: `holiday-${holiday}-${year}-${n}`, holiday, year, n, from, to, theme: 'ice', rows: ['#####', '#@$.#', '#####'], par: 90, score: 60, tier: 5, label: 'Master', mech: [] });

describe('holiday levels', () => {
  it('are planned per holiday and year: the holiday tile first, any tiles last', () => {
    expect(PER_HOLIDAY).toBe(3);
    expect(holidayPlan('christmas', 2026, 1)).toMatchObject({ id: 'holiday-christmas-2026-1', from: '2026-12-01', to: '2026-12-26', theme: 'ice' });
    expect(holidayPlan('easter', 2027, 3)).toMatchObject({ from: '2027-03-21', to: '2027-03-29', theme: 'mixed' });
    expect(holidayPlan('christmas', 2026, 1).seed).not.toBe(holidayPlan('christmas', 2026, 2).seed);
    expect(() => holidayPlan('christmas', 2026, 4)).toThrow();
  });

  it('are generated a month ahead', () => {
    const xmas = holidaysAround('2026-12-15').find((h) => h.holiday === 'christmas' && h.year === 2026)!;
    expect(AHEAD_DAYS).toBe(30);
    expect(xmas).toMatchObject({ from: '2026-12-01', generate: '2026-11-01', levels: 3 });
    const all = holidaysAround('2026-12-15');
    expect(all.map((h) => h.from)).toEqual([...all.map((h) => h.from)].sort());
  });

  it('group into sets, the newest first, and find the one that is on', () => {
    const levels = [
      level('christmas', 2026, 2, '2026-12-01', '2026-12-26'), level('christmas', 2026, 1, '2026-12-01', '2026-12-26'),
      level('halloween', 2026, 1, '2026-10-29', '2026-10-31'), level('newyear', 2026, 1, '2026-12-31', '2027-01-01'),
    ];
    const sets = holidaySets(levels);
    expect(sets.map((s) => `${s.holiday}:${s.levels.map((l) => l.n).join('')}`)).toEqual(['newyear:1', 'christmas:12', 'halloween:1']);
    expect(holidaySetOn('2026-12-24', sets)?.holiday).toBe('christmas');
    expect(holidaySetOn('2027-01-01', sets)?.holiday).toBe('newyear');
    expect(holidaySetOn('2026-12-28', sets)).toBe(null);
  });
});
