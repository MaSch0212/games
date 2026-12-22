// Tips: the next cell a player can work out from what is open now, the clues that settle it and the way they do.
import { APART, HIDDEN, NONE, RADIUS } from './rules.js';
import { createSolver, solve, TOTAL_WINDOW } from './solver.js';

/**
 * The ways of working a cell out, easiest first: what a tip names and the strategy guide explains (game/guide).
 * single: one clue has all its honey, or needs every capped cell left. run: one clue's run mark. left: the honey left
 * on the board. inside: one clue's capped cells lie inside another's. overlap: two clues share cells. holds: a clue
 * holds two others. three: three clues together. count: clues and the honey left. deep: none of these, a trial
 * (suppose the opposite and follow the clues to one that cannot be met): no level made here asks for one, a legacy
 * level marked unfair (legacy.js) or a player's own may. The guide has it too, shown only to those who met such a
 * level.
 */
export const TECHS = ['single', 'run', 'left', 'inside', 'overlap', 'holds', 'three', 'count', 'deep'];

/** What single clues settle from the cells open, each going on from the last but none shown that is not in view. */
const easyStep = (board, open) => solve({ ...board, open }, { maxLevel: 1, maxSteps: 1, useTotal: false, reveal: false });

/**
 * The cells one clue in view settles by itself once `open` is open: what a player sees next without holding anything
 * in mind. (The solver goes on from its own decisions within a step; those cells have no reason of their own.)
 */
function plainFrom(board, open) {
  const r = easyStep(board, open);
  return (r.steps[0]?.cells ?? []).filter((c) => r.why.has(c));
}

/**
 * Whether a cell tells the player something once open: a number that still counts a cap. (A "?" and plain honey show
 * no number, and a number with every cell it counts open has nothing left to say.)
 */
function tells(board, open, c) {
  if (board.honey[c] ? board.mark[c] !== RADIUS : board.mark[c] === HIDDEN || board.mark[c] === NONE) return false;
  return (board.honey[c] ? board.radius[c] : board.rings[c]).some((x) => x >= 0 && x !== c && !open[x]);
}

/** The cells of a step by the clues that settle them: a player applies the whole clue. */
function byClue(cands, why) {
  const groups = new Map();
  for (const c of cands) {
    const key = why.get(c)?.join() ?? 'cell' + c;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(c);
  }
  return [...groups.values()];
}

/**
 * Of the cells a step settles (`cands`, each with its clues in `why`), the one a single clue follows: first by what
 * opening that very cell lets a player work out next, then by what its clue does once applied in full (a clue that
 * needs three honey often leads on only when all three are marked), then a cell that tells something (`tells`), then
 * fewer clues. "Next" is what one clue in view settles that none did before (another cell of a harder step too: it
 * has become easy), the cells in `known` left out. `opens`: whether a single clue follows the cell or its clue at all.
 * @returns {{ cell: number, opens: boolean }}
 */
function leading(board, open, cands, why, known = []) {
  const old = new Set([...known, ...plainFrom(board, Uint8Array.from(open))]);
  // (`same`: the cells its own clues settle with it are no news, though one clue may settle them once it is open)
  const news = (cells, same) => {
    const next = Uint8Array.from(open);
    for (const c of cells) next[c] = 1;
    let k = 0;
    for (const c of plainFrom(board, next)) if (!old.has(c) && !same.includes(c)) k++;
    return k;
  };
  const more = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i]; return false; };
  let best = cands[0], most = null;
  for (const cells of byClue(cands, why)) {
    const whole = news(cells, cells);
    for (const c of cells) {
      const score = [cells.length === 1 ? whole : news([c], cells), whole, tells(board, open, c) ? 1 : 0, -(why.get(c)?.length ?? Infinity)];
      if (!most || more(score, most)) { best = c; most = score; }
    }
  }
  return { cell: best, opens: most[0] + most[1] > 0 };
}

/** The solver for the board with `cells` open too. */
function solverAfter(board, open, cells) {
  const next = Uint8Array.from(open);
  for (const c of cells) next[c] = 1;
  return createSolver({ ...board, open: next });
}

