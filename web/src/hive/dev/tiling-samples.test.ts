import { expect, test } from 'vitest';
import { rate } from '../core/classify.js';
import { levelErrors, parse } from '../core/rules.js';
import { isSolvable } from '../core/solver.js';
import samples from './tiling-samples.json';

test('six sample levels to try: Easy, Medium and Hard of octagons and of blocks, sound and solvable by logic', () => {
  expect(samples).toHaveLength(6);
  for (const tiling of ['oct', 'blocks']) {
    const mine = samples.filter((l) => l.tiling === tiling);
    expect(mine.map((l) => l.tier)).toEqual([1, 2, 3]);
    for (const l of mine) {
      expect(levelErrors(l)).toEqual([]);
      const board = parse(l);
      expect(isSolvable(board)).toBe(true);
      expect(Math.max(1, rate(board).tier)).toBe(l.tier);
      expect(l.par).toBeGreaterThan(0);
    }
  }
});
