// Builds server/internal/catalog/data/levels.json. Order of the list (the game unlocks levels one after another):
//   1. the hand-built levels from tools/levels/NN-*.json, in file order (see tools/levels/DESIGN.md): one chapter per
//      feature, so a new feature only shows up after a good number of levels with the ones known so far
//   2. generated levels: those already shipped stay, in their order (tools/out/ is not committed, so levels.json is
//      the only copy of them); new ones from tools/out/gen-*.json fill each difficulty up to its number, mixed (not
//      sorted by difficulty), spread evenly between the shipped ones (a level is playable once the one before it is
//      done, so this locks nothing a player reached). --fresh picks them all anew, which takes levels away from players.
//   The extra hand-built levels from tools/levels/extra.json (the former AI lab, sorted by difficulty) are mixed into
//   the finale: both lists keep their order and are spread evenly over the finale's stretch (they use the older tiles,
//   the finale levels mostly the newer ones).
// Every level is verified and rated here, so the shipped file never contains an unsolvable level, and new generated
// levels that are too much like another level (also rotated or mirrored, see tools/similar.mjs) are left out.
// Ids are permanent: hand-built levels bring theirs (tools/assign-ids.mjs), generated ones keep the id the previous
// levels.json had for the same layout.
// --replace id,id,...: those shipped generated levels are swapped, in place, for new ones of the same difficulty from
// tools/out/gen-*.json (a new id each; the position stays, so nothing a player reached gets locked).
// Usage: node tools/build-levels.mjs [--hard 30] [--expert 40] [--master 30] [--fresh] [--replace id,...]
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { rate } from '../web/src/sokoban/core/endless-gen.js';
import { makeRng } from '../web/src/sokoban/core/generator.js';
import { similarLevels, TOO_SIMILAR } from './similar.mjs';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i > 0 ? Number(process.argv[i + 1]) : def; };
const QUOTA = { Hard: arg('hard', 30), Expert: arg('expert', 40), Master: arg('master', 30) };
const EXTRA = 'Extra', FINALE = 'Finale';
const CHAPTER = { basics: 'Basics', colours: 'Colours', ice: 'Ice', arrows: 'Arrows', teleporters: 'Teleporters', holes: 'Holes', doors: 'Doors', fences: 'Fences', sticky: 'Sticky', lasers: 'Lasers', 'door-tricks': 'Door tricks', paint: 'Paint', keys: 'Keys', exits: 'Exits', conveyors: 'Conveyors', deflectors: 'Deflectors', 'box-teleporters': 'Box teleporters', crumbling: 'Crumbling floor', latching: 'Latching switches', magnets: 'Magnets', finale: 'Finale' };
const MAX_STATES = 1500000;

const pad = (rows) => { const w = Math.max(...rows.map((r) => r.length)); return rows.map((r) => r.padEnd(w, '#')); };
const entry = (id, r, chapter) => ({ id, rows: r.rows, par: r.par, score: r.score, tier: r.tier, label: r.label, chapter, mech: r.used });

const target = new URL('../server/internal/catalog/data/levels.json', import.meta.url);
const shipped = existsSync(target) ? JSON.parse(readFileSync(target, 'utf8')).levels : [];
const previous = new Map(shipped.map((l) => [l.rows.join('\n'), l.id]));
const handChapters = new Set([...Object.values(CHAPTER), EXTRA]);
const keep = process.argv.includes('--fresh') ? [] : shipped.filter((l) => !handChapters.has(l.chapter));
const ri = process.argv.indexOf('--replace');
const replace = new Set(ri > 0 ? process.argv[ri + 1].split(',') : []);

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

