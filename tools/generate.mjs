// Generates verified levels and writes their metrics to tools/out/gen-<seed>.json.
// Usage: node tools/generate.mjs --seed 1 --count 150 [--max-states 300000] [--time 600]
import { writeFileSync, mkdirSync } from 'node:fs';
import { parseLevel } from '../games/sokoban/engine.js';
import { solve } from './solver.mjs';
import { makeRng, generateCandidate, randomConfig, randomConfigFocused } from './generator.mjs';

const arg = (name, def) => {
  const i = process.argv.indexOf('--' + name);
  return i > 0 ? Number(process.argv[i + 1]) : def;
};
const seed = arg('seed', 1);
const count = arg('count', 100);
const maxStates = arg('max-states', 300000);
const timeLimit = arg('time', 900) * 1000;
const focus = arg('focus', 0) === 1;

const rng = makeRng(seed * 7919);
const seen = new Set();
const out = [];
const stats = { tried: 0, invalid: 0, unsolvable: 0, capped: 0, trivial: 0, decorative: 0, dup: 0 };
const t0 = Date.now();

while (out.length < count && Date.now() - t0 < timeLimit) {
  const cfg = focus ? randomConfigFocused(rng) : randomConfig(rng);
  const rows = generateCandidate(rng, cfg);
  stats.tried++;
  if (!rows) { stats.invalid++; continue; }
  const key = rows.join('\n');
  if (seen.has(key)) { stats.dup++; continue; }
  seen.add(key);
  const L = parseLevel(rows);
  if (L.errors.length) { stats.invalid++; continue; }
  const r = solve(L, { maxStates });
  if (!r.solvable) { r.exhausted ? stats.unsolvable++ : stats.capped++; continue; }
  if (r.moves < 4) { stats.trivial++; continue; }
  // every special tile family on the map must actually be needed by the optimal solution
  const wanted = L.mech.filter((m) => m !== 'color');
  if (wanted.some((m) => !r.used.includes(m))) { stats.decorative++; continue; }
  out.push({ rows, par: r.moves, pushes: r.pushes, states: r.states, boxes: L.start.bp.length, used: r.used });
  if (out.length % 10 === 0) console.log(`seed ${seed}: ${out.length}/${count} (${stats.tried} tried, ${((Date.now() - t0) / 1000) | 0}s)`);
}

mkdirSync(new URL('./out/', import.meta.url), { recursive: true });
writeFileSync(new URL(`./out/gen-${seed}.json`, import.meta.url), JSON.stringify(out));
console.log(`seed ${seed}: wrote ${out.length} levels`, stats);
