import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen, within } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import * as account from '../shared/account';
import { fmtTime, LeaderboardPage, type Board } from './LeaderboardPage';

const entry = (rank: number, username: string, score: number, me = false) => ({ rank, username, score, stars: 3, badges: 1, solved: 2, ...(me ? { me } : {}) });

function serve(boards: Board[], signedIn: boolean, profile: object = {}) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/api/leaderboard') return Response.json({ boards });
    if (url === '/games.json') return Response.json([{ id: 'crates', title: 'Crates', icon: 'package' }, { id: 'bubbles', title: 'Bubbles', icon: 'bubbles' }]);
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
  serve([overall, { game: 'crates', levels: 3, entries: [entry(1, 'Ann', 90)], me: null }], true, { username: 'Dee' });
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

  fireEvent.click(screen.getByRole('tab', { name: 'Crates' }));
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

const value = (rank: number, username: string, score: number, me = false) => ({ ...entry(rank, username, score, me), stars: 0, badges: 0, solved: 0 });

test('the Zen and Rush boards show points and times, with their own words', async () => {
  const zen: Board = { game: 'bubbles', mode: 'zen', unit: 'points', levels: 0, entries: [value(1, 'Ann', 1234567), value(2, 'Bob', 5000, true)], me: value(2, 'Bob', 5000, true) };
  const rush: Board = { game: 'bubbles', mode: 'rush', unit: 'ms', levels: 0, entries: [value(1, 'Ann', 3_725_000), value(2, 'Cid', 95_500)], me: null };
  serve([{ game: 'overall', levels: 3, entries: [], me: null }, { game: 'crates', levels: 3, entries: [], me: null }, { game: 'bubbles', levels: 3, entries: [], me: null }, zen, rush], true, { username: 'Bob' });
  await account.refreshAccount();
  page('/leaderboard#bubbles-zen');
  const podium = await screen.findByRole('list', { name: 'The top three' });
  expect(podium.textContent).toContain('1,234,567');
  expect(podium.querySelector('.lb-stats')).toBeNull();
  expect(screen.getByText('1,229,567 points to overtake Ann')).toBeTruthy();
  expect(screen.getByText(/Points from popped and cut-off bubbles in Zen mode/)).toBeTruthy();
  // one tab per game: Bubbles' boards are a switch below its tab
  expect(screen.getByRole('tab', { name: 'Bubbles' }).getAttribute('aria-selected')).toBe('true');
  expect(screen.getByRole('button', { name: 'Zen' }).getAttribute('aria-pressed')).toBe('true');

  fireEvent.click(screen.getByRole('button', { name: 'Rush' }));
  await vi.waitFor(() => expect(screen.getByRole('list', { name: 'The top three' }).textContent).toContain('1:02:05'));
  const top = screen.getByRole('list', { name: 'The top three' });
  expect(top.textContent).toContain('1:35');
  expect(top.textContent).not.toContain('pts');
  expect(screen.getByText('Play Bubbles Rush to appear here.')).toBeTruthy();
  expect(screen.getByText('The longest a player survived in Rush mode.')).toBeTruthy();
  expect(screen.getAllByRole('tab').map((b) => b.textContent?.trim())).toEqual(['Overall', 'Crates', 'Bubbles']);
  expect(screen.getByRole('group', { name: 'Boards' }).textContent).toBe('LevelsZenRush');

  fireEvent.click(screen.getByRole('button', { name: 'Levels' }));
  await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Levels' }).getAttribute('aria-pressed')).toBe('true'));
  fireEvent.click(screen.getByRole('tab', { name: 'Crates' }));
  await vi.waitFor(() => expect(screen.queryByRole('group', { name: 'Boards' })).toBeNull());
});

test('times read m:ss, and h:mm:ss from an hour on', () => {
  expect([0, 999, 61_000, 599_999, 3_600_000, 36_061_000].map(fmtTime)).toEqual(['0:00', '0:00', '1:01', '9:59', '1:00:00', '10:01:01']);
});

test("Hive's Legacy board is a switch below Hive's tab and a board of levels: stars, badges and levels solved", async () => {
  const legacy: Board = { game: 'hive', mode: 'legacy', levels: 730, entries: [entry(1, 'Ann', 9000), entry(2, 'Bob', 120, true)], me: entry(2, 'Bob', 120, true) };
  serve([{ game: 'overall', levels: 3, entries: [], me: null }, { game: 'hive', levels: 710, entries: [], me: null }, legacy], true, { username: 'Bob' });
  await account.refreshAccount();
  page('/leaderboard#hive-legacy');
  const podium = await screen.findByRole('list', { name: 'The top three' });
  expect(podium.textContent).toContain('9,000');
  // (a score-based mode has no stats; this one has them like a game's own board, and its words)
  expect(podium.querySelector('.lb-stats')).not.toBeNull();
  expect(screen.getByText('8,880 points to overtake Ann')).toBeTruthy();
  expect(screen.getByRole('group', { name: 'Boards' }).textContent).toBe('LevelsLegacy');
  expect(screen.getByRole('button', { name: 'Legacy' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByText(/They add into no other board/)).toBeTruthy();
  expect(screen.getAllByRole('tab')).toHaveLength(2);
});

