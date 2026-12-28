import { cleanup, render, screen, fireEvent, within } from '@solidjs/testing-library';
import { beforeEach, expect, test, vi } from 'vitest';
import { App } from '../../App';
import { save } from '../state/save';
import { reloadAccount } from '../../shared/account';
import { setTesting } from '../state/testing';
import { watchLayout } from '../../shared/layout';
import { Dialog } from '../../shared/ui/Dialog';

// the first start is over: its sound setup would lie over the level and keep the keys from it
vi.hoisted(() => localStorage.setItem('games.soundSetup', 'done'));

watchLayout();

const level = (id: string, tier = 1) => ({ id, rows: ['########', '#@ $  .#', '########'], par: 4, score: 1, tier, label: tier >= 3 ? 'Hard' : 'Easy', mech: [] });
const workers: { terminated: boolean }[] = [];

beforeEach(() => {
  workers.length = 0;
  localStorage.removeItem('games.crates.play');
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
const moves = () => document.querySelector('.ui-value-number .ui-fixed-text')?.textContent;
const name = () => document.querySelector('.ui-play-name')?.textContent;
const more = async () => { fireEvent.click(screen.getByRole('button', { name: 'More' })); await vi.waitFor(() => expect(document.querySelector('.ui-more-in')).toBeTruthy()); };
const right = (n: number) => { for (let i = 0; i < n; i++) fireEvent.keyDown(window, { key: 'ArrowRight' }); };

test('after leaving and reopening a level one key press is one move and the old worker is gone', async () => {
  open('/crates/level/1');
  await vi.waitFor(() => expect(moves()).toBe('0'));
  fireEvent.click(screen.getByRole('link', { name: /Levels/ }));
  await vi.waitFor(() => expect(document.querySelector('#level-list a')).toBeTruthy());
  expect(workers.map((w) => w.terminated)).toEqual([true]);
  fireEvent.click(document.querySelector('#level-list a')!);
  await vi.waitFor(() => expect(moves()).toBe('0'));
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(moves()).toBe('1');
});

test.each(['/crates/level/99', '/crates/level/abc'])('%s opens the highest unlocked level', async (path) => {
  open(path);
  await vi.waitFor(() => expect(location.pathname).toBe('/crates/level/1'));
  await vi.waitFor(() => expect(name()).toBe('Level 1'));
});

test('an unknown endless level goes back to the endless tab', async () => {
  open('/crates/endless/nope');
  await vi.waitFor(() => expect(location.pathname + location.hash).toBe('/crates#endless'));
});

test('a link to a level of the former AI lab opens it in the campaign', async () => {
  open('/crates/lab/a');
  await vi.waitFor(() => expect(location.pathname).toBe('/crates/level/1'));
  await vi.waitFor(() => expect(name()).toBe('Level 1'));
});

test('a link to an unknown lab level opens the overview', async () => {
  open('/crates/lab/nope');
  await vi.waitFor(() => expect(location.pathname + location.hash).toBe('/crates'));
});

test('when the levels cannot be loaded there is still a way back', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
  open('/crates/level/1');
  await screen.findByText('This level didn’t load');
  expect(screen.queryByText(/offline/)).toBeNull(); // plain words, no technical message
  expect(screen.getByRole('link', { name: /Levels/ }).getAttribute('href')).toBe('/crates');
});

test('a daily, a holiday and a shared level that did not load say so; a shared one that is gone leads to the Workshop', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
  for (const path of ['/crates/daily/2026-01-05', '/crates/holiday/nope', '/crates/shared/nope']) {
    open(path);
    await screen.findByText('This level didn’t load');
    expect(location.pathname).toBe(path);
    cleanup();
  }
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ levels: [] }))));
  open('/crates/shared/nope');
  await screen.findByText('This level isn’t there any more');
  expect(screen.getByRole('link', { name: 'Other levels' }).getAttribute('href')).toBe('/crates#others');
});

test('a tip shows the way, uses up the attempt\'s tips and marks the win as assisted', async () => {
  vi.stubGlobal('Worker', class { constructor() { throw new Error('no workers'); } }); // tips are found on the page
  open('/crates/level/1');
  await vi.waitFor(() => expect(moves()).toBe('0'));
  const button = () => screen.getByRole('button', { name: /^Tip/ }) as HTMLButtonElement;
  expect(button().getAttribute('aria-label')).toMatch(/One tip left/);
  fireEvent.keyDown(window, { key: 't' });
  await screen.findByText(/Follow the arrow/);
  // another tap puts the message away and brings it back: it is the same tip, none more is used
  fireEvent.click(button());
  expect([screen.queryByText(/Follow the arrow/), button().getAttribute('aria-pressed')]).toEqual([null, 'false']);
  fireEvent.click(button());
  expect(screen.getByText(/Follow the arrow/)).toBeTruthy();
  right(1);
  expect(screen.queryByText(/Follow the arrow/)).toBeNull(); // a move puts the message away
  right(3);
  await screen.findByText(/Silver stars/, {}, { timeout: 2000 });
  expect([save.assisted('a'), save.flawless('a')]).toEqual([true, false]);
  fireEvent.click(screen.getByRole('button', { name: 'Again' })); // a fresh attempt: the tips come back
  await vi.waitFor(() => expect(button().getAttribute('aria-label')).toMatch(/One tip left/));
  right(4);
  // solved on its own in the best possible number of moves: gold stars and both badges
  await screen.findByText('Optimal!', {}, { timeout: 2000 });
  expect(screen.getByText(/without a single undo/)).toBeTruthy();
  for (const badge of ['Flawless', 'Optimal']) expect(screen.getAllByRole('img', { name: badge })).toHaveLength(1);
  expect([save.assisted('a'), save.flawless('a')]).toEqual([false, true]);
});

