import { expect, test } from 'vitest';
import { compile } from '../core/board.js';
import { apply, start } from '../core/play.js';
import { drawBlock, drawBoard, drawExit, inFront, viewOf, viewOfLayout } from './paint';

/** What is written on a canvas while `draw` runs. */
function texts(draw: (ctx: CanvasRenderingContext2D) => void): string[] {
  const out: string[] = [], other = new Proxy(() => {}, { get: () => () => {}, apply: () => other }) as unknown;
  draw(new Proxy({} as Record<string, unknown>, { get: (o, k: string) => o[k] ?? (k === 'fillText' ? (s: string) => out.push(s) : () => other), set: (o, k: string, v) => { o[k] = v; return true; } }) as unknown as CanvasRenderingContext2D);
  return out;
}

test('an exit with a number counts down, and says 0 once it is shut for good', () => {
  const B = compile({ rows: ['#####', '#...A', '#####'], blocks: ['.....', '.A.B.', '.....'], kinds: ['A1', 'B1'], exits: ['A1x1'] });
  const S = start(B), after = apply(B, S, [1, B.W + 3, 1]);
  const said = (s: typeof S) => { const v = viewOf(B, s); return texts((g) => drawExit(g, v, v.exits[0]!, 40)); };
  expect([said(S), said(after)]).toEqual([['1'], ['0']]);
});

test('a frozen exit, a locked one and a crate say how many still have to leave, until they open', () => {
  const B = compile({ rows: ['######', '1....A', '1....B', '######'], blocks: ['......', '.C..D.', '.E.GF.', '......'], kinds: ['C1', 'D2', 'E1k', 'F3', 'G0c2'], exits: ['A2i1', 'B3l'] });
  const S = start(B), T = apply(B, S, [0, B.W + 1, 3]), U = apply(B, T, [2, 2 * B.W + 1, 3]);
  const said = (s: typeof S) => { const v = viewOf(B, s); return [...v.exits.filter((e) => e.seal).map((e) => texts((g) => drawExit(g, v, e, 40)).join()), v.blocks[4] ? texts((g) => drawBlock(g, v.blocks[4]!, v.W, 40)).join() : 'gone']; };
  expect([S, T, U].map(said)).toEqual([['1', '1', '2'], ['', '1', '1'], ['', '', 'gone']]);
});

test('an exit in a corner of the field is drawn the way it works', () => {
  const level = { rows: ['#####', '#...#', '#..1#', '#####'], blocks: ['.....', '...A.', '.....', '.....'], kinds: ['A1'], exits: [] };
  const B = compile(level);
  expect(B.shapes[0]!.lanes[B.W + 3]!.map((l) => l.dir)).toEqual([2]);
  expect([viewOf(B, start(B)).exits[0]!.dir, viewOfLayout(level).exits[0]!.dir]).toEqual([2, 2]);
  // a run that starts in such a corner is one exit
  expect(viewOfLayout({ ...level, rows: ['######', '#....#', '#..11#', '######'], blocks: Array(4).fill('......') }).exits.map((e) => [e.cells.length, e.dir])).toEqual([[2, 2]]);
});

test('a gate below the floor is drawn over the blocks, the others under them', () => {
  const v = viewOfLayout({ rows: ['##2##', '1...3', '##4##'], blocks: ['.....', '.ABC.', '.....'], kinds: ['A5i7', 'B6', 'C7'], exits: [] });
  expect(v.exits.filter(inFront).map((e) => e.color)).toEqual([4]);
  // told apart by what is written: the frozen block's 7, and a number on each gate
  const said = texts((g) => drawBoard(g, { ...v, exits: v.exits.map((e) => ({ ...e, count: e.color })) }, 40));
  expect([said.slice(0, 3).sort(), said.slice(3)]).toEqual([['1', '2', '3'], ['7', '4']]);
});
