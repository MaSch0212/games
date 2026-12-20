import { expect, test } from 'vitest';
import { levelErrors, parse, serialize } from '../rules.js';

// a 2 × 2 block (a), a 2 × 1 block (b), 1 × 1 cells, and a gap at (2, 2), diagonal to the 2 × 2 block's corner
const level = {
  tiling: 'blocks', w: 6, h: 4,
  rows: ['eeeeee', 'eeeeee', 'ee.eee', 'eeeeee'],
  marks: ['n.nn.n', '..nnnn', 'nn.nnn', 'nnnnnn'],
  blocks: ['aa.bb.', 'aa....', '......', '......'],
  lines: [] as [number, number, string, string][],
};

test('a block is one cell over all its units, anchored at its top-left unit', () => {
  const b = parse(level);
  expect(b.geo.id).toBe('blocks');
  expect(b.n).toBe(19);
  expect(b.pos[0]).toEqual([0, 0]);
  expect([b.idx[0], b.idx[1], b.idx[6], b.idx[7]]).toEqual([0, 0, 0, 0]);
  expect(b.idx[3]).toBe(b.idx[4]);
});

test('a 2x2 block has up to 12 neighbours and counts once in each row it covers', () => {
  const l = { tiling: 'blocks', w: 4, h: 4, rows: ['eeee', 'eeee', 'eeee', 'eeee'], marks: ['nnnn', 'nn.n', 'n..n', 'nnnn'], blocks: ['....', '.aa.', '.aa.', '....'], lines: [] };
  const b = parse(l);
  const blk = b.idx[1 * 4 + 1];
  expect(b.rings[blk]).toHaveLength(12);
  expect(new Set(b.rings[blk]).size).toBe(12);
  expect(b.rings[blk][0]).toBe(b.idx[1]); // clockwise from the unit above its top-left unit
  expect(b.geo.lineCells(b, b.idx[4], 'e', [0, 1])).toEqual([b.idx[4], blk, b.idx[7]]);
  expect(b.geo.lineCells(b, b.idx[8], 'e', [0, 2])).toEqual([b.idx[8], blk, b.idx[11]]);
  expect(b.geo.lineCells(b, b.idx[2], 's', [2, 0])).toEqual([b.idx[2], blk, b.idx[14]]);
  expect(b.geo.lineDirs).toEqual(['s', 'e']);
  // a 1x1 corner cell: the block once, runs of gaps and the wrap collapsed into one -1
  expect(b.rings[b.idx[0]]).toEqual([-1, b.idx[1], blk, b.idx[4]]);
});

test("a gap at a corner breaks a block's run", () => {
  const b = parse(level);
  const at = (x: number, y: number) => b.idx[y * 6 + x];
  expect(b.rings[0]).toEqual([-1, at(2, 0), at(2, 1), -1, at(1, 2), at(0, 2)]);
});

test('radius: two steps over units, gaps count as positions', () => {
  const b = parse(level);
  const at = (x: number, y: number) => b.idx[y * 6 + x];
  expect(b.radius[0]).toContain(at(3, 3));
  expect(b.radius[0]).not.toContain(at(4, 3));
  expect(b.radius[at(5, 3)]).toContain(at(3, 1));
});

test('serialize keeps tiling and blocks', () => {
  const out = serialize(parse(level));
  expect(out).toMatchObject({ tiling: 'blocks', blocks: level.blocks, rows: level.rows, marks: level.marks });
  expect(serialize(parse({ w: 2, h: 1, rows: ['ee'], marks: ['nn'], lines: [] }))).not.toHaveProperty('tiling');
});

test('levelErrors: blocks must be rectangles of the allowed sizes, alike in all units, marked at the top-left', () => {
  expect(levelErrors(level)).toEqual([]);
  expect(levelErrors({ ...level, blocks: ['aa.bb.', 'a.....', '......', '......'], marks: ['n.nn.n', '.nnnnn', 'nn.nnn', 'nnnnnn'] })).toContain('block');
  expect(levelErrors({ ...level, blocks: ['aaaa..', 'aaaa..', '......', '......'], marks: ['n...nn', '....nn', 'nn.nnn', 'nnnnnn'] })).toContain('block');
  expect(levelErrors({ ...level, rows: ['heeeee', 'eeeeee', 'ee.eee', 'eeeeee'] })).toContain('block');
  expect(levelErrors({ ...level, marks: ['nnnn.n', '..nnnn', 'nn.nnn', 'nnnnnn'] })).toContain('mark');
  expect(levelErrors({ ...level, blocks: ['aa.bb.', 'aa....', '..c...', '......'] })).toContain('block');
});

test('levelErrors: lines run s or e from an edge with nothing behind it', () => {
  expect(levelErrors({ ...level, lines: [[1, 0, 's', '']] })).toEqual([]);
  expect(levelErrors({ ...level, lines: [[1, 1, 's', '']] })).toContain('lineEdge');
  expect(levelErrors({ ...level, lines: [[0, 0, 'se', '']] })).toContain('lineEdge');
  expect(levelErrors({ ...level, lines: [[2, 3, 's', '']] })).toEqual([]); // the gap above it
});
