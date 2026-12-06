// Verifies every level in games/sokoban/levels.json: parses, solves, and matches its stored par.
// Usage: node tools/verify.mjs
import { readFileSync } from 'node:fs';
import { parseLevel } from '../games/sokoban/engine.js';
import { solve } from './solver.mjs';
import { guidedEffort } from './solver.mjs';
import { classify } from './classify.mjs';

const { levels } = JSON.parse(readFileSync(new URL('../games/sokoban/levels.json', import.meta.url), 'utf8'));
let bad = 0;
levels.forEach((lv, i) => {
  const L = parseLevel(lv.rows);
  const r = L.errors.length ? null : solve(L, { maxStates: 3000000 });
  const problems = [...L.errors];
  if (r && !r.solvable) problems.push('not solvable');
  if (r?.solvable && r.moves !== lv.par) problems.push(`par ${lv.par} but optimal is ${r.moves}`);
  if (r?.solvable) {
    const c = classify({ states: r.states, pushes: r.pushes, boxes: L.start.bp.length, used: r.used, guided: guidedEffort(L).expanded });
    if (c.label !== lv.label) problems.push(`label ${lv.label} but classifier says ${c.label} (levels.json is stale: rerun build-levels)`);
  }
  if (problems.length) { bad++; console.log(`#${i + 1} ${lv.id}: ${problems.join('; ')}`); }
});
console.log(bad ? `${bad} problem level(s)` : `all ${levels.length} levels verified`);
process.exit(bad ? 1 : 0);
