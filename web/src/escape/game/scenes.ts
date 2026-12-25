// The help's scenes: small levels and the moves that are shown on them, played with the game's own rules and renderer
// (HelpScene.tsx). scenes.test.ts plays each to its end.
import type { Layout, Move } from '../core/types';

/**
 * A move as it reads best here: the block's letter, where its corner goes, and the way out. 'no': the block goes there and
 * is pushed that way, but it cannot go on (a red cross), so the finger takes it back to where it was.
 */
type Step = [string, number, number, ('up' | 'right' | 'down' | 'left')?, 'no'?];
export type Scene = Layout & { steps: Step[] };
const DIRS = ['up', 'right', 'down', 'left'];

const scene = (rows: string[], blocks: string[], kinds: string[], steps: Step[], exits: string[] = []): Scene => ({ rows, blocks, kinds, exits, steps });

export const SCENES: Record<string, Scene> = {
  drag: scene(['#######', '#.....#', '#.##..#', '#.....1', '#######'], ['.......', '.AA....', '.......', '.......', '.......'], ['A1'], [['A', 4, 3, 'right']]),
  color: scene(['#######', '1.....2', '#.....#', '#######'], ['.......', '...AA..', '.BB....', '.......'], ['A1', 'B2'], [['A', 4, 1, 'right', 'no'], ['A', 1, 1, 'left'], ['B', 4, 1, 'right']]),
  wide: scene(['#######', '#.....#', '#.....#', '#.....#', '#1##11#'], ['.......', '.AA....', '.AA....', '.......', '.......'], ['A1'], [['A', 1, 2, 'down', 'no'], ['A', 4, 2, 'down']]),
  room: scene(['#######', '#.....#', '1.....#', '#.....2', '#######'], ['.......', '.......', '.BBAA..', '.......', '.......'], ['A1', 'B2'], [['A', 3, 2, 'left', 'no'], ['B', 4, 3, 'right'], ['A', 1, 2, 'left']]),
  moves: scene(['#######', '1.....#', '#####.#', '#.....#', '#######'], ['.......', '.......', '.......', '.A.....', '.......'], ['A1'], [['A', 1, 1, 'left']]),

  stone: scene(['#######', '#.....#', '1.....#', '#######'], ['.......', '.......', '.SSAA..', '.......'], ['S0', 'A1'], [['A', 3, 2, 'left', 'no'], ['S', 1, 1], ['A', 1, 2, 'left']]),
  arrow: scene(['#######', '#.....#', '#.....1', '#.....#', '###2###'], ['.......', '...B...', '.AAB...', '.......', '.......'], ['A1h', 'B2v'], [['A', 1, 2, 'up', 'no'], ['B', 3, 2, 'down'], ['A', 4, 2, 'right']]),
  ice: scene(['#######', '1.....2', '#.....#', '#######'], ['.......', '...BB..', '.AA....', '.......'], ['A1', 'B2i1'], [['B', 3, 1, 'right', 'no'], ['A', 1, 1, 'left'], ['B', 4, 1, 'right']]),
  layer: scene(['#######', '#.....#', '1.....2', '#.....#', '#######'], ['.......', '.......', '..AA...', '.......', '.......'], ['A12'], [['A', 1, 2, 'left'], ['A', 4, 2, 'right']]),
  crate: scene(['#######', '1.....#', '#.....2', '#######'], ['.......', '..AAC..', '.BB.C..', '.......'], ['A1', 'B2', 'C0c1'], [['C', 4, 1, 'right', 'no'], ['A', 1, 1, 'left'], ['B', 4, 2, 'right']]),
  lock: scene(['#######', '1.....2', '#.....#', '#######'], ['.......', '...BB..', '.AA....', '.......'], ['A1k', 'B2l'], [['B', 3, 1, 'right', 'no'], ['A', 1, 1, 'left'], ['B', 4, 1, 'right']]),
  shutter: scene(['#######', 'A.....2', '#.....#', '#######'], ['.......', '.AA....', '...BB..', '.......'], ['A1', 'B2'], [['A', 1, 1, 'left', 'no'], ['B', 4, 1, 'right'], ['A', 1, 1, 'left']], ['A1c']),
  frost: scene(['#######', '1.....A', '#.....#', '#######'], ['.......', '...BB..', '.AA....', '.......'], ['A1', 'B2'], [['B', 4, 1, 'right', 'no'], ['A', 1, 1, 'left'], ['B', 4, 1, 'right']], ['A2i1']),
  mat: scene(['#######', '#.....#', '1.bbb.#', '###2###'], ['.......', '.......', '...B.A.', '.......'], ['A1', 'B2'], [['A', 5, 2, 'left', 'no'], ['A', 1, 2, 'left'], ['B', 3, 2, 'down']]),
  latch: scene(['#######', '1.....A', '#.....A', '#######'], ['.......', '...BB..', '.AA....', '.......'], ['A1k', 'B2'], [['B', 4, 1, 'right', 'no'], ['A', 1, 1, 'left'], ['B', 4, 1, 'right']], ['A2l']),
  change: scene(['#######', 'A.....#', '#.....#', '#######'], ['.......', '.AA....', '.BB....', '.......'], ['A1', 'B2'], [['A', 1, 1, 'left'], ['B', 1, 1, 'left']], ['A12']),
  paint: scene(['#######', '#.....#', '#..u..2', '#######'], ['.......', '.A.....', '.......', '.......'], ['A1'], [['A', 3, 2], ['A', 5, 2, 'right']]),
  count: scene(['#######', 'A.....1', '#.....#', '#######'], ['.......', '.AA....', '.BB....', '.......'], ['A1', 'B1'], [['A', 1, 1, 'left'], ['B', 1, 1, 'left', 'no'], ['B', 4, 1, 'right']], ['A1x1']),
  fuse: scene(['#######', '1.....2', '#.....#', '#######'], ['.......', '.BBAA..', '.......', '.......'], ['A1f2', 'B2'], [['B', 1, 2], ['A', 1, 1, 'left'], ['B', 4, 1, 'right']]),
};

/** What the scene shows: its moves, and what is tried in vain (`no`). Blocks are numbered as `kinds` has them. */
export const stepsOf = (s: Scene): { move: Move; no: boolean }[] => s.steps.map(([letter, x, y, out, no]) => {
  const b = s.kinds.findIndex((k) => k[0] === letter), p = y * s.rows[0]!.length + x;
  return { move: out ? [b, p, DIRS.indexOf(out)] : [b, p], no: !!no };
});
/** The scene's moves alone. */
export const movesOf = (s: Scene): Move[] => stepsOf(s).filter((k) => !k.no).map((k) => k.move);
