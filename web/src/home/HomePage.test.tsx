import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { myGames } from '../shared/my-games';
import { clearMyGames } from './fixtures';
import type { GameHome } from './game';
import { HomePage } from './HomePage';

vi.mock('../shared/ui/Pim', () => ({ Pim: () => null })); // drawn on a canvas, which jsdom has not
const fake = (over: Partial<GameHome> = {}): GameHome => ({
  load: () => {}, ready: () => true, next: () => ({ href: '/crates/level/60', text: '60' }), done: 59, total: 710, today: () => 'open', todayHref: '/crates/daily/2026-12-23', todayTier: () => 'Hard', streak: () => 2, ...over,
});
const homes: Record<string, GameHome | null> = {};
vi.mock('./game', async (original) => ({ ...(await original<typeof import('./game')>()), openHome: async (id: string) => homes[id] ?? null }));

beforeEach(() => { vi.stubGlobal('scrollTo', () => {}); });
afterEach(() => { vi.unstubAllGlobals(); clearMyGames(); for (const id in homes) delete homes[id]; });

const list = [
  { id: 'crates', title: 'Crates', path: '/crates', icon: 'package' },
  { id: 'hive', title: 'Hive', path: '/hive', icon: 'hexagon', beta: true },
  { id: 'jewels', title: 'Jewels', path: '/jewels', icon: 'gem' },
  { id: 'escape', title: 'Escape', path: '/escape', icon: 'door-open' },
];
function open(games: () => Response = () => Response.json(list), at = '/') {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => (url === '/games.json' ? games() : new Response('no', { status: 404 }))));
  window.history.replaceState(null, '', at);
  return render(() => <Router><Route path="/" component={HomePage} /><Route path="*" component={() => <p>elsewhere</p>} /></Router>);
}
const groups = (c: HTMLElement) => Object.fromEntries([...c.querySelectorAll('.home-group')].map((g) => [g.getAttribute('aria-label'), [...g.querySelectorAll('.home-tile')].map((x) => x.getAttribute('aria-label'))]));
const button = (name: string) => screen.findByRole('button', { name });
const at = () => window.location.pathname + window.location.hash;

test('one gold button, and it continues with the next level', async () => {
  homes.crates = fake();
  const { container } = open();
  const go = await screen.findByRole('link', { name: 'Crates: Continue with level 60' });
  expect(go.getAttribute('href')).toBe('/crates/level/60');
  expect(go.textContent).toBe('Continue with level 60');
  expect([...container.querySelectorAll('.ui-gold')]).toEqual([go]);
});

test('today counts all games shown', async () => {
  homes.crates = fake({ today: () => 'solved' });
  homes.hive = fake();
  open();
  await screen.findByRole('img', { name: '1 of 4 solved' });
  screen.getByText('1 of 4');
});

test('a new player starts with the first level, without a number', async () => {
  homes.crates = fake({ done: 0, next: () => ({ href: '/crates/level/1', text: '1' }) });
  open();
  expect((await screen.findByRole('link', { name: 'Crates: Play' })).getAttribute('href')).toBe('/crates/level/1');
});

test('a game whose part does not load keeps its tile and its way', async () => {
  homes.crates = fake();
  open();
  expect((await screen.findByRole('link', { name: 'Hive' })).getAttribute('href')).toBe('/hive');
  expect(screen.getByRole('link', { name: 'Hive: today’s challenge is not there yet' }).getAttribute('href')).toBe('/hive#daily');
});

test('without the list of games it says so and tries again', async () => {
  let answer = () => new Response('no', { status: 502 });
  open(() => answer());
  const again = await button('Try again');
  answer = () => Response.json(list);
  fireEvent.click(again);
  await screen.findByRole('link', { name: 'Crates' });
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
});

test('a star counts at once, and the game is among the favorites after Done', async () => {
  const { container } = open();
  fireEvent.click(await button('Edit games'));
  fireEvent.click(await button('Favorite: Hive'));
  expect(at()).toBe('/#edit');
  expect(groups(container)).toEqual({ 'All games': ['Crates', 'Hive', 'Jewels', 'Escape'] });
  expect(screen.queryByRole('link', { name: 'Hive' })).toBeNull(); // the page itself is not there meanwhile
  fireEvent.click(await button('Done'));
  await screen.findByRole('link', { name: 'Hive' });
  expect(at()).toBe('/');
  expect(groups(container)).toEqual({ Favorites: ['Hive'], 'More games': ['Crates', 'Jewels', 'Escape'] });
  expect(document.activeElement).toBe(await button('Edit games'));
});

test('a hidden favorite is a favorite again once it is shown', async () => {
  myGames.toggleFavorite('hive');
  const { container } = open();
  fireEvent.click(await button('Edit games'));
  fireEvent.click(await button('Hide Hive'));
  fireEvent.click(await button('Done'));
  const hidden = await button('1 hidden game');
  expect(groups(container)).toEqual({ 'All games': ['Crates', 'Jewels', 'Escape'] });
  fireEvent.click(hidden);
  await button('Hide Hive');
  expect(groups(container)).toEqual({ 'All games': ['Crates', 'Jewels', 'Escape'], Hidden: ['Hive'] });
  fireEvent.click(await button('Hide Hive'));
  fireEvent.click(await button('Done'));
  await screen.findByRole('link', { name: 'Hive' });
  expect(groups(container)).toEqual({ Favorites: ['Hive'], 'More games': ['Crates', 'Jewels', 'Escape'] });
});

test('the browser’s way back closes the edit view like Done', async () => {
  const { container } = open();
  fireEvent.click(await button('Edit games'));
  fireEvent.click(await button('Favorite: Escape'));
  window.history.back();
  await screen.findByRole('link', { name: 'Escape' });
  expect(at()).toBe('/');
  expect(groups(container).Favorites).toEqual(['Escape']);
});

test('the edit view opened by its address: Done leads to the page', async () => {
  open(undefined, '/#edit');
  await button('Favorite: Crates');
  fireEvent.click(await button('Done'));
  await screen.findByRole('link', { name: 'Crates' });
  expect(at()).toBe('/');
});

test('all games hidden: the page says so and leads to the edit view', async () => {
  for (const g of list) myGames.toggleHidden(g.id);
  open();
  await screen.findByText('All games are hidden');
  expect(screen.queryByText('Today’s challenges')).toBeNull();
  fireEvent.click(await button('Edit'));
  await button('Hide Crates');
  expect(at()).toBe('/#edit');
});
