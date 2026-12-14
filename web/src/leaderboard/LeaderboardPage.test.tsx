import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen, within } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import * as account from '../shared/account';
import { LeaderboardPage, type Board } from './LeaderboardPage';

const entry = (rank: number, username: string, score: number, me = false) => ({ rank, username, score, stars: 3, badges: 1, solved: 2, ...(me ? { me } : {}) });

function serve(boards: Board[], signedIn: boolean, profile: object = {}) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/api/leaderboard') return Response.json({ boards });
    if (url === '/games.json') return Response.json([{ id: 'sokoban', title: 'Sokoban', icon: 'package' }]);
    if (url === '/api/auth/providers') return Response.json({ providers: ['google'] });
    if (url === '/api/account') return signedIn ? Response.json({ identities: [{ provider: 'google', name: 'Ann', email: '' }], ...profile }) : new Response('{}', { status: 401 });
    return new Response('no', { status: 404 });
  }));
}

function page(path = '/leaderboard') {
  window.history.replaceState(null, '', path);
  render(() => <Router><Route path="/leaderboard" component={LeaderboardPage} /><Route path="/settings" component={() => <p>settings</p>} /></Router>);
}

test('players are ranked with gold, silver and bronze; the own row is marked', async () => {
  const overall: Board = { game: 'overall', levels: 3, entries: [entry(1, 'Ann', 90), entry(2, 'Bob', 50), entry(2, 'Cid', 50), entry(4, 'Dee', 10, true)], me: entry(4, 'Dee', 10, true) };
  serve([overall, { game: 'sokoban', levels: 3, entries: [entry(1, 'Ann', 90)], me: null }], true, { username: 'Dee' });
  await account.refreshAccount();
  page();
  const rows = (await screen.findAllByRole('row')).slice(1);
  expect(rows.map((r) => r.className)).toEqual(['gold', 'silver', 'silver', 'me']); // a shared second place leaves no third
  expect(within(rows[0]).getByRole('img', { name: 'First place' })).toBeTruthy();
  expect(within(rows[2]).getByRole('img', { name: 'Second place' })).toBeTruthy(); // a shared rank shares the trophy
  expect(rows[3].classList.contains('me')).toBe(true);
  expect(rows[3].textContent).toContain('(you)');
  expect(screen.queryByText(/appear here/)).toBeNull();

  fireEvent.click(screen.getByRole('tab', { name: 'Sokoban' }));
  await vi.waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(2));
  expect(screen.getByText(/Solve a level to appear here/)).toBeTruthy();
});

test('the own entry below the top is shown after a gap', async () => {
  const top = Array.from({ length: 3 }, (_, i) => entry(i + 1, 'P' + i, 100 - i));
  serve([{ game: 'overall', levels: 1, entries: top, me: entry(150, 'Me', 1, true) }], true, { username: 'Me' });
  await account.refreshAccount();
  page();
  const rows = (await screen.findAllByRole('row')).slice(1);
  expect(rows).toHaveLength(4);
  expect(rows[3].textContent).toContain('150');
  expect(rows[3].textContent).toContain('Me');
  expect(document.querySelector('tr.gap')).toBeTruthy();
});

test('players without a username are told how to appear', async () => {
  serve([{ game: 'overall', levels: 1, entries: [], me: null }], true, { usernameSkipped: true });
  await account.refreshAccount();
  page();
  expect((await screen.findByText(/Nobody is on this leaderboard/))).toBeTruthy();
  expect(screen.getByText(/Choose a username in the/)).toBeTruthy();
  serve([{ game: 'overall', levels: 1, entries: [], me: null }], false);
  await account.refreshAccount();
  expect(screen.getByText(/Sign in and choose a username/)).toBeTruthy();
});
