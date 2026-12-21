// Par time (the Swift badge): how long a good player takes, simulated from the solver's steps, times 1.5 (generous by
// design; spec "Stars and badges"). The numbers are first guesses; the owner calibrates them from the play screen's
// reveal log (each reveal's time and its step).
import { solve } from './solver.js';

/** Seconds per cell opened (the click itself). */
export const CLICK = 0.5;
/** Finding the next move: a little for each step, more on a board with many clues to scan. */
const FIND = 0.5;
const SLACK = 1.5;
/**
 * How much longer a board of a tiling takes than one of hexagons with the same steps (the owner's first test pack: 1.3
 * to 1.6 times the par on octagon and block Mediums, under two thirds of it on hexagons).
 */
const SLOWER = { hex: 1, oct: 1.4, blocks: 1.4 };

/** A good player's seconds for one solver step (its thinking and finding; clicks are counted per cell). */
export function stepSeconds(s, cells = 100) {
  const find = FIND + Math.min(3, cells / 100);
  // (calibrated 2026-12-20 by a blind play test of 50 levels, docs/hive-generator.md: single clues went quicker than
  // this said, trials and counting the total far slower)
  if (s.level === 1) return find + 1.5 * s.cells.length; // one clue: about 1.5 s per cell it decides (several at once)
  // on the ladder (2026-12-21): by grade. One clue inside another 7 s, two that overlap 14 s, three together 30 s, the
  // widest windows and short trials 50 s; counting the honey left takes a little longer than its grade
  const g = s.grade ?? 6;
  if (g <= 5) return find + [0, 0, 7, 14, 30, 50][g] + (s.tech === 'count' ? 4 : 0) + (s.cells.length - 1);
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
