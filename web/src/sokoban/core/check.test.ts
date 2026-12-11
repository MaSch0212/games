import { expect, test } from 'vitest';
import { replay } from './analyze.js';
import { checkLevel } from './check.js';
import { parseLevel } from './engine.js';

test('a solvable level gets its best solution and a difficulty', () => {
  const rows = ['#######', '#@ $ .#', '#######'];
  const r = checkLevel(rows);
  expect(r).toMatchObject({ status: 'ok', par: 3, pushes: 2, tier: 1, label: 'Easy' });
  expect(replay(parseLevel(rows), r.path)).toBe(true);
});

test('unsolvable, incomplete and already solved levels are told apart', () => {
  expect(checkLevel(['#####', '#$  #', '# @.#', '#####']).status).toBe('unsolvable');
  expect(checkLevel(['#####', '#@$ #', '#####'])).toEqual({ status: 'invalid', errors: ['no targets'] });
  expect(checkLevel(['#####', '#@* #', '#####'])).toEqual({ status: 'invalid', errors: ['already solved'] });
});
