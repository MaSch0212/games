// A level in play: where the blocks are, what they can do, and what a move does (board.js has the rules' data).
//
// A state is { pos, skin, used, moves, out }:
//   pos    where each block's corner is (-1: it has left)
//   skin   each block's colour * 8 + the colour below it
//   used   how many blocks each exit has taken (only counted exits)
//   moves, out   moves made, blocks that have left
// A move is [block, place] or, when the block goes through an exit from there, [block, place, direction].
/** @param {import('./types').Board} B @returns {import('./types').State} */
export function start(B) {
  return {
    pos: Int16Array.from(B.blocks, (b) => b.at), skin: Uint8Array.from(B.blocks, (b) => b.color * 8 + b.inner),
    used: new Uint8Array(B.exits.length), moves: 0, out: 0,
  };
}
/** @param {import('./types').State} S @returns {import('./types').State} */
export const copy = (S) => ({ pos: S.pos.slice(), skin: S.skin.slice(), used: S.used.slice(), moves: S.moves, out: S.out });
export const colorOf = (S, b) => S.skin[b] >> 3;

export const isWon = (B, S) => S.out === B.need;
/** A block whose moves have run out while it is still there: the level is lost. -1: none. */
export const burnt = (B, S) => (B.fuses ? B.blocks.findIndex((b, i) => b.fuse && S.pos[i] >= 0 && S.moves >= b.fuse) : -1);

/** How many keys are still on the field. */
export const keysLeft = (B, S) => { let n = 0; for (let i = 0; i < B.blocks.length; i++) if (B.blocks[i].key && S.pos[i] >= 0) n++; return n; };
/** How many more blocks have to leave before the block thaws. */
export const iceLeft = (B, S, b) => Math.max(0, B.blocks[b].ice - S.out);
export const lockedNow = (B, S, b) => B.blocks[b].lock && keysLeft(B, S) > 0;
/** Whether the block can be moved at all: it is there, no crate, not frozen, not locked. */
export const movable = (B, S, b) => S.pos[b] >= 0 && !B.blocks[b].crate && iceLeft(B, S, b) === 0 && !lockedNow(B, S, b);

export const exitColor = (B, S, e) => (B.exits[e].other && S.out % 2 ? B.exits[e].other : B.exits[e].color);
/** Whether an exit lets blocks through now (a shutter that is up, a counted one that still takes some, a frozen one that has thawed, a locked one without a key left). */
export function exitOpen(B, S, e) {
  const x = B.exits[e];
  if (x.shutter) return (x.shutter === 'o') === (S.moves % 2 === 0);
  if (x.lock) return keysLeft(B, S) === 0;
  return S.out >= x.ice && (!x.count || S.used[e] < x.count);
}

/** The field with the blocks on it: 0 free, 1 wall, else the block's index + 2. */
export function occupancy(B, S, into = new Uint8Array(B.n)) {
  into.set(B.walls);
  for (let b = 0; b < S.pos.length; b++) {
    const p = S.pos[b], { cells } = B.blocks[b];
    if (p >= 0) for (let i = 0; i < cells.length; i++) into[p + cells[i]] = b + 2;
  }
  return into;
}

// (scratch of reach: a cell is seen when it holds the current stamp)
const queue = new Int16Array(256), seen = new Uint32Array(256);
let stamp = 0;
/**
 * Where a block can be dragged, as a list of places (its own first), and how it gets there: `from` (when given, an
 * Int16Array of the board's size) is filled with the place before each. It does not ask whether the block is movable.
 * @param {import('./types').Board} B @param {import('./types').State} S @param {number} b @param {Uint8Array} occ @param {Int16Array | null} from
 * @returns {number[]}
 */
export function reach(B, S, b, occ, from = null) {
  const block = B.blocks[b], { cells } = block, { W, mat, mats } = B, me = b + 2, color = colorOf(S, b), out = [S.pos[b]];
  stamp++;
  // only the cells in front enter new ones (mats: a block painted on one of another colour does not get on there)
  const { edges } = B.shapes[block.shape], first = block.axis === 'v' ? 2 : 0, last = block.axis === 'h' ? 2 : 4;
  let head = 0, tail = 0;
  queue[tail++] = S.pos[b];
  seen[S.pos[b]] = stamp;
  if (from) from[S.pos[b]] = -1;
  while (head < tail) {
    const p = queue[head++];
    next: for (let s = first; s < last; s++) {
      const q = p + (s === 0 ? 1 : s === 1 ? -1 : s === 2 ? W : -W);
      if (q < 0 || seen[q] === stamp) continue;
      const front = mats ? cells : edges[s];
      for (let i = 0; i < front.length; i++) {
        const c = q + front[i], o = occ[c];
        if ((o !== 0 && o !== me) || (mats && mat[c] && mat[c] !== color)) continue next;
      }
      seen[q] = stamp;
      if (from) from[q] = p;
      queue[tail++] = q;
      out.push(q);
    }
  }
  return out;
}

