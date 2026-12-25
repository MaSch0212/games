// The modes without levels. Classic: until no move is left. Zen: never ends. Rush: against the clock, time jewels add to
// it. Whirl: blocks are turned instead of jewels swapped, fuses fall in, and the run ends when one runs out. Lanterns:
// they light up at the bottom and rise with every move, and the run ends when one gets away at the top. Dig: stones lie
// at the bottom, and once they are low enough the board goes a row deeper, which gives more moves; the run ends without.
// A run is a level without goals and its state; what a mode adds stands beside it. No clock here: the page tells how
// much time went by (rushTick).
import { cellText, colorOf, fuseOf, hasTime, holdsOf, isLantern, isStone, kindOf, parseCell, PRISM } from './cells.js';
import { doomed, hasMove, initialState, loadLevel, play } from './engine.js';
import { makeRng } from './random.js';

export const MODES = ['classic', 'zen', 'rush', 'whirl', 'lanterns', 'dig'];
export const RUSH_MS = 60_000, TIME_JEWEL_MS = 5000, RUSH_MOST_MS = 90_000;
/** Rush: a line this soon after the last one raises the heat; each FULL of it is one more on the multiplier. */
export const QUICK_MS = 2500, FULL = 4, MOST = 8;
const ROWS = Array.from({ length: 8 }, () => '*.'.repeat(8));

const SPAWN = {
  classic: () => ({}),
  zen: () => ({}),
  // time jewels get rarer, or quick play would never end
  rush: (moves) => ({ time: 0.02 / (1 + moves / 40) }),
  // more fuses, and shorter ones, the longer it lasts
  whirl: (moves) => ({ fuse: Math.min(0.06, 0.012 + moves * 0.0004), fuseMoves: Math.max(10, 22 - Math.floor(moves / 15)) }),
  // more lanterns the longer it lasts
  lanterns: (moves) => ({ lanterns: Math.min(2, 0.2 + moves * 0.003) }),
  // harder stones the deeper it goes
  dig: (moves, depth) => ({ ground: { jewel: 0.25, treasure: 0.08, hard: Math.min(0.9, depth * 0.03) } }),
};
/** Lanterns: after so many caught every line counts one time more. */
export const CAUGHT = 15;
/** Dig: the moves to begin with, those for each row deeper, and after so many rows every line counts one time more. */
export const DIG_MOVES = 25, ROW_MOVES = 4, DEEP = 10;
/** Classic: for so many moves a board without a move is shuffled; from then on the run ends there. */
export const CLASSIC_SAFE = 30;
/** The level behind a run after so many moves: what comes in changes, and whether Classic still shuffles. */
export const runLevel = (mode, moves = 0, depth = 0, rows = ROWS) => loadLevel({ rows, colors: { zen: 6, lanterns: 6, dig: 5 }[mode] ?? 7, turn: mode === 'whirl', ends: mode === 'classic' && moves >= CLASSIC_SAFE, spawn: SPAWN[mode](moves, depth) });

/** Dig begins with three rows of ground. */
function digRows(seed) {
  const rng = makeRng(seed), of = () => { const r = rng(); return r < 0.25 ? '*.' : r < 0.33 ? 'T1' : 'S1'; };
  return ROWS.map((row, y) => (y < 5 ? row : Array.from({ length: 8 }, of).join('')));
}
export function newRun(mode, seed) {
  const L = runLevel(mode, 0, 0, mode === 'dig' ? digRows(seed) : ROWS);
  return { mode, L, state: initialState({ ...L, seed }), points: 0, heat: 0, since: Infinity, left: mode === 'rush' ? RUSH_MS : Infinity };
}

/** What points are multiplied with: Classic by the points so far, Rush by how quick the lines come. */
export function multiplier(run) {
  if (run.mode === 'classic') return Math.min(MOST, 1 + Math.floor(Math.sqrt(run.points / 5000)));
  if (run.mode === 'rush') return Math.min(MOST, 1 + Math.floor(run.heat / FULL));
  if (run.mode === 'lanterns') return Math.min(MOST, 1 + Math.floor(run.state.lanterns / CAUGHT));
  if (run.mode === 'dig') return Math.min(MOST, 1 + Math.floor(run.state.depth / DEEP));
  return 1;
}

