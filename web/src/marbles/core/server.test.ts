import { expect, test } from 'vitest';
import { addDays } from '../../crates/core/dates.js';
import { compile } from './board.js';
import { resultOf } from './play.js';
import { DAY_TIERS, generateMarblesDaily, generateMarblesHoliday, THEMES, weekTheme } from './server.js';
import { solve } from './solver.js';

test('a week has one theme, and every theme comes once in as many weeks as there are', () => {
  let monday = '2026-12-21';
  const all: string[] = [];
  for (let w = 0; w < 5 * THEMES.length; w++, monday = addDays(monday, 7)) {
    expect(weekTheme(addDays(monday, 6))).toBe(weekTheme(monday));
    all.push(weekTheme(monday));
  }
  expect(new Set(all)).toEqual(new Set(THEMES));
  for (const t of THEMES) expect(all.filter((x) => x === t).length, t).toBeGreaterThanOrEqual(4);
});

test('a day’s challenge has its date, its weekday’s tier and the week’s extra, and can be won in its par', () => {
  expect(DAY_TIERS).toEqual([3, 3, 3, 3, 4, 4, 4]);
  for (const date of ['2026-12-21', '2027-01-05']) {
    const l = generateMarblesDaily(date, { budgetMs: 8000 })!;
    expect([l.id, l.date, l.theme, l.tier]).toEqual(['mdaily-' + date, date, weekTheme(date), 3]);
    expect(l.features).toEqual(l.theme === 'plain' ? [] : [l.theme]);
    expect(l).not.toHaveProperty('exact');
    expect(resultOf(solve(compile(l), undefined, { beam: 1500 }) as { peak: number })).toBe(l.par);
  }
}, 60000);

test('a holiday level has the plan’s id and days', () => {
  const l = generateMarblesHoliday('christmas', 2026, 1, { budgetMs: 8000 })!;
  expect([l.id, l.tier, l.n]).toEqual(['mholiday-christmas-2026-1', 2, 1]);
  expect(l.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(resultOf(solve(compile(l), undefined, { beam: 1500 }) as { peak: number })).toBe(l.par);
}, 60000);
