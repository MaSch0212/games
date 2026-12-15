import { describe, expect, it } from 'vitest';
import { AHEAD_DAYS, HOLIDAY_LEVELS, holidayPlan, holidaysAround } from '../core/holidays.js';
import { holidaySetOn, holidaySets, isOpen, nextHolidayLevel, pastHolidaySets, type HolidayLevel } from './holiday-levels';

const level = (holiday: HolidayLevel['holiday'], year: number, n: number, from: string, to: string, day = from): HolidayLevel =>
  ({ id: `holiday-${holiday}-${year}-${n}`, holiday, year, n, from, to, day, theme: 'ice', rows: ['#####', '#@$.#', '#####'], par: 90, score: 60, tier: 5, label: 'Master', mech: [] });

describe('holiday levels', () => {
  it('are 24 for the big holidays and 4 for the one-day ones', () => {
    expect(HOLIDAY_LEVELS).toEqual({ christmas: 24, newyear: 24, easter: 24, carnival: 24, halloween: 24, valentine: 4, aprilfools: 4 });
    expect(() => holidayPlan('valentine', 2027, 5)).toThrow();
    expect(() => holidayPlan('christmas', 2026, 25)).toThrow();
  });

  it('are an Advent calendar at Christmas and all open on the first day otherwise', () => {
    expect(holidayPlan('christmas', 2026, 1)).toMatchObject({ id: 'holiday-christmas-2026-1', from: '2026-12-01', to: '2026-12-26', day: '2026-12-01', theme: 'ice' });
    expect(holidayPlan('christmas', 2026, 20).day).toBe('2026-12-20');
    expect(holidayPlan('easter', 2027, 17)).toMatchObject({ from: '2027-03-21', to: '2027-04-04', day: '2027-03-21' });
    expect(holidayPlan('easter', 2027, 3).theme).toBe('mixed');
    expect(holidayPlan('christmas', 2026, 1).seed).not.toBe(holidayPlan('christmas', 2026, 2).seed);
  });

  it('are generated a month ahead', () => {
    const all = holidaysAround('2026-12-15');
    expect(AHEAD_DAYS).toBe(30);
    expect(all.find((h) => h.holiday === 'christmas' && h.year === 2026)).toMatchObject({ from: '2026-12-01', generate: '2026-11-01', levels: 24 });
    expect(all.find((h) => h.holiday === 'aprilfools' && h.year === 2027)).toMatchObject({ levels: 4 });
    expect(all.map((h) => h.from)).toEqual([...all.map((h) => h.from)].sort());
  });

  it('group into sets, the newest first, show the one that is on and keep the others for later', () => {
    const levels = [
      level('christmas', 2026, 2, '2026-12-01', '2026-12-26', '2026-12-02'), level('christmas', 2026, 1, '2026-12-01', '2026-12-26', '2026-12-01'),
      level('halloween', 2026, 1, '2026-10-20', '2026-11-02'), level('newyear', 2026, 1, '2026-12-27', '2027-01-09'),
    ];
    const sets = holidaySets(levels);
    expect(sets.map((s) => `${s.holiday}:${s.levels.map((l) => l.n).join('')}`)).toEqual(['newyear:1', 'christmas:12', 'halloween:1']);
    expect(holidaySetOn('2026-12-24', sets)?.holiday).toBe('christmas');
    expect(holidaySetOn('2027-01-01', sets)?.holiday).toBe('newyear');
    expect(pastHolidaySets('2026-12-24', sets).map((s) => s.holiday)).toEqual(['halloween']);
    expect(pastHolidaySets('2027-01-10', sets).map((s) => s.holiday)).toEqual(['newyear', 'christmas', 'halloween']);
  });

  it('opens an Advent door on its day, and goes on to the next only once it is open', () => {
    const one = level('christmas', 2026, 1, '2026-12-01', '2026-12-26', '2026-12-01');
    const two = level('christmas', 2026, 2, '2026-12-01', '2026-12-26', '2026-12-02');
    expect(isOpen(two, '2026-12-01')).toBe(false);
    expect(isOpen(two, '2026-12-02')).toBe(true);
    expect(nextHolidayLevel(one, '2026-12-01', [one, two])).toBe(null);
    expect(nextHolidayLevel(one, '2026-12-02', [one, two])).toBe(two);
  });
});
