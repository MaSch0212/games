import { expect, test } from 'vitest';
import { compile } from '../core/board.js';
import { apply, start } from '../core/play.js';
import { findTip } from '../core/tips.js';
import type { Move } from '../core/types';
import { createStuckWatch } from './stuck';

// the exit at the left takes one block only, and only that one is wide enough for the large block
const B = compile({ rows: ['#######', 'A.....1', 'A.....#', '#######'], blocks: ['.......', '.AA.B..', '.AA....', '.......'], kinds: ['A1', 'B1'], exits: ['A1x1'] });
const at = (x: number, y: number) => y * B.W + x;

test('it tells when a level is lost, and how far back it was not', async () => {
  const said: boolean[] = [], watch = createStuckWatch(B, (s) => Promise.resolve(findTip(B, s)), (v) => said.push(v));
  const states = [start(B)], make = (m: Move) => { states.push(apply(B, states.at(-1)!, m)); watch.look([...states]); return new Promise((ok) => setTimeout(ok, 5)); };
  await make([0, at(3, 1)]);
  expect(said).toEqual([]);
  await make([1, at(1, 1), 3]); // the small one takes the only place
  expect(said).toEqual([true]);
  await make([0, at(2, 1)]);
  expect(watch.back()).toBe(2);
  watch.look(states.slice(0, 2));
  expect(said).toEqual([true, false]);
});
