// Tips: the next cell a player can work out from what is open now, the clues that settle it and the way they do.
import { HIDDEN, NONE, RADIUS } from './rules.js';
import { solve } from './solver.js';

/**
 * The ways of working a cell out, easiest first: what a tip names and the strategy guide explains (game/guide).
 * single: one clue has all its honey, or needs every capped cell left. run: one clue's run mark. left: the honey left
 * on the board. inside: one clue's capped cells lie inside another's. overlap: two clues share cells. holds: a clue
 * holds two others. three: three clues together. count: clues and the honey left. trial: suppose the opposite and
 * follow single clues to a clue that cannot be met. deep: a longer chain than a level made here asks for.
 */
export const TECHS = ['single', 'run', 'left', 'inside', 'overlap', 'holds', 'three', 'count', 'trial', 'deep'];

/**
 * The cells one clue in view settles by itself once `open` is open: what a player sees next without holding anything
 * in mind. (The solver goes on from its own decisions within a step; those cells have no reason of their own.)
 */
function plainFrom(board, open) {
  const r = solve({ ...board, open }, { maxLevel: 1, maxSteps: 1, useTotal: false, reveal: false });
  return (r.steps[0]?.cells ?? []).filter((c) => r.why.has(c));
}

/** Whether a cell shows a number once open (a "?" and plain honey show none). */
const showsClue = (board, c) => (board.honey[c] ? board.mark[c] === RADIUS : board.mark[c] !== HIDDEN && board.mark[c] !== NONE);

/**
 * Of the cells a step settles (`cands`, each with its clues in `why`), the one that leads on: first by what opening
 * that very cell lets a player work out next, then by what its clue does once applied in full (a clue that needs
 * three honey often leads on only when all three are marked), then a cell that shows a number, then fewer clues.
 * "Next" is what one clue in view settles that none did before.
 */
function leading(board, open, cands, why) {
  const known = new Set([...cands, ...plainFrom(board, Uint8Array.from(open))]);
  const news = (cells) => {
    const next = Uint8Array.from(open);
    for (const c of cells) next[c] = 1;
    let k = 0;
    for (const c of plainFrom(board, next)) if (!known.has(c)) k++;
    return k;
  };
  const byClue = new Map();
  for (const c of cands) {
    const key = why.get(c)?.join() ?? 'cell' + c;
    if (!byClue.has(key)) byClue.set(key, []);
    byClue.get(key).push(c);
  }
  let best = cands[0], top = null;
  for (const cells of byClue.values()) {
    const whole = news(cells);
    for (const c of cells) {
      const score = [cells.length === 1 ? whole : news([c]), whole, showsClue(board, c) ? 1 : 0, -(why.get(c)?.length ?? Infinity)];
      if (!top || score.some((v, i) => v !== top[i] && score.slice(0, i).every((w, j) => w === top[j]) && v > top[i])) { best = c; top = score; }
    }
  }
  return best;
}

/**
 * The cell to work out next from the cells open now (`open`: 1 per open cell, as a play keeps it), the clues it rests
 * on ('c<cell>' a cell's count, 'l<line>' a line clue, 'p<patch>' a patch), whether the honey total is one of them, and
 * the technique (TECHS). The easiest step there is: the clues on the board before the honey total unless counting it is
 * the easier way. Of all the cells that can be worked out that way, the one that leads on (`leading`): a tip on a
 * cell that opens nothing further only when no other does. A trial names the clues of its chain. Null when nothing is
 * left to work out (or nothing can be).
 * @returns {{ cell: number, honey: boolean, from: string[], total: boolean, tech: string } | null}
 */
export function findTip(board, open) {
  const now = { ...board, open: Uint8Array.from(open) };
  // the clues on the board first; the honey total when they settle nothing, or only by a harder step than it takes
  let r = solve(now, { maxSteps: 1, useTotal: false });
  if (!r.steps.length || r.steps[0].grade > 1) {
    const t = solve(now, { maxSteps: 1 });
    if (t.steps.length && (!r.steps.length || t.steps[0].grade < r.steps[0].grade)) r = t;
  }
  const step = r.steps[0];
  if (!step) return null;
  // the solver goes on with the clues of the cells it opens itself: only those settled by clues in view count
  const seen = (src) => src[0] !== 'c' || !!now.open[+src.slice(1)];
  let cands = step.cells.filter((c) => r.why.get(c)?.every(seen));
  if (!cands.length) cands = step.cells;
  const best = cands.length > 1 ? leading(board, now.open, cands, r.why) : cands[0];
  const srcs = r.why.get(best) ?? [];
  return { cell: best, honey: !!board.honey[best], from: [...new Set(srcs.filter((s) => s !== 'total'))], total: srcs.includes('total'), tech: r.how.get(best) ?? 'deep' };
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
