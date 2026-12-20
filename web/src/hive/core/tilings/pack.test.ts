import { expect, test } from 'vitest';
import { makeRng } from '../random.js';
import { levelErrors } from '../rules.js';
import { shape } from '../shapes.js';
import { packBlocks } from './pack.js';

const levelOf = (mask: Uint8Array, w: number, h: number, blocks: string[]) => {
  const rows = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (mask[y * w + x] ? 'e' : '.')).join(''));
  // a mark on each block's anchor (its top-left unit), none elsewhere
  const seen = new Set<string>();
  const marks = rows.map((r, y) => [...r].map((ch, x) => {
    if (ch === '.') return '.';
    const b = blocks[y][x];
    if (b === '.') return 'n';
    // same letter, edge-connected: the anchor is the first unit met in reading order of its group
    const key = group(blocks, w, h, x, y);
    if (seen.has(key)) return '.';
    seen.add(key);
    return 'n';
  }).join(''));
  return { tiling: 'blocks', w, h, rows, marks, blocks, lines: [] };
};
const group = (blocks: string[], w: number, h: number, x0: number, y0: number) => {
  const ch = blocks[y0][x0], seen = new Set([y0 * w + x0]), stack = [[x0, y0]];
  while (stack.length) {
    const [x, y] = stack.pop()!;
    for (const [p, q] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (p >= 0 && q >= 0 && p < w && q < h && blocks[q][p] === ch && !seen.has(q * w + p)) { seen.add(q * w + p); stack.push([p, q]); }
  }
  return `${ch}${Math.min(...seen)}`;
};

test('packed blocks are valid levels', () => {
  for (let s = 1; s <= 30; s++) {
    const w = 13, h = 9, full = s % 2 === 0;
    const mask = full ? new Uint8Array(w * h).fill(1) : shape(makeRng(s), w, h, { tiling: 'blocks' });
    const blocks = packBlocks(makeRng(s + 100), mask, w, h);
    expect(blocks).toHaveLength(h);
    for (let i = 0; i < w * h; i++) if (!mask[i]) expect(blocks[Math.floor(i / w)][i % w], `gap at ${i}`).toBe('.');
    expect(levelErrors(levelOf(mask, w, h, blocks)), `seed ${s}`).toEqual([]);
  }
});

test("the mix stays near the owner's", () => {
  const w = 13, h = 9, mask = new Uint8Array(w * h).fill(1), area: Record<string, number> = {};
  let big = 0;
  for (let s = 1; s <= 200; s++) {
    const blocks = packBlocks(makeRng(s), mask, w, h), done = new Set<string>();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (blocks[y][x] === '.') { area['1x1'] = (area['1x1'] ?? 0) + 1; continue; }
      const key = group(blocks, w, h, x, y);
      if (done.has(key)) continue;
      done.add(key);
      let bw = 0, bh = 0;
      while (x + bw < w && blocks[y][x + bw] === blocks[y][x]) bw++;
      while (y + bh < h && blocks[y + bh][x] === blocks[y][x]) bh++;
      const k = [bw, bh].sort().join('x');
      area[k] = (area[k] ?? 0) + bw * bh;
      if (k === '2x2') big++;
    }
  }
  const all = 200 * w * h;
  expect(area['1x1'] / all).toBeGreaterThan(0.5);
  expect(area['1x1'] / all).toBeLessThan(0.66);
  expect(area['1x2'] / all).toBeGreaterThan(0.15);
  expect(area['1x2'] / all).toBeLessThan(0.27);
  expect(area['2x2'] / all).toBeGreaterThan(0.06);
  expect(area['2x2'] / all).toBeLessThan(0.16);
  expect(big / 200).toBeGreaterThanOrEqual(1);
  expect(big / 200).toBeLessThanOrEqual(4);
});
