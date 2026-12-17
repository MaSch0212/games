// Generates the Bubbles campaign into web/src/bubbles/levels.json, in chapters: the basics (Easy and Medium), then one
// chapter per special feature (stones, blasts, row breakers, wild bubbles, pegs, portals: 5 levels each, from Easy to
// Hard, using that feature only), then the challenge (Hard to Master, plain bubbles).
//   node tools/bubbles/build-levels.mjs            keeps levels already there, fills up to 5 per tier
//   node tools/bubbles/build-levels.mjs --fresh    starts over (changes every level and its id)
// Candidates are solved with a narrow search (fast: most are thrown away); every level kept is solved again with a
// wide one (TIGHT_BEAM, a few seconds each), which often finds fewer shots: that is its par. Levels already there are
// solved again when their par came from a narrower search (`beam`). The shots stay: the level was classified with them.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initialState, loadLevel } from '../../web/src/bubbles/core/engine.js';
import { solve } from '../../web/src/bubbles/core/solver.js';
import { candidate, FEATURES } from '../../web/src/bubbles/core/tiers.js';

const OUT = fileURLToPath(new URL('../../web/src/bubbles/levels.json', import.meta.url));
const PER_TIER = 5;
const FAST_BEAM = 120;
const TIGHT_BEAM = 600;

const idOf = (rows, seed) => {
  let h = 2166136261;
  for (const ch of rows.join('/') + seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return 'b' + (h >>> 0).toString(36);
};

/** The chapters in play order. */
const CHAPTERS = ['basics', ...FEATURES, 'challenge'];
/** The tiers of a feature chapter's levels: it starts easy. */
const FEATURE_TIERS = [1, 2, 2, 3, 3];
const chapterOf = (tier) => (tier <= 2 ? 'basics' : 'challenge');

const fresh = process.argv.includes('--fresh');
const old = !fresh && existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : [];
const levels = old.map((l) => ({ ...l, chapter: l.chapter ?? chapterOf(l.tier) }));

/** Fills `chapter` up to `count` levels of `tier`, from candidates with `feature`. */
function fill(chapter, tier, count, feature, base) {
  let seed = base;
  while (levels.filter((l) => l.chapter === chapter && l.tier === tier).length < count) {
    seed++;
    const lv = candidate(tier, seed, { beam: FAST_BEAM, feature });
    if (!lv || lv.tier !== tier) continue;
    // variety: at most two levels of a shape, and of a pattern, per tier of a chapter
    const mine = levels.filter((l) => l.chapter === chapter && l.tier === tier);
    if (mine.filter((l) => l.shape === lv.shape).length >= 2 || mine.filter((l) => l.pattern === lv.pattern).length >= 2) continue;
    const { winRate, ...rest } = lv;
    const level = { id: idOf(lv.rows, seed), chapter, ...rest, beam: FAST_BEAM };
    if (levels.some((l) => l.id === level.id)) continue;
    levels.push(level);
    console.log(`${chapter} tier ${tier}: ${level.id} rows ${lv.rows.length} par ${lv.par} shots ${lv.shots} score ${lv.score} win ${winRate.toFixed(2)}`);
  }
}

for (let tier = 1; tier <= 5; tier++) fill(chapterOf(tier), tier, PER_TIER, null, tier * 100000);
FEATURES.forEach((feature, k) => {
  const want = new Map();
  for (const t of FEATURE_TIERS) want.set(t, (want.get(t) ?? 0) + 1);
  for (const [tier, count] of want) fill(feature, tier, count, feature, 1000000 * (k + 1) + tier * 100000);
});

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

levels.sort((a, b) => CHAPTERS.indexOf(a.chapter) - CHAPTERS.indexOf(b.chapter) || a.tier - b.tier || a.score - b.score);
const json = '[\n' + levels.map((l) => '  ' + JSON.stringify(l)).join(',\n') + '\n]\n';
writeFileSync(OUT, json);
console.log(`${levels.length} levels -> ${OUT}`);
