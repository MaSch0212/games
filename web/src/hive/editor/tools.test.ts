import { expect, test } from 'vitest';
import { levelErrors } from '../core/rules.js';
import { addToPatch, blank, clearSpot, joinBlock, splitBlock, cellCount, filled, canPlace, workspace, patchAt, removeFromPatch, capsOff, extent, frameAround, lineSlots, lineSpots, paint, placeLine, sameLevel, slotFree, startLevel, tapSpot, tidy, TOOLS, toWork, trim, untrim, WORK_H, WORK_W, type EdLevel } from './tools';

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

test('the workspace: a level placed in it and trimmed out again is the same level', () => {
  const lv = startLevel();
  const work = toWork(lv);
  expect([work.w, work.h]).toEqual([WORK_W, WORK_H]);
  expect(sameLevel(trim(work).lv, lv)).toBe(true);
  expect(trim(blank(5, 5)).lv.rows.join('').replace(/\./g, '')).toBe('');
});

test('trimming keeps the shape of the comb when it starts on an odd column (its columns trade their half-cell offset)', () => {
  // (3, 5) and its upper-right neighbour (4, 5), with a line clue on the first
  let work = blank(9, 9);
  work = paint(paint(work, 'empty', 3, 5, true), 'empty', 4, 5, true);
  work = { ...work, lines: [[3, 5, 's', '']] };
  const { lv, at } = trim(work);
  expect(lv.rows).toEqual(['.e', 'e.']);
  expect(lv.lines).toEqual([[0, 1, 's', '']]);
  expect(sameLevel(untrim(lv, at, 9, 9), work)).toBe(true);
});

test('the comb grows anywhere, but never past 33 × 17', () => {
  let work = blank(WORK_W, WORK_H);
  for (let x = 10; x < 10 + 33; x++) work = paint(work, 'empty', x, 10, true);
  expect(extent(work)).toEqual({ w: 33, h: 1 });
  expect(canPlace(work, 9, 10)).toBe(false);
  expect(canPlace(work, 43, 10)).toBe(false);
  expect(paint(work, 'honey', 9, 10, true)).toBe(work);
  expect(canPlace(work, 20, 2)).toBe(true);
  // a cell already there may always change, and a gap may always be drawn
  expect(paint(work, 'honey', 10, 10, true)).not.toBe(work);
  let tall = blank(WORK_W, WORK_H);
  for (let y = 5; y < 5 + 17; y++) tall = paint(tall, 'empty', 20, y, true);
  expect(canPlace(tall, 20, 4)).toBe(false);
  // a cell half a row above the column, on either side, still fits 17 rows (stored with the columns' offsets swapped,
  // an empty column first); a whole row above does not
  expect(canPlace(tall, 21, 4)).toBe(true);
  expect(canPlace(tall, 19, 4)).toBe(true);
  expect(canPlace(tall, 20, 4)).toBe(false);
  const both = paint(tall, 'empty', 21, 4, true);
  const { lv, at } = trim(both);
  expect([lv.w, lv.h]).toEqual([3, 17]);
  expect(lv.rows.every((r) => r[0] === '.')).toBe(true);
  expect(sameLevel(untrim(lv, at), both)).toBe(true);
  // a full width leaves no room for the empty column: then it stays 18 rows, not allowed
  let wide = paint(tall, 'empty', 21, 5, true);
  for (let x = 22; x < 20 + 33; x++) wide = paint(wide, 'empty', x, 12, true);
  expect(extent(wide).w).toBe(33);
  expect(canPlace(wide, 21, 4)).toBe(false);
  expect(canPlace(tall, 19, 21)).toBe(true); // an odd column's last row reaches half a cell below: still 17 rows
  expect(canPlace(tall, 19, 22)).toBe(false);
});

