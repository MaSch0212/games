// Hive's difficulty: from the steps the solver needed, each graded on the ladder (solver.js; docs/hive-generator.md
// "The ladder" has how it was found).
//
// A tier is the hardest kind of step a level asks for, and how often it asks:
//   Easy    one clue at a time (grade 1).
//   Medium  two clues where one lies inside the other, a clue with the honey left (grade 2). Easy never needs the
//           honey left.
//   Hard    a few steps of grade 3: two clues that overlap, a clue that holds two others.
//   Expert  more of those, and a few steps of grade 4: three clues together that are easy to hold (numbers on cells,
//           or two kinds of clue with one line clue at most), wider windows.
//   Master  more of those, grade 5: the widest windows, three clues of three kinds or with two line clues.
// No tier asks for a trial ("were this cell honey ..."): the owner's second test round, docs/hive-difficulty.md.
// A level that needs a step beyond the ladder (a trial, a wider window) is rated Master and `beyond`: the generator
// makes none, a player's own level may be one.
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
/**
 * The cells that easier steps (grade 1 and 2) must decide between two harder ones (grade 3 and up) for the level to
 * read as spaced out: with fewer, the player gets past one hard step only to be stuck on the next (the owner, after
 * the second test round: "not very fun").
 */
export const RELIEF = 3;

/** A step's grade (steps of older solves carry only a level). */
export const gradeOfStep = (s) => s.grade ?? (s.level === 1 ? 1 : 6);

/**
 * { tier: 1..5 (0 when the level needs a guess), reach (the tier of the steps taken, also when the solve got stuck), score, peak (the highest grade), beyond (a step off the ladder),
 * stats: { g (steps per grade, g[1]..g[6]), left (those of them that count clues against the honey left), spots (per
 * grade, the sets of clues its steps rest on: the places to look at; spotsLeft: those of them that count the honey
 * left), close (the
 * harder steps, grade 3 and up, that come within RELIEF cells of the harder step before them), tiling, l1, l2, l3,
 * capped, hard (steps above grade 1), lead (share of the capped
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
  const st = { g: [0, 0, 0, 0, 0, 0, 0], left: [0, 0, 0, 0, 0, 0, 0], spots: [0, 0, 0, 0, 0, 0, 0], spotsLeft: [0, 0, 0, 0, 0, 0, 0], close: 0, tiling: board.tiling ?? 'hex', l1: 0, l2: 0, l3: 0, capped: 0, hard: 0, lead: 0, stretch: 0, longest: 0 };
  for (let c = 0; c < board.n; c++) if (!board.open[c]) st.capped++;
  let score = 0, peak = 0, run = 0, longest = 0, lead = -1;
  let since = Infinity; // cells that easier steps decided since the last harder one
  for (const s of solved.steps) {
    const g = gradeOfStep(s);
    st.g[g]++;
    if (s.tech === 'count') st.left[g]++;
    st.spots[g] += s.spots ?? 1;
    st.spotsLeft[g] += s.spots ? s.spotsLeft ?? 0 : s.tech === 'count' ? 1 : 0;
    if (g >= 3) { if (since < RELIEF) st.close++; since = 0; } else since += s.cells.length;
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
  const few = fewFor(st.capped, board.tiling);
  // (reach: the tier of the steps taken, also of a solve that got stuck; the generator steers a growing level by it)
  const reach = peak <= 1 ? 1 : peak === 2 ? 2 : peak === 3 ? (st.g[3] <= few ? 3 : 4) : peak === 4 ? (st.g[4] <= few ? 4 : 5) : 5;
  return { tier: solved.solved ? reach : 0, reach, score, peak, beyond, stats: st };
}

/**
 * Extreme, asked of the generator as a tier above Master (Endless only): Master's kinds of step, as many as a level
 * can be made to hold, and they may follow each other directly. A level made so is rated Master like any other (a
 * rating has five tiers); what makes it Extreme is how many harder steps it holds (`shortfall`): about one and a half
 * times to twice a Master's, three of them of the hardest grade. Master's cap (`masterMax`) is not what holds a Master back (measured 2026-12-22: a Master has one or two
 * steps of grade 5, far under its cap): the generator thins every clue it can and opens no cell for an Extreme, and
 * keeps the hardest of many tries (generator.js).
 */
export const EXTREME = 6;

/** Whether a rating fits a level asked to be of `tier` at most: not above it, on the ladder, and no slog (Extreme is one). */
export function within(rating, tier) {
  return rating.tier > 0 && rating.tier <= tier && !rating.beyond && (tier >= EXTREME || rating.stats.g[5] <= masterMax(rating.stats.capped));
}

/**
 * Whether a level's harder steps are spaced out: none comes within RELIEF cells of the one before it. The generator
 * keeps Hard, Expert and Master levels so, and tries again. (A Master allowed one such pair hit a little more often,
 * 38 of 60 against 33: not worth a second rule.)
 */
export const spaced = (rating) => rating.stats.close === 0;

/**
 * How much a level of `tier` lacks of what its tier is about (0: nothing; the generator tries again when something is
 * missing, and keeps what a level has while it opens more cells). A Medium holds two steps of two clues. A Hard three
 * steps above single clues with one of its own grade among them that is not a count of the honey left (that is no
 * harder than Medium's, only later); on hexagons two places of its own grade (with one the owner found a Hard too
 * easy). An Expert a step of its own grade and three of grade 3 and up. A Master two of its own and four of grade 3
 * and up: what the owner found too hard for an Expert in the second test round (docs/hive-difficulty.md). One more on
 * a board of 80 capped cells or more (Master: of 150). A missing step of the tier's own grade weighs as three others.
 */
export function shortfall(rating, tier) {
  const st = rating.stats, g = st.g, big = st.capped >= 80 ? 1 : 0;
  const miss = (have, want) => Math.max(0, want - have);
  if (tier === 2) return miss(g[2], 2 + big);
  if (tier === 3) return 3 * miss(st.spots[3] - st.spotsLeft[3], 1) + miss(st.spots[3], st.tiling === 'hex' ? 2 : 1) + miss(g[2] + g[3], 3 + big);
  if (tier === 4) return 3 * miss(g[4], 1) + miss(g[3] + g[4], 3 + big);
  if (tier === 5) return 3 * miss(g[5], 2) + miss(g[3] + g[4] + g[5], 4 + (st.capped >= 150 ? 1 : 0));
  // Extreme: three steps of grade 5 and, with those of grade 3 and 4, four and one more per 50 capped cells. About one
  // try in ten to twenty holds that, and a try takes under a second (a Master's median is one step of grade 5 and four
  // in all). Five and one per 40 was tried: one worker missed it in 4 of 12 levels, after up to 45 s.
  if (tier >= EXTREME) return 3 * miss(g[5], 3) + miss(g[3] + g[4] + g[5], 4 + Math.floor(st.capped / 50));
  return 0;
}

/** Whether a level of `tier` holds too little of what its tier is about (see `shortfall`). */
export const lean = (rating, tier) => shortfall(rating, tier) > 0;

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
