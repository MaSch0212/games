import { expect, test } from 'vitest';
import { TIERS, rate, starLines, stepCost } from './classify.js';
import { parse } from './rules.js';
import { solve } from './solver.js';

const full = (w: number, h: number) => parse({ w, h, rows: Array(h).fill('e'.repeat(w)), marks: Array(h).fill('n'.repeat(w)), lines: [] });

test('tiers', () => expect(TIERS).toEqual(['easy', 'medium', 'hard', 'expert', 'master']));

test('a level solved by single clues is Easy', () => {
  const r = rate(parse({ w: 2, h: 1, rows: ['Eh'], marks: ['n.'], lines: [] }));
  expect(r.tier).toBe(1);
  expect(r.stats.l2 + r.stats.l3).toBe(0);
});

test('a level needing a trial is at least Hard', () => {
  const b = parse({ w: 4, h: 1, rows: ['eheh'], marks: ['q.q.'], lines: [] });
  b.lines = [[0, 1], [1, 2], [0, 2, 3]].map((cells) => ({ cell: cells[0], dir: 's', mod: 1, cells }));
  const r = rate(b, solve(b, { useTotal: false })); // with the honey total, two clues would do
  expect(r.tier).toBeGreaterThanOrEqual(3);
  expect(r.stats.l3).toBeGreaterThan(0);
});

test('an unsolvable level has no tier', () => {
  expect(rate(parse({ w: 1, h: 2, rows: ['e', 'h'], marks: ['n', '.'], lines: [] })).tier).toBe(0);
});

test('star lines: one mistake still earns three stars, more on harder and bigger boards', () => {
  const steps = (k: number) => ({ solved: true, state: new Int8Array(0), steps: Array.from({ length: k }, () => ({ cells: [0], level: 2 })) });
  expect(starLines(full(5, 5), 1, steps(0))).toEqual([2, 1]);
  expect(starLines(full(8, 6), 3, steps(4))).toEqual([4, 2]);
  const [two, three] = starLines(full(33, 17), 5, steps(30));
  expect(three).toBeGreaterThanOrEqual(8);
  expect(two).toBe(2 * three);
});

test('several pairs or trials found at once cost more in all, less each', () => {
  const one = stepCost({ level: 3, depth: 1, chain: 2, cells: [1], ways: 1 });
  const four = stepCost({ level: 3, depth: 1, chain: 2, cells: [1, 2, 3, 4], ways: 4 });
  expect(four).toBeGreaterThan(one);
  expect(four).toBeLessThan(one * 4);
  // past four it stops growing: many ways at once are one knot
  expect(stepCost({ level: 3, depth: 2, chain: 2, cells: [1], ways: 11 })).toBe(stepCost({ level: 3, depth: 2, chain: 2, cells: [1], ways: 4 }));
  expect(stepCost({ level: 3, depth: 1, chain: 6, cells: [1], ways: 1 })).toBeGreaterThan(one);
});

test('the score grows slower than the board', () => {
  const b = (w: number, h: number) => parse({ w, h, rows: Array(h).fill('e'.repeat(w)), marks: Array(h).fill('n'.repeat(w)), lines: [] });
  const hard = { solved: true, state: new Int8Array(0), steps: [{ cells: [0], level: 3, depth: 1, chain: 3, ways: 1 }] };
  const small = rate(b(10, 10), hard).score, big = rate(b(20, 20), hard).score;
  expect(big).toBeLessThan(small);
  expect(big).toBeGreaterThan(small / 4);
});

test('nested trials one after another are one knot: they cost less than the same trials apart', () => {
  const b = parse({ w: 10, h: 10, rows: Array(10).fill('e'.repeat(10)), marks: Array(10).fill('n'.repeat(10)), lines: [] });
  const deep = { cells: [0], level: 3, depth: 2, chain: 2, ways: 1 }, easy = { cells: [1], level: 1 };
  const knot = rate(b, { solved: true, state: new Int8Array(0), steps: [deep, deep, deep] }).score;
  const apart = rate(b, { solved: true, state: new Int8Array(0), steps: [deep, easy, deep, easy, deep] }).score;
  expect(knot).toBeLessThan(apart);
});
