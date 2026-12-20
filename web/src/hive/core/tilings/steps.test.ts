import { expect, test } from 'vitest';
import { parse } from '../rules.js';
import { step } from '../grid.js';

const full = (tiling: string | undefined, w: number, h: number, extra: any = {}) => {
  const rows = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (tiling === 'oct' && (x & 1) !== (y & 1) ? '.' : 'e')).join(''));
  return parse({ ...(tiling ? { tiling } : {}), w, h, rows, marks: rows.map((r) => r.replace(/e/g, 'n')), lines: [], ...extra });
};
const cellAt = (b: any, x: number, y: number) => b.idx[y * b.w + x];

test('hex cellSteps is the hex distance of the positions', () => {
  const b = full(undefined, 7, 5);
  const hexDist = (w: number, i: number, j: number) => {
    const q1 = i % w, r1 = Math.floor(i / w) - ((q1 - (q1 & 1)) >> 1), q2 = j % w, r2 = Math.floor(j / w) - ((q2 - (q2 & 1)) >> 1);
    return Math.max(Math.abs(q1 - q2), Math.abs(r1 - r2), Math.abs(q1 + r1 - q2 - r2));
  };
  for (let a = 0; a < b.n; a++) for (let c = 0; c < b.n; c++) {
    const [x1, y1] = b.pos[a], [x2, y2] = b.pos[c];
    expect(b.geo.cellSteps(b, a, c)).toBe(hexDist(7, y1 * 7 + x1, y2 * 7 + x2));
  }
});

test('octagon cellSteps: fewest neighbour steps over the lattice', () => {
  const b = full('oct', 9, 9), d = (p: number[], q: number[]) => b.geo.cellSteps(b, cellAt(b, p[0], p[1]), cellAt(b, q[0], q[1]));
  expect(d([0, 0], [2, 0])).toBe(1);
  expect(d([0, 0], [1, 1])).toBe(1);
  expect(d([0, 0], [2, 2])).toBe(2);
  expect(d([1, 1], [3, 1])).toBe(2);
  expect(d([0, 0], [4, 0])).toBe(2);
  expect(d([0, 0], [4, 2])).toBe(3);
  expect(d([0, 0], [0, 0])).toBe(0);
});

test('blocks cellSteps: the distance between rectangles of units, 1 when they touch', () => {
  const b = full('blocks', 5, 4, { blocks: ['aa...', 'aa...', '.....', '.....'] });
  const a = cellAt(b, 0, 0), d = (x: number, y: number) => b.geo.cellSteps(b, a, cellAt(b, x, y));
  expect(d(2, 1)).toBe(1);
  expect(d(3, 0)).toBe(2);
  expect(d(2, 2)).toBe(1);
  expect(d(0, 3)).toBe(2);
});

test('next walks one line step', () => {
  const h = full(undefined, 7, 5);
  expect(h.geo.next(2, 2, 'se')).toEqual(step(7, 5, 2, 2, 'se'));
  expect(h.geo.next(2, 4, 's')).toBeNull();
  const o = full('oct', 9, 9);
  expect(o.geo.next(0, 0, 'se')).toEqual([1, 1]);
  expect(o.geo.next(0, 0, 's')).toEqual([0, 2]);
  expect(o.geo.next(8, 0, 'e')).toBeNull();
  const k = full('blocks', 5, 4);
  expect(k.geo.next(0, 0, 'e')).toEqual([1, 0]);
  expect(k.geo.next(0, 3, 's')).toBeNull();
});

test('lineKeys: cells sharing a key lie on one line', () => {
  const k = full('blocks', 5, 4, { blocks: ['.aa..', '.....', '.....', '.....'] });
  const a = cellAt(k, 1, 0);
  expect(k.geo.lineKeys(k, a, 's')).toHaveLength(2);
  expect(k.geo.lineKeys(k, a, 'e')).toHaveLength(1);
  expect(k.geo.lineKeys(k, a, 's')).toContain(k.geo.lineKeys(k, cellAt(k, 2, 3), 's')[0]);
  const h = full(undefined, 7, 5);
  expect(h.geo.lineKeys(h, cellAt(h, 3, 0), 's')).toEqual(h.geo.lineKeys(h, cellAt(h, 3, 4), 's'));
  expect(h.geo.lineKeys(h, cellAt(h, 3, 0), 's')).not.toEqual(h.geo.lineKeys(h, cellAt(h, 4, 0), 's'));
  const o = full('oct', 9, 9);
  expect(o.geo.lineKeys(o, cellAt(o, 0, 0), 'se')).toEqual(o.geo.lineKeys(o, cellAt(o, 3, 3), 'se'));
  expect(o.geo.lineKeys(o, cellAt(o, 0, 0), 'sw')).not.toEqual(o.geo.lineKeys(o, cellAt(o, 3, 3), 'sw'));
});
