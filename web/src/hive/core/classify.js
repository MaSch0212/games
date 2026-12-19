// Hive's difficulty: from the steps the solver needed. The numbers are a first guess, tuned in the polish rounds
// (docs/hive-generator.md).
import { solve } from './solver.js';

export const TIERS = ['easy', 'medium', 'hard', 'expert', 'master'];

/** Weight of a round by its step: a single clue, two clues, a trial of depth 1 or 2. */
export const WEIGHTS = { l2: 1, l3d1: 4, l3d2: 15 };
/** The highest score of each tier (Master has none). A depth-2 trial is always Master. */
export const LIMITS = { easy: 0, medium: 4, hard: 16, expert: 60 };

/** The highest score a level of `tier` may have (Master: grows with its capped cells, so big levels stay playable). */
export function maxScore(tier, capped) {
  if (tier >= 5) return 120 + capped * 0.15;
  return LIMITS[TIERS[tier - 1]];
}

/** { tier: 1..5 (0 when the level needs a guess), score, stats: { l1, l2, l3, l3d2, capped, minFrontier } }. */
export function rate(board, solved = solve(board)) {
  const st = { l1: 0, l2: 0, l3: 0, l3d2: 0, capped: 0, minFrontier: Infinity };
  for (let c = 0; c < board.n; c++) if (!board.open[c]) st.capped++;
  for (const s of solved.steps) {
    if (s.level === 1) st.l1++;
    else {
      if (s.level === 2) st.l2++;
      else { st.l3++; if (s.depth > 1) st.l3d2++; }
      st.minFrontier = Math.min(st.minFrontier, s.frontier);
    }
  }
  const score = st.l2 * WEIGHTS.l2 + (st.l3 - st.l3d2) * WEIGHTS.l3d1 + st.l3d2 * WEIGHTS.l3d2;
  if (!solved.solved) return { tier: 0, score, stats: st };
  let tier;
  if (st.l3d2) tier = 5;
  else if (score <= LIMITS.easy) tier = 1;
  else if (score <= LIMITS.medium && !st.l3) tier = 2;
  else if (score <= LIMITS.hard) tier = 3;
  else if (score <= LIMITS.expert) tier = 4;
  else tier = 5;
  return { tier, score, stats: st };
}

/** [most mistakes for two stars, for three stars]: more room on big and hard levels. */
export function starLines(board, tier) {
  let capped = 0;
  for (let c = 0; c < board.n; c++) if (!board.open[c]) capped++;
  const three = Math.floor((capped * tier) / 750);
  return [three + 1 + Math.floor((capped * tier) / 550), three];
}
