import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, expect, test, vi } from 'vitest';
import type { GameHome } from './game';
import { HomePage } from './HomePage';

const fake = (over: Partial<GameHome> = {}): GameHome => ({
  load: () => {}, ready: () => true, next: () => ({ href: '/crates/level/60', text: '60' }), done: 59, total: 710, today: () => 'open', todayHref: '/crates/daily/2026-12-23', todayTier: () => 'Hard', streak: () => 2, ...over,
});
const homes: Record<string, GameHome | null> = {};
vi.mock('./game', async (original) => ({ ...(await original<typeof import('./game')>()), openHome: async (id: string) => homes[id] ?? null }));

afterEach(() => { vi.unstubAllGlobals(); for (const id in homes) delete homes[id]; });

const list = [
  { id: 'crates', title: 'Crates', description: 'Push.', short: 'Push.', path: '/crates', icon: 'package' },
  { id: 'hive', title: 'Hive', description: 'Uncover.', short: 'Uncover.', path: '/hive', icon: 'hexagon', beta: true },
];
function open(games: () => Response = () => Response.json(list)) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => (url === '/games.json' ? games() : new Response('no', { status: 404 }))));
  window.history.replaceState(null, '', '/');
  return render(() => <Router><Route path="/" component={HomePage} /><Route path="*" component={() => <p>elsewhere</p>} /></Router>);
}

test('the card leads to the game\'s page, its button to the next level', async () => {
  homes.crates = fake();
  open();
  expect((await screen.findByRole('link', { name: 'Crates' })).getAttribute('href')).toBe('/crates');
  expect((await screen.findByRole('link', { name: 'Crates: Continue with level 60' })).getAttribute('href')).toBe('/crates/level/60');
  expect(screen.queryByRole('dialog')).toBeNull(); // no dialog at the start
});

test('a new player starts with the first level, without a bar at nought', async () => {
  homes.crates = fake({ done: 0, next: () => ({ href: '/crates/level/1', text: '1' }) });
  open();
  await vi.waitFor(() => expect(screen.getByRole('link', { name: 'Crates: Play' }).getAttribute('href')).toBe('/crates/level/1'));
  expect(screen.queryByRole('progressbar')).toBeNull();
});

test('a game whose part does not load keeps its card and its way', async () => {
  homes.crates = fake();
  open();
  await screen.findByRole('link', { name: 'Crates: Continue with level 60' });
  expect(screen.getByRole('link', { name: 'Hive: Play' }).getAttribute('href')).toBe('/hive');
  expect(screen.getByRole('link', { name: /^Hive: today’s challenge is not there yet/ }).getAttribute('href')).toBe('/hive#daily');
});

test('without the list of games it says so and tries again', async () => {
  let answer = () => new Response('no', { status: 502 });
  open(() => answer());
  const again = await screen.findByRole('button', { name: 'Try again' });
  answer = () => Response.json(list);
  fireEvent.click(again);
  await screen.findByRole('link', { name: 'Crates' });
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
});
