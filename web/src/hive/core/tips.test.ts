import { expect, test } from 'vitest';
import { guess, newPlay } from './game.js';
import { parse } from './rules.js';
import { chargeTips, findTip, TIP_MAX, TIP_MS, tipsFor } from './tips.js';

test('a tip names the next cell to work out and the clue that settles it', () => {
  const b = parse({ w: 2, h: 1, rows: ['Eh'], marks: ['n.'], lines: [] });
  expect(findTip(b, newPlay(b).open)).toEqual({ cell: 1, honey: true, from: ['c0'], total: false });
});

test('two clues together: the tip names both', () => {
  // a b c down one column: a line from a (all three) says 1, a line from b (b and c) says 1, so a is empty
  const b = parse({ w: 1, h: 3, rows: ['e', 'h', 'e'], marks: ['n', '.', 'q'], lines: [[0, 0, 's', ''], [0, 1, 's', '']] });
  const tip = findTip(b, newPlay(b).open)!;
  expect([tip.cell, tip.honey, [...tip.from].sort(), tip.total]).toEqual([0, false, ['l0', 'l1'], false]);
});

test('a tip goes on from what the player has opened; the honey total counts as a reason too', () => {
  const b = parse({ w: 3, h: 1, rows: ['Ehe'], marks: ['n.n'], lines: [] }), play = newPlay(b);
  expect(findTip(b, play.open)?.cell).toBe(1);
  guess(b, play, 1, true);
  expect(findTip(b, play.open)).toEqual({ cell: 2, honey: false, from: [], total: true });
  guess(b, play, 2, false);
  expect(findTip(b, play.open)).toBeNull();
});

test('tips charge while playing, one every three minutes, at most three held', () => {
  let s = { held: 0, charge: 0 };
  s = chargeTips(s, TIP_MS - 1);
  expect(s).toEqual({ held: 0, charge: TIP_MS - 1 });
  s = chargeTips(s, 2);
  expect(s).toEqual({ held: 1, charge: 1 });
  s = chargeTips(s, TIP_MS * 5);
  expect(s).toEqual({ held: TIP_MAX, charge: 0 }); // full: no charge kept beyond the third
  s = chargeTips({ ...s, held: 2 }, 1000);
  expect(s).toEqual({ held: 2, charge: 1000 }); // one used: the next starts from nothing
});

test('tips are for Hard and harder levels', () => {
  expect([1, 2, 3, 4, 5].map(tipsFor)).toEqual([false, false, true, true, true]);
});

test('a tip prefers a cell whose clue leads on over a "?" that tells nothing', () => {
  // a row: ? | 0 (open) | 0 | 1 | honey. The open 0 settles both of its neighbours; the one to the right shows a 0
  // that goes on, the one to the left a "?".
  const b = parse({ w: 5, h: 1, rows: ['eEeeh'], marks: ['qnnn.'], lines: [] });
  expect(findTip(b, newPlay(b).open)?.cell).toBe(2);
  const m = parse({ w: 5, h: 1, rows: ['heeEe'], marks: ['.nnnq'], lines: [] }); // the same, mirrored
  expect(findTip(m, newPlay(m).open)?.cell).toBe(2);
});

test('a tip names only clues the player can see', () => {
  const b = parse({ w: 5, h: 1, rows: ['eEeeh'], marks: ['qnnn.'], lines: [] });
  expect(findTip(b, newPlay(b).open)?.from).toEqual(['c1']);
});

test('a tip names the patch that settles a cell', () => {
  const b = parse({ w: 1, h: 3, rows: ['h', 'h', 'e'], marks: ['.', '.', '.'], lines: [], patches: ['a', 'a', '.'] });
  expect(findTip(b, newPlay(b).open)).toEqual({ cell: 0, honey: true, from: ['p0'], total: false });
});