test('the positions outlined to draw on: around the comb, or a patch in the middle when there is none', () => {
  const empty = frameAround(blank(WORK_W, WORK_H));
  expect(empty.length).toBeGreaterThan(20);
  const mid = empty.reduce((s, [x, y]) => [s[0] + x / empty.length, s[1] + y / empty.length], [0, 0]);
  expect(Math.abs(mid[0] - WORK_W / 2)).toBeLessThan(2);
  expect(Math.abs(mid[1] - WORK_H / 2)).toBeLessThan(2);
  const one = paint(blank(WORK_W, WORK_H), 'empty', 20, 10, true);
  const around = frameAround(one);
  expect(around).toContainEqual([20, 9]);
  expect(around).toContainEqual([20, 8]); // two steps away
  expect(around).not.toContainEqual([20, 7]);
  expect(around).not.toContainEqual([20, 10]); // the cell itself is not a gap
});

// ---- patches ----
const field = (w: number, h: number): EdLevel => ({ w, h, rows: Array(h).fill('e'.repeat(w)), marks: Array(h).fill('n'.repeat(w)), lines: [] });
const draw = (lv: EdLevel, cells: [number, number][], id: string | null = null) => {
  for (const [x, y] of cells) { lv = addToPatch(lv, x, y, id); id ??= patchAt(lv, x, y); }
  return tidy(lv);
};

test('a drag with the patch tool makes one patch; one starting in a patch adds to it; a cell of another is refused', () => {
  let lv = draw(field(5, 4), [[0, 0], [0, 1], [0, 2]]);
  expect(lv.patches).toEqual(['a....', 'a....', 'a....', '.....']);
  lv = draw(lv, [[0, 2], [0, 3]], patchAt(lv, 0, 2));
  expect(lv.patches![3]).toBe('a....');
  lv = draw(lv, [[2, 0], [2, 1]]);
  expect(patchAt(lv, 2, 1)).toBe('b');
  expect(addToPatch(lv, 2, 1, 'a')).toBe(lv);
  expect(addToPatch(lv, 4, 3, null).patches![3]).toBe('a...c'); // a new patch takes the first unused letter
  expect(levelErrors(lv)).toEqual([]);
});

test('taking a cell out: pieces of one cell go, longer pieces become patches of their own', () => {
  let lv = draw(field(1, 5), [[0, 0], [0, 1], [0, 2]]);
  expect(removeFromPatch(lv, 0, 1).patches).toBeUndefined();
  lv = draw(field(1, 5), [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]]);
  const p = removeFromPatch(lv, 0, 2).patches!;
  expect(p[0]).toBe(p[1]);
  expect(p[3]).toBe(p[4]);
  expect(p[0]).not.toBe(p[3]);
  expect(p[2]).toBe('.');
});

test('a gap drawn on a patch cell takes it out of the patch', () => {
  const lv = draw(field(1, 4), [[0, 0], [0, 1], [0, 2]]);
  expect(paint(lv, 'gap', 0, 2, true).patches).toEqual(['a', 'a', '.', '.']);
  expect(paint(lv, 'gap', 0, 1, true).patches).toBeUndefined();
});

test('patches keep their cells through trim and untrim, also moved by an odd number of columns', () => {
  const work = draw(field(9, 7), [[3, 2], [4, 2], [4, 3], [5, 3]]);
  const gaps = { ...work, rows: work.rows.map((r, y) => [...r].map((c, x) => (x >= 3 && x <= 5 && y >= 2 && y <= 3 ? c : '.')).join('')), marks: work.marks.map((r, y) => [...r].map((c, x) => (x >= 3 && x <= 5 && y >= 2 && y <= 3 ? c : '.')).join('')) };
  const { lv, at } = trim(gaps);
  expect(at.mx & 1).toBe(1);
  expect(levelErrors(lv)).toEqual([]);
  expect(lv.patches!.join('').replace(/\./g, '')).toBe('aaaa');
  const back = untrim(lv, at, gaps.w, gaps.h);
  expect(sameLevel(back, gaps)).toBe(true);
});

test('a changed patch is a changed level', () => {
  const lv = field(2, 2);
  expect(sameLevel(lv, draw(lv, [[0, 0], [0, 1]]))).toBe(false);
  expect(sameLevel(lv, { ...lv, patches: ['..', '..'] })).toBe(true);
});

