import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const level = (date: string, theme = 'ice') => ({ id: `daily-${date}`, date, theme, rows: ['#####', '#@$.#', '#####'], par: 1, score: 40, tier: 3, label: 'Hard', mech: [] });

async function load(levels: unknown[]) {
  vi.resetModules();
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ levels }))));
  const mod = await import('./daily');
  await mod.refreshDaily();
  return mod;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 16, 23, 30)); // Wednesday, late in the evening here
});
afterEach(() => vi.useRealTimers());

test("today is this device's date", async () => {
  const { localToday } = await load([]);
  expect(localToday()).toBe('2026-12-16');
  expect(localToday(new Date(2027, 0, 5, 0, 1))).toBe('2027-01-05');
});

test('the list keeps what makes sense and stays on the device', async () => {
  const mod = await load([level('2026-12-16'), level('2026-12-15'), { id: 'x', date: 'yesterday' }, null]);
  expect(mod.dailyLevels().map((l) => l.date)).toEqual(['2026-12-16', '2026-12-15']);
  expect(JSON.parse(localStorage.getItem('games.sokoban.daily.v1')!)).toHaveLength(2);
  expect(mod.todaysDaily()?.id).toBe('daily-2026-12-16');
  expect((await mod.findDaily('2026-12-15'))?.theme).toBe('ice');
});

test('a server that does not answer leaves the copy alone', async () => {
  const mod = await load([level('2026-12-16')]);
  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
  await mod.refreshDaily();
  expect([mod.dailyState(), mod.dailyLevels().length]).toEqual(['offline', 1]);
});

test('a streak counts the days in a row solved on the day, and today only once solved', async () => {
  const mod = await load(['2026-12-16', '2026-12-15', '2026-12-14', '2026-12-12'].map((d) => level(d)));
  const onTime = (ids: string[]) => (id: string) => ids.includes(id);
  expect(mod.streak(onTime(['daily-2026-12-15', 'daily-2026-12-14', 'daily-2026-12-12']))).toBe(2); // the 13th had no level
  expect(mod.streak(onTime(['daily-2026-12-16', 'daily-2026-12-15']))).toBe(2);
  expect(mod.streak(onTime(['daily-2026-12-14']))).toBe(0);
});

test('weeks run Monday to Sunday, newest first, from this week back to the oldest level', async () => {
  const mod = await load([level('2026-12-16', 'ice'), level('2026-12-14', 'ice'), level('2026-12-06', 'hole')]);
  const weeks = mod.weeks();
  expect(weeks.map((w) => [w.monday, w.theme])).toEqual([['2026-12-14', 'ice'], ['2026-12-07', null], ['2026-11-30', 'hole']]);
  expect(weeks[0].days.map((d) => d.level?.date ?? null)).toEqual(['2026-12-14', null, '2026-12-16', null, null, null, null]);
});
