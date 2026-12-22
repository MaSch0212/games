import { expect, test } from 'vitest';
import { parse } from '../core/rules.js';
import { badgeAt, patchAt, patchEdges } from './patches.js';

// 4 × 3, every position a cell; patch a: (1,0) (2,0) (1,1) (2,1); patch b touches it: (3,1) (3,2)
const board = parse({ w: 4, h: 3, rows: ['eeee', 'eeee', 'eeee'], marks: ['nnnn', 'nnnn', 'nnnn'], lines: [], patches: ['.aa.', '.aab', '...b'] });
const [a, b] = board.patches;

test('a patch has its outer edges (to other cells, gaps or the border) and its inner ones once each', () => {
  const ea = patchEdges(board, a), eb = patchEdges(board, b);
  expect(ea.inner).toHaveLength(5); // the four cells touch in five places
  // each inner edge with its two cells, both of the patch (the board dims a seam with them)
  expect(ea.between).toHaveLength(5);
  for (const [c, v] of ea.between) expect(a.cells.includes(c) && a.cells.includes(v) && c !== v).toBe(true);
  expect(ea.outer).toHaveLength(4 * 6 - 2 * 5);
  expect(eb.inner).toHaveLength(1);
  expect(eb.outer).toHaveLength(10);
  // the edge between the two patches is an outer edge of both (one dark border where they touch)
  const key = (e: number[]) => e.map((v) => v.toFixed(3)).sort().join();
  const shared = ea.outer.filter((e) => eb.outer.some((f) => key(e) === key(f)));
  expect(shared.length).toBeGreaterThan(0);
});

const SQ3 = Math.sqrt(3);
const centre = (bd: typeof board, c: number) => [1.5 * bd.pos[c][0], SQ3 * (bd.pos[c][1] + 0.5 * (bd.pos[c][0] & 1))];

test('a patch at the edge of the level shows its number just outside it, where a tap finds the patch', () => {
  const q = badgeAt(board, a); // a reaches the top border
  const near = Math.min(...a.cells.map((c) => { const [x, y] = centre(board, c); return Math.hypot(q.x - x, q.y - y); }));
  expect(near).toBeCloseTo(1.3);
  expect(q.y).toBeLessThan(0.5); // above the top row
  expect(patchAt(board, q.x, q.y, 0.45)).toBe(0);
  expect(patchAt(board, 0, 2, 0.45)).toBe(-1);
});

test('a patch inside the level shows its number on a corner where three of its cells meet', () => {
  const all = Array(5).fill('eeeee'), marks = Array(5).fill('nnnnn');
  const b2 = parse({ w: 5, h: 5, rows: all, marks, lines: [], patches: ['.....', '.aa..', '..a..', '.....', '.....'] });
  const q = badgeAt(b2, b2.patches[0]);
  for (const c of b2.patches[0].cells) { const [x, y] = centre(b2, c); expect(Math.hypot(q.x - x, q.y - y)).toBeCloseTo(1); }
});

test('on a patch cell that carries a line clue, the badge and the tab keep apart (each tap finds its own clue)', async () => {
  const lv = (await import('../core/fixtures/patch-preview.json')).default;
  const b = parse(lv);
  // a line clue's tab (renderer.js tabAt): out from its edge by half the cell's height, a half radius and the tab's side
  const EDGE: Record<string, [number, number]> = { s: [0, -1], se: [-Math.sqrt(3) / 2, -0.5], sw: [Math.sqrt(3) / 2, -0.5] };
  const tabs = b.lines.map((l: { cell: number; dir: string }) => {
    const [nx, ny] = EDGE[l.dir], d = Math.sqrt(3) / 2 + 0.5 - ny * 0.16, [x, y] = b.pos[l.cell];
    return { x: 1.5 * x + nx * d, y: Math.sqrt(3) * (y + 0.5 * (x & 1)) + ny * d };
  });
  for (const p of b.patches) {
    const q = badgeAt(b, p);
    // badge radius 0.36 plus the tab's pick radius 0.55
    for (const t of tabs) expect(Math.hypot(q.x - t.x, q.y - t.y)).toBeGreaterThan(0.36 + 0.55);
  }
});