test('a generated level comes into the editor with its patches (the generator rated it with them)', () => {
  const g = { w: 4, h: 3, rows: ['ehhe', 'eeee', 'eehe'], marks: ['nnnn', 'nnnn', 'nnnn'], lines: [], patches: ['.aa.', '..a.', '....'], tier: 1, stars: [0, 0] };
  const at = { mx: 2, my: 3 };
  const lv = filled(g, at);
  expect(lv).toEqual(untrim({ w: 4, h: 3, rows: g.rows, marks: g.marks, lines: [], patches: g.patches }, at));
  expect(lv.patches?.join('')).toContain('a');
  // and one without patches stays without
  expect(filled({ ...g, patches: undefined }, at).patches).toBeUndefined();
});


test('an editor level carries its tiling: blank, the history key, trim and untrim', () => {
  const b = blank(5, 3, 'blocks');
  expect(b.tiling).toBe('blocks');
  expect(b.blocks).toEqual(['.....', '.....', '.....']);
  expect(blank(5, 3).tiling).toBeUndefined();
  const hex: EdLevel = { w: 2, h: 1, rows: ['ee'], marks: ['nn'], lines: [] };
  expect(sameLevel(hex, { ...hex })).toBe(true);
  expect(sameLevel(hex, { ...hex, tiling: 'oct' })).toBe(false);
  const lv: EdLevel = { w: 3, h: 2, tiling: 'blocks', rows: ['eeh', 'eeh'], marks: ['n..', '...'], lines: [], blocks: ['aa.', 'aa.'] };
  const back = trim(untrim(lv, { mx: 4, my: 3 })).lv;
  expect(back.tiling).toBe('blocks');
  expect(back.blocks).toEqual(['aa.', 'aa.']);
  expect(back.rows).toEqual(lv.rows);
});

const octComb: EdLevel = { w: 5, h: 3, tiling: 'oct', rows: ['e.h.e', '.E.e.', 'h.e.e'], marks: ['n...n', '.n.n.', '..n.n'], lines: [] };

test('a workspace per tiling: octagons keep their parity, blocks their blocks', () => {
  expect(workspace()).toEqual({ w: WORK_W, h: WORK_H });
  const ws = workspace('oct');
  expect(ws.w % 2 && ws.h % 2).toBe(1);
  expect(ws.w).toBe(59);
  for (const at of [{ mx: 4, my: 6 }, { mx: 7, my: 3 }, { mx: 2, my: 9 }]) {
    const work = untrim(octComb, at);
    expect(work.w).toBe(ws.w);
    // every cell on the lattice (even/even or odd/odd)
    for (let y = 0; y < work.h; y++) for (let x = 0; x < work.w; x++) if (work.rows[y][x] !== '.') expect((x + y) % 2, `${x},${y}`).toBe(0);
    expect(trim(work).lv.rows).toEqual(octComb.rows);
  }
  const blocks: EdLevel = { w: 3, h: 2, tiling: 'blocks', rows: ['eeh', 'eeh'], marks: ['n..', '...'], lines: [], blocks: ['aa.', 'aa.'] };
  for (const at of [{ mx: 3, my: 5 }, { mx: 8, my: 2 }]) expect(trim(untrim(blocks, at)).lv).toEqual(blocks);
  expect(cellCount(blocks)).toBe(3);
});

test('octagon combs stay within 29 columns; the frame around them is on the lattice', () => {
  const work = toWork(octComb);
  const row = work.rows.findIndex((r) => r.includes('e'));
  const x0 = work.rows[row].indexOf('e');
  expect(canPlace(work, x0 + 28, row)).toBe(true);
  expect(canPlace(work, x0 + 30, row)).toBe(false);
  for (const [x, y] of frameAround(work)) expect((x + y) % 2, `${x},${y}`).toBe(0);
  for (const [x, y] of frameAround(blank(59, 35, 'oct'))) expect((x + y) % 2, `${x},${y}`).toBe(0);
});

