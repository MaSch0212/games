// Where a patch is drawn, in board units (a hexagon's radius is 1; the cells' shapes from the board's tiling, as the
// renderer draws them): its outer edges (the dark border), its inner edges (drawn fainter) and its badge (the number;
// see badgesOf).

import { RADIUS, clueValue } from '../core/rules.js';
import { pickCell } from './shape-path.js';

const cx = (board, c) => board.geo.centre(board, c)[0];
const cy = (board, c) => board.geo.centre(board, c)[1];
/** A cell's edges, each { a, b, nb, n } (core/tilings), kept on the board. */
const edgesOf = (board, c) => {
  if (!board._edges) Object.defineProperty(board, '_edges', { value: [], configurable: true });
  return (board._edges[c] ??= board.geo.edges(board, c));
};

/** Edge i of cell c: [x1, y1, x2, y2]. */
function edge(board, c, i) {
  const x = cx(board, c), y = cy(board, c), e = edgesOf(board, c)[i];
  return [x + e.a[0], y + e.a[1], x + e.b[0], y + e.b[1]];
}

/**
 * A patch's edges: `outer` where a cell of it meets anything else (another cell, a gap or the border), `inner` once per
 * pair of its own cells that touch, and `between`, the two cells of each inner edge (the same order).
 * @returns {{ outer: number[][], inner: number[][], between: [number, number][] }}
 */
export function patchEdges(board, patch) {
  const inside = new Set(patch.cells), outer = [], inner = [], between = [];
  for (const c of patch.cells) edgesOf(board, c).forEach(({ nb: v }, i) => {
    if (!inside.has(v)) outer.push(edge(board, c, i));
    else if (v > c) { inner.push(edge(board, c, i)); between.push([c, v]); }
  });
  return { outer, inner, between };
}

/** How far out a badge outside the comb sits (from its edge: a hexagon's centre 1.3 out), and its clear room. */
const OUT = 1.3 - Math.sqrt(3) / 2, ROOM = 0.95, NEAR = 2.4, CROWDED = 1;
/** Where a line clue's tab is drawn (as renderer.js tabAt). */
const tabOf = (board, l) => { const t = board.geo.tab(...(l.at ?? board.pos[l.cell]), l.dir); return { x: t.x, y: t.y }; };
/** The edge of its cell a line clue's tab sits on: the one nearest the tab. */
const lineEdge = (board, l) => {
  const t = tabOf(board, l), x = cx(board, l.cell), y = cy(board, l.cell);
  let best = 0, bd = Infinity;
  edgesOf(board, l.cell).forEach((e, i) => { const d = Math.hypot(x + (e.a[0] + e.b[0]) / 2 - t.x, y + (e.a[1] + e.b[1]) / 2 - t.y); if (d < bd) { bd = d; best = i; } });
  return best;
};
const better = (d, y, x, best) => !best || d < best.d - 1e-9 || (Math.abs(d - best.d) <= 1e-9 && (y < best.y - 1e-9 || (Math.abs(y - best.y) <= 1e-9 && x < best.x)));

/**
 * Where each patch's number is drawn: { x, y } per patch, board units. Tried in turn, each the spot nearest the
 * patch's middle that keeps clear of the line clues' tabs and the numbers already placed:
 *   1. on its border where it meets a gap (outside the comb or a hole), just beyond the edge and clear of every cell
 *      (the upper edges first: the lower ones show the comb's side);
 *   2. octagons only: on the edge between two of its octagons (there a corner of three is a corner of the small
 *      square between them, and a number on it reads as that square's);
 *   3. on a corner where three of its cells meet;
 *   4. on an edge between two of its cells;
 *   5. on a corner of two of its cells on its border.
 * With none free, the spot furthest from the others: numbers never sit on each other where there is any room.
 * @returns {{ x: number, y: number }[]}
 */
export function badgesOf(board) {
  if (board._badges) return board._badges;
  const taken = board.lines.map((l) => tabOf(board, l));
  const used = new Set(board.lines.map((l) => `${l.cell}:${lineEdge(board, l)}`));
  const room = (x, y) => Math.min(Infinity, ...taken.map((t) => Math.hypot(t.x - x, t.y - y)));
  // numbers already on the board (line clues, open cells, badges placed): a badge near one reads as part of it, the
  // more so when they are equal, so a spot pays for each number within NEAR
  const numbers = board.lines.map((l) => ({ ...tabOf(board, l), v: clueValue(board, { kind: 'line', line: l }) }));
  for (let c = 0; c < board.n; c++) {
    if (board.open[c] && (!board.honey[c] || board.mark[c] === RADIUS)) numbers.push({ x: cx(board, c), y: cy(board, c), v: clueValue(board, { kind: 'cell', cell: c }) });
  }
  const crowd = (x, y, v) => numbers.reduce((k, o) => { const r = Math.hypot(o.x - x, o.y - y); return r < NEAR ? k + (NEAR - r) * (o.v === v ? 2 : 1) : k; }, 0);
  // a badge in a gap must not reach over a cell (hexagons: 1.25 from every cell's centre; others: its rim off every cell)
  const clear = board.geo.id === 'hex'
    ? (x, y) => { for (let c = 0; c < board.n; c++) if (Math.hypot(cx(board, c) - x, cy(board, c) - y) < 1.25) return false; return true; }
    : (x, y) => [...Array(12).keys()].every((k) => pickCell(board, x + 0.42 * Math.cos((k * Math.PI) / 6), y + 0.42 * Math.sin((k * Math.PI) / 6)) < 0) && pickCell(board, x, y) < 0;
  const out = board.patches.map((patch) => {
    let mx = 0, my = 0;
    for (const c of patch.cells) { mx += cx(board, c); my += cy(board, c); }
    mx /= patch.cells.length; my /= patch.cells.length;
    const value = patch.cells.reduce((k, c) => k + board.honey[c], 0);
    const inside = new Set(patch.cells);
    const octagon = (c) => board.geo.id === 'oct' && board.geo.outline(board, c).key === 'oct';
    /** @type {{ x: number, y: number, d: number }[][]} */
    const tiers = [[], [], [], [], []];
    const CORNER = 2; // (the tier of a corner where three cells meet)
    for (const c of patch.cells) edgesOf(board, c).forEach(({ a, b, nb: v, n }, i) => {
      const ex = cx(board, c) + (a[0] + b[0]) / 2, ey = cy(board, c) + (a[1] + b[1]) / 2;
      if (v >= 0) {
        if (inside.has(v) && v > c) tiers[octagon(c) && octagon(v) ? 1 : 3].push({ x: ex, y: ey, d: 0 });
        return;
      }
      if (used.has(`${c}:${i}`)) return;
      const x = ex + n[0] * OUT, y = ey + n[1] * OUT;
      if (clear(x, y)) tiers[0].push({ x, y, d: n[1] > 0 ? 0.6 : 0 });
    });
    const corners = new Map();
    for (const c of patch.cells) for (const [px, py] of board.geo.outline(board, c).points) {
      const x = cx(board, c) + px, y = cy(board, c) + py;
      const key = `${x.toFixed(3)},${y.toFixed(3)}`;
      corners.set(key, { x, y, n: (corners.get(key)?.n ?? 0) + 1 });
    }
    for (const { x, y, n } of corners.values()) if (n >= 2) tiers[n >= 3 ? CORNER : 4].push({ x, y, d: 0 });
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
    if (best && best.k > CROWDED && tiers[0].length) pick(tiers[CORNER]);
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
