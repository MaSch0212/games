import { describe, expect, it } from 'vitest';
import { addDays } from '../../sokoban/core/dates.js';
import { levelErrors } from './rules.js';
import { DAY_SIZES, DAY_TIERS, THEME_GAP, THEMES, generateHiveDaily, generateHiveHoliday, weekTheme } from './server.js';

describe('Hive daily challenges', () => {
  it('gives a date a valid level of its weekday’s tier, board and the week’s clue', () => {
    for (const date of ['2026-12-21', '2026-12-23']) { // a Monday (Medium) and a Wednesday (Hard)
      const day = date === '2026-12-21' ? 0 : 2;
      const l = generateHiveDaily(date)!;
      expect(l.id).toBe('hdaily-' + date);
      expect(l.date).toBe(date);
      expect(l.tier).toBe(DAY_TIERS[day]);
      expect([l.w, l.h]).toEqual(DAY_SIZES[day]);
      expect(levelErrors(l)).toEqual([]);
      expect(l.stars).toHaveLength(2);
      expect(l.par).toBeGreaterThan(0);
      const theme = weekTheme(date);
      expect(l.theme).toBe(theme.id);
      expect(l.features).toEqual(theme.features);
    }
  }, 60000);

  it('never gives a week the theme of the weeks just before', () => {
    const ids = THEMES.map((t) => t.id);
    expect(ids).toEqual(['plain', 'radius', 'line', 'together', 'apart', 'hidden', 'lineRun', 'hole']);
    let monday = '2024-01-01';
    const seen: string[] = [];
    for (let w = 0; w < 300; w++, monday = addDays(monday, 7)) {
      const theme = weekTheme(monday).id;
      expect(seen.slice(-THEME_GAP)).not.toContain(theme);
      // the whole week shares it
      expect(weekTheme(addDays(monday, 6)).id).toBe(theme);
      seen.push(theme);
    }
    expect(new Set(seen).size).toBe(THEMES.length);
  });

  it('makes a holiday level with the plan’s id and days', () => {
    const l = generateHiveHoliday('christmas', 2026, 1)!;
    expect(l.id).toBe('hholiday-christmas-2026-1');
    expect(l.tier).toBe(2);
    expect(l.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(levelErrors(l)).toEqual([]);
  }, 60000);
});
