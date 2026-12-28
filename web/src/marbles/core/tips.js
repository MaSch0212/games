// Tips: the first tap of the best way to the end from where the board stands (in a web worker).
import { solve } from './solver.js';

/** How many tips one attempt allows: one, and one more for every ten boxes, at most four. */
export const tipLimit = (boxes) => Math.min(4, 1 + Math.floor(boxes / 10));

/**
 * { status: 'ok', tap } | { status: 'stuck' } (proven: only undo helps) | { status: 'unknown' } (too much to search).
 * @param {import('./types').Board} B @param {import('./types').State} S
 * @returns {{ status: 'ok' | 'stuck' | 'unknown', tap?: import('./types').Tap }}
 */
export function findTip(B, S, { beam = 800, ms = 6000 } = {}) {
  let r = solve(B, S, { beam, ms });
  if (r.status === 'unknown') r = solve(B, S, { beam: beam * 6, ms }); // (hard to get out of: wider once more)
  if (r.status === 'solved') return r.taps?.length ? { status: 'ok', tap: r.taps[0] } : { status: 'unknown' };
  return { status: r.status };
}
