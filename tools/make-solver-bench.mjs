// Picks the positions for the solver benchmark (/sokoban/bench/solver) and writes them to
// web/src/sokoban/bench/solver-positions.json. Each position is a level and the moves that lead to it from the start,
// with the verdict and the number of states the stuck check's long search needs, so the benchmark can check that a
// faster solver still decides the same. Kept: positions the game's quick check (2500 states) cannot decide, the ones
// that send the long search (up to 1.5M states, in a web worker) to work after a move. Also each level's best
// solution, which the benchmark plays through move by move as the game checks it.
//   node tools/make-solver-bench.mjs            (takes a few minutes)
import { readFileSync, writeFileSync } from 'node:fs';
import { parseLevel, step } from '../web/src/sokoban/core/engine.js';
import { search } from '../web/src/sokoban/core/solver.js';

const { levels } = JSON.parse(readFileSync(new URL('../server/internal/catalog/data/levels.json', import.meta.url), 'utf8'));
const QUICK = 2500, LONG = 1500000;
const PER_LEVEL = { ok: 1, stuck: 2 }, LEVELS = 10, UNKNOWN_MAX = 2, WALKS = 12;
// a fixed sequence of pseudo-random numbers, so every run picks the same positions
let seed = 12345;
const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x80000000);

const verdict = (r) => (r.solvable ? 'ok' : r.exhausted ? 'stuck' : 'unknown');
const pushed = (a, b) => a.bp.join() !== b.bp.join();

// hard levels with different mechanics, spread over the catalogue
const pool = levels.map((l, i) => ({ ...l, n: i + 1 })).filter((l) => l.tier >= 4);
const picked = [], seen = new Set();
for (const l of pool.sort((a, b) => b.score - a.score)) {
  const sig = l.mech.join('+');
  if (seen.has(sig)) continue;
  seen.add(sig);
  picked.push(l);
}
const out = [], solutions = {};
let unknowns = 0;
for (const lvl of picked) {
  if (out.filter((p) => p.n !== undefined).length && new Set(out.map((p) => p.n)).size >= LEVELS) break;
  const L = parseLevel(lvl.rows);
  const sol = search(L, L.start, { mode: 'moves', maxStates: 3000000 });
  if (!sol.solvable) continue;
  solutions[lvl.id] = sol.path.join('');
  const cands = [];
  let S = L.start;
  const every = Math.max(1, Math.floor(sol.path.length / 8));
  for (let i = 0; i < sol.path.length; i++) {
    if (i > 0 && i % every === 0) {
      cands.push(sol.path.slice(0, i));
      for (let w = 0; w < WALKS; w++) { // a detour: a few random moves with at least one push
        const moves = sol.path.slice(0, i);
        let st = S, pushes = 0;
        for (let k = 0, n = 4 + Math.floor(rand() * 16); k < n; k++) {
          const d = Math.floor(rand() * 4), r = step(L, st, d);
          if (!r) continue;
          if (pushed(st, r.state)) pushes++;
          st = r.state; moves.push(d);
        }
        if (pushes) cands.push(moves);
      }
    }
    S = step(L, S, sol.path[i]).state;
  }
  const got = { ok: 0, stuck: 0 };
  for (const moves of cands) {
    let st = L.start;
    for (const d of moves) st = step(L, st, d).state;
    if (verdict(search(L, st, { mode: 'any', maxStates: QUICK })) !== 'unknown') continue; // the quick check decides it
    const r = search(L, st, { mode: 'any', maxStates: LONG });
    const v = verdict(r);
    if (v === 'unknown' ? unknowns >= UNKNOWN_MAX : got[v] >= PER_LEVEL[v]) continue;
    if (v === 'unknown') unknowns++; else got[v]++;
    out.push({ n: lvl.n, id: lvl.id, moves: moves.join(''), verdict: v, states: r.states });
    console.log(`level ${lvl.n} (${lvl.mech.join('+') || 'plain'}): ${moves.length} moves, ${v}, ${r.states} states`);
    if (got.ok >= PER_LEVEL.ok && got.stuck >= PER_LEVEL.stuck) break;
  }
}
const used = [...new Set(out.map((p) => p.id))];
const rows = Object.fromEntries(used.map((id) => [id, levels.find((l) => l.id === id).rows]));
const best = Object.fromEntries(used.map((id) => [id, solutions[id]]));
writeFileSync(new URL('../web/src/sokoban/bench/solver-positions.json', import.meta.url),
  JSON.stringify({ quick: QUICK, long: LONG, rows, solutions: best, positions: out.map(({ id, n, moves, verdict, states }) => ({ id, n, moves, verdict, states })) }, null, 1) + '\n');
console.log(`${out.length} positions from ${new Set(out.map((p) => p.n)).size} levels`);
