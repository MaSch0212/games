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

test('the first three stand on the podium in gold, silver and bronze; the own row is marked', async () => {
  const overall: Board = { game: 'overall', levels: 3, entries: [entry(1, 'Ann', 90), entry(2, 'Bob', 50), entry(2, 'Cid', 50), entry(4, 'Dee', 10, true)], me: entry(4, 'Dee', 10, true) };
  serve([overall, { game: 'sokoban', levels: 3, entries: [entry(1, 'Ann', 90)], me: null }], true, { username: 'Dee' });
  await account.refreshAccount();
  page();
  const podium = await screen.findByRole('list', { name: 'The top three' });
  const steps = within(podium).getAllByRole('listitem');
  // second left, first in the middle; a shared second place leaves no bronze
  expect(steps.map((s) => s.getAttribute('aria-label'))).toEqual(['Second place: Bob', 'First place: Ann', 'Second place: Cid']);
  expect(steps.map((s) => s.classList.contains('silver') || s.classList.contains('gold'))).toEqual([true, true, true]);
  const rest = within(screen.getByRole('list', { name: 'Everyone else' })).getAllByRole('listitem');
  expect(rest).toHaveLength(1);
  expect(rest[0].classList.contains('me')).toBe(true);
  expect(rest[0].textContent).toContain('(you)');
  expect(screen.getByText('You are in place 4')).toBeTruthy();
  expect(screen.getByText('40 points to overtake Cid')).toBeTruthy();
  expect(screen.queryByText(/appear here/)).toBeNull();

  fireEvent.click(screen.getByRole('tab', { name: 'Sokoban' }));
  await vi.waitFor(() => expect(screen.getByRole('list', { name: 'The top three' }).textContent).toContain('Ann'));
  expect(screen.queryByRole('list', { name: 'Everyone else' })).toBeNull();
  expect(screen.getByText(/Solve a level to appear here/)).toBeTruthy();
});

test('the own entry below the top is shown after a gap', async () => {
  const top = Array.from({ length: 5 }, (_, i) => entry(i + 1, 'P' + i, 100 - i));
  serve([{ game: 'overall', levels: 1, entries: top, me: entry(150, 'Me', 1, true) }], true, { username: 'Me' });
  await account.refreshAccount();
  page();
  const rest = within(await screen.findByRole('list', { name: 'Everyone else' })).getAllByRole('listitem', { hidden: false });
  const last = rest[rest.length - 1];
  expect(last.textContent).toContain('150');
  expect(last.textContent).toContain('Me');
  expect(document.querySelector('.lb-gap')).toBeTruthy();
  expect(screen.getByText('95 points to overtake P4')).toBeTruthy();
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