test('line clues on octagons: rows and columns from octagons, diagonals from squares too; a tap turns through them', () => {
  // octagons at even/even, squares at odd/odd; comb placed with room around it
  const lv: EdLevel = { w: 9, h: 7, tiling: 'oct', rows: ['.........', '.........', '..e.e.e..', '...e.e...', '..e.e.e..', '.........', '.........'], marks: Array(7).fill('.........'), lines: [] };
  const slots = lineSlots(lv);
  const has = (x: number, y: number, dir: string) => slots.some((s) => s.x === x && s.y === y && s.dir === dir);
  expect(has(2, 2, 'e')).toBe(true);
  expect(has(2, 2, 's')).toBe(true);
  expect(has(2, 2, 'se')).toBe(true);
  // a square never counts along a row or column
  for (const s of slots) if (s.x % 2) expect(['se', 'sw']).toContain(s.dir);
  const spot = lineSpots(lv).find((s) => s.cells.length > 1)!;
  let cur = tapSpot(lv, 'line', spot);
  const seen = [cur.lines[0][2]];
  for (let i = 1; i < spot.cells.length; i++) { cur = tapSpot(cur, 'line', spot); seen.push(cur.lines[0][2]); }
  expect(seen).toEqual(spot.dirs);
  expect(tapSpot(cur, 'line', spot).lines).toEqual([]);
});

test('line clues on blocks: one per column a block covers, along rows from its left side', () => {
  const lv: EdLevel = { w: 6, h: 5, tiling: 'blocks', rows: ['......', '.ee...', '.eee..', '......', '......'], marks: Array(5).fill('......'), lines: [], blocks: ['......', '.aa...', '.aa...', '......', '......'] };
  const slots = lineSlots(lv);
  const has = (x: number, y: number, dir: string) => slots.some((s) => s.x === x && s.y === y && s.dir === dir);
  expect(has(1, 1, 's') && has(2, 1, 's')).toBe(true);
  expect(has(1, 1, 'e') && has(1, 2, 'e')).toBe(true);
  expect(has(1, 2, 's')).toBe(false); // inside the block
  expect(has(3, 2, 's')).toBe(true);
  expect(has(3, 2, 'e')).toBe(false); // the block lies before it
  for (const s of slots) expect(['s', 'e']).toContain(s.dir);
});

const grid: EdLevel = { w: 4, h: 3, tiling: 'blocks', rows: ['eeeh', 'eEeh', 'hhhh'], marks: ['nnn.', 'nnn.', '....'], lines: [], blocks: ['....', '....', '....'] };

test('joining a rectangle of units makes one block: the top-left unit\'s state and clue, on its anchor only', () => {
  const lv = joinBlock(grid, 1, 1, 0, 0)!;
  expect(lv.blocks!.slice(0, 2).map((r) => r.slice(0, 2))).toEqual([lv.blocks![0][0].repeat(2), lv.blocks![0][0].repeat(2)]);
  expect(lv.blocks![0][0]).not.toBe('.');
  expect(lv.rows.map((r) => r.slice(0, 2))).toEqual(['ee', 'ee', 'hh']);
  expect(lv.marks.map((r) => r.slice(0, 2))).toEqual(['n.', '..', '..']);
  expect(cellCount(lv)).toBe(12 - 3);
  expect(levelErrors(lv)).toEqual([]);
  expect(joinBlock(grid, 0, 0, 3, 0)).toBeNull(); // 4 × 1: no such block
  expect(joinBlock(grid, 0, 0, 0, 0)).toBeNull();
  // a block reaching out of the rectangle
  expect(joinBlock(lv, 1, 0, 2, 0)).toBeNull();
  // over a gap
  expect(joinBlock({ ...grid, rows: ['.eeh', 'eEeh', 'hhhh'], marks: ['.nn.', 'nnn.', '....'] }, 0, 0, 1, 0)).toBeNull();
});

