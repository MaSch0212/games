// The strategy guide's worked examples: for each technique a tip can name (core/tips.js TECHS) one small board per
// variation of it (VARIANTS there), played in numbered steps (GuideScene.tsx). A step says one thing (its sentence is
// `guide.<technique>.<variation>.<n>` in strings.ts) and marks on the board what it speaks of: the clues rimmed, cells
// washed, arrows from a clue to them, and the cells it settles ringed and then opened.
//
// Only the guide works a step out like this. A tip in a level names its technique and shows where to look; the player
// carries the idea over (the owner, docs/hive-difficulty.md).
//
// guide-scenes.test.ts checks every board: a tip on it is that technique in that variation, its steps open exactly what
// that tip's step settles, and every sentence exists in each language. Boards are found with tools/hive/guide-scenes.mjs
// or drawn by hand. Rows and marks as in tutorial-scenes.js; a cell is named by its [x, y], a line clue by 'l<index>'.
import { parse } from '../core/rules.js';
import { solve } from '../core/solver.js';
import { SCENES } from './tutorial-scenes.js';

/**
 * A step: from (the clues it rests on, rimmed), group (cells washed: what the sentence speaks of), arrows ([clue,
 * cell]), open (cells it settles: ringed, then opened), left (it counts the honey left: the sign lights up).
 * An example: its board, its steps, and `tier` when its variation is first asked a tier above the technique's.
 */
