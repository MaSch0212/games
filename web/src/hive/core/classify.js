// Hive's difficulty: from the steps the solver needed, each graded on the ladder (solver.js; docs/hive-generator.md
// "The ladder" has how it was found).
//
// A tier is the hardest kind of step a level asks for, and how often it asks:
//   Easy    one clue at a time (grade 1).
//   Medium  two clues where one lies inside the other, a clue with the honey left (grade 2). Easy never needs the
//           honey left.
//   Hard    a few steps of grade 3: two clues that overlap, a clue that holds two others.
//   Expert  more of those, and a few steps of grade 4: three clues together, wider windows.
//   Master  more of those, grade 5: the widest windows, short trials.
// A level that needs a step beyond the ladder (a long or nested trial) is rated Master and `beyond`: the generator makes
// none, a player's own level may be one.
import { solve } from './solver.js';

export const TIERS = ['easy', 'medium', 'hard', 'expert', 'master'];

/** What a step of each grade weighs in the score (a level's load, to compare levels of one tier). */
export const WEIGHT = [0, 0, 1, 3, 6, 10, 15];

/**
 * How many steps of its own top grade Hard (grade 3) and Expert (grade 4) may hold: a few, a little more on a big board;
 * one fewer on octagons and blocks, where each such step asks more (solver.js WIDE).
 */
export const fewFor = (capped, tiling = 'hex') => (tiling === 'hex' ? 2 : 1) + Math.floor(capped / 60);
/** How many steps of grade 5 a Master may hold: more is a slog, not a puzzle. */
export const masterMax = (capped) => 4 + Math.floor(capped / 40);

/** A step's grade (steps of older solves carry only a level). */
export const gradeOfStep = (s) => s.grade ?? (s.level === 1 ? 1 : 6);

/**
 * { tier: 1..5 (0 when the level needs a guess), score, peak (the highest grade), beyond (a step off the ladder),
 * stats: { g (steps per grade, g[1]..g[6]), left (those of them that count clues against the honey left), l1, l2, l3, capped, hard (steps above grade 1), lead (share of the capped
 * cells decided before the first hard step), stretch (the longest share decided by single clues in a row), longest
 * (that run in cells) } }.
 */
/** @param {{ solved: boolean, steps: any[], state?: Int8Array, why?: Map<number, string[]> }} [solved] */
export function rate(board, solved = solve(board)) {
  const r = rateSteps(board, solved);
  // Easy never needs the honey left (a new player does not think of the counter): a level rated Easy that used it is
  // rated from a solve without it, and is Medium when it cannot do without (or only by harder steps)
  if (r.tier === 1 && solved.steps.some((s) => s.kinds?.includes('total'))) {
    const plain = solve(board, { useTotal: false });
    const p = plain.solved ? rateSteps(board, plain) : null;
    if (p && p.tier === 1) return p;
    r.tier = 2;
  }
  return r;
}

/** The rating of a solve's steps as they are. @param {{ solved: boolean, steps: any[] }} solved */
function rateSteps(board, solved) {
  const st = { g: [0, 0, 0, 0, 0, 0, 0], left: [0, 0, 0, 0, 0, 0, 0], l1: 0, l2: 0, l3: 0, capped: 0, hard: 0, lead: 0, stretch: 0, longest: 0 };
  for (let c = 0; c < board.n; c++) if (!board.open[c]) st.capped++;
  let score = 0, peak = 0, run = 0, longest = 0, lead = -1;
  for (const s of solved.steps) {
    const g = gradeOfStep(s);
    st.g[g]++;
    if (s.tech === 'count') st.left[g]++;
    peak = Math.max(peak, g);
    if (s.level === 1) { st.l1++; run += s.cells.length; continue; }
    if (lead < 0) lead = run;
    longest = Math.max(longest, run);
    run = 0;
    st.hard++;
    if (s.level === 2) st.l2++; else st.l3++;
    score += WEIGHT[g];
  }
  longest = Math.max(longest, run);
  st.lead = st.capped ? Math.max(0, lead < 0 ? run : lead) / st.capped : 0;
  st.stretch = st.capped ? longest / st.capped : 0;
  st.longest = longest;
  const beyond = st.g[6] > 0;
  if (!solved.solved) return { tier: 0, score, peak, beyond, stats: st };
  const few = fewFor(st.capped, board.tiling);
  const tier = peak <= 1 ? 1 : peak === 2 ? 2 : peak === 3 ? (st.g[3] <= few ? 3 : 4) : peak === 4 ? (st.g[4] <= few ? 4 : 5) : 5;
  return { tier, score, peak, beyond, stats: st };
}

/** Whether a rating fits a level asked to be of `tier` at most: not above it, on the ladder, and no slog. */
export function within(rating, tier) {
  return rating.tier > 0 && rating.tier <= tier && !rating.beyond && rating.stats.g[5] <= masterMax(rating.stats.capped);
}

/**
 * Whether a level of `tier` holds too little of what its tier is about (the generator tries again): a Medium two steps
 * of two clues, a Hard three steps above single clues with one of its own grade among them that is not a count of the
 * honey left (that is no harder than Medium's, only later), an Expert a step of its own grade and four of grade 3 and up, a Master two of its own and six of grade 3 and
 * up; one more (Master: two) on a board of 80 capped cells or more.
 */
export function lean(rating, tier) {
  const g = rating.stats.g, big = rating.stats.capped >= 80 ? 1 : 0;
  if (tier === 2) return g[2] < 2 + big;
  if (tier === 3) return g[3] - rating.stats.left[3] < 1 || g[2] + g[3] < 3 + big;
  if (tier === 4) return !g[4] || g[3] + g[4] < 4 + big;
  if (tier === 5) return g[5] < 2 || g[3] + g[4] + g[5] < 6 + 2 * big;
  return false;
}

/**
 * [most mistakes for two stars, for three stars]: three stars allow a mistake on every level (no mistake at all is the
 * Flawless badge's), one more per four hard steps and per 100 capped cells; two stars allow twice that.
 * Easy and Medium 1 / 2, Hard about 2 / 4, Master about 3 / 6, a full-size Master 5 / 10.
 */
/** @param {{ solved: boolean, steps: any[], state?: Int8Array, why?: Map<number, string[]> }} [solved] */
export function starLines(board, tier, solved = solve(board)) {
  let capped = 0;
  for (let c = 0; c < board.n; c++) if (!board.open[c]) capped++;
  const hard = solved.steps.filter((s) => s.level > 1).length;
  const three = 1 + Math.floor(hard / 4 + capped / 100);
  return [2 * three, three];
}