// the extra levels (the former AI lab), mixed into the finale
const extraFile = new URL('extra.json', dir);
const extras = (existsSync(extraFile) ? JSON.parse(readFileSync(extraFile, 'utf8')) : []).map((e, i) => {
  const where = `extra.json level ${i + 1}${e.name ? ` "${e.name}"` : ''}`;
  if (!e.id) throw new Error(`${where}: no "id" (run node tools/assign-ids.mjs)`);
  const rows = pad(e.rows);
  if (seen.has(rows.join('\n'))) throw new Error(`${where}: duplicate of an earlier level`);
  seen.add(rows.join('\n'));
  const r = rate(rows, MAX_STATES);
  if (!r) throw new Error(`${where}: invalid or not solvable`);
  if (e.want && e.want !== r.label) { warnings++; console.warn(`${where}: wanted ${e.want}, rated ${r.label} (${r.score})`); }
  return entry(e.id, r, EXTRA);
});
// mixed into the finale: finale level i of K sits at (i + 1/2) / K of the way, extra level j of m at (j + 1/2) / m;
// at the same point the finale level goes first
{
  const first = levels.findIndex((l) => l.chapter === FINALE);
  const at = first < 0 ? levels.length : first;
  const rest = levels.splice(at), finale = rest.filter((l) => l.chapter === FINALE);
  const K = finale.length, m = extras.length;
  const mixed = [...finale.map((l, i) => ({ l, k: (2 * i + 1) * m, o: 0 })), ...extras.map((l, j) => ({ l, k: (2 * j + 1) * K, o: 1 }))]
    .sort((a, b) => a.k - b.k || a.o - b.o);
  levels.push(...mixed.map((x) => x.l), ...rest.filter((l) => l.chapter !== FINALE));
}

// 2. generated: first the shipped ones, rated again
const kept = [];
for (const l of keep) {
  if (replace.has(l.id)) { kept.push({ id: l.id, label: l.label, replace: true }); continue; }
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
// leave out pool levels too much like a level already in the list or like an earlier pool level (also rotated or
// mirrored): a player should not meet the same puzzle twice
if (pool.length) {
  const have = [...levels, ...kept.filter((k) => k.r)].map((l) => ({ rows: l.rows ?? l.r.rows }));
  const all = [...have, ...pool.map((r, i) => ({ rows: r.rows, pool: i + 1 }))];
  const drop = new Set();
  for (const p of similarLevels(all, { min: TOO_SIMILAR, only: (a, b) => a.pool || b.pool })) {
    const later = p.a.pool && p.b.pool ? (p.a.pool > p.b.pool ? p.a : p.b) : p.a.pool ? p.a : p.b;
    const other = later === p.a ? p.b : p.a;
    if (!drop.has(other.pool)) drop.add(later.pool);
  }
  if (drop.size) console.log(`${drop.size} generated level(s) left out: too similar to another level`);
  for (const i of [...drop].sort((a, b) => b - a)) pool.splice(i - 1, 1);
}
// count pool levels of one difficulty, round-robin over the feature combinations, the highest rated of each first;
// they leave the pool
const take = (label, count) => {
  const groups = new Map();
  for (const r of pool.filter((r) => r.label === label).sort((a, b) => b.score - a.score)) {
    const key = r.used.slice().sort().join('+');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  const got = [];
  while (got.length < count && [...groups.values()].some((g) => g.length)) {
    for (const g of groups.values()) if (g.length && got.length < count) got.push(g.shift());
  }
  for (const r of got) pool.splice(pool.indexOf(r), 1);
  return got;
};
// replacements first, in place
for (const k of kept) {
  if (!k.replace) continue;
  const [r] = take(k.label, 1);
  if (!r) throw new Error(`no new ${k.label} level in tools/out to replace ${k.id} with`);
  console.log(`replaced ${k.id} (${k.label})`);
  k.id = randomUUID(); k.r = r; delete k.replace;
}
const picked = [];
for (const [label, wanted] of Object.entries(QUOTA)) {
  const have = kept.filter((k) => k.r.label === label).length;
  const quota = Math.max(0, wanted - have);
  const got = take(label, quota);
  if (got.length < quota) { warnings++; console.warn(`only ${have + got.length} of ${wanted} generated ${label} levels available`); }
  picked.push(...got);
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

const extra = extras.length;

writeFileSync(target, JSON.stringify({ version: 4, levels }));

const hist = {}, mech = {};
for (const l of levels) { hist[l.label] = (hist[l.label] || 0) + 1; for (const m of l.mech) mech[m] = (mech[m] || 0) + 1; }
console.log(`wrote ${levels.length} levels (${handBuilt} hand-built, ${levels.length - handBuilt - extra} generated, ${extra} extra)`, hist, 'mechanics used:', mech);
if (warnings) console.log(`${warnings} warning(s)`);
