import { describe, expect, it } from 'vitest';
import { christmasDays, easterSunday, holidayDays, holidayOn, previewDate } from './holiday';

const d = (y: number, m: number, day: number, h = 12) => new Date(y, m - 1, day, h);
const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;

describe('holidays', () => {
  it('finds Easter Sunday', () => {
    expect(iso(easterSunday(2024))).toBe('2024-03-31');
    expect(iso(easterSunday(2025))).toBe('2025-04-20');
    expect(iso(easterSunday(2026))).toBe('2026-04-05');
    expect(iso(easterSunday(2027))).toBe('2027-03-28');
    expect(iso(easterSunday(2038))).toBe('2038-04-25');
  });

  it('knows the days of each holiday', () => {
    expect(holidayDays('carnival', 2027).map(iso)).toEqual(['2027-01-27', '2027-02-09']);
    expect(holidayDays('easter', 2027).map(iso)).toEqual(['2027-03-21', '2027-04-04']);
    expect(holidayDays('newyear', 2026).map(iso)).toEqual(['2026-12-27', '2027-01-09']);
    expect(holidayDays('halloween', 2026).map(iso)).toEqual(['2026-10-20', '2026-11-02']);
    // the big holidays last at least 14 days, over many years
    for (let y = 2024; y < 2060; y++) {
      for (const id of ['christmas', 'newyear', 'easter', 'carnival', 'halloween'] as const) {
        const [a, b] = holidayDays(id, y);
        expect(Math.round((b.getTime() - a.getTime()) / 864e5) + 1).toBeGreaterThanOrEqual(14);
      }
    }
  });

  it('tells which holiday a day is', () => {
    expect(holidayOn(d(2026, 12, 1))).toBe('christmas');
    expect(holidayOn(d(2026, 12, 26, 23))).toBe('christmas');
    expect(holidayOn(d(2026, 12, 31, 0))).toBe('newyear');
    expect(holidayOn(d(2027, 1, 9, 23))).toBe('newyear');
    expect(holidayOn(d(2027, 1, 10))).toBe(null);
    expect(holidayOn(d(2026, 12, 27))).toBe('newyear');
    expect(holidayOn(d(2026, 12, 26))).toBe('christmas');
    expect(holidayOn(d(2027, 3, 28))).toBe('easter');
    expect(holidayOn(d(2027, 2, 8))).toBe('carnival');
    expect(holidayOn(d(2027, 10, 31))).toBe('halloween');
    expect(holidayOn(d(2027, 7, 14))).toBe(null);
  });

  it('lets a one-day holiday win over a longer one', () => {
    // Easter 2029 is on 1 April
    expect(holidayOn(d(2029, 4, 1))).toBe('aprilfools');
    expect(holidayOn(d(2029, 3, 31))).toBe('easter');
    // Carnival 2026 runs 12-17 February
    expect(holidayOn(d(2026, 2, 13))).toBe('carnival');
    expect(holidayOn(d(2026, 2, 14))).toBe('valentine');
  });

  it('marks the Christmas days', () => {
    expect(christmasDays(d(2026, 12, 23))).toBe(false);
    expect(christmasDays(d(2026, 12, 24))).toBe(true);
    expect(christmasDays(d(2026, 12, 26))).toBe(true);
  });

  it('previews a holiday from a day within it', () => {
    for (const id of ['christmas', 'newyear', 'easter', 'carnival', 'valentine', 'halloween', 'aprilfools'] as const) {
      expect(holidayOn(previewDate(id, d(2027, 6, 1)))).toBe(id);
    }
  });
});
