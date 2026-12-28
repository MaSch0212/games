import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { beforeEach, expect, test, vi } from 'vitest';
import { setLeftHanded } from '../../shared/prefs';
import { watchLayout } from '../../shared/layout';
import { initialState, loadLevel, shoot } from '../core/engine.js';
import type { BubbleLevel } from '../levels';
import { save } from '../state/save';
import { reloadAccount } from '../../shared/account';
import { Dialog } from '../../shared/ui/Dialog';
import { Game } from './Game';

watchLayout();

const answers: ((data: object) => void)[] = [];
let verdict: string | ((shots: number) => string) = 'open';
beforeEach(() => {
  cleanup();
  localStorage.removeItem('games.bubbles.play');
  setLeftHanded(false);
  verdict = 'open';
  answers.length = 0;
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('Worker', class {
    onmessage: ((e: { data: object }) => void) | null = null;
    postMessage(m: { id: number; state: { shots: number } }) { const result = typeof verdict === 'string' ? verdict : verdict(m.state.shots); queueMicrotask(() => this.onmessage?.({ data: { id: m.id, result } })); }
    terminate() {}
  });
  for (const f of ['basic', 'powers']) save.markSeen(f);
});

// the 1s in the middle hold all but the 4: popped, they drop more than the twelve one power-up takes
const ROWS = ['4....1.....', '..23113232', '..232123233'];
const def = (() => {
  for (let seed = 1; seed < 400; seed++) {
    const d = { id: 'test-1', rows: ROWS, seed, shots: 9, par: 5, points: 900, stars: [300, 600], tier: 2, label: 'Medium', mech: [], powers: true } as unknown as BubbleLevel;
    const L = loadLevel(d), s = initialState(L);
    if ((shoot(L, s, 90)?.state.charges ?? 0) > 0 && s.cur !== s.next) return d;
  }
  throw new Error('no such level');
})();

function open(d: BubbleLevel = def) {
  window.history.replaceState(null, '', '/bubbles/level/1');
  return render(() => <Router><Route path="/bubbles/level/:n" component={() => <Game def={d} kind="Level" num="20" campaign />} /><Route path="*" component={() => null} /></Router>);
}
const key = (k: string) => fireEvent.keyDown(window, { key: k });
const plate = () => document.querySelector('.bubbles-left')?.textContent;
const tool = (name: RegExp | string) => screen.getByRole('button', { name });

test('the plate counts the bubbles left and turns red at three', async () => {
  open();
  expect(plate()).toBe('9 left');
  for (let i = 0; i < 6; i++) key('s'), key(' ');
  await vi.waitFor(() => expect(plate()).toBe('3 left'));
  expect(document.querySelector('.bubbles-left')!.classList.contains('low')).toBe(true);
});

test('Power: charging it says how many are missing; ready it opens the three; loaded it puts back', async () => {
  open();
  fireEvent.click(tool(/^Power/));
  expect(await screen.findByText(/Drop 12 more bubbles/)).toBeTruthy();
  key(' '); // drops them all
  await vi.waitFor(() => expect(tool(/^Power/).classList.contains('ui-violet')).toBe(true));
  expect(screen.queryByText(/Drop 12 more bubbles/)).toBeNull();
  fireEvent.click(tool(/^Power/));
  fireEvent.click(await screen.findByRole('menuitem', { name: /Fireball/ }));
  await vi.waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  fireEvent.click(tool('Put back'));
  expect(tool(/^Power/)).toBeTruthy();
  key('2');
  expect(tool('Put back')).toBeTruthy();
  key('Escape');
  expect(tool(/^Power/)).toBeTruthy();
});

test('no way to win: the message opens by itself once, can be closed, and its button opens it again', async () => {
  verdict = 'lost';
  open();
  key(' ');
  expect(await screen.findByRole('alert')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Close message' }));
  expect(screen.queryByRole('alert')).toBeNull();
  fireEvent.click(tool('No win'));
  expect(await screen.findByRole('alert')).toBeTruthy();
  verdict = 'open';
  fireEvent.click(document.querySelector('.ui-bubble-actions .ui-gold')!);
  await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'No win' })).toBeNull());
});

