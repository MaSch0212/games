// Hive's level format and the meaning of its clues.
//
// A level: { id?, w, h, rows: string[], marks: string[], lines: [x, y, dir, mod][], stars?, tier? }
//   rows[y][x]:  '.' gap, 'e' empty capped, 'E' empty open, 'h' honey capped, 'H' honey open
//   marks[y][x]: on empty cells 'n' a count, 'c' a count whose honey is together {n}, 'a' apart -n-, 'q' hidden ?;
//                on honey cells 'r' shows the honey within two steps, '.' nothing; '.' on gaps
//   lines:       a line clue on cell (x, y), drawn on its top edge ('s': counts down), upper-left edge ('se': counts
//                down-right) or upper-right edge ('sw': counts down-left); mod '' plain, 'c' together, 'a' apart.
//                It counts the honey from its cell (included) to the board's end; gaps on the way are skipped.
//   patches[y][x] (optional): '.' or a letter: the cells of one letter are a patch, one connected group of two or more
//                cells; its number (drawn on the inner edge nearest its middle) counts the honey in it.
import { blockErrors } from './tilings/blocks.js';
import { geometryOf } from './tilings/index.js';

/** Clue marks (Board.mark, Line.mod). */
export const NONE = 0, PLAIN = 1, TOGETHER = 2, APART = 3, HIDDEN = 4, RADIUS = 5;
const MARK_OF = { '.': NONE, n: PLAIN, c: TOGETHER, a: APART, q: HIDDEN, r: RADIUS };
const MARK_CH = ['.', 'n', 'c', 'a', 'q', 'r'];
const MOD_OF = { '': PLAIN, c: TOGETHER, a: APART };
const MOD_CH = { [PLAIN]: '', [TOGETHER]: 'c', [APART]: 'a' };
/** On hexagons, the position beyond a line clue's edge (where the clue is drawn). @type {Record<string, string>} */
export const BEHIND = { s: 'n', se: 'nw', sw: 'ne' };

const HEX = geometryOf({ w: 1, h: 1 });
/**
 * Whether two line clues' numbers would sit on each other: the generator never makes such a pair and the editor never
 * offers one. Hexagons (no geometry given): on one cell, the top clue clashes with either side one; the sides do not.
 * @param {[number, number, string]} a @param {[number, number, string]} b @param {import('./tilings/index.js').Geometry} [geo]
 */
export function linesClash(a, b, geo = HEX) {
  return geo.clash(a, b);
}

/** The position a line clue's edge faces (on the board, or null). */
export function behindOf(board, line) {
  const [x, y] = line.at ?? board.pos[line.cell];
  return board.geo.behind(x, y, line.dir);
}

/** Whether a line clue starts at a hole: the gap behind its edge does not reach the board's border. */
export function atHole(board, line) {
  const p = behindOf(board, line);
  return !!p && board.idx[p[1] * board.w + p[0]] < 0 && !outsideOf(board)[p[1] * board.w + p[0]];
}

/** Gaps that reach the board's border through other gaps (a gap not among them is a hole). Kept on the board. */
export function outsideOf(board) {
  if (board._outside) return board._outside;
  const { w, h } = board;
  const out = new Uint8Array(w * h);
  const gap = (i) => board.idx[i] < 0;
  const stack = [];
  // positions no cell could stand on are outside: they are no gaps, and never close a hole
  for (let i = 0; i < w * h; i++) if (!board.geo.onLattice(i % w, Math.floor(i / w))) out[i] = 1;
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if ((x === 0 || y === 0 || x === w - 1 || y === h - 1) && gap(y * w + x)) stack.push(y * w + x);
  while (stack.length) {
    const i = /** @type {number} */ (stack.pop());
    if (out[i]) continue;
    out[i] = 1;
    for (const [p, q] of board.geo.positionsAround(i % w, Math.floor(i / w))) if (gap(q * w + p)) stack.push(q * w + p);
  }
  return (board._outside = out);
}

/**
 * The level as arrays: cells numbered 0..n-1 row by row. idx: position (y * w + x) -> cell or -1. rings[c]: the six
 * ring entries (cell or -1); radius[c]: the cells within two steps; lines: { cell, dir, mod, at (its start), cells }.
 */
