import { expect, test } from 'vitest';
import { compile } from './board.js';
import { allowed, apply, burnt, colorOf, exitColor, exitOpen, iceLeft, isWon, movable, occupancy, reach, replay, start, waysOut } from './play.js';

const board = (rows: string[], blocks: string[], kinds: string[], exits: string[] = []) => {
  const B = compile({ rows, blocks, kinds, exits });
  if (B.errors) throw new Error(B.errors.join());
  return B;
};
/** The place of column x, row y. */
const at = (B: { W: number }, x: number, y: number) => y * B.W + x;
const places = (B: any, S: any, b: number) => reach(B, S, b, occupancy(B, S)).sort((x: number, y: number) => x - y);
const errors = (rows: string[], blocks: string[], kinds: string[], exits: string[] = []) => compile({ rows, blocks, kinds, exits }).errors;

test('a block goes round corners, but not over others, and leaves through its own exit', () => {
  const B = board(['######', '#....1', '#.##.#', '#....#', '######'], ['......', '.A....', '......', '...B..', '......'], ['A1', 'B0']);
  const S = start(B);
  expect(places(B, S, 0)).toEqual([at(B, 1, 1), at(B, 2, 1), at(B, 3, 1), at(B, 4, 1), at(B, 1, 2), at(B, 4, 2), at(B, 1, 3), at(B, 2, 3), at(B, 4, 3)]);
  expect(allowed(B, S, [0, at(B, 3, 3)])).toBe(false);
  expect(allowed(B, S, [0, at(B, 3, 1), 1])).toBe(false); // not at the exit yet
  expect(allowed(B, S, [0, at(B, 4, 1), 1])).toBe(true);
  const T = apply(B, S, [0, at(B, 4, 1), 1]);
  expect(isWon(B, T)).toBe(true); // the stone may stay
  expect(isWon(B, S)).toBe(false); // the state before is as it was
});

test('an exit has to be as wide as the block, and the way through it free', () => {
  const narrow = board(['#####', '#...#', '#...1', '#...#', '#####'], ['.....', '...A.', '...A.', '.....', '.....'], ['A1']);
  expect(places(narrow, start(narrow), 0).some((p) => waysOut(narrow, start(narrow), 0, p, occupancy(narrow, start(narrow))).length)).toBe(false);
  // an L: the cell behind has to follow through the exit's upper cell, where a stone stands in the way
  const rows = ['#####', '#...1', '#...1', '#...#', '#####'];
  const L = board(rows, ['.....', '.AB..', '.AAA.', '.....', '.....'], ['A1', 'B0']);
  const S = start(L);
  expect(waysOut(L, S, 0, S.pos[0], occupancy(L, S))).toEqual([]);
  const T = apply(L, S, [1, at(L, 1, 3)]);
  expect(waysOut(L, T, 0, T.pos[0], occupancy(L, T)).map((l) => l.dir)).toEqual([1]);
});

test('ice thaws once enough blocks have left; a lock opens with the last key', () => {
  const B = board(['######', '1....1', '#....#', '######'], ['......', '.A..B.', '.C..D.', '......'], ['A1', 'B1k', 'C1i1', 'D1l']);
  let S = start(B);
  expect([movable(B, S, 2), iceLeft(B, S, 2), movable(B, S, 3)]).toEqual([false, 1, false]);
  S = apply(B, S, [0, at(B, 1, 1), 3]);
  expect([movable(B, S, 2), movable(B, S, 3)]).toEqual([true, false]);
  S = apply(B, S, [1, at(B, 4, 1), 1]);
  expect(movable(B, S, 3)).toBe(true);
});

test('a crate stands still and keeps its cells until enough blocks have left; it is no block to get out', () => {
  const B = board(['######', '1....1', '#....#', '######'], ['......', '.A.CB.', '...C..', '......'], ['A1', 'B1', 'C0c1']);
  const S = start(B), T = apply(B, S, [0, at(B, 1, 1), 3]);
  expect([movable(B, S, 2), places(B, S, 0).includes(at(B, 4, 2)), B.need]).toEqual([false, false, 2]);
  expect([T.pos[2], T.out, places(B, T, 1).includes(at(B, 1, 1))]).toEqual([-1, 1, true]);
  expect(isWon(B, apply(B, T, [1, at(B, 4, 1), 1]))).toBe(true);
});

test('a frozen exit opens once enough blocks have left, a locked one with the last key', () => {
  const B = board(['######', '1....A', '1....B', '######'], ['......', '.C..D.', '.E..F.', '......'], ['C1', 'D2', 'E1k', 'F3'], ['A2i1', 'B3l']);
  const [ice, lock] = ['A', 'B'].map((l) => B.exits.findIndex((e: any) => e.letter === l)), S = start(B);
  const T = apply(B, S, [0, at(B, 1, 1), 3]), U = apply(B, T, [2, at(B, 1, 2), 3]);
  expect([S, T, U].map((s) => [exitOpen(B, s, ice), exitOpen(B, s, lock)])).toEqual([[false, false], [true, false], [true, true]]);
  expect([allowed(B, S, [1, at(B, 4, 1), 1]), allowed(B, T, [1, at(B, 4, 1), 1])]).toEqual([false, true]);
});

test('an arrow block moves and leaves along its axis only', () => {
  const B = board(['#1###', '#...#', '#...1', '#####'], ['.....', '.A...', '.....', '.....'], ['A1h']);
  const S = start(B);
  expect(places(B, S, 0)).toEqual([at(B, 1, 1), at(B, 2, 1), at(B, 3, 1)]);
  expect(waysOut(B, S, 0, S.pos[0], occupancy(B, S))).toEqual([]);
});

