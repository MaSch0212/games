// Checks a level built in the editor: is it valid, can it be solved, what is its best solution and how hard is it.
// Rated the same way as the shipped levels (tools/build-levels.mjs), so a player's level shows a comparable difficulty.
// Shared by the game (in a web worker, workers/check-worker.js) and the Node tests.
import { parseLevel } from './engine.js';
import { solve, measure } from './analyze.js';
import { classify, LABELS } from './classify.js';

// Returns one of
//   { status: 'invalid', errors }                     the engine refuses the layout (errors as parseLevel gives them)
//   { status: 'unsolvable' }                          proven: no solution exists
//   { status: 'unknown' }                             too large to decide within the budget
//   { status: 'ok', par, pushes, path, score, tier, label, mech }
//      par   moves of the best solution (fewest moves);  path  that solution, direction indices for engine.step()
//      mech  the mechanics the solution uses
export function checkLevel(rows, { maxStates = 3000000, measureStates = 1000000 } = {}) {
  const L = parseLevel(rows);
  if (L.errors.length) return { status: 'invalid', errors: L.errors };
  const r = solve(L, { maxStates });
  if (!r.solvable) return { status: r.exhausted ? 'unsolvable' : 'unknown' };
  if (r.moves < 1) return { status: 'invalid', errors: ['already solved'] };
  const m = measure(L, { maxStates: measureStates });
  // measure gives up only on levels it cannot explore; rate them by the solution's mechanics alone
  const c = m && m.pushes >= 1 ? classify(m, r.used) : { score: 0, tier: 1, label: LABELS[0] };
  return { status: 'ok', par: r.moves, pushes: r.pushes, path: r.path, score: c.score, tier: c.tier, label: c.label, mech: r.used };
}
