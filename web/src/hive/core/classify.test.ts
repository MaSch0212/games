import { expect, test } from 'vitest';
import { RELIEF, TIERS, fewFor, lean, rate, shortfall, spaced, starLines, within } from './classify.js';
import { parse } from './rules.js';
import { solve } from './solver.js';

const full = (w: number, h: number) => parse({ w, h, rows: Array(h).fill('e'.repeat(w)), marks: Array(h).fill('n'.repeat(w)), lines: [] });
/** A solution of steps of the given grades (each deciding one cell). */
const steps = (...grades: number[]) => ({ solved: true, state: new Int8Array(0), steps: grades.map((grade) => ({ cells: [0], level: grade === 1 ? 1 : 2, grade })) });

test('tiers', () => expect(TIERS).toEqual(['easy', 'medium', 'hard', 'expert', 'master']));

test('a level solved by single clues is Easy', () => {
  const r = rate(parse({ w: 2, h: 1, rows: ['Eh'], marks: ['n.'], lines: [] }));
  expect(r.tier).toBe(1);
  expect(r.stats.l2 + r.stats.l3).toBe(0);
});

test('a level needing three line clues together is Master: line clues are the hardest to hold together', () => {
  const b = parse({ w: 4, h: 1, rows: ['eheh'], marks: ['q.q.'], lines: [] });
  b.lines = [[0, 1], [1, 2], [0, 2, 3]].map((cells) => ({ cell: cells[0], dir: 's', mod: 1, cells }));
  const r = rate(b, solve(b, { useTotal: false })); // with the honey total, two clues would do
  expect(r.tier).toBe(5);
  expect(r.stats.g[5]).toBe(1);
  expect(r.beyond).toBe(false);
});

test('an unsolvable level has no tier', () => {
  expect(rate(parse({ w: 1, h: 2, rows: ['e', 'h'], marks: ['n', '.'], lines: [] })).tier).toBe(0);
});

test('the tier is the hardest kind of step, and how often it is asked', () => {
  const b = full(10, 10); // 100 capped cells: a few is three
  expect(fewFor(100)).toBe(3);
  expect(rate(b, steps(1, 1)).tier).toBe(1);
  expect(rate(b, steps(1, 2, 2, 2, 2, 2, 2)).tier).toBe(2); // any number of two clues, one inside the other: Medium
  expect(rate(b, steps(1, 2, 3, 3, 3)).tier).toBe(3); // a few overlaps: Hard
  expect(rate(b, steps(1, 3, 3, 3, 3)).tier).toBe(4); // more of them: Expert
  expect(rate(b, steps(1, 3, 4, 4, 4)).tier).toBe(4);
  expect(rate(b, steps(1, 4, 4, 4, 4)).tier).toBe(5); // more than a few of Expert's own: Master
  expect(rate(b, steps(1, 5)).tier).toBe(5);
  expect(rate(full(5, 5), steps(3, 3)).tier).toBe(3); // a small board holds two
  expect(rate(full(5, 5), steps(3, 3, 3)).tier).toBe(4);
  // octagons and blocks hold one fewer: each such step asks more there
  expect([fewFor(100, 'oct'), fewFor(100, 'blocks'), fewFor(40, 'oct')]).toEqual([2, 2, 1]);
});

test('Easy never needs the honey left: a level of single clues that does is Medium', () => {
  // two caps and nothing open: only the honey left (0) says they are empty
  const b = parse({ w: 2, h: 1, rows: ['ee'], marks: ['nn'], lines: [] });
  b.open.fill(0);
  const r = rate(b);
  expect([r.peak, r.tier]).toEqual([1, 2]);
});

test('a step beyond the ladder makes a level Master and marks it: no level asked for may hold one', () => {
  const r = rate(full(10, 10), steps(1, 6));
  expect([r.tier, r.beyond]).toEqual([5, true]);
  expect(within(r, 5)).toBe(false);
  expect(within(rate(full(10, 10), steps(1, 5)), 5)).toBe(true);
  expect(within(rate(full(10, 10), steps(1, 4)), 3)).toBe(false);
  // a Master of nothing but its own steps is a slog
  expect(within(rate(full(10, 10), steps(...Array(12).fill(5))), 5)).toBe(false);
});

