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
