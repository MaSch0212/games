import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createLastPlayed, lastPlayed, WatchPlayed } from './last-played';

const KEY = 'games.last-played';
const stored = () => JSON.parse(localStorage.getItem(KEY) ?? '{}');

beforeEach(() => localStorage.clear());
afterEach(() => { vi.restoreAllMocks(); history.replaceState(null, '', '/'); });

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

test('going to a page inside the app marks its game', async () => {
  let now = 1000;
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  const paths = ['/hive', '/hive/level/1', '/jewels/zen'];
  render(() => (
    <Router root={(props) => <><WatchPlayed />{paths.map((p) => <a href={p}>to {p}</a>)}{props.children}</>}>
      <Route path="/" component={() => <p>at home</p>} />
      <Route path="/hive" component={() => <p>at the hub</p>} />
      <Route path="/hive/level/:n" component={() => <p>at a level</p>} />
      <Route path="/jewels/zen" component={() => <p>at zen</p>} />
    </Router>
  ));
  const go = async (path: string, there: string) => { fireEvent.click(screen.getByText(`to ${path}`)); await screen.findByText(there); };
  await screen.findByText('at home');
  expect(lastPlayed()).toEqual({});

  await go('/hive/level/1', 'at a level');
  await vi.waitFor(() => expect(lastPlayed().hive).toBe(1000));

  now = 2000;
  await go('/hive', 'at the hub');
  expect(lastPlayed()).toEqual({ hive: 1000 });

  await go('/hive/level/1', 'at a level');
  await vi.waitFor(() => expect(lastPlayed().hive).toBe(2000));
  now = 3000;
  await go('/jewels/zen', 'at zen');
  await vi.waitFor(() => expect(lastPlayed()).toEqual({ hive: 2000, jewels: 3000 }));

  // another tab's play comes in: the page open here is not marked again
  now = 5000;
  localStorage.setItem(KEY, '{"hive":4000}');
  window.dispatchEvent(new StorageEvent('storage', { key: KEY, storageArea: localStorage }));
  expect(lastPlayed()).toEqual({ hive: 4000, jewels: 3000 });
});
