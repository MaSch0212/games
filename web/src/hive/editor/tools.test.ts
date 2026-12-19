import { expect, test } from 'vitest';
import { levelErrors } from '../core/rules.js';
import { blank, capsOff, lineSlots, lineSpots, paint, placeLine, resized, sameLevel, slotFree, startLevel, tapSpot, tidy, TOOLS, type EdLevel } from './tools';

test('the start is a level without faults', () => {
  expect(levelErrors(startLevel())).toEqual([]);
});

test('cells are drawn capped, keep their cap when changed, and a second tap takes a clue back', () => {
  let lv = paint(blank(3, 2), 'honey', 0, 0, true);
  expect(lv.rows[0]).toBe('h..');
  lv = paint(lv, 'cap', 0, 0, true, capsOff(lv, 0, 0));
  expect(lv.rows[0]).toBe('H..');
  lv = paint(lv, 'together', 0, 0, true);
  expect([lv.rows[0], lv.marks[0]]).toEqual(['E..', 'c..']);
  expect(paint(lv, 'together', 0, 0, false)).toBe(lv); // a drag over it changes nothing
  lv = paint(lv, 'together', 0, 0, true);
  expect(lv.marks[0]).toBe('n..');
  lv = paint(lv, 'radius', 0, 0, true);
  expect([lv.rows[0], lv.marks[0]]).toEqual(['H..', 'r..']);
  lv = paint(lv, 'radius', 0, 0, true);
  expect(lv.marks[0]).toBe('...');
  lv = paint(lv, 'gap', 0, 0, true);
  expect(sameLevel(lv, blank(3, 2))).toBe(true);
  for (const x of TOOLS) expect(levelErrors(paint(paint(blank(2, 2), 'empty', 0, 0, true), x.id, 1, 1, true)).filter((e: string) => e !== 'run' && e !== 'apartSmall')).toEqual([]);
});

test('line clues go only on spots facing a gap or the border, and go away when a cell covers their edge', () => {
  let lv: EdLevel = { w: 2, h: 2, rows: ['e.', 'ee'], marks: ['n.', 'nn'], lines: [] };
  // (0, 1) has a cell above it: no straight line there; (1, 1) has the gap above
  expect(slotFree(lv, 0, 1, 's')).toBe(false);
  expect(slotFree(lv, 1, 1, 's')).toBe(true);
  expect(lineSlots(lv).every((s) => slotFree(lv, s.x, s.y, s.dir))).toBe(true);
  lv = placeLine(lv, 'line', { x: 1, y: 1, dir: 's' });
  expect(lv.lines).toEqual([[1, 1, 's', '']]);
  lv = placeLine(lv, 'lineApart', { x: 1, y: 1, dir: 's' });
  expect(lv.lines).toEqual([[1, 1, 's', 'a']]);
  expect(placeLine(lv, 'lineApart', { x: 1, y: 1, dir: 's' }).lines).toEqual([]);
  lv = paint(lv, 'empty', 1, 0, true);
  expect(lv.lines).toEqual([]);
  expect(levelErrors(lv)).toEqual([]);
  expect(tidy(lv)).toBe(lv);
});

test('a resized frame cuts or pads at the right and the bottom and keeps only the line clues inside', () => {
  const lv: EdLevel = { w: 3, h: 2, rows: ['eee', 'eeh'], marks: ['nnn', 'nn.'], lines: [[2, 0, 's', ''], [0, 0, 's', '']] };
  const small = resized(lv, 2, 1);
  expect(small).toEqual({ w: 2, h: 1, rows: ['ee'], marks: ['nn'], lines: [[0, 0, 's', '']] });
  const big = resized(small, 3, 2);
  expect(big.rows).toEqual(['ee.', '...']);
  expect(resized(lv, 99, 99).w).toBe(33);
});

test('a spot whose number would sit on another line clue is not offered, as the generator keeps them apart', () => {
  // one cell on the top row: every edge faces the border, so all three spots are free at first
  let lv: EdLevel = { w: 3, h: 2, rows: ['.e.', '...'], marks: ['.n.', '...'], lines: [] };
  const dirs = () => lineSlots(lv).filter((s) => s.x === 1 && s.y === 0).map((s) => s.dir).sort();
  expect(dirs()).toEqual(['s', 'se', 'sw']);
  lv = placeLine(lv, 'line', { x: 1, y: 0, dir: 's' });
  // the top clue's number would overlap a side one's: both sides go, but the top one itself stays offered (to change it)
  expect(dirs()).toEqual(['s']);
  expect(placeLine(lv, 'line', { x: 1, y: 0, dir: 'se' })).toBe(lv);
  // upper-left and upper-right sit apart: both may be there
  lv = placeLine(placeLine(placeLine(lv, 'line', { x: 1, y: 0, dir: 's' }), 'line', { x: 1, y: 0, dir: 'se' }), 'line', { x: 1, y: 0, dir: 'sw' });
  expect(lv.lines.map((l) => l[2]).sort()).toEqual(['se', 'sw']);
  expect(dirs()).toEqual(['se', 'sw']);
});

test('tidying drops a line clue that overlaps one kept before it', () => {
  const lv: EdLevel = { w: 3, h: 2, rows: ['.e.', '...'], marks: ['.n.', '...'], lines: [[1, 0, 'sw', ''], [1, 0, 's', 'c'], [1, 0, 'se', 'a']] };
  expect(tidy(lv).lines).toEqual([[1, 0, 'sw', ''], [1, 0, 'se', 'a']]);
});

test('one spot per gap: taps turn its line clue through the directions it may take, then take it away', () => {
  // two cells side by side on the top row
  let lv: EdLevel = { w: 2, h: 2, rows: ['ee', '..'], marks: ['nn', '..'], lines: [] };
  const above = () => lineSpots(lv).find((s) => s.x === 0 && s.y === -1)!;
  expect(above().dirs).toEqual(['s']);
  // spots never overlap: every free spot of the old kind belongs to exactly one spot
  const keys = lineSpots(lv).map((s) => `${s.x},${s.y}`);
  expect(new Set(keys).size).toBe(keys.length);
  for (const sl of lineSlots(lv)) expect(lineSpots(lv).some((sp) => sp.cells.some((c) => c.x === sl.x && c.y === sl.y && c.dir === sl.dir))).toBe(true);
  // the gap above the right cell (an odd column, set half a cell down): its top clue, or the left cell's upper-right one
  const own = lineSpots(lv).find((s) => s.x === 1 && s.y === -1)!;
  expect(own.cells).toEqual([{ x: 1, y: 0, dir: 's' }, { x: 0, y: 0, dir: 'sw' }]);
  // tapping: the first direction, the next, then nothing
  const first = tapSpot(lv, 'line', own);
  expect(first.lines.length).toBe(1);
  let at = lv;
  const seen: string[] = [];
  for (let k = 0; k < own.cells.length + 1; k++) {
    at = tapSpot(at, 'line', lineSpots(at).find((s) => s.x === own.x && s.y === own.y)!);
    seen.push(at.lines.map((l) => `${l[0]},${l[1]},${l[2]}`).join('') || 'none');
  }
  expect(seen[seen.length - 1]).toBe('none');
  expect(new Set(seen.slice(0, -1)).size).toBe(own.cells.length);
  // another kind of line tool on a placed clue changes its kind, not its direction
  lv = tapSpot(lv, 'line', own);
  const changed = tapSpot(lv, 'lineApart', lineSpots(lv).find((s) => s.x === own.x && s.y === own.y)!);
  expect(changed.lines).toEqual([[lv.lines[0][0], lv.lines[0][1], lv.lines[0][2], 'a']]);
});
