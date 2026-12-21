// Hive's difficulty: from the steps the solver needed (docs/hive-generator.md has how the numbers were found).
//
// Each hard step (two clues together, or a trial) has a cost: what it asks of the player, less when several ways lead
// on (a player who finds one of four is not stuck long). The score is their sum over the board's size (a big board
// may hold more hard steps for the same difficulty, but not in proportion: each still has to be found).
import { solve } from './solver.js';

export const TIERS = ['easy', 'medium', 'hard', 'expert', 'master'];

/** The highest score of each tier but Master, and the hardest single step it may hold (Medium: no trial). */
// (calibrated in round 6 of docs/hive-generator.md: hexcells.net's hard levels are our Hard, its extreme ones our Expert;
// Hard holds plain trials, Expert trials that need two clues on the way, Master a nested trial or more of everything)
// (widened 2026-12-20 by a blind play test: a level of two-clue steps only felt Medium at any size, Hard and Expert felt
// a tier easier below 20 and 33)
export const LIMITS = { easy: { score: 0, peak: 0 }, medium: { score: 10, peak: 1.75 }, hard: { score: 20, peak: 7 }, expert: { score: 33, peak: 9 } };
/** Master's ceiling: harder than this is a slog, not a puzzle. */
export const MASTER_MAX = 100;

/** What a hard step asks: two plain clues 1, with a run mark or the total 1.5, three clues as sets 1.75, the total
 * alone 0.5, a group of clues 2 or 2.5, a trial 3 and 1 more per round of its chain beyond two (at most 7), a trial that needs two clues or the
 * total on the way 6 (at most 9), a nested trial 10. */
export function stepBase(s) {
  if (s.level === 2) {
    if (s.sets) return 1.75; // three clues counted as sets
    if (s.kinds?.length === 1 && s.kinds[0] === 'total') return 0.5; // counting what is left at the end
    return s.run ? 1.5 : 1;
  }
  // a group (the solver's `local` bound): three clues weighed at once 2.5, two clues with the honey total 2
  if (s.group) return s.clues >= 3 ? 2.5 : 2;
  if (s.depth > 1) return 10;
  // a trial that needs two clues together or the honey total on the way: between a plain trial and a nested one
  if (s.pairs) return Math.min(9, 6 + Math.max(0, (s.chain ?? 2) - 2));
  return Math.min(7, 3 + Math.max(0, (s.chain ?? 2) - 2));
}

/**
 * The cost of a hard step that found `ways` pairs or trials at once: base × w × 2 / (1 + w), w = min(ways, 4) (one: the
 * base; four or more: 1.6 × the base). Many ways at once are mostly one knot seen from several cells, not separate finds.
 */
export function stepCost(s) {
  const w = Math.min(4, Math.max(1, s.ways ?? 1));
  return (stepBase(s) * w * 2) / (1 + w);
}

/** The highest score a level of `tier` may have. */
export function maxScore(tier) {
  return tier >= 5 ? MASTER_MAX : LIMITS[TIERS[tier - 1]].score;
}

/**
 * { tier: 1..5 (0 when the level needs a guess), score, peak (hardest single step), stats: { l1, l2, l3, l3d2, capped,
 * hard (hard steps), lead (share of the capped cells decided before the first hard step), stretch (the longest share
 * decided by single clues in a row) } }.
 */
/** @param {{ solved: boolean, steps: any[], state?: Int8Array, why?: Map<number, string[]> }} [solved] */
export function rate(board, solved = solve(board)) {
  const r = rateSteps(board, solved);
  // Easy and Medium never need the honey total (a new player does not think of the counter) nor two clues that only
  // partly overlap: a level that does is Hard at least, and one that is harder without them is rated without them
  if (r.tier >= 1 && r.tier <= 2 && solved.steps.some((s) => s.level > 1 || s.kinds?.includes('total'))) {
    const plain = solve(board, { useTotal: false, overlap: false });
    r.tier = plain.solved ? Math.max(r.tier, rateSteps(board, plain).tier) : 3;
  }
  return r;
}

/** The rating of a solve's steps as they are. @param {{ solved: boolean, steps: any[] }} solved */
function rateSteps(board, solved) {
  const st = { l1: 0, l2: 0, l3: 0, l3d2: 0, capped: 0, hard: 0, lead: 0, stretch: 0 };
  for (let c = 0; c < board.n; c++) if (!board.open[c]) st.capped++;
  let sum = 0, peak = 0, run = 0, longest = 0, lead = -1, knot = false;
  for (const s of solved.steps) {
    if (s.level === 1) { st.l1++; run += s.cells.length; knot = false; continue; }
    if (lead < 0) lead = run;
    longest = Math.max(longest, run);
    run = 0;
    st.hard++;
    if (s.level === 2) st.l2++;
    else { st.l3++; if (s.depth > 1) st.l3d2++; }
    // nested trials one after another, with no easy move between, are one knot to the player: the first costs in full,
    // the rest a little each
    const deep = s.level === 3 && s.depth > 1;
    sum += deep && knot ? 2 : stepCost(s);
    knot = deep;
    peak = Math.max(peak, stepBase(s));
  }
  longest = Math.max(longest, run);
  st.lead = st.capped ? Math.max(0, lead < 0 ? run : lead) / st.capped : 0;
  st.stretch = st.capped ? longest / st.capped : 0;
  st.longest = longest;
  const score = Math.round((sum / Math.max(0.6, (st.capped / 100) ** 0.35)) * 10) / 10;
  if (!solved.solved) return { tier: 0, score, peak, stats: st };
  let tier = 5;
  for (let t = 1; t <= 4; t++) {
    const lim = LIMITS[TIERS[t - 1]];
    if (score <= lim.score && peak <= lim.peak) { tier = t; break; }
  }
  return { tier, score, peak, stats: st };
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
