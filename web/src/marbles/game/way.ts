// The way a box's marbles take over the empty cells down to the funnel, for the show alone.
import { ways } from '../core/play.js';
import type { Board, State } from '../core/types';

/** The middles of the cells from beside `cell` to below the last row, `S` being the board before the box was opened. A box above a doubler falls straight down through it, past what is there; so does one that has no way of its own as it opens with another. */
export function pathOf(B: Board, S: State, cell: number): [number, number][] {
  const way = ways(B, S).slice(0, B.n), { W, n } = B, half = B.boxes[S.a[B.cells + cell]! - 2]?.half ?? -1, from = new Map([[cell, -1]]), todo = [cell];
  if (half >= 0) { from.set(half, -1); todo.push(half); } // a big box pours from the half that has a way
  const falls = !B.legacy && B.times[cell]! > 1;
  const middle = (c: number): [number, number] => [(c % W) + 0.5, Math.floor(c / W) + 0.5];
  let end = -1;
  if (!falls) for (const c of todo) {
    if (c >= n - W) { end = c; break; }
    if (B.legacy && B.tube[c + W]) { // through a doubler, and on from the cell below it
      const out = c + 2 * W;
      if (out >= n) { from.set(c + W, c); end = c + W; break; }
      if (way[out] && !from.has(out)) { from.set(c + W, c); from.set(out, c + W); todo.push(out); }
    }
    for (const d of [2, 3, 1, 0]) { const o = B.near[c]![d]!; if (o >= 0 && way[o] && !from.has(o)) { from.set(o, c); todo.push(o); } }
  }
  const out: [number, number][] = [];
  if (falls) for (let c = cell + W; c < n; c += W) out.push(middle(c));
  if (end < 0) end = cell;
  for (let c = end; c >= 0 && c !== cell && c !== half; c = from.get(c)!) out.unshift(middle(c));
  return [...out, [(end % W) + 0.5, B.H + 0.02]];
}

/** The bars between joined trays that are seen, each once and from the left, `shown` being the front tray of each lane and `rows` how many are seen behind it. One of the two may still be out of sight: what the other waits for has to show. */
export function couplings(B: Board, shown: number[], rows: number) {
  return B.lanes.flatMap((lane, l) => lane.flatMap((tr, i) => {
    const a = i - shown[l]!, b = tr.other - shown[tr.lane]!;
    return tr.lane > l && a >= 0 && b >= 0 && Math.min(a, b) <= rows ? [{ lane: l, tray: i, to: tr.lane, other: tr.other }] : [];
  }));
}