export const GUIDE = {
  single: [
    { // a 1 with its honey found: the other caps are empty
      id: 'full', w: 3, h: 2, rows: ['HEe', 'ee.'], marks: ['.nn', 'nn.'],
      steps: [
        { from: [[1, 0]], group: [[0, 0]], arrows: [[[1, 0], [0, 0]]] },
        { from: [[1, 0]], open: [[2, 0], [1, 1], [0, 1]] },
      ],
    },
    { // a 3 with one honey found and two caps left: both honey
      id: 'need', w: 3, h: 2, rows: ['HEh', '.h.'], marks: ['.n.', '...'],
      steps: [
        { from: [[1, 0]], group: [[0, 0]], arrows: [[[1, 0], [0, 0]]] },
        { from: [[1, 0]], open: [[2, 0], [1, 1]] },
      ],
    },
  ],
  run: [
    { // {3} with four caps in a row: the first three or the last three, so the middle two either way
      id: 'middle', ...SCENES.together,
      steps: [
        { from: [[1, 0]], group: [[2, 0], [2, 1], [1, 1], [0, 1]] },
        { from: [[1, 0]], group: [[2, 0], [2, 1], [1, 1]] },
        { from: [[1, 0]], group: [[2, 1], [1, 1], [0, 1]] },
        { from: [[1, 0]], open: [[2, 1], [1, 1]] },
      ],
    },
    { // {2} with one honey found: the other touches it, the caps further off are empty
      id: 'far', w: 3, h: 2, rows: ['HEe', 'hee'], marks: ['.cn', '.nn'],
      steps: [
        { from: [[1, 0]], group: [[0, 0]], arrows: [[[1, 0], [0, 0]]] },
        { from: [[1, 0]], open: [[0, 1]] },
        { from: [[1, 0]], open: [[1, 1], [2, 1], [2, 0]] },
      ],
    },
    { // -2- with three caps in a row: only the two ends lie apart
      id: 'apart', ...SCENES.apart,
      steps: [
        { from: [[2, 0]], group: [[1, 0], [2, 1], [3, 0]] },
        { from: [[2, 0]], open: [[1, 0], [3, 0]] },
        { from: [[2, 0]], open: [[2, 1]] },
      ],
    },
  ],
  inside: [
    { // two 1s: one counts two caps, the other the same two and a third, which is empty
      id: 'same', w: 3, h: 2, rows: ['Ee.', 'hEe'], marks: ['nn.', '.nn'],
      steps: [
        { from: [[0, 0]], group: [[1, 0], [0, 1]], arrows: [[[0, 0], [1, 0]], [[0, 0], [0, 1]]] },
        { from: [[1, 1]], group: [[1, 0], [0, 1]], arrows: [[[1, 1], [1, 0]], [[1, 1], [0, 1]]] },
        { from: [[1, 1]], open: [[2, 1]] },
      ],
    },
    { // a 1 and a 2: the 2 counts the 1's two caps and a third, which holds its second honey
      id: 'more', w: 3, h: 2, rows: ['eeE', 'hEh'], marks: ['nnn', '.n.'],
      steps: [
        { from: [[2, 0]], group: [[1, 0], [2, 1]], arrows: [[[2, 0], [1, 0]], [[2, 0], [2, 1]]] },
        { from: [[1, 1]], group: [[1, 0], [2, 1]], arrows: [[[1, 1], [1, 0]], [[1, 1], [2, 1]]] },
        { from: [[1, 1]], open: [[0, 1]] },
      ],
    },
  ],
  left: [
    { // no honey left: the three caps are empty
      id: 'none', w: 3, h: 2, rows: ['Hee', '.He'], marks: ['.nn', '..n'],
      steps: [
        { left: true, group: [[1, 0], [2, 0], [2, 1]] },
        { left: true, open: [[1, 0], [2, 0], [2, 1]] },
      ],
    },
    { // three honey left and three caps: all honey
      id: 'all', w: 3, h: 2, rows: ['H.h', 'hHh'], marks: ['...', '...'],
      steps: [
        { left: true, group: [[2, 0], [0, 1], [2, 1]] },
        { left: true, open: [[2, 0], [0, 1], [2, 1]] },
      ],
    },
  ],
  count: [
    { // one honey left, and the 1 needs it among its two caps: the other two caps are empty
      id: 'rest', w: 3, h: 2, rows: ['eh.', 'eeE'], marks: ['n..', 'nnn'],
      steps: [
        { left: true },
        { left: true, from: [[2, 1]], group: [[1, 0], [1, 1]], arrows: [[[2, 1], [1, 0]], [[2, 1], [1, 1]]] },
        { left: true, from: [[2, 1]], open: [[0, 0], [0, 1]] },
      ],
    },
    { // two honey left, a 1 takes one among its two caps: the one other cap gets the second
      id: 'fill', w: 3, h: 2, rows: ['h.h', 'EeE'], marks: ['...', 'nnn'],
      steps: [
        { left: true },
        { left: true, from: [[0, 1]], group: [[0, 0], [1, 1]], arrows: [[[0, 1], [0, 0]], [[0, 1], [1, 1]]] },
        { left: true, from: [[0, 1]], open: [[2, 0]] },
      ],
    },
    { // two honey left, two 1s that share no cap take one each: the cap between them is empty (Hard: two clues)
      id: 'sum', tier: 3, w: 5, h: 2, rows: ['.eee.', 'Eh.hE'], marks: ['.nnn.', 'n...n'],
      steps: [
        { left: true },
        { left: true, from: [[0, 1], [4, 1]], group: [[1, 0], [1, 1], [3, 0], [3, 1]], arrows: [[[0, 1], [1, 0]], [[0, 1], [1, 1]], [[4, 1], [3, 0]], [[4, 1], [3, 1]]] },
        { left: true, from: [[0, 1], [4, 1]], open: [[2, 0]] },
      ],
    },
  ],
  overlap: [
    { // a 2 and a 1 share two caps: the 2's own cap is honey, the 1's own cap empty
      id: 'numbers', w: 4, h: 2, rows: ['eeEh', 'eEhh'], marks: ['nnn.', 'nn..'],
      steps: [
        { from: [[2, 0], [1, 1]], group: [[1, 0], [2, 1]] },
        { from: [[1, 1]], group: [[1, 0], [2, 1]], arrows: [[[1, 1], [1, 0]], [[1, 1], [2, 1]]] },
        { from: [[2, 0]], group: [[1, 0], [2, 1]], open: [[3, 0]], arrows: [[[2, 0], [3, 0]]] },
        { from: [[1, 1]], group: [[1, 0], [2, 1]], open: [[0, 1]], arrows: [[[1, 1], [0, 1]]] },
      ],
    },
    { // a line clue of 1 and a 2 share two caps: the 2's own cap is honey, the line's own cap empty
      id: 'line', w: 4, h: 2, rows: ['eeee', 'hEhh'], marks: ['nnnn', '.n..'], lines: [[2, 0, 'sw', '']],
      steps: [
        { from: ['l0', [1, 1]], group: [[1, 0], [0, 1]] },
        { from: ['l0'], group: [[1, 0], [0, 1]], arrows: [['l0', [1, 0]], ['l0', [0, 1]]] },
        { from: [[1, 1]], group: [[1, 0], [0, 1]], open: [[2, 1]], arrows: [[[1, 1], [2, 1]]] },
        { from: ['l0'], group: [[1, 0], [0, 1]], open: [[2, 0]], arrows: [['l0', [2, 0]]] },
      ],
    },
  ],
  holds: [
    { // the 2 in the middle holds both 1s, each with two caps of their own: the 2's fifth cap is empty
      id: 'used', w: 3, h: 3, rows: ['.eE', 'eEh', 'Ehe'], marks: ['.nn', 'nn.', 'n.n'],
      steps: [
        { from: [[2, 0]], group: [[1, 0], [2, 1]], arrows: [[[2, 0], [1, 0]], [[2, 0], [2, 1]]] },
        { from: [[0, 2]], group: [[0, 1], [1, 2]], arrows: [[[0, 2], [0, 1]], [[0, 2], [1, 2]]] },
        { from: [[1, 1]], group: [[1, 0], [2, 1], [0, 1], [1, 2]], arrows: [[[1, 1], [1, 0]], [[1, 1], [2, 1]], [[1, 1], [0, 1]], [[1, 1], [1, 2]]] },
        { from: [[1, 1]], open: [[2, 2]], arrows: [[[1, 1], [2, 2]]] },
      ],
    },
  ],
  three: [
    { // 1, 2, 1 down a column: the lower 1 takes one of the 2's honey, the other is among the upper 1's caps, so the
      // upper 1's third cap is empty
      id: 'chain', w: 4, h: 3, rows: ['eE.e', 'eEhh', 'hEeh'], marks: ['nn.n', 'nn..', '.nn.'],
      steps: [
        { from: [[1, 2]], group: [[2, 2], [0, 2]], arrows: [[[1, 2], [2, 2]], [[1, 2], [0, 2]]] },
        { from: [[1, 1]], group: [[2, 1], [0, 1]], arrows: [[[1, 1], [2, 1]], [[1, 1], [0, 1]]] },
        { from: [[1, 0]], group: [[2, 1], [0, 1]], arrows: [[[1, 0], [2, 1]], [[1, 0], [0, 1]]] },
        { from: [[1, 0]], open: [[0, 0]], arrows: [[[1, 0], [0, 0]]] },
      ],
    },
    { // a 2 and two 1s, each pair sharing a cap: the 2 needs one of the caps it shares with the 1s, so the cap the
      // two 1s share is empty, and the lower 1's other cap is honey
      id: 'knot', w: 3, h: 4, rows: ['he.', '.hE', 'Ehe', 'e.E'], marks: ['.n.', '..n', 'n.n', 'n.n'],
      steps: [
        { from: [[0, 2]], group: [[1, 1], [1, 2]], arrows: [[[0, 2], [1, 1]], [[0, 2], [1, 2]]] },
        { from: [[2, 1], [2, 3]], group: [[1, 1], [1, 2]], arrows: [[[2, 1], [1, 1]], [[2, 3], [1, 2]]] },
        { from: [[2, 1], [2, 3]], open: [[2, 2]], arrows: [[[2, 1], [2, 2]], [[2, 3], [2, 2]]] },
        { from: [[2, 3]], open: [[1, 2]], arrows: [[[2, 3], [1, 2]]] },
      ],
    },
  ],
  deep: [
    { // four clues in a chain, none of them settling a cap, nor any two or three: suppose the cap the lower 1 shares
      // with the 2 held honey; the 1 is used up, the 3 then needs both its caps left, the 2 is full with them, and the
      // upper 1 is left without a cap. So that cap is empty; the lower 1's other cap and the 2's third follow
      id: 'trial', w: 3, h: 4, rows: ['Ehh', 'eEe', 'hEE', 'eHh'], marks: ['n..', 'nnn', '.nn', 'n..'],
      steps: [
        { from: [[2, 2]], group: [[2, 1]], arrows: [[[2, 2], [2, 1]]] },
        { from: [[2, 2]], group: [[2, 3]], arrows: [[[2, 2], [2, 3]]] },
        { from: [[1, 2]], group: [[0, 2], [0, 3]], arrows: [[[1, 2], [0, 2]], [[1, 2], [0, 3]]] },
        { from: [[1, 1]], group: [[1, 0], [0, 1]], arrows: [[[1, 1], [1, 0]], [[1, 1], [0, 1]]] },
        { from: [[0, 0]], group: [[1, 0], [0, 1]], open: [[2, 1]], arrows: [[[0, 0], [1, 0]], [[0, 0], [0, 1]]] },
        { from: [[2, 2]], open: [[2, 3]], arrows: [[[2, 2], [2, 3]]] },
        { from: [[0, 0], [1, 1]], group: [[1, 0], [0, 1]], open: [[0, 2]], arrows: [[[1, 1], [0, 2]]] },
      ],
    },
  ],
};

