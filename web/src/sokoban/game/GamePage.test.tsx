import { render, screen, fireEvent } from '@solidjs/testing-library';
import { beforeEach, expect, test, vi } from 'vitest';
import { App } from '../../App';
import { save } from '../state/save';
import { setTesting } from '../state/testing';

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
  }))));
  save.markSeen(['basic', 'keys']);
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

test('a link to a level of the former AI lab opens it in the campaign', async () => {
  open('/sokoban/lab/a');
  await vi.waitFor(() => expect(location.pathname).toBe('/sokoban/level/1'));
  await vi.waitFor(() => expect(document.getElementById('level-num')?.textContent).toBe('1 / 2'));
});

test('a link to an unknown lab level opens the overview', async () => {
  open('/sokoban/lab/nope');
  await vi.waitFor(() => expect(location.pathname + location.hash).toBe('/sokoban'));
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
  // solved on its own in the best possible number of moves: gold stars and both badges
  await screen.findByText('Optimal!', {}, { timeout: 2000 });
  expect(screen.getByText(/without a single undo/)).toBeTruthy();
  for (const name of ['Flawless', 'Optimal']) expect(screen.getAllByRole('img', { name })).toHaveLength(2); // the dialog and the header
  expect([save.assisted('a'), save.flawless('a')]).toEqual([false, true]);
});

test('the best possible number of moves with an undo earns no Optimal badge', async () => {
  save.recordWin(level('a', 3), 4, false); // level 2 unlocked
  open('/sokoban/level/2');
  await vi.waitFor(() => expect(moves()).toBe('0'));
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  fireEvent.keyDown(window, { key: 'z' });
  for (let i = 0; i < 4; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
  await screen.findByText(/Now do it without undo for the Optimal badge/, {}, { timeout: 2000 });
  expect(screen.getByRole('heading', { level: 2, name: 'Perfect!' })).toBeTruthy();
  expect(screen.queryAllByRole('img', { name: 'Optimal' })).toHaveLength(0);
  expect([save.best('b'), save.flawless('b'), save.optimal('b')]).toEqual([4, false, false]);
});

test('easy and medium levels have no tips', async () => {
  open('/sokoban/level/2');
  await vi.waitFor(() => expect(moves()).toBe('0'));
  expect(document.querySelector('.tip-btn')).toBeNull();
});

const touchScreen = () => vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(pointer: coarse)' }));

test('the controls of the device are explained once, on the first level played on it', async () => {
  touchScreen();
  open('/sokoban/level/1');
  await screen.findByText('Swipe anywhere on the screen to take one step.');
  expect(screen.getByRole('heading', { level: 2, name: 'Controls' })).toBeTruthy();
  const toggle = screen.getByRole('switch', { name: 'Show arrow buttons' }) as HTMLInputElement;
  expect([toggle.checked, document.querySelector('.dpad')!.classList.contains('on')]).toEqual([false, false]);
  fireEvent.click(toggle);
  expect(document.querySelector('.dpad')!.classList.contains('on')).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: "Let's go" }));
  expect([save.seen('touch'), save.seen('keys')]).toEqual([true, true]);
  fireEvent.click(screen.getByRole('button', { name: 'How to play' })); // Help shows them again, with the switch, a card
  fireEvent.click(await screen.findByRole('button', { name: 'Controls' })); // further on: its bookmark goes there
  await screen.findByRole('switch', { name: 'Show arrow buttons' });
});

test('on a touch screen Restart takes a second tap once there are moves to lose', async () => {
  touchScreen();
  save.markSeen(['touch']);
  open('/sokoban/level/1');
  await vi.waitFor(() => expect(moves()).toBe('0'));
  const restart = document.querySelector<HTMLButtonElement>('button.restart')!;
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  fireEvent.click(restart);
  expect([moves(), restart.classList.contains('armed')]).toEqual(['1', true]);
  fireEvent.click(restart);
  expect([moves(), restart.classList.contains('armed')]).toEqual(['0', false]);
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  fireEvent.click(restart);
  fireEvent.keyDown(window, { key: 'ArrowRight' }); // a move in between starts over
  fireEvent.click(restart);
  expect(moves()).toBe('2');
});

test('testing mode opens a locked level and gives unlimited tips on an easy one', async () => {
  const { setTesting } = await import('../state/testing');
  setTesting(true);
  try {
    open('/sokoban/level/2');
    await vi.waitFor(() => expect(document.getElementById('level-num')?.textContent).toBe('2 / 2'));
    const tip = screen.getAllByRole('button', { name: /Unlimited tips/ }).at(-1)!;
    expect(tip.textContent).toContain('∞');
  } finally { setTesting(false); }
});

test('the win dialog leads back to the overview tab the level is on', async () => {
  save.recordWin(level('a', 3), 4, false);
  open('/sokoban/level/2');
  await vi.waitFor(() => expect(moves()).toBe('0'));
  for (let i = 0; i < 4; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
  const back = await screen.findByRole('button', { name: 'Levels' }, { timeout: 2000 });
  fireEvent.click(back);
  await vi.waitFor(() => expect(location.pathname).toBe('/sokoban'));
});

test('Edit a copy only for a level the player has won, test mode or not', async () => {
  setTesting(true);
  try {
    const edit = () => document.querySelector('[title="Open a copy of this level in the editor"]');
    // levels no earlier test has won
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ version: 'v2', campaign: [level('fresh1'), level('fresh2')] }))));
    open('/sokoban/level/2');
    await vi.waitFor(() => expect(document.getElementById('level-num')?.textContent).toBe('2 / 2'));
    expect(edit()).toBeNull();
    save.recordWin(level('fresh2') as never, 4, false);
    await vi.waitFor(() => expect(edit()).toBeTruthy());
  } finally { setTesting(false); }
});
