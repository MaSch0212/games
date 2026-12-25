// The way into a level as the app goes it. In a file of its own: it reads the app's one store, which other tests would have filled.
import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { lastPlayed, WatchPlayed } from './last-played';

const KEY = 'games.last-played';

beforeEach(() => localStorage.clear());
afterEach(() => { vi.restoreAllMocks(); history.replaceState(null, '', '/'); });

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