/**
 * Whether grade g settles a cell there (`s`: solverAfter) that it took a higher grade for before, or that could not
 * be worked out at all (`reach`: cell -> the lowest grade that settles it from the board as it stands): a harder
 * step made possible, or an easier way to a cell than there was.
 */
function newAt(s, g, reach) {
  for (const c of s.peek(g).keys()) if ((reach.get(c) ?? Infinity) > g) return true;
  return false;
}

/**
 * Of the cells a step settles, one whose clue applied in full makes a harder step possible (`newAt`), the lowest
 * grade first; of that clue's cells one that tells something. -1 when none does.
 */
function onward(board, open, cands, why, top, reach) {
  const groups = byClue(cands, why), solvers = [];
  for (let g = 2; g <= top; g++) {
    for (let i = 0; i < groups.length; i++) {
      solvers[i] ??= solverAfter(board, open, groups[i]);
      if (newAt(solvers[i], g, reach)) return groups[i].find((c) => tells(board, open, c)) ?? groups[i][0];
    }
  }
  return -1;
}

/** How many cells one tip shows at most. */
export const TIP_CELLS = 4;

/**
 * The fewest of a step's cells that lead on together (`leads(cells)`), when no one of them does: two honey cells, each
 * settled by its own clue, that complete a third clue only between them. Whole clues are left out first, then single
 * cells, from either end (the smaller result counts). Null when all of them together lead nowhere, or it takes more
 * than a tip shows (TIP_CELLS).
 */
function together(cands, why, leads) {
  if (cands.length < 2 || !leads(cands)) return null;
  const thin = (parts, set) => {
    for (const part of parts) {
      const rest = set.filter((c) => !part.includes(c));
      if (rest.length && leads(rest)) set = rest;
    }
    return set;
  };
  const clues = byClue(cands, why);
  let best = null;
  for (const order of [clues, [...clues].reverse()]) {
    let set = thin(order, cands);
    // (single cells only once the set is small: each try is a solve)
    if (set.length <= 3 * TIP_CELLS) set = thin(order.flat().map((c) => [c]), set);
    if (!best || set.length < best.length) best = set;
  }
  return best.length <= TIP_CELLS ? best : null;
}

/**
 * The harder steps there are, grade by grade from the one after `grade` up to `top` (no trials), each worked out from
 * the clues as they stand: the easier cells are not applied first, so a tip's clues say all there is to it. The clues
 * on the board before the honey left, as for the easiest step (the honey left joins the ladder's clues only near the
 * end: before that it would find the same again). Cells an easier grade settles are left out; `reach` gets each
 * cell's grade.
 * @returns {{ grade: number, cells: number[], found: Map<number, { srcs: string[], tech: string }> }[]}
 */
function rungsAbove(board, open, grade, top, reach) {
  const from = () => ({ ...board, open: Uint8Array.from(open) });
  const solvers = [createSolver(from(), { useTotal: false })];
  if (solvers[0].unknown <= TOTAL_WINDOW) solvers.push(createSolver(from()));
  const rungs = [];
  for (let g = Math.max(2, grade + 1); g <= top; g++) {
    const here = [];
    for (const s of solvers) {
      const found = s.peek(g);
      const cells = [...found.keys()].filter((c) => !reach.has(c));
      if (cells.length) rungs.push({ grade: g, cells, found });
      here.push(...cells);
    }
    for (const c of here) reach.set(c, g);
  }
  return rungs;
}