/**
 * The ways out for block b from place p, now: the lanes of its shape there that are free and lead to an open exit of its colour.
 * @param {import('./types').Board} B @param {import('./types').State} S @param {number} b @param {number} p @param {Uint8Array} occ @returns {import('./types').Lane[]}
 */
export function waysOut(B, S, b, p, occ) {
  const block = B.blocks[b], lanes = B.shapes[block.shape].lanes[p], color = colorOf(S, b);
  if (!lanes || !color) return [];
  return lanes.filter((l) => {
    if (block.axis && (block.axis === 'h') !== (l.dir % 2 === 1)) return false;
    if (exitColor(B, S, l.exit) !== color || !exitOpen(B, S, l.exit)) return false;
    return l.cells.every((c) => (occ[c] === 0 || occ[c] === b + 2) && (!B.mat[c] || B.mat[c] === color));
  });
}

/** Whether a way out is free for block b, wherever it is: false saves asking how far it can be dragged. */
export function wayFree(B, S, b, occ) {
  const block = B.blocks[b], { ways } = B.shapes[block.shape], { cells } = block, color = colorOf(S, b), me = b + 2;
  next: for (let k = 0; k < ways.length; k++) {
    const { p, lane } = ways[k], x = B.exits[lane.exit];
    // (most fail here: what is asked first costs least)
    if ((x.color !== color && x.other !== color) || (block.axis && (block.axis === 'h') !== (lane.dir % 2 === 1))) continue;
    for (let i = 0; i < cells.length; i++) { const o = occ[p + cells[i]]; if (o !== 0 && o !== me) continue next; }
    for (let i = 0; i < lane.cells.length; i++) { const o = occ[lane.cells[i]]; if (o !== 0 && o !== me) continue next; }
    if (exitColor(B, S, lane.exit) === color && exitOpen(B, S, lane.exit)) return true;
  }
  return false;
}

/** The colour of the paint a block let go at p takes: that under most of its cells (0: none). Stones take none. */
export function paintAt(B, b, p) {
  if (!B.paints || !B.blocks[b].color) return 0;
  const n = new Uint8Array(8);
  for (const o of B.blocks[b].cells) n[B.paint[p + o]]++;
  let best = 0;
  for (let c = 1; c < 8; c++) if (n[c] && (!best || n[c] > n[best])) best = c;
  return best;
}

/**
 * What a move does, without asking whether it is allowed: a new state, and in `ev` (when given) what happened.
 * @param {import('./types').Board} B @param {import('./types').State} S @param {import('./types').Move} move @param {import('./types').Happened | null} ev @returns {import('./types').State}
 */
export function apply(B, S, [b, p, dir], ev = null) {
  const T = copy(S);
  T.moves++;
  T.pos[b] = p;
  if (dir === undefined) {
    const paint = paintAt(B, b, p);
    if (paint && paint !== colorOf(S, b)) { T.skin[b] = paint * 8 + (S.skin[b] & 7); if (ev) ev.painted = paint; }
    return T;
  }
  const lane = B.shapes[B.blocks[b].shape].lanes[p].find((l) => l.dir === dir);
  if (B.exits[lane.exit].count) T.used[lane.exit]++;
  if (ev) ev.exit = lane.exit;
  if (S.skin[b] & 7) { T.skin[b] = (S.skin[b] & 7) * 8; if (ev) ev.peeled = true; } else {
    T.pos[b] = -1;
    T.out++;
    if (ev) ev.left = true;
    for (let i = 0; i < B.blocks.length; i++) if (B.blocks[i].crate && T.out >= B.blocks[i].crate) T.pos[i] = -1;
  }
  return T;
}

/** Whether a move is allowed now. @param {import('./types').Board} B @param {import('./types').State} S @param {import('./types').Move} move */
export function allowed(B, S, [b, p, dir]) {
  if (b < 0 || b >= B.blocks.length || !movable(B, S, b) || isWon(B, S) || burnt(B, S) >= 0) return false;
  const occ = occupancy(B, S);
  if (!reach(B, S, b, occ).includes(p)) return false;
  return dir === undefined ? p !== S.pos[b] : waysOut(B, S, b, p, occ).some((l) => l.dir === dir);
}

/**
 * Plays moves from the start: the states, the first one included, or null when one is not allowed.
 * @param {import('./types').Board} B @param {import('./types').Move[]} moves @returns {import('./types').State[] | null}
 */
export function replay(B, moves) {
  const states = [start(B)];
  for (const m of moves) {
    if (!allowed(B, states.at(-1), m)) return null;
    states.push(apply(B, states.at(-1), m));
  }
  return states;
}
