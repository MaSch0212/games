// Builds server/internal/catalog/data/levels.json. Order of the list (the game unlocks levels one after another):
//   1. the hand-built levels from tools/levels/NN-*.json, in file order (see tools/levels/DESIGN.md): one chapter per
//      feature, so a new feature only shows up after a good number of levels with the ones known so far
//   2. generated levels: those already shipped stay, in their order (tools/out/ is not committed, so levels.json is
//      the only copy of them); new ones from tools/out/gen-*.json fill each difficulty up to its number, mixed (not
//      sorted by difficulty), spread evenly between the shipped ones (a level is playable once the one before it is
//      done, so this locks nothing a player reached). --fresh picks them all anew, which takes levels away from players.
// Every level is verified and rated here, so the shipped file never contains an unsolvable level.
// Ids are permanent: hand-built levels bring theirs (tools/assign-ids.mjs), generated ones keep the id the previous
// levels.json had for the same layout.
// Usage: node tools/build-levels.mjs [--hard 30] [--expert 40] [--master 30] [--fresh]
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { rate } from '../web/src/sokoban/core/endless-gen.js';
import { makeRng } from '../web/src/sokoban/core/generator.js';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i > 0 ? Number(process.argv[i + 1]) : def; };
const QUOTA = { Hard: arg('hard', 30), Expert: arg('expert', 40), Master: arg('master', 30) };
const CHAPTER = { basics: 'Basics', colours: 'Colours', ice: 'Ice', arrows: 'Arrows', teleporters: 'Teleporters', holes: 'Holes', doors: 'Doors', fences: 'Fences', sticky: 'Sticky', lasers: 'Lasers', 'door-tricks': 'Door tricks', paint: 'Paint', keys: 'Keys', exits: 'Exits', conveyors: 'Conveyors', deflectors: 'Deflectors', 'box-teleporters': 'Box teleporters', crumbling: 'Crumbling floor', latching: 'Latching switches', magnets: 'Magnets', finale: 'Finale' };
const MAX_STATES = 1500000;

const pad = (rows) => { const w = Math.max(...rows.map((r) => r.length)); return rows.map((r) => r.padEnd(w, '#')); };
const entry = (id, r, chapter) => ({ id, rows: r.rows, par: r.par, score: r.score, tier: r.tier, label: r.label, chapter, mech: r.used });

const target = new URL('../server/internal/catalog/data/levels.json', import.meta.url);
const shipped = existsSync(target) ? JSON.parse(readFileSync(target, 'utf8')).levels : [];
const previous = new Map(shipped.map((l) => [l.rows.join('\n'), l.id]));
const handChapters = new Set(Object.values(CHAPTER));
const keep = process.argv.includes('--fresh') ? [] : shipped.filter((l) => !handChapters.has(l.chapter));

const levels = [], seen = new Set();
let warnings = 0;

// 1. hand-built
const dir = new URL('./levels/', import.meta.url);
const counters = {};
for (const f of readdirSync(dir).filter((f) => /^\d\d-.*\.json$/.test(f)).sort()) {
  const slug = f.replace(/^\d\d-/, '').replace(/(-[a-z])?\.json$/, '');
  if (!CHAPTER[slug]) throw new Error(`${f}: unknown chapter`);
  for (const e of JSON.parse(readFileSync(new URL(f, dir), 'utf8'))) {
    const n = (counters[slug] = (counters[slug] || 0) + 1);
    const id = e.id, name = `${slug}-${String(n).padStart(2, '0')}`;
    if (!id) throw new Error(`${f} level ${n}: no "id" (run node tools/assign-ids.mjs)`);
    const rows = pad(Array.isArray(e) ? e : e.rows);
    const r = rate(rows, MAX_STATES);
    if (!r) throw new Error(`${f} level ${n}: invalid or not solvable`);
    if (seen.has(rows.join('\n'))) throw new Error(`${f} level ${n}: duplicate of an earlier level`);
    seen.add(rows.join('\n'));
    if (e.want && e.want !== r.label) { warnings++; console.warn(`${name}: wanted ${e.want}, rated ${r.label} (${r.score})`); }
    levels.push(entry(id, r, CHAPTER[slug]));
  }
}
const handBuilt = levels.length;

// 2. generated: first the shipped ones, rated again
const kept = [];
for (const l of keep) {
  const layout = l.rows.join('\n');
  if (seen.has(layout)) { warnings++; console.warn(`shipped level ${l.id} now repeats a hand-built one, left out`); continue; }
  seen.add(layout);
  const r = rate(l.rows, MAX_STATES);
  if (!r) { warnings++; console.warn(`shipped level ${l.id}: no longer solvable (a rule changed), left out`); continue; }
  kept.push({ id: l.id, r });
}

// then new ones: per difficulty the levels with the most variety in features, then mixed
const out = new URL('./out/', import.meta.url);
const pool = [];
if (existsSync(out)) {
  for (const f of readdirSync(out).filter((f) => /^gen-.*\.json$/.test(f)).sort()) {
    for (const g of JSON.parse(readFileSync(new URL(f, out), 'utf8'))) {
      if (seen.has(g.rows.join('\n'))) continue;
      seen.add(g.rows.join('\n'));
      const r = rate(g.rows, MAX_STATES);
      if (r) pool.push(r);
    }
  }
}
const picked = [];
for (const [label, wanted] of Object.entries(QUOTA)) {
  const have = kept.filter((k) => k.r.label === label).length;
  const quota = Math.max(0, wanted - have);
  // round-robin over the feature combinations, the highest rated of each first
  const groups = new Map();
  for (const r of pool.filter((r) => r.label === label).sort((a, b) => b.score - a.score)) {
    const key = r.used.slice().sort().join('+');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  const take = [];
  while (take.length < quota && [...groups.values()].some((g) => g.length)) {
    for (const g of groups.values()) if (g.length && take.length < quota) take.push(g.shift());
  }
  if (take.length < quota) { warnings++; console.warn(`only ${have + take.length} of ${wanted} generated ${label} levels available`); }
  picked.push(...take);
}
// a fixed shuffle, so rebuilding with the same pool keeps the order
picked.sort((a, b) => (a.rows.join('') < b.rows.join('') ? -1 : 1));
const rng = makeRng(2026);
for (let i = picked.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [picked[i], picked[j]] = [picked[j], picked[i]]; }
// new level j of m goes after shipped level floor((j + 1) * K / (m + 1)) of K
let next = 0;
picked.forEach((r, j) => {
  const until = Math.floor(((j + 1) * kept.length) / (picked.length + 1));
  for (; next < until; next++) levels.push(entry(kept[next].id, kept[next].r, kept[next].r.label));
  levels.push(entry(previous.get(r.rows.join('\n')) ?? randomUUID(), r, r.label));
});
for (; next < kept.length; next++) levels.push(entry(kept[next].id, kept[next].r, kept[next].r.label));

writeFileSync(target, JSON.stringify({ version: 4, levels }));

const hist = {}, mech = {};
for (const l of levels) { hist[l.label] = (hist[l.label] || 0) + 1; for (const m of l.mech) mech[m] = (mech[m] || 0) + 1; }
console.log(`wrote ${levels.length} levels (${handBuilt} hand-built, ${levels.length - handBuilt} generated)`, hist, 'mechanics used:', mech);
if (warnings) console.log(`${warnings} warning(s)`);
