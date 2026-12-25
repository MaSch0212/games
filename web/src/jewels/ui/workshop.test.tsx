import { cleanup, render, screen, waitFor } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { expect, test, vi } from 'vitest';
import { HubPage } from '../../shared/hub/Hub';
import { mine } from '../state/mine';

const FOUND = { status: 'ok' as const, moves: 14, craft: 2, stars: [1, 900, 1200], tier: 2, label: 'Medium', features: [], solution: [{ kind: 'swap' as const, a: 0, b: 1 }] };
vi.mock('../state/checker', async (orig) => ({ ...(await orig<object>()), check: vi.fn(async () => FOUND) }));
const { jewels } = await import('./index');

const BOARD = { rows: ['*.*.*.', '*.*.*.', '*.*.*.'], colors: 4, seed: 3, goals: { points: 500 } };
const { status, ...numbers } = FOUND;
const shared = (id: string, name: string) => ({ id, name, author: 'Tester', ...BOARD, ...numbers, moves: 11, publishedAt: '2026-12-25T20:00:00Z' });

function open(hash: string) {
  window.history.replaceState(null, '', '/jewels' + hash);
  render(() => <Router><Route path="/jewels" component={() => <HubPage game={jewels} />} /><Route path="*" component={() => null} /></Router>);
}

test('an own level that was not checked yet is checked here, and those others shared leave the own ones out', async () => {
  const own = mine.create('My board', BOARD);
  const levels = [shared('other-1', 'From a friend'), shared(own.id, 'My board')];
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ levels }), { status: 200 })));
  open('#workshop');
  await waitFor(() => expect(mine.find(own.id)!.check).toEqual(FOUND));
  expect(await screen.findByText(/14 moves/)).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Play My board' }).getAttribute('href')).toBe(`/jewels/mine/${own.id}`);
  cleanup();
  open('#others');
  expect((await screen.findByRole('link', { name: /^Play From a friend, by Tester/ })).getAttribute('href')).toBe('/jewels/shared/other-1');
  expect(screen.queryByText('My board')).toBeNull();
});
