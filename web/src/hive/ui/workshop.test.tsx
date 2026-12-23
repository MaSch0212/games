import { cleanup, render, screen, waitFor } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { expect, test, vi } from 'vitest';
import { HubPage } from '../../shared/hub/Hub';
import { mine } from '../state/mine';

const FOUND = { status: 'ok' as const, tier: 2, label: 'Medium', stars: [1, 0], par: 200, features: ['count'] };
vi.mock('../state/checker', async (orig) => ({ ...(await orig<object>()), check: vi.fn(async () => FOUND), stored: (r: unknown) => r }));
const { hive } = await import('./index');

const COMB = { w: 3, h: 2, rows: ['eEh', '.e.'], marks: ['nn.', '.n.'], lines: [] as [number, number, string, string][] };
const shared = (id: string, name: string) => ({ id, name, author: 'Tester', ...COMB, tier: 2, label: 'Medium', stars: [1, 0], par: 60, features: ['count'], publishedAt: '2026-12-19T20:00:00Z' });

function open(hash: string) {
  window.history.replaceState(null, '', '/hive' + hash);
  render(() => <Router><Route path="/hive" component={() => <HubPage game={hive} />} /><Route path="*" component={() => null} /></Router>);
}

test('an own level that was not checked yet is checked here, and those others shared leave the own ones out', async () => {
  const own = mine.create('My comb', COMB);
  const levels = [shared('other-1', 'From a friend'), shared(own.id, 'My comb')];
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ levels }), { status: 200 })));
  open('#workshop');
  await waitFor(() => expect(mine.find(own.id)!.check).toEqual(FOUND));
  expect(await screen.findByText(/par 3:20/)).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Play My comb' }).getAttribute('href')).toBe(`/hive/mine/${own.id}`);
  cleanup();
  open('#others');
  expect((await screen.findByRole('link', { name: /^Play From a friend, by Tester/ })).getAttribute('href')).toBe('/hive/shared/other-1');
  expect(screen.queryByText('My comb')).toBeNull();
});
