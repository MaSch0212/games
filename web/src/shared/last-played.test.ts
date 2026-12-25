import { beforeEach, describe, expect, test } from 'vitest';
import { createLastPlayed } from './last-played';

const KEY = 'games.last-played';
const stored = () => JSON.parse(localStorage.getItem(KEY) ?? '{}');

beforeEach(() => localStorage.clear());

describe('what counts', () => {
  test.each([['/hive/level/3', 'hive'], ['/jewels/zen', 'jewels'], ['/bubbles/daily/2026-12-25', 'bubbles']])('%s is %s being played', (path, game) => {
    const s = createLastPlayed();
    s.markPlayed(path, 1000);
    expect(s.lastPlayed()).toEqual({ [game]: 1000 });
    expect(stored()).toEqual({ [game]: 1000 });
  });

  test.each(['/', '/hive', '/hive/', '/hive/editor/abc', '/crates/bench', '/hive/try/2', '/dev/ui', '/settings', '/admin/stats'])('%s plays no game', (path) => {
    const s = createLastPlayed();
    s.markPlayed(path, 1000);
    expect(s.lastPlayed()).toEqual({});
    expect(localStorage.getItem(KEY)).toBeNull();
  });
});

test('a later time stays when an earlier one comes', () => {
  const s = createLastPlayed();
  s.markPlayed('/hive/level/3', 2000);
  s.markPlayed('/hive/level/4', 1000);
  expect(s.lastPlayed().hive).toBe(2000);
  expect(stored().hive).toBe(2000);
  s.markPlayed('/hive/level/4', 3000);
  expect(createLastPlayed().lastPlayed().hive).toBe(3000);
});

test('what cannot be read counts as never played', () => {
  localStorage.setItem(KEY, '{"hive":"yesterday"');
  expect(createLastPlayed().lastPlayed()).toEqual({});
  localStorage.setItem(KEY, '{"hive":"yesterday","jewels":5}');
  expect(createLastPlayed().lastPlayed()).toEqual({ jewels: 5 });
});

test('two tabs keep both games, and one hears of the other', () => {
  const a = createLastPlayed(), b = createLastPlayed();
  a.markPlayed('/hive/level/3', 1000);
  b.markPlayed('/jewels/zen', 2000);
  expect(createLastPlayed().lastPlayed()).toEqual({ hive: 1000, jewels: 2000 });
  window.dispatchEvent(new StorageEvent('storage', { key: KEY, storageArea: localStorage }));
  expect(a.lastPlayed()).toEqual({ hive: 1000, jewels: 2000 });
});
