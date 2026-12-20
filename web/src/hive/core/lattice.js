// The positions a comb is drawn on, per tiling: for shapes.js, which makes a comb's outline before any board exists.
// Hexagons: the hex grid (odd-q). Octagons: doubled coordinates, octagons at even/even, squares at odd/odd, positions of
// mixed parity never cells. Blocks: the grid of units (shapes.js draws the comb on units; pack.js cuts it into blocks).
// A position is its index y · w + x.
import { DIRS, step } from './grid.js';
import { UNIT } from './tilings/blocks.js';

const S3 = Math.sqrt(3);
const OCT_STEPS = [[0, -2], [1, -1], [2, 0], [1, 1], [0, 2], [-1, 1], [-2, 0], [-1, -1]];
const SQ_STEPS = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
const KING = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
/** Hexagon hole forms, as steps from the centre cell: one, a pair, a line of three, a triangle, a rosette of seven. */
const HEX_HOLES = [[[]], [[], [0]], [[], [0], [0, 0]], [[], [0], [1]], [[], [0], [1], [2], [3], [4], [5]]];

/**
 * @typedef {object} Lattice
 * @property {string} tiling
 * @property {number} w
 * @property {number} h
 * @property {number} size positions that can hold a cell
 * @property {(i: number) => boolean} valid
 * @property {(x: number, y: number) => boolean} onLattice whether (x, y), on the board or off it, is a lattice position
 * @property {(x: number, y: number) => [number, number]} centre in board units, for any integer position
 * @property {{ cx: number, cy: number, rx: number, ry: number }} extent the board's middle and half sizes (board units)
 * @property {(i: number) => number[]} around the neighbouring positions in ring order, -1 off the board
 * @property {(i: number) => number} full the length of its ring of neighbours (off-board ones counted)
 * @property {(i: number, j: number) => number} dist steps between two positions over the lattice
 * @property {(x: number, y: number) => number | null} flipY the position mirrored top to bottom, or null
 * @property {(x: number, y: number) => number | null} flipX the position mirrored left to right, or null
 * @property {(rng: () => number) => string} pickSymmetry
 * @property {(x0: number, x1: number, y0: number, y1: number, symmetry: string) => [number, number]} shift how far to
 *   move a comb spanning x0..x1, y0..y1 to the middle (keeping the lattice)
 * @property {(i: number) => number[][]} holeForms hole forms as paths of ring indices from the hole's centre
 */

/** @returns {Lattice} */
export function latticeOf(tiling = 'hex', w, h) {
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  let steps, centre, extent, onLattice, dist, flipY, flipX, pickSymmetry, shift, holeForms;
  if (tiling === 'hex') {
    onLattice = () => true;
    steps = (x, y) => DIRS.map((d) => step(w, h, x, y, d)).map((p) => (p ? p[1] * w + p[0] : -1));
    centre = (x, y) => [x * 1.5, (y + (x & 1) * 0.5) * S3];
    extent = { cx: ((w - 1) * 1.5) / 2, cy: ((h - 1) * S3 + 0.5 * S3) / 2, rx: ((w - 1) * 1.5) / 2 + 0.75, ry: (h * S3) / 2 };
    const cube = (i) => { const x = i % w, y = Math.floor(i / w); const q = x, r = y - ((x - (x & 1)) >> 1); return [q, r, -q - r]; };
    dist = (a, b) => { const [p, q, r] = cube(a), [s, t, u] = cube(b); return Math.max(Math.abs(p - s), Math.abs(q - t), Math.abs(r - u)); };
    flipY = (x, y) => { const m = h - 1 - y - (x & 1); return m >= 0 && m < h ? m * w + x : null; };
    flipX = (x, y) => (w % 2 === 1 ? y * w + (w - 1 - x) : null);
    pickSymmetry = (rng) => {
      const r = rng();
      if (w % 2 === 0) return r < 0.75 ? 'none' : 'vertical';
      return r < 0.6 ? 'none' : r < 0.8 ? 'vertical' : r < 0.95 ? 'horizontal' : 'both';
    };
    // left to right by whole pairs of columns: the hex grid's rows stay
    shift = (x0, x1, y0, y1, sym) => [sym === 'horizontal' || sym === 'both' ? 0 : 2 * Math.round((w - 1 - x1 - x0) / 4), sym === 'vertical' || sym === 'both' ? 0 : Math.round((h - 1 - y1 - y0) / 2)];
    holeForms = () => HEX_HOLES;
  } else {
    const oct = tiling === 'oct';
    onLattice = oct ? (x, y) => (x & 1) === (y & 1) : () => true;
    steps = (x, y) => (oct ? (x & 1 ? SQ_STEPS : OCT_STEPS) : KING).map(([dx, dy]) => (on(x + dx, y + dy) ? (y + dy) * w + x + dx : -1));
    const u = oct ? 1 : UNIT;
    centre = (x, y) => [x * u, y * u];
    extent = oct ? { cx: (w - 1) / 2, cy: (h - 1) / 2, rx: (w - 1) / 2 + 1, ry: (h - 1) / 2 + 1 } : { cx: ((w - 1) * u) / 2, cy: ((h - 1) * u) / 2, rx: (w * u) / 2, ry: (h * u) / 2 };
    if (oct) {
      // breadth-first over the lattice, once per start
      const cache = new Map();
      dist = (a, b) => {
        let d = cache.get(a);
        if (!d) {
          d = new Int16Array(w * h).fill(-1); d[a] = 0;
          for (let front = [a], k = 1; front.length; k++) {
            const next = [];
            for (const i of front) for (const j of around[i]) if (j >= 0 && d[j] < 0) { d[j] = k; next.push(j); }
            front = next;
          }
          cache.set(a, d);
        }
        return d[b];
      };
    } else dist = (a, b) => Math.max(Math.abs((a % w) - (b % w)), Math.abs(Math.floor(a / w) - Math.floor(b / w)));
    // (octagon boards have odd sizes: a mirror keeps the parity)
    flipY = (x, y) => (h - 1 - y) * w + x;
    flipX = (x, y) => y * w + (w - 1 - x);
    pickSymmetry = (rng) => { const r = rng(); return r < 0.6 ? 'none' : r < 0.8 ? 'vertical' : r < 0.95 ? 'horizontal' : 'both'; };
    const by = oct ? (d) => 2 * Math.round(d / 4) : (d) => Math.round(d / 2);
    shift = (x0, x1, y0, y1, sym) => [sym === 'horizontal' || sym === 'both' ? 0 : by(w - 1 - x1 - x0), sym === 'vertical' || sym === 'both' ? 0 : by(h - 1 - y1 - y0)];
    holeForms = (i) => [[[]], [[], [0]], [[], [0], [0, 0]], [[], [0], [1]], [[], ...around[i].map((_, d) => [d])]];
  }
  const around = Array.from({ length: w * h }, (_, i) => (onLattice(i % w, Math.floor(i / w)) ? steps(i % w, Math.floor(i / w)) : []));
  let size = 0;
  for (let i = 0; i < w * h; i++) if (onLattice(i % w, Math.floor(i / w))) size++;
  return {
    tiling, w, h, size, onLattice, centre, extent, dist, flipY, flipX, pickSymmetry, shift, holeForms,
    valid: (i) => onLattice(i % w, Math.floor(i / w)),
    around: (i) => around[i],
    full: (i) => around[i].length,
  };
}
