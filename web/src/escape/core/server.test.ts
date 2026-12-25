import { expect, test } from 'vitest';
import { addDays } from '../../crates/core/dates.js';
import { compile } from './board.js';
import { makeLevel } from './level.js';
import { DAY_TIERS, generateEscapeDaily, generateEscapeHoliday, THEMES, weekTheme } from './server.js';
import { solve } from './solver.js';

test('a week has one theme, and every theme comes once in fifteen weeks', () => {
  let monday = '2026-12-21';
  const all: string[] = [];
  for (let w = 0; w < 75; w++, monday = addDays(monday, 7)) {
    expect(weekTheme(addDays(monday, 6))).toBe(weekTheme(monday));
    all.push(weekTheme(monday));
  }
  expect(new Set(all)).toEqual(new Set(THEMES));
  for (const t of THEMES) expect(all.filter((x) => x === t).length, t).toBeGreaterThanOrEqual(4);
});

test('a day’s challenge has its date, its weekday’s tier and the week’s extra, and can be won in its par', () => {
  expect(DAY_TIERS).toEqual([3, 3, 3, 3, 4, 4, 4]);
  for (const date of ['2026-12-21', '2027-01-05']) {
    const l = generateEscapeDaily(date, { budgetMs: 15000 })!;
    expect([l.id, l.date, l.theme, l.tier]).toEqual(['edaily-' + date, date, weekTheme(date), 3]);
    expect(l.features).toEqual(l.theme === 'plain' ? [] : [l.theme]);
    expect(l).not.toHaveProperty('exact');
    expect(solve(compile(l)).par).toBe(l.par);
  }
}, 60000);

test('a level asked for with an extra has it, however short the time', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const l = makeLevel({ tier: 3, features: ['count'], seed, timeMs: 700, maxStates: 20000 });
    if (l) expect([seed, l.features]).toEqual([seed, ['count']]);
  }
}, 30000);

test('a level with some of the extras picked has one at least', () => {
  expect(makeLevel({ tier: 1, pick: ['mat', 'fuse', 'count', 'lock'], seed: 209459, timeMs: 4000 })!.features).not.toEqual([]);
}, 30000);

test('a holiday level has the plan’s id and days', () => {
  const l = generateEscapeHoliday('christmas', 2026, 1, { budgetMs: 8000 })!;
  expect([l.id, l.tier, l.n]).toEqual(['eholiday-christmas-2026-1', 2, 1]);
  expect(l.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(solve(compile(l)).par).toBe(l.par);
}, 60000);
