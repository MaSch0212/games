// Hive with the keyboard: which cap an arrow key goes to. It goes by the middles of the cells alone, so hexagons,
// octagons with their squares, and blocks of every size work alike; gaps and open cells are jumped over.
import type { parse } from '../core/rules.js';

export type Arrow = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown';
type Board = ReturnType<typeof parse>;
const ARROWS: Arrow[] = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
const WAY: Record<Arrow, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const middles = new WeakMap<Board, [number, number][]>();
function middlesOf(b: Board) {
  let m = middles.get(b);
  if (!m) middles.set(b, m = b.pos.map((_: unknown, c: number) => b.geo.centre(b, c) as [number, number]));
  return m;
}

/** How far the cap `to` is that way (the least is the next one); Infinity: it does not lie that way. */
function cost(b: Board, from: number, to: number, arrow: Arrow): number {
  const m = middlesOf(b), [dx, dy] = WAY[arrow], u = m[to][0] - m[from][0], v = m[to][1] - m[from][1], along = u * dx + v * dy, across = dx ? v : u;
  if (along < 0.01) return Infinity;
  // straight ahead first: what lies further to the side than ahead waits until nothing else is left that way. Of two
  // as near (a hexagon's neighbours) down from one column and up from the next, so a row is kept
  const aside = Math.abs(across), tie = across > 0 === (b.pos[from][0] % 2 === 0) ? 0 : 0.001;
  return along + 1.5 * aside + (aside > along + 0.01 ? 1000 : 0) + tie;
}

/** Where each arrow leads from each cell (-1: nowhere), for the caps as they are. */
type Ways = Int16Array;
/** The cells that `start` leads to; `back`: that lead to `start`. */
function reach(ways: Ways, n: number, start: number, back = false): Uint8Array {
  const seen = new Uint8Array(n), into: number[][] = back ? Array.from({ length: n }, () => []) : [];
  if (back) ways.forEach((to, i) => { if (to >= 0) into[to].push(i >> 2); });
  const todo = [start];
  seen[start] = 1;
  for (let c = todo.pop(); c !== undefined; c = todo.pop()) for (const to of back ? into[c] : ways.subarray(4 * c, 4 * c + 4)) if (to >= 0 && !seen[to]) { seen[to] = 1; todo.push(to); }
  return seen;
}

function waysOf(b: Board, open: ArrayLike<number>): Ways {
  const ways = new Int16Array(4 * b.n).fill(-1), costs = new Float64Array(4 * b.n).fill(Infinity);
  const caps = Array.from({ length: b.n }, (_, c) => c).filter((c) => !open[c]);
  for (let c = 0; c < b.n; c++) ARROWS.forEach((a, i) => { for (const to of caps) {
    const k = to === c ? Infinity : cost(b, c, to, a);
    if (k < costs[4 * c + i]) { costs[4 * c + i] = k; ways[4 * c + i] = to; }
  } });
  // A few caps are never the next one from anywhere. Such a cap takes the arrow that fits it best among those that can be
  // spared: with it, no other cap is lost
  const start = firstCap(b, open);
  if (start === null) return ways;
  const lost = () => { const seen = reach(ways, b.n, start), home = reach(ways, b.n, start, true); return caps.filter((c) => !seen[c] || !home[c]); };
  for (let left = lost(), tries = 0; left.length && tries < caps.length; tries++) {
    const seen = reach(ways, b.n, start);
    const spare = left.filter((to) => !seen[to]).flatMap((to) => caps.filter((c) => seen[c]).flatMap((c) => ARROWS.map((a, i) => ({ at: 4 * c + i, to, more: cost(b, c, to, a) - costs[4 * c + i] })))).filter((x) => x.more < Infinity).sort((x, y) => x.more - y.more);
    const better = spare.some(({ at, to }) => {
      const was = ways[at];
      ways[at] = to;
      const now = lost();
      if (now.length < left.length) { left = now; return true; }
      ways[at] = was;
      return false;
    });
    if (!better) break;
  }
  return ways;
}

let last: { board: Board; open: string; ways: Ways } | undefined; // worked out once per move
export function capStep(board: Board, open: ArrayLike<number>, from: number, arrow: Arrow): number | null {
  const now = Array.from(open).join('');
  if (last?.board !== board || last.open !== now) last = { board, open: now, ways: waysOf(board, open) };
  const to = last.ways[4 * from + ARROWS.indexOf(arrow)];
  return to < 0 ? null : to;
}

/** Where the ring starts: the cap nearest to the middle of the comb. */
export function firstCap(board: Board, open: ArrayLike<number>): number | null {
  const m = middlesOf(board);
  let x = 0, y = 0;
  for (const [u, v] of m) { x += u / board.n; y += v / board.n; }
  let best: number | null = null, least = Infinity;
  for (let c = 0; c < board.n; c++) {
    if (open[c]) continue;
    const [u, v] = m[c], d = Math.hypot(u - x, v - y);
    if (d < least) { least = d; best = c; }
  }
  return best;
}
