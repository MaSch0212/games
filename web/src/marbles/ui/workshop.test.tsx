import { cleanup, render, screen, waitFor } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { expect, test, vi } from 'vitest';
import { HubPage } from '../../shared/hub/Hub';
import { mine } from '../state/mine';

const FOUND = { status: 'ok' as const, tier: 2, label: 'Medium', par: 12, features: ['ice'] };
vi.mock('../state/checker', async (orig) => ({ ...(await orig<object>()), check: vi.fn(async () => FOUND), stored: (r: unknown) => r }));
const { marbles } = await import('./index');

const FIELD = { rows: ['#####', '#...1', '#####'], blocks: ['.....', '.A...', '.....'], kinds: ['A1'], exits: [] };
const shared = (id: string, name: string) => ({ id, name, author: 'Tester', ...FIELD, tier: 2, label: 'Medium', par: 12, features: ['ice'], publishedAt: '2026-12-19T20:00:00Z' });

function open(hash: string) {
  window.history.replaceState(null, '', '/marbles' + hash);
  render(() => <Router><Route path="/marbles" component={() => <HubPage game={marbles} />} /><Route path="*" component={() => null} /></Router>);
}

test('an own level that was not checked yet is checked here, and those others shared leave the own ones out', async () => {
  const own = mine.create('My field', FIELD);
  const levels = [shared('other-1', 'From a friend'), shared(own.id, 'My field')];
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ levels }), { status: 200 })));
  open('#workshop');
  await waitFor(() => expect(mine.find(own.id)!.check).toEqual(FOUND));
  expect(await screen.findByText(/12 moves/)).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Play My field' }).getAttribute('href')).toBe(`/marbles/mine/${own.id}`);
  cleanup();
  open('#others');
  expect((await screen.findByRole('link', { name: /^Play From a friend, by Tester/ })).getAttribute('href')).toBe('/marbles/shared/other-1');
  expect(screen.queryByText('My field')).toBeNull();
});