test('no way to win: Undo goes back to the last board that can still be won, and says how far', async () => {
  open();
  key(' '); key('s'); key(' ');
  verdict = (shots) => (shots >= 2 ? 'lost' : 'open'); // the second shot was the mistake, seen only at the third
  key(' ');
  await screen.findByText(/takes back 2 shots/);
  expect(plate()).toBe('6 left');
  key('z');
  expect(plate()).toBe('8 left');
  key('z');
  expect(plate()).toBe('9 left');
});

test('a level left in the middle goes on where it was, with its undo', async () => {
  open();
  key(' '); key('s'); key(' ');
  expect(plate()).toBe('7 left');
  cleanup();
  open();
  expect(plate()).toBe('7 left');
  key('z'); key('z');
  expect(plate()).toBe('9 left');
  cleanup();
  open();
  expect(plate()).toBe('9 left');
});

test('a level that was changed since starts over', () => {
  open();
  key(' ');
  cleanup();
  open({ ...def, rows: [...ROWS.slice(0, 2), '..323132322'] });
  expect(plate()).toBe('9 left');
});

test('out of bubbles: the card offers the last shot back and another try', async () => {
  open({ ...def, shots: 1, id: 'test-2' });
  key(' ');
  await vi.waitFor(() => expect(document.querySelector('.ui-lost') ?? document.querySelector('.ui-win')).toBeTruthy(), { timeout: 8000 });
  expect(screen.getByText('Out of shots')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Undo last shot' }));
  expect(plate()).toBe('1 left');
  expect(document.querySelector('.ui-lost')).toBeNull();
});

/** One shot straight up drops all there is. */
const easy = (() => {
  for (let seed = 1; seed < 400; seed++) {
    const d = { ...def, id: 'test-won', rows: ['....11.....'], seed, shots: 9, par: 1, points: 100, stars: [10, 20], powers: false } as unknown as BubbleLevel;
    if (shoot(loadLevel(d), initialState(loadLevel(d)), 90)?.state.left === 0) return d;
  }
  throw new Error('no such level');
})();

test('signed in, the win goes to the server before the results of others are asked for', async () => {
  localStorage.setItem('games.account.providers', '["google"]');
  localStorage.setItem('games.account', '[{"provider":"google"}]');
  reloadAccount();
  const calls: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (String(url).startsWith('/api/bubbles/')) calls.push(init?.method === 'POST' && String(init.body).includes('"test-won"') ? 'win' : String(url));
    return Response.json({ solved: 1, entries: [], me: null });
  }));
  open(easy);
  key(' ');
  await screen.findByRole('dialog', { name: 'Level won' }, { timeout: 9000 });
  await vi.waitFor(() => expect(calls.at(-1)).toBe('/api/bubbles/levels/test-won/results'));
  expect(calls.at(-2)).toBe('win');
}, 15000); // the bubbles left over are counted first

test('the keys do nothing beneath a dialog of the app itself', () => {
  open();
  const notice = render(() => <Dialog label="Beta">Beta</Dialog>); // the beta's notice, the sound setup, …
  try {
    key(' '); key('r');
    expect(plate()).toBe('9 left');
  } finally { notice.unmount(); }
  key(' ');
  expect(plate()).toBe('8 left');
});

test('a won level cannot be undone while the win is still on its way', async () => {
  open(easy);
  key(' ');
  expect(document.querySelector('.ui-win')).toBeNull();
  expect((tool(/^Undo/) as HTMLButtonElement).disabled).toBe(true);
  key('z');
  expect(plate()).toBe('8 left');
  expect(JSON.parse(localStorage.getItem('games.won')!)).toEqual(['/bubbles/level/1', '/bubbles']);
  await screen.findByRole('dialog', { name: 'Level won' }, { timeout: 9000 });
  expect(plate()).toBe('8 left');
}, 15000); // the bubbles left over are counted first

test('with touch Restart stands beside More and asks first once a shot would be lost', async () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('coarse'), addEventListener() {}, removeEventListener() {} }));
  window.dispatchEvent(new Event('resize'));
  open();
  const restart = tool('Restart');
  expect(restart.previousElementSibling).toBe(tool('More'));
  key(' ');
  expect(plate()).toBe('8 left');
  fireEvent.click(restart);
  expect([plate(), restart.textContent]).toEqual(['8 left', 'Sure?']);
  fireEvent.click(restart);
  expect([plate(), restart.textContent]).toEqual(['9 left', 'Restart']);
});
