import { expect, test } from 'vitest';
import { featuresUsed, hasHole } from '../check.js';
import { rate } from '../classify.js';
import { guess, newPlay } from '../game.js';
import { parSeconds } from '../par.js';
import { atHole, linesClash, parse } from '../rules.js';
import { isSolvable } from '../solver.js';

// each with an inner gap (a hole), a line clue counting down from it, one {n} and two open cells
const oct = { tiling: 'oct', w: 7, h: 7, rows: ['e.e.e.E', '.e.e.e.', 'e...e.e', '.h.h.e.', 'e.e.e.h', '.E.h.e.', 'e.h.e.e'], marks: ['n.n.n.n', '.n.n.n.', 'n...n.n', '.....n.', 'n.n.n..', '.n...n.', 'n...c.n'], lines: [[2, 4, 's', '']] as [number, number, string, string][] };
const blocks = { tiling: 'blocks', w: 7, h: 5, blocks: ['aa..bb.', 'aa.....', '.......', 'c....dd', 'c......'], rows: ['eeEheee', 'eeehehe', 'eEh.hee', 'eeheeee', 'eeeeeee'], marks: ['n.c.n.n', '..n.n.n', 'nn...nn', 'nn.nnn.', '.nnnnnn'], lines: [[3, 3, 's', '']] as [number, number, string, string][] };

for (const [name, level] of [['octagons', oct], ['blocks', blocks]] as const) {
  test(`${name}: solved by logic, rated, timed; the line at the hole is a hole line`, () => {
    const board = parse(level);
    expect(isSolvable(board)).toBe(true);
    expect(rate(board).tier).toBeGreaterThanOrEqual(1);
    expect(parSeconds(board)).toBeGreaterThan(0);
    expect(hasHole(level)).toBe(true);
    expect(atHole(board, board.lines[0])).toBe(true);
    expect(featuresUsed(board)).toEqual(expect.arrayContaining(['count', 'together', 'line', 'hole']));
  });

  test(`${name}: a wrong guess is a mistake`, () => {
    const board = parse(level);
    const play = newPlay(board);
    const c = [...Array(board.n).keys()].find((v) => !board.open[v] && board.honey[v])!;
    guess(board, play, c, false);
    expect(play.mistakes).toBe(1);
  });
}

test('a line at the board edge is not at a hole, on any tiling', () => {
  const board = parse({ ...oct, lines: [[0, 0, 's', '']] });
  expect(atHole(board, board.lines[0])).toBe(false);
  const b2 = parse({ ...blocks, lines: [[6, 0, 's', '']] });
  expect(atHole(b2, b2.lines[0])).toBe(false);
});

test('line clues clash by where their numbers sit, per tiling', () => {
  // hexagons: as before (the top clue clashes with a side one on its cell)
  expect(linesClash([2, 2, 's'], [2, 2, 'se'])).toBe(true);
  expect(linesClash([2, 2, 'se'], [2, 2, 'sw'])).toBe(false);
  const g = parse(oct).geo;
  expect(linesClash([0, 0, 's'], [0, 0, 'e'], g)).toBe(false);
  expect(linesClash([1, 1, 's'], [1, 1, 'se'], g)).toBe(true);
});
