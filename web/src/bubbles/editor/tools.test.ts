import { expect, test } from 'vitest';
import { COUNT_MAX, countdown, chameleon, TURN } from '../core/engine.js';
import { COLOURED, cycled, PLAIN, toolOf, toolValue } from './tools';

test('every kind places a bubble that is its own again, and the eraser none', () => {
  for (const x of [...COLOURED, ...PLAIN]) for (let c = 1; c <= 6; c++) expect(toolOf(toolValue(x, c))).toBe(x);
  expect([toolValue('erase', 3), toolOf(0)]).toEqual([0, null]);
});

test('the kinds of the first group take the chosen colour, the others look the same in any', () => {
  for (const x of COLOURED) expect([x, toolValue(x, 1) === toolValue(x, 2)]).toEqual([x, false]);
  for (const x of PLAIN) expect([x, toolValue(x, 1) === toolValue(x, 2)]).toEqual([x, true]);
});

test('tapping again turns a breaker, counts a countdown down and changes a chameleon\'s other colour', () => {
  expect(cycled(TURN)).toBe(TURN + 1);
  expect(cycled(TURN + 2)).toBe(TURN);
  expect(cycled(countdown(5))).toBe(countdown(4));
  expect(cycled(countdown(1))).toBe(countdown(COUNT_MAX));
  expect(cycled(chameleon(1, 2))).toBe(chameleon(1, 3));
  expect(cycled(chameleon(2, 1))).toBe(chameleon(2, 3));
  expect(cycled(chameleon(6, 5))).toBe(chameleon(6, 1));
  expect(cycled(1)).toBeNull();
});
