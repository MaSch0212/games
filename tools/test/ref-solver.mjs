// The original, simple move-by-move breadth-first solver. Slow, but obviously correct: it only uses engine.step().
// Kept as the reference that the fast solver (web/src/sokoban/core/fast.js) is tested against.
import { step, isWon, stateKey } from '../../web/src/sokoban/core/engine.js';

// Returns { solvable, exhausted, moves, path, states }.
export function refSearch(L, start, { maxStates = 2000000 } = {}) {
  if (isWon(L, start)) return { solvable: true, exhausted: true, moves: 0, path: [], states: 1 };
  const states = [start], parent = [-1], dirOf = [-1];
  const seen = new Set([stateKey(start)]);
  const dirs = L.mech.includes('pull') ? 8 : 4; // 4..7: pulls
  for (let head = 0; head < states.length; head++) {
    const S = states[head];
    for (let di = 0; di < dirs; di++) {
      const r = step(L, S, di);
      if (!r) continue;
      const key = stateKey(r.state);
      if (seen.has(key)) continue;
      seen.add(key);
      states.push(r.state); parent.push(head); dirOf.push(di);
      if (isWon(L, r.state)) {
        const path = [];
        for (let i = states.length - 1; parent[i] >= 0; i = parent[i]) path.push(dirOf[i]);
        path.reverse();
        return { solvable: true, exhausted: false, moves: path.length, path, states: seen.size };
      }
      if (seen.size >= maxStates) return { solvable: false, exhausted: false, states: seen.size };
    }
  }
  return { solvable: false, exhausted: true, states: seen.size };
}
