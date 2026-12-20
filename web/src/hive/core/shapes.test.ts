import { expect, test } from 'vitest';
import { DIRS, step } from './grid.js';
import { makeRng } from './random.js';
import { STYLES, shape } from './shapes.js';

const around = (m: Uint8Array, w: number, h: number, i: number) => DIRS.map((d) => step(w, h, i % w, Math.floor(i / w), d)).filter((p) => p && m[p[1] * w + p[0]]).length;

test('no cell hangs on by two neighbours or fewer', () => {
  for (const style of STYLES) for (let s = 1; s <= 10; s++) {
    const w = 14, h = 9, m = shape(makeRng(s), w, h, { style });
    for (let i = 0; i < w * h; i++) if (m[i]) expect(around(m, w, h, i), `${style} ${s} ${i}`).toBeGreaterThan(2);
  }
});

test('a ring has a gap in its middle', () => {
  for (let s = 1; s <= 10; s++) {
    const w = 15, h = 9, m = shape(makeRng(s), w, h, { style: 'ring', symmetry: 'none' });
    expect(m[4 * w + 7], `seed ${s}`).toBe(0);
  }
});

test('top-to-bottom symmetry holds cell for cell', () => {
  const w = 14, h = 9;
  const m = shape(makeRng(3), w, h, { style: 'blob', symmetry: 'vertical', holes: 2 });
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    const my = h - 1 - y - (x & 1);
    if (my >= 0 && my < h) expect(m[y * w + x], `${x},${y}`).toBe(m[my * w + x]);
  }
});

test('holes sit at least two steps inside the comb', () => {
  const w = 22, h = 12, m = shape(makeRng(5), w, h, { style: 'hexagon', symmetry: 'none', holes: 2 });
  // a hole: a gap the outside cannot reach through other gaps
  const out = new Uint8Array(w * h), todo: number[] = [];
  for (let i = 0; i < w * h; i++) { const x = i % w, y = Math.floor(i / w); if (!m[i] && (x === 0 || y === 0 || x === w - 1 || y === h - 1)) todo.push(i); }
  while (todo.length) {
    const i = todo.pop()!;
    if (out[i]) continue;
    out[i] = 1;
    for (const d of DIRS) { const p = step(w, h, i % w, Math.floor(i / w), d); if (p && !m[p[1] * w + p[0]]) todo.push(p[1] * w + p[0]); }
  }
  let holes = 0;
  for (let i = 0; i < w * h; i++) if (!m[i] && !out[i]) { holes++; expect(around(m, w, h, i)).toBeGreaterThanOrEqual(3); }
  expect(holes).toBeGreaterThan(0);
});

test('families differ in how much of the board they fill', () => {
  const fills = STYLES.map((style) => shape(makeRng(1), 22, 12, { style }).reduce((a, b) => a + b, 0));
  expect(new Set(fills).size).toBeGreaterThan(3);
});

test('air leaves more of the board empty', () => {
  let dense = 0, airy = 0;
  for (const style of STYLES) for (let s = 1; s <= 4; s++) {
    dense += shape(makeRng(s), 22, 12, { style, air: 0 }).reduce((a, b) => a + b, 0);
    airy += shape(makeRng(s), 22, 12, { style, air: 1 }).reduce((a, b) => a + b, 0);
  }
  expect(airy).toBeLessThan(dense * 0.85);
});

test('airy families: columns, islands, hourglass, diamond, triangle', () => {
  for (const style of ['columns', 'islands', 'hourglass', 'diamond', 'triangle']) {
    expect(STYLES).toContain(style);
    const m = shape(makeRng(2), 22, 12, { style });
    expect(m.reduce((a, b) => a + b, 0), style).toBeGreaterThan(40);
  }
});

