// Level verifier: finds the shortest solution ("par") and which mechanics it uses.
// The search itself lives in games/sokoban/solver.js (shared with the game's stuck detection).
import { step, isWon } from '../games/sokoban/engine.js';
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
