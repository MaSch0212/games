import { expect, test } from 'vitest';
import { parSeconds } from './par.js';
import { parse } from './rules.js';
import sample from './fixtures/sample.json';

test('par: a small Easy level takes a minute or two', () => {
  const p = parSeconds(parse(sample.easy));
  expect(p).toBeGreaterThanOrEqual(30);
  expect(p).toBeLessThanOrEqual(150);
  expect(p % 5).toBe(0);
});

test('par: a full-size Master takes a quarter of an hour or so', () => {
  const p = parSeconds(parse(sample.master));
  expect(p).toBeGreaterThanOrEqual(10 * 60);
  expect(p).toBeLessThanOrEqual(30 * 60);
});
