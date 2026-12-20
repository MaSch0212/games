// Tips: the next move of a solution that changes something (a push, a teleport, a key, a lock, walking off crumbling
// floor or a step that lets a belt carry a box on), and the walk there.
// Shared by the game (in a web worker) and the Node tests.
import { search } from './solver.js';
import { step } from './engine.js';

// How many tips an attempt at a level allows. Easy and Medium levels (tier 1 and 2) get none; harder ones get one,
// and one more for every 40 moves of the best solution, at most four.
export function tipLimit(par, tier) {
  if (!(tier >= 3)) return 0;
  return Math.min(4, 1 + Math.floor(Math.max(0, par) / 40));
}

// Follows `path` (direction indices) from S up to its first move that changes something.
// Returns { route, dir, kind, from, to, box } or null for an empty path:
//   route  the cells the player walks through before that move, starting at S.p (slides on ice: only where they end)
//   dir    direction index of that move (+ 4 for a pull);  from  the player's cell before it;  to  the player's cell after it
//   kind   'push' | 'teleport' | 'key' | 'lock' | 'crumble' | 'latch' | 'pull' | 'magnet' | 'belt' (a belt carries a box
//          on), or 'walk' when the rest of the path is only walking (to an exit)
//   box    { from, to } for a push
export function nextKeyMove(L, S, path) {
  if (!path.length) return null;
  const route = [S.p];
  let s = S;
  for (let i = 0; i < path.length; i++) {
    const r = step(L, s, path[i]);
    if (!r) return null; // not a path of this position
    const ev = r.ev;
    const kind = ev.pull ? 'pull' : ev.push ? 'push' : ev.magnet ? 'magnet' : ev.teleport ? 'teleport' : ev.key ? 'key' : ev.lock ? 'lock' : ev.crumble ? 'crumble' : ev.latch ? 'latch' : ev.carried?.some((e) => !e.player) ? 'belt' : null;
    if (kind) return { route, dir: path[i], kind, from: ev.from, to: ev.to, box: ev.box ? { from: ev.box.from, to: ev.box.to } : null };
    route.push(ev.to);
    s = r.state;
  }
  const last = route.pop();
  return { route, dir: path[path.length - 1], kind: 'walk', from: route[route.length - 1], to: last, box: null };
}

// A tip for position S: { status: 'ok', tip } | { status: 'stuck' } (proven unsolvable) | { status: 'unknown' }.
// Prefers the solution with the fewest moves; falls back to any solution when that search is too large.
export function findTip(L, S, { maxStates = 1500000 } = {}) {
  let r = search(L, S, { mode: 'moves', maxStates });
  if (!r.solvable && !r.exhausted) r = search(L, S, { mode: 'any', maxStates: maxStates * 2 });
  if (!r.solvable) return { status: r.exhausted ? 'stuck' : 'unknown' };
  const tip = nextKeyMove(L, S, r.path);
  return tip ? { status: 'ok', tip } : { status: 'unknown' };
}
