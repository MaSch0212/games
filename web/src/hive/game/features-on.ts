// What a level shows a player for the first time: its cells (octagons, blocks) and its clues, each with a help card.
import { APART, HIDDEN, RADIUS, TOGETHER, behindOf, type parse } from '../core/rules.js';
import type { HiveLevel } from '../levels';

/**
 * The clue features a board shows, its tiling first when it is not hexagons (help cards are opened for the new ones).
 */
export function featuresOn(board: ReturnType<typeof parse>, def: HiveLevel) {
  const f = new Set<string>();
  for (let c = 0; c < board.n; c++) {
    const m = board.mark[c];
    if (m === RADIUS) f.add('radius');
    if (m === TOGETHER) f.add('together');
    if (m === APART) f.add('apart');
    if (m === HIDDEN) f.add('hidden');
  }
  if (board.lines.length) f.add('line');
  if (board.lines.some((l: { mod: number }) => l.mod === TOGETHER || l.mod === APART)) f.add('lineRun');
  if (def.features?.includes('hole') && board.lines.some((l: { cell: number; dir: string }) => {
    const up = behindOf(board, l);
    // a gap inside the board behind the clue's edge: a hole (the board's edge is not)
    return !!up && board.idx[up[1] * board.w + up[0]] < 0 && board.lines.some((o: { cell: number; dir: string }) => o !== l && o.dir === l.dir);
  })) f.add('hole');
  if (board.patches?.length) f.add('patch');
  const tiling = def.tiling ? [def.tiling] : [];
  return [...tiling, ...['radius', 'line', 'together', 'apart', 'hidden', 'lineRun', 'hole', 'patch'].filter((k) => f.has(k))];
}
