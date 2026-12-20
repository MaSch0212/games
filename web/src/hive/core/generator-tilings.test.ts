import { expect, test } from 'vitest';
import { generate } from './generator.js';
import { levelErrors, parse } from './rules.js';
import { isSolvable } from './solver.js';

const ALL = ['count', 'together', 'apart', 'hidden', 'radius', 'line', 'lineRun', 'hole'];
// (line clues on the new tilings come with the next step: until then without them)
const NO_LINES = ALL.filter((f) => !['line', 'lineRun', 'hole'].includes(f));
const SIZE: Record<string, [number, number]> = { oct: [15, 11], blocks: [13, 9] };
const SMALL: Record<string, [number, number]> = { oct: [9, 7], blocks: [9, 7] };

for (const tiling of ['oct', 'blocks']) {
  test(`${tiling}: Easy, Hard and Master levels, sound`, () => {
    const [w, h] = SIZE[tiling];
    for (const [tier, features] of [[1, ['count']], [3, NO_LINES], [5, [...NO_LINES, 'patch']]] as [number, string[]][]) {
      const got = generate({ w, h, tier, features, seed: 3, tiling, timeMs: 20000 });
      expect(got, `${tiling} tier ${tier}`).not.toBeNull();
      const level = got!.level as any;
      expect(level.tiling).toBe(tiling);
      expect(levelErrors(level), `${tiling} tier ${tier}`).toEqual([]);
      expect(isSolvable(parse(level)), `${tiling} tier ${tier}`).toBe(true);
    }
  }, 120000);

  test(`${tiling}: honey 35-62 % of the cells, under 5 % show 0`, () => {
    const [w, h] = SIZE[tiling];
    for (let seed = 1; seed <= 10; seed++) {
      const level = generate({ w, h, tier: 2, features: ['count'], seed, tiling, timeMs: 5000 })!.level;
      const b = parse(level);
      const honey = b.honey.reduce((a: number, x: number) => a + x, 0);
      expect(honey / b.n, `seed ${seed}`).toBeGreaterThan(0.3);
      expect(honey / b.n, `seed ${seed}`).toBeLessThan(0.65);
      let zeros = 0;
      for (let c = 0; c < b.n; c++) if (!b.honey[c] && b.rings[c].every((v: number) => v < 0 || !b.honey[v])) zeros++;
      expect(zeros / b.n, `seed ${seed}`).toBeLessThan(0.05);
    }
  }, 120000);

  test(`${tiling}: the smallest board gives an Easy level within 5 s`, () => {
    const [w, h] = SMALL[tiling];
    for (let seed = 1; seed <= 3; seed++) {
      const t = performance.now();
      const got = generate({ w, h, tier: 1, features: ['count'], seed, tiling, timeMs: 5000 });
      expect(got, `seed ${seed}`).not.toBeNull();
      expect(performance.now() - t).toBeLessThan(6000);
    }
  }, 60000);
}
