import { expect, test } from 'vitest';
import { TIERS, fewFor, lean, rate, starLines, within } from './classify.js';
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

test('a level needing three clues together is Expert', () => {
  const b = parse({ w: 4, h: 1, rows: ['eheh'], marks: ['q.q.'], lines: [] });
  b.lines = [[0, 1], [1, 2], [0, 2, 3]].map((cells) => ({ cell: cells[0], dir: 's', mod: 1, cells }));
  const r = rate(b, solve(b, { useTotal: false })); // with the honey total, two clues would do
  expect(r.tier).toBe(4);
  expect(r.stats.g[4]).toBe(1);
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
  expect(lean(rate(b, steps(2, 3)), 3)).toBe(true);
  expect(lean(rate(b, steps(2, 2, 3)), 3)).toBe(false);
  expect(lean(rate(b, steps(2, 2, 2)), 3)).toBe(true); // none of Hard's own steps
  // a count of the honey left is not one of them: it is Medium's work, only with more caps left
  const counted = { ...steps(2, 2, 3), steps: [...steps(2, 2).steps, { cells: [0], level: 2, grade: 3, tech: 'count' }] };
  expect(lean(rate(b, counted), 3)).toBe(true);
  expect(lean(rate(b, steps(3, 3, 3, 3)), 4)).toBe(true); // an Expert has a step of its own grade
  expect(lean(rate(b, steps(3, 3, 3, 4)), 4)).toBe(false);
  expect(lean(rate(b, steps(3, 3, 4, 4, 5)), 5)).toBe(true);
  expect(lean(rate(b, steps(3, 3, 4, 4, 5, 5)), 5)).toBe(false);
  expect(lean(rate(full(10, 10), steps(1, 2, 2)), 2)).toBe(true); // a bigger board holds one more
});

test('star lines: one mistake still earns three stars, more on harder and bigger boards', () => {
  const steps = (k: number) => ({ solved: true, state: new Int8Array(0), steps: Array.from({ length: k }, () => ({ cells: [0], level: 2 })) });
  expect(starLines(full(5, 5), 1, steps(0))).toEqual([2, 1]);
  expect(starLines(full(8, 6), 3, steps(4))).toEqual([4, 2]);
  const [two, three] = starLines(full(33, 17), 5, steps(30));
  expect(three).toBeGreaterThanOrEqual(8);
  expect(two).toBe(2 * three);
});
