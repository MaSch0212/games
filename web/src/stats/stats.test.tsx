import { beforeEach, expect, test } from 'vitest';
import { addTime } from '../shared/playtime';
import { drops } from './AdminStatsPage';
import { daysBefore, duration } from './format';
import { localStats } from './MyStats';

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
