// Checks hand-written levels from a JSON file: { "plain": [[rows],...], "ice": [...], "hole": [...] } (any group names).
// Reports solvability, par, difficulty and whether the feature matters. Usage: node tools/check-levels.mjs file.json
import { readFileSync } from 'node:fs';
import { parseLevel } from '../games/sokoban/engine.js';
import { solve } from './solver.mjs';
import { classify } from './classify.mjs';
import { guidedEffort } from './solver.mjs';

const STRIP = { ice: /~/g, hole: /O/g };
const data = JSON.parse(readFileSync(process.argv[2], 'utf8'));
let ok = 0, total = 0;
for (const [group, levels] of Object.entries(data)) {
  levels.forEach((rows, i) => {
    total++;
    const w = Math.max(...rows.map((r) => r.length));
    rows = rows.map((r) => r.padEnd(w, '#'));
    const L = parseLevel(rows);
    const tag = `${group} #${i + 1}`;
    if (L.errors.length) return console.log(tag, 'INVALID:', L.errors.join('; '));
    const r = solve(L, { maxStates: 2000000 });
    if (!r.solvable) return console.log(tag, r.exhausted ? 'UNSOLVABLE' : 'too big to decide');
    const c = classify({ states: r.states, pushes: r.pushes, boxes: L.start.bp.length, used: r.used, guided: guidedEffort(L).expanded });
    let matters = 'n/a';
    if (STRIP[group]) {
      const r2 = solve(parseLevel(rows.map((s) => s.replace(STRIP[group], ' '))), { maxStates: 2000000 });
      matters = !r.used.includes(group) ? 'NO (solution does not use it)' : r2.solvable && r2.moves === r.moves ? 'NO (same without it)' : 'yes';
    }
    const good = !matters.startsWith('NO');
    if (good) ok++;
    console.log(`${tag}: solvable, par ${r.moves}, ${c.label} (${c.score}), feature matters: ${matters}`);
  });
}
console.log(`${ok}/${total} levels OK`);
