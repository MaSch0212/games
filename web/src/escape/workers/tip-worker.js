// Web worker: finds a tip, the next move of a shortest way to the end (core/tips.js), and whether a position can still be
// won, without freezing the page.
// In: { id, level: { rows, blocks, kinds, exits }, state, quick? }   Out: { id, status: 'ok' | 'stuck' | 'unknown', move? }
// quick: only whether it can still be won, with a small search (after every move)
import { compile } from '../core/board.js';
import { findTip } from '../core/tips.js';

let key = '', B = null;

onmessage = (e) => {
  const { id, level, state, quick } = e.data, k = JSON.stringify([level.rows, level.blocks, level.kinds, level.exits]);
  if (k !== key) { key = k; B = compile(level); }
  postMessage({ id, ...findTip(B, state, quick ? { maxStates: 400000, ms: 3000 } : undefined) });
};
