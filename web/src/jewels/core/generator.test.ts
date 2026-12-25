import { describe, expect, it, vi } from 'vitest';
import { isWon, loadLevel } from './engine.js';
import { FEATURES } from './generator.js';
import { firstLevel as first } from './generator-first';
import { replay } from './solver.js';

vi.setConfig({ testTimeout: 30_000 }); // sixty games are played for each level
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

describe('generated levels', () => {
  for (const feature of ['points', ...FEATURES]) {
    it(`with ${feature} can be won by their own solution`, () => {
      for (const tier of [1, 3, 5]) {
        const def = first(tier, feature === 'points' ? [] : [feature]), L = loadLevel(def), end: Any = replay(L, def.solution);
        expect(end && isWon(L, end)).toBe(true);
        expect(def.solution.length).toBeLessThanOrEqual(def.moves);
        expect(def.craft > 0).toBe(!def.goals.clear);
        expect(def.craft).toBeLessThanOrEqual(Math.max(2, Math.round(def.moves / 4)));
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
});
