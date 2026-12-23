import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { beforeEach, expect, test, vi } from 'vitest';
import { HubPage } from '../hub/HubPage';
import { placeAtTab } from './ZenMoved';

type Board = { points: number } | null;
const state = vi.hoisted(() => ({ set: null as unknown as (zen: number, board: { points: number } | null, best: number) => void, forget: () => {} }));
vi.mock('../state/arcade', async (original) => {
  const { createSignal } = await import('solid-js');
  const [zen, setZen] = createSignal(0), [board, setBoard] = createSignal<{ points: number } | null>(null), [best, setBest] = createSignal(0);
  state.set = (z, b, r) => { setZen(z); setBoard(b); setBest(r); };
  return { ...await original<typeof import('../state/arcade')>(), arcade: { zenTotal: zen, zenBoard: board, rushBest: best } };
});
vi.mock('../state/save', async (original) => {
  const { createSignal } = await import('solid-js');
  const real = await original<typeof import('../state/save')>(), [seen, setSeen] = createSignal<string[]>([]);
  state.forget = () => setSeen([]);
  return { ...real, save: { ...real.save, seen: (x: string) => seen().includes(x), markSeen: (x: string) => { if (!seen().includes(x)) setSeen([...seen(), x]); } } };
});

const BOARD = { points: 3240 };
const played = (zen: number, board: Board = null) => state.set(zen, board, 167000);
async function open(hash: string) {
  window.history.replaceState(null, '', `/bubbles${hash}`);
  return render(() => <Router><Route path="/bubbles" component={HubPage} /></Router>);
}
beforeEach(() => {
  state.set(0, null, 0);
  state.forget();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })));
});
const moved = () => screen.queryByText('Zen has moved');

test('Rush shows the best time and starts a run', async () => {
  played(0);
  await open('#rush');
  await screen.findByText('2:47');
  expect(screen.getByRole('link', { name: 'Start' }).getAttribute('href')).toBe('/bubbles/rush');
  screen.getByText('Mind the line');
});

test('#zen opens Endless with the switch on Zen, with the points and the board that waits', async () => {
  played(48210, BOARD);
  await open('#zen');
  expect((await screen.findByRole('tab', { name: /Endless/ })).getAttribute('aria-selected')).toBe('true');
  expect(screen.getByRole('radio', { name: 'Zen' }).getAttribute('aria-checked')).toBe('true');
  screen.getByText('48,210');
  screen.getByText('Your board is waiting: 3,240 points so far');
  expect(screen.getByRole('link', { name: 'Continue' }).getAttribute('href')).toBe('/bubbles/zen');
});

test('without a board Zen says Start', async () => {
  await open('#zen');
  expect((await screen.findByRole('link', { name: 'Start' })).getAttribute('href')).toBe('/bubbles/zen');
});

test('the message comes for players with points or a board only', async () => {
  const none = await open('');
  await screen.findByRole('tablist', { name: 'Bubbles' });
  expect(moved()).toBeNull();
  none.unmount();
  for (const [points, board] of [[10, null], [0, BOARD]] as const) {
    played(points, board);
    const view = await open('#rush');
    await waitFor(() => expect(moved()).toBeTruthy());
    view.unmount();
  }
});

test.each(['Got it', 'Go to Zen'])('it never comes back after %s', async (name) => {
  played(10);
  const view = await open('');
  fireEvent.click(await screen.findByRole('button', { name }));
  await waitFor(() => expect(moved()).toBeNull());
  await waitFor(() => expect(location.hash).toBe(name === 'Got it' ? '' : '#zen'));
  view.unmount();
  await open('');
  await screen.findByRole('tablist', { name: 'Bubbles' });
  expect(moved()).toBeNull();
});

test('finding Zen ends it too, also before the first points', async () => {
  const view = await open('#zen');
  await screen.findByText('No end, no hurry');
  view.unmount();
  played(10);
  await open('');
  await screen.findByRole('tablist', { name: 'Bubbles' });
  expect(moved()).toBeNull();
});

test('points that come from the account bring it as well', async () => {
  await open('');
  await screen.findByRole('tablist', { name: 'Bubbles' });
  expect(moved()).toBeNull();
  played(500);
  await waitFor(() => expect(moved()).toBeTruthy());
});

test('it stands beside the tabs and points at Endless, in every layout', () => {
  const me = { width: 342, height: 160 };
  const at = (tab: object, tabs: object, win: object) => placeAtTab(tab as DOMRect, tabs as DOMRect, me, win as { width: number; height: number });
  // a phone: above the tabs, inside the window
  const phone = at({ left: 196, top: 751, width: 87, height: 58 }, { left: 12, top: 745, width: 366, height: 72 }, { width: 390, height: 844 });
  expect(phone).toEqual({ left: 36, top: 571, point: 'down', at: 203.5 });
  // on its side: right of them
  const side = at({ left: 54, top: 197, width: 74, height: 85 }, { left: 47, top: 12, width: 88, height: 361 }, { width: 844, height: 390 });
  expect(side).toEqual({ left: 149, top: 159.5, point: 'left', at: 80 });
  // a bar on top: below it
  const desktop = at({ left: 723, top: 25, width: 132, height: 41 }, { left: 430, top: 20, width: 580, height: 52 }, { width: 1440, height: 900 });
  expect(desktop).toEqual({ left: 618, top: 86, point: 'up', at: 171 });
});
