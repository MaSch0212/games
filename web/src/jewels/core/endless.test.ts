import { expect, test } from 'vitest';
import { CUSTOM, generateLevel } from './endless.js';
import { initialState, isWon, loadLevel } from './engine.js';
import { replay } from './solver.js';

const made = (o: object) => { let t = 0; return generateLevel({ target: 1, allow: undefined, pick: undefined, seed0: 7, now: () => (t += 1), ...o }); };

test.each([1, 2, 3, 4, 5])('a level of difficulty %i can be won with its solution, and is the same for the same seed', (target) => {
  const l = made({ target })!, L = loadLevel(l);
  expect(l.tier).toBe(target);
  expect(isWon(L, replay(L, l.solution)!)).toBe(true);
  expect(isWon(L, initialState(L))).toBe(false);
  expect(made({ target })).toEqual(l);
});
test.each(CUSTOM)('"%s" picked alone gives a level with it and nothing else', (id) => { expect(made({ target: 2, pick: [id] })!.features).toEqual([id]); });
