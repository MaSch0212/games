import { expect, test } from 'vitest';
import { hasHole } from '../check.js';
import { isTogether, levelErrors, linesClash, parse } from '../rules.js';

// 3 × 3 octagons (doubled coordinates: octagons at even x and y, squares at odd x and y), the middle octagon a gap
const level = { tiling: 'oct', w: 5, h: 5, rows: ['e.e.e', '.e.e.', 'e...e', '.e.e.', 'e.e.e'], marks: ['n.n.n', '.n.n.', 'n...n', '.n.n.', 'n.n.n'], lines: [] };
const board = parse(level);
const at = (x: number, y: number) => board.idx[y * 5 + x];

test('an octagon has 8 ring slots (n, ne square, e, se square, ...), a square 4', () => {
  expect(board.geo.id).toBe('oct');
  expect(board.n).toBe(12);
  expect(board.rings[at(0, 0)]).toEqual([-1, -1, at(2, 0), at(1, 1), at(0, 2), -1, -1, -1]);
  expect(board.rings[at(1, 1)]).toEqual([at(2, 0), at(2, 2), at(0, 2), at(0, 0)]);
  expect(board.rings[at(1, 1)][1]).toBe(-1); // the middle octagon is a gap
});

test('the radius reaches two steps over the whole lattice, across gaps too', () => {
  expect(board.radius[at(0, 2)]).toContain(at(4, 2));
  expect(board.radius[at(0, 2)]).not.toContain(at(0, 2));
});

test('lines walk 4 ways; a diagonal alternates octagons and squares and skips gaps', () => {
  expect(board.geo.lineDirs).toEqual(['s', 'e', 'se', 'sw']);
  expect(board.geo.lineCells(board, at(0, 0), 'se')).toEqual([at(0, 0), at(1, 1), at(3, 3), at(4, 4)]);
  expect(board.geo.lineCells(board, at(0, 0), 'e')).toEqual([at(0, 0), at(2, 0), at(4, 0)]);
  expect(board.geo.behind(0, 0, 'e')).toBeNull();
  expect(board.geo.behind(4, 2, 'e')).toEqual([2, 2]);
});

test('runs: a square between two honey octagons joins them, a gap breaks them', () => {
  const ring = board.rings[at(2, 0)]; // -1, -1, (4,0), (3,1), gap, (1,1), (0,0), -1
  const flags = (on: number[]) => ring.map((c: number) => on.includes(c));
  expect(isTogether(flags([at(4, 0), at(3, 1)]), true)).toBe(true);
  expect(isTogether(flags([at(3, 1), at(1, 1)]), true)).toBe(false);
});

test('outlines and edges line up with the ring', () => {
  const o = board.geo.outline(board, at(0, 0)), s = board.geo.outline(board, at(1, 1));
  expect(o.key).toBe('oct');
  expect(o.points).toHaveLength(8);
  expect(s.key).toBe('sq');
  expect(board.geo.edges(board, at(0, 0)).map((e: { nb: number }) => e.nb)).toEqual(board.rings[at(0, 0)]);
  expect(board.geo.edges(board, at(1, 1)).map((e: { nb: number }) => e.nb)).toEqual(board.rings[at(1, 1)]);
  // the square's corner meets the octagon's cut corner
  const [ox, oy] = board.geo.centre(board, at(0, 0)), [sx, sy] = board.geo.centre(board, at(1, 1));
  const oc = o.points.map(([x, y]: number[]) => [x + ox, y + oy]), sc = s.points.map(([x, y]: number[]) => [x + sx, y + sy]);
  expect(sc.some(([x, y]: number[]) => oc.some(([p, q]: number[]) => Math.hypot(x - p, y - q) < 1e-9))).toBe(true);
});

test('a square starts only diagonal lines: down and right it has a corner, not an edge', () => {
  const l = { tiling: 'oct', w: 5, h: 5, rows: ['e.e.e', '.e.e.', 'e.e.e', '.e.e.', 'e.e.e'], marks: ['n.n.n', '.n.n.', 'n.n.n', '.n.n.', 'n.n.n'] };
  const g = parse({ ...l, lines: [] }).geo;
  expect(g.starts(1, 1, 's')).toBe(false);
  expect(g.starts(1, 1, 'e')).toBe(false);
  expect(g.starts(1, 1, 'se')).toBe(true);
  expect(g.starts(0, 0, 's')).toBe(true);
  expect(levelErrors({ ...l, rows: ['..e.e', '.e.e.', 'e.e.e', '.e.e.', 'e.e.e'], marks: ['..n.n', '.n.n.', 'n.n.n', '.n.n.', 'n.n.n'], lines: [[1, 1, 'se', '']] })).toEqual([]);
  expect(levelErrors({ ...l, lines: [[1, 1, 's', '']] })).toContain('lineEdge');
});

test('octagon line tabs that would overlap clash (a right tab over the next row\'s diagonal ones)', () => {
  const g = parse({ tiling: 'oct', w: 9, h: 9, rows: Array(9).fill('e.e.e.e.e'), marks: Array(9).fill('n.n.n.n.n'), lines: [] }).geo;
  expect(linesClash([4, 6, 'e'], [4, 8, 'se'], g)).toBe(true);
  expect(linesClash([4, 6, 'e'], [2, 8, 'sw'], g)).toBe(true);
  // a down tab reaches over the octagon's corner into the notch a diagonal one fills; down and right are clear
  expect(linesClash([4, 4, 's'], [4, 4, 'se'], g)).toBe(true);
  expect(linesClash([4, 4, 's'], [4, 4, 'e'], g)).toBe(false);
  expect(linesClash([4, 4, 's'], [6, 4, 's'], g)).toBe(false);
});

test('a full octagon board has no hole: the in-between positions are not gaps', () => {
  const rows = ['e.e.e', '.e.e.', 'e.e.e', '.e.e.', 'e.e.e'];
  expect(hasHole({ tiling: 'oct', w: 5, h: 5, rows, marks: rows.map((r) => r.replace(/e/g, 'n')), lines: [] })).toBe(false);
});

test('a diagonal tab fits the notch a square would fill: narrower, and clear of the octagons beside it', () => {
  const g = parse({ tiling: 'oct', w: 5, h: 5, rows: ['e.e.e', '.e.e.', 'e.e.e', '.e.e.', 'e.e.e'], marks: ['n.n.n', '.n.n.', 'n.n.n', '.n.n.', 'n.n.n'], lines: [] }).geo;
  const t = g.tab(2, 2, 'se') as { x: number; y: number; rot: number; w: number; h: number };
  expect(t.w).toBeLessThanOrEqual(2 * Math.tan(Math.PI / 8)); // the square's side
  // its corners lie inside the empty square at (1, 1): |dx| + |dy| <= the square's half-diagonal
  const c = Math.cos(t.rot), s = Math.sin(t.rot);
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = t.x + (a * t.w / 2) * c - (b * t.h / 2) * s - 1, y = t.y + (a * t.w / 2) * s + (b * t.h / 2) * c - 1;
    expect(Math.abs(x) + Math.abs(y)).toBeLessThanOrEqual(1 - Math.tan(Math.PI / 8) + 1e-9);
  }
  expect(g.tab(2, 2, 's')).toMatchObject({ w: 1, h: 0.72 });
});
