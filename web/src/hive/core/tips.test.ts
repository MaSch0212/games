import { expect, test } from 'vitest';
import { guess, newPlay } from './game.js';
import { parse } from './rules.js';
import { findTip } from './tips.js';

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
