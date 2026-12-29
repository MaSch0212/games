// The help's small boards, each a real level, told in numbered steps (HelpScene.tsx) that the player pages through: a step says
// one short thing (`scene.<id>.<n>` in strings.ts), marks on the board what it speaks of, and then does it. help-scenes.test.ts
// checks that every step does what it says and that an extra's board has that extra.
//
// A step: cells (washed: what the sentence speaks of), trays ([lane, how far behind the front]), belt (the belt lit), drain (the moon drain lit), arrows (from
// one spot to another: a cell, or ['tray', lane]), open (boxes opened, by the cell they stand in then), wrong (boxes opened that
// lead nowhere: shown, then taken back), miss (a box tapped that cannot be opened: red), end (a win: Pim cheers).
import type { Layout } from '../core/types';

export type Cell = [number, number];
export type Step = { cells?: Cell[]; trays?: [number, number][]; belt?: true; drain?: true; arrows?: [Cell, Cell | ['tray', number]][]; open?: Cell[]; wrong?: Cell[]; miss?: Cell; end?: true };
export type Scene = { level: Layout; steps: Step[]; /** the trays seen of each lane */ rows?: number; /** the star marks on the belt */ stars?: { three: number; two: number } };

const level = (rows: string[], lanes: string[], more: Partial<Layout> = {}): Layout => ({ rows, lanes, parts: [], covers: [], room: 6, ...more });

