import { expect, test } from 'vitest';
import { replay } from './analyze.js';
import { checkLevel } from './check.js';
import { parseLevel, step } from './engine.js';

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

test('a box cannot be pushed onto a belt against its direction', () => {
  // the user's case: the box is pushed down onto a belt that runs up
  const L = parseLevel(['#####', '# @ #', '# $ #', '# n #', '# . #', '#####']);
  expect(step(L, L.start, 1)).toBeNull();
  // along it or across it is fine
  const along = parseLevel(['#####', '# @ #', '# $ #', '# s #', '# . #', '#####']);
  expect(step(along, along.start, 1)).not.toBeNull();
  // and the solver agrees: the only way to the target is against the belt
  expect(checkLevel(['######', '#@$w.#', '######']).status).toBe('unsolvable');
  expect(checkLevel(['######', '#@$e.#', '######']).status).toBe('ok');
});
