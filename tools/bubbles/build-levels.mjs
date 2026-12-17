// Generates the Bubbles campaign: 5 levels per difficulty, Easy to Master, into web/src/bubbles/levels.json.
//   node tools/bubbles/build-levels.mjs            keeps levels already there, fills up to 5 per tier
//   node tools/bubbles/build-levels.mjs --fresh    starts over (changes every level and its id)
// Candidates are solved with a narrow search (fast: most are thrown away); every level kept is solved again with a
// wide one (TIGHT_BEAM, a few seconds each), which often finds fewer shots: that is its par. Levels already there are
// solved again when their par came from a narrower search (`beam`). The shots stay: the level was classified with them.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initialState, loadLevel } from '../../web/src/bubbles/core/engine.js';
import { solve } from '../../web/src/bubbles/core/solver.js';
import { candidate } from '../../web/src/bubbles/core/tiers.js';

const OUT = fileURLToPath(new URL('../../web/src/bubbles/levels.json', import.meta.url));
const PER_TIER = 5;
const FAST_BEAM = 120;
const TIGHT_BEAM = 600;

const idOf = (rows, seed) => {
  let h = 2166136261;
  for (const ch of rows.join('/') + seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return 'b' + (h >>> 0).toString(36);
};

const fresh = process.argv.includes('--fresh');
const old = !fresh && existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : [];
const levels = [...old];

for (let tier = 1; tier <= 5; tier++) {
  let seed = tier * 100000;
  while (levels.filter((l) => l.tier === tier).length < PER_TIER) {
    seed++;
    const lv = candidate(tier, seed, { beam: FAST_BEAM });
    if (!lv || lv.tier !== tier) continue;
    // variety: at most two levels of a shape, and of a pattern, per tier
    const mine = levels.filter((l) => l.tier === tier);
    if (mine.filter((l) => l.shape === lv.shape).length >= 2 || mine.filter((l) => l.pattern === lv.pattern).length >= 2) continue;
    const { winRate, ...rest } = lv;
    const level = { id: idOf(lv.rows, seed), ...rest, beam: FAST_BEAM };
    if (levels.some((l) => l.id === level.id)) continue;
    levels.push(level);
    console.log(`tier ${tier}: ${level.id} rows ${lv.rows.length} par ${lv.par} shots ${lv.shots} score ${lv.score} win ${winRate.toFixed(2)}`);
  }
}

// par from the wide search
for (const level of levels) {
  if ((level.beam ?? 0) >= TIGHT_BEAM) continue;
  const L = loadLevel({ ...level, shots: level.par + 2 });
  const t0 = Date.now();
  const sol = solve(L, initialState(L), { beam: TIGHT_BEAM, maxShots: level.par });
  if (sol && sol.shots < level.par) {
    console.log(`${level.id}: par ${level.par} -> ${sol.shots} (${Date.now() - t0} ms)`);
    level.par = sol.shots;
    level.solution = sol.moves;
  }
  level.beam = TIGHT_BEAM;
}

levels.sort((a, b) => a.tier - b.tier || a.score - b.score);
const json = '[\n' + levels.map((l) => '  ' + JSON.stringify(l)).join(',\n') + '\n]\n';
writeFileSync(OUT, json);
console.log(`${levels.length} levels -> ${OUT}`);
