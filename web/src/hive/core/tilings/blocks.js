// Blocks: a grid of square units, a cell 1 × 1 up to 3 × 3 units (BLOCK_SIZES). The level's `blocks` rows hold '.' for a
// 1 × 1 cell or a letter: the units of one letter that touch by an edge are one block (letters repeat for blocks apart).
// A block's state, mark and patch letter sit on its top-left unit (its anchor). Neighbours touch by an edge or a corner.
// Line clues count down a column or along a row; a block counts once in each it covers.

import { tabsOverlap } from './tabs.js';

/** The block sizes, w × h in units. */
export const BLOCK_SIZES = [[1, 1], [1, 2], [2, 1], [1, 3], [3, 1], [2, 2], [2, 3], [3, 2], [3, 3]];
/** A unit's side in board units (a hexagon's radius is 1). */
export const UNIT = 1.6;
const TAB_SIDE = 0.16;
const KING = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** @param {number} w @param {number} h @returns {import('./index.js').Geometry} */
export function blocksGeometry(w, h) {
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const cellAt = (board, x, y) => (on(x, y) ? board.idx[y * w + x] : -1);
  /** a cell's size in units, read from idx */
  const span = (board, c) => {
    const [x, y] = board.pos[c];
    let bw = 1, bh = 1;
    while (cellAt(board, x + bw, y) === c) bw++;
    while (cellAt(board, x, y + bh) === c) bh++;
    return [bw, bh];
  };
  /** the units around a cell's rectangle, clockwise from the one above its top-left unit */
  const perimeter = (board, c) => {
    const [x0, y0] = board.pos[c], [bw, bh] = span(board, c), x1 = x0 + bw - 1, y1 = y0 + bh - 1, out = [];
    for (let x = x0; x <= x1 + 1; x++) out.push([x, y0 - 1]);
    for (let y = y0; y <= y1 + 1; y++) out.push([x1 + 1, y]);
    for (let x = x1; x >= x0 - 1; x--) out.push([x, y1 + 1]);
    for (let y = y1; y >= y0 - 1; y--) out.push([x0 - 1, y]);
    return out;
  };
  const around = (x, y) => /** @type {[number, number][]} */ (KING.map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => on(a, b)));
  const at = (x, y) => /** @type {[number, number]} */ ([x * UNIT, y * UNIT]);
  return {
    id: 'blocks', w, h, lineDirs: ['s', 'e'], maxW: 33, maxH: 17,
    cells(level) {
      const idx = new Int16Array(w * h).fill(-1);
      /** @type {[number, number][]} */
      const pos = [];
      const letter = (x, y) => level.blocks?.[y]?.[x] ?? '.';
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (level.rows[y][x] === '.' || idx[y * w + x] >= 0) continue;
        const c = pos.length, ch = letter(x, y);
        pos.push([x, y]);
        idx[y * w + x] = c;
        if (ch === '.') continue;
        for (const todo = [[x, y]]; todo.length;) {
          const [a, b] = /** @type {number[]} */ (todo.pop());
          for (const [p, q] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) {
            if (!on(p, q) || idx[q * w + p] >= 0 || level.rows[q][p] === '.' || letter(p, q) !== ch) continue;
            idx[q * w + p] = c;
            todo.push([p, q]);
          }
        }
      }
      return { pos, idx };
    },
    rings: (board) => board.pos.map((_, c) => {
      const out = [];
      for (const [x, y] of perimeter(board, c)) { const k = cellAt(board, x, y); if (out[out.length - 1] !== k) out.push(k); }
      if (out.length > 1 && out[0] === out[out.length - 1]) out.pop();
      return out;
    }),
    radius(board) {
      // nodes: cells, and each gap unit on its own; steps between units that touch by an edge or a corner
      const node = (x, y) => { const k = board.idx[y * w + x]; return k >= 0 ? k : -1 - (y * w + x); };
      const unitsOf = (v) => {
        if (v < 0) { const i = -1 - v; return [[i % w, Math.floor(i / w)]]; }
        const [x0, y0] = board.pos[v], [bw, bh] = span(board, v), out = [];
        for (let y = y0; y < y0 + bh; y++) for (let x = x0; x < x0 + bw; x++) out.push([x, y]);
        return out;
      };
      return board.pos.map((_, c) => {
        const seen = new Set([c]), out = [];
        let front = [c];
        for (let d = 0; d < 2; d++) {
          const next = [];
          for (const v of front) for (const [x, y] of unitsOf(v)) for (const [p, q] of around(x, y)) {
            const u = node(p, q);
            if (seen.has(u)) continue;
            seen.add(u);
            next.push(u);
            if (u >= 0) out.push(u);
          }
          front = next;
        }
        return out.sort((a, b) => a - b);
      });
    },
    lineCells(board, cell, dir, from = board.pos[cell]) {
      const [dx, dy] = dir === 'e' ? [1, 0] : [0, 1], out = [];
      for (let [x, y] = from; on(x, y); x += dx, y += dy) { const k = board.idx[y * w + x]; if (k >= 0 && out[out.length - 1] !== k) out.push(k); }
      return out;
    },
    onLattice: () => true,
    next(x, y, dir) { const [p, q] = dir === 'e' ? [x + 1, y] : [x, y + 1]; return on(p, q) ? [p, q] : null; },
    cellSteps(board, a, b) {
      // king steps between the nearest units of the two rectangles
      const [ax, ay] = board.pos[a], [aw, ah] = span(board, a), [bx, by] = board.pos[b], [bw, bh] = span(board, b);
      const dx = Math.max(0, bx - (ax + aw - 1), ax - (bx + bw - 1)), dy = Math.max(0, by - (ay + ah - 1), ay - (by + bh - 1));
      return Math.max(dx, dy);
    },
    lineKeys(board, c, dir) {
      const [x, y] = board.pos[c], [bw, bh] = span(board, c);
      return dir === 's' ? Array.from({ length: bw }, (_, i) => `s${x + i}`) : Array.from({ length: bh }, (_, i) => `e${y + i}`);
    },
    starts: () => true,
    behind(x, y, dir) { const [p, q] = dir === 'e' ? [x - 1, y] : [x, y - 1]; return on(p, q) ? [p, q] : null; },
    positionsAround: around,
    at,
    centre(board, c) { const [x, y] = board.pos[c], [bw, bh] = span(board, c); return at(x + (bw - 1) / 2, y + (bh - 1) / 2); },
    outline(board, c) {
      const [bw, bh] = span(board, c), a = (bw * UNIT) / 2, b = (bh * UNIT) / 2;
      return { key: `b${bw}x${bh}`, points: [[-a, -b], [a, -b], [a, b], [-a, b]] };
    },
    edges(board, c) {
      // one edge per unit of side, clockwise from the top-left corner, each with the cell across it
      const [x0, y0] = board.pos[c], [bw, bh] = span(board, c), a = (bw * UNIT) / 2, b = (bh * UNIT) / 2, out = [];
      for (let i = 0; i < bw; i++) out.push({ a: [-a + i * UNIT, -b], b: [-a + (i + 1) * UNIT, -b], nb: cellAt(board, x0 + i, y0 - 1), n: [0, -1] });
      for (let i = 0; i < bh; i++) out.push({ a: [a, -b + i * UNIT], b: [a, -b + (i + 1) * UNIT], nb: cellAt(board, x0 + bw, y0 + i), n: [1, 0] });
      for (let i = bw - 1; i >= 0; i--) out.push({ a: [-a + (i + 1) * UNIT, b], b: [-a + i * UNIT, b], nb: cellAt(board, x0 + i, y0 + bh), n: [0, 1] });
      for (let i = bh - 1; i >= 0; i--) out.push({ a: [-a, -b + (i + 1) * UNIT], b: [-a, -b + i * UNIT], nb: cellAt(board, x0 - 1, y0 + i), n: [-1, 0] });
      return /** @type {{ a: [number, number], b: [number, number], nb: number, n: [number, number] }[]} */ (out);
    },
    clash(a, b) { return tabsOverlap(this.tab(...a), this.tab(...b)); },
    tab(x, y, dir) {
      const [px, py] = at(x, y);
      if (dir === 'e') { const d = UNIT / 2 + 0.5; return { x: px - d, y: py, rot: -Math.PI / 2 }; }
      return { x: px, y: py - (UNIT / 2 + 0.5 + TAB_SIDE), rot: 0 };
    },
    fields(board) {
      // re-letter the blocks in cell order, a letter apart from every block it touches by an edge
      const grid = Array.from({ length: h }, () => Array(w).fill('.')), letterOf = new Map();
      let next = 0;
      board.pos.forEach(([x, y], c) => {
        const [bw, bh] = span(board, c);
        if (bw === 1 && bh === 1) return;
        const near = new Set();
        for (const e of this.edges(board, c)) if (letterOf.has(e.nb)) near.add(letterOf.get(e.nb));
        let k = next;
        while (near.has(LETTERS[k % LETTERS.length])) k++;
        const ch = LETTERS[k % LETTERS.length];
        next = (k + 1) % LETTERS.length;
        letterOf.set(c, ch);
        for (let j = y; j < y + bh; j++) for (let i = x; i < x + bw; i++) grid[j][i] = ch;
      });
      return { tiling: 'blocks', blocks: grid.map((r) => r.join('')) };
    },
  };
}

