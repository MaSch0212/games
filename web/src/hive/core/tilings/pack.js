// Cuts a comb of units into blocks: the `blocks` rows of a level (see blocks.js). Units are taken in random order, not
// row by row; each takes a size drawn from the owner's mix when it fits on free units of the comb (the unit anywhere
// in it), else stays a single square. The mix (by count) gives about 58 % of the area in single squares, 21 % in
// 1 × 2 and 2 × 1, 11 % in 2 × 2 and the rest in bigger blocks: about two 2 × 2 per level, a 3 × 3 now and then.
import { shuffle } from '../random.js';

const SIZES = [[1, 1, 66], [1, 2, 10], [2, 1, 10], [2, 2, 6], [2, 3, 1.5], [3, 2, 1.5], [3, 3, 1], [1, 3, 2], [3, 1, 2]];
const TOTAL = SIZES.reduce((k, s) => k + s[2], 0);
const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * The blocks rows for a mask of units (w × h, 1 = comb): `.` for single squares and gaps, a letter per bigger block,
 * blocks that touch by an edge lettered apart.
 * @param {() => number} rng
 * @param {ArrayLike<number>} mask
 * @param {number} w
 * @param {number} h
 * @returns {string[]}
 */
export function packBlocks(rng, mask, w, h) {
  const owner = new Int32Array(w * h).fill(-1), sizes = [];
  for (const i of shuffle(rng, [...Array(w * h).keys()])) {
    if (!mask[i] || owner[i] >= 0) continue;
    const x = i % w, y = Math.floor(i / w);
    let r = rng() * TOTAL, [bw, bh] = SIZES[0];
    for (const [a, b, k] of SIZES) if ((r -= k) < 0) { [bw, bh] = [a, b]; break; }
    const fits = (x0, y0) => { for (let q = y0; q < y0 + bh; q++) for (let p = x0; p < x0 + bw; p++) if (p < 0 || q < 0 || p >= w || q >= h || !mask[q * w + p] || owner[q * w + p] >= 0) return false; return true; };
    // the unit may sit anywhere in the block: the first placement that fits (in random order), else a single square
    const at = shuffle(rng, Array.from({ length: bw * bh }, (_, k) => [x - (k % bw), y - Math.floor(k / bw)])).find(([x0, y0]) => fits(x0, y0));
    const [x0, y0] = at ?? [x, y];
    if (!at) [bw, bh] = [1, 1];
    for (let q = y0; q < y0 + bh; q++) for (let p = x0; p < x0 + bw; p++) owner[q * w + p] = sizes.length;
    sizes.push([bw, bh]);
  }
  // letters: each block one apart from every block it touches by an edge
  const letter = Array(sizes.length).fill('.');
  sizes.forEach(([bw, bh], k) => {
    if (bw === 1 && bh === 1) return;
    const near = new Set();
    for (let i = 0; i < w * h; i++) {
      if (owner[i] !== k) continue;
      const x = i % w, y = Math.floor(i / w);
      for (const [p, q] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (p >= 0 && q >= 0 && p < w && q < h && owner[q * w + p] >= 0) near.add(letter[owner[q * w + p]]);
    }
    letter[k] = [...LETTERS].find((ch) => !near.has(ch));
  });
  return Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (owner[y * w + x] < 0 ? '.' : letter[owner[y * w + x]])).join(''));
}
