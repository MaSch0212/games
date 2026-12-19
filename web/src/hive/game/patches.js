// Where a patch is drawn, in board units (a cell's radius is 1; odd-q, flat-topped, as the renderer draws): its outer
// edges (the dark border), its inner edges (drawn fainter) and its badge (the number; see badgesOf).

import { RADIUS, clueValue } from '../core/rules.js';

const SQ3 = Math.sqrt(3);
const cx = (board, c) => 1.5 * board.pos[c][0];
const cy = (board, c) => SQ3 * (board.pos[c][1] + 0.5 * (board.pos[c][0] & 1));
/** The corners (k × 60°, clockwise from the right) bounding the edge toward each ring direction (n, ne, se, s, sw, nw). */
const EDGE_CORNERS = [[4, 5], [5, 0], [0, 1], [1, 2], [2, 3], [3, 4]];

/** The edge of cell c toward ring direction i: [x1, y1, x2, y2] at radius r. */
function edge(board, c, i, r = 1) {
  const x = cx(board, c), y = cy(board, c);
  const [k1, k2] = EDGE_CORNERS[i], a1 = (Math.PI / 3) * k1, a2 = (Math.PI / 3) * k2;
  return [x + r * Math.cos(a1), y + r * Math.sin(a1), x + r * Math.cos(a2), y + r * Math.sin(a2)];
}

/**
 * A patch's edges: `outer` where a cell of it meets anything else (another cell, a gap or the border), `inner` once per
 * pair of its own cells that touch.
 * @returns {{ outer: number[][], inner: number[][] }}
 */
export function patchEdges(board, patch) {
  const inside = new Set(patch.cells), outer = [], inner = [];
  for (const c of patch.cells) board.rings[c].forEach((v, i) => {
    if (!inside.has(v)) outer.push(edge(board, c, i));
    else if (v > c) inner.push(edge(board, c, i));
  });
  return { outer, inner };
}

/** How far out a badge outside the comb sits (from its cell's centre), and its clear room. */
const OUT = 1.3, ROOM = 0.95, NEAR = 2.4, CROWDED = 1;
/** Each ring direction's outward normal (n, ne, se, s, sw, nw). */
const NORMAL = [[0, -1], [SQ3 / 2, -0.5], [SQ3 / 2, 0.5], [0, 1], [-SQ3 / 2, 0.5], [-SQ3 / 2, -0.5]];
/** The edge a line clue sits on (its direction's opposite: s on the top edge, se upper-left, sw upper-right). */
const LINE_EDGE = { s: 0, se: 5, sw: 1 };
/** Where a line clue's tab is drawn (as renderer.js tabAt). */
const tabOf = (board, l) => {
  const [nx, ny] = NORMAL[LINE_EDGE[l.dir]], d = SQ3 / 2 + 0.5 - ny * 0.16;
  return { x: cx(board, l.cell) + nx * d, y: cy(board, l.cell) + ny * d };
};
const better = (d, y, x, best) => !best || d < best.d - 1e-9 || (Math.abs(d - best.d) <= 1e-9 && (y < best.y - 1e-9 || (Math.abs(y - best.y) <= 1e-9 && x < best.x)));

/**
 * Where each patch's number is drawn: { x, y } per patch, board units. Tried in turn, each the spot nearest the
 * patch's middle that keeps clear of the line clues' tabs and the numbers already placed:
 *   1. on its border where it meets a gap (outside the comb or a hole), just beyond the edge and clear of every cell
 *      (the upper edges first: the lower ones show the comb's side);
 *   2. on a corner where three of its cells meet;
 *   3. on an edge between two of its cells;
 *   4. on a corner of two of its cells on its border.
 * With none free, the spot furthest from the others: numbers never sit on each other where there is any room.
 * @returns {{ x: number, y: number }[]}
 */