test('being stuck takes the place of Tip and tells about it once; the way back is one tap', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ version: 'v3', campaign: [{ ...level('corner'), rows: ['########', '#    . #', '#@ $   #', '#      #', '########'], par: 6 }] }))));
  open('/crates/level/1');
  await vi.waitFor(() => expect(moves()).toBe('0'));
  right(4); // the crate is at the wall, the target is not
  const tool = await screen.findByRole('button', { name: 'Stuck' });
  expect(await screen.findByText('Stuck: no solution from here')).toBeTruthy();
  fireEvent.click(await screen.findByRole('button', { name: 'Close message' }));
  fireEvent.keyDown(window, { key: 'ArrowDown' });
  fireEvent.keyDown(window, { key: 'ArrowLeft' });
  expect(screen.queryByText('Stuck: no solution from here')).toBeNull(); // still stuck: it does not open again by itself
  fireEvent.click(tool);
  fireEvent.click(await screen.findByRole('button', { name: 'Undo to safe point' }));
  expect([moves(), screen.queryByRole('button', { name: 'Stuck' })]).toEqual(['3', null]);
});

test('a level left in the middle is as it was when it is opened again; Restart starts it over', async () => {
  const first = open('/crates/level/1');
  await vi.waitFor(() => expect(moves()).toBe('0'));
  right(2);
  first.unmount();
  open('/crates/level/1');
  await vi.waitFor(() => expect(moves()).toBe('2'));
  fireEvent.keyDown(window, { key: 'z' });
  expect(moves()).toBe('1');
  fireEvent.keyDown(window, { key: 'r' });
  expect(moves()).toBe('0');
  cleanup();
  open('/crates/level/1');
  await vi.waitFor(() => expect(moves()).toBe('0'));
});

test('the best possible number of moves with an undo earns no Optimal badge', async () => {
  save.recordWin(level('a', 3), 4, false); // level 2 unlocked
  open('/crates/level/2');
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
  open('/crates/level/2');
  await vi.waitFor(() => expect(moves()).toBe('0'));
  expect(screen.queryByRole('button', { name: /^Tip/ })).toBeNull();
});

const touchScreen = () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(pointer: coarse)' }));
  window.dispatchEvent(new Event('resize')); // the layout follows
};

test('the controls of the device are explained once, on the first level played on it', async () => {
  touchScreen();
  open('/crates/level/1');
  await screen.findByText('Swipe in any direction: Pim, the blue ball, takes one step.');
  expect(screen.getByRole('heading', { level: 2, name: 'Controls' })).toBeTruthy();
  const toggle = screen.getByRole('switch', { name: 'Show arrow buttons' });
  expect([toggle.getAttribute('aria-checked'), document.querySelector('.ui-pad') !== null]).toEqual(['false', false]);
  fireEvent.click(toggle);
  expect(document.querySelector('.ui-pad')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: "Let's go" }));
  expect([save.seen('touch'), save.seen('keys')]).toEqual([true, true]);
  await more();
  fireEvent.click(screen.getByRole('button', { name: 'Help' })); // Help shows them again, with the switch, a card
  fireEvent.click(await screen.findByRole('button', { name: 'Controls' })); // further on: its bookmark goes there
  await screen.findByRole('switch', { name: 'Show arrow buttons' });
});

test('Restart beside the board takes a second tap too, and none when nothing would be lost', async () => {
  touchScreen();
  save.markSeen(['touch']);
  open('/crates/level/1');
  await vi.waitFor(() => expect(moves()).toBe('0'));
  fireEvent.click(screen.getByRole('button', { name: 'Restart' }));
  expect(screen.queryByRole('button', { name: 'Sure?' })).toBeNull();
  right(1);
  fireEvent.click(screen.getByRole('button', { name: 'Restart' }));
  expect(moves()).toBe('1');
  fireEvent.click(screen.getByRole('button', { name: 'Sure?' }));
  await vi.waitFor(() => expect(moves()).toBe('0'));
  expect(screen.getByRole('button', { name: 'Restart' })).toBeTruthy();
});

