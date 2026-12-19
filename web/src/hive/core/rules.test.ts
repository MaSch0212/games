import { expect, test } from 'vitest';
import { APART, TOGETHER, clueHolds, clueValue, isTogether, levelErrors, parse, patchBadge, radiusCells, ringCells, serialize } from './rules.js';

// 4 × 3: column 1 has a hole in the middle row
const small = {
  w: 4, h: 3,
  rows: ['hEhe', 'E.HE', 'heEh'],
  marks: ['.n.q', 'a.rn', '.nn.'],
  lines: [[1, 0, 's', ''], [0, 0, 'se', 'a']],
};

test('parse and serialize round-trip', () => {
  const b = parse(small);
  expect(b.n).toBe(11);
  expect(serialize(b)).toEqual(small);
});

test('a gap next to a cell is -1 in its ring', () => {
  const b = parse(small);
  const c = b.idx[0 * 4 + 1]; // (1, 0), its south neighbour (1, 1) is the hole
  expect(ringCells(b, c)[3]).toBe(-1);
  expect(ringCells(b, c).filter((v) => v >= 0)).toHaveLength(4);
});

test('radiusCells holds the cells within two steps', () => {
  const b = parse({ w: 5, h: 5, rows: Array(5).fill('eeeee'), marks: Array(5).fill('nnnnn'), lines: [] });
  expect(radiusCells(b, b.idx[2 * 5 + 2])).toHaveLength(18);
});

test('isTogether: one run, wrapping only on a ring', () => {
  expect(isTogether([1, 0, 0, 0, 0, 1], true)).toBe(true);
  expect(isTogether([1, 0, 0, 0, 0, 1], false)).toBe(false);
  expect(isTogether([0, 1, 1, 0, 0, 0], false)).toBe(true);
  expect(isTogether([1, 0, 1, 0, 0, 0], true)).toBe(false);
  expect(isTogether([0, 0, 0], false)).toBe(true);
});

test('a line skips gaps: its count and its run', () => {
  const b = parse(small);
  const down = b.lines[0]; // (1, 0) down: (1,0) E, hole, (1,2) e
  expect(down.cells).toHaveLength(2);
  const col = { w: 1, h: 3, rows: ['h', '.', 'h'], marks: ['r', '.', 'r'], lines: [[0, 0, 's', 'c']] };
  const cb = parse(col);
  const clue = { kind: 'line', line: cb.lines[0] };
  expect(clueValue(cb, clue)).toBe(2);
  expect(clueHolds(cb, clue)).toBe(true); // the hole does not break the run
});

test('a gap on the ring breaks a run', () => {
  // (1, 1) empty with honey at north (1,0) and south (1,2) only, and gaps elsewhere
  const b = parse({ w: 3, h: 3, rows: ['.h.', '.E.', '.h.'], marks: ['.r.', '.c.', '.r.'], lines: [] });
  const clue = { kind: 'cell', cell: b.idx[4] };
  expect(clueValue(b, clue)).toBe(2);
  expect(clueHolds(b, clue)).toBe(false);
  const b2 = parse({ w: 3, h: 3, rows: ['hhh', 'hEh', 'hhh'], marks: ['rrr', 'rcr', 'rrr'], lines: [] });
  // (1,1) in an odd column: all six around it are honey, together
  expect(clueHolds(b2, { kind: 'cell', cell: b2.idx[4] })).toBe(true);
});

test('honey cells count within two steps; marks code', () => {
  const b = parse(small);
  const h = b.idx[1 * 4 + 2]; // (2,1) H with r
  expect(clueValue(b, { kind: 'cell', cell: h })).toBe(radiusCells(b, h).filter((c) => b.honey[c]).length);
  expect([TOGETHER, APART]).toEqual([2, 3]);
});

test('levelErrors', () => {
  expect(levelErrors(small)).toEqual([]);
  expect(levelErrors({ ...small, w: 34, rows: small.rows.map((r) => r + '.'.repeat(30)), marks: small.marks.map((r) => r + '.'.repeat(30)) })).toContain('size');
  expect(levelErrors({ ...small, marks: ['.n.q', '..rn', '.nn.'] })).toContain('mark'); // empty (0,1) without a clue
  expect(levelErrors({ ...small, lines: [[0, 1, 's', '']] })).toContain('lineEdge'); // above (0,1) is a cell
  expect(levelErrors({ ...small, lines: [[1, 2, 's', '']] })).not.toContain('lineEdge');
  expect(levelErrors({ w: 2, h: 1, rows: ['Eh'], marks: ['ar'], lines: [] })).toContain('apartSmall');
});

test('patches parse and serialize back; a level without them keeps no key', () => {
  const lv = { w: 4, h: 2, rows: ['eehe', 'ehee'], marks: ['nn.n', 'n.nn'], lines: [], patches: ['.aa.', '.aa.'] };
  const b = parse(lv);
  expect(b.patches).toEqual([{ id: 'a', cells: [1, 2, 5, 6] }]);
  expect(serialize(b).patches).toEqual(['.aa.', '.aa.']);
  expect('patches' in serialize(parse({ ...lv, patches: undefined }))).toBe(false);
  // the badge sits on the shared edge nearest the patch's middle: here (1,0) and (2,1) meet right in it
  expect(patchBadge(b, b.patches[0])).toEqual([1, 6]);
});

test('a patch is one connected group of two or more comb cells; touching patches are fine', () => {
  const lv = (patches: string[], rows = ['eeee', 'eeee']) => ({ w: 4, h: 2, rows, marks: ['nnnn', 'nnnn'], lines: [], patches });
  expect(levelErrors(lv(['a..a', '....']))).toEqual(['patchShape']);
  expect(levelErrors(lv(['a...', '....']))).toEqual(['patchShape']);
  expect(levelErrors(lv(['aa..', '....'], ['.eee', 'eeee']))).toContain('patchGap');
  expect(levelErrors(lv(['aa.', '....']))).toEqual(['size']);
  expect(levelErrors(lv(['a1..', '....']))).toEqual(['size']);
  expect(levelErrors(lv(['aabb', '....']))).toEqual([]);
});
