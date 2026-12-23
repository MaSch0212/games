import { Route, Router } from '@solidjs/router';
import { render, screen, within } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import type { Board, Entry } from '../../leaderboard/LeaderboardPage';
import { BoardCard, type SmallBoard } from './BoardCard';

const entry = (rank: number, username: string, me?: boolean): Entry => ({ rank, username, score: 300000 - rank * 1000, stars: 0, badges: 0, solved: 0, me });
const five = [1, 2, 3, 4, 5].map((n) => entry(n, `Player ${n}`));
const board = (entries: Entry[], me: Entry | null): Board => ({ game: 'bubbles', mode: 'rush', unit: 'ms', levels: 0, entries, me });
const small = (b: Board | null, more: Partial<SmallBoard> = {}): SmallBoard => ({ id: 'bubbles-rush', on: () => true, state: () => 'ok', board: () => b, retry: () => {}, ...more });
const show = (of: SmallBoard, quiet = false) => render(() => <Router><Route path="*" component={() => <BoardCard of={of} name="Rush" places={3} empty="Be the first." quiet={quiet} />} /></Router>);
const rows = () => screen.getAllByRole('listitem').map((r) => within(r).getByText(/Player|You/).textContent);

test('the first three, and the own place below them', () => {
  show(small(board(five, entry(8, 'Me'))));
  expect(rows()).toEqual(['Player 1', 'Player 2', 'Player 3', 'You']);
  expect(screen.getByText('8')).toBeTruthy();
  expect(screen.getByText('4:59')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Leaderboard, Rush: show all players' }).getAttribute('href')).toBe('/leaderboard#bubbles-rush');
});

test('who is among the first stands there only', () => {
  show(small(board([five[0], entry(2, 'Me', true), five[2]], entry(2, 'Me', true))));
  expect(rows()).toEqual(['Player 1', 'You', 'Player 3']);
});

test('without an account the others are shown', () => {
  show(small(board(five, null)));
  expect(rows()).toEqual(['Player 1', 'Player 2', 'Player 3']);
});

test('while it loads the card stands there already, with its head and quiet rows', () => {
  const view = show(small(null, { state: () => 'loading' }));
  expect(screen.getByRole('link', { name: 'Leaderboard, Rush: show all players' })).toBeTruthy();
  expect(view.container.querySelectorAll('ol[aria-hidden="true"] li')).toHaveLength(3);
});

test('nobody yet, no connection, no leaderboard', () => {
  const empty = show(small(null));
  screen.getByText('Be the first.');
  empty.unmount();
  const retry = vi.fn();
  const failed = show(small(null, { state: () => 'failed', retry }));
  screen.getByRole('button', { name: 'Try again' }).click();
  expect(retry).toHaveBeenCalledOnce();
  failed.unmount();
  const quiet = show(small(null, { state: () => 'failed' }), true);
  expect(screen.queryByRole('alert')).toBeNull();
  quiet.unmount();
  show(small(board(five, null), { on: () => false }));
  expect(screen.queryByRole('list')).toBeNull();
});
