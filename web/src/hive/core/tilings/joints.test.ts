import { expect, test } from 'vitest';
import { parse } from '../rules.js';
import { UNIT } from './blocks.js';
import { cornerJoints } from './joints.js';

const blocks = (rows: string[], letters?: string[]) => parse({ tiling: 'blocks', w: rows[0].length, h: rows.length, rows, marks: rows.map((r) => r.replace(/e/g, 'n')), lines: [], ...(letters ? { blocks: letters } : {}) });

test('two cells touching only at a corner get one joint there', () => {
  const j = cornerJoints(blocks(['e.', '.e']));
  expect(j).toHaveLength(1);
  expect(j[0].x).toBeCloseTo(0.5 * UNIT);
  expect(j[0].y).toBeCloseTo(0.5 * UNIT);
});

test('four cells round one point: one joint, not four', () => {
  expect(cornerJoints(blocks(['ee', 'ee']))).toHaveLength(1);
});

test('no joint where the cells round a point also share an edge (a block over two of them)', () => {
  expect(cornerJoints(blocks(['ee', 'ee'], ['aa', '..']))).toHaveLength(0);
  expect(cornerJoints(blocks(['ee.', 'eee'], ['aa.', '...']))).toHaveLength(1); // the block and (2, 1) meet at a corner
});

test('hexagons and octagons have none', () => {
  expect(cornerJoints(parse({ w: 2, h: 2, rows: ['ee', 'ee'], marks: ['nn', 'nn'], lines: [] }))).toEqual([]);
  expect(cornerJoints(parse({ tiling: 'oct', w: 3, h: 3, rows: ['e.e', '.e.', 'e.e'], marks: ['n.n', '.n.', 'n.n'], lines: [] }))).toEqual([]);
});

test('a joint knows the cells below it (left, right; -1 a gap), where its side may show', () => {
  expect(cornerJoints(blocks(['e.', '.e']))[0].below).toEqual([-1, 1]);
  expect(cornerJoints(blocks(['ee', 'ee']))[0].below).toEqual([2, 3]);
});
