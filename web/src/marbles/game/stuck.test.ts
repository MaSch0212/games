import { expect, test, vi } from 'vitest';
import { compile } from '../core/board.js';
import { apply, start } from '../core/play.js';
import { findTip } from '../core/tips.js';
import type { State } from '../core/types';
import { createStuckWatch } from './stuck';

// blue first leaves nine on a belt for nine; then red must come, but yellow is in its way
const B = compile({ rows: ['1#', '32'], parts: [], covers: [], lanes: ['111222333'], room: 4 });
const ways = (taps: number[]) => { const all: State[] = [start(B)]; for (const b of taps) all.push(apply(B, all.at(-1)!, b)); return all; };
const soon = () => new Promise((ok) => setTimeout(ok, 20));

test('it tells when a level is lost, and how far back it was not', async () => {
  const said: [boolean, number][] = [], watch = createStuckWatch(B, (s) => Promise.resolve(findTip(B, s)), (v, back) => said.push([v, back]));
  const states = ways([2]);
  watch.look(states);
  await soon();
  expect(said.at(-1)).toEqual([true, 1]);
  watch.look(states.slice(0, 1));
  expect(said.at(-1)).toEqual([false, 0]);
});

test('a belt that ran over is lost without a search', async () => {
  const states = ways([2, 1]), ask = vi.fn((s: State) => Promise.resolve(findTip(B, s))), told = vi.fn(), watch = createStuckWatch(B, ask, told);
  watch.look(states);
  await soon();
  expect(ask.mock.calls.every(([s]) => s !== states[2])).toBe(true);
  expect(told).toHaveBeenLastCalledWith(true, 2);
});
