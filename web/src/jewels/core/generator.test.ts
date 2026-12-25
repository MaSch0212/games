import { describe, expect, it, vi } from 'vitest';
import { isWon, loadLevel, movesOf, play } from './engine.js';
import { FEATURES, generate, luck, PUZZLE_LUCK, winRate } from './generator.js';
import { makePuzzle } from './puzzles.js';
import { replay, solvePuzzle } from './solver.js';

vi.setConfig({ testTimeout: 30_000 }); // sixty games are played for each level
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
/** The first level the seeds from `from` on give. */
function first(tier: number, features: Any, from = 1): Any {
  for (let seed = from; seed < from + 40; seed++) { const l = generate({ tier, features, seed }); if (l) return l; }
  throw new Error(`no level: tier ${tier}, ${features}`);
}

describe('generated levels', () => {
  for (const feature of ['points', ...FEATURES]) {
    it(`with ${feature} can be won by their own solution`, () => {
      for (const tier of [1, 3, 5]) {
        const def = first(tier, feature === 'points' ? [] : [feature]), L = loadLevel(def), end: Any = replay(L, def.solution);
        expect(end && isWon(L, end)).toBe(true);
        expect(def.solution.length).toBeLessThanOrEqual(def.moves);
        expect(def.craft > 0).toBe(!def.goals.clear);
        expect(def.craft).toBeLessThanOrEqual(Math.max(2, Math.round(def.moves / 6)));
        expect(def.stars[1]).toBeLessThanOrEqual(def.stars[2]);
      }
    });
  }
  it('make what stands in the way matter: stones and chains are the goal, a fuse runs out before the moves do', () => {
    for (const tier of [1, 3]) {
      expect(first(tier, ['stone']).goals).toEqual({ stones: true });
      expect(first(tier, ['chain']).goals).toEqual({ chains: true });
      const def = first(tier, ['fuse']), fuses = [...def.rows.join('').matchAll(/\*([A-Z])/g)].map((m: Any) => m[1].charCodeAt(0) - 64);
      expect(Math.min(...fuses)).toBeLessThan(def.moves);
    }
  });
  it('are the same from the same seed', () => {
    expect(first(2, ['frost'])).toEqual(first(2, ['frost']));
  });
  it('are won by nearly every casual player, also the hardest', () => {
    const rate = (tier: number, feature: string) => [1, 200, 400].reduce((n, s) => n + winRate(first(tier, [feature], s), 40), 0) / 3;
    for (const feature of ['collect', 'frost', 'keys', 'lantern', 'fuse']) for (const tier of [1, 5]) expect(rate(tier, feature), `${feature}, tier ${tier}`).toBeGreaterThan(0.75);
  });
});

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
