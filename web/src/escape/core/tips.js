// Tips: the next move of a shortest way to the end from where the board stands (in a web worker).
import { solve } from './solver.js';

/** How many tips one attempt allows: one, and one more for every eight moves of the best solution, at most four. */
export const tipLimit = (par) => Math.min(4, 1 + Math.floor(par / 8));

/**
 * { status: 'ok', move } | { status: 'stuck' } (proven: only undo helps) | { status: 'unknown' } (too much to search).
 * @param {import('./types').Board} B @param {import('./types').State} S
 * @returns {{ status: 'ok' | 'stuck' | 'unknown', move?: import('./types').Move }}
 */
export function findTip(B, S, { maxStates = 1500000, ms = 12000 } = {}) {
  const r = solve(B, S, { maxStates, ms });
  if (r.status === 'solved') return r.moves?.length ? { status: 'ok', move: r.moves[0] } : { status: 'unknown' };
  return { status: r.status };
}