export function parse(level) {
  const { w, h } = level;
  const geo = geometryOf(level);
  const { idx, pos } = geo.cells(level);
  const n = pos.length;
  const honey = new Uint8Array(n), open = new Uint8Array(n), mark = new Uint8Array(n);
  pos.forEach(([x, y], c) => {
    const ch = level.rows[y][x];
    honey[c] = ch === 'h' || ch === 'H' ? 1 : 0;
    open[c] = ch === 'E' || ch === 'H' ? 1 : 0;
    mark[c] = MARK_OF[level.marks?.[y]?.[x] ?? '.'] ?? NONE;
  });
  /** @type {{ cell: number, dir: string, mod: number, at?: [number, number], cells: number[] }[]} */
  const lines = [];
  /** @type {{ id: string, cells: number[] }[]} */
  const patches = [];
  const byId = new Map();
  if (level.patches) pos.forEach(([x, y], c) => {
    const id = level.patches[y]?.[x];
    if (!id || !PATCH_ID.test(id)) return;
    if (!byId.has(id)) { byId.set(id, { id, cells: [] }); patches.push(byId.get(id)); }
    byId.get(id).cells.push(c);
  });
  const board = { w, h, n, idx, pos, honey, open, mark, rings: /** @type {number[][]} */ ([]), radius: /** @type {number[][]} */ ([]), lines, patches, geo, tiling: geo.id };
  board.rings = geo.rings(board);
  board.radius = geo.radius(board);
  board.lines = (level.lines || []).map(([x, y, dir, mod]) => makeLine(board, idx[y * w + x], dir, MOD_OF[mod] ?? PLAIN, [x, y]));
  return board;
}

const PATCH_ID = /^[a-zA-Z]$/;
/** A cell's centre in board units. @returns {[number, number]} */
const centre = (board, c) => board.geo.centre(board, c);

/** Whether a patch's cells form one connected group. */
export function patchConnected(board, patch) {
  const inside = new Set(patch.cells), seen = new Set([patch.cells[0]]), todo = [patch.cells[0]];
  while (todo.length) for (const v of board.rings[todo.pop()]) if (inside.has(v) && !seen.has(v)) { seen.add(v); todo.push(v); }
  return seen.size === inside.size;
}

/**
 * The two cells whose shared edge carries a patch's number: the inner edge nearest the patch's middle (the mean of its
 * cell centres); on a tie the topmost, then the leftmost. Null for a patch with no inner edge.
 * @returns {[number, number] | null}
 */
export function patchBadge(board, patch) {
  const inside = new Set(patch.cells);
  let mx = 0, my = 0;
  for (const c of patch.cells) { const [x, y] = centre(board, c); mx += x; my += y; }
  mx /= patch.cells.length; my /= patch.cells.length;
  let best = null, bd = Infinity, by = 0, bx = 0;
  for (const a of patch.cells) for (const b of board.rings[a]) {
    if (b <= a || !inside.has(b)) continue;
    const [ax, ay] = centre(board, a), [cx, cy] = centre(board, b);
    const x = (ax + cx) / 2, y = (ay + cy) / 2, d = Math.hypot(x - mx, y - my);
    if (d < bd - 1e-9 || (Math.abs(d - bd) <= 1e-9 && (y < by - 1e-9 || (Math.abs(y - by) <= 1e-9 && x < bx)))) { best = [a, b]; bd = d; by = y; bx = x; }
  }
  return best;
}

/** A line clue on `cell` counting along `dir`. */
export function makeLine(board, cell, dir, mod = PLAIN, at = board.pos[cell]) {
  return { cell, dir, mod, at: /** @type {[number, number]} */ ([...at]), cells: board.geo.lineCells(board, cell, dir, at) };
}

/** The level JSON of a board (keeps id, stars and tier when given in `extra`). */
export function serialize(board, extra = {}) {
  const rows = [], marks = [];
  for (let y = 0; y < board.h; y++) {
    let r = '', m = '';
    for (let x = 0; x < board.w; x++) {
      const c = board.idx[y * board.w + x];
      if (c < 0) { r += '.'; m += '.'; continue; }
      r += board.honey[c] ? (board.open[c] ? 'H' : 'h') : board.open[c] ? 'E' : 'e';
      const [px, py] = board.pos[c];
      m += px === x && py === y ? MARK_CH[board.mark[c]] : '.';
    }
    rows.push(r);
    marks.push(m);
  }
  const lines = board.lines.map((l) => [...(l.at ?? board.pos[l.cell]), l.dir, MOD_CH[l.mod]]);
  const out = { ...extra, ...board.geo.fields(board), w: board.w, h: board.h, rows, marks, lines, patches: /** @type {string[] | undefined} */ (undefined) };
  delete out.patches; // only a level with patches has the key
  if (board.patches?.length) {
    const grid = Array.from({ length: board.h }, () => Array(board.w).fill('.'));
    for (const p of board.patches) for (const c of p.cells) { const [x, y] = board.pos[c]; grid[y][x] = p.id; }
    out.patches = grid.map((r) => r.join(''));
  }
  return out;
}

/** @returns {number[]} */
export const ringCells = (board, c) => board.rings[c];
/** @returns {number[]} */
export const radiusCells = (board, c) => board.radius[c];