test('a patch next to a hole shows its number on its edge there, clear of every cell', async () => {
  const lv = (await import('../core/fixtures/patch-preview.json')).default;
  const bd = parse(lv);
  const b = bd.patches.find((p: { id: string }) => p.id === 'b')!;
  const q = badgeAt(bd, b);
  // on its own border, like a badge outside the comb: 1.3 from one of its cells, in the hole at (5,2)-(5,3)
  const near = Math.min(...b.cells.map((c: number) => { const [x, y] = centre(bd, c); return Math.hypot(q.x - x, q.y - y); }));
  expect(near).toBeCloseTo(1.3);
  expect(q.x).toBeGreaterThan(6.4);
  for (let c = 0; c < bd.n; c++) { const [x, y] = centre(bd, c); expect(Math.hypot(q.x - x, q.y - y)).toBeGreaterThan(1.2); }
});

test('patch numbers never overlap each other, nor a line clue, even with many small touching patches', () => {
  const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (const [w, h] of [[6, 6], [9, 7], [12, 8]]) {
    // every column cut into two-cell patches, every second column shifted a row: a board full of touching patches
    const grid = Array.from({ length: h }, () => Array(w).fill('.'));
    let n = 0;
    for (let x = 0; x < w; x++) for (let y = x & 1; y + 1 < h; y += 2) { grid[y][x] = grid[y + 1][x] = letters[n % 52]; n++; if (n >= 52) break; }
    const bd = parse({ w, h, rows: Array(h).fill('e'.repeat(w)), marks: Array(h).fill('n'.repeat(w)), lines: [[0, 0, 's', ''], [2, 0, 's', '']], patches: grid.map((r) => r.join('')) });
    const qs = bd.patches.map((p: { id: string; cells: number[] }) => badgeAt(bd, p));
    for (let i = 0; i < qs.length; i++) for (let j = i + 1; j < qs.length; j++) expect(Math.hypot(qs[i].x - qs[j].x, qs[i].y - qs[j].y)).toBeGreaterThanOrEqual(0.9);
  }
});

// a patch under a row of gaps: (1,1) (2,1) (3,1) (2,2), every one of its top edges a spot for its number
const under = (lines: unknown[], rows = ['.....', 'ehhhe', 'eehee']) =>
  parse({ w: 5, h: 3, rows, marks: ['.....', 'nnnnn', 'nnnnn'], lines, patches: ['.....', '.aaa.', '..a..'] });
const S3 = Math.sqrt(3);
const tab = (x: number, y: number, dir: 's' | 'se' | 'sw') => {
  const n = { s: [0, -1], se: [-S3 / 2, -0.5], sw: [S3 / 2, -0.5] }[dir], d = S3 / 2 + 0.5 - n[1] * 0.16;
  return { x: 1.5 * x + n[0] * d, y: S3 * (y + 0.5 * (x & 1)) + n[1] * d };
};

test('a patch number keeps clear of line clues when its edge has room elsewhere (numbers side by side read as one)', () => {
  for (const [x, dir] of [[1, 'sw'], [2, 's'], [3, 'se']] as const) {
    const b = under([[x, 1, dir, 0]]);
    const q = badgeAt(b, b.patches[0]), t = tab(x, 1, dir);
    expect(Math.hypot(q.x - t.x, q.y - t.y), `line on (${x},1) ${dir}`).toBeGreaterThan(1.8);
  }
});

test('a patch number keeps clear of an open cell\'s number', () => {
  // (1,1) open and empty: its number sits at its centre
  const b = under([], ['.....', 'eEhhe', 'eehee']);
  const q = badgeAt(b, b.patches[0]);
  expect(Math.hypot(q.x - 1.5, q.y - S3 * 1.5)).toBeGreaterThan(2);
});

