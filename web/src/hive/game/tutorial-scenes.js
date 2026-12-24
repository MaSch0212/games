// The help cards' small boards, each a real level a player could solve without guessing, told in numbered steps
// (GuideScene.tsx) that the player pages through: a step says one short thing (`scene.<id>.<n>` in strings.ts) and marks on
// the board what it speaks of. A feature's board needs that feature: taken away, not one cell can be decided at the
// start (tutorial-scenes.test.ts checks both). Found by searching small boards.
// Rows: . gap, e/E empty capped/open, h/H honey capped/open. Marks: n count, c together, a apart, q hidden, r honey
// count. `total`: the board needs the honey total. `pim`: Pim and his honey sign are on the board, as in a level.
// `tiling` and `blocks`: a board of octagons or blocks (rules.js).
//
// A step: from (the clues it rests on, rimmed; what they do not count is dimmed), group (cells washed: what the sentence
// speaks of), arrows ([clue, cell]), open (cells it settles: ringed, then opened), left (it counts the honey left: the
// sign lights up), miss (a wrong guess on that cell, shown in red), win (the board celebrates). A cell is named by its
// [x, y], a line clue by 'l<index>', a patch by 'p<index>'. The same steps tell the strategy guide (guide-scenes.js).
import { parse } from '../core/rules.js';
import { solve } from '../core/solver.js';

