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

test('let go while it leans into its exit it leaves too; right in front of it, it stays', () => {
  const dropped = (x: number, y: number) => { const h = hold(B, start(B), 0)!; expect(h.to(x, y)).toBeNull(); return h.drop(); };
  expect(dropped(4.3, 1)).toEqual([0, at(4, 1), 1]);
  expect(dropped(4.1, 1)).toEqual([0, at(4, 1)]); // a finger not quite still
  expect(dropped(3.8, 1)).toEqual([0, at(4, 1)]);
  expect(dropped(4, 1.3)).toEqual([0, at(4, 1)]); // leaning elsewhere
  const C = compile({ rows: ['####', '#..1', '####'], blocks: ['....', '.A..', '....'], kinds: ['A2'], exits: [] }), h = hold(C, start(C), 0)!;
  h.to(2.4, 1);
  expect(h.drop()).toEqual([0, C.W + 2]); // an exit of another colour
});

test('with the keys it goes step by step, an arrow block along its axis only', () => {
  const h = hold(B, start(B), 1)!;
  expect([h.step(0), h.step(1), h.step(1)]).toEqual(['blocked', 'step', 'blocked']);
  const a = hold(B, start(B), 0)!;
  expect([a.step(1), a.step(1), a.step(1), a.step(1)]).toEqual(['step', 'step', 'step', [0, at(4, 1), 1]]);
});

test('pushed into an exit that does not take it, it says so once a push', () => {
  const C = compile({ rows: ['######', '1....2', '#....#', '####A#'], blocks: ['......', '..A...', '......', '......'], kinds: ['A1'], exits: ['A1c'] });
  const h = hold(C, start(C), 0)!, said = (x: number, y: number) => { h.to(x, y); return h.knocks(); };
  expect(said(4, 1)).toBe(false); // beside the exit of another colour
  expect([said(4.6, 1), said(4.8, 1), said(4.4, 1)]).toEqual([true, false, false]);
  expect([said(4.1, 1), said(4.7, 1)]).toEqual([false, true]); // pulled back and pushed again
  expect([said(3, 2), said(3, 2.4)]).toEqual([false, false]);
  expect([said(4, 2), said(4, 2.7)]).toEqual([false, true]); // its own colour, but the shutter is down
  expect([said(3, 1), said(3, 0.2)]).toEqual([false, false]); // a plain wall
  expect([h.atExit(0), h.atExit(1)]).toEqual([false, false]);
});
