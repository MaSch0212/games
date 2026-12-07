import { render, screen, fireEvent } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import { App } from './App';

test('the page class follows the route', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify(
    String(url).includes('games.json') ? [{ id: 'sokoban', title: 'Sokoban', description: 'd', path: 'sokoban', icon: 'package' }] : { version: 'v', campaign: [], lab: { sets: [] } },
  ))));
  window.history.replaceState(null, '', '/');
  render(() => <App />);
  expect(document.body.classList.contains('home')).toBe(true);
  fireEvent.click(await screen.findByRole('link', { name: /Sokoban/ }));
  await vi.waitFor(() => expect(document.body.classList.contains('hub')).toBe(true));
  expect(document.body.classList.contains('home')).toBe(false);
});
