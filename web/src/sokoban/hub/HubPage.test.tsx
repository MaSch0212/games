import { render, screen, fireEvent, cleanup } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { beforeEach, expect, test, vi } from 'vitest';
import { GeneratingDialog } from '../GeneratingDialog';

const levels = ['a', 'b', 'c'].map((id) => ({ id, rows: ['#'], par: 3, score: 1, tier: 1, label: 'Easy', mech: [] }));

async function open() {
  const { HubPage } = await import('./HubPage');
  window.history.replaceState(null, '', '/sokoban');
  render(() => (<Router><Route path="/sokoban" component={HubPage} /></Router>));
  await vi.waitFor(() => expect(document.querySelectorAll('#level-list .lvl').length).toBeGreaterThan(0));
  return [...document.querySelectorAll<HTMLElement>('#level-list .lvl')];
}

beforeEach(() => {
  localStorage.setItem('games.sokoban.v2', JSON.stringify({ best: { a: 3 }, flawless: {}, seen: [] }));
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ version: 'v', campaign: levels, lab: { sets: [] } }))));
});

test('unlocked levels are links, locked ones are disabled buttons', async () => {
  const tiles = await open();
  expect(tiles.map((t) => t.getAttribute('href'))).toEqual(['/sokoban/level/1', '/sokoban/level/2', null]);
  expect((tiles[2] as HTMLButtonElement).disabled).toBe(true);
});

test('"Not 3 stars" hides finished and locked levels and is remembered', async () => {
  await open();
  fireEvent.click(screen.getByRole('button', { name: 'Not 3 stars' }));
  const hrefs = () => [...document.querySelectorAll('#level-list .lvl')].map((t) => t.getAttribute('href'));
  expect(hrefs()).toEqual(['/sokoban/level/2']);
  cleanup();
  await open();
  expect(hrefs()).toEqual(['/sokoban/level/2']);
});

test('leaving the generating dialog cancels the job and reports nothing', async () => {
  let resolve!: (v: null) => void;
  const cancel = vi.fn(() => resolve(null));
  const onDone = vi.fn(), onClose = vi.fn();
  const alert = vi.fn();
  vi.stubGlobal('alert', alert);
  const view = render(() => (
    <GeneratingDialog settings={{ size: 'medium', difficulty: 'mixed', feats: [] }} onDone={onDone} onClose={onClose}
      generate={() => ({ promise: new Promise<null>((r) => { resolve = r; }), cancel })} />
  ));
  view.unmount();
  await Promise.resolve();
  expect(cancel).toHaveBeenCalled();
  expect([onDone.mock.calls.length, alert.mock.calls.length]).toEqual([0, 0]);
});
