import { expect, test } from 'vitest';
import { initialState, loadLevel } from './engine.js';
import { canStillWin } from './stuck.js';

const level = (rows: string[], shots: number) => loadLevel({ cols: 9, rows, seed: 1, shots, stars: [10, 20, 30] });

test('proves a level lost when no shots left can clear it', () => {
  // three colours apart, one shot left: no single shot clears the board
  const L = level(['1.2.3....'], 1);
  expect(canStillWin(L, initialState(L))).toBe('lost');
});

test('finds a win in the shots left, also with a swap', () => {
  const L = level(['11.......'], 1);
  expect(canStillWin(L, { ...initialState(L), cur: 2, next: 1 })).toBe('won');
});

test('does not answer with many shots left', () => {
  const L = level(['1.2.3....'], 10);
  expect(canStillWin(L, initialState(L))).toBe('unknown');
});
