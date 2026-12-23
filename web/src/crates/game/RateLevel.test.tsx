import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import { App } from '../../App';
import { save } from '../state/save';

// the first start is over: its sound setup would lie over the level and keep the keys from it
vi.hoisted(() => localStorage.setItem('games.soundSetup', 'done'));

const ID = '11111111-1111-4111-8111-111111111111';
const level = (id: string) => ({ id, rows: ['########', '#@ $  .#', '########'], par: 4, score: 1, tier: 1, label: 'Easy', mech: [] });

test('rating in the win dialog sends one vote and shows it on the replay; Enter still means "next level"', async () => {
  const posted: unknown[] = [];
  vi.stubGlobal('Worker', class { onmessage = null; onerror = null; postMessage() {} terminate() {} });
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/ratings') { posted.push(JSON.parse(String(init!.body))); return new Response(null, { status: 204 }); }
    return new Response(JSON.stringify({ version: 'v', campaign: [level(ID), level('b')] }));
  }));
  save.markSeen(['basic', 'keys']);
  window.history.replaceState(null, '', '/crates/level/1');
  render(() => <App />);
  const solve = async () => {
    await vi.waitFor(() => expect(document.querySelector('.ui-value-number .ui-fixed-text')?.textContent).toBe('0'));
    for (let i = 0; i < 4; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
    await screen.findByRole('group', { name: 'Rate this level' }, { timeout: 3000 });
  };
  await solve();
  await vi.waitFor(() => expect(document.activeElement?.textContent).toMatch(/^Next level/));
  fireEvent.click(screen.getByRole('button', { name: 'Rate 4 of 5 stars' }));
  await vi.waitFor(() => expect(posted).toHaveLength(1));
  expect(posted[0]).toMatchObject({ level: ID, stars: 4 });

  fireEvent.click(screen.getByRole('button', { name: 'Again' }));
  await solve();
  const given = screen.getByRole('button', { name: 'Rate 4 of 5 stars' }) as HTMLButtonElement;
  expect([given.getAttribute('aria-pressed'), given.disabled]).toEqual(['true', true]);
});
