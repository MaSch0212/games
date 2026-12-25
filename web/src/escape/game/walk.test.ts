import { expect, test } from 'vitest';
import { viewOfLayout } from './paint';
import { walkOf } from './walk';

const field = (...rows: string[]) => viewOfLayout({ rows, blocks: rows.map((r) => '.'.repeat(r.length)), kinds: [], exits: [] });
const OFF = 0.3;

test('the way runs round the field, and leads through every place on it', () => {
  const w = walkOf(field('#####', '#...#', '#...#', '#####'), OFF);
  // a field of 3 x 2: a place at each cell's side and at each corner
  expect(w.spots.length).toBe(10 + 4);
  for (const p of w.spots) { const [x, y] = w.at(p.loop, p.s); expect([x, y].map((n) => n.toFixed(3))).toEqual([p.x, p.y].map((n) => n.toFixed(3))); }
  for (const p of w.spots) expect(Math.max(1 - p.x, p.x - 4, 1 - p.y, p.y - 3)).toBeCloseTo(OFF);
});

test('he takes the shorter way round', () => {
  const w = walkOf(field('#####', '#...#', '#...#', '#####'), OFF), length = 2 * (3.6 + 2.6);
  expect(w.way(0, 1, 3)).toBeCloseTo(2);
  expect(w.way(0, 0.5, length - 0.5)).toBeCloseTo(-1);
  expect(w.wrap(0, -1)).toBeCloseTo(length - 1);
});

test('he stops beside a gate, never on it', () => {
  const v = field('##11##', '#....#', '#....#', '######'), w = walkOf(v, OFF);
  const on = w.spots.filter((p) => !p.free);
  expect(on.map((p) => [p.x, p.y])).toEqual([[2.5, 0.7], [3.5, 0.7]]);
  const beside = w.near([[2.5, 0.5], [3.5, 0.5]], { loop: 0, s: 0 })!;
  expect(beside.free).toBe(true);
  expect([1.5, 4.5]).toContain(beside.x);
});

test('of two places as near he takes the one with the shorter way', () => {
  const v = field('##11##', '#....#', '#....#', '######'), w = walkOf(v, OFF), gate = [[2.5, 0.5], [3.5, 0.5]] as const;
  for (const x of [1.5, 4.5]) expect(w.near([...gate], w.spots.find((p) => p.x === x && p.y < 1))!.x).toBe(x);
});

test('a notch and a field in two pieces: every place lies on the frame', () => {
  const notch = walkOf(field('######', '#.##.#', '#....#', '######'), OFF);
  for (const p of notch.spots) { const [x, y] = notch.at(p.loop, p.s); expect(Math.hypot(x - p.x, y - p.y)).toBeLessThan(1e-9); }
  const two = walkOf(field('#######', '#..#..#', '#######'), OFF);
  expect(new Set(two.spots.map((p) => p.loop)).size).toBe(2);
});
