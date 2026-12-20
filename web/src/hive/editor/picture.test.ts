import { expect, test } from 'vitest';
import { combShapes } from './picture';

test('a comb picture draws each level in its own cells: hexagons, octagons and squares, blocks', () => {
  const hex = combShapes({ w: 2, h: 1, rows: ['eH'], marks: ['n.'], lines: [] });
  expect(hex.map((s) => s.points.length)).toEqual([6, 6]);
  expect(hex[1].fill).toBe('honey');
  const oct = combShapes({ w: 3, h: 3, tiling: 'oct', rows: ['e.e', '.h.', 'e.E'], marks: ['n.n', '...', 'n.n'], lines: [] });
  expect(oct.map((s) => s.points.length).sort()).toEqual([4, 8, 8, 8, 8]);
  const blocks = combShapes({ w: 3, h: 2, tiling: 'blocks', rows: ['eeh', 'eeh'], marks: ['n..', '...'], lines: [], blocks: ['aa.', 'aa.'] });
  expect(blocks.length).toBe(3);
  expect(blocks.map((s) => s.points.length)).toEqual([4, 4, 4]);
});
