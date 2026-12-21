// The campaign solved within hexcells.net's bound on a hard step (the solver's `local` option, no trials), per tier:
// how many levels still solve, how many group steps they take, how long it takes. docs/hive-generator.md, "Local
// limit".
//
//   node tools/hive/local.mjs [tier]
import { readFileSync } from 'node:fs';
import { parse } from '../../web/src/hive/core/rules.js';
import { solve } from '../../web/src/hive/core/solver.js';

const levels = JSON.parse(readFileSync(new URL('../../server/internal/catalog/data/hive.json', import.meta.url), 'utf8'));
const TIERS = ['', 'Easy', 'Medium', 'Hard', 'Expert', 'Master'];
// their hard and extreme limits
const MODES = {
  'hard (3 clues, 14 cells, total at 16)': { maxDepth: 1, local: { clues: 3, cells: 14, totalAt: 16 } },
  'extreme (3 clues, 20 cells, total at 24)': { maxDepth: 1, local: { clues: 3, cells: 20, totalAt: 24 } },
};
const only = process.argv[2] ? Number(process.argv[2]) : 0;

for (const [name, opts] of Object.entries(MODES)) {
  console.log(`\n== ${name}`);
  const agg = {};
  for (const lv of levels) {
    if (lv.tier < 3 || (only && lv.tier !== only)) continue;
    const b = parse(lv);
    const t0 = performance.now();
    const r = solve(b, opts);
    const ms = performance.now() - t0;
    const a = (agg[lv.tier] ??= { n: 0, ok: 0, left: [], groups: 0, g3: 0, gT: 0, ms: 0, maxMs: 0 });
    a.n++;
    a.ms += ms;
    a.maxMs = Math.max(a.maxMs, ms);
    let capped = 0;
    for (let c = 0; c < b.n; c++) if (!b.open[c]) capped++;
    if (r.solved) a.ok++;
    else a.left.push(r.state.filter((v) => v < 0).length / capped);
    const g = r.steps.filter((s) => s.group);
    a.groups += g.length;
    a.g3 += g.filter((s) => s.clues === 3).length;
    a.gT += g.filter((s) => s.total).length;
  }
  for (const t of Object.keys(agg)) {
    const a = agg[t];
    const l = a.left.sort((x, y) => x - y);
    console.log(
      `${TIERS[t].padEnd(7)} ${String(a.n).padStart(3)} levels | solved ${String(a.ok).padStart(3)} (${((100 * a.ok) / a.n).toFixed(0)} %)` +
        ` | unsolved: median ${l.length ? (100 * l[l.length >> 1]).toFixed(0) : '-'} % of the caps left` +
        ` | group steps per level ${(a.groups / a.n).toFixed(1)} (3 clues ${(a.g3 / a.n).toFixed(1)}, with the total ${(a.gT / a.n).toFixed(1)})` +
        ` | ${(a.ms / a.n).toFixed(0)} ms on average, ${a.maxMs.toFixed(0)} at most`,
    );
  }
}
