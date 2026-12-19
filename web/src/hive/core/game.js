// A level in play: which cells are open and how many mistakes were made. The board (rules.js parse) says what each
// cell is; the player opens capped cells by saying honey or empty.
import { solve } from './solver.js';

/** The start of a level: its open cells, no mistakes. */
export function newPlay(board) {
  return { open: Uint8Array.from(board.open), mistakes: 0 };
}

/**
 * The player says cell `c` is honey (or empty): 'open' when right (the cell opens), 'mistake' when wrong (counted, the
 * cell stays capped), 'none' when the cell is open already. Changes `play`.
 */
export function guess(board, play, c, honey) {
  if (play.open[c]) return 'none';
  if (!!board.honey[c] === honey) { play.open[c] = 1; return 'open'; }
  play.mistakes++;
  return 'mistake';
}

/** Capped cells left. */
export function cappedLeft(board, play) {
  let k = 0;
  for (let c = 0; c < board.n; c++) if (!play.open[c]) k++;
  return k;
}

/** Honey cells still capped (shown: the solver may count with it at the end, so the player must see it). */
export function honeyLeft(board, play) {
  let k = 0;
  for (let c = 0; c < board.n; c++) if (!play.open[c] && board.honey[c]) k++;
  return k;
}

export const isWon = (board, play) => cappedLeft(board, play) === 0;

/** For each cell, the index of the solver step that decides it (-1: open at the start). */
export function stepOf(board, solved = solve(board)) {
  const out = new Int16Array(board.n).fill(-1);
  solved.steps.forEach((s, i) => { for (const c of s.cells) if (out[c] < 0 && !board.open[c]) out[c] = i; });
  return out;
}
