// Tips: the next cell a player can work out from what is open now, and the clues that settle it.
import { solve } from './solver.js';

/**
 * The next cell the solver decides from the cells open now (`open`: 1 per open cell, as a play keeps it), the clues it
 * rests on ('c<cell>' a cell's count, 'l<line>' a line clue) and whether the honey total is one of them (only when
 * the clues on the board settle nothing). A cell
 * settled by single clues is taken before one that needs two, and that before one that needs a trial (no clues named
 * then). Null when nothing is left to work out (or nothing can be).
 * @returns {{ cell: number, honey: boolean, from: string[], total: boolean } | null}
 */
export function findTip(board, open) {
  const now = { ...board, open: Uint8Array.from(open) };
  // the clues on the board first; the honey total only when they settle nothing
  let r = solve(now, { maxSteps: 1, useTotal: false });
  if (!r.steps.length) r = solve(now, { maxSteps: 1 });
  const step = r.steps[0];
  if (!step) return null;
  let best = -1, size = Infinity;
  for (const c of step.cells) {
    const n = r.why.get(c)?.length ?? Infinity;
    if (best < 0 || n < size) { best = c; size = n; }
  }
  const srcs = r.why.get(best) ?? [];
  return { cell: best, honey: !!board.honey[best], from: [...new Set(srcs.filter((s) => s !== 'total'))], total: srcs.includes('total') };
}

/** Play time a tip takes to charge (ms), and how many a player can hold. */
export const TIP_MS = 3 * 60 * 1000;
export const TIP_MAX = 3;

/** Whether a level of this tier (1 Easy to 5 Master) gives tips: Hard and harder. */
export const tipsFor = (tier) => tier >= 3;

/**
 * The tips after `ms` more of play: the charge fills, each full one is a tip held; with TIP_MAX held nothing charges.
 * @param {{ held: number, charge: number }} s
 */
export function chargeTips(s, ms) {
  let { held, charge } = s;
  if (held >= TIP_MAX) return { held, charge: 0 };
  charge += Math.max(0, ms);
  while (charge >= TIP_MS && held < TIP_MAX) { held++; charge -= TIP_MS; }
  if (held >= TIP_MAX) charge = 0;
  return { held, charge };
}
