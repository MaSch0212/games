// A block held by a finger, the mouse or the arrow keys: it follows through every place it can get to, round corners too,
// leans a little into the free side, and goes out as soon as it is pushed into an open exit of its colour, or when it is let
// go while it leans into one. Without a canvas: the renderer draws what `at` says, the game makes the move that comes out.
import { DX, DY } from '../core/board.js';
import { movable, occupancy, reach, waysOut } from '../core/play.js';
import type { Board, Lane, Move, State } from '../core/types';

/** How far (of a cell) a block has to be pushed into its exit to go out, and how far it leans at most. */
export const OUT_AT = 0.5, LEAN = 0.45;
/** How far it has to lean into its exit to go out when it is let go: less than this is a finger not quite still, and it stays. */
export const LET_OUT_AT = 0.2;

export type Hold = ReturnType<typeof hold>;

/** Takes hold of block `b`, or null when it cannot move now. */
export function hold(B: Board, S: State, b: number) {
  if (S.pos[b]! < 0 || !movable(B, S, b)) return null;
  const { W } = B, occ = occupancy(B, S), from = new Int16Array(B.n).fill(-1), places = new Set(reach(B, S, b, occ, from)), first = S.pos[b]!, gates = new Set(B.exits.flatMap((e) => e.cells));
  let cur = first;
  /** pushed into an exit that does not take it, and told so once */
  let refused = false, knocked = false;
  /** where it is drawn, cells from the grid's corner */
  let at: [number, number] = [cur % W, Math.floor(cur / W)];
  const ways = (p = cur): Lane[] => waysOut(B, S, b, p, occ);
  const out = (dir: number): Move => [b, cur, dir];
  const xy = (p: number): [number, number] => [p % W, Math.floor(p / W)];
  /** Whether an exit stands right beside the block on that side. */
  const atExit = (dir: number) => B.blocks[b]!.cells.some((o) => gates.has(cur + o + DX[dir]! + DY[dir]! * W));
  const far = (p: number, x: number, y: number) => Math.hypot((p % W) - x, Math.floor(p / W) - y);
  /** The next place on the way from `cur` towards (x, y): always a neighbour, so it never jumps over anything. */
  function follow(x: number, y: number) {
    for (;;) {
      let best = cur, d = far(cur, x, y) - 0.02;
      for (let k = 0; k < 4; k++) { const p = cur + DX[k]! + DY[k]! * W; if (places.has(p) && far(p, x, y) < d) { best = p; d = far(p, x, y); } }
      if (best === cur) break;
      cur = best;
    }
    // stuck behind a corner while the finger is already where the block can be: it goes round to it
    const under = Math.round(y) * W + Math.round(x);
    if (under !== cur && places.has(under) && far(under, x, y) < 0.45 && far(cur, x, y) > 0.9) cur = under;
  }
  return {
    b, dir: 0,
    /** The pointer moved the block's corner to (x, y), in cells: the move out when it was pushed through an exit. */
    to(x: number, y: number): Move | null {
      follow(x, y);
      const [cx, cy] = xy(cur), dx = x - cx, dy = y - cy;
      const lanes = ways();
      for (const l of lanes) if (dx * DX[l.dir]! + dy * DY[l.dir]! > OUT_AT) return out(l.dir);
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0, push = Math.max(Math.abs(dx), Math.abs(dy));
      const against = push > OUT_AT && atExit(dir) && !places.has(cur + DX[dir]! + DY[dir]! * W);
      if (against && !refused) knocked = true;
      refused = against || (refused && push > OUT_AT / 2); // (once more only after it was pulled back)
      const lean = (d: number, along: number) => { // a little way towards a free place or an exit
        const k = along ? (d > 0 ? 2 : 0) : d > 0 ? 1 : 3;
        return places.has(cur + DX[k]! + DY[k]! * W) || lanes.some((l) => l.dir === k) ? Math.max(-LEAN, Math.min(LEAN, d)) : Math.max(-0.06, Math.min(0.06, d));
      };
      const lx = lean(dx, 0), ly = lean(dy, 1);
      // along one side only, else a corner would cut into what stands beside
      at = Math.abs(lx) >= Math.abs(ly) ? [cx + lx, cy] : [cx, cy + ly];
      return null;
    },
    /** One step with the arrow keys: 'step', 'blocked', or the move out through an exit. */
    step(dir: number): Move | 'step' | 'blocked' {
      const p = cur + DX[dir]! + DY[dir]! * W;
      if (places.has(p)) { cur = p; at = xy(p); return 'step'; }
      return ways().some((l) => l.dir === dir) ? out(dir) : 'blocked';
    },
    /** Whether it was just pushed into an exit that does not take it: said once a push. */
    knocks: () => { const k = knocked; knocked = false; return k; },
    atExit,
    /** Let go: the move (out, when it leans into an exit that takes it), or null when it is back where it was. */
    drop(): Move | null {
      const [cx, cy] = xy(cur), lane = ways().find((l) => (at[0] - cx) * DX[l.dir]! + (at[1] - cy) * DY[l.dir]! > LET_OUT_AT);
      return lane ? out(lane.dir) : cur === first ? null : [b, cur];
    },
    at: () => at,
    place: () => cur,
    /** The exits it could leave through from here. */
    exits: () => ways().map((l) => l.exit),
    /** The way from where it stood to a place, both included. */
    path(p = cur) { const way = [p]; while (way[0] !== first && from[way[0]!]! >= 0 && way.length < B.n) way.unshift(from[way[0]!]!); return way; },
  };
}
