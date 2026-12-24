// Plays a level on its own: `solve` looks for a good way through (it sees the jewels to come, as the level's seed gives
// them), `stroll` plays like somebody who takes what looks best now and does not see them.
import { colorOf, JEWELS } from './cells.js';
import { finalScore, goalsLeft, initialState, isLost, isWon, movesOf, play } from './engine.js';

/** How much is still missing, each goal from 1 (all of it) to 0. */
export function missing(L, st) {
  const left = goalsLeft(L, st), g = L.goals;
  let sum = 0;
  if (g.points) sum += left.points / g.points;
  if (g.collect) for (const [c, n] of Object.entries(g.collect)) sum += left.collect[c] / n / Object.keys(g.collect).length;
  if (g.frost) sum += st.frost.reduce((a, b) => a + b, 0) / Math.max(1, L.frost.reduce((a, b) => a + b, 0));
  if (g.keys) {
    // a key counts by the way it still has to go
    let way = 0, all = 0;
    const count = (cells) => { let n = 0; cells.forEach((v, i) => { if (((v >> 3) & 7) === 5 && v > 0) n += L.rows - Math.floor(i / L.cols); }); return n; };
    way = count(st.cells); all = count(L.start);
    sum += way / Math.max(1, all);
  }
  return sum;
}
const worth = (L, st) => (isWon(L, st) ? 1000 : 0) - missing(L, st) * 100 + st.score / 2000 - (st.fused ? 1000 : 0);
const key = (st) => st.cells.join() + '|' + st.frost.join('') + '|' + st.rng;

/** A way to win as a list of moves, in as few as it finds (`width`: how many boards it keeps after each move); null for none. */
export function solve(L, { width = 10 } = {}) {
  let boards = [{ st: initialState(L), moves: [] }];
  for (let n = 0; n < Math.min(L.moves, 80) && boards.length; n++) {
    const next = new Map();
    for (const { st, moves } of boards) for (const move of movesOf(L, st)) {
      const r = play(L, st, move);
      if (!r || r.state.fused) continue;
      const k = key(r.state);
      if (!next.has(k)) next.set(k, { st: r.state, moves: [...moves, move], worth: worth(L, r.state) });
    }
    boards = [...next.values()].sort((a, b) => b.worth - a.worth).slice(0, width);
    const won = boards.find((b) => isWon(L, b.st));
    if (won) return { moves: won.moves, score: finalScore(L, won.st) };
  }
  return null;
}

/** The shortest way to clear a puzzle's board (goal `clear`), up to `most` moves; null when there is none. */
export function solvePuzzle(L, most = L.moves) {
  const hopeless = (st) => {
    const n = new Array(8).fill(0);
    for (const v of st.cells) n[colorOf(v)]++;
    return JEWELS.split('').some((_, c) => n[c + 1] === 1 || n[c + 1] === 2);
  };
  for (let depth = 1; depth <= most; depth++) {
    const dead = new Set();
    const go = (st, left) => {
      if (isWon(L, st)) return [];
      if (!left || hopeless(st)) return null;
      const k = left + '|' + st.cells.join();
      if (dead.has(k)) return null;
      for (const move of movesOf(L, st)) {
        const rest = go(play(L, st, move).state, left - 1);
        if (rest) return [move, ...rest];
      }
      dead.add(k);
      return null;
    };
    const moves = go(initialState(L), depth);
    if (moves) return { moves, par: depth };
  }
  return null;
}

/** One game of a player who does not see what comes: the moves it took, or null when it did not win within `most`. */
export function stroll(L, rng, most) {
  let st = initialState(L);
  for (let n = 1; n <= most; n++) {
    let best = null, top = -Infinity;
    for (const move of movesOf(L, st)) {
      // only what the first step does is seen, and not exactly
      const r = play(L, st, move), s = r.steps[0];
      const seen = s ? s.points / 40 + s.thawed.length * 2 + s.hit.length + s.out.length * 8 + wanted(L, st, s) + (moveDrops(L, st, s) ? 2 : 0) : -3;
      const value = seen + rng() * 4;
      if (value > top) { top = value; best = r; }
    }
    if (!best) return null;
    st = best.state;
    if (st.fused) return null;
    if (isWon(L, st)) return { moves: n, score: st.score };
  }
  return null;
}
function wanted(L, st, step) {
  if (!L.goals.collect) return 0;
  const left = goalsLeft(L, st).collect;
  return step.cleared.reduce((n, i) => n + (left[JEWELS[colorOf(st.cells[i]) - 1]] > 0 ? 1.5 : 0), 0);
}
const moveDrops = (L, st, step) => !!L.goals.keys && step.fell.some(([from]) => ((st.cells[from] >> 3) & 7) === 5);

/** Plays a list of moves; null when one of them is not allowed. */
export function replay(L, moves) {
  let st = initialState(L);
  for (const move of moves) { const r = play(L, st, move); if (!r) return null; st = r.state; }
  return st;
}
export { isLost, isWon };
