import { expect, test } from 'vitest';
import { compile } from '../core/board.js';
import { start } from '../core/play.js';
import { hold } from './drag';

const B = compile({ rows: ['######', '#....1', '#.##.#', '#....#', '######'], blocks: ['......', '.A....', '......', '...B..', '......'], kinds: ['A1', 'B2h'], exits: [] });
const at = (x: number, y: number) => y * B.W + x;

test('a block follows the finger round a corner and is put down where it is', () => {
  const h = hold(B, start(B), 0)!;
  for (const [x, y] of [[1, 1.6], [1.1, 2.4], [1.2, 3.2], [2, 3]]) expect(h.to(x!, y!)).toBeNull();
  expect(h.place()).toBe(at(2, 3));
  expect(h.path()).toEqual([at(1, 1), at(1, 2), at(1, 3), at(2, 3)]);
  expect(h.drop()).toEqual([0, at(2, 3)]);
});

test('it does not go through a wall or another block, and leans only where there is room', () => {
  const h = hold(B, start(B), 0)!;
  h.to(2, 1.8); // a wall below
  expect(h.place()).toBe(at(2, 1));
  expect(h.at()[1]).toBeLessThan(1.1);
  h.to(2.4, 1);
  expect(h.at()).toEqual([2.4, 1]);
});

test('pushed into its exit it leaves at once; put back it has not moved', () => {
  const h = hold(B, start(B), 0)!;
  expect(h.to(4.4, 1)).toBeNull();
  expect(h.exits()).toHaveLength(1);
  expect(h.to(4.7, 1)).toEqual([0, at(4, 1), 1]);
  h.to(1, 1);
  expect(h.drop()).toBeNull();
});

test('with the keys it goes step by step, an arrow block along its axis only', () => {
  const h = hold(B, start(B), 1)!;
  expect([h.step(0), h.step(1), h.step(1)]).toEqual(['blocked', 'step', 'blocked']);
  const a = hold(B, start(B), 0)!;
  expect([a.step(1), a.step(1), a.step(1), a.step(1)]).toEqual(['step', 'step', 'step', [0, at(4, 1), 1]]);
});
