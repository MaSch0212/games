import { expect, test } from 'vitest';
import { COUNT_MAX, countdown, chameleon, TURN } from '../core/engine.js';
import { cycled, TOOLS, toolOf, toolValue } from './tools';

test('every tool places a bubble that is its own again', () => {
  for (const x of TOOLS) for (let c = 1; c <= 6; c++) expect(toolOf(toolValue(x.id, c))).toBe(x.id === 'erase' ? null : x.id);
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
