// Breadth-first solver shared by the game (stuck detection, in a web worker) and the Node tools (level verifier).
// BFS over game states, so the first solution found has the fewest moves.
import { step, isWon, stateKey } from './engine.js';

// Generator: yields every `chunk` expansions so callers can stay responsive or abort; its return value is
//   { solvable, exhausted, moves, path, states }
//   exhausted  the whole reachable state space was searched, so solvable === false is a proof
export function* searchGen(L, start, { maxStates = 250000, chunk = 5000 } = {}) {
  if (isWon(L, start)) return { solvable: true, exhausted: true, moves: 0, path: [], states: 1 };
  const states = [start], parent = [-1], dirOf = [-1];
  const seen = new Set([stateKey(start)]);
  let head = 0;
  while (head < states.length) {
    const S = states[head];
    for (let di = 0; di < 4; di++) {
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
    head++;
    if (head % chunk === 0) yield head;
  }
  return { solvable: false, exhausted: true, states: seen.size };
}

export function search(L, start, opts) {
  const g = searchGen(L, start, opts);
  let r;
  while (!(r = g.next()).done);
  return r.value;
}
