// The fewest moves that clear a board, proven.
//
// Every coloured block needs one move through an exit per layer, whatever happens; what a level is about is how many moves
// have to be spent besides, to make room (`extra`). So the search counts only those: moves through an exit are free, and
// all states with the same number of extra moves are one step of the search. Par is the exits' moves plus the extra ones.
// The exits of a whole step are looked at before any room is made: the step after the solution's, by far the largest, is
// never built.
//
// Where nothing can come of waiting (`eager`: no shutters, changing or counted exits, no fuses), a block that can leave
// for good leaves at once: any solution stays one when that move comes first. That leaves few states.
//
// Blocks that are alike (the same shape, and kind but for the colour; a stone only like a stone) are interchangeable: a state keeps them sorted.
import { apply, burnt, copy, isWon, movable, occupancy, paintAt, reach, start, wayFree, waysOut } from './play.js';

/** The groups of blocks that are alike, as lists of block indices. */
function alike(B) {
  const by = new Map();
  B.blocks.forEach((b, i) => {
    const k = [b.shape, !b.color, b.axis, b.ice, b.fuse, b.crate, b.key, b.lock].join();
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(i);
  });
  return [...by.values()];
}

/** Whether a block that can leave may always do so at once. */
export const eagerBoard = (B) => !B.shutters && !B.changes && !B.counts && !B.fuses;

/** Whether a move can lose the level: it takes something away that is needed, or the shutters' beat is missed. */
export const canGoWrong = (B) => B.counts || B.fuses || B.changes || B.paints || B.layers || B.mats || B.shutters;

/**
 * Searches from state S (default: the start). Returns
 *   { status: 'solved', moves, par, extra, states }   moves: a shortest solution from S, par: its length
 *   { status: 'stuck', states }                       proven: it cannot be won from S
 *   { status: 'unknown', states }                     more than maxStates or ms, or no solution within maxExtra
 * @param {import('./types').Board} B @param {import('./types').State} S @param {{ maxStates?: number, ms?: number, maxExtra?: number }} opts
 * @returns {import('./types').Solved}
 */
