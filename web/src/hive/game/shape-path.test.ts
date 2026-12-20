import { expect, test } from 'vitest';
import { parse } from '../core/rules.js';
import { lowerChain, pickCell, scaled, standPath, upperChain } from './shape-path.js';

const oct = parse({ tiling: 'oct', w: 5, h: 5, rows: ['e.e.e', '.e.e.', 'e.e.e', '.e.e.', 'e.e.e'], marks: ['n.n.n', '.n.n.', 'n.n.n', '.n.n.', 'n.n.n'], lines: [] });
const blocks = parse({ tiling: 'blocks', w: 4, h: 3, rows: ['eeee', 'eeee', 'eeee'], marks: ['nn.n', 'n..n', 'nnnn'], blocks: ['.aa.', '.aa.', '....'], lines: [] });

/** Records the path a canvas would draw: one array of points per subpath. */
function recorder() {
  const paths: number[][][] = [];
  return {
    paths,
    beginPath() {},
    moveTo(x: number, y: number) { paths.push([[x, y]]); },
    lineTo(x: number, y: number) { paths[paths.length - 1].push([x, y]); },
    closePath() {},
  };
}

test('pickCell: the cell whose outline holds the point', () => {
  const at = (x: number, y: number) => oct.idx[y * 5 + x];
  // the square at (1, 1) and the octagon at (2, 0) share the square's upper-right edge, its middle at (1.29, 0.71)
  const mid = [1 + (1 - Math.tan(Math.PI / 8)) / 2, 1 - (1 - Math.tan(Math.PI / 8)) / 2], n = [Math.SQRT1_2, -Math.SQRT1_2];
  expect(pickCell(oct, mid[0] - 0.1 * n[0], mid[1] - 0.1 * n[1])).toBe(at(1, 1));
  expect(pickCell(oct, mid[0] + 0.1 * n[0], mid[1] + 0.1 * n[1])).toBe(at(2, 0));
  expect(pickCell(oct, 0, 0)).toBe(at(0, 0));
  expect(pickCell(oct, -1.5, 0)).toBe(-1);
  // every point inside the 2 x 2 block is the block
  const blk = blocks.idx[1];
  for (const [x, y] of [[0.9, -0.7], [2.5, 2.3], [1.6, 0.8], [2.3, -0.7]]) expect(pickCell(blocks, x, y)).toBe(blk);
  expect(pickCell(blocks, 0, 0)).toBe(blocks.idx[0]);
});

test('standPath: a square adds its two lower edges set down; a block its bottom', () => {
  const sq = oct.geo.outline(oct, oct.idx[6]).points;
  const g = recorder();
  standPath(g, sq, 0, 0, 1, 0.5);
  // the lower chain (right, bottom, left corners) set down, then back up: left, top, right
  expect(g.paths[0]).toHaveLength(6);
  const d = 1 - Math.tan(Math.PI / 8);
  expect(g.paths[0][0][0]).toBeCloseTo(d);
  expect(g.paths[0][0][1]).toBeCloseTo(0.5);
  expect(g.paths[0][1][1]).toBeCloseTo(d + 0.5);
  expect(g.paths[0][3][0]).toBeCloseTo(-d);
  expect(g.paths[0][3][1]).toBeCloseTo(0);
  expect(g.paths[0][4][1]).toBeCloseTo(-d);
  expect(lowerChain(sq)).toHaveLength(3);
  expect(upperChain(sq)).toHaveLength(3);
  const rect = blocks.geo.outline(blocks, blocks.idx[1]).points;
  expect(lowerChain(rect)).toHaveLength(2);
});

test('scaled: hexagons scale about their middle, other cells move their edges in alike', () => {
  const hex = parse({ w: 1, h: 1, rows: ['e'], marks: ['n'], lines: [] });
  const h = scaled(hex.geo.outline(hex, 0), 0.9);
  expect(Math.hypot(h[0][0], h[0][1])).toBeCloseTo(0.9);
  const r = scaled(blocks.geo.outline(blocks, blocks.idx[0]), 0.9);
  const side = 1.6 / 2 - (1 - 0.9) * Math.sqrt(3) / 2;
  expect(r[0][0]).toBeCloseTo(-side);
  expect(r[0][1]).toBeCloseTo(-side);
});
