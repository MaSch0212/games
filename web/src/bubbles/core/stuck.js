// Bubbles: can the level still be won with the shots left? Only answered when it can be proved: with few shots left
// (MAX_LEFT) every shot, swap and draw is tried (the colours come from the seeded draw, so the search is exact). A win
// is a cleared board worth at least one star. Plain JS (the game runs it in a web worker, stuck-worker.js).
import { finalScore, landings, place, starsFor, stateKey, swapped } from './engine.js';

/** The most shots left at which the search runs; above it the answer is 'unknown'. */
export const MAX_LEFT = 3;

/**
 * 'won': some shots still win; 'lost': none do (proved); 'unknown': too many shots left, or `deadline` (a Date.now()
 * time) passed before the search was through.
 */
export function canStillWin(L, st, { deadline = Infinity } = {}) {
  const left = (L.def.shots ?? Infinity) - st.shots;
  if (st.left === 0 || left <= 0) return st.left === 0 && starsFor(L.def, finalScore(L, st)) >= 1 ? 'won' : 'lost';
  if (left > MAX_LEFT) return 'unknown';
  let timedOut = false;
  const seen = new Set();
  const search = (s, k) => { // k: shots still to make
    if (Date.now() > deadline) { timedOut = true; return false; }
    const key = stateKey(s) + ':' + k;
    if (seen.has(key)) return false;
    seen.add(key);
    const land = landings(L, s);
    const variants = s.cur === s.next ? [s] : [s, swapped(s)];
    for (const v of variants) for (const cell of land.keys()) {
      const n = place(L, v, cell).state;
      if (n.left === 0) { if (starsFor(L.def, finalScore(L, n)) >= 1) return true; continue; }
      if (k > 1 && search(n, k - 1)) return true;
      if (timedOut) return false;
    }
    return false;
  };
  const found = search(st, left);
  return found ? 'won' : timedOut ? 'unknown' : 'lost';
}