export function solve(B, S = start(B), { maxStates = 400000, ms = Infinity, maxExtra = Infinity } = {}) {
  if (isWon(B, S)) return { status: 'solved', moves: [], par: 0, extra: 0, states: 0 };
  if (burnt(B, S) >= 0) return { status: 'stuck', states: 0 };
  const n = B.blocks.length, groups = alike(B), eager = eagerBoard(B), t0 = Date.now();
  const groupOf = new Array(n);
  for (const g of groups) for (const b of g) groupOf[b] = g.length > 1 ? g : null;

  // A state is a record of L words in `pool`: per block its place and skin (0: gone), then what the exits have taken and
  // whether the number of moves is odd, where that matters. `made`: the moves it took, no part of what it is.
  const E = B.counts ? B.exits.length : 0, L = n + E + (B.shutters ? 1 : 0);
  let size = 4096, pool = new Uint16Array(size * L), made = new Uint16Array(size), parent = new Int32Array(size), move = new Int32Array(size), count = 0;
  let table = new Int32Array(size * 4), mask = table.length - 1;
  const rec = new Uint16Array(L), T = copy(S), occ = new Uint8Array(B.n);
  const hash = (a, at) => { let h = 0x811c9dc5; for (let i = 0; i < L; i++) h = Math.imul(h ^ a[at + i], 0x01000193); return (h ^ (h >>> 15)) & mask; };
  const grow = () => {
    size *= 2;
    const more = (a, l) => { const b = new a.constructor(l); b.set(a); return b; };
    pool = more(pool, size * L); made = more(made, size); parent = more(parent, size); move = more(move, size);
    table = new Int32Array(size * 4); mask = table.length - 1;
    for (let i = 0; i < count; i++) { let h = hash(pool, i * L); while (table[h]) h = (h + 1) & mask; table[h] = i + 1; }
  };
  const word = (s, b) => (s.pos[b] < 0 ? 0 : ((s.pos[b] + 1) << 6) | s.skin[b]);
  const write = (s) => {
    for (let b = 0; b < n; b++) rec[b] = word(s, b);
    for (const g of groups) if (g.length > 1) for (let i = 1; i < g.length; i++) sink(g, i);
    for (let e = 0; e < E; e++) rec[n + e] = s.used[e];
    if (B.shutters) rec[L - 1] = s.moves % 2;
  };
  // one step of an insertion sort: the word at g[i] goes down to its place
  const sink = (g, i) => { const v = rec[g[i]]; let j = i; for (; j > 0 && rec[g[j - 1]] > v; j--) rec[g[j]] = rec[g[j - 1]]; rec[g[j]] = v; };
  /** Keeps `rec` when it is new: its number, else -1. */
  const add = (moves, from, m, list) => {
    let h = hash(rec, 0);
    probe: for (; table[h]; h = (h + 1) & mask) {
      const at = (table[h] - 1) * L;
      for (let i = 0; i < L; i++) if (pool[at + i] !== rec[i]) continue probe;
      return -1;
    }
    table[h] = count + 1;
    pool.set(rec, count * L);
    made[count] = moves;
    parent[count] = from;
    move[count] = m;
    list.push(count);
    if (++count === size) grow();
    return count - 1;
  };
  const load = (i) => {
    const at = i * L;
    T.out = 0;
    for (let b = 0; b < n; b++) {
      const w = pool[at + b];
      T.pos[b] = w ? (w >> 6) - 1 : -1;
      T.skin[b] = w & 63;
      if (!w && B.blocks[b].color) T.out++;
    }
    for (let e = 0; e < E; e++) T.used[e] = pool[at + n + e];
    T.moves = made[i];
  };
  const pack = (b, p, dir) => b | (p << 8) | ((dir + 1) << 16);
  const finish = (i, extra) => {
    const path = [];
    for (let k = i; parent[k] >= 0; k = parent[k]) path.push(k);
    path.reverse();
    // the sorted records swapped blocks that are alike: find the one that stands where the move began
    const moves = [];
    let cur = copy(S);
    for (const k of path) {
      const b = move[k] & 255, p = (move[k] >> 8) & 255, dir = (move[k] >> 16) - 1, was = (pool[parent[k] * L + b] >> 6) - 1;
      const real = (groupOf[b] ?? [b]).find((x) => cur.pos[x] === was);
      const m = dir < 0 ? [real, p] : [real, p, dir];
      moves.push(m);
      cur = apply(B, cur, m);
    }
    return { status: 'solved', moves, par: moves.length, extra, states: count };
  };

  let layer = [];
  write(S);
  add(S.moves, -1, 0, layer);
  for (let extra = 0; layer.length; extra++) {
    const next = [], shut = []; // shut: the states nothing leaves for good from
    for (let i = 0; i < layer.length; i++) { // grows while exits are taken: they cost nothing
      const at = layer[i];
      if (count > maxStates || ((i & 255) === 0 && Date.now() - t0 > ms)) return { status: 'unknown', states: count };
      load(at);
      occupancy(B, T, occ);
      let gone = false;
      for (let b = 0; b < n && !gone; b++) {
        if (!(T.skin[b] >> 3) || !movable(B, T, b) || !wayFree(B, T, b, occ)) continue;
        const lanes = B.shapes[B.blocks[b].shape].lanes;
        for (const p of reach(B, T, b, occ)) {
          if (!lanes[p]) continue;
          for (const l of waysOut(B, T, b, p, occ)) {
            const t = apply(B, T, [b, p, l.dir]);
            if (B.fuses && burnt(B, t) >= 0) continue;
            write(t);
            const k = add(t.moves, at, pack(b, p, l.dir), layer);
            if (k >= 0 && isWon(B, t)) return finish(k, extra);
            if (eager && t.pos[b] < 0) { gone = true; break; }
          }
          if (gone) break;
        }
      }
      if (!gone) shut.push(at);
    }
    if (extra === maxExtra) return { status: shut.length ? 'unknown' : 'stuck', states: count };
    for (let i = 0; i < shut.length; i++) {
      const at = shut[i];
      if (count > maxStates || ((i & 255) === 0 && Date.now() - t0 > ms)) return { status: 'unknown', states: count };
      load(at);
      occupancy(B, T, occ);
      if (B.fuses && (T.moves++, burnt(B, T) >= 0)) continue;
      for (let b = 0; b < n; b++) {
        if (!movable(B, T, b)) continue;
        const list = reach(B, T, b, occ), g = groupOf[b], skin = T.skin[b];
        for (let j = 1; j < list.length; j++) {
          const p = list[j], paint = paintAt(B, b, p);
          rec.set(pool.subarray(at * L, at * L + L));
          rec[b] = ((p + 1) << 6) | (paint ? paint * 8 + (skin & 7) : skin);
          if (g) for (let x = 1; x < g.length; x++) sink(g, x);
          if (B.shutters) rec[L - 1] ^= 1;
          add(made[at] + 1, at, pack(b, p, -1), next);
        }
      }
    }
    layer = next;
  }
  return { status: 'stuck', states: count };
}
