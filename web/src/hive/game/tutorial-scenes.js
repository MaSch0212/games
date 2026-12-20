// The help cards' small boards, each a real level a player could solve without guessing, played in a loop
// (TutorialScene.tsx): the caps come off in the order the solver finds them. A feature's board needs that feature: taken
// away, not one cell can be decided at the start (tutorial-scenes.test.ts checks both). Found by searching small boards.
// Rows: . gap, e/E empty capped/open, h/H honey capped/open. Marks: n count, c together, a apart, q hidden, r honey
// count. `miss`: a wrong guess first, on that cell ([x, y]). `win`: the board celebrates when done. `total`: the board
// needs the honey total (the sign over Pim, shown with him), lit up as a tip lights it. `tiling` and `blocks`: a board of
// octagons or blocks (rules.js).
import { parse } from '../core/rules.js';
import { solve } from '../core/solver.js';

export const SCENES = {
  // basics: an empty cell counts its six neighbours; each newly opened number tells more
  count: { w: 4, h: 2, rows: ['eehh', 'Eeeh'], marks: ['nn..', 'nnn.'] },
  mistake: { w: 3, h: 2, rows: ['EhE', 'hhe'], marks: ['n.n', '..n'], miss: [1, 0] },
  win: { w: 4, h: 2, rows: ['heeE', 'hhe.'], marks: ['.nnn', '..n.'], win: true },
  radius: { w: 4, h: 3, rows: ['eeee', 'ehee', 'EHee'], marks: ['nnnn', 'n.nn', 'nrnn'] },
  line: { w: 3, h: 3, rows: ['h.e', 'ehh', 'heE'], marks: ['..n', 'n..', '.nn'], lines: [[2, 0, 'sw', '']] },
  together: { w: 4, h: 2, rows: ['.Eee', 'hhhE'], marks: ['.cnn', '...n'] },
  apart: { w: 4, h: 2, rows: ['.hEh', 'eeee'], marks: ['..a.', 'nnnn'] },
  hidden: { w: 3, h: 3, rows: ['Eeh', 'eee', 'heE'], marks: ['qn.', 'nnn', '.nn'] },
  lineRun: { w: 4, h: 2, rows: ['eehh', 'Eheh'], marks: ['nn..', 'n.n.'], lines: [[3, 0, 'sw', 'a']] },
  hole: { w: 3, h: 4, rows: ['eee', 'hh.', 'Eeh', 'eEh'], marks: ['nnn', '...', 'nn.', 'nn.'], lines: [[2, 0, 's', ''], [2, 2, 's', '']] },
  // the honey total: the sign over Pim says 1 is left, the open 1 holds it, so the caps it does not touch are empty
  total: { w: 3, h: 2, rows: ['Eee', 'hee'], marks: ['nnn', '.nn'], total: true },
  patch: { w: 4, h: 3, rows: ['eeee', 'ehe.', 'hhEh'], marks: ['nnnn', 'n.n.', '..n.'], patches: ['.a..', '.aa.', '....'] },
  // octagons: an open octagon counts the octagons and squares around it, the two open squares their four octagons each
  oct: { w: 5, h: 5, tiling: 'oct', rows: ['h.E.e', '.E.E.', 'e.h.e', '.h.e.', 'h.h.e'], marks: ['..n.n', '.n.n.', 'n...n', '...n.', '....n'] },
  // blocks: the open 2 × 2 block counts every cell touching it, the one at its corner too
  blocks: { w: 4, h: 3, tiling: 'blocks', rows: ['EEeh', 'EEEe', 'hEhe'], marks: ['nnn.', 'nnnn', '.n.n'], blocks: ['aa..', 'aa..', '....'] },
};

/**
 * The level of a scene (rules.js format).
 * @returns {{ w: number, h: number, rows: string[], marks: string[], lines: [number, number, string, string][], patches?: string[], tiling?: string, blocks?: string[] }}
 */
export function sceneLevel(id) {
  const s = /** @type {{ w: number, h: number, rows: string[], marks: string[], lines?: unknown[], patches?: string[], tiling?: string, blocks?: string[] }} */ (SCENES[id]);
  return {
    w: s.w, h: s.h, rows: s.rows, marks: s.marks, lines: /** @type {[number, number, string, string][]} */ (s.lines ?? []),
    ...(s.patches ? { patches: s.patches } : {}), ...(s.tiling ? { tiling: s.tiling } : {}), ...(s.blocks ? { blocks: s.blocks } : {}),
  };
}

/** The capped cells (board indices) in the order a player finds them: step by step, as the solver decides them. */
export function sceneOrder(id) {
  return sceneSteps(id).flatMap((s) => s.cells);
}

/** The solver's steps on a scene's board (the honey total only where the scene is about it). */
export function sceneSteps(id) {
  return solve(parse(sceneLevel(id)), { maxLevel: 2, useTotal: !!(/** @type {{ total?: boolean }} */ (SCENES[id])).total }).steps;
}

/** The boards of the Controls pages: a pointer plays on them, nothing is solved (see ControlScene.tsx). */
export const CONTROL_BOARDS = {
  open: SCENES.count,
  hint: { w: 4, h: 3, rows: ['eeee', 'ehee', 'EHee'], marks: ['nnnn', 'n.nn', 'nrnn'], lines: [[3, 0, 's', '']] },
  // big enough to zoom into
  view: {
    w: 14, h: 8,
    rows: ['.....hee.e....', '...hhhhheeee..', '...hEeh.heee..', '....eEehhhhhE.', '.....Eeehhehe.', '.....Eehh.ehh.', '....EEehhEhh..', '....EeEhHeE...'],
    marks: ['......nn.n....', '........nnnn..', '....nn...nnn..', '....nnn.....n.', '.....nnn..n.n.', '.....nn...n...', '....nnn..n.r..', '....nnn.rnn...'],
    lines: [[3, 1, 'se', ''], [5, 4, 'se', ''], [12, 4, 'sw', ''], [6, 0, 'se', '']],
  },
  pause: SCENES.count,
};

/** The Controls pages in order (strings: `ctl.<id>.mouse` and `ctl.<id>.touch`). */
export const CONTROLS = ['open', 'hint', 'view', 'pause'];

/**
 * The level of a Controls page's board.
 * @returns {{ w: number, h: number, rows: string[], marks: string[], lines: [number, number, string, string][] }}
 */
export function controlLevel(id) {
  const s = /** @type {{ w: number, h: number, rows: string[], marks: string[], lines?: unknown[] }} */ (CONTROL_BOARDS[id]);
  return { w: s.w, h: s.h, rows: s.rows, marks: s.marks, lines: /** @type {[number, number, string, string][]} */ (s.lines ?? []) };
}

/** The pages of each help card, in order: one scene each, with its own line (strings: `scene.<id>`). */
export const CARDS = {
  basics: ['count', 'mistake', 'win'],
  radius: ['radius'],
  line: ['line'],
  together: ['together'],
  apart: ['apart'],
  hidden: ['hidden'],
  lineRun: ['lineRun'],
  hole: ['hole'],
  patch: ['patch'],
  total: ['total'],
  oct: ['oct'],
  blocks: ['blocks'],
};
