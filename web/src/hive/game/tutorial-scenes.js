// The help cards' small boards, each a real level a player could solve without guessing, played in a loop
// (TutorialScene.tsx): the caps come off in the order the solver finds them. A feature's board needs that feature: taken
// away, not one cell can be decided at the start (tutorial-scenes.test.ts checks both). Found by searching small boards.
// Rows: . gap, e/E empty capped/open, h/H honey capped/open. Marks: n count, c together, a apart, q hidden, r honey
// count. `miss`: a wrong guess first, on that cell ([x, y]). `win`: the board celebrates when done.
import { parse } from '../core/rules.js';
import { solve } from '../core/solver.js';

export const SCENES = {
  // basics: an empty cell counts its six neighbours; each newly opened number tells more
  count: { w: 4, h: 2, rows: ['eehh', 'Eeeh'], marks: ['nn..', 'nnn.'] },
  mistake: { w: 3, h: 2, rows: ['EhE', 'hhe'], marks: ['n.n', '..n'], miss: [1, 0] },
  win: { w: 4, h: 2, rows: ['heeE', 'hhe.'], marks: ['.nnn', '..n.'], win: true },
  radius: { w: 4, h: 3, rows: ['eeee', 'ehee', 'EHee'], marks: ['nnnn', 'n.nn', 'nrnn'] },
  line: { w: 3, h: 3, rows: ['h.e', 'ehh', 'heE'], marks: ['..n', 'n..', '.nn'], lines: [[2, 0, 'sw', '']] },
  ring: { w: 4, h: 2, rows: ['.Eee', 'hhhE'], marks: ['.cnn', '...n'] },
  apart: { w: 4, h: 2, rows: ['.hEh', 'eeee'], marks: ['..a.', 'nnnn'] },
  hidden: { w: 3, h: 3, rows: ['Eeh', 'eee', 'heE'], marks: ['qn.', 'nnn', '.nn'] },
  lineRun: { w: 4, h: 2, rows: ['eehh', 'Eheh'], marks: ['nn..', 'n.n.'], lines: [[3, 0, 'sw', 'a']] },
  hole: { w: 3, h: 4, rows: ['eee', 'hh.', 'Eeh', 'eEh'], marks: ['nnn', '...', 'nn.', 'nn.'], lines: [[2, 0, 's', ''], [2, 2, 's', '']] },
};

/**
 * The level of a scene (rules.js format).
 * @returns {{ w: number, h: number, rows: string[], marks: string[], lines: [number, number, string, string][] }}
 */
export function sceneLevel(id) {
  const s = SCENES[id];
  return { w: s.w, h: s.h, rows: s.rows, marks: s.marks, lines: /** @type {[number, number, string, string][]} */ (s.lines ?? []) };
}

/** The capped cells (board indices) in the order a player finds them: step by step, as the solver decides them. */
export function sceneOrder(id) {
  const board = parse(sceneLevel(id));
  return solve(board, { maxLevel: 2, useTotal: false }).steps.flatMap((s) => s.cells);
}

/** The pages of each help card, in order: one scene each, with its own line (strings: `scene.<id>`). */
export const CARDS = {
  basics: ['count', 'mistake', 'win'],
  radius: ['radius'],
  line: ['line'],
  ring: ['ring', 'apart'],
  hidden: ['hidden'],
  lineRun: ['lineRun'],
  hole: ['hole'],
};