/** The cells a clue counts: { kind: 'cell', cell } or { kind: 'line', line }. */
export function clueCells(board, clue) {
  if (clue.kind === 'line') return clue.line.cells;
  return board.honey[clue.cell] ? board.radius[clue.cell] : board.rings[clue.cell].filter((c) => c >= 0);
}

/** The number a clue shows. */
export function clueValue(board, clue) {
  let k = 0;
  for (const c of clueCells(board, clue)) k += board.honey[c];
  return k;
}

/** The clue's mark: PLAIN, TOGETHER, APART, HIDDEN or RADIUS. */
export const clueMod = (board, clue) => (clue.kind === 'line' ? clue.line.mod : board.mark[clue.cell]);

/** Whether the honey positions form one run (0 or 1 honey: yes). On a ring the run may wrap around. */
export function isTogether(flags, circular) {
  const n = flags.length;
  let k = 0;
  for (const f of flags) k += f ? 1 : 0;
  if (k <= 1) return true;
  if (k === n) return true;
  let starts = 0;
  for (let i = 0; i < n; i++) {
    const prev = i === 0 ? (circular ? flags[n - 1] : 0) : flags[i - 1];
    if (flags[i] && !prev) starts++;
  }
  return starts === 1;
}

/** The order a clue's run mark judges: the ring's six positions (a gap is never honey), or the line's cells. */
export function runFlags(board, clue, isHoney = (c) => board.honey[c] === 1) {
  if (clue.kind === 'line') return clue.line.cells.map(isHoney);
  return board.rings[clue.cell].map((c) => c >= 0 && isHoney(c));
}

/** Whether the clue's run mark holds for the board's honey (true for plain and hidden counts). */
export function clueHolds(board, clue) {
  const mod = clueMod(board, clue);
  if (mod !== TOGETHER && mod !== APART) return true;
  const together = isTogether(runFlags(board, clue), clue.kind === 'cell');
  return mod === TOGETHER ? together : !together;
}

/** What is wrong with a level: 'size', 'empty', 'mark', 'lineEdge', 'apartSmall', 'run', 'patchShape', 'patchGap'. */
export function levelErrors(level) {
  const errs = new Set();
  const { w, h } = level;
  let geo;
  try { geo = geometryOf(level); } catch { return ['tiling']; }
  if (!(w >= 1 && h >= 1 && w <= geo.maxW && h <= geo.maxH) || level.rows?.length !== h || level.rows.some((r) => r.length !== w) || level.marks?.length !== h || level.marks.some((r) => r.length !== w)) {
    return ['size'];
  }
  if (level.patches && (level.patches.length !== h || level.patches.some((r) => r.length !== w || /[^.a-zA-Z]/.test(r)))) return ['size'];
  if (level.blocks && (geo.id !== 'blocks' || level.blocks.length !== h || level.blocks.some((r) => r.length !== w || /[^.a-zA-Z]/.test(r)))) return ['size'];
  const b = parse(level);
  if (geo.id === 'oct') for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((x & 1) !== (y & 1) && level.rows[y][x] !== '.') errs.add('parity');
  if (geo.id === 'blocks') for (const e of blockErrors(level, b)) errs.add(e);
  if (level.patches) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (level.patches[y][x] !== '.' && level.rows[y][x] === '.') errs.add('patchGap');
    for (const p of b.patches) if (p.cells.length < 2 || !patchConnected(b, p)) errs.add('patchShape');
  }
  if (!b.n) errs.add('empty');
  for (let c = 0; c < b.n; c++) {
    const m = level.marks[b.pos[c][1]][b.pos[c][0]];
    const ok = b.honey[c] ? m === '.' || m === 'r' : 'ncaq'.includes(m);
    if (!ok) errs.add('mark');
    else if (!b.honey[c]) checkRun(b, { kind: 'cell', cell: c });
  }
  for (const [x, y, dir] of level.lines || []) {
    const c = x >= 0 && y >= 0 && x < w && y < h ? b.idx[y * w + x] : -1;
    const ok = geo.lineDirs.includes(dir) && geo.starts(x, y, dir), behind = c >= 0 && ok ? geo.behind(x, y, dir) : null;
    if (c < 0 || !ok || (behind && b.idx[behind[1] * w + behind[0]] >= 0)) errs.add('lineEdge');
  }
  for (const line of b.lines) if (line.cell >= 0) checkRun(b, { kind: 'line', line });
  return [...errs];

  function checkRun(board, clue) {
    const mod = clueMod(board, clue);
    if (mod === APART && clueValue(board, clue) < 2) errs.add('apartSmall');
    else if (!clueHolds(board, clue)) errs.add('run');
  }
}
