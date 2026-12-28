// The solver: the order of taps that keeps the belt emptiest. A level's par comes from it.
//
// A search asks one thing: can everything be opened with no more than `limit` on the belt? It goes tap by tap and keeps
// the states with the emptiest belts when there are too many (a beam). A way found is tried again with less, until none is found. When no
// state was ever left out, that is proof; else the par is the best the solver knows.
import { apply, isWon, load, start, taps as tapsOf } from './play.js';

const keyOf = (a) => String.fromCharCode.apply(null, a);

/** @returns {{ taps: number[], peak: number } | { cut: boolean }} */
function search(B, S0, limit, beam, until) {
  let layer = [{ S: S0, from: null, tap: -1 }], cut = false;
  while (layer.length) {
    const next = new Map();
    for (const node of layer) {
      for (const b of tapsOf(B, node.S)) {
        const S = apply(B, node.S, b), now = load(B, S);
        if (now > limit) continue;
        const k = keyOf(S.a), known = next.get(k);
        if (known && known.S.peak <= S.peak) continue;
        const n = { S, from: node, tap: b, now };
        if (isWon(B, S)) { const taps = []; for (let x = n; x.from; x = x.from) taps.push(x.tap); return { taps: taps.reverse(), peak: S.peak }; }
        next.set(k, n);
      }
      if (Date.now() > until) return { cut: true };
    }
    layer = [...next.values()];
    if (layer.length > beam) { cut = true; layer.sort((p, q) => p.now - q.now); layer.length = beam; }
  }
  return { cut };
}

/**
 * The best way from S to the end: 'solved' with its taps and its peak (threes; `exact`: proven the lowest), 'stuck' (proven: there is
 * none within `limit`) or 'unknown'.
 * @param {import('./types').Board} B @param {import('./types').State} [S]
 * @param {{ beam?: number, limit?: number, ms?: number, good?: number }} [opts] good: a peak that is good enough to stop at
 * @returns {import('./types').Solved}
 */
export function solve(B, S = start(B), { beam = 400, limit = B.room, ms = 60000, good = 0 } = {}) {
  if (load(B, S) > limit) return { status: 'stuck' };
  if (isWon(B, S)) return { status: 'solved', taps: [], peak: S.peak, exact: true };
  const until = Date.now() + ms;
  let best = null;
  for (let k = limit; ;) {
    const r = search(B, S, k, beam, until);
    if (!('taps' in r)) return best ? { status: 'solved', ...best, exact: !r.cut } : { status: r.cut ? 'unknown' : 'stuck' };
    best = r;
    // (what lay on the belt before S does not get less)
    if (r.peak <= Math.max(good, S.peak)) return { status: 'solved', ...best, exact: r.peak <= S.peak };
    k = r.peak - 1;
  }
}