test('a comb sits in the middle of the board (its free margins differ by two columns and a row at most)', () => {
  for (const style of STYLES) for (let s = 1; s <= 6; s++) {
    const w = 22, h = 12, m = shape(makeRng(s), w, h, { style, symmetry: 'none', air: (s % 3) / 2 });
    let x0 = w, x1 = -1, y0 = h, y1 = -1;
    for (let i = 0; i < w * h; i++) if (m[i]) { const x = i % w, y = Math.floor(i / w); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    expect(Math.abs(x0 - (w - 1 - x1)), `${style} ${s} left/right`).toBeLessThanOrEqual(2);
    expect(Math.abs(y0 - (h - 1 - y1)), `${style} ${s} top/bottom`).toBeLessThanOrEqual(1);
  }
});

test('a comb is drawn whole: no family is cut off into a band by the board (a hexagon stays well short of the sides)', () => {
  for (let s = 1; s <= 6; s++) {
    const w = 22, h = 12, m = shape(makeRng(s), w, h, { style: 'hexagon', symmetry: 'none' });
    let x0 = w, x1 = -1;
    for (let i = 0; i < w * h; i++) if (m[i]) { x0 = Math.min(x0, i % w); x1 = Math.max(x1, i % w); }
    // a regular hexagon as tall as the board is about 13 of its 22 columns wide
    expect(x1 - x0 + 1, `seed ${s}`).toBeLessThanOrEqual(16);
  }
});

test('a bean is never mirrored top to bottom (two dents would make it a bow tie)', () => {
  for (let s = 1; s <= 8; s++) {
    const w = 22, h = 12, m = shape(makeRng(s), w, h, { style: 'bean', air: 0 });
    let diff = 0;
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) { const my = h - 1 - y - (x & 1); if (my >= 0 && my < h && m[y * w + x] !== m[my * w + x]) diff++; }
    expect(diff, `seed ${s}`).toBeGreaterThan(4);
  }
});

test('wild combs are noise: each its own, never mirrored, a fair share of the board', () => {
  const seen = new Set<string>();
  for (let s = 1; s <= 8; s++) {
    const w = 22, h = 12, m = shape(makeRng(s), w, h, { style: 'wild' });
    seen.add(m.join(''));
    expect(m.reduce((a, b) => a + b, 0), `seed ${s}`).toBeGreaterThan(w * h * 0.25);
  }
  expect(seen.size).toBe(8);
});

test('air scatters gaps freely: some side by side, and now and then cutting the comb apart', () => {
  const w = 22, h = 12;
  const around = (i: number) => DIRS.map((d) => step(w, h, i % w, Math.floor(i / w), d)).map((p) => (p ? p[1] * w + p[0] : -1));
  let split = 0, pairs = 0;
  for (let s = 1; s <= 40; s++) {
    const m = shape(makeRng(s), w, h, { style: ['hexagon', 'blob', 'bean', 'lobes'][s % 4], symmetry: 'none', air: 1 });
    // pieces
    const seen = new Uint8Array(w * h);
    let pieces = 0;
    for (let i = 0; i < w * h; i++) {
      if (!m[i] || seen[i]) continue;
      pieces++;
      const stack = [i];
      seen[i] = 1;
      while (stack.length) for (const k of around(stack.pop()!)) if (k >= 0 && m[k] && !seen[k]) { seen[k] = 1; stack.push(k); }
    }
    if (pieces > 1) split++;
    // two gaps side by side, each with comb on four sides or more
    const gap = (i: number) => i >= 0 && !m[i] && around(i).filter((k) => k >= 0 && m[k]).length >= 4;
    for (let i = 0; i < w * h; i++) if (gap(i) && around(i).some((k) => k > i && gap(k))) pairs++;
  }
  expect(split).toBeGreaterThan(0);
  expect(pairs).toBeGreaterThan(10);
});

