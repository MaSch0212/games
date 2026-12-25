import { beforeEach, expect, test } from 'vitest';
import { addTime } from '../shared/playtime';
import { drops } from './AdminStatsPage';
import { daysBefore, duration } from './format';
import { barsOf, localStats, type MineGame } from './mine';

beforeEach(() => localStorage.clear());

test('durations read as people say them', () => {
  expect(duration(0, 'en')).toBe('0 min');
  expect(duration(42, 'en')).toBe('42 s');
  expect(duration(720, 'en')).toBe('12 min');
  expect(duration(3 * 3600 + 5 * 60, 'en')).toBe('3 h 05 min');
  expect(duration(12 * 3600 + 40 * 60, 'en', true)).toBe('13 h');
});

test('the biggest drops of a campaign', () => {
  expect(drops([20, 18, 9, 9, 3, 3])).toEqual([{ level: 5, share: 1 / 3 }, { level: 3, share: 0.5 }, { level: 2, share: 0.9 }]);
  expect(drops([2, 1])).toEqual([]); // too few to tell
});

test('signed out, the settings show what this device played', () => {
  const at = (day: string) => new Date(day + 'T12:00:00');
  for (const day of ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-20', '2026-12-21']) addTime('crates', 600, at(day));
  addTime('other', 30, at('2026-12-21'));
  const m = localStats('2026-12-21');
  expect(m.seconds).toBe(3030);
  expect(m.days).toBe(5);
  expect(m.first).toBe('2026-12-15');
  expect(m.streak).toBe(2);
  expect(m.bestStreak).toBe(3);
  expect(m.recent).toHaveLength(14);
  expect(m.recent[13]).toEqual({ day: '2026-12-21', seconds: 630 });
  expect(m.games.find((g) => g.id === 'crates')?.days).toBe(5);
  expect(daysBefore('2026-03-01', 1)).toBe('2026-02-28');
});

test('each game has its own days in a row and last 14 days', () => {
  const at = (day: string) => new Date(day + 'T12:00:00');
  for (const day of ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-15', '2026-12-20', '2026-12-21']) addTime('crates', 600, at(day));
  addTime('hive', 60, at('2026-12-21'));
  const m = localStats('2026-12-21');
  const of = (id: string) => m.games.find((g) => g.id === id)!;
  expect([of('crates').streak, of('crates').bestStreak, of('crates').recent![13].seconds]).toEqual([2, 3, 600]);
  expect([of('hive').streak, of('hive').bestStreak, of('hive').recent![13].seconds]).toEqual([1, 1, 60]);
  expect([of('bubbles').streak, of('bubbles').bestStreak]).toEqual([0, 0]);
  expect(of('bubbles').recent).toHaveLength(14);
  expect(of('bubbles').recent!.every((d) => d.seconds === 0)).toBe(true);
});

const played = (id: string, seconds: number): MineGame => ({ id, seconds, days: 1, solved: 0, daily: 0, onTime: 0, flawless: 0, built: 0, shared: 0 });

test('up to six games played have a bar each, the longest first; never played ones and the rest of the app are none of them', () => {
  const games = [1, 6, 2, 5, 3, 4].map((n) => played(`g${n}`, n));
  const bars = barsOf([...games, played('never', 0), played('other', 1000)]);
  expect(bars.own.map((g) => g.id)).toEqual(['g6', 'g5', 'g4', 'g3', 'g2', 'g1']);
  expect(bars.rest).toBeNull();
  expect(bars.other).toBe(1000);
});

test('with seven games played, five have a bar and the others one together', () => {
  const bars = barsOf([1, 6, 2, 7, 5, 3, 4].map((n) => played(`g${n}`, n * 10)));
  expect(bars.own.map((g) => g.id)).toEqual(['g7', 'g6', 'g5', 'g4', 'g3']);
  expect(bars.rest).toEqual({ count: 2, seconds: 30 });
  expect(bars.other).toBe(0);
});