test('splitting a block gives back single cells; painting a block paints all of it', () => {
  const lv = joinBlock(grid, 0, 0, 1, 1)!;
  const back = splitBlock(lv, 1, 1);
  expect(back.blocks).toEqual(['....', '....', '....']);
  expect(back.rows).toEqual(['eeeh', 'eeeh', 'hhhh']);
  expect(back.marks.map((r) => r.slice(0, 2))).toEqual(['nn', 'nn', '..']);
  const honey = paint(lv, 'honey', 1, 1, true);
  expect(honey.rows.map((r) => r.slice(0, 2))).toEqual(['hh', 'hh', 'hh']);
  expect(honey.marks.map((r) => r.slice(0, 2))).toEqual(['..', '..', '..']);
  const gone = paint(lv, 'gap', 1, 0, true);
  expect(gone.rows.map((r) => r.slice(0, 2))).toEqual(['..', '..', 'hh']);
  expect(gone.blocks!.map((r) => r.slice(0, 2))).toEqual(['..', '..', '..']);
});

test('patches on blocks: a block joins as a whole; touching blocks are one patch', () => {
  const lv = joinBlock(grid, 0, 0, 1, 1)!;
  const one = addToPatch(lv, 1, 1, null);
  expect(one.patches!.slice(0, 2).map((r) => r.slice(0, 2)).join('')).toMatch(/^(\w)\1\1\1$/);
  const two = addToPatch(one, 2, 0, patchAt(one, 0, 0));
  expect(tidy(two).patches![0][2]).toBe(patchAt(one, 0, 0));
  expect(removeFromPatch(two, 0, 1).patches?.[0]?.[2] ?? '.').toBe('.'); // one cell left: no patch
});

test('a block\'s patch is written as the game reads it: on its top-left unit; a level read so is kept', () => {
  const row = { w: 5, h: 2, tiling: 'blocks' as const, rows: ['eeeee', 'eeeee'], marks: ['nnnnn', 'nnnnn'], lines: [], blocks: ['.....', '.....'] };
  let work = toWork(row);
  const cells = trim(work).at;
  const at = (x: number, y: number): [number, number] => [x + cells.mx, y + cells.my];
  work = joinBlock(work, ...at(0, 0), ...at(1, 1))!;
  work = joinBlock(work, ...at(2, 0), ...at(3, 1))!;
  work = addToPatch(work, ...at(0, 0), null);
  work = addToPatch(work, ...at(2, 1), patchAt(work, ...at(0, 0)));
  const lv = trim(work).lv;
  expect(lv.patches).toEqual(['p.p..'.replace(/p/g, lv.patches![0][0]), '.....']);
  expect(levelErrors(lv)).toEqual([]);
  // read back: the patch is still there, on all units while editing
  const again = toWork(lv);
  expect(trim(again).lv.patches).toEqual(lv.patches);
  expect(patchAt(again, ...at(1, 1))).toBe(lv.patches![0][0]);
});

test('octagon combs are cut to odd sizes', () => {
  const ws = workspace('oct');
  const work = blank(ws.w, ws.h, 'oct');
  const rows = work.rows.map((r) => r.split(''));
  for (const [x, y] of [[21, 21], [22, 22], [23, 23]]) rows[y][x] = 'e';
  const lv = trim({ ...work, rows: rows.map((r) => r.join('')), marks: rows.map((r) => r.join('').replace(/e/g, 'n')) }).lv;
  expect([lv.w % 2, lv.h % 2]).toEqual([1, 1]);
  expect(levelErrors(lv)).toEqual([]);
});

test('Erase takes a line clue off its spot, and changes nothing where none is', () => {
  const lv = placeLine({ w: 2, h: 1, rows: ['ee'], marks: ['nn'], lines: [] }, 'line', { x: 0, y: 0, dir: 's' });
  expect(lv.lines).toHaveLength(1);
  const spot = lineSpots(lv).find((s) => s.cells.some((c) => c.x === 0 && c.y === 0 && c.dir === 's'))!, other = lineSpots(lv).find((s) => s.x !== spot.x || s.y !== spot.y)!;
  expect(clearSpot(lv, other)).toBe(lv);
  expect(clearSpot(lv, spot).lines).toEqual([]);
});