test('in the drawer Restart takes a second tap once there are moves to lose', async () => {
  touchScreen();
  save.markSeen(['touch']);
  open('/crates/level/1');
  await vi.waitFor(() => expect(moves()).toBe('0'));
  right(1);
  await more();
  const drawer = within(document.querySelector<HTMLElement>('.ui-more-in')!);
  fireEvent.click(drawer.getByRole('button', { name: 'Restart' }));
  expect(moves()).toBe('1');
  fireEvent.click(drawer.getByRole('button', { name: 'Sure?' }));
  await vi.waitFor(() => expect(moves()).toBe('0'));
});

test('testing mode opens a locked level and gives unlimited tips on an easy one', async () => {
  const { setTesting } = await import('../state/testing');
  setTesting(true);
  try {
    open('/crates/level/2');
    await vi.waitFor(() => expect(name()).toBe('Level 2'));
    const tip = screen.getByRole('button', { name: /Unlimited tips/ });
    expect(tip.textContent).toContain('∞');
  } finally { setTesting(false); }
});

test('the win dialog leads back to the overview tab the level is on', async () => {
  save.recordWin(level('a', 3), 4, false);
  open('/crates/level/2');
  await vi.waitFor(() => expect(moves()).toBe('0'));
  for (let i = 0; i < 4; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
  const back = await screen.findByRole('button', { name: 'Back: Levels' }, { timeout: 2000 });
  expect(JSON.parse(localStorage.getItem('games.won')!)[0]).toBe('/crates/level/2'); // where the app opened again goes on from
  fireEvent.click(back);
  await vi.waitFor(() => expect(location.pathname).toBe('/crates'));
});

test('Edit a copy only for a level the player has won, test mode or not', async () => {
  setTesting(true);
  try {
    const edit = () => screen.queryByRole('button', { name: 'Edit a copy' });
    // levels no earlier test has won
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ version: 'v2', campaign: [level('fresh1'), level('fresh2')] }))));
    open('/crates/level/2');
    await vi.waitFor(() => expect(name()).toBe('Level 2'));
    await more();
    expect(edit()).toBeNull();
    save.recordWin(level('fresh2') as never, 4, false);
    await vi.waitFor(() => expect(edit()).toBeTruthy());
  } finally { setTesting(false); }
});

test('signed in, the win goes to the server before the results of others are asked for', async () => {
  localStorage.setItem('games.account.providers', '["google"]');
  localStorage.setItem('games.account', '[{"provider":"google"}]');
  reloadAccount();
  const calls: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/progress') calls.push(String(init?.body).includes('"won1"') ? 'win' : 'sync');
    if (url === '/api/crates/levels/won1/results') { calls.push('results'); return Response.json({ solved: 1, entries: [], me: null }); }
    if (url === '/api/progress') return Response.json({});
    return new Response(JSON.stringify({ version: 'v4', campaign: [level('won1')] }));
  }));
  open('/crates/level/1');
  await vi.waitFor(() => expect(moves()).toBe('0'));
  right(4);
  await screen.findByRole('dialog', { name: 'Level won' }, { timeout: 2000 });
  await vi.waitFor(() => expect(calls.at(-1)).toBe('results'));
  expect(calls.at(-2)).toBe('win');
});

test('R plays a won level again, but not while the list of how others did lies over the win', async () => {
  localStorage.setItem('games.account.providers', '["google"]');
  reloadAccount();
  open('/crates/level/1');
  await vi.waitFor(() => expect(moves()).toBe('0'));
  right(4);
  fireEvent.click(await screen.findByRole('button', { name: /How others did/ }, { timeout: 2000 }));
  await screen.findByRole('dialog', { name: 'How others did' });
  fireEvent.keyDown(document.activeElement!, { key: 'r' });
  expect([moves(), screen.queryAllByRole('dialog').length]).toEqual(['4', 2]);
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  fireEvent.keyDown(document.activeElement!, { key: 'r' });
  await vi.waitFor(() => expect([moves(), screen.queryByRole('dialog')]).toEqual(['0', null]));
});

test('the keys do nothing beneath a dialog of the app itself', async () => {
  open('/crates/level/1');
  await vi.waitFor(() => expect(moves()).toBe('0'));
  const notice = render(() => <Dialog label="Beta">Beta</Dialog>); // the beta's notice, the sound setup, …
  try {
    right(1);
    expect(moves()).toBe('0');
  } finally { notice.unmount(); }
  right(1);
  expect(moves()).toBe('1');
});

test('Endless: cancelling "New level" after a win leads back to the win', async () => {
  const { endless } = await import('../state/endless');
  vi.spyOn(endless, 'find').mockReturnValue({ ...level('made'), n: 1 } as never);
  vi.spyOn(endless, 'generate').mockReturnValue({ promise: new Promise(() => {}), cancel() {} } as never);
  open('/crates/endless/made');
  await vi.waitFor(() => expect(moves()).toBe('0'));
  right(4);
  fireEvent.click(await screen.findByRole('button', { name: /New level/ }, { timeout: 2000 }));
  fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
  expect(screen.getByRole('dialog', { name: 'Level won' })).toBeTruthy();
});
