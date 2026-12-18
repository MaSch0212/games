import { expect, test } from 'vitest';
import { initialState, KEY, loadLevel, LOCK } from './engine.js';
import { canStillWin, shotsNeeded } from './stuck.js';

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

test('proves a loss at many shots left when the ceiling holds more colours than shots', () => {
  // six colours in the ceiling, five shots left: a plain shot pops one colour, and the ceiling never falls
  const L = level(['123456...'], 5);
  expect(shotsNeeded(L, initialState(L))).toBe(6);
  expect(canStillWin(L, initialState(L))).toBe('lost');
  const M = level(['123456...'], 6);
  expect(canStillWin(M, initialState(M))).not.toBe('lost');
});

test('a lock whose key is gone never opens', () => {
  const L = level([String.fromCharCode(LOCK + 2 + 160) + '1.......'], 20);
  expect(canStillWin(L, initialState(L))).toBe('lost');
  const K = level([String.fromCharCode(LOCK + 2 + 160) + '1' + String.fromCharCode(KEY + 2 + 160) + '......'], 20);
  expect(canStillWin(K, initialState(K))).not.toBe('lost');
});

test('proves nothing where one shot pops more than one colour, or a power-up can be had', () => {
  expect(shotsNeeded(level(['123456B..'], 3), initialState(level(['123456B..'], 3)))).toBe(1); // a blast
  const P = loadLevel({ cols: 9, rows: ['123456...'], seed: 1, shots: 5, stars: [10, 20, 30], powers: true });
  expect(canStillWin(P, { ...initialState(P), charges: 1 })).not.toBe('lost');
});
