import { expect, test } from 'vitest';
import { parseLevel, step } from './engine.js';

const UP = 0, DOWN = 1, LEFT = 2, RIGHT = 3, PULL = 4;

// Plays `moves` from the level's start: the index of the first move refused, or -1 when all are made.
function refusedAt(rows: string[], moves: number[]) {
  const L = parseLevel(rows);
  let S = L.start;
  for (const [i, d] of moves.entries()) {
    const r = step(L, S, d);
    if (!r) return i;
    S = r.state;
  }
  return -1;
}

test('one-way gates: in at the back and out at the front only, for the player', () => {
  expect(refusedAt(['#####', '#@> #', '#####'], [RIGHT, RIGHT])).toBe(-1);
  expect(refusedAt(['#####', '#@> #', '#####'], [RIGHT, LEFT])).toBe(1); // back out
  expect(refusedAt(['#####', '# <@#', '#####'], [LEFT, RIGHT])).toBe(1); // back out, the other way round
  expect(refusedAt(['#####', '# >@#', '#####'], [LEFT])).toBe(0); // in at the front
  expect(refusedAt(['#####', '#   #', '# > #', '# @ #', '#####'], [UP])).toBe(0); // in from the side
  expect(refusedAt(['#####', '#   #', '#@> #', '#   #', '#####'], [RIGHT, UP])).toBe(1); // out at the side
});

test('one-way gates: boxes are pushed through only along the arrow', () => {
  expect(refusedAt(['#######', '#@$>  #', '#######'], [RIGHT, RIGHT])).toBe(-1);
  expect(refusedAt(['#######', '#  >$@#', '#######'], [LEFT])).toBe(0); // in at the front
});

test('one-way gates: a pulled box does not leave a gate backwards or sideways', () => {
  // the box is pushed onto a right gate, then pulled back out the way it came
  expect(refusedAt(['########', '#m@$>  #', '########'], [LEFT, RIGHT, RIGHT])).toBe(-1);
  expect(refusedAt(['########', '#m@$>  #', '########'], [LEFT, RIGHT, RIGHT, LEFT + PULL])).toBe(3);
  // the box is pushed onto an up gate, then pulled out to the right
  const side = ['#######', '#     #', '#  ^  #', '#  $ m#', '#  @  #', '#######'];
  expect(refusedAt(side, [UP, RIGHT, RIGHT, LEFT, UP])).toBe(-1);
  expect(refusedAt(side, [UP, RIGHT, RIGHT, LEFT, UP, RIGHT + PULL])).toBe(5);
  // pulled out at the front, along the arrow, is fine
  const front = ['########', '#      #', '#m@$>  #', '#      #', '########'];
  expect(refusedAt(front, [LEFT, RIGHT, RIGHT, UP, RIGHT, RIGHT, DOWN, RIGHT + PULL])).toBe(-1);
});
