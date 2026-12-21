import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { addTime, gameOf, localDay, playedHere, sendTime, unsent } from './playtime';

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

test('a page belongs to its game, the rest of the app to "other", the admin pages to none', () => {
  expect(gameOf('/crates/level/3')).toBe('crates');
  expect(gameOf('/bubbles')).toBe('bubbles');
  expect(gameOf('/hive/daily/2026-12-21')).toBe('hive');
  expect(gameOf('/sokoban/level/1')).toBe('crates');
  expect(gameOf('/')).toBe('other');
  expect(gameOf('/leaderboard')).toBe('other');
  expect(gameOf('/admin/stats')).toBeNull();
});

test('time adds up per day and game, and old days are forgotten', () => {
  const day = new Date(2026, 11, 21, 10);
  addTime('crates', 60, new Date(2026, 9, 1)); // older than the days kept, once days later are played
  addTime('crates', 5, day);
  addTime('crates', 5.5, day);
  addTime('hive', 3, day);
  expect(playedHere()).toEqual({ [localDay(day)]: { crates: 10.5, hive: 3 } });
});

test('only what grew is sent, and once the server has it, not again', async () => {
  const day = new Date(2026, 11, 21, 10);
  addTime('crates', 30.4, day);
  addTime('hive', 0.5, day); // not a whole second yet
  expect(unsent().entries).toEqual([{ day: '2026-12-21', game: 'crates', seconds: 30 }]);
  const fetch = vi.fn(async () => new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetch);
  await sendTime();
  expect(fetch).toHaveBeenCalledOnce();
  const body = JSON.parse((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
  expect(body.device).toMatch(/^[0-9a-f-]{36}$/);
  expect(unsent().entries).toEqual([]);
  addTime('crates', 5, day);
  expect(unsent().entries).toEqual([{ day: '2026-12-21', game: 'crates', seconds: 35 }]);
});

test('offline, the time waits', async () => {
  addTime('bubbles', 20, new Date(2026, 11, 21));
  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
  await sendTime();
  expect(unsent().entries).toHaveLength(1);
});