export const SCENES = {
  // basics: what a number means, and that every opened cell tells more
  count: {
    w: 3, h: 2, rows: ['Eeh', 'ehh'], marks: ['nn.', 'n..'],
    steps: [
      { group: [[1, 0], [2, 0], [0, 1], [1, 1], [2, 1]] },
      { from: [[0, 0]], arrows: [[[0, 0], [1, 0]], [[0, 0], [0, 1]]] },
      { from: [[0, 0]], open: [[1, 0], [0, 1]] },
      { from: [[1, 0]], arrows: [[[1, 0], [2, 0]], [[1, 0], [2, 1]], [[1, 0], [1, 1]]], open: [[2, 0], [2, 1], [1, 1]] },
    ],
  },
  mistake: {
    w: 3, h: 2, rows: ['EhE', 'hhe'], marks: ['n.n', '..n'],
    steps: [
      { from: [[0, 0]], arrows: [[[0, 0], [1, 0]], [[0, 0], [0, 1]]] },
      { from: [[0, 0]], miss: [1, 0] },
      { from: [[0, 0]], open: [[1, 0], [0, 1]] },
    ],
  },
  win: {
    w: 4, h: 2, rows: ['heeE', 'hhe.'], marks: ['.nnn', '..n.'], pim: true,
    steps: [
      { left: true },
      { open: [[2, 1], [2, 0], [1, 0], [1, 1], [0, 1], [0, 0]], win: true },
    ],
  },
  // the honey count has its one honey already, so the caps in reach are empty; the last column is out of its reach
  radius: {
    w: 5, h: 2, rows: ['HHeeh', 'eeeee'], marks: ['.rnn.', 'nnnnn'],
    steps: [
      { from: [[1, 0]] },
      { from: [[1, 0]], group: [[0, 0], [0, 1], [1, 1], [2, 0], [2, 1], [3, 0], [3, 1]] },
      { from: [[1, 0]], arrows: [[[1, 0], [0, 0]]] },
      { from: [[1, 0]], open: [[0, 1], [1, 1], [2, 0], [2, 1], [3, 0], [3, 1]] },
    ],
  },
  line: {
    w: 3, h: 3, rows: ['h.e', 'ehh', 'heE'], marks: ['..n', 'n..', '.nn'], lines: [[2, 0, 'sw', '']],
    steps: [
      { from: ['l0'] },
      { from: ['l0'], group: [[2, 0], [0, 1]] },
      { from: ['l0'], open: [[2, 0], [0, 1]] },
    ],
  },
  together: {
    w: 4, h: 2, rows: ['.Eee', 'hhhE'], marks: ['.cnn', '...n'],
    steps: [
      { from: [[1, 0]] },
      { from: [[1, 0]], group: [[2, 0], [2, 1], [1, 1]] },
      { from: [[1, 0]], group: [[2, 1], [1, 1], [0, 1]] },
      { from: [[1, 0]], open: [[2, 1], [1, 1]] },
    ],
  },
  apart: {
    w: 4, h: 2, rows: ['.hEh', 'eeee'], marks: ['..a.', 'nnnn'],
    steps: [
      { from: [[2, 0]] },
      { from: [[2, 0]], group: [[1, 0], [2, 1]] },
      { from: [[2, 0]], open: [[1, 0], [3, 0]] },
      { from: [[2, 0]], open: [[2, 1]] },
    ],
  },
  hidden: {
    w: 3, h: 3, rows: ['Eeh', 'eee', 'heE'], marks: ['qn.', 'nnn', '.nn'],
    steps: [
      { group: [[0, 0]] },
      { from: [[2, 2]], arrows: [[[2, 2], [2, 1]], [[2, 2], [1, 1]], [[2, 2], [1, 2]]] },
      { from: [[2, 2]], open: [[2, 1], [1, 1], [1, 2]] },
    ],
  },
  lineRun: {
    w: 4, h: 2, rows: ['eehh', 'Eheh'], marks: ['nn..', 'n.n.'], lines: [[3, 0, 'sw', 'a']],
    steps: [
      { from: ['l0'] },
      { from: ['l0'], group: [[3, 0], [2, 1], [1, 1]] },
      { from: ['l0'], open: [[3, 0], [1, 1]] },
      { from: ['l0'], open: [[2, 1]] },
    ],
  },
  hole: {
    w: 3, h: 4, rows: ['eee', 'hh.', 'Eeh', 'eEh'], marks: ['nnn', '...', 'nn.', 'nn.'], lines: [[2, 0, 's', ''], [2, 2, 's', '']],
    steps: [
      { from: ['l1'] },
      { from: ['l1'], open: [[2, 2], [2, 3]] },
      { from: ['l0'], group: [[2, 0], [2, 2], [2, 3]] },
      { from: ['l0'], open: [[2, 0]] },
    ],
  },
  // the honey total: the sign says 1 is left, the open 1 holds it, so the caps it does not touch are empty
  total: {
    w: 3, h: 2, rows: ['Eee', 'hee'], marks: ['nnn', '.nn'], total: true, pim: true,
    steps: [
      { left: true },
      { left: true, from: [[0, 0]], arrows: [[[0, 0], [1, 0]], [[0, 0], [0, 1]]] },
      { left: true, from: [[0, 0]], open: [[2, 0], [2, 1], [1, 1]] },
    ],
  },
  // the patch has its one honey already: its other cells are empty, whatever lies outside it
  patch: {
    w: 4, h: 3, rows: ['eHhe', 'eeee', '.hEe'], marks: ['n..n', 'nnnn', '..nn'], patches: ['aa..', 'aa..', '....'],
    steps: [
      { from: ['p0'] },
      { from: ['p0'], group: [[0, 0], [1, 0], [0, 1], [1, 1]] },
      { from: ['p0'], group: [[1, 0]] },
      { from: ['p0'], open: [[0, 0], [0, 1], [1, 1]] },
    ],
  },
  // octagons: an open octagon counts the octagons and squares around it, a square its four octagons
  oct: {
    w: 5, h: 3, tiling: 'oct', rows: ['e.E.h', '.E.h.', 'e.e.h'], marks: ['n.n..', '.n...', 'n.n..'],
    steps: [
      { from: [[2, 0]], arrows: [[[2, 0], [0, 0]], [[2, 0], [4, 0]], [[2, 0], [2, 2]], [[2, 0], [3, 1]]] },
      { from: [[1, 1]], arrows: [[[1, 1], [0, 0]], [[1, 1], [2, 2]], [[1, 1], [0, 2]]] },
      { from: [[1, 1]], open: [[0, 0], [2, 2], [0, 2]] },
      { from: [[2, 0]], open: [[4, 0], [3, 1]] },
    ],
  },
  // blocks: the open 2 × 2 block counts every cell touching it, the one at its corner too
  blocks: {
    w: 4, h: 3, tiling: 'blocks', rows: ['EEeh', 'EEEe', 'hEhe'], marks: ['nnn.', 'nnnn', '.n.n'], blocks: ['aa..', 'aa..', '....'],
    steps: [
      { from: [[0, 0]], arrows: [[[0, 0], [2, 0]], [[0, 0], [0, 2]]] },
      { from: [[0, 0]], arrows: [[[0, 0], [2, 2]]] },
      { from: [[1, 2]], open: [[0, 2], [2, 2]] },
      { from: [[0, 0]], open: [[2, 0]] },
    ],
  },
};

/**
 * Steps on their board, cells by index: { key (its sentence), from ('c<cell>' / 'l<line>' / 'p<patch>'), group, arrows
 * ([from, to]), open, left, miss (-1: none), win }.
 * @param {any} board @param {any[]} steps @param {string} prefix
 * @returns {{ key: string, from: string[], group: number[], arrows: [number | string, number][], open: number[], left: boolean, miss: number, win: boolean, rest?: boolean }[]}
 */
export function boardSteps(board, steps, prefix) {
  const cell = ([x, y]) => board.idx[y * board.w + x];
  return steps.map((s, k) => ({
    key: `${prefix}.${k + 1}`,
    from: (s.from ?? []).map((f) => (typeof f === 'string' ? f : 'c' + cell(f))),
    group: (s.group ?? []).map(cell),
    arrows: (s.arrows ?? []).map(([f, to]) => [typeof f === 'string' ? f : cell(f), cell(to)]),
    open: (s.open ?? []).map(cell),
    left: !!s.left, miss: s.miss ? cell(s.miss) : -1, win: !!s.win,
  }));
}
/** The told steps of a help card's scene. */
export const tutorialSteps = (id) => boardSteps(parse(sceneLevel(id)), SCENES[id].steps, 'scene.' + id);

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
