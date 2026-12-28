import { Route, Router } from '@solidjs/router';
import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { watchLayout } from '../../shared/layout';
import { Dialog } from '../../shared/ui/Dialog';
import { finalScore, initialState, isLost, isOver, isWon, loadLevel, movesOf, play as playMove } from '../core/engine.js';
import { CRAFTY, KEEN, replay, stroll } from '../core/solver.js';
import { type JewelLevel, LEVELS, type Move } from '../levels';
import { makeRng } from '../core/random.js';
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
/** Makes moves one after the other, each once the board is still again. */
const all = async (moves: Move[], play: (m: Move) => void) => { for (const [n, m] of moves.entries()) { if (n) await wait(9000); play(m); } };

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

/** A whole game: a keen player's, until the last move. */
const whole = (def: JewelLevel, player: typeof KEEN = KEEN, seed = 1) => stroll(loadLevel(def), makeRng(seed), def.moves, player, true)!;
const finish = () => screen.queryByRole('button', { name: /^Finish/ });

test('the goal reached, the win counts at once and the level goes on; it is shown after the last move', async () => {
  const def = make(first, 'w1', { stars: [1, 1e6, 2e6] }), play = keysFor(def), L = loadLevel(def), { moves, goal } = whole(def);
  open(def);
  await all((moves as Move[]).slice(0, goal), play);
  expect(movesShown()).toBe(def.moves - goal);
  expect(save.best(def.id)).toBe(finalScore(L, replay(L, moves.slice(0, goal))!));
  await wait(3000);
  expect(screen.getByText(/You’ve won!/)).toBeTruthy();
  expect([heard.includes('win'), screen.queryByRole('dialog'), finish()]).toEqual([false, null, null]);
  expect(localStorage.getItem('games.won')).toBeNull(); // the app opened again here goes on with this level
  await all((moves as Move[]).slice(goal), play);
  expect(movesShown()).toBe(0);
  await wait();
  expect(screen.getByRole('dialog', { name: 'Level won' })).toBeTruthy();
  expect(save.best(def.id)).toBe(replay(L, moves)!.score);
  expect(JSON.parse(localStorage.getItem('games.won')!)[0]).toBe(location.pathname);
});
test('won and left in the middle, the level goes on where it was', async () => {
  const def = make(first, 'w3', { stars: [1, 1e6, 2e6] }), { moves, goal } = whole(def);
  open(def);
  await all((moves as Move[]).slice(0, goal), keysFor(def));
  cleanup();
  open(def);
  expect(movesShown()).toBe(def.moves - goal);
});
test('with three stars and the special jewels made the level can be finished early', async () => {
  const def = make(first, 'f1', { stars: [1, 1, 1], craft: 2 }), play = keysFor(def), L = loadLevel(def);
  const { moves } = whole(def, CRAFTY) as { moves: Move[] };
  let st = initialState(L), n = 0;
  while (!(isWon(L, st) && st.crafted >= 2)) st = playMove(L, st, moves[n++]!)!.state;
  expect(isOver(L, st)).toBe(false);
  open(def);
  await all(moves.slice(0, n - 1), play);
  await wait();
  expect(finish()).toBeNull();
  play(moves[n - 1]!);
  await wait();
  fireEvent.click(finish()!);
  await wait();
  expect(screen.getByRole('dialog', { name: 'Level won' })).toBeTruthy();
  expect([save.best(def.id), save.flawless(def.id), save.optimal(def.id)]).toEqual([st.score, true, true]);
  key('z');
  expect(movesShown()).toBe(def.moves - n);
});
test('after an undo the badges are out of reach: three stars are enough to finish', async () => {
  const def = make(first, 'f2', { stars: [1, 1, 1], craft: 50 }), play = keysFor(def), { moves, goal } = whole(def);
  open(def);
  play(moves[0] as Move);
  key('z');
  await all((moves as Move[]).slice(0, goal), play);
  await wait();
  expect(finish()).toBeTruthy();
  expect(save.flawless(def.id)).toBe(false);
});
test('left right after the winning move, the win counts and nothing more is heard', async () => {
  const def = make(first, 'w2'), play = keysFor(def);
  open(def);
  await all(def.solution, play);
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

test('a move is shown to its end: until then the board takes no other', async () => {
  const def = make(first, 'k4'), play = keysFor(def);
  open(def);
  play(def.solution[0]!);
  play(def.solution[1]!);
  expect(movesShown()).toBe(def.moves - 1);
  await wait(9000);
  key('ArrowRight');
  expect(movesShown()).toBe(def.moves - 1);
});
