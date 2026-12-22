import { beforeEach, expect, test, vi } from 'vitest';

const level = (date: string) => ({ id: 'h2daily-' + date, date, theme: 'line', w: 1, h: 1, rows: ['e'], marks: ['n'], lines: [], tier: 3, stars: [2, 1], par: 60 });

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  localStorage.setItem('games.hive.daily.v1', JSON.stringify(['2026-12-22', '2026-12-21', '2026-12-20', '2026-12-19'].map(level)));
});

test('the streak is the days in a row won on time, up to today', async () => {
  const { streak } = await import('./daily');
  const won = (...dates: string[]) => (id: string) => dates.some((d) => id === 'h2daily-' + d);
  expect(streak(won(), '2026-12-22')).toBe(0);
  expect(streak(won('2026-12-22', '2026-12-21'), '2026-12-22')).toBe(2);
  // today not played yet: the days before still count; a gap ends it
  expect(streak(won('2026-12-21', '2026-12-20'), '2026-12-22')).toBe(2);
  expect(streak(won('2026-12-22', '2026-12-20'), '2026-12-22')).toBe(1);
});

test('a day won on time before the levels were made anew still counts: the streak goes on', async () => {
  const { streak, legacyDailyId } = await import('./daily');
  expect(legacyDailyId('2026-12-21')).toBe('hdaily-2026-12-21');
  // three old days (the last before any new level is listed), then today's new level
  const onTime = (id: string) => ['hdaily-2026-12-18', 'hdaily-2026-12-19', 'hdaily-2026-12-20', 'hdaily-2026-12-21', 'h2daily-2026-12-22'].includes(id);
  expect(streak(onTime, '2026-12-22')).toBe(5);
  // today's new level not won yet, the old one of today was: today counts
  expect(streak((id) => id === 'hdaily-2026-12-22' || id === 'hdaily-2026-12-21', '2026-12-22')).toBe(2);
});
