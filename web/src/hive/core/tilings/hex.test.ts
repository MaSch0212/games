import { expect, test } from 'vitest';
import data from '../../../../../server/internal/catalog/data/hive.json';
import { lineFrom, ring, within2 } from '../grid.js';
import { parse } from '../rules.js';
import { geometryOf } from './index.js';

type Level = { w: number; h: number; rows: string[]; marks: string[]; lines: [number, number, string, string][] };

test('hexagon boards are what they were', () => {
  // (the campaign's hexagon levels: its octagon and block levels have their own tests)
  for (const level of (data as Level[]).filter((l) => !(l as { tiling?: string }).tiling)) {
    const { w, h } = level;
    const board = parse(level);
    const at = (p: number[] | null) => (p ? board.idx[p[1] * w + p[0]] : -1);
    expect(board.geo.id).toBe('hex');
    expect(board.rings).toEqual(board.pos.map(([x, y]: number[]) => ring(w, h, x, y).map(at)));
    expect(board.radius).toEqual(board.pos.map(([x, y]: number[]) => within2(w, h, x, y).map(at).filter((c) => c >= 0)));
    expect(board.lines.map((l: { cells: number[] }) => l.cells)).toEqual(
      level.lines.map(([x, y, dir]) => lineFrom(w, h, x, y, dir).map(at).filter((c) => c >= 0)),
    );
  }
});

test('hex geometry: centre, outline, tab', () => {
  const level = { w: 3, h: 2, rows: ['eee', 'eee'], marks: ['nnn', 'nnn'], lines: [] };
  const board = parse(level);
  const geo = geometryOf(level);
  const [cx, cy] = geo.centre(board, board.idx[1]);
  expect(cx).toBeCloseTo(1.5);
  expect(cy).toBeCloseTo(Math.sqrt(3) / 2);
  const { key, points } = geo.outline(board, 0);
  expect(key).toBe('hex');
  expect(points).toHaveLength(6);
  // clockwise from the top-left corner (angle 240°), radius 1
  expect(points[0][0]).toBeCloseTo(-0.5);
  expect(points[0][1]).toBeCloseTo(-Math.sqrt(3) / 2);
  expect(points[1][0]).toBeCloseTo(0.5);
  for (const [x, y] of points) expect(Math.hypot(x, y)).toBeCloseTo(1);
  const t = geo.tab(0, 0, 's');
  expect(t.x).toBeCloseTo(0);
  expect(t.y).toBeCloseTo(-(Math.sqrt(3) / 2 + 0.5 + 0.16));
  expect(t.rot).toBe(0);
  // edges: six, top first, clockwise: the cell across each is the ring's entry, the normal points out through it
  const c = board.idx[1 * 3 + 1];
  const edges = geo.edges(board, c);
  expect(edges.map((e: { nb: number }) => e.nb)).toEqual(board.rings[c]);
  expect(edges[0].n[0]).toBeCloseTo(0);
  expect(edges[0].n[1]).toBeCloseTo(-1);
});
