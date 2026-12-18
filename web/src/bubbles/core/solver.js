// Bubbles: the solver. A beam search over the cells a shot can reach, with the current and the swapped bubble: the
// positions after k shots are cut to the `beam` most promising ones, and the first layer with an empty board gives
// the solution. Not always the fewest shots possible, but few; it is the level's par. solvePoints finishes that
// layer and keeps its win worth the most points (the generator's solve: one search gives par and a points reference).
import { groups, landings, place, SHOT_BONUS, stateKey, swapped } from './engine.js';

/**
 * How far a position seems from an empty board: a group of two or more needs one more bubble, a single one two (falls
 * are not foreseen, so this overestimates; that only makes positions with fewer groups look better).
 */
export function estimate(L, st) {
  let need = 0;
  for (const n of groups(L, st.cells)) need += n >= 2 ? 1 : 2;
  return need + st.left * 0.02;
}

/** The moves of a position: [{cell, deg, swap, result}], one per reachable cell and colour. */
export function moves(L, st) {
  const out = [];
  const land = landings(L, st);
  const variants = st.cur === st.next ? [[st, false]] : [[st, false], [swapped(st), true]];
  for (const [s, swap] of variants) {
    for (const [cell, deg] of land) out.push({ cell, deg, swap, result: place(L, s, cell) });
  }
  return out;
}

/**
 * Solves from `st`. Returns { moves: [{deg, swap}], shots } or null when no solution within `maxShots` was found.
 * `beam`: how many positions each layer keeps.
 */
export function solve(L, st, { beam = 40, maxShots = 80, deadline = Infinity } = {}) {
  let layer = [{ st, path: [] }];
  for (let depth = 1; depth <= maxShots; depth++) {
    const next = [], seen = new Set();
    for (const node of layer) {
      for (const m of moves(L, node.st)) {
        const s = m.result.state;
        const path = [...node.path, { deg: Math.round(m.deg * 100) / 100, swap: m.swap }];
        if (s.left === 0) return { moves: path, shots: depth };
        const key = stateKey(s);
        if (seen.has(key)) continue;
        seen.add(key);
        next.push({ st: s, path, score: estimate(L, s) });
      }
      if (Date.now() > deadline) return null;
    }
    if (!next.length) return null;
    next.sort((a, b) => a.score - b.score);
    layer = next.slice(0, beam);
  }
  return null;
}

/**
 * The beam search of solve(), but the layer where the first win shows up is finished and the win worth the most points
 * is kept (`extra` more layers may trade a shot for points; `lambda` > 0 lets points already made break ties in the
 * beam). Returns { shots, points, moves } or null (none within `maxShots`, or `deadline`, a Date.now() time, passed).
 */
export function solvePoints(L, st, { beam = 120, maxShots = 80, lambda = 0, extra = 0, deadline = Infinity } = {}) {
  let layer = [{ st, path: [] }], best = null, stopAt = Infinity;
  for (let depth = 1; depth <= Math.min(maxShots, stopAt); depth++) {
    const next = [], seen = new Set();
    for (const node of layer) {
      for (const m of moves(L, node.st)) {
        const s = m.result.state;
        const path = [...node.path, { deg: Math.round(m.deg * 100) / 100, swap: m.swap }];
        if (s.left === 0) {
          const v = s.score - depth * SHOT_BONUS;
          if (!best || v > best.v) best = { v, shots: depth, points: s.score, moves: path };
          if (stopAt === Infinity) stopAt = depth + extra;
          continue;
        }
        const key = stateKey(s);
        if (seen.has(key)) continue;
        seen.add(key);
        next.push({ st: s, path, score: estimate(L, s) - (lambda * s.score) / 1000 });
      }
      if (Date.now() > deadline) return null;
    }
    if (!next.length) break;
    next.sort((a, b) => a.score - b.score);
    layer = next.slice(0, beam);
  }
  return best && { shots: best.shots, points: best.points, moves: best.moves };
}
