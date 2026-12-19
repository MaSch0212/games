import { expect, test } from 'vitest';
import { cappedLeft, guess, honeyLeft, isWon, newPlay, stepOf } from './game.js';
import { parse } from './rules.js';

const level = { w: 3, h: 1, rows: ['hEe'], marks: ['.nn'], lines: [] };

test('a right guess opens the cell, a wrong one counts and leaves it capped', () => {
  const b = parse(level), p = newPlay(b);
  expect(cappedLeft(b, p)).toBe(2);
  expect(honeyLeft(b, p)).toBe(1);
  expect(guess(b, p, 0, false)).toBe('mistake');
  expect(guess(b, p, 0, false)).toBe('mistake');
  expect(p.mistakes).toBe(2);
  expect(p.open[0]).toBe(0);
  expect(guess(b, p, 0, true)).toBe('open');
  expect(honeyLeft(b, p)).toBe(0);
  expect(guess(b, p, 0, false)).toBe('none'); // already open
  expect(guess(b, p, 1, true)).toBe('none');
});

test('won once every cell is open', () => {
  const b = parse(level), p = newPlay(b);
  guess(b, p, 0, true);
  expect(isWon(b, p)).toBe(false);
  guess(b, p, 2, false);
  expect(isWon(b, p)).toBe(true);
});

test('stepOf: the solver step deciding each capped cell, -1 for open ones', () => {
  const b = parse({ w: 3, h: 1, rows: ['hEE'], marks: ['.nn'], lines: [] }), s = stepOf(b);
  expect(Array.from(s)).toEqual([0, -1, -1]);
});
