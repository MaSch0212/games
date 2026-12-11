// Web worker: finds a tip (the next move that changes something) without freezing the page.
// Message in:  { id, rows, state }      Message out: { id, status: 'ok' | 'stuck' | 'unknown', tip?, ms }
import { parseLevel } from '../core/engine.js';
import { findTip } from '../core/hint.js';

let rows = null, L = null;

onmessage = (e) => {
  const m = e.data;
  if (m.rows.join('\n') !== rows) { rows = m.rows.join('\n'); L = parseLevel(m.rows); }
  const a = performance.now();
  const r = findTip(L, m.state);
  postMessage({ id: m.id, ...r, ms: performance.now() - a });
};
