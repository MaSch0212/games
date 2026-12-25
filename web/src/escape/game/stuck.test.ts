import { expect, test, vi } from 'vitest';
import { compile } from '../core/board.js';
import { apply, start } from '../core/play.js';
import { findTip } from '../core/tips.js';
import type { Move } from '../core/types';
import { createStuckWatch } from './stuck';

// the exit at the left takes one block only, and only that one is wide enough for the large block
const B = compile({ rows: ['#######', 'A.....1', 'A.....#', '#######'], blocks: ['.......', '.AA.B..', '.AA....', '.......'], kinds: ['A1', 'B1'], exits: ['A1x1'] });
const at = (x: number, y: number) => y * B.W + x;

test('it tells when a level is lost, and how far back it was not', async () => {
  const said: [boolean, number][] = [], watch = createStuckWatch(B, (s) => Promise.resolve(findTip(B, s)), (v, back) => said.push([v, back]));
  const states = [start(B)], make = (m: Move) => { states.push(apply(B, states.at(-1)!, m)); watch.look([...states]); return new Promise((ok) => setTimeout(ok, 5)); };
  await make([0, at(3, 1)]);
  expect(said).toEqual([[false, 0]]);
  await make([1, at(1, 1), 3]); // the small one takes the only place
  expect(said.at(-1)).toEqual([true, 1]);
  await make([0, at(2, 1)]);
  expect(said.at(-1)).toEqual([true, 2]);
  watch.look(states.slice(0, 2));
  expect(said.at(-1)).toEqual([false, 0]);
});

test('a lost level opened again finds its way back, and tells each step of it', async () => {
  const said: [boolean, number][] = [], states = [start(B)];
  for (const m of [[0, at(3, 1)], [1, at(1, 1), 3], [0, at(2, 1)]] as Move[]) states.push(apply(B, states.at(-1)!, m));
  createStuckWatch(B, (s) => Promise.resolve(findTip(B, s)), (v, back) => said.push([v, back])).look(states);
  await new Promise((ok) => setTimeout(ok, 20));
  expect(said).toEqual([[false, 0], [true, 1], [true, 2]]);
});

test('a burnt level is lost without a search, and the watch goes back past it', async () => {
  const F = compile({ rows: ['######', '#....1', '######'], blocks: ['......', '.A.B..', '......'], kinds: ['A1', 'B1f2'], exits: [] }), W = F.W;
  const ask = vi.fn((s) => Promise.resolve(findTip(F, s))), told = vi.fn(), watch = createStuckWatch(F, ask, told);
  const states = [start(F)];
  for (const p of [W + 2, W + 1]) { states.push(apply(F, states.at(-1)!, [0, p])); watch.look([...states]); await new Promise((ok) => setTimeout(ok, 5)); }
  expect(ask.mock.calls.every(([s]) => s !== states[2])).toBe(true);
  expect(told).toHaveBeenLastCalledWith(true, 1);
});