// ---- other tilings: octagons (doubled coordinates, squares at odd/odd) and blocks (a mask of units) ----
const OCT_RING: Record<string, number[][]> = { oct: [[0, -2], [1, -1], [2, 0], [1, 1], [0, 2], [-1, 1], [-2, 0], [-1, -1]], sq: [[1, -1], [1, 1], [-1, 1], [-1, -1]] };
const octAround = (m: Uint8Array, w: number, h: number, i: number) => {
  const x = i % w, y = Math.floor(i / w);
  return OCT_RING[x & 1 ? 'sq' : 'oct'].filter(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < w && y + dy < h && m[(y + dy) * w + x + dx]).length;
};
const KING = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
const unitAround = (m: Uint8Array, w: number, h: number, i: number) => {
  const x = i % w, y = Math.floor(i / w);
  return KING.filter(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < w && y + dy < h && m[(y + dy) * w + x + dx]).length;
};
const count = (m: Uint8Array) => m.reduce((a, b) => a + b, 0);

test('octagon combs: no position of mixed parity, every square with 3+ octagons, every octagon with 3+ neighbours', () => {
  for (const [w, h] of [[9, 7], [17, 11], [29, 17]]) for (const style of STYLES) for (let s = 1; s <= 2; s++) {
    const m = shape(makeRng(s), w, h, { style, tiling: 'oct', holes: 1, air: 0.5 });
    // (thin families on small boards may not survive pruning, as on hexagons: the generator then tries another comb)
    if (!(['ring', 'columns', 'islands'].includes(style) && w * h < 300)) expect(count(m), `${style} ${w}x${h} ${s}`).toBeGreaterThan(0);
    for (let i = 0; i < w * h; i++) {
      if (!m[i]) continue;
      const x = i % w, y = Math.floor(i / w);
      expect((x & 1) === (y & 1), `${style} parity at ${x},${y}`).toBe(true);
      expect(octAround(m, w, h, i), `${style} ${s} ${x},${y}`).toBeGreaterThanOrEqual(3);
    }
  }
});

test('blocks combs on units: every style fills a fair share, no unit hangs on by two or fewer', () => {
  for (const [w, h] of [[13, 9], [33, 17]]) for (const style of STYLES) for (let s = 1; s <= 2; s++) {
    const m = shape(makeRng(s), w, h, { style, tiling: 'blocks', air: 0.3 });
    expect(count(m), `${style} ${w}x${h} ${s}`).toBeGreaterThan(w * h * 0.2);
    for (let i = 0; i < w * h; i++) if (m[i]) expect(unitAround(m, w, h, i), `${style} ${s} ${i}`).toBeGreaterThan(2);
  }
});

test('mirrored octagon and blocks combs are their own mirror images', () => {
  for (const tiling of ['oct', 'blocks']) for (const symmetry of ['vertical', 'horizontal', 'both']) for (let s = 1; s <= 4; s++) {
    const w = 15, h = 11, m = shape(makeRng(s), w, h, { style: 'blob', tiling, symmetry });
    for (let i = 0; i < w * h; i++) {
      const x = i % w, y = Math.floor(i / w);
      if (symmetry !== 'horizontal') expect(m[(h - 1 - y) * w + x], `${tiling} ${symmetry} ${s} ${x},${y}`).toBe(m[i]);
      if (symmetry !== 'vertical') expect(m[y * w + (w - 1 - x)], `${tiling} ${symmetry} ${s} ${x},${y}`).toBe(m[i]);
    }
  }
});

test('an octagon comb never keeps a square that touches only two octagons', () => {
  // a hexagon-family comb filling most of a small board: its rim has squares beside two octagons only, all pruned
  for (let s = 1; s <= 20; s++) {
    const w = 9, h = 9, m = shape(makeRng(s), w, h, { style: 'diamond', tiling: 'oct', fill: 0.9 });
    for (let i = 0; i < w * h; i++) if (m[i] && (i % w) & 1) expect(octAround(m, w, h, i), `seed ${s} at ${i}`).toBeGreaterThanOrEqual(3);
  }
});
