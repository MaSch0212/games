// The player leaves (or closes the app) while a shot is still on its way.
import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { initialState, loadLevel, shoot, shotsLeft } from '../core/engine.js';
import type { BubbleLevel } from '../levels';
import { save } from '../state/save';

const heard = vi.hoisted(() => [] as string[]);
vi.mock('../../shared/audio', async (all) => ({ ...(await all<object>()), sfx: (id: string) => { heard.push(id); }, jingle: (id: string) => { heard.push(id); } }));
const { Game } = await import('./Game');
const { Arcade } = await import('./Arcade');

beforeEach(() => {
  vi.useFakeTimers();
  heard.length = 0;
  localStorage.removeItem('games.bubbles.play');
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  for (const f of ['basic', 'zen', 'rush']) save.markSeen(f);
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

/** A level of two bubbles: one shot straight up drops both, or (not `win`) the only shot there is leaves some. */
function level(id: string, win: boolean): BubbleLevel {
  for (let seed = 1; seed < 400; seed++) {
    const d = { id, rows: [win ? '....11.....' : '1...22.....'], seed, shots: win ? 9 : 1, par: 1, points: 100, stars: [10, 20], tier: 2, label: 'Medium', mech: [] } as unknown as BubbleLevel;
    const L = loadLevel(d), after = shoot(L, initialState(L), 90)?.state;
    if (after && (win ? after.left === 0 : after.left > 0 && shotsLeft(L, after) <= 0)) return d;
  }
  throw new Error('no such level');
}
const play = (d: BubbleLevel) => {
  window.history.replaceState(null, '', '/bubbles/level/1');
  render(() => <Router><Route path="*" component={() => <Game def={d} kind="Level" num="1" campaign />} /></Router>);
};
const fire = () => fireEvent.keyDown(window, { key: ' ' });
/** What is heard after leaving `ms` into the shot. */
async function afterLeaving(ms: number) {
  await vi.advanceTimersByTimeAsync(ms);
  cleanup();
  heard.length = 0;
  await vi.advanceTimersByTimeAsync(15000);
  return heard;
}

test('a win counts as soon as its shot is fired, and is shown once it has landed', async () => {
  const d = level('leave-1', true);
  play(d);
  fire();
  expect([save.isDone(d), save.optimal(d.id)]).toEqual([true, true]);
  expect([heard.includes('win'), screen.queryByRole('dialog')]).toEqual([false, null]);
  await vi.advanceTimersByTimeAsync(15000);
  expect(heard).toContain('win');
  expect(screen.getByRole('dialog', { name: 'Level won' })).toBeTruthy();
});

test.each([0, 150, 500, 2000])('left %i ms after the winning shot: the win counts, and nothing more is heard', async (ms) => {
  const d = level(`leave-win-${ms}`, true);
  play(d);
  fire();
  expect(await afterLeaving(ms)).toEqual([]);
  expect(save.isDone(d)).toBe(true);
});

test.each([0, 150])('left %i ms after the last shot of a lost level: nothing more is heard', async (ms) => {
  play(level(`leave-lost-${ms}`, false));
  fire();
  expect(await afterLeaving(ms)).toEqual([]);
});

test.each(['zen', 'rush'] as const)('%s, left while a shot flies: nothing more is heard', async (mode) => {
  window.history.replaceState(null, '', `/bubbles/${mode}`);
  render(() => <Router><Route path="*" component={() => <Arcade mode={mode} />} /></Router>);
  fire();
  expect(await afterLeaving(50)).toEqual([]);
});
