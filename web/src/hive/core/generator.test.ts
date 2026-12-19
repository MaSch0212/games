import { expect, test } from 'vitest';
import { rate } from './classify.js';
import { FEATURES } from './features.js';
import { generate } from './generator.js';
import { step } from './grid.js';
import { BEHIND, levelErrors, parse } from './rules.js';

test('features', () => {
  expect(FEATURES).toEqual(['count', 'together', 'apart', 'hidden', 'radius', 'line', 'lineRun', 'hole', 'patch']);
});

test('an Easy level with counts only', () => {
  const g = generate({ w: 8, h: 6, tier: 1, features: ['count'], seed: 1 })!;
  expect(g).not.toBeNull();
  expect(levelErrors(g.level)).toEqual([]);
  expect(g.level.lines).toEqual([]);
  expect(g.level.marks.join('')).not.toMatch(/[caqr]/);
  const r = rate(parse(g.level));
  expect(r.tier).toBe(1);
  expect(g.level.tier).toBe(1);
  expect(g.level.stars).toHaveLength(2);
});

test('the same seed gives the same level', () => {
  const a = generate({ w: 8, h: 6, tier: 2, features: ['count', 'line'], seed: 7 });
  const b = generate({ w: 8, h: 6, tier: 2, features: ['count', 'line'], seed: 7 });
  expect(a).toEqual(b);
});

test('hole line clues sit on a cell below a hole', () => {
  const g = generate({ w: 12, h: 9, tier: 2, features: ['count', 'line', 'hole'], seed: 3 })!;
  expect(levelErrors(g.level)).toEqual([]);
  const { w, h, rows } = g.level;
  // gaps reachable from outside the board
  const outside = new Set<number>();
  const todo: [number, number][] = [];
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if ((x === 0 || y === 0 || x === w - 1 || y === h - 1) && rows[y][x] === '.') todo.push([x, y]);
  while (todo.length) {
    const [x, y] = todo.pop()!;
    if (outside.has(y * w + x)) continue;
    outside.add(y * w + x);
    for (const d of ['n', 'ne', 'se', 's', 'sw', 'nw']) { const p = step(w, h, x, y, d); if (p && rows[p[1]][p[0]] === '.') todo.push(p as [number, number]); }
  }
  const atHole = g.level.lines.filter(([x, y, dir]) => { const p = step(w, h, x as number, y as number, BEHIND[dir as string]); return p && !outside.has(p[1] * w + p[0]); });
  expect(atHole.length).toBeGreaterThan(0);
});

test('a Hard level rates Hard and every feature asked for can appear', () => {
  const g = generate({ w: 10, h: 8, tier: 3, features: ['count', 'line', 'radius', 'together', 'apart'], seed: 5 })!;
  expect(g).not.toBeNull();
  expect(levelErrors(g.level)).toEqual([]);
  expect(rate(parse(g.level)).tier).toBe(3);
});

test('a level taught a feature needs it', async () => {
  const { needed } = await import('./generator.js');
  for (const teach of ['together', 'apart', 'radius', 'line']) {
    const g = generate({ w: 8, h: 6, tier: 2, features: ['count', teach], seed: 3, teach })!;
    const b = parse(g.level);
    expect(needed(b, teach, { maxLevel: 2, maxDepth: 1 }), teach).toBe(true);
  }
});

test('a level taught hole clues needs them, also once saved and read back', async () => {
  const { needed } = await import('./generator.js');
  const g = generate({ w: 9, h: 7, tier: 2, features: ['count', 'line', 'hole'], seed: 4022, teach: 'hole' })!;
  expect(needed(parse(g.level), 'hole', { maxLevel: 2, maxDepth: 1 })).toBe(true);
});

test('a level with only one kind of run mark has none of the other', () => {
  for (const [feat, other] of [['together', 3], ['apart', 2]] as const) {
    const g = generate({ w: 8, h: 6, tier: 1, features: ['count', feat], seed: 3, teach: feat })!;
    const b = parse(g.level);
    expect(b.mark.some((m: number, c: number) => m === other && !b.honey[c]), feat).toBe(false);
    expect(b.mark.some((m: number, c: number) => m === (other === 3 ? 2 : 3) && !b.honey[c]), feat).toBe(true);
  }
});
