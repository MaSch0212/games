// Blocks count their neighbours by corner too; where two cells touch only at a corner, the board draws a small wax joint
// there so that touch is seen (the look picked in the prototype). Other tilings need none: their cells share edges.
import { UNIT } from './blocks.js';

/** The points (board units) where two cells of a blocks board touch only at a corner, one per point: { x, y, cells, below } (below: the cells under it, left and right, -1 a gap). */
export function cornerJoints(board) {
  if (board.geo.id !== 'blocks') return [];
  const { w, h, idx } = board, out = [];
  // a grid point between four units: top-left, top-right, bottom-left, bottom-right
  for (let j = 1; j < h; j++) for (let i = 1; i < w; i++) {
    const [a, b, c, d] = [idx[(j - 1) * w + i - 1], idx[(j - 1) * w + i], idx[j * w + i - 1], idx[j * w + i]];
    // a diagonal pair touches only here when neither other unit belongs to either of them
    const only = (p, q, r, s) => p >= 0 && q >= 0 && p !== q && r !== p && r !== q && s !== p && s !== q;
    if (only(a, d, b, c) || only(b, c, a, d)) out.push({ x: (i - 0.5) * UNIT, y: (j - 0.5) * UNIT, cells: [a, b, c, d].filter((v) => v >= 0), below: [c, d] });
  }
  return out;
}
