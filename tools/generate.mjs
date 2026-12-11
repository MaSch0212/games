// Generates verified, rated levels for the campaign and writes them to tools/out/gen-<seed>.json.
// Uses the same generator as the game's endless mode, with more time per level and a fixed mix of sizes and features.
// Usage: node tools/generate.mjs --seed 1 --count 50 [--tiers 3,4,4,5,5] [--budget 5000] [--only fence,sticky,laser]
// (--only: just the feature sets that contain one of these features)
import { writeFileSync, mkdirSync } from 'node:fs';
import { generateLevel } from '../web/src/sokoban/core/endless-gen.js';
import { makeRng } from '../web/src/sokoban/core/generator.js';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : def; };
const seed = Number(arg('seed', 1)), count = Number(arg('count', 50)), budgetMs = Number(arg('budget', 5000));
const tiers = String(arg('tiers', '3,4,4,5,5')).split(',').map(Number);
const DIFF = ['easy', 'medium', 'hard', 'expert', 'master'];
const FEATS = [
  [], ['color'], ['ice'], ['arrow'], ['tele'], ['hole'], ['door'], [],
  ['ice', 'door'], ['hole', 'color'], ['arrow', 'tele'], ['door', 'hole'], ['ice', 'arrow'], ['tele', 'color'], ['door', 'color'], ['ice', 'hole'], ['tele', 'door'], ['arrow', 'hole'],
  ['fence'], ['sticky'], ['laser'], ['fence', 'ice'], ['sticky', 'hole'], ['laser', 'tele'], ['fence', 'door'], ['sticky', 'arrow'], ['laser', 'door'],
  ['fence', 'laser'], ['sticky', 'color'], ['laser', 'ice'], ['fence', 'tele'], ['sticky', 'door'], ['laser', 'arrow'],
  ['invdoor'], ['alldoor'], ['invdoor', 'door'], ['alldoor', 'ice'], ['invdoor', 'tele'], ['alldoor', 'hole'], ['invdoor', 'laser'], ['alldoor', 'fence'],
  ['invdoor', 'alldoor'], ['invdoor', 'arrow'], ['alldoor', 'sticky'],
  ['paint'], ['paint', 'color'], ['paint', 'ice'], ['paint', 'door'], ['paint', 'hole'], ['paint', 'tele'], ['paint', 'arrow'],
  ['key'], ['key', 'color'], ['key', 'ice'], ['key', 'door'], ['key', 'hole'], ['key', 'tele'], ['key', 'arrow'], ['key', 'paint'],
  ['exit'], ['exit', 'color'], ['exit', 'ice'], ['exit', 'door'], ['exit', 'hole'], ['exit', 'tele'], ['exit', 'arrow'], ['exit', 'key'],
  ['belt'], ['belt', 'color'], ['belt', 'ice'], ['belt', 'door'], ['belt', 'hole'], ['belt', 'tele'], ['belt', 'arrow'], ['belt', 'exit'],
  ['deflect'], ['deflect', 'ice'], ['deflect', 'color'], ['deflect', 'door'], ['deflect', 'belt'], ['deflect', 'hole'], ['deflect', 'tele'], ['deflect', 'ice', 'arrow'],
  ['btele'], ['btele', 'color'], ['btele', 'ice'], ['btele', 'door'], ['btele', 'hole'], ['btele', 'arrow'], ['btele', 'belt'], ['btele', 'tele'],
  ['crumble'], ['crumble', 'hole'], ['crumble', 'ice'], ['crumble', 'door'], ['crumble', 'color'], ['crumble', 'key'], ['crumble', 'btele'], ['crumble', 'arrow'],
  ['latch'], ['latch', 'color'], ['latch', 'ice'], ['latch', 'door'], ['latch', 'hole'], ['latch', 'key'], ['latch', 'crumble'], ['latch', 'alldoor'],
  ['pull'], ['pull', 'color'], ['pull', 'ice'], ['pull', 'door'], ['pull', 'hole'], ['pull', 'sticky'], ['pull', 'arrow'], ['pull', 'key'],
].filter((f) => !arg('only') || f.some((m) => arg('only').split(',').includes(m)));
const SIZES = ['small', 'medium', 'medium', 'large', 'medium', 'small', 'medium'];

const rng = makeRng(seed * 7919);
const out = [], seen = new Set();
const t0 = Date.now();
for (let i = 0; out.length < count && i < count * 4; i++) {
  const tier = tiers[i % tiers.length], feats = FEATS[(i + seed * 5) % FEATS.length], size = SIZES[(i + seed) % SIZES.length];
  // the hardest tier: take the best of a few runs; the others: the first level that hits the tier
  let best = null;
  for (let run = 0; run < (tier === 5 ? 3 : 2); run++) {
    const r = generateLevel({ size, difficulty: DIFF[tier - 1], feats }, { seed: Math.floor(rng() * 2 ** 32), budgetMs });
    if (r && r.tier === tier && (!best || r.score > best.score)) best = r;
    if (best && tier !== 5) break;
  }
  if (!best || seen.has(best.rows.join('\n'))) continue;
  seen.add(best.rows.join('\n'));
  out.push({ rows: best.rows, par: best.par, pushes: best.pushes, score: best.score, tier: best.tier, label: best.label, used: best.used, size });
  if (out.length % 10 === 0) console.log(`seed ${seed}: ${out.length}/${count} (${((Date.now() - t0) / 1000) | 0}s)`);
}
mkdirSync(new URL('./out/', import.meta.url), { recursive: true });
writeFileSync(new URL(`./out/gen-${seed}.json`, import.meta.url), JSON.stringify(out));
const hist = {};
for (const l of out) hist[l.label] = (hist[l.label] || 0) + 1;
console.log(`seed ${seed}: wrote ${out.length} levels in ${((Date.now() - t0) / 1000) | 0}s`, hist);
