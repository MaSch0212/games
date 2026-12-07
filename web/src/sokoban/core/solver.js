// Solver entry points shared by the game (stuck detection, in a web worker) and the Node tools (level verifier).
// The search itself is the push-based core in fast.js.
import { Search } from './fast.js';

// mode  'moves'   the solution with the fewest moves (what the game shows as "best possible")
//       'pushes'  the solution with the fewest pushes
//       'any'     just decide whether the position can still be solved, as fast as possible
// Generator: yields every `chunk` expansions so callers can stay responsive or abort; its return value is
//   { solvable, exhausted, moves, pushes, path, states, expanded }
//   exhausted  the whole search space was covered, so solvable === false is a proof
//   path       direction indices for engine.step()
export function searchGen(L, start, { mode = 'moves', maxStates = 250000, chunk = 5000 } = {}) {
  return new Search(L, start, { exact: mode === 'moves' }).run({ mode, maxStates, chunk });
}

export function search(L, start, opts) {
  const g = searchGen(L, start, opts);
  let r;
  while (!(r = g.next()).done);
  return r.value;
}
