// Level verifier: breadth-first search over game states, so the first solution found has the fewest moves ("par").
import { step, isWon, stateKey } from '../games/sokoban/engine.js';

// Returns { solvable, exhausted, moves, pushes, states, path, used }
//   solvable   a solution exists (and was found)
//   exhausted  the whole reachable state space was searched (so solvable === false is a proof)
//   moves      minimal number of moves (player steps/slides)
//   used       which mechanics the optimal solution actually uses
export function solve(L, { maxStates = 250000 } = {}) {
  const start = L.start;
  if (isWon(L, start)) return { solvable: true, exhausted: true, moves: 0, pushes: 0, states: 1, path: [], used: [] };
  const states = [start], parent = [-1], dirOf = [-1];
  const seen = new Map([[stateKey(start), 0]]);
  let head = 0;
  while (head < states.length) {
    const S = states[head];
    for (let di = 0; di < 4; di++) {
      const r = step(L, S, di);
      if (!r) continue;
      const key = stateKey(r.state);
      if (seen.has(key)) continue;
      seen.set(key, states.length);
      states.push(r.state); parent.push(head); dirOf.push(di);
      if (isWon(L, r.state)) return finish(L, states.length - 1, parent, dirOf, seen.size);
      if (seen.size >= maxStates) return { solvable: false, exhausted: false, states: seen.size };
    }
    head++;
  }
  return { solvable: false, exhausted: true, states: seen.size };
}

function finish(L, idx, parent, dirOf, count) {
  const path = [];
  for (let i = idx; parent[i] >= 0; i = parent[i]) path.push(dirOf[i]);
  path.reverse();
  let S = L.start, pushes = 0;
  const used = new Set();
  for (const di of path) {
    const { state, ev } = step(L, S, di);
    if (ev.push) pushes++;
    if (ev.slide) used.add('ice');
    if (ev.arrow) used.add('arrow');
    if (ev.fill) used.add('hole');
    if (ev.door) used.add('door');
    if (ev.teleport) used.add('tele');
    S = state;
  }
  if (L.mech.includes('color')) {
    // colours matter when more than one colour of box has to be sorted
    const cols = new Set(L.targets.map((t) => t.col));
    if (cols.size > 1) used.add('color');
  }
  return { solvable: true, exhausted: false, moves: path.length, pushes, states: count, path, used: [...used] };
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