test('a layered block stays at the exit in its second colour', () => {
  const B = board(['#####', '1...2', '#####'], ['.....', '.A...', '.....'], ['A12']);
  const ev: any = {}, S = apply(B, start(B), [0, at(B, 1, 1), 3], ev);
  expect(ev).toEqual({ exit: expect.any(Number), peeled: true });
  expect([S.pos[0], colorOf(S, 0), S.out]).toEqual([at(B, 1, 1), 2, 0]);
  expect(isWon(B, apply(B, S, [0, at(B, 3, 1), 1]))).toBe(true);
});

test('a shutter turns with every move, a changing exit with every block that left, a counted one wears out', () => {
  const B = board(['#A#B#', '#...#', '#...C', '#####'], ['.....', '.D.E.', '.F.G.', '.....'], ['D1', 'E2', 'F3', 'G3'], ['A1c', 'B23', 'C3x1']);
  const [a, b, c] = ['A', 'B', 'C'].map((l) => B.exits.findIndex((e: any) => e.letter === l));
  let S = start(B);
  expect([exitOpen(B, S, a), exitColor(B, S, b), exitOpen(B, S, c)]).toEqual([false, 2, true]);
  S = apply(B, S, [3, at(B, 3, 2), 1]);
  expect([exitOpen(B, S, a), exitColor(B, S, b), exitOpen(B, S, c)]).toEqual([true, 3, false]);
  S = apply(B, S, [2, at(B, 2, 2)]);
  expect([exitOpen(B, S, a), exitColor(B, S, b)]).toEqual([false, 3]);
});

test('only blocks of its colour stand on a mat; paint colours a block that is let go on it, not one that crosses it', () => {
  const B = board(['######', '#.bt.1', '#....#', '######'], ['......', '.A....', '.B..C.', '......'], ['A2', 'B1', 'C0']);
  const S = start(B);
  expect(places(B, S, 1)).not.toContain(at(B, 2, 1));
  expect(places(B, S, 0)).toContain(at(B, 2, 1));
  expect(colorOf(apply(B, S, [0, at(B, 3, 1)]), 0)).toBe(1);
  expect(colorOf(apply(B, S, [0, at(B, 4, 1)]), 0)).toBe(2);
  expect(colorOf(apply(B, S, [2, at(B, 3, 1)]), 2)).toBe(0); // a stone stays grey
});

test('a fuse runs out when its moves are over and the block is still there', () => {
  const B = board(['#####', '#...1', '#...#', '#####'], ['.....', '.A...', '.B...', '.....'], ['A1f2', 'B0']);
  let S = apply(B, start(B), [1, at(B, 2, 2)]);
  expect(burnt(B, S)).toBe(-1);
  S = apply(B, S, [1, at(B, 3, 2)]);
  expect(burnt(B, S)).toBe(0);
  expect(allowed(B, S, [0, at(B, 3, 1), 1])).toBe(false); // lost: only undo helps
  expect(burnt(B, replay(B, [[1, at(B, 2, 2)], [0, at(B, 3, 1), 1]])!.at(-1)!)).toBe(-1);
});

test('what a level may not be', () => {
  const none = ['.....', '.....', '.....'], room = ['#####', '#...1', '#####'];
  expect(errors(room, none, [])).toEqual(['noBlocks']);
  expect(errors(['#####', '#...1', '###.#'], ['.....', '.A...', '.....'], ['A1'])).toContain('edge');
  expect(errors(room, ['.....', '.A.A.', '.....'], ['A1'])).toEqual(['blockSplit']);
  expect(errors(room, ['.....', '.AB..', '.....'], ['A1', 'B1l'])).toEqual(['noKey']);
  expect(errors(room, ['.....', '.AB..', '.....'], ['A1', 'B1i2'])).toEqual(['iceForever']);
  expect(errors(room, ['.....', '.AB..', '.....'], ['A1', 'B0c2'])).toEqual(['iceForever']);
  expect(errors(room, ['.....', '.AB..', '.....'], ['A1', 'B1c1'])).toEqual(['unknown']);
  expect(errors(['#####', '#...A', '#####'], ['.....', '.A...', '.....'], ['A1'], ['A1i1'])).toEqual(['iceForever']);
  expect(errors(['#####', '#...A', '#####'], ['.....', '.A...', '.....'], ['A1'], ['A1l'])).toEqual(['noKey']);
  expect(errors(['1####', '#...#', '#####'], ['.....', '.A...', '.....'], ['A1'])).toEqual(['exitLoose']);
  expect(errors(['#####', '#.aa1', '#####'], ['.....', '...A.', '.....'], ['A2'])).toEqual(['blockMat']);
  expect(errors(['###'], ['...'], [])).toEqual(['size']);
});

test('a field with more exits than a byte counts still lets blocks out', () => {
  const rows = Array.from({ length: 16 }, (_, y) => `#${y === 15 ? '#'.repeat(14) : y % 3 === 1 ? '.'.repeat(14) : (y % 2 ? '21' : '12').repeat(7)}#`);
  const B = board(rows, rows.map((_, y) => (y === 13 ? '.A..............' : '.'.repeat(16))), ['A1']), S = start(B);
  expect(B.exits.length).toBe(140);
  expect(waysOut(B, S, 0, S.pos[0], occupancy(B, S)).map((l) => l.dir)).toEqual([0, 2]);
});

test('a block painted on a carpet does not leave across it', () => {
  const B = board(['####', 'BavA', 'B..A', '####'], ['....', '....', '.AA.', '....'], ['A1'], ['A1x2', 'B3x1']);
  const T = apply(B, start(B), [0, at(B, 1, 1)]);
  expect(colorOf(T, 0)).toBe(3);
  expect(allowed(B, T, [0, at(B, 1, 1), 3])).toBe(false);
});
