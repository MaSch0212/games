import { describe, expect, test } from 'vitest';
import { checkLevel as check, levelErrors } from './check.js';
import { finalScore, isWon, loadLevel } from './engine.js';
import { FEATURES, TIERS } from './generator.js';
import { makePuzzle } from './puzzles.js';
import { replay } from './solver.js';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const checkLevel: (l: Any, o?: Any) => Any = check;
const open = (cols = 6, rows = 6) => Array.from({ length: rows }, () => '*.'.repeat(cols));
/** An open board with these cells put on it: [x, y, text]. */
const board = (...cells: [number, number, string][]) => {
  const rows = open().map((r) => r.match(/../g)!);
  for (const [x, y, text] of cells) rows[y][x] = text;
  return rows.map((r) => r.join(''));
};
const level = (l: Any = {}): Any => ({ rows: open(), colors: 5, seed: 7, goals: { points: 600 }, ...l });
const puzzle = (rows: string[]) => level({ rows, goals: { clear: true } });
const ONE = ['__a.__', 'a.b.a.'];
const LONG: Any = makePuzzle({ par: 3, seed: 5 });
const TWO = ['a.a.b.a.', 'b.b.a.b.'];

/** What the check says of a good level holds: its solution wins within the moves, and three stars can be had. */
function holds(l: Any) {
  const r = checkLevel(l);
  expect(r.status).toBe('ok');
  expect(r.solution.length).toBeLessThanOrEqual(r.moves);
  const L = loadLevel({ ...l, moves: r.moves }), end: Any = replay(L, r.solution);
  expect(isWon(L, end)).toBe(true);
  expect(finalScore(L, end)).toBeGreaterThan(0);
  expect(r.craft).toBeGreaterThanOrEqual(0);
  expect(r.craft).toBeLessThanOrEqual(r.moves);
  expect(r.moves).toBeLessThanOrEqual(100);
  expect(r.stars).toHaveLength(3);
  expect(r.stars[0]).toBeGreaterThanOrEqual(1);
  expect(r.stars).toEqual([...r.stars].sort((a: number, b: number) => a - b));
  expect(r.label).toBe(TIERS[r.tier - 1].label);
  return r;
}

describe('invalid', () => {
  test.each([
    ['empty', level({ rows: ['S1K.', '####'] })],
    ['goal', level({ goals: {} })],
    ['goal', level({ goals: { points: 0, collect: {} } })],
    ['keys', level({ goals: { keys: true } })],
    ['lanterns', level({ goals: { lanterns: 3 } })],
    ['treasure', level({ rows: board([1, 1, 'S1']), goals: { treasure: true } })],
    ['frost', level({ goals: { frost: true } })],
    ['frost', level({ rows: board([0, 0, '##']), frost: ['100000', ...Array(5).fill('000000')], goals: { frost: true } })],
    ['line', level({ rows: board([1, 2, 'a.'], [2, 2, 'ax'], [3, 2, 'ae']) })],
    ['floating', puzzle(['a.b.', '__b.'])],
    ['specials', puzzle(['a.aeb.', 'b.b.a.'])],
    ['specials', puzzle(['a.alb.', 'b.b.a.'])],
  ] as [string, Any][])('%s', (why: string, l: Any) => {
    expect(levelErrors(l)).toEqual([why]);
    expect(checkLevel(l)).toEqual({ status: 'invalid', errors: [why] });
  });
  test('a jewel over a gap does not float', () => expect(levelErrors(puzzle(['a.a.b.a.', '##b.a.b.', 'b.c.c.d.']))).toEqual([]));
});

describe('unsolvable', () => {
  test('a goal nothing on the board can reach', () => expect(checkLevel(level({ rows: open(3, 3), colors: 3, goals: { collect: { g: 5 } } }))).toEqual({ status: 'unsolvable' }));
  test('a puzzle with too few jewels of a colour', () => expect(checkLevel(puzzle(ONE))).toEqual({ status: 'unsolvable' }));
  test('a puzzle that leaves some over, whatever one does', () => expect(checkLevel(puzzle(['a.b.a.b.a.b.']))).toEqual({ status: 'unsolvable' }));
});

