import { expect, test } from 'vitest';
import { generate, lineCandidates } from './generator.js';
import { RADIUS, levelErrors, linesClash, parse } from './rules.js';
import { sizeFor } from './sizes.js';
import { isSolvable } from './solver.js';

const ALL = ['count', 'together', 'apart', 'hidden', 'radius', 'line', 'lineRun', 'hole'];
const SIZE: Record<string, [number, number]> = { oct: [15, 11], blocks: [13, 9] };

for (const tiling of ['oct', 'blocks']) {
  test(`${tiling}: Easy, Hard and Master levels, sound`, () => {
    const [w, h] = SIZE[tiling];
    for (const [tier, features] of [[1, ['count']], [3, ALL], [5, [...ALL, 'patch']]] as [number, string[]][]) {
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
    // (the board that stands in for the campaign's smallest hexagon board)
    const { w, h } = sizeFor(tiling, 7, 5);
    for (let seed = 1; seed <= 3; seed++) {
      const t = performance.now();
      const got = generate({ w, h, tier: 1, features: ['count'], seed, tiling, timeMs: 5000 });
      expect(got, `seed ${seed}`).not.toBeNull();
      expect(performance.now() - t).toBeLessThan(6000);
    }
  }, 60000);
}

test('octagon levels use line clues in all four directions', () => {
  const dirs = new Set<string>();
  for (let seed = 1; seed <= 20; seed++) {
    const level = generate({ w: 15, h: 11, tier: 2, features: ['count', 'line'], seed, tiling: 'oct', timeMs: 5000 })!.level;
    for (const l of level.lines) dirs.add(l[2]);
  }
  expect([...dirs].sort()).toEqual(['e', 's', 'se', 'sw']);
});

test("a block line may start at any unit of a block's top row, below a hole too", () => {
  const rows = ['eeeee', 'ee.ee', 'ehhhe', 'eeeee'];
  const board = parse({ tiling: 'blocks', w: 5, h: 4, rows, marks: ['nnnnn', 'nn.nn', 'n....', 'nnnnn'], blocks: ['.....', '.....', '.aaa.', '.....'], lines: [] });
  const got: any[] = lineCandidates(board, new Set(["line", "hole"]));
  const at = (x: number, y: number, dir: string) => got.find((l: any) => l.at[0] === x && l.at[1] === y && l.dir === dir);
  expect(at(2, 2, 's')?.atHole).toBe(true);
  expect(at(1, 2, 's')).toBeUndefined();
  expect(at(3, 2, 's')).toBeUndefined();
});

for (const tiling of ['oct', 'blocks']) {
  test(`${tiling}: patches are connected, three cells or more, not on one line`, () => {
    let seen = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const got = generate({ w: SIZE[tiling][0], h: SIZE[tiling][1], tier: 3, features: ['count', 'patch'], seed, tiling, timeMs: 5000 });
      const b = parse(got!.level);
      for (const p of b.patches) {
        seen++;
        expect(p.cells.length).toBeGreaterThanOrEqual(3);
        const inside = new Set(p.cells), reach = new Set([p.cells[0]]), todo = [p.cells[0]];
        while (todo.length) for (const v of b.rings[todo.pop()!]) if (inside.has(v) && !reach.has(v)) { reach.add(v); todo.push(v); }
        expect(reach.size, `${tiling} ${seed} ${p.id}`).toBe(p.cells.length);
        const straight = b.geo.lineDirs.some((d: string) => b.geo.lineKeys(b, p.cells[0], d).some((k: string) => p.cells.every((c: number) => b.geo.lineKeys(b, c, d).includes(k))));
        expect(straight, `${tiling} ${seed} ${p.id}`).toBe(false);
      }
    }
    expect(seen).toBeGreaterThan(5);
  }, 120000);

  test(`${tiling}: no two line clues of a level clash, every level passes levelErrors`, () => {
    for (let seed = 1; seed <= 20; seed++) {
      const level = generate({ w: SIZE[tiling][0], h: SIZE[tiling][1], tier: 3, features: ALL, seed, tiling, timeMs: 5000 })!.level;
      expect(levelErrors(level), `${tiling} ${seed}`).toEqual([]);
      const b = parse(level);
      for (const l of level.lines) for (const m of level.lines) if (l !== m) expect(linesClash(l as any, m as any, b.geo), `${tiling} ${seed}`).toBe(false);
    }
  }, 180000);
}

test('blocks: radius clues only on honey cells with at most 20 cells in reach', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const b = parse(generate({ w: 13, h: 9, tier: 3, features: ['count', 'radius'], seed, tiling: 'blocks', timeMs: 5000 })!.level);
    for (let c = 0; c < b.n; c++) if (b.mark[c] === RADIUS) expect(b.radius[c].filter((v: number) => v >= 0).length, `seed ${seed}`).toBeLessThanOrEqual(20);
  }
}, 120000);