/** A move in a run: the run after it, the engine's result and the points it brought; null when it is not allowed. */
export function playRun(run, move) {
  if (runOver(run)) return null;
  const result = play(run.L, run.state, move);
  if (!result) return null;
  const quick = run.since <= QUICK_MS, heat = run.mode === 'rush' ? (quick ? Math.min(run.heat + 1, FULL * (MOST - 1)) : Math.max(0, run.heat - FULL)) : 0;
  const points = result.points * multiplier(run);
  const time = result.steps.reduce((n, s) => n + s.time, 0) * TIME_JEWEL_MS;
  const next = { ...run, L: runLevel(run.mode, result.state.moves, result.state.depth), state: result.state, points: run.points + points, heat, since: 0, left: Math.min(Math.max(RUSH_MOST_MS, run.left), run.left + time) };
  return { run: next, result, points, time };
}

/** Rush: `ms` of play have gone by. */
export const rushTick = (run, ms) => (run.mode === 'rush' ? { ...run, left: Math.max(0, run.left - ms), since: run.since + ms } : run);

export function runOver(run) {
  if (run.mode === 'rush') return run.left <= 0;
  if (doomed(run.state)) return true;
  if (run.mode === 'dig' && digLeft(run) <= 0) return true;
  return (run.mode === 'classic' || run.mode === 'dig') && !hasMove(run.L, run.state);
}
/** Dig: the moves left. */
export const digLeft = (run) => DIG_MOVES + run.state.depth * ROW_MOVES - run.state.moves;
/** The shortest fuse on the board, for the warning (0: none). */
export const shortestFuse = (run) => run.state.cells.reduce((n, v) => (fuseOf(v) && (!n || fuseOf(v) < n) ? fuseOf(v) : n), 0);

/** The moves the highest lantern still has, for the warning (0: none on the board). */
export function highestLantern(run) {
  const i = run.state.cells.findIndex(isLantern);
  return i < 0 ? 0 : Math.floor(i / run.L.cols) + 1;
}

/** What of the state a mode's kept run has beside the board. */
const KEPT = { lanterns: 'lanterns', dig: 'depth' };
/** A run as the device keeps it. Rush is not kept. */
export function packRun(run) {
  const { cells, rng, moves } = run.state, more = KEPT[run.mode];
  return { mode: run.mode, cells: Array.from(cells, cellText).join(''), rng, moves, points: run.points, ...(more ? { [more]: run.state[more] } : {}) };
}
/** What a kept board can hold: jewels, special ones, fuses in Whirl, lanterns in Lanterns and stones in Dig. */
const fits = (mode, v) => (mode === 'dig' && isStone(v) && holdsOf(v) > 0) || ((colorOf(v) > 0 || kindOf(v) === PRISM) && !holdsOf(v) && !hasTime(v) && (mode === 'whirl' || !fuseOf(v)) && (mode === 'lanterns' || !isLantern(v)));
const count = (n) => Number.isSafeInteger(n) && n >= 0;
/** A kept run again; null when it is not one (another version's, or damaged). */
export function unpackRun(kept) {
  if (!kept || !MODES.includes(kept.mode) || typeof kept.cells !== 'string' || kept.cells.length !== 128 || ![kept.rng, kept.moves, kept.points, ...(KEPT[kept.mode] ? [kept[KEPT[kept.mode]]] : [])].every(count)) return null;
  let cells;
  try { cells = kept.cells.match(/../g).map(parseCell); } catch { return null; }
  if (!cells.every((v) => fits(kept.mode, v))) return null;
  const L = runLevel(kept.mode, kept.moves, kept.depth), run = newRun(kept.mode, 1);
  return { ...run, L, points: kept.points, state: { ...run.state, cells: Int16Array.from(cells), rng: kept.rng >>> 0, moves: kept.moves, lanterns: kept.lanterns ?? 0, depth: kept.depth ?? 0 } };
}