/**
 * The techniques in the guide's order, easiest first, and the tier (1 Easy to 5 Master) whose levels first ask for each.
 * The honey left is simple to use, but no Easy level needs it (generator.js limitsFor): Medium. Master has no
 * technique of its own: it asks for Expert's in wider windows and with clues that are harder to hold together.
 */
export const GUIDE_ORDER = ['single', 'run', 'inside', 'left', 'count', 'overlap', 'holds', 'three'];
/**
 * Techniques off the ladder, after the others: no level made today asks for one, so the guide shows it only to a
 * player who has started a level that does (a legacy level marked unfair), and does not count it among those to come.
 */
export const GUIDE_RARE = ['deep'];
export const GUIDE_ALL = [...GUIDE_ORDER, ...GUIDE_RARE];
export const GUIDE_TIER = { single: 1, run: 1, inside: 2, left: 2, count: 2, overlap: 3, holds: 3, three: 4, deep: 5 };

/** The key under which an example counts as seen (state/save.ts `seen`). */
export const exampleKey = (tech, id) => `tech.${tech}.${id}`;
/**
 * The examples to show before a level: of the techniques and variations it asks for (core/tips.js techniquesOf),
 * those the guide has and `seen` does not know yet, in the guide's order (easiest first).
 * (`tech.<id>` alone, written until 2026-12-22, stands for all of a technique's examples.)
 * @param {{ tech: string, variant: string }[]} needs @param {(key: string) => boolean} seen
 * @returns {{ tech: string, id: string }[]}
 */