/**
 * The cell to work out next from the cells open now (`open`: 1 per open cell, as a play keeps it), the clues it rests
 * on ('c<cell>' a cell's count, 'l<line>' a line clue, 'p<patch>' a patch), whether the honey total is one of them, and
 * the technique (TECHS). A trial names the clues of its chain. Null when nothing is left to work out (or nothing can
 * be). `cells`: when only several cells together lead on, all of them, each with the clues that settle it and its
 * technique (the first is `cell`, and `from` has the clues of them all).
 *
 * Which cell, by what follows it (a tip should get the player going again), the first that applies:
 * 1. Of the easiest step there is (the clues on the board before the honey left, unless counting it is the easier
 *    way), a cell that a single clue follows (`leading`); or, when it is single clues, the fewest of its cells that
 *    a single clue follows together (`together`).
 * 2. A harder step that a single clue follows, the lowest grade first (`rungsAbove`): a player stuck on it gains
 *    nothing from plain honey or a "?" they overlooked.
 * 3. A cell that makes a harder step possible (`onward`): of the easiest step first, then of the harder ones; then
 *    the fewest cells of the easiest step that do so together.
 * 4. The best cell of the easiest step, though nothing follows from it. Such a tip says so (`dead`), unless its cap is
 *    the last one: the game tells the player and does not use the tip up.
 * Nothing here goes above the level's own grade (`opts.top`: its tier, 1 to 5): more can be worked out on a board
 * than its level asks for (three clues together often settle what one clue and then two do), and a Medium is not
 * shown that. An Easy knows single clues only.
 * @param {{ top?: number }} [opts]
 * @returns {{ cell: number, honey: boolean, from: string[], total: boolean, tech: string, dead?: boolean, cells?: { cell: number, honey: boolean, from: string[], tech: string }[] } | null}
 */
export function findTip(board, open, opts = {}) {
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
  const tip = (cell, srcs, tech) => ({ cell, honey: !!board.honey[cell], from: [...new Set(srcs.filter((s) => s !== 'total'))], total: srcs.includes('total'), tech });
  const mine = (cell) => tip(cell, r.why.get(cell) ?? [], r.how.get(cell) ?? 'deep');
  // several cells as one tip: the first with the clues of them all
  const several = (cells) => ({
    ...tip(cells[0], cells.flatMap((c) => r.why.get(c) ?? []), r.how.get(cells[0]) ?? 'deep'),
    cells: cells.map((c) => ({ cell: c, honey: !!board.honey[c], from: r.why.get(c) ?? [], tech: r.how.get(c) ?? 'deep' })),
  });
  const after = (cells) => { const next = Uint8Array.from(now.open); for (const c of cells) next[c] = 1; return next; };
  // nothing follows from the cell, and it is not the last cap
  const last = (cell) => { const t = mine(cell); return now.open.some((o, c) => !o && c !== cell) ? { ...t, dead: true } : t; };
  const top = Math.min(opts.top ?? 5, 5);
  const pick = leading(board, now.open, cands, r.why);
  if (pick.opens) return mine(pick.cell);
  if (step.grade === 1) {
    const plain = new Set(plainFrom(board, Uint8Array.from(now.open)));
    const set = together(cands, r.why, (cells) => plainFrom(board, after(cells)).some((c) => !plain.has(c)));
    if (set) return several(set);
  }
  if (top < 2) return last(pick.cell);

  // cell -> the lowest grade that settles it from the board as it stands (single clues also through their own decisions)
  const reach = new Map();
  for (const c of easyStep(board, now.open).steps[0]?.cells ?? []) reach.set(c, 1);
  for (const c of cands) if (!reach.has(c)) reach.set(c, step.grade);
  const rungs = rungsAbove(board, now.open, step.grade, top, reach);
  const whyOf = (rung) => new Map(rung.cells.map((c) => [c, rung.found.get(c).srcs]));
  const theirs = (rung, cell) => tip(cell, rung.found.get(cell).srcs, rung.found.get(cell).tech);
  // (what single clues reach anyway, one after the other, is no news after a harder step)
  const easy = [...reach].filter(([, g]) => g === 1).map(([c]) => c);
  for (const rung of rungs) {
    const up = leading(board, now.open, rung.cells, whyOf(rung), easy);
    if (up.opens) return theirs(rung, up.cell);
  }
  // no tip is followed by a single clue: one that makes a harder step possible, the easiest step's cells first
  const on = onward(board, now.open, cands, r.why, top, reach);
  if (on >= 0) return mine(on);
  for (const rung of rungs) {
    const up = onward(board, now.open, rung.cells, whyOf(rung), top, reach);
    if (up >= 0) return theirs(rung, up);
  }
  if (step.grade === 1) {
    const set = together(cands, r.why, (cells) => {
      const s = solverAfter(board, now.open, cells);
      for (let g = 2; g <= top; g++) if (newAt(s, g, reach)) return true;
      return false;
    });
    if (set) return several(set);
  }
  return last(pick.cell);
}

