// Generates the Bubbles campaign: 5 levels per difficulty, Easy to Master, into web/src/bubbles/levels.json.
//   node tools/bubbles/build-levels.mjs            keeps levels already there, fills up to 5 per tier
//   node tools/bubbles/build-levels.mjs --fresh    starts over (changes every level and its id)
// Candidates are solved with a narrow search (fast: most are thrown away); every level kept is solved again with a
// wide one (TIGHT_BEAM, a few seconds each), which often finds fewer shots: that is its par. Levels already there are
// solved again when their par came from a narrower search (`beam`). The shots stay: the level was classified with them.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { classify } from '../../web/src/bubbles/core/classify.js';
import { initialState, loadLevel } from '../../web/src/bubbles/core/engine.js';
import { solve } from '../../web/src/bubbles/core/solver.js';
import { makeLevel } from '../../web/src/bubbles/core/generator.js';

const OUT = fileURLToPath(new URL('../../web/src/bubbles/levels.json', import.meta.url));
const PER_TIER = 5;
const FAST_BEAM = 120;
const TIGHT_BEAM = 600;

// what each tier is generated from: rows, colours, clumpiness, holes, the shots beyond par (a share of par, at least
// `min`) and the fewest shots a level must need (`par`)
const TIERS = [
  { rows: [5, 7], colors: [3, 3], clump: [0.55, 0.7], holes: 0.03, slack: 0.6, min: 6, par: 3 },
  { rows: [7, 9], colors: [4, 4], clump: [0.45, 0.6], holes: 0.04, slack: 0.45, min: 5, par: 6 },
  { rows: [10, 13], colors: [4, 5], clump: [0.4, 0.55], holes: 0.05, slack: 0.35, min: 4, par: 10 },
  { rows: [13, 16], colors: [5, 5], clump: [0.35, 0.5], holes: 0.05, slack: 0.25, min: 4, par: 14 },
  { rows: [16, 20], colors: [5, 6], clump: [0.3, 0.45], holes: 0.04, slack: 0.25, min: 5, par: 18 },
];

const pick = ([a, b], u) => a + (b - a) * u;
const idOf = (rows, seed) => {
  let h = 2166136261;
  for (const ch of rows.join('/') + seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return 'b' + (h >>> 0).toString(36);
};

const fresh = process.argv.includes('--fresh');
const old = !fresh && existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : [];
const levels = [...old];

for (let tier = 1; tier <= 5; tier++) {
  const cfg = TIERS[tier - 1];
  let seed = tier * 100000;
  while (levels.filter((l) => l.tier === tier).length < PER_TIER) {
    seed++;
    const u = (k) => ((seed * 2654435761 + k * 40503) >>> 0) / 4294967296;
    const settings = {
      seed, rows: Math.round(pick(cfg.rows, u(1))), colors: Math.round(pick(cfg.colors, u(2))), clump: pick(cfg.clump, u(3)),
      holes: cfg.holes, mirror: u(4) < 0.5, ragged: 0.15,
    };
    const lv = makeLevel(settings, { beam: FAST_BEAM, slack: 0 });
    if (!lv || lv.par < cfg.par) continue;
    lv.shots = lv.par + Math.max(cfg.min, Math.round(lv.par * cfg.slack));
    const L = loadLevel(lv);
    const k = classify(L, initialState(L));
    if (k.tier !== tier) continue;
    const level = { id: idOf(lv.rows, seed), cols: lv.cols, seed, rows: lv.rows, shots: lv.shots, par: lv.par, score: k.score, tier, label: k.label, solution: lv.solution, beam: FAST_BEAM };
    if (levels.some((l) => l.id === level.id)) continue;
    levels.push(level);
    console.log(`tier ${tier}: ${level.id} rows ${lv.rows.length} par ${lv.par} shots ${lv.shots} score ${k.score} win ${k.winRate.toFixed(2)}`);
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