export const SCENES: Record<string, Scene> = {
  // ---- the basics ----
  open: { level: level(['12'], ['111', '222']), steps: [{ cells: [[0, 0], [1, 0]] }, { open: [[0, 0]] }, { open: [[1, 0]], end: true }] },
  trays: { level: level(['12'], ['111', '222']), steps: [{ trays: [[0, 0], [1, 0]] }, { trays: [[0, 0], [1, 0]], cells: [[0, 0], [1, 0]] }, { open: [[0, 0]] }] },
  wait: { level: level(['12'], ['211', '221']), steps: [{ trays: [[0, 0], [1, 0]] }, { open: [[0, 0]], belt: true }, { open: [[1, 0]], end: true }] },
  full: { level: level(['123'], ['222111333'], { room: 4 }), rows: 4, steps: [{ trays: [[0, 0]], belt: true }, { wrong: [[0, 0], [2, 0]] }, { open: [[1, 0]] }, { open: [[0, 0], [2, 0]], end: true }] },
  free: { level: level(['3.', '41'], ['1133', '1344', '4']), steps: [{ cells: [[0, 1], [1, 1]] }, { miss: [0, 0] }, { open: [[1, 1]] }, { arrows: [[[0, 0], [1, 0]], [[1, 0], [1, 1]]], open: [[0, 0]] }] },
  ahead: { level: level(['12'], ['121', '212']), rows: 1, steps: [{ trays: [[0, 0], [1, 0]] }, {}, {}] },
  stars: { level: level(['12'], ['211', '221']), stars: { three: 6, two: 15 }, steps: [{ belt: true }, { open: [[0, 0]], belt: true }, { open: [[1, 0]], end: true }, {}, {}] },

  // ---- the extras ----
  hidden: { level: level(['A', '1'], ['11', '1222'], { parts: ['A2?'] }), steps: [{ cells: [[0, 0]] }, { open: [[0, 1]] }, { open: [[0, 0]], end: true }] },
  feeder: { level: level(['F', '1'], ['112', '1223', '33'], { parts: ['FFv23'] }), steps: [{ cells: [[0, 0]] }, { cells: [[0, 0]] }, { open: [[0, 1]] }, { open: [[0, 1], [0, 1]], end: true }] },
  veiled: { level: level(['12'], ['1?22', '112'], {}), steps: [{ trays: [[0, 1]] }, { open: [[0, 0]] }, { open: [[1, 0]], end: true }] },
  tied: { level: level(['A3', 'B.'], ['1133', '1223', '2'], { parts: ['A2=B', 'B1=A'] }), steps: [{ cells: [[0, 0], [0, 1]] }, { cells: [[0, 0]] }, { open: [[0, 1]] }] },
  arrow: { level: level(['A1'], ['12', '1122'], { parts: ['A2>'] }), steps: [{ cells: [[0, 0]] }, { arrows: [[[0, 0], [1, 0]]], miss: [0, 0] }, { open: [[1, 0]] }, { arrows: [[[0, 0], [1, 0]]], open: [[0, 0]], end: true }] },
  plate: { level: level(['12'], ['112', '122'], { covers: ['p1011:3'] }), steps: [{ cells: [[1, 0]], miss: [1, 0] }, { cells: [[1, 0]], trays: [[0, 0], [1, 0]] }, { open: [[0, 0]] }] },
  tube: { level: level(['1.', '.3', '=.'], ['3111', '3111', '3'], { room: 8 }), steps: [{ cells: [[0, 2]] }, { miss: [0, 0] }, { open: [[1, 1]] }, { arrows: [[[0, 0], [0, 2]]] }, { open: [[0, 0]], end: true }] },
  chain: { level: level(['23', 'A.'], ['1123', '12233'], { parts: ['A1k1'], covers: ['l0021:1'] }), steps: [{ cells: [[0, 0], [1, 0]] }, { cells: [[0, 1]] }, { open: [[0, 1]] }] },
  coupled: { level: level(['12'], ['1a1', '12a22']), steps: [{ trays: [[0, 0], [1, 1]] }, { trays: [[1, 0]] }, { open: [[0, 0]] }] },
  chest: { level: level(['C', '1', '.'], ['112', '1223', '33'], { parts: ['CF!23'] }), steps: [{ cells: [[0, 0]] }, { cells: [[0, 1], [0, 2]] }, { open: [[0, 1]] }] },
  crate: { level: level(['341', '342'], ['2213', '2114', '3343', '4343', '44'], { covers: ['c0022:2'], room: 10 }), steps: [{ cells: [[0, 0], [1, 0], [0, 1], [1, 1]] }, { cells: [[2, 0], [2, 1]] }, { open: [[2, 1]] }, { open: [[2, 0]] }] },
  lock: { level: level(['2A'], ['!222', '111'], { parts: ['A1ks'] }), steps: [{ trays: [[0, 0]] }, { cells: [[1, 0]] }, { open: [[1, 0]] }, { open: [[0, 0]], end: true }] },
  bolt: { level: level(['12'], ['112', '122'], { covers: ['b1011:<'] }), steps: [{ cells: [[1, 0]], miss: [1, 0] }, { arrows: [[[1, 0], [0, 0]]] }, { open: [[0, 0]] }] },
  stack: { level: level(['12'], ['113344', '122234'], { covers: ['s0021:34'] }), steps: [{ cells: [[0, 0], [1, 0]] }, { open: [[0, 0]] }, { open: [[1, 0]] }] },
  gear: { level: level(['1G2'], ['1134', '122', '234', '34'], { parts: ['GF+34'] }), steps: [{ cells: [[1, 0]] }, { arrows: [[[1, 0], [0, 0]], [[1, 0], [2, 0]]] }, { open: [[0, 0]] }, { open: [[2, 0]] }] },
  glass: { level: level(['132'], ['113', '1223', '23'], { covers: ['g1011:2'] }), steps: [{ cells: [[1, 0]], miss: [1, 0] }, { open: [[0, 0]] }, { open: [[2, 0]] }] },
  gate: { level: level(['123'], ['111', '222', '333'], { covers: ['d0011:x'] }), steps: [{ cells: [[0, 0]], miss: [0, 0] }, { open: [[1, 0]] }, { open: [[0, 0]] }, { open: [[2, 0]], end: true }] },
  chameleon: { level: level(['AB3'], ['333', '1112', '22'], { parts: ['A1~', 'B2~'] }), steps: [{ cells: [[0, 0], [1, 0]] }, { open: [[2, 0]] }, { trays: [[1, 0]], open: [[1, 0]] }, { open: [[0, 0]], end: true }] },
  big: { level: level(['2-', '#1'], ['1222', '11222'], { room: 8 }), steps: [{ cells: [[0, 0], [1, 0]] }, { open: [[1, 1]] }, { open: [[0, 0]], end: true }] },
  parcel: { level: level(['1232'], ['222111', '222333'], { covers: ['k0011:22'] }), steps: [{ cells: [[0, 0]], miss: [0, 0] }, { cells: [[1, 0], [3, 0]] }, { open: [[1, 0]] }, { open: [[3, 0]] }] },
  mixed: { level: level(['A4'], ['144', '24', '3'], { parts: ['A1+23'] }), steps: [{ cells: [[0, 0]] }, { trays: [[0, 0], [1, 0], [2, 0]] }, { open: [[0, 0]] }] },
  moon: { level: level(['A2B'], ['112', '22', '33'], { parts: ['A1o', 'B3o'] }), steps: [{ cells: [[0, 0], [2, 0]] }, { open: [[0, 0]], belt: true }, { drain: true }, { open: [[2, 0]] }, { cells: [[1, 0]] }] },
  roller: { level: level(['12', '3.'], ['3331', '122', '12'], { covers: ['r0021:<'] }), steps: [{ cells: [[0, 0], [1, 0]], miss: [1, 0] }, { cells: [[0, 1]] }, { open: [[0, 1]] }, { open: [[1, 0]] }] },
  wool: { level: level(['1A'], ['A1A12', '221'], { parts: ['A2ka'] }), steps: [{ trays: [[0, 0], [0, 1]] }, { cells: [[1, 0]] }, { open: [[1, 0]] }, { open: [[0, 0]], end: true }] },
  icy: { level: level(['123'], ['12', '*311', '2233']), steps: [{ trays: [[1, 0]] }, { trays: [[0, 0], [2, 0]] }, { open: [[0, 0]] }, { open: [[1, 0]] }, { open: [[2, 0]], end: true }] },
  duo: { level: level(['12'], ['1/2', '1122']), steps: [{ trays: [[0, 0]] }, { open: [[0, 0]] }, { open: [[1, 0]], end: true }] },
  cat: { level: level(['123'], ['111', '222', '333'], { covers: ['n0011:>>'] }), steps: [{ cells: [[0, 0]], miss: [0, 0] }, { cells: [[0, 0], [1, 0], [2, 0]] }, { open: [[2, 0]] }, { open: [[0, 0]] }, { open: [[1, 0]], end: true }] },
  geode: { level: level(['A', '1'], ['112', '122'], { parts: ['A2*'] }), steps: [{ cells: [[0, 0]], miss: [0, 0] }, { open: [[0, 1]], end: true }, { belt: true }] },

  // ---- good to know ----
  front: { level: level(['132'], ['211333', '221'], { room: 4 }), rows: 3, steps: [{ trays: [[0, 0], [1, 0]] }, { cells: [[0, 0], [1, 0]] }, { open: [[2, 0]] }, { open: [[0, 0], [1, 0]], end: true }] },
  behind: { level: level(['123'], ['11122', '2333'], { room: 4 }), rows: 5, steps: [{ trays: [[0, 0], [1, 0]] }, { trays: [[0, 1], [0, 2]] }, { trays: [[1, 1]], wrong: [[1, 0]] }, { open: [[0, 0], [1, 0]] }] },
  dig: { level: level(['4.', '12'], ['44221', '4211'], { room: 5 }), rows: 5, steps: [{ trays: [[0, 0], [1, 0]], cells: [[0, 0]] }, { arrows: [[[0, 0], [0, 1]], [[0, 0], [1, 0]], [[1, 0], [1, 1]]] }, { trays: [[0, 2], [1, 1]], open: [[1, 1]] }, { open: [[0, 0]] }] },
  count: { level: level(['132'], ['222113133'], { room: 4 }), rows: 3, steps: [{ trays: [[0, 0]], belt: true }, { open: [[0, 0]], belt: true }, { wrong: [[1, 0]] }, { open: [[2, 0]] }] },
};

/** The cards of the basics, in Help and (START) before the very first level. */
export const BASICS = ['open', 'trays', 'wait', 'free', 'full', 'ahead', 'stars'];
export const START = ['open', 'trays', 'ahead', 'full'];
export const GUIDE = ['front', 'behind', 'dig', 'count'];
