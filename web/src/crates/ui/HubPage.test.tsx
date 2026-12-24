import { render, screen, fireEvent, cleanup } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { beforeEach, expect, test, vi } from 'vitest';

const levels = ['a', 'b', 'c', 'd'].map((id) => ({ id, rows: ['#'], par: 3, score: 1, tier: 1, label: 'Easy', mech: [] }));

async function open(url = '/crates') {
  const { HubPage } = await import('./HubPage');
  window.history.replaceState(null, '', url);
  render(() => (<Router><Route path="/crates" component={HubPage} /></Router>));
  await vi.waitFor(() => expect(document.querySelectorAll('#level-list .ui-level').length).toBeGreaterThan(0));
  return [...document.querySelectorAll<HTMLElement>('#level-list .ui-level')];
}

beforeEach(() => {
  localStorage.setItem('games.crates.v2', JSON.stringify({ best: { a: 3, b: 999 }, flawless: {}, seen: [] }));
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ version: 'v', campaign: levels }))));
});

test('unlocked levels are links, locked ones are disabled buttons', async () => {
  const tiles = await open();
  expect(tiles.map((t) => t.getAttribute('href'))).toEqual(['/crates/level/1', '/crates/level/2', '/crates/level/3', null]);
  expect((tiles[3] as HTMLButtonElement).disabled).toBe(true);
});

test('"Fewer than 3 stars" leaves the solved levels that miss them, and the address keeps it', async () => {
  const pick = async (now: string, to: RegExp) => { fireEvent.click(screen.getByRole('button', { name: `Filter: ${now}` })); fireEvent.click(await screen.findByRole('menuitemradio', { name: to })); };
  await open();
  const hrefs = () => [...document.querySelectorAll('#level-list .ui-level')].map((t) => t.getAttribute('href'));
  await pick('All levels', /^Fewer than 3 stars/);
  await vi.waitFor(() => expect(hrefs()).toEqual(['/crates/level/2?filter=stars'])); // a level keeps it, for its Next
  expect(window.location.search).toBe('?filter=stars');
  cleanup();
  await open('/crates?filter=stars');
  expect(hrefs()).toEqual(['/crates/level/2?filter=stars']);
  await pick('Fewer than 3 stars', /^All levels/); // one filter at a time
  await vi.waitFor(() => expect(hrefs()).toHaveLength(4));
  expect(window.location.search).toBe('');
});
