// Octagons with squares between them. Positions in doubled coordinates: an octagon at even x and even y, a square
// (turned 45°) at odd x and odd y; a position of mixed parity is never a cell. Board units: an octagon's apothem is 1, so
// octagons sit 2 apart and position (x, y) is centred at (x, y). Neighbours share an edge: an octagon has up to 8 (4
// octagons, 4 squares), a square up to 4 (octagons). Line clues count down, right and along both diagonals.

import { tabsOverlap } from './tabs.js';

const T = Math.tan(Math.PI / 8); // half an octagon's side
const D = 1 - T; // a square's half-diagonal
/** Octagon ring steps (and its edges, in the same order), clockwise from the top. */
const OCT_STEPS = [[0, -2], [1, -1], [2, 0], [1, 1], [0, 2], [-1, 1], [-2, 0], [-1, -1]];
/** Square ring steps: the octagons on its four edges. */
const SQ_STEPS = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
/** @type {Record<string, [number, number]>} */
const LINE = { s: [0, 2], e: [2, 0], se: [1, 1], sw: [-1, 1] };
/** Corners clockwise from the top-left; edge k (corner k to k + 1) faces ring step k. @type {[number, number][]} */
const OCT_CORNERS = [[-T, -1], [T, -1], [1, -T], [1, T], [T, 1], [-T, 1], [-1, T], [-1, -T]];
/** @type {[number, number][]} */
const SQ_CORNERS = [[0, -D], [D, 0], [0, D], [-D, 0]];
const TAB_SIDE = 0.16;

const normalsOf = (corners) => corners.map(([x, y], k) => { const [p, q] = corners[(k + 1) % corners.length]; const mx = (x + p) / 2, my = (y + q) / 2, d = Math.hypot(mx, my); return /** @type {[number, number]} */ ([mx / d, my / d]); });
const OCT_NORMALS = normalsOf(OCT_CORNERS), SQ_NORMALS = normalsOf(SQ_CORNERS);

/** @param {number} w @param {number} h @returns {import('./index.js').Geometry} */
export function octGeometry(w, h) {
  const valid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && (x & 1) === (y & 1);
  const isOct = (x) => (x & 1) === 0;
  const stepsAt = (x) => (isOct(x) ? OCT_STEPS : SQ_STEPS);
  /** the lattice positions next to (x, y), on the board (gaps too) */
  const around = (x, y) => /** @type {[number, number][]} */ (stepsAt(x).map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => valid(a, b)));
  const cellOf = (board, x, y) => (valid(x, y) ? board.idx[y * w + x] : -1);
  return {
    id: 'oct', w, h, lineDirs: ['s', 'e', 'se', 'sw'], maxW: 29, maxH: 17,
    cells(level) {
      const idx = new Int16Array(w * h).fill(-1);
      /** @type {[number, number][]} */
      const pos = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (valid(x, y) && level.rows[y][x] !== '.') { idx[y * w + x] = pos.length; pos.push([x, y]); }
      return { pos, idx };
    },
    rings: (board) => board.pos.map(([x, y]) => stepsAt(x).map(([dx, dy]) => cellOf(board, x + dx, y + dy))),
    radius(board) {
      return board.pos.map(([x, y], c) => {
        const seen = new Set([y * w + x]), out = [];
        let front = [[x, y]];
        for (let d = 0; d < 2; d++) {
          const next = [];
          for (const [a, b] of front) for (const [p, q] of around(a, b)) {
            if (seen.has(q * w + p)) continue;
            seen.add(q * w + p);
            next.push([p, q]);
            const k = board.idx[q * w + p];
            if (k >= 0 && k !== c) out.push(k);
          }
          front = next;
        }
        return out.sort((a, b) => a - b);
      });
    },
    lineCells(board, cell, dir, from = board.pos[cell]) {
      const [dx, dy] = LINE[dir], out = [];
      for (let [x, y] = from; x >= 0 && y >= 0 && x < w && y < h; x += dx, y += dy) { const k = board.idx[y * w + x]; if (k >= 0) out.push(k); }
      return out;
    },
    // a square has edges only on its diagonals: down and right it has a corner, and no clue's tab fits there
    onLattice: (x, y) => (x & 1) === (y & 1),
    next(x, y, dir) { const [dx, dy] = LINE[dir]; return valid(x + dx, y + dy) ? [x + dx, y + dy] : null; },
    cellSteps(board, a, b) {
      // breadth-first over the whole lattice (gaps are positions too), once per start cell
      const dist = ((board._steps ??= new Map()).get(a)) ?? (() => {
        const d = new Int16Array(w * h).fill(-1), [x0, y0] = board.pos[a];
        d[y0 * w + x0] = 0;
        for (let front = [[x0, y0]], k = 1; front.length; k++) {
          const next = [];
          for (const [x, y] of front) for (const [p, q] of around(x, y)) if (d[q * w + p] < 0) { d[q * w + p] = k; next.push([p, q]); }
          front = next;
        }
        board._steps.set(a, d);
        return d;
      })();
      const [x, y] = board.pos[b];
      return dist[y * w + x];
    },
    lineKeys(board, c, dir) { const [x, y] = board.pos[c]; return [dir === 's' ? `s${x}` : dir === 'e' ? `e${y}` : dir === 'se' ? `se${x - y}` : `sw${x + y}`]; },
    starts: (x, y, dir) => isOct(x) || dir === 'se' || dir === 'sw',
    behind(x, y, dir) { const [dx, dy] = LINE[dir]; return valid(x - dx, y - dy) ? [x - dx, y - dy] : null; },
    positionsAround: around,
    at: (x, y) => [x, y],
    centre: (board, c) => /** @type {[number, number]} */ ([...board.pos[c]]),
    outline: (board, c) => (isOct(board.pos[c][0]) ? { key: 'oct', points: OCT_CORNERS } : { key: 'sq', points: SQ_CORNERS }),
    edges(board, c) {
      const oct = isOct(board.pos[c][0]), corners = oct ? OCT_CORNERS : SQ_CORNERS, normals = oct ? OCT_NORMALS : SQ_NORMALS;
      return corners.map((a, k) => ({ a, b: corners[(k + 1) % corners.length], nb: board.rings[c][k], n: normals[k] }));
    },
    fields: () => ({ tiling: 'oct' }),
    clash(a, b) { return tabsOverlap(this.tab(...a), this.tab(...b)); },
    tab(x, y, dir) {
      // out through the edge that faces back along the line, by half a tab and what of the cell's side shows; a
      // diagonal one smaller, so it fits the notch a square would fill between the two octagons beside it
      const [dx, dy] = LINE[dir], len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      const diag = dx !== 0 && dy !== 0, [w, h] = diag ? [0.78, 0.62] : [1, 0.72];
      const apo = isOct(x) ? 1 : D / Math.SQRT2, d = diag ? apo + 0.42 : apo + 0.5 + uy * TAB_SIDE;
      return { x: x - ux * d, y: y - uy * d, rot: Math.atan2(uy, ux) - Math.PI / 2, w, h };
    },
  };
}