/** What is wrong with a blocks level's `blocks` rows: 'size', 'block' (not one allowed rectangle, units unlike, on a gap). */
export function blockErrors(level, board) {
  const { w, h } = level, errs = new Set();
  if (!level.blocks) return [];
  if (level.blocks.length !== h || level.blocks.some((r) => r.length !== w || /[^.a-zA-Z]/.test(r))) return ['size'];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (level.blocks[y][x] !== '.' && level.rows[y][x] === '.') errs.add('block');
  for (let c = 0; c < board.n; c++) {
    const [x0, y0] = board.pos[c];
    let units = 0, x1 = x0, y1 = y0, x2 = x0;
    for (let i = 0; i < w * h; i++) if (board.idx[i] === c) { units++; x1 = Math.max(x1, i % w); x2 = Math.min(x2, i % w); y1 = Math.max(y1, Math.floor(i / w)); }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (x2 !== x0 || units !== bw * bh || !BLOCK_SIZES.some(([a, b]) => a === bw && b === bh)) { errs.add('block'); continue; }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (level.rows[y][x] !== level.rows[y0][x0]) errs.add('block');
      if ((x !== x0 || y !== y0) && (level.marks[y][x] !== '.' || (level.patches && level.patches[y][x] !== '.'))) errs.add('mark');
    }
  }
  return [...errs];
}
