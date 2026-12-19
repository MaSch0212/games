import { expect, test } from 'vitest';
import { DIRS, LINE_DIRS, MAX_H, MAX_W, lineFrom, ring, step, within2 } from './grid.js';

test('limits and directions', () => {
  expect([MAX_W, MAX_H]).toEqual([33, 17]);
  expect(DIRS).toEqual(['n', 'ne', 'se', 's', 'sw', 'nw']);
  expect(LINE_DIRS).toEqual(['s', 'se', 'sw']);
});

test('step follows odd-q columns (odd columns half a cell lower)', () => {
  expect(step(5, 5, 2, 2, 'ne')).toEqual([3, 1]);
  expect(step(5, 5, 2, 2, 'se')).toEqual([3, 2]);
  expect(step(5, 5, 1, 2, 'ne')).toEqual([2, 2]);
  expect(step(5, 5, 1, 2, 'se')).toEqual([2, 3]);
  expect(step(5, 5, 1, 2, 'nw')).toEqual([0, 2]);
  expect(step(5, 5, 1, 2, 'sw')).toEqual([0, 3]);
  expect(step(5, 5, 0, 0, 'n')).toBeNull();
  expect(step(5, 5, 4, 4, 'se')).toBeNull();
});

test('a step and its opposite come back', () => {
  for (let x = 0; x < 6; x++) for (let y = 0; y < 6; y++) for (let d = 0; d < 6; d++) {
    const p = step(6, 6, x, y, DIRS[d]);
    if (p) expect(step(6, 6, p[0], p[1], DIRS[(d + 3) % 6])).toEqual([x, y]);
  }
});

test('ring lists six positions in order, null off the board', () => {
  expect(ring(5, 5, 2, 2).filter(Boolean)).toHaveLength(6);
  const r = ring(5, 5, 0, 0);
  expect(r[0]).toBeNull();
  expect(r[5]).toBeNull();
  expect(r[3]).toEqual([0, 1]);
});

test('within2 holds the 18 positions at distance 1 or 2', () => {
  expect(within2(9, 9, 4, 4)).toHaveLength(18);
  expect(within2(9, 9, 3, 4)).toHaveLength(18);
  const corner = within2(9, 9, 0, 0);
  expect(corner.length).toBeLessThan(18);
  for (const [x, y] of corner) expect(x >= 0 && y >= 0 && x < 9 && y < 9).toBe(true);
  expect(within2(9, 9, 4, 4)).not.toContainEqual([4, 4]);
});

test('lineFrom runs from the cell to the board end', () => {
  expect(lineFrom(5, 5, 1, 0, 's')).toEqual([[1, 0], [1, 1], [1, 2], [1, 3], [1, 4]]);
  expect(lineFrom(5, 5, 0, 0, 'se')).toEqual([[0, 0], [1, 0], [2, 1], [3, 1], [4, 2]]);
  expect(lineFrom(5, 5, 4, 0, 'sw')).toEqual([[4, 0], [3, 0], [2, 1], [1, 1], [0, 2]]);
});
