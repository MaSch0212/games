import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen, within } from '@solidjs/testing-library';
import { createSignal, onCleanup, Show } from 'solid-js';
import { beforeEach, expect, test, vi } from 'vitest';
import { achievements } from '../../achievements/store';
import * as account from '../account';
import { OverLevel, type LevelPage } from './OverLevel';

const left = vi.fn(), key = vi.fn();
// without a game that has achievements, their page has none to open on
achievements.register({ game: 'hive', defs: [], counters: [], groups: [], ready: async () => {}, values: () => ({}) });
beforeEach(async () => {
  left.mockClear(); key.mockClear();
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/api/leaderboard') return Response.json({ boards: ['overall', 'crates', 'hive'].map((game) => ({ game, levels: 1, entries: [], me: null })) });
    if (url === '/games.json') return Response.json([{ id: 'crates', title: 'Crates' }, { id: 'hive', title: 'Hive' }]);
    if (url === '/api/auth/providers') return Response.json({ providers: ['google'] });
    return new Response('{}', { status: url === '/api/account' ? 401 : 404 });
  }));
  await account.refreshAccount();
});

function level(page: LevelPage) {
  window.history.replaceState(null, '', '/hive/level/3');
  const Level = () => {
    const [open, setOpen] = createSignal<LevelPage | null>(null);
    window.addEventListener('keydown', key); // as the games' own keys
    onCleanup(() => { left(); window.removeEventListener('keydown', key); });
    return (
      <div>
        <button type="button" onClick={() => setOpen(page)}>open</button>
        <Show when={open()}>{(p) => <OverLevel page={p()} game="hive" onClose={() => setOpen(null)} />}</Show>
      </div>
    );
  };
  render(() => <Router><Route path="/hive/level/:n" component={Level} /></Router>);
  fireEvent.click(screen.getByRole('button', { name: 'open' }));
}

test('settings lie over the level; Escape closes only them and the level stays', () => {
  level('settings');
  expect(screen.getByRole('dialog', { name: 'Settings' })).toBeTruthy();
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(key).not.toHaveBeenCalled();
  expect(left).not.toHaveBeenCalled();
  expect(location.pathname).toBe('/hive/level/3');
});

test('signing in from there leads back to the level', () => {
  level('settings');
  fireEvent.click(screen.getByRole('tab', { name: 'Account' }));
  expect(location.pathname + location.hash).toBe('/hive/level/3');
  expect(screen.getByRole('link', { name: /Continue with Google/ }).getAttribute('href')).toContain(encodeURIComponent('/hive/level/3'));
});

/** The picker's button. */
const picker = () => within(screen.getByRole('group', { name: 'Choose a game' })).getByRole('button');

test("the leaderboard opens on the game, and choosing another one does not leave the level", async () => {
  level('leaderboard');
  await vi.waitFor(() => expect(picker().textContent).toBe('Hive'));
  fireEvent.click(picker());
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Choose a game' })).getByRole('button', { name: 'Crates' }));
  await vi.waitFor(() => expect(picker().textContent).toBe('Crates'));
  expect(location.pathname + location.hash).toBe('/hive/level/3');
  expect(left).not.toHaveBeenCalled();
});

test('in the leaderboard, only signing in leaves the level, and it leads back to it', async () => {
  level('leaderboard');
  const signIn = await screen.findByRole('link', { name: 'Continue with Google' });
  expect(signIn.getAttribute('href')).toContain(encodeURIComponent('/hive/level/3'));
  expect(screen.getAllByRole('link')).toEqual([signIn]);
});

test("the achievements open on the game", async () => {
  level('achievements');
  expect(screen.getByRole('dialog', { name: 'Achievements' })).toBeTruthy();
  await vi.waitFor(() => expect(picker().textContent).toBe('Hive'));
});

test("an admin's way to the statistics of all players is on the settings page only, as it would leave the level", async () => {
  localStorage.setItem('games.account.providers', '["google"]');
  localStorage.setItem('games.account', '[{"provider":"google"}]');
  localStorage.setItem('games.account.profile', '{"username":"Pim","admin":true}');
  account.reloadAccount();
  expect(account.isAdmin()).toBe(true);
  level('settings');
  fireEvent.click(screen.getByRole('tab', { name: 'Statistics' }));
  expect(screen.getByRole('tab', { name: 'Statistics' }).getAttribute('aria-selected')).toBe('true');
  expect(screen.queryByRole('link', { name: /Statistics of all players/ })).toBeNull();
});
