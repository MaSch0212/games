import { Route, Router } from '@solidjs/router';
import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { watchLayout } from '../../shared/layout';
import { Dialog } from '../../shared/ui/Dialog';
import { finalScore, initialState, isLost, loadLevel, MOVE_BONUS, movesOf } from '../core/engine.js';
import { replay } from '../core/solver.js';
import { type JewelLevel, LEVELS, type Move } from '../levels';
import { save } from '../state/save';
import { HELP_FEATURES } from './features';

const heard = vi.hoisted(() => [] as string[]);
vi.mock('../../shared/audio', async (all) => ({ ...(await all<object>()), sfx: (id: string) => { heard.push(id); }, jingle: (id: string) => { heard.push(id); } }));
const { Game } = await import('./Game');
watchLayout();

beforeEach(() => {
  vi.useFakeTimers();
  heard.length = 0;
  localStorage.removeItem('games.jewels.play');
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  for (const f of ['basic', ...HELP_FEATURES]) save.markSeen(f);
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const open = (def: JewelLevel) => { window.history.replaceState(null, '', '/jewels/level/1'); return render(() => <Router><Route path="*" component={() => <Game def={def} kind="Level" num="1" campaign />} /></Router>); };
const key = (k: string) => fireEvent.keyDown(window, { key: k });
const movesShown = () => Number(document.querySelector('.ui-value-number .ui-fixed-text')!.textContent);
const wait = (ms = 15000) => vi.advanceTimersByTimeAsync(ms);

/** Plays a move with the keys alone, as a player without a mouse does. `at` follows the frame. */
function keysFor(def: JewelLevel) {
  const cols = def.rows[0]!.length / 2;
  let at = -1;
  const go = (to: number) => {
    if (at < 0) { key('ArrowRight'); at = keysFor.start(def); }
    for (; at % cols < to % cols; at++) key('ArrowRight');
    for (; at % cols > to % cols; at--) key('ArrowLeft');
    for (; at < to; at += cols) key('ArrowDown');
    for (; at > to; at -= cols) key('ArrowUp');
  };
  return (m: Move) => {
    if (m.kind === 'turn') { go(m.at); key(' '); return; }
    go(m.a);
    key(' ');
    key(m.b === m.a + 1 ? 'ArrowRight' : m.b === m.a - 1 ? 'ArrowLeft' : m.b > m.a ? 'ArrowDown' : 'ArrowUp');
    at = m.b;
  };
}
keysFor.start = (def: JewelLevel) => Math.floor((def.rows.length - 1) / 2) * (def.rows[0]!.length / 2) + Math.floor((def.rows[0]!.length / 2 - 1) / 2);
const make = (def: JewelLevel, id: string, over: Partial<JewelLevel> = {}): JewelLevel => ({ ...def, id, ...over });
const first = LEVELS[0]!;

test('the solution played with the keys wins; the win counts at once and is shown once the moves have been', async () => {
  const def = make(first, 'w1'), play = keysFor(def);
  open(def);
  def.solution.forEach(play);
  expect(movesShown()).toBe(def.moves - def.solution.length);
  expect(save.isDone(def)).toBe(true);
  expect([heard.includes('win'), screen.queryByRole('dialog')]).toEqual([false, null]);
  await wait();
  expect(screen.getByRole('dialog', { name: 'Level won' })).toBeTruthy();
  const L = loadLevel(def), st = replay(L, def.solution)!;
  expect(save.best(def.id)).toBe(finalScore(L, st));
  expect(finalScore(L, st) - st.score).toBe((def.moves - def.solution.length) * MOVE_BONUS);
});
test('left right after the winning move, the win counts and nothing more is heard', async () => {
  const def = make(first, 'w2'), play = keysFor(def);
  open(def);
  def.solution.forEach(play);
  cleanup();
  heard.length = 0;
  await wait();
  expect(heard).toEqual([]);
  expect(save.isDone(def)).toBe(true);
});
test('undo, restart, and a level left in the middle goes on with its undo', () => {
  const def = make(first, 'k1');
  open(def);
  keysFor(def)(def.solution[0]!);
  expect(movesShown()).toBe(def.moves - 1);
  cleanup();
  open(def);
  expect(movesShown()).toBe(def.moves - 1);
  key('z');
  expect(movesShown()).toBe(def.moves);
  cleanup();
  open(def);
  expect(movesShown()).toBe(def.moves);
  keysFor(def)(def.solution[0]!);
  key('r');
  expect(movesShown()).toBe(def.moves);
});
test('a swap that lines nothing up costs no move', () => {
  const L = loadLevel(first), st = initialState(L), good = movesOf(L, st, false) as Move[];
  const bad = { kind: 'swap', a: 0, b: 1 } as Move;
  if (good.some((m) => m.kind === 'swap' && m.a === 0 && m.b === 1)) return expect.fail('0-1 lines something up: pick another');
  open(make(first, 'k2'));
  keysFor(first)(bad);
  expect(movesShown()).toBe(first.moves);
});
test('out of moves: the card offers the last move back', async () => {
  const def = make(first, 'l1', { moves: 1, goals: { points: 1e6 } });
  open(def);
  keysFor(def)(def.solution[0]!);
  await wait();
  expect(screen.getByText('Out of moves')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Undo last move' }));
  expect(movesShown()).toBe(1);
  expect(document.querySelector('.ui-lost')).toBeNull();
});
test('a puzzle with nothing left to line up says so', async () => {
  const def = LEVELS.find((l) => l.goals.clear && l.moves > 1 && (movesOf(loadLevel(l), initialState(loadLevel(l)), false) as Move[]).some((m) => { const L = loadLevel(l), st = replay(L, [m]); return st && isLost(L, st); }))!;
  const L = loadLevel(def), wrong = (movesOf(L, initialState(L), false) as Move[]).find((m) => { const st = replay(L, [m]); return st && isLost(L, st); })!;
  open(make(def, 'p1'));
  expect(screen.queryByRole('button', { name: /Show a move/ })).toBeNull();
  keysFor(def)(wrong);
  await wait();
  expect(screen.getByText('No move left')).toBeTruthy();
});
test('the keys do nothing beneath a dialog of the app itself', () => {
  const def = make(first, 'k3');
  open(def);
  const notice = render(() => <Dialog label="Beta">Beta</Dialog>);
  keysFor(def)(def.solution[0]!);
  expect(movesShown()).toBe(def.moves);
  notice.unmount();
});
