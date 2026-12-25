// Plays a level on its own: `solve` looks for a good way through (it sees the jewels to come, as the level's seed gives
// them), `stroll` plays like somebody who takes what looks best now and does not see them.
import { chained, colorOf, fuseOf, hasTreasure, holdsOf, isKey, isLantern, isStone, JEWELS } from './cells.js';
import { doomed, finalScore, goalsLeft, initialState, isLost, isWon, movesOf, play } from './engine.js';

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
    const count = (cells) => { let n = 0; cells.forEach((v, i) => { if (isKey(v)) n += L.rows - Math.floor(i / L.cols); }); return n; };
    way = count(st.cells); all = count(L.start);
    sum += way / Math.max(1, all);
  }
  if (g.lanterns) sum += left.lanterns / g.lanterns;
  if (g.treasure) { // by the hits it still takes
    const hits = (cells) => cells.reduce((n, v) => n + (hasTreasure(v) ? holdsOf(v) : 0), 0);
    sum += hits(st.cells) / Math.max(1, hits(L.start));
  }
  for (const [goal, is] of [['stones', isStone], ['chains', chained]]) if (g[goal]) {
    const hits = (cells) => cells.reduce((n, v) => n + (is(v) ? holdsOf(v) : 0), 0);
    sum += hits(st.cells) / Math.max(1, hits(L.start));
  }
  return sum;
}
/** Short fuses and high lanterns are to go first. */
const burning = (L, st) => st.cells.reduce((n, v, i) => { const left = fuseOf(v) || (isLantern(v) ? Math.floor(i / L.cols) + 1 : 0); return left ? n + 60 / left ** 2 : n; }, 0);
const worth = (L, st) => (isWon(L, st) ? 1000 : 0) - missing(L, st) * 100 + st.score / 2000 - (doomed(st) ? 1000 : 0) - burning(L, st);
const key = (st) => st.cells.join() + '|' + st.frost.join('') + '|' + st.rng;

/** A way to win as a list of moves, in as few as it finds (`width`: how many boards it keeps after each move); null for none, or when it is `late`. */
export function solve(L, { width = 10, late = () => false } = {}) {
  let boards = [{ st: initialState(L), moves: [] }];
  for (let n = 0; n < Math.min(L.moves, 80) && boards.length && !late(); n++) {
    const next = new Map();
    for (const { st, moves } of boards) for (const move of movesOf(L, st)) {
      const r = play(L, st, move);
      if (!r || doomed(r.state)) continue;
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

/** Two players who do not see what comes. The keen one looks at every move; the casual one overlooks half of them (but not what saves a jewel the board warns of), and does not weigh up the rest as well. */
export const KEEN = { overlooks: 0, noise: 4 }, CASUAL = { overlooks: 0.5, noise: 8 };
/** The keen one again, who takes a special jewel wherever a move makes one: for the Gem Cutter badge. */
export const CRAFTY = { ...KEEN, crafts: 15 };
/** With so many moves left, a fuse or a lantern is warned of. */
const WARNED = 3;
/**
 * One game of such a player: its moves, points and the special jewels it made itself, or null when it did not win within `most`.
 * It stops at the goal, or (`on`) goes on until the `most` moves are used up, as a player does; `goal`: the moves the goal took.
 */
export function stroll(L, rng, most, { overlooks, noise, crafts = 0 } = KEEN, on = false) {
  const moves = [];
  let st = initialState(L), goal = 0;
  const end = () => (goal ? { moves, goal, score: st.score, crafted: st.crafted } : null);
  while (moves.length < most) {
    let best = null, chosen = null, top = -Infinity;
    const look = eye(L, st);
    const warned = (i) => { const v = st.cells[i], fuse = fuseOf(v); return (fuse && fuse <= WARNED) || (isLantern(v) && Math.floor(i / L.cols) < WARNED); };
    const danger = overlooks > 0 && st.cells.some((_, i) => warned(i));
    for (const move of movesOf(L, st)) {
      const missed = rng() < overlooks;
      if (missed && best && !danger) continue;
      const r = play(L, st, move);
      if (missed && best && !r.steps[0]?.cleared.some(warned)) continue;
      const value = look(r.steps[0]) + rng() * noise + crafts * (r.state.crafted - st.crafted);
      if (value > top) { top = value; best = r; chosen = move; }
    }
    if (!best) return end();
    st = best.state;
    moves.push(chosen);
    if (!goal && isWon(L, st)) goal = moves.length;
    if (doomed(st) || (goal && !on)) return end();
  }
  return end();
}
/** What somebody sees in a move: its first step alone, by what the level asks for on this board. */
function eye(L, st) {
  const left = goalsLeft(L, st), worth = new Float32Array(st.cells.length);
  const icy = left.frost ? 3 + 12 / left.frost : 0; // the last frosted cells are what one looks for
  for (let i = 0; i < worth.length; i++) {
    const v = st.cells[i], fuse = fuseOf(v), c = colorOf(v);
    if (left.collect && c && left.collect[JEWELS[c - 1]] > 0) worth[i] += 1.5;
    if (fuse) worth[i] += 2 + 40 / (fuse * fuse);
    if (isLantern(v)) worth[i] += 3 + 40 / (Math.floor(i / L.cols) + 1) ** 2;
    if (left.keys && isKey(v)) for (let k = i + L.cols; k < worth.length; k += L.cols) worth[k] += 4;
  }
  return (step) => {
    if (!step || step.rose.length || step.lit.length) return -3; // nothing lines up: the lanterns rise all the same
    let sum = step.points / 40 + step.thawed.length * icy + step.hit.length + step.out.length * 8;
    for (const i of step.cleared) sum += worth[i];
    if (left.treasure) for (const i of [...step.hit, ...step.cleared]) if (hasTreasure(st.cells[i])) sum += 6;
    if (left.stones) for (const i of [...step.hit, ...step.cleared]) if (isStone(st.cells[i])) sum += 2 + 8 / left.stones;
    if (left.chains) for (const i of step.hit) if (chained(st.cells[i])) sum += 2 + 8 / left.chains;
    return sum;
  };
}

/** What a special jewel is worth to a tip: more than a plain line, less than a line that brings the goal close. */
const TIP_CRAFT = 6;
/**
 * The move to show a player who asks: of those that line something up, the one that looks best for the goal (what falls
 * in is not looked at: a tip foretells nothing), and none that loses at once if there is another; null when none lines up.
 */
export function tip(L, st) {
  const look = eye(L, st);
  let best = null, top = -Infinity;
  for (const move of movesOf(L, st)) {
    const { state, steps: [first] } = play(L, st, move);
    if (!first?.cleared.length && !first?.hit.length) continue; // (every turn is allowed, a swap only when it lines something up)
    const value = look(first) + TIP_CRAFT * (state.crafted - st.crafted) - (doomed(state) ? 1e6 : 0);
    if (value > top) { top = value; best = move; }
  }
  return best;
}

/** Plays a list of moves; null when one of them is not allowed. */
export function replay(L, moves) {
  let st = initialState(L);
  for (const move of moves) { const r = play(L, st, move); if (!r) return null; st = r.state; }
  return st;
}
export { isLost, isWon };
