// Tips: the next cell a player can work out from what is open now, and the clues that settle it.
import { solve } from './solver.js';

/**
 * The cell to work out next from the cells open now (`open`: 1 per open cell, as a play keeps it), the clues it rests
 * on ('c<cell>' a cell's count, 'l<line>' a line clue) and whether the honey total is one of them (only when the clues
 * on the board settle nothing). Of the cells the clues in view settle, the one whose own clue settles the most cells
 * after it (a "?" or a plain honey cell settles none); then the one resting on fewer clues. A step that needs a trial
 * names no clues. Null when nothing is left to work out (or nothing can be).
 * @returns {{ cell: number, honey: boolean, from: string[], total: boolean } | null}
 */
export function findTip(board, open) {
  const now = { ...board, open: Uint8Array.from(open) };
  // the clues on the board first; the honey total only when they settle nothing
  let r = solve(now, { maxSteps: 1, useTotal: false });
  if (!r.steps.length) r = solve(now, { maxSteps: 1 });
  const step = r.steps[0];
  if (!step) return null;
  // the solver goes on with the clues of the cells it opens itself: only those settled by clues in view count
  const seen = (src) => src[0] !== 'c' || !!now.open[+src.slice(1)];
  let cands = step.cells.filter((c) => r.why.get(c)?.every(seen));
  if (!cands.length) cands = step.cells;
  const settled = new Set(cands);
  const leads = (c) => {
    if (cands.length === 1) return 0;
    const next = Uint8Array.from(now.open); next[c] = 1;
    const r2 = solve({ ...board, open: next }, { maxLevel: 1, maxSteps: 1, useTotal: false, reveal: false });
    return r2.steps[0] ? r2.steps[0].cells.filter((x) => !settled.has(x)).length : 0;
  };
  let best = -1, bestLeads = -1, bestSize = Infinity;
  for (const c of cands.slice(0, 60)) {
    const n = leads(c), size = r.why.get(c)?.length ?? Infinity;
    if (n > bestLeads || (n === bestLeads && size < bestSize)) { best = c; bestLeads = n; bestSize = size; }
  }
  const srcs = r.why.get(best) ?? [];
  return { cell: best, honey: !!board.honey[best], from: [...new Set(srcs.filter((s) => s !== 'total'))], total: srcs.includes('total') };
}

/** How many tips a player can hold. */
export const TIP_MAX = 3;

/**
 * Play time a tip takes to charge (ms): about 60 % of the level's par, between 30 s and 3 minutes (a quick level charges
 * quickly; a long one as before).
 */
export function tipMs(par = 0) {
  return Math.min(180, Math.max(30, Math.round((par * 0.6) / 5) * 5)) * 1000;
}

/**
 * The tips after `ms` more of play (`every`: a tip's charge, tipMs of the level's par): the charge fills, each full one is a tip held; with TIP_MAX held nothing charges.
 * @param {{ held: number, charge: number }} s
 */
export function chargeTips(s, ms, every = tipMs()) {
  let { held, charge } = s;
  if (held >= TIP_MAX) return { held, charge: 0 };
  charge += Math.max(0, ms);
  while (charge >= every && held < TIP_MAX) { held++; charge -= every; }
  if (held >= TIP_MAX) charge = 0;
  return { held, charge };
}