export function badgesOf(board) {
  if (board._badges) return board._badges;
  const taken = board.lines.map((l) => tabOf(board, l));
  const used = new Set(board.lines.map((l) => l.cell * 6 + LINE_EDGE[l.dir]));
  const room = (x, y) => Math.min(Infinity, ...taken.map((t) => Math.hypot(t.x - x, t.y - y)));
  // numbers already on the board (line clues, open cells, badges placed): a badge near one reads as part of it, the
  // more so when they are equal, so a spot pays for each number within NEAR
  const numbers = board.lines.map((l) => ({ ...tabOf(board, l), v: clueValue(board, { kind: 'line', line: l }) }));
  for (let c = 0; c < board.n; c++) {
    if (board.open[c] && (!board.honey[c] || board.mark[c] === RADIUS)) numbers.push({ x: cx(board, c), y: cy(board, c), v: clueValue(board, { kind: 'cell', cell: c }) });
  }
  const crowd = (x, y, v) => numbers.reduce((k, o) => { const r = Math.hypot(o.x - x, o.y - y); return r < NEAR ? k + (NEAR - r) * (o.v === v ? 2 : 1) : k; }, 0);
  // a badge in a gap must not reach over a cell
  const clear = (x, y) => { for (let c = 0; c < board.n; c++) if (Math.hypot(cx(board, c) - x, cy(board, c) - y) < 1.25) return false; return true; };
  const out = board.patches.map((patch) => {
    let mx = 0, my = 0;
    for (const c of patch.cells) { mx += cx(board, c); my += cy(board, c); }
    mx /= patch.cells.length; my /= patch.cells.length;
    const value = patch.cells.reduce((k, c) => k + board.honey[c], 0);
    const inside = new Set(patch.cells);
    /** @type {{ x: number, y: number, d: number }[][]} */
    const tiers = [[], [], [], []];
    for (const c of patch.cells) board.rings[c].forEach((v, i) => {
      if (v >= 0) {
        if (inside.has(v) && v > c) tiers[2].push({ x: (cx(board, c) + cx(board, v)) / 2, y: (cy(board, c) + cy(board, v)) / 2, d: 0 });
        return;
      }
      if (used.has(c * 6 + i)) return;
      const x = cx(board, c) + NORMAL[i][0] * OUT, y = cy(board, c) + NORMAL[i][1] * OUT;
      if (clear(x, y)) tiers[0].push({ x, y, d: NORMAL[i][1] > 0 ? 0.6 : 0 });
    });
    const corners = new Map();
    for (const c of patch.cells) for (let k = 0; k < 6; k++) {
      const x = cx(board, c) + Math.cos((Math.PI / 3) * k), y = cy(board, c) + Math.sin((Math.PI / 3) * k);
      const key = `${x.toFixed(3)},${y.toFixed(3)}`;
      corners.set(key, { x, y, n: (corners.get(key)?.n ?? 0) + 1 });
    }
    for (const { x, y, n } of corners.values()) if (n >= 2) tiers[n >= 3 ? 1 : 3].push({ x, y, d: 0 });
    let best = null;
    const pick = (list) => {
      for (const p of list) {
        if (room(p.x, p.y) < ROOM) continue;
        const k = crowd(p.x, p.y, value), d = Math.hypot(p.x - mx, p.y - my) + p.d + k;
        if (better(d, p.y, p.x, best)) best = { d, x: p.x, y: p.y, k };
      }
    };
    for (const tier of tiers) {
      pick(tier);
      if (best) break;
    }
    // the best spot on the rim still among numbers: a corner where three of its cells meet may read better
    if (best && best.k > CROWDED && tiers[0].length) pick(tiers[1]);
    if (!best) for (const p of tiers.flat()) { const r = room(p.x, p.y); if (!best || r > best.d) best = { d: r, x: p.x, y: p.y }; }
    const at = best ? { x: best.x, y: best.y } : { x: cx(board, patch.cells[0]), y: cy(board, patch.cells[0]) };
    taken.push(at);
    numbers.push({ ...at, v: value });
    return at;
  });
  Object.defineProperty(board, '_badges', { value: out, configurable: true });
  return out;
}

/** The middle of a patch's badge. @returns {{ x: number, y: number }} */
export function badgeAt(board, patch) {
  return badgesOf(board)[board.patches.indexOf(patch)];
}

/** The patch whose badge is within `r` of (x, y), board units (the nearest), or -1. */
export function patchAt(board, x, y, r) {
  let best = -1, bd = r;
  board.patches.forEach((p, i) => { const b = badgeAt(board, p), d = Math.hypot(x - b.x, y - b.y); if (d < bd) { bd = d; best = i; } });
  return best;
}