/** How many tips a player can hold. */
export const TIP_MAX = 3;
/**
 * The longest a tip takes to charge, in seconds. Three minutes until 2026-12-22: tips cost the gold stars already, and
 * waiting that long while stuck is no fun; under two a tip would come before a hard step had a fair try (the owner's
 * three-clue steps took about 40 s).
 */
export const TIP_WAIT_MAX = 120;

/**
 * Play time a tip takes to charge (ms): about 60 % of the level's par, between 30 s and 2 minutes (a quick level charges
 * quickly; a long one as before).
 */
export function tipMs(par = 0) {
  return Math.min(TIP_WAIT_MAX, Math.max(30, Math.round((par * 0.6) / 5) * 5)) * 1000;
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

/**
 * Why a cell is what it is, from the cells open now: the clues in view that settle it, which a wrong move on it goes
 * against (the play screen rims them in red after a mistake). The easiest reason first: one clue that the wrong
 * answer breaks by itself; then the ladder's sets of clues from the board as it stands, the lowest grade first and
 * without the honey left before with it; then the clues that break when single clues are followed from the wrong
 * answer (`tech` deep; four clues at most). Shaped as a tip (`findTip`); `tech` null and no clues when nothing in view
 * settles the cell yet: the move was a guess, or other cells come first.
 * @returns {{ cell: number, honey: boolean, from: string[], total: boolean, tech: string | null }}
 */
export function explain(board, open, cell) {
  const now = { ...board, open: Uint8Array.from(open) };
  const out = (srcs, tech) => ({ cell, honey: !!board.honey[cell], from: [...new Set(srcs.filter((s) => s !== 'total'))], total: srcs.includes('total'), tech });
  const withTotal = createSolver(now), broken = withTotal.refute(cell, board.honey[cell] ? 0 : 1);
  if (broken?.chain === 1) return out(broken.srcs, broken.tech);
  const plain = createSolver(now, { useTotal: false });
  for (let g = 2; g <= 5; g++) {
    const found = plain.peek(g).get(cell) ?? withTotal.peek(g).get(cell);
    if (found) return out(found.srcs, found.tech);
  }
  // (a chain of more clues than a tip shows cells says little when rimmed: other cells come first there too)
  return broken && broken.srcs.length <= TIP_CELLS ? out(broken.srcs, broken.tech) : out([], null);
}

/**
 * The variations of each technique, as the strategy guide tells them apart: one worked example each (game/guide).
 * They differ in what a player has to see, not in what the solver does.
 *   single  full: the clue has all its honey, the rest is empty.  need: it needs every cap left.
 *   run     middle: {n} with no honey found yet, the caps every placement covers are honey.  far: {n} with honey
 *           found, the run grows from it and the caps it cannot reach are empty.  apart: -n-.
 *   left    none: no honey left.  all: every cap left is honey.
 *   inside  same: both clues need the same, the outer one's other caps are empty.  more: the difference fills them.
 *           (none: the counts alone do not tell, a {n} or -n- of one of them does; the technique's own line stands)
 *   count   rest: one clue takes all that is left, the other caps are empty.  fill: what is left after it fills the
 *           other caps.  sum: two clues or three added up.
 *   overlap numbers: two numbers on cells.  line: a line clue among the two.
 *   holds   used: the two use the big one up (the mirror case, the big one needing more, is rare: told in a line).
 *   three   chain: the middle clue shares caps with both others, which share none.  knot: all three share.
 *   deep    trial: a step off the ladder, which a player takes by trying a cap out.
 */
export const VARIANTS = {
  single: ['full', 'need'], run: ['middle', 'far', 'apart'], left: ['none', 'all'], inside: ['same', 'more'],
  count: ['rest', 'fill', 'sum'], overlap: ['numbers', 'line'], holds: ['used'], three: ['chain', 'knot'], deep: ['trial'],
};

/**
 * Which variation of its technique a tip is (VARIANTS; null: none of them), from the board as `open` has it.
 * @param {{ cell: number, honey: boolean, from: string[], tech: string }} tip
 */
export function tipVariant(board, open, tip) {
  const honey = !!tip.honey;
  const caps = (src) => {
    const at = +src.slice(1);
    const cells = src[0] === 'l' ? board.lines[at].cells : src[0] === 'p' ? board.patches[at].cells : board.honey[at] ? board.radius[at] : board.rings[at];
    return cells.filter((c) => c >= 0 && !open[c]);
  };
  switch (tip.tech) {
    case 'single': return honey ? 'need' : 'full';
    case 'run': {
      const src = tip.from[0], at = src ? +src.slice(1) : -1, line = src?.[0] === 'l';
      if ((line ? board.lines[at].mod : src ? board.mark[at] : NONE) === APART) return 'apart';
      const cells = line ? board.lines[at].cells : src ? board.rings[at] : [];
      return cells.some((c) => c >= 0 && open[c] && board.honey[c]) ? 'far' : 'middle';
    }
    case 'left': return honey ? 'all' : 'none';
    case 'inside': {
      const variant = honey ? 'more' : 'same';
      if (tip.from.length !== 2) return variant;
      const [inner, outer] = tip.from.map(caps).sort((a, b) => a.length - b.length);
      const need = (cells) => cells.reduce((k, c) => k + board.honey[c], 0);
      const rest = need(outer) - need(inner);
      return !inner.includes(tip.cell) && rest === (honey ? outer.length - inner.length : 0) ? variant : null;
    }
    case 'count': return tip.from.length > 1 ? 'sum' : honey ? 'fill' : 'rest';
    case 'overlap': return tip.from.some((f) => f[0] === 'l') ? 'line' : 'numbers';
    case 'holds': return 'used';
    case 'three': {
      const sets = tip.from.map(caps), share = (a, b) => sets[a].some((c) => sets[b].includes(c));
      return sets.length === 3 && share(0, 1) && share(0, 2) && share(1, 2) ? 'knot' : 'chain';
    }
    case 'deep': return 'trial';
    default: return null;
  }
}

/** The guide's example for a tip: of its variation, or the technique's first where it is none of them (null: it has none). */
export const guideVariant = (variant, tech) => variant ?? VARIANTS[tech]?.[0] ?? null;

/**
 * A level's steps as a player takes them, one entry per step and technique in it: { tech, variant, cells } (cells:
 * how many that step settles that way). It goes step by step as a tip does: the clues on the board first, the honey
 * left only where they settle nothing or it is the easier way. A step off the ladder is `deep`, `trial`, whatever
 * it took (a trial, a wider window): to a player it is a cap tried out.
 * @returns {{ tech: string, variant: string, cells: number }[]}
 */
export function techniqueSteps(board) {
  const open = Uint8Array.from(board.open);
  const out = [];
  for (;;) {
    const now = { ...board, open: Uint8Array.from(open) };
    let r = solve(now, { maxSteps: 1, useTotal: false });
    if (!r.steps.length || r.steps[0].grade > 1) {
      const t = solve(now, { maxSteps: 1 });
      if (t.steps.length && (!r.steps.length || t.steps[0].grade < r.steps[0].grade)) r = t;
    }
    const step = r.steps[0];
    if (!step) break;
    const here = new Map();
    if ((step.grade ?? (step.level === 1 ? 1 : 6)) >= 6) here.set('deep.trial', step.cells.length);
    for (const cell of step.cells) {
      const tech = r.how.get(cell);
      if (!tech || tech === 'deep') continue;
      const from = (r.why.get(cell) ?? []).filter((s) => s !== 'total');
      const variant = tipVariant(board, open, { cell, honey: !!board.honey[cell], from, tech });
      if (variant) here.set(tech + '.' + variant, (here.get(tech + '.' + variant) ?? 0) + 1);
    }
    for (const [key, cells] of here) { const [tech, variant] = key.split('.'); out.push({ tech, variant, cells }); }
    for (const cell of step.cells) open[cell] = 1;
  }
  return out;
}

/**
 * The techniques a level asks for, each with the variations of it that come up (VARIANTS), in the order they are
 * met and each once: what the game shows a player before the level, as far as they have not seen it (game/Game.tsx).
 * @returns {{ tech: string, variant: string }[]}
 */
export function techniquesOf(board) {
  const seen = new Set();
  return techniqueSteps(board).filter((s) => !seen.has(s.tech + '.' + s.variant) && seen.add(s.tech + '.' + s.variant)).map(({ tech, variant }) => ({ tech, variant }));
}
