import { Route, Router } from '@solidjs/router';
import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { watchLayout } from '../../shared/layout';
import { QuestionHost } from '../../shared/ui/Question';
import { t } from '../arcade-strings';
import { joinRun, MODES, newRun, packRun, playRun, RUSH_MS, runOver, stepRun, unpackRun } from '../core/arcade.js';
import { movesOf } from '../core/engine.js';
import { tip } from '../core/solver.js';
import type { Move } from '../levels';
import { arcade, type Mode, type SavedRun } from '../state/arcade';
import { save } from '../state/save';
import { Arcade } from './Arcade';
import { HELP_FEATURES } from './features';
import type { InputHandlers } from './input';

const input = vi.hoisted(() => ({ h: null as unknown as InputHandlers }));
vi.mock('./input', async (all) => { const real = await all<typeof import('./input')>(); return { attachInput: (c: HTMLCanvasElement, h: InputHandlers) => { input.h = h; return real.attachInput(c, h); } }; });
vi.mock('../../shared/account', async (all) => ({ ...(await all<object>()), signInEnabled: () => true }));
watchLayout();

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(window, { innerWidth: 390, innerHeight: 844 });
  window.dispatchEvent(new Event('resize'));
  for (const m of MODES as Mode[]) arcade.keep(m, null);
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('fetch', async () => Response.json({ boards: [] }));
  for (const f of ['basic', ...MODES, ...HELP_FEATURES]) save.markSeen(f);
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const open = (mode: Mode) => { window.history.replaceState(null, '', `/jewels/${mode}`); return render(() => <><QuestionHost /><Router><Route path="/jewels/:mode" component={() => <Arcade mode={mode} />} /><Route path="*" component={() => null} /></Router></>); };
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
/** A run of `mode` one move before its end, and that move. */
function nearEnd(mode: Mode) {
  for (let seed = 1; seed < 400; seed++) {
    let run = newRun(mode, seed);
    for (let k = 0; k < 400; k++) {
      const move = (mode === 'whirl' ? { kind: 'turn', at: (k * 5) % 7 } : tip(run.L, run.state)) as Move, next = playRun(run, move)!.run;
      if (runOver(next)) return { kept: packRun(run) as SavedRun, move, points: next.points };
      run = next;
    }
  }
  throw new Error(`no ${mode} run ends`);
}
/** Makes the move under way count now, as when the page goes out of sight. */
const hide = () => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); Object.defineProperty(document, 'hidden', { value: false, configurable: true }); };
/** Makes a move and lets it count at once. */
const moveNow = (m: Move) => { input.h.move(m); hide(); };
/** Tries every swap until one lines up. */
const swapAny = (done: () => unknown) => { for (let i = 0; i < 64; i++) for (const b of [i + 1, i + 8]) if (!done() && b < 64 && (b !== i + 1 || b % 8)) moveNow({ kind: 'swap', a: i, b }); };

test('Rush: the clock starts with the first move, stands under More, and the end of the run shows its points', async () => {
  open('rush');
  const left = () => document.querySelector('[aria-label^="Time:"]')!.textContent;
  expect(screen.getByText(t('first'))).toBeTruthy();
  await wait(3000);
  expect(left()).toContain('1:00');
  swapAny(() => !screen.queryByText(t('first')));
  expect(screen.queryByText(t('first'))).toBeNull();
  await wait(5000);
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  const stood = left();
  await wait(5000);
  expect(left()).toBe(stood);
  fireEvent.click(screen.getByRole('button', { name: t('keepPlaying') }));
  await wait(RUSH_MS + 40_000);
  const dialog = screen.getByRole('dialog');
  expect(dialog.textContent).toMatch(/Time is up|New best!/);
  expect(screen.getByRole('button', { name: /Leaderboard/ })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: t('again') }));
  await wait(1000);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(left()).toContain('1:00');
});

test.each(['classic', 'whirl'] as Mode[])('%s: the last move ends the run; it counts though the page goes, is shown later, and its board is gone', async (mode) => {
  const { kept, move, points } = nearEnd(mode);
  arcade.keep(mode, kept);
  const before = arcade.best(mode);
  open(mode);
  moveNow(move);
  expect(arcade.best(mode)).toBe(Math.max(before, points));
  expect(arcade.board(mode)).toBeNull();
  expect(screen.queryByRole('dialog')).toBeNull();
  await wait(15000);
  expect(screen.getByRole('dialog').querySelector('.ui-win-big')!.textContent).toBe(points.toLocaleString('en-US'));
});

test('Zen: points add up, the board is kept, and a new board asks first', async () => {
  const total = arcade.total('zen');
  open('zen');
  swapAny(() => arcade.board('zen'));
  const points = arcade.board('zen')!.points;
  expect(points).toBeGreaterThan(0);
  expect(arcade.total('zen')).toBe(total + points);
  const kept = arcade.board('zen')!.cells;
  cleanup();
  open('zen');
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  await wait(500);
  fireEvent.click(screen.getByRole('button', { name: t('newBoard') }));
  await wait(500);
  expect(screen.getByRole('alertdialog').textContent).toContain(t('newBoardAsk'));
  fireEvent.click(screen.getByRole('button', { name: t('keepPlaying') }));
  await wait(500);
  expect(arcade.board('zen')!.cells).toBe(kept);
});

test('Lanterns: says how long the highest one has, and ends when it gets away', async () => {
  const { kept, move, points } = nearEnd('lanterns');
  arcade.keep('lanterns', kept);
  open('lanterns');
  expect(screen.getByRole('img', { name: t('roomLabel1') })).toBeTruthy();
  moveNow(move);
  expect(arcade.board('lanterns')).toBeNull();
  expect(arcade.best('lanterns')).toBe(points);
  await wait(6000);
  expect(screen.getByRole('dialog').textContent).toContain(points.toLocaleString('en'));
});

