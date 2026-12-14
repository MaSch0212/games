// Verifies every level in server/internal/catalog/data/levels.json: parses, solves, and matches its stored best solution and rating,
// and no two levels are the same puzzle (also rotated or mirrored) or nearly so (tools/similar.mjs).
// Usage: node tools/verify.mjs
import { readFileSync } from 'node:fs';
import { parseLevel } from '../web/src/sokoban/core/engine.js';
import { rate } from '../web/src/sokoban/core/endless-gen.js';
import { similarLevels } from './similar.mjs';

const { levels } = JSON.parse(readFileSync(new URL('../server/internal/catalog/data/levels.json', import.meta.url), 'utf8'));
const ids = new Set();
let bad = 0;
levels.forEach((lv, i) => {
  const problems = [...parseLevel(lv.rows).errors];
  if (ids.has(lv.id)) problems.push('duplicate id');
  ids.add(lv.id);
  const r = problems.length ? null : rate(lv.rows, 1500000);
  if (!r && !problems.length) problems.push('not solvable');
  if (r && r.par !== lv.par) problems.push(`par ${lv.par} but the best solution has ${r.par} moves`);
  if (r && (r.label !== lv.label || r.score !== lv.score)) problems.push(`rated ${lv.label} (${lv.score}) but the classifier says ${r.label} (${r.score}): levels.json is stale, rerun build-levels`);
  if (problems.length) { bad++; console.log(`#${i + 1} ${lv.id}: ${problems.join('; ')}`); }
});
for (const p of similarLevels(levels.map((l, i) => ({ ...l, name: `#${i + 1} ${l.id}` })))) {
  bad++;
  console.log(`${p.a.name} and ${p.b.name}: ${p.same ? 'the same level' : `${Math.round(p.sim * 100)}% similar`} (${p.how}); replace one (node tools/similar.mjs)`);
}
console.log(bad ? `${bad} problem(s)` : `all ${levels.length} levels verified`);
process.exit(bad ? 1 : 0);