test('a level holds enough of what its tier is about', () => {
  const b = full(6, 6);
  expect(lean(rate(b, steps(1, 2)), 2)).toBe(true);
  expect(lean(rate(b, steps(1, 2, 2)), 2)).toBe(false);
  expect(lean(rate(b, steps(3, 3)), 3)).toBe(true);
  expect(lean(rate(b, steps(2, 3, 3)), 3)).toBe(false);
  expect(lean(rate(b, steps(2, 2, 2)), 3)).toBe(true); // none of Hard's own steps
  // on hexagons a Hard has two places of its own grade (the owner found one too easy): two steps, or one step with two
  expect(lean(rate(b, steps(2, 2, 3)), 3)).toBe(true);
  const twoPlaces = { ...steps(), steps: [...steps(2, 2).steps, { cells: [0, 1], level: 2, grade: 3, tech: 'overlap', spots: 2, spotsLeft: 0 }] };
  expect(lean(rate(b, twoPlaces), 3)).toBe(false);
  // on octagons and blocks one is enough
  const oct = { ...b, tiling: 'oct' };
  expect(lean(rate(oct, steps(2, 2, 3)), 3)).toBe(false);
  // a count of the honey left is not enough alone: it is Medium's work, only with more caps left
  const counted = (...more: number[]) => ({ ...steps(), steps: [...steps(2, 2, ...more).steps, { cells: [0], level: 2, grade: 3, tech: 'count' }] });
  expect(lean(rate(oct, counted()), 3)).toBe(true);
  expect(lean(rate(b, counted()), 3)).toBe(true);
  expect(lean(rate(b, counted(3)), 3)).toBe(false); // (as the second place it counts)
  expect(lean(rate(b, steps(3, 3, 3, 3)), 4)).toBe(true); // an Expert has a step of its own grade
  expect(lean(rate(b, steps(3, 4)), 4)).toBe(true); // and three of grade 3 and up
  expect(lean(rate(b, steps(3, 3, 4)), 4)).toBe(false);
  expect(lean(rate(b, steps(3, 3, 4, 5)), 5)).toBe(true); // a Master two of its own
  expect(lean(rate(b, steps(3, 5, 5)), 5)).toBe(true); // and four of grade 3 and up
  expect(lean(rate(b, steps(3, 4, 5, 5)), 5)).toBe(false);
  expect(lean(rate(full(10, 10), steps(1, 2, 2)), 2)).toBe(true); // a bigger board holds one more
  expect(lean(rate(full(10, 10), steps(3, 3, 4)), 4)).toBe(true);
  // what is missing is counted: a step of the tier's own grade weighs as three others
  expect(shortfall(rate(b, steps(3, 3, 4, 5)), 5)).toBe(3);
  expect(shortfall(rate(b, steps(3, 5, 5)), 5)).toBe(1);
  expect(shortfall(rate(b, steps(3, 4, 5, 5)), 5)).toBe(0);
});

test('harder steps lie apart: a few cells of easier steps between two of them', () => {
  // (the owner after the second test round: stuck on one move only to be stuck on the next is no fun)
  const run = (...list: [number, number][]) => ({ solved: true, state: new Int8Array(0), steps: list.map(([grade, cells]) => ({ cells: Array(cells).fill(0), level: grade === 1 ? 1 : 2, grade })) });
  const b = full(10, 10);
  expect(RELIEF).toBe(3);
  const apart = rate(b, run([1, 10], [3, 1], [1, 3], [4, 1], [2, 1], [1, 2], [3, 1]));
  expect(apart.stats.close).toBe(0);
  expect(spaced(apart)).toBe(true);
  // right after another, or with two cells between: close (steps of two clues count as relief, harder ones do not)
  const close = rate(b, run([1, 10], [3, 1], [4, 1], [1, 2], [3, 1], [1, 5]));
  expect(close.stats.close).toBe(2);
  expect(spaced(close)).toBe(false);
  const one = rate(b, run([1, 10], [5, 1], [4, 1], [1, 5], [5, 1], [1, 5], [3, 1]));
  expect([one.stats.close, spaced(one)]).toEqual([1, false]);
});

test('star lines: one mistake still earns three stars, more on harder and bigger boards', () => {
  const steps = (k: number) => ({ solved: true, state: new Int8Array(0), steps: Array.from({ length: k }, () => ({ cells: [0], level: 2 })) });
  expect(starLines(full(5, 5), 1, steps(0))).toEqual([2, 1]);
  expect(starLines(full(8, 6), 3, steps(4))).toEqual([4, 2]);
  const [two, three] = starLines(full(33, 17), 5, steps(30));
  expect(three).toBeGreaterThanOrEqual(8);
  expect(two).toBe(2 * three);
});
