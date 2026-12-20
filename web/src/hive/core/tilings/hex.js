// Hexagons: flat-topped, in columns, odd columns half a cell lower (odd-q, grid.js). A cell's radius is 1 board unit.
import { DIRS, MAX_H, MAX_W, lineFrom, ring, step, within2 } from '../grid.js';

const SQ3 = Math.sqrt(3);
/** The position a line clue's edge faces (where the clue is drawn). */
const BEHIND = { s: 'n', se: 'nw', sw: 'ne' };
/** A line clue's edge: its outward direction, and how its number turns to read along the line. */
const EDGE = { s: { nx: 0, ny: -1, rot: 0 }, se: { nx: -SQ3 / 2, ny: -0.5, rot: -Math.PI / 3 }, sw: { nx: SQ3 / 2, ny: -0.5, rot: Math.PI / 3 } };
/** Where a line clue's number sits, in cell radii from its cell, to tell clashes (rules.js linesClash). */
const LABEL = { s: [0, -1.25], se: [-1.08, -0.62], sw: [1.08, -0.62] };
/** How far a clue's tab sits out past its edge by the cell's side (renderer.js draws it there). */
const TAB_SIDE = 0.16;
/** The corners, clockwise from the top-left; edge k runs from corner k to k + 1 and faces DIRS[k]. @type {[number, number][]} */
const CORNERS = [240, 300, 0, 60, 120, 180].map((a) => [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]);
/** @type {[number, number][]} */
const NORMALS = CORNERS.map(([x, y], k) => { const [p, q] = CORNERS[(k + 1) % 6]; const mx = (x + p) / 2, my = (y + q) / 2, d = Math.hypot(mx, my); return [mx / d, my / d]; });

/** @param {number} w @param {number} h @returns {import('./index.js').Geometry} */
export function hexGeometry(w, h) {
  /** @param {[number, number]} p */
  const at = (x, y) => /** @type {[number, number]} */ ([1.5 * x, SQ3 * (y + 0.5 * (x & 1))]);
  const cellAt = (board) => (p) => (p ? board.idx[p[1] * w + p[0]] : -1);
  return {
    id: 'hex', w, h, lineDirs: ['s', 'se', 'sw'], maxW: MAX_W, maxH: MAX_H,
    cells(level) {
      const idx = new Int16Array(w * h).fill(-1);
      /** @type {[number, number][]} */
      const pos = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (level.rows[y][x] !== '.') { idx[y * w + x] = pos.length; pos.push([x, y]); }
      return { pos, idx };
    },
    rings: (board) => board.pos.map(([x, y]) => ring(w, h, x, y).map(cellAt(board))),
    radius: (board) => board.pos.map(([x, y]) => within2(w, h, x, y).map(cellAt(board)).filter((c) => c >= 0)),
    lineCells: (board, cell, dir) => lineFrom(w, h, ...board.pos[cell], dir).map(cellAt(board)).filter((c) => c >= 0),
    onLattice: () => true,
    next: (x, y, dir) => step(w, h, x, y, dir),
    cellSteps(board, a, b) {
      const [x1, y1] = board.pos[a], [x2, y2] = board.pos[b], r1 = y1 - ((x1 - (x1 & 1)) >> 1), r2 = y2 - ((x2 - (x2 & 1)) >> 1);
      return Math.max(Math.abs(x1 - x2), Math.abs(r1 - r2), Math.abs(x1 + r1 - x2 - r2));
    },
    // a column keeps x, down-right keeps the cube r, down-left keeps q + r
    lineKeys(board, c, dir) { const [x, y] = board.pos[c], r = y - ((x - (x & 1)) >> 1); return [dir === 's' ? `s${x}` : dir === 'se' ? `se${r}` : `sw${x + r}`]; },
    starts: () => true,
    behind: (x, y, dir) => step(w, h, x, y, BEHIND[dir]),
    positionsAround: (x, y) => /** @type {[number, number][]} */ (DIRS.map((d) => step(w, h, x, y, d)).filter(Boolean)),
    at,
    centre: (board, c) => at(...board.pos[c]),
    outline: () => ({ key: 'hex', points: CORNERS }),
    edges: (board, c) => CORNERS.map((a, k) => ({ a, b: CORNERS[(k + 1) % 6], nb: board.rings[c][k], n: NORMALS[k] })),
    fields: () => ({}),
    clash(a, b) {
      const label = ([x, y, dir]) => { const [px, py] = at(x, y); return [px + LABEL[dir][0], py + LABEL[dir][1]]; };
      const [p, q] = label(a), [r, s] = label(b);
      return Math.hypot(p - r, q - s) < 1.3;
    },
    tab(x, y, dir) {
      const e = EDGE[dir], d = SQ3 / 2 + 0.5 - e.ny * TAB_SIDE, [px, py] = at(x, y);
      return { x: px + e.nx * d, y: py + e.ny * d, rot: e.rot };
    },
  };
}
