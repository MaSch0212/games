// Web worker: finds a tip, the first tap of the best way to the end (core/tips.js), and whether a position can still be won,
// without freezing the page.
// In: { id, level, state, quick? }   Out: { id, status: 'ok' | 'stuck' | 'unknown', tap? }
// quick: only whether it can still be won, with a small search as it says (after every tap)
import { compile } from '../core/board.js';
import { findTip } from '../core/tips.js';

let key = '', B = null;

onmessage = (e) => {
  const { id, level, state, quick } = e.data, k = JSON.stringify(level);
  if (k !== key) { key = k; B = compile(level); }
  postMessage({ id, ...findTip(B, state, quick) });
};
