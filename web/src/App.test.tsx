import { render, screen, fireEvent } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import { App } from './App';
import { offerUpdate } from './shared/pwa';

test('the page class follows the route', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify(
    String(url).includes('games.json') ? [{ id: 'crates', title: 'Crates', description: 'd', path: '/crates', icon: 'package' }] : { version: 'v', campaign: [] },
  ))));
  window.history.replaceState(null, '', '/');
  render(() => <App />);
  expect(document.body.classList.contains('home')).toBe(true);
  fireEvent.click(await screen.findByRole('link', { name: 'Crates' }));
  await vi.waitFor(() => expect(document.body.classList.contains('hub')).toBe(true));
  expect(document.body.classList.contains('home')).toBe(false);
});

test.each([
  ['/sokoban', '/crates'],
  ['/sokoban/level/3?filter=stars', '/crates/level/3?filter=stars'],
  ['/sokoban#endless', '/crates#endless'],
  ['/sokoban/editor', '/crates/editor'],
])('the former address %s leads to %s', async (from, to) => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify([]))));
  window.history.replaceState(null, '', from);
  const { unmount } = render(() => <App />);
  await vi.waitFor(() => expect(location.pathname + location.search + location.hash).toBe(to));
  unmount();
});

test.each(['/', '/crates', '/bubbles', '/hive', '/escape'])('a waiting update is offered on the overview %s', async (path) => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify([]))));
  window.history.replaceState(null, '', path);
  offerUpdate(() => {});
  const { unmount } = render(() => <App />);
  expect(await screen.findByRole('button', { name: 'Update now' })).toBeTruthy();
  unmount();
});