export function examplesFor(needs, seen) {
  const want = new Set(needs.map((n) => exampleKey(n.tech, n.variant)));
  return guideCards().filter((c) => want.has(exampleKey(c.tech, c.id)) && !seen('tech.' + c.tech) && !seen(exampleKey(c.tech, c.id))).map((c) => ({ tech: c.tech, id: c.id }));
}
/** The techniques a player has been shown (any example of it), in the guide's order. */
export const taughtTechs = (seen) => GUIDE_ALL.filter((tech) => seen('tech.' + tech) || GUIDE[tech].some((e) => seen(exampleKey(tech, e.id))));

/** The guide's card for a tip's technique, or null when it has none. */
export const guideCard = (tech) => (tech in GUIDE ? tech : null);

/**
 * Every example in the guide's order, each with its technique and the tier it is first asked on.
 * @returns {{ tech: string, id: string, tier: number, example: any }[]}
 */
export const guideCards = () => GUIDE_ALL.flatMap((tech) => GUIDE[tech].map((example) => ({ tech, id: example.id, tier: example.tier ?? GUIDE_TIER[tech], example })));

/**
 * The level of a guide example (rules.js format).
 * @returns {{ w: number, h: number, rows: string[], marks: string[], lines: [number, number, string, string][] }}
 */
export function guideLevel(example) {
  return { w: example.w, h: example.h, rows: example.rows, marks: example.marks, lines: example.lines ?? [] };
}

/**
 * An example's steps on its board, cells by index: { key (its sentence), from ('c<cell>' / 'l<line>'), group, arrows
 * ([from, to]), open, left }. When caps are left after them, a last step opens those as the solver goes on (`rest`,
 * with the sentence `guide.rest`).
 * @returns {{ key: string, from: string[], group: number[], arrows: [number | string, number][], open: number[], left: boolean, rest?: boolean }[]}
 */
export function guideSteps(tech, example) {
  const board = parse(guideLevel(example));
  const cell = ([x, y]) => board.idx[y * board.w + x];
  const steps = example.steps.map((s, k) => ({
    key: `guide.${tech}.${example.id}.${k + 1}`,
    from: (s.from ?? []).map((f) => (typeof f === 'string' ? f : 'c' + cell(f))),
    group: (s.group ?? []).map(cell),
    arrows: (s.arrows ?? []).map(([f, to]) => [typeof f === 'string' ? f : cell(f), cell(to)]),
    open: (s.open ?? []).map(cell),
    left: !!s.left,
  }));
  const done = new Set(steps.flatMap((s) => s.open));
  // (a trial's board does not solve on the ladder: its told steps are the trial, the rest goes on as the solver does)
  const rest = solve(board, GUIDE_RARE.includes(tech) ? {} : { scale: 5 }).steps.flatMap((s) => s.cells).filter((c) => !done.has(c));
  if (rest.length) steps.push({ key: 'guide.rest', from: [], group: [], arrows: [], open: rest, left: false, rest: true });
  return steps;
}