describe('unknown', () => {
  const late = () => { let at = 0; return () => (at += 6000); };
  test('no time left for the players', () => expect(checkLevel(level(), { now: late() })).toEqual({ status: 'unknown' }));
  test('no time left for a puzzle', () => expect(checkLevel(LONG, { now: late() })).toEqual({ status: 'unknown' }));
});

describe('ok', () => {
  test('points', () => expect(holds(level()).features).toEqual([]));
  test.each([
    ['collect', level({ goals: { collect: { a: 12, c: 12 } } })],
    ['frost', level({ frost: ['000000', '000000', '001100', '001200', '000000', '000000'], goals: { frost: true } })],
    ['chain', level({ rows: board([1, 1, '*x'], [4, 1, 'ay']) })],
    ['stone', level({ rows: board([1, 4, 'S1'], [4, 4, 'S3']) })],
    ['keys', level({ rows: board([1, 1, 'K.']), goals: { keys: true } })],
    ['fuse', level({ rows: board([2, 2, '*Z']) })],
    ['turn', level({ turn: true })],
    ['lantern', level({ rows: board([1, 5, '*l'], [4, 5, '*l']), goals: { lanterns: 4 } })],
    ['treasure', level({ rows: board([1, 5, 'T1'], [4, 4, 'T3']), goals: { treasure: true } })],
    ['puzzle', puzzle(TWO)],
  ] as [string, Any][])('%s', (feature: string, l: Any) => expect(holds(l).features).toEqual([feature]));
  test('several, in the order of FEATURES', () => {
    const r = holds(level({ rows: board([1, 1, 'K.'], [3, 4, 'S1'], [4, 2, 'bx']), turn: true, goals: { keys: true, collect: { a: 5 } } }));
    expect(r.features).toEqual(FEATURES.filter((f) => ['collect', 'chain', 'stone', 'keys', 'turn'].includes(f)));
  });
  test('special jewels to begin with', () => holds(level({ rows: board([0, 0, 'P.'], [2, 2, 'ae'], [4, 4, '*u']) })));
  test('a puzzle has its exact moves', () => {
    const r = holds(LONG);
    expect([r.moves, r.craft, r.solution.length, r.stars[1]]).toEqual([3, 0, 3, r.stars[2]]);
  });
  test('short fuses that the players miss are found by the search', () => {
    const rows = Array.from({ length: 8 }, () => Array(8).fill('*.'));
    for (const i of [0, 15, 19, 52]) rows[i >> 3]![i % 8] = '*E';
    rows[4]![4] = '*F';
    holds(level({ rows: rows.map((r) => r.join('')), colors: 6, goals: { points: 1000 } }));
  });
  test('what only the search wins leaves twice its moves', () => {
    const r = holds(level({ rows: open(8, 8), colors: 7, seed: 5, goals: { points: 10000, collect: { a: 70, b: 70, c: 70 } } }));
    expect([r.tier, r.moves]).toEqual([5, Math.min(100, 2 * r.solution.length)]);
  });
  test('a level won without a point still has star lines and a result', () => {
    const l = level({ rows: ['*.*.*.*.*.*.*D', '*.*.bxK.*.beK.', '*.*.*.*.K.*.*.'], seed: 3869418413, turn: true, goals: { keys: true } });
    expect(holds(l).stars.every((n: number) => n >= 1)).toBe(true);
  });
  test('the same level always gets the same answer', () => expect(checkLevel(level())).toEqual(checkLevel(level())));
  test('more to do is harder', () => expect(checkLevel(level({ goals: { points: 6000 } })).tier).toBeGreaterThan(checkLevel(level({ goals: { points: 300 } })).tier));
});