test('Dig: says the moves left and the depth, and ends without moves', async () => {
  const { kept, move, points } = nearEnd('dig');
  arcade.keep('dig', kept);
  open('dig');
  expect(screen.getByRole('img', { name: t('movesLabel1') })).toBeTruthy();
  expect(screen.getByRole('img', { name: `${t('depthLabel', { n: kept.depth! })}. ${t('times', { n: 1 + Math.floor(kept.depth! / 10) })}` })).toBeTruthy();
  moveNow(move);
  expect([arcade.board('dig'), arcade.best('dig')]).toEqual([null, points]);
  await wait(8000);
  expect(screen.getByRole('dialog').textContent).toContain(points.toLocaleString('en'));
});

test('a kept board that cannot be read starts a new one, and says so', () => {
  const warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
  arcade.keep('classic', { mode: 'classic', cells: 'nonsense', rng: 1, moves: 2, points: 3 });
  open('classic');
  expect(warned).toHaveBeenCalledOnce();
  expect(document.querySelector('.jewels-play')).toBeTruthy();
});

test('Rush: a run that is given up counts with its points, by Restart as by leaving or closing the page', async () => {
  const { unmount } = open('rush');
  const record = vi.spyOn(arcade, 'record');
  fireEvent.keyDown(window, { key: 'r' });
  expect(record).not.toHaveBeenCalled();
  swapAny(() => !screen.queryByText(t('first')));
  fireEvent.keyDown(window, { key: 'r' });
  expect(record).toHaveBeenLastCalledWith('rush', expect.any(Number));
  expect(record.mock.lastCall![1]).toBeGreaterThan(0);
  swapAny(() => !screen.queryByText(t('first')));
  window.dispatchEvent(new Event('pagehide'));
  expect(record).toHaveBeenCalledTimes(2);
  unmount();
  expect(record).toHaveBeenCalledTimes(3);
  record.mockRestore();
});

test('a run that went on in another tab goes on from there', async () => {
  open('classic');
  swapAny(() => arcade.board('classic'));
  let run = newRun('classic', 5);
  for (let k = 0; k < 4; k++) run = playRun(run, tip(run.L, run.state) as Move)!.run;
  const theirs = packRun(run), key = 'games.jewels.arcade.v1', all = JSON.parse(localStorage.getItem(key)!);
  localStorage.setItem(key, JSON.stringify({ ...all, classic: { ...all.classic, board: theirs } }));
  window.dispatchEvent(new StorageEvent('storage', { key, storageArea: localStorage }));
  await wait(100);
  moveNow(tip(run.L, run.state) as Move);
  expect(arcade.board('classic')).toEqual(packRun(playRun(run, tip(run.L, run.state) as Move)!.run));
});

/** What another tab has left in the store. */
async function elsewhere(mode: Mode, board: unknown) {
  const key = 'games.jewels.arcade.v1', all = JSON.parse(localStorage.getItem(key)!);
  localStorage.setItem(key, JSON.stringify({ ...all, [mode]: { ...all[mode], board } }));
  window.dispatchEvent(new StorageEvent('storage', { key, storageArea: localStorage }));
  await wait(100);
}
test('a run that ended in another tab does not go on here', async () => {
  const { kept, move } = nearEnd('classic');
  arcade.keep('classic', kept);
  open('classic');
  await elsewhere('classic', null);
  moveNow(move);
  swapAny(() => arcade.board('classic'));
  expect(arcade.board('classic')!.moves).toBe(1);
});

test('"Run again" goes on with the run another tab has under way meanwhile', async () => {
  const { kept, move } = nearEnd('classic');
  arcade.keep('classic', kept);
  open('classic');
  moveNow(move);
  await wait(15000);
  let run = newRun('classic', 9);
  for (let k = 0; k < 3; k++) run = playRun(run, tip(run.L, run.state) as Move)!.run;
  await elsewhere('classic', packRun(run));
  fireEvent.click(screen.getByRole('button', { name: t('again') }));
  expect(arcade.board('classic')).toEqual(packRun(run));
  moveNow(tip(run.L, run.state) as Move);
  expect(arcade.board('classic')!.moves).toBe(4);
});

test('a move made while the last is still shown skips nothing: it joins the cascade', async () => {
  arcade.keep('zen', packRun(newRun('zen', 4)) as SavedRun);
  open('zen');
  const start = arcade.board('zen')!, total = arcade.total('zen');
  const run = unpackRun(start)!, first = tip(run.L, run.state) as Move;
  input.h.move(first);
  expect(input.h.renderer().playing()).toBe(true);
  await wait(200); // the two have changed places, the line is being cleared
  const resting = Array.from({ length: 64 }, (_, i) => i).filter((i) => input.h.renderer().resting(i));
  expect(resting.length).toBeGreaterThan(20);
  expect(resting.length).toBeLessThan(64);
  let bit = stepRun(joinRun(run, first)!)!.run;
  const second = (movesOf(bit.L, bit.state) as Move[]).find((m) => m.kind === 'swap' && resting.includes(m.a) && resting.includes(m.b))!;
  const join = vi.spyOn(input.h.renderer(), 'join');
  input.h.move(second);
  expect(join).toHaveBeenCalledExactlyOnceWith(second); // its jewels change places at once
  expect(input.h.renderer().playing()).toBe(true);
  expect(arcade.total('zen')).toBe(total); // still under way
  bit = joinRun(bit, second)!;
  while (bit.live) bit = stepRun(bit)!.run;
  await wait(20_000);
  expect(input.h.renderer().playing()).toBe(false);
  expect(arcade.board('zen')).toEqual(packRun(bit));
  expect(arcade.total('zen')).toBe(total + bit.points - run.points);
});
