import { describe, expect, it, vi } from 'vitest';
import { isWon, loadLevel, movesOf, play } from './engine.js';
import { luck, PUZZLE_LUCK } from './generator.js';
import { firstLevel as first } from './generator-first';
import { makePuzzle } from './puzzles.js';
import { replay, solvePuzzle } from './solver.js';

vi.setConfig({ testTimeout: 30_000 });
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

describe('puzzles', () => {
  it('are not solved by any swaps at all', () => {
    for (const tier of [1, 3, 5]) for (const from of [1, 100]) expect(luck(first(tier, ['puzzle'], from), 200)).toBeLessThan(PUZZLE_LUCK[tier - 1]! + 0.1);
  });
  it('take exactly their number of swaps', () => {
    for (let par = 2; par <= 5; par++) {
      let p: Any = null;
      for (let seed = 1; !p && seed < 40; seed++) p = makePuzzle({ par, seed });
      const L = loadLevel(p);
      expect(isWon(L, replay(L, p.solution) as Any)).toBe(true);
      expect(solvePuzzle(L, par - 1)).toBeNull();
      expect(first(par - 1, ['puzzle']).stars).toEqual([1, 1, 1]);
    }
  });
  it('start with a move and no line of their own', () => {
    let p: Any = null;
    for (let seed = 1; !p && seed < 40; seed++) p = makePuzzle({ par: 3, seed });
    const L = loadLevel(p), st = replay(L, []) as Any;
    for (const move of movesOf(L, st)) expect((play(L, st, move) as Any).state.moves).toBe(1);
    expect(movesOf(L, st).length).toBeGreaterThan(0);
  });
});
