// Legacy levels: the campaign, the daily challenges and the holiday levels that were released before the difficulty
// was reworked (docs/hive-difficulty.md). They are kept and played as they were, each under the id it had, so the
// results on them stay. Only their rating is today's: an old "Hard" is whatever the classifier calls it now.
//
// Two marks tell what today's five tiers cannot: `unfair` for a level that needs a trial (a step off the ladder, which
// no level made today has), `extreme` for one on the ladder that holds what an Extreme of Endless holds
// (classify.js EXTREME). Both are rated Master.
import { EXTREME, TIERS, lean, rate, starLines } from './classify.js';
import { parSeconds } from './par.js';
import { parse } from './rules.js';
import { solve } from './solver.js';

/** The mark of a rating beyond a plain Master: 'unfair', 'extreme' or null. */
export const markOf = (rating) => (rating.tier < 5 ? null : rating.beyond ? 'unfair' : lean(rating, EXTREME) ? null : 'extreme');

/** What a level is called: its mark when it has one, else its tier's name. */
export const labelOf = (level) => (level.unfair ? 'unfair' : level.extreme ? 'extreme' : TIERS[level.tier - 1]);

/** The id of a campaign level: a hash of its comb, so the same comb has the same id. */
export function levelId(level) {
  // a level without patches keeps the id it had before there were patches, a hexagon level the id from before tilings
  const rows = level.rows.join('/') + level.marks.join('/') + JSON.stringify(level.lines) + (level.patches ? level.patches.join('/') : '') +
    (level.tiling ? '|' + level.tiling + '|' + (level.blocks ?? []).join('/') : '');
  let h = 2166136261;
  for (const ch of rows) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return 'h' + (h >>> 0).toString(36);
}

/**
 * A level with today's rating: its tier, star lines and par, and its mark (`unfair: true` or `extreme: true`, else
 * neither). Everything else stays, the id first of all. A level today's solver cannot finish without a guess is
 * Master and unfair.
 */
export function rerated(level) {
  const board = parse(level), solved = solve(board), rating = rate(board, solved);
  const tier = rating.tier || 5, mark = rating.tier ? markOf(rating) : 'unfair';
  const { unfair: _u, extreme: _e, ...rest } = level;
  return { ...rest, tier, stars: starLines(board, tier, solved), par: parSeconds(board, solved), ...(mark ? { [mark]: true } : {}) };
}
