// Bubbles: can the level still be won with the shots left? Only answered when it can be proved:
//   - at any number of shots left, by a lower bound on the shots still needed (shotsNeeded): the bubbles in the ceiling
//     row never fall, so each must pop, and a plain shot pops groups of one colour only (in a level of fireflies the
//     bound is 1: a firefly with nowhere to fly is freed without a pop). A lock whose key is gone never opens. When anything on the board pops
//     more than one colour at once (blasts, bombs, breakers, rainbows, paint, countdowns that can run out) or a power-up
//     can be had, the bound is 1.
//   - with few shots left (MAX_LEFT) every shot, swap and draw is tried (the colours come from the seeded draw, so the
//     search is exact), cut short where the bound says the shots left are too few.
// A win is a cleared board (or every firefly free) worth at least one star. Plain JS (the game runs it in a web
// worker, stuck-worker.js).
import { BLAST, BOMB, CLEAR, COLORS, COUNT, finalScore, hueOf, isBreaker, isCham, isCount, isKey, isLock, isPaint, isTurn, KEY,
  landings, LOCK, METER, place, starsFor, stateKey, STONE, CLOUD, swapped, WILD } from './engine.js';

/** The most shots left at which the full search runs; above it only the bound can prove a loss. */
export const MAX_LEFT = 4;

/** Whether a power-up can be had from here: one held, or enough bubbles left to fall to fill the meter. */
function powerPossible(L, st) {
  if (!L.powers) return false;
  if ((st.charges ?? 0) > 0) return true;
  let canFall = 0;
  for (let i = L.W; i < L.N; i++) if (st.cells[i] && st.cells[i] !== CLOUD && !isLock(st.cells[i])) canFall++;
  return (st.meter ?? 0) + canFall >= METER;
}

/**
 * A lower bound on the shots it takes to win from `st` (Infinity: it cannot be won, a lock with no key left), within
 * `shots` more shots (countdowns that can run out by then are taken into account).
 */
export function shotsNeeded(L, st, shots = Infinity) {
  if (st.left === 0) return 0;
  const cells = st.cells;
  let wide = powerPossible(L, st); // something can pop more than one colour in one shot
  let keys = 0, locks = 0;
  for (let i = 0; i < L.N && !wide; i++) {
    const v = cells[i];
    if (!v) continue;
    if (v === BLAST || v === BOMB || v === WILD || isBreaker(v) || isTurn(v) || isPaint(v)) wide = true;
    else if (isCount(v) && v - COUNT <= shots) wide = true; // it can turn the bubbles around it to stone in time
  }
  for (let i = 0; i < L.N; i++) {
    const v = cells[i];
    if (isKey(v)) keys |= 1 << (v - KEY);
    else if (isLock(v)) locks |= 1 << (v - LOCK);
  }
  // a lock with no key of its colour left never opens: it can only burn (a fireball)
  if (L.goal !== 'fireflies' && locks & ~keys && !powerPossible(L, st)) return Infinity;
  if (wide) return 1;
  if (L.goal === 'fireflies') return 1;
  // the ceiling row: what is there must pop, one colour per shot (glass and chameleons can be any colour)
  let need = 0;
  for (let c = 0; c < L.W; c++) {
    const v = cells[c];
    if (!v || v === STONE || v === CLOUD || v === CLEAR || isCham(v) || isCount(v)) continue;
    const h = hueOf(v);
    if (h) need |= 1 << h;
  }
  let n = 0;
  for (let c = 1; c <= COLORS; c++) if (need & (1 << c)) n++;
  return Math.max(1, n);
}

/**
 * 'won': some shots still win; 'lost': none do (proved); 'unknown': too many shots left for the search and the bound
 * proves nothing, or `deadline` (a Date.now() time) passed before the search was through.
 */
export function canStillWin(L, st, { deadline = Infinity } = {}) {
  const left = (L.def.shots ?? Infinity) - st.shots;
  if (st.left === 0 || left <= 0) return st.left === 0 && starsFor(L.def, finalScore(L, st)) >= 1 ? 'won' : 'lost';
  if (shotsNeeded(L, st, left) > left) return 'lost';
  if (left > MAX_LEFT || powerPossible(L, st)) return 'unknown'; // (the search does not fire power-ups)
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
      if (powerPossible(L, n)) return true; // a power-up from here on: not proved either way
      if (k > 1 && shotsNeeded(L, n, k - 1) <= k - 1 && search(n, k - 1)) return true;
      if (timedOut) return false;
    }
    return false;
  };
  const found = search(st, left);
  return found ? 'won' : timedOut ? 'unknown' : 'lost';
}
