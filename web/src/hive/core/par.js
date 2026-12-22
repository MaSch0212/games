// Par time (the Swift badge): how long a good player takes, simulated from the solver's steps, times 1.5 (generous by
// design; spec "Stars and badges"). The numbers are from the owner's second test round (2026-12-22, 26 levels played
// without a tip and the reveal log's time per step, docs/hive-difficulty.md): one player, so still a first fit.
import { solve } from './solver.js';

/** Seconds per cell opened (the click itself). */
export const CLICK = 0.5;
/** Finding the next move: a little for each step, more on a board with many clues to scan. */
const FIND = 0.5;
const SLACK = 1.5;
/** Seconds of thought per cell a single clue decides. */
const THINK = 0.8;
/**
 * Seconds of thought for a step of each grade, over a single clue's. The longest pause in a step was (median) 7.4 s
 * with a single clue, 8.6 s at grade 2, 18.8 s at grade 3, 39.5 s at grade 4 (seven steps only); whole levels with
 * grade 3 steps took longer than those pauses add up to, so grade 3 and 4 stand above them. Grade 5 was not played.
 */
const STEP = [0, 0, 4, 30, 45, 60];
/**
 * How much longer a board of a tiling takes than one of hexagons with the same steps (the owner's second test pack:
 * Medium and Hard levels took about 1.6 times as long on octagons and twice as long on blocks; Easy ones no longer).
 */
const SLOWER = { hex: 1, oct: 1.6, blocks: 2 };

/** A good player's seconds for one solver step (its thinking and finding; clicks are counted per cell). */
export function stepSeconds(s, cells = 100) {
  const find = FIND + Math.min(3, cells / 100);
  // one clue: under a second per cell it decides (the owner's Easy levels: 1.3 s a cell with the click)
  if (s.level === 1) return find + THINK * s.cells.length;
  // on the ladder: by grade (STEP). Counting the honey left takes a little longer than its grade
  const g = s.grade ?? 6;
  if (g <= 5) return find + STEP[g] + (s.tech === 'count' ? 4 : 0) + (s.cells.length - 1);
  // beyond the ladder (a player's own level, a level made before the ladder)
  if (s.level === 2) return find + 40 + (s.cells.length - 1);
  if (s.depth > 1) return find + 120;
  if (s.pairs) return find + Math.min(100, 60 + 8 * Math.max(0, (s.chain ?? 2) - 2));
  return find + Math.min(75, 40 + 8 * Math.max(0, (s.chain ?? 2) - 2));
}

/** Par for a level, in seconds (rounded up to 5). */
export function parSeconds(board, solved = solve(board)) {
  let capped = 0;
  for (let c = 0; c < board.n; c++) if (!board.open[c]) capped++;
  let t = capped * CLICK;
  for (const s of solved.steps) t += stepSeconds(s, board.n);
  return Math.ceil((t * SLACK * (SLOWER[board.tiling] ?? 1)) / 5) * 5;
}
