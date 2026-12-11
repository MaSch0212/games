import { render, screen, fireEvent } from '@solidjs/testing-library';
import { beforeEach, expect, test, vi } from 'vitest';
import { App } from '../../App';
import { save } from '../state/save';

const level = (id: string, tier = 1) => ({ id, rows: ['########', '#@ $  .#', '########'], par: 4, score: 1, tier, label: tier >= 3 ? 'Hard' : 'Easy', mech: [] });
const workers: { terminated: boolean }[] = [];

beforeEach(() => {
  workers.length = 0;
  vi.stubGlobal('Worker', class {
    terminated = false;
    onmessage = null;
    onerror = null;
    constructor() { workers.push(this); }
    postMessage() {}
    terminate() { this.terminated = true; }
  });
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
    version: 'v',
    campaign: [level('a', 3), level('b')],
    lab: { sets: [{ key: 'k', title: 'T', columns: [], levels: [{ ...level('c1'), name: 'First lab level' }] }] },
  }))));
  save.markSeen(['basic']);
});

const open = (path: string) => { window.history.replaceState(null, '', path); return render(() => <App />); };
const moves = () => document.getElementById('moves')?.textContent;

test('after leaving and reopening a level one key press is one move and the old worker is gone', async () => {
  open('/sokoban/level/1');
  await vi.waitFor(() => expect(moves()).toBe('0'));
  fireEvent.click(screen.getByRole('link', { name: /Levels/ }));
  await vi.waitFor(() => expect(document.querySelector('#level-list a')).toBeTruthy());
  expect(workers.map((w) => w.terminated)).toEqual([true]);
  fireEvent.click(document.querySelector('#level-list a')!);
  await vi.waitFor(() => expect(moves()).toBe('0'));
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(moves()).toBe('1');
});

test.each(['/sokoban/level/99', '/sokoban/level/abc'])('%s opens the highest unlocked level', async (path) => {
  open(path);
  await vi.waitFor(() => expect(location.pathname).toBe('/sokoban/level/1'));
  await vi.waitFor(() => expect(document.getElementById('level-num')?.textContent).toBe('1 / 2'));
});

test('an unknown endless level goes back to the endless tab', async () => {
  open('/sokoban/endless/nope');
  await vi.waitFor(() => expect(location.pathname + location.hash).toBe('/sokoban#endless'));
});

test('an unknown lab level opens the first lab level', async () => {
  open('/sokoban/lab/nope');
  await vi.waitFor(() => expect(document.getElementById('level-num')?.textContent).toBe('First lab level'));
});

test('when the levels cannot be loaded there is still a way back', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
  open('/sokoban/level/1');
  await screen.findByText(/offline/);
  expect(screen.getByRole('link', { name: /Levels/ }).getAttribute('href')).toBe('/sokoban');
});

test('a tip shows the way, uses up the attempt\'s tips and marks the win as assisted', async () => {
  vi.stubGlobal('Worker', class { constructor() { throw new Error('no workers'); } }); // tips are found on the page
  open('/sokoban/level/1');
  await vi.waitFor(() => expect(moves()).toBe('0'));
  const button = () => document.querySelector<HTMLButtonElement>('.tip-btn')!;
  expect(button().getAttribute('aria-label')).toMatch(/One tip left/);
  fireEvent.keyDown(window, { key: 't' });
  await screen.findByText(/Follow the arrow/);
  expect(button().disabled).toBe(true);
  for (let i = 0; i < 4; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
  await screen.findByText(/silver stars/, {}, { timeout: 2000 });
  expect([save.assisted('a'), save.flawless('a'), button().getAttribute('aria-label')]).toEqual([true, false, 'Tip: No tips left for this level']);
  fireEvent.click(screen.getByRole('button', { name: 'Replay' })); // a fresh attempt: the tips come back
  await vi.waitFor(() => expect(button().getAttribute('aria-label')).toMatch(/One tip left/));
  for (let i = 0; i < 4; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
  await screen.findByText('Flawless!', {}, { timeout: 2000 }); // solved on its own: gold stars and the badge
  expect([save.assisted('a'), save.flawless('a')]).toEqual([false, true]);
});

test('easy and medium levels have no tips', async () => {
  open('/sokoban/level/2');
  await vi.waitFor(() => expect(moves()).toBe('0'));
  expect(document.querySelector('.tip-btn')).toBeNull();
});
