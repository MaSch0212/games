import { expect, test } from 'vitest';
import { rate } from '../core/classify.js';
import { limitsFor } from '../core/generator.js';
import { levelErrors, linesClash, parse } from '../core/rules.js';
import { solve } from '../core/solver.js';
import pack from './pack.json';

test('the test pack: 50 levels of every tier on every tiling, each sound and solvable with what its tier may ask', () => {
  expect(pack).toHaveLength(50);
  expect(new Set(pack.map((l) => l.id)).size).toBe(50);
  for (const tier of [1, 2, 3, 4, 5]) expect(pack.filter((l) => l.tier === tier).length).toBeGreaterThanOrEqual(6);
  for (const tiling of ['oct', 'blocks']) expect(pack.filter((l: any) => l.tiling === tiling).length).toBeGreaterThanOrEqual(8);
  for (const l of pack as any[]) {
    expect(levelErrors(l), l.id).toEqual([]);
    const board = parse(l);
    // what its tier may ask solves it (the ladder up to the tier's grade; Easy and Medium without the honey left); a
    // Medium or Hard is not solved with the tier below's (Expert and Master may differ from the tier below by how many
    // of its steps they ask)
    expect(solve(board, limitsFor(l.tier)).solved, l.id).toBe(true);
    if (l.tier === 2 || l.tier === 3) expect(solve(board, limitsFor(l.tier - 1)).solved, l.id).toBe(false);
    const r = rate(board);
    expect(r.tier, l.id).toBe(l.tier);
    expect(r.beyond, l.id).toBe(false);
    expect(l.par).toBeGreaterThan(0);
    const at = (k: any) => [...(k.at ?? board.pos[k.cell]), k.dir] as [number, number, string];
    for (const [i, a] of board.lines.entries()) for (const b of board.lines.slice(i + 1)) expect(linesClash(at(a), at(b), board.geo)).toBe(false);
  }
});
