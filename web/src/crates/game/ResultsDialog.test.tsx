import { render, screen } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import { ResultsDialog } from './ResultsDialog';

test('lists the players with their results, and the own entry when it is further down', async () => {
  const fetch = vi.fn(async () => new Response(JSON.stringify({
    date: '2026-12-15', par: 10, solved: 120,
    entries: [{ rank: 1, username: 'Bob', moves: 10, stars: 3, flawless: true, optimal: true, onTime: true }],
    me: { rank: 101, username: 'Ann', moves: 40, stars: 1, me: true },
  })));
  vi.stubGlobal('fetch', fetch);
  render(() => <ResultsDialog date="2026-12-15" title="Tuesday" onClose={() => {}} />);
  await screen.findByText('Bob');
  expect(fetch).toHaveBeenCalledWith('/api/daily/2026-12-15/results', { cache: 'no-store' });
  const rows = [...document.querySelectorAll('.result')].map((r) => r.textContent);
  expect(rows).toEqual(['1Bob10 moves', '101Ann (you)40 moves']);
  expect(screen.getByText('Solved by 120 players · Best possible: 10')).toBeTruthy();
  expect(screen.getAllByRole('img', { name: 'Solved on the day' })).toHaveLength(1);
  expect(screen.getAllByRole('img', { name: 'Solved later' })).toHaveLength(1);
});

test('says so when nobody solved it yet, or the server cannot be reached', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ date: 'd', par: 5, solved: 0, entries: [], me: null }))));
  const first = render(() => <ResultsDialog date="2026-12-15" title="" onClose={() => {}} />);
  expect(await screen.findByText('Nobody with a username has solved it yet.')).toBeTruthy();
  first.unmount();
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })));
  render(() => <ResultsDialog date="2026-12-15" title="" onClose={() => {}} />);
  expect(await screen.findByText('The results could not be loaded.')).toBeTruthy();
});
