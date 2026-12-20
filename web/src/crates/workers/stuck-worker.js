// Web worker: decides whether a game state can still be solved, without freezing the page.
// Messages in:  { type: 'init', lvl, rows }  |  { type: 'check', lvl, id, key, state }
// Messages out: { lvl, id, key, result: 'ok' | 'stuck' | 'unknown', ms } (ms: time spent searching since the last
// message, abandoned searches included, for the ?stats overlay)
import { parseLevel } from '../core/engine.js';
import { searchGen } from '../core/solver.js';

let L = null, lvl = 0, latest = 0, spent = 0;

onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'init') { L = parseLevel(m.rows); lvl = m.lvl; latest = 0; return; }
  if (!L || m.lvl !== lvl) return;
  latest = m.id;
  const g = searchGen(L, m.state, { mode: 'any', maxStates: 1500000, chunk: 2000 });
  let r;
  let a = performance.now();
  while (!(r = g.next()).done) {
    spent += performance.now() - a;
    await new Promise((res) => setTimeout(res, 0)); // let newer requests arrive
    if (latest !== m.id) return;                    // superseded by a newer move
    a = performance.now();
  }
  spent += performance.now() - a;
  const v = r.value;
  postMessage({ lvl, id: m.id, key: m.key, result: v.solvable ? 'ok' : v.exhausted ? 'stuck' : 'unknown', ms: spent });
  spent = 0;
};
