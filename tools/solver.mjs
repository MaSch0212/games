// Level verifier: finds the shortest solution ("par") and which mechanics it uses.
// The search itself lives in games/sokoban/solver.js (shared with the game's stuck detection).
import { step, isWon, stateKey } from '../games/sokoban/engine.js';
import { search } from '../games/sokoban/solver.js';

// Returns { solvable, exhausted, moves, pushes, states, path, used }
//   used  which mechanics the optimal solution actually uses
export function solve(L, { maxStates = 250000 } = {}) {
  const r = search(L, L.start, { maxStates });
  if (!r.solvable) return r;
  let S = L.start, pushes = 0;
  const used = new Set();
  for (const di of r.path) {
    const { state, ev } = step(L, S, di);
    if (ev.push) pushes++;
    if (ev.slide) used.add('ice');
    if (ev.arrow) used.add('arrow');
    if (ev.fill) used.add('hole');
    if (ev.door) used.add('door');
    if (ev.teleport) used.add('tele');
    S = state;
  }
  if (L.mech.includes('color') && new Set(L.targets.map((t) => t.col)).size > 1) used.add('color');
  return { ...r, pushes, used: [...used] };
}

// Replays a solution (array of direction indices) and returns true if it solves the level.
export function replay(L, path) {
  let S = L.start;
  for (const di of path) {
    const r = step(L, S, di);
    if (!r) return false;
    S = r.state;
  }
  return isWon(L, S);
}

// "Obviousness" of a level: how many states a greedy player-like search expands before it finds *a* solution.
// The search always continues with the state whose boxes are closest to their targets (Manhattan distance),
// which is roughly what a human tries first. Few expansions = the solution is easy to see.
// Returns { found, expanded } (expanded is capped at maxExpand).
export function guidedEffort(L, { maxExpand = 60000 } = {}) {
  const { w } = L;
  const dist = (a, b) => Math.abs((a % w) - (b % w)) + Math.abs(((a / w) | 0) - ((b / w) | 0));
  const h = (S) => {
    let sum = 0;
    for (const t of L.targets) {
      let best = 99;
      for (let i = 0; i < S.bp.length; i++) if (S.bc[i] === t.col) best = Math.min(best, dist(S.bp[i], t.pos));
      sum += best;
    }
    return sum;
  };
  const heap = [];
  const push = (item) => {
    heap.push(item);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        let m = i;
        const l = 2 * i + 1, r = l + 1;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  const seen = new Set([stateKey(L.start)]);
  push([h(L.start) * 1000, 0, L.start]);
  let expanded = 0;
  while (heap.length && expanded < maxExpand) {
    const [, g, S] = pop();
    expanded++;
    if (isWon(L, S)) return { found: true, expanded };
    for (let di = 0; di < 4; di++) {
      const r = step(L, S, di);
      if (!r) continue;
      const k = stateKey(r.state);
      if (seen.has(k)) continue;
      seen.add(k);
      push([h(r.state) * 1000 + g + 1, g + 1, r.state]);
    }
  }
  return { found: false, expanded };
}
