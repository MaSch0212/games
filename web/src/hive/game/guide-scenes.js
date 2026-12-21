// The strategy guide's small boards, one per technique a tip can name (core/tips.js TECHS): on each, the next step is
// that technique, so the scene shows it as a tip would: the clues lit, the cell ringed, then the cell opened
// (GuideScene.tsx). guide-scenes.test.ts checks that a tip on each board names its technique and lights the clues its
// text speaks of. Found by tools/hive/guide-scenes.mjs. Rows and marks as in tutorial-scenes.js.
import { SCENES } from './tutorial-scenes.js';

export const GUIDE = {
  // the open 0 has no honey: every cap around it is empty
  single: SCENES.count,
  // {3} with four caps in a row: the middle two are honey either way
  run: SCENES.together,
  // no honey left: the three caps are empty
  left: { w: 3, h: 2, rows: ['Hee', '.He'], marks: ['.nn', '..n'] },
  // two 1s: the left one counts two caps, the right one the same two and a third, which is empty
  inside: { w: 3, h: 2, rows: ['Ee.', 'hEe'], marks: ['nn.', '.nn'] },
  // a 2 and a 1 share two caps: the 2's own cap is honey, the 1's own cap empty
  overlap: { w: 4, h: 2, rows: ['eeEh', 'eEhh'], marks: ['nnn.', 'nn..'] },
  // the 2 in the middle holds both 1s, each with two caps of their own: the 2's fifth cap is empty
  holds: { w: 3, h: 3, rows: ['.eE', 'eEh', 'Ehe'], marks: ['.nn', 'nn.', 'n.n'] },
  // 1, 2, 1 down a column: the lower 1 takes one of the 2's honey, the other is among the upper 1's caps, so the
  // upper 1's third cap is empty
  three: { w: 4, h: 3, rows: ['eE.e', 'eEhh', 'hEeh'], marks: ['nn.n', 'nn..', '.nn.'] },
  // one honey left, and the 1 needs it among its two caps: the other two caps are empty
  count: { w: 3, h: 2, rows: ['eh.', 'eeE'], marks: ['n..', 'nnn'] },
  // were the ringed cap honey: the top 1 is used up, both 2s need all their other caps, and the bottom 1 counts two
  trial: { w: 4, h: 5, rows: ['.Eee', 'eheh', 'eEEe', '.hEe', 'eE.h'], marks: ['.nnn', 'n.n.', 'nnnn', '..nn', 'nn..'] },
};

/**
 * The techniques in the guide's order, easiest first, and the tier (1 Easy to 5 Master) whose levels first ask for each.
 * The honey left is simple to use, but no Easy level needs it (generator.js limitsFor): Medium.
 */
export const GUIDE_ORDER = ['single', 'run', 'inside', 'left', 'count', 'overlap', 'holds', 'three', 'trial'];
export const GUIDE_TIER = { single: 1, run: 1, inside: 2, left: 2, count: 2, overlap: 3, holds: 3, three: 4, trial: 5 };

/**
 * The techniques a level of `tier` asks for beyond single clues (those of its tier and the tiers below), in the guide's
 * order: what a player meeting the tier for the first time is shown. Easy's are the basics' help cards already.
 * @param {number} tier @returns {string[]}
 */
export const techsFor = (tier) => GUIDE_ORDER.filter((id) => GUIDE_TIER[id] > 1 && GUIDE_TIER[id] <= tier);

/** The guide's card for a tip's technique (a step off the ladder has none of its own: the last card is the nearest). */
export const guideCard = (tech) => (tech in GUIDE ? tech : 'trial');

/**
 * The level of a guide scene (rules.js format).
 * @returns {{ w: number, h: number, rows: string[], marks: string[], lines: [number, number, string, string][] }}
 */
export function guideLevel(id) {
  const s = /** @type {{ w: number, h: number, rows: string[], marks: string[] }} */ (GUIDE[id]);
  return { w: s.w, h: s.h, rows: s.rows, marks: s.marks, lines: [] };
}