test('when every spot on the rim sits among line clues, a patch number moves to a corner inside the patch', () => {
  const b = under([[1, 1, 's', 0], [2, 1, 's', 0], [3, 1, 's', 0]]);
  const q = badgeAt(b, b.patches[0]);
  for (const [x, dir] of [[1, 's'], [2, 's'], [3, 's']] as const) {
    const t = tab(x, 1, dir);
    expect(Math.hypot(q.x - t.x, q.y - t.y), `line on (${x},1)`).toBeGreaterThan(1.8);
  }
});

test('a patch whose rim spots all sit among line clues takes a corner inside it (a 33 × 17 level from review round 2)', async () => {
  const b = parse((await import('../core/fixtures/patch-crowded.json')).default);
  const tabs = b.lines.map((l: { cell: number; dir: string }) => tab(b.pos[l.cell][0], b.pos[l.cell][1], l.dir as 's' | 'se' | 'sw'));
  for (const p of b.patches) {
    const q = badgeAt(b, p);
    expect(Math.min(...tabs.map((t: { x: number; y: number }) => Math.hypot(q.x - t.x, q.y - t.y))), `patch ${p.id}`).toBeGreaterThan(1.75);
  }
});

// a segment-to-point distance, for "the badge sits on an inner edge"
const onSegment = ([x1, y1, x2, y2]: number[], x: number, y: number) => {
  const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x1 + t * dx - x, y1 + t * dy - y) < 1e-6;
};

test('octagons: a patch inside the comb has every outline edge once and its badge on its inside', () => {
  // 9 x 9 doubled coordinates, every cell there; the patch: octagons (2, 2) and (4, 2) and the square (3, 3) below them
  const rows = Array.from({ length: 9 }, (_, y) => Array.from({ length: 9 }, (_, x) => ((x & 1) === (y & 1) ? 'e' : '.')).join(''));
  const patches = rows.map((r, y) => [...r].map((_, x) => ((x === 2 || x === 4) && y === 2) || (x === 3 && y === 3) ? 'a' : '.').join(''));
  const board = parse({ tiling: 'oct', w: 9, h: 9, rows, marks: rows.map((r) => r.replace(/e/g, 'n')), lines: [], patches });
  const p = board.patches[0];
  expect(p.cells).toHaveLength(3);
  const { outer, inner } = patchEdges(board, p);
  expect(outer).toHaveLength(14);
  expect(inner).toHaveLength(3);
  const b = badgeAt(board, p);
  expect(inner.some((e) => onSegment(e, b.x, b.y))).toBe(true);
  // between its two octagons, not on the corner they share with the square (that reads as the square's number)
  const [l, r] = p.cells.filter((c: number) => board.pos[c][1] === 2).map((c: number) => board.geo.centre(board, c));
  expect(b.x).toBeCloseTo((l[0] + r[0]) / 2);
  expect(b.y).toBeCloseTo((l[1] + r[1]) / 2);
});

test('blocks: a patch of a 2 x 2 block and two cells has its unit edges and its badge on its inside', () => {
  const rows = Array(5).fill('eeeeee'), blocks = ['......', '.aa...', '.aa...', '......', '......'];
  const marks = ['nnnnnn', 'nn.nnn', 'n..nnn', 'nnnnnn', 'nnnnnn'];
  const patches = ['......', '.a.a..', '...a..', '......', '......'];
  const board = parse({ tiling: 'blocks', w: 6, h: 5, rows, marks, blocks, lines: [], patches });
  const p = board.patches[0];
  expect(p.cells).toHaveLength(3);
  const { outer, inner } = patchEdges(board, p);
  expect(outer).toHaveLength(10);
  expect(inner).toHaveLength(3);
  const b = badgeAt(board, p);
  expect(inner.some((e) => onSegment(e, b.x, b.y))).toBe(true);
});

test('a patch at a board edge of another tiling shows its number just outside, clear of every cell', () => {
  const rows = Array(4).fill('eeee');
  const board = parse({ tiling: 'blocks', w: 4, h: 4, rows, marks: Array(4).fill('nnnn'), lines: [], patches: ['aa..', '....', '....', '....'] });
  const b = badgeAt(board, board.patches[0]);
  expect(b.y).toBeLessThan(-0.8);
  expect(patchAt(board, b.x, b.y, 0.42)).toBe(0);
});
