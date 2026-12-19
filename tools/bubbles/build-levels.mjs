// Generates the Bubbles campaign into server/internal/catalog/data/bubbles.json, with the solutions in
// tools/bubbles/levels/solutions.json (docs/bubbles-generator.md, "The campaign of 2130 levels"). The layout is
// core/features.js campaignSlots: 17 chapters (the basics, every special, the fireflies, the power meter), each three
// levels built by hand (tools/bubbles/levels/tutorials.built.json, made by tools/bubbles/hand.mjs) and twelve
// generated ones; then 75 waves of 25 levels with every special mixed. The tiers add up to three times Sokoban's.
//   node tools/bubbles/build-levels.mjs            keeps the levels already there whose slot is the same and whose
//                                                  solution still replays
//   node tools/bubbles/build-levels.mjs --fresh    starts over (changes every level and its id)
//   node tools/bubbles/build-levels.mjs --redo blast   makes the levels with that special anew, keeps the rest
//   --limit N   only the first N slots (a quick try; writes nothing)
//   --cores N   N workers (default: every core but one); the build runs at below normal priority either way
// A stopped build picks up where it was: every candidate and finished level is kept in tools/bubbles/.cache/ under
// a hash of the generator's code (a change of the code starts a new cache); --nocache ignores it.
// How: a pool of accepted candidates per kind of slot (tier, specials, goal, power meter, heavy, tall; PER_SLOT per
// open slot), made in parallel (worker_threads, pool.mjs) with the light judge; a kind that runs dry falls back to
// its slots' simpler variants (slot.alts); the campaign assembled from the pool in play order for variety
// (assemble.mjs); every chosen level finished (wide beam for par, full judge, the special tests again) and the ones
// that fail replaced, up to ROUNDS rounds; then written in play order.
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { initialState, loadLevel, shoot, swapped } from '../../web/src/bubbles/core/engine.js';
import { campaignSlots, CHAPTERS } from '../../web/src/bubbles/core/features.js';
import { assemble, keyOf } from './assemble.mjs';
import { fingerprint } from './fingerprint.mjs';
import { createPool } from './pool.mjs';

const OUT = fileURLToPath(new URL('../../server/internal/catalog/data/bubbles.json', import.meta.url));
const SOLUTIONS = fileURLToPath(new URL('./levels/solutions.json', import.meta.url));
const HAND = fileURLToPath(new URL('./levels/tutorials.built.json', import.meta.url));
/** Accepted candidates wanted per open slot of a kind: more choice in the chapters, where kinds repeat. */
const PER_SLOT = { chapter: 4, wave: 2 };
/** Candidates tried per open slot of a kind before it falls back to the slots' simpler variants. */
const TRIES_PER_SLOT = 70;
/** Seeds per task sent to a worker. */
const BATCH = 2;
const ROUNDS = 20;

const idOf = (rows, seed) => {
  let h = 2166136261;
  for (const ch of rows.join('/') + seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return 'b' + (h >>> 0).toString(36);
};
const kindOf = (s) => [s.tier, s.specials.join('+') || '-', s.goal ?? '-', s.powers ? 'P' : '-', s.heavy ? 'H' : '-', s.tall,
  s.stones === false ? 'nostone' : '-', s.tutorial ? 'tut' : '-'].join('|');
const optsOf = (s) => ({ specials: s.specials, goal: s.goal ?? null, powers: !!s.powers, heavy: !!s.heavy, tall: s.tall ?? 1, stones: s.stones !== false, tutorial: !!s.tutorial });
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const arg = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null);

/** Whether a level's solution wins in par shots (the engine may have changed since). */
function replays(def, solution) {
  const L = loadLevel(def);
  let st = initialState(L);
  for (const m of solution) {
    if (m.swap) st = swapped(st);
    const r = shoot(L, st, m.deg);
    if (!r) return false;
    st = r.state;
  }
  return st.left === 0 && st.shots === def.par; // with fireflies, left counts them
}

// a build takes the machine's cores for an hour: below normal priority, so the computer stays usable meanwhile
// (the workers are threads of this process)
try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* not allowed here: run as is */ }

const fresh = process.argv.includes('--fresh');
const redo = arg('--redo');
const limit = arg('--limit') ? +arg('--limit') : null;
const old = !fresh && existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : [];
const oldSol = !fresh && existsSync(SOLUTIONS) ? JSON.parse(readFileSync(SOLUTIONS, 'utf8')) : {};
const hand = existsSync(HAND) ? JSON.parse(readFileSync(HAND, 'utf8')).levels : [];
const handOf = (chapter, k) => hand.filter((h) => h.chapter === chapter)[k];

let slots = campaignSlots(1);
if (limit) slots = slots.slice(0, limit);
// the hand-built levels; without them (not built yet) a chapter's first levels are generated tutorials
slots = slots.map((s) => {
  if (s.hand == null) return { ...s, kind: kindOf(s) };
  const h = handOf(s.chapter, s.hand);
  if (h) return { ...s, kind: 'hand|' + s.chapter + '|' + s.hand, handLevel: h };
  console.log(`no hand-built level ${s.chapter} ${s.hand + 1}: a generated tutorial instead`);
  const own = CHAPTERS.indexOf(s.chapter) > 0 && !['firefly', 'powers'].includes(s.chapter) ? [s.chapter] : [];
  const t = { ...s, specials: own, goal: s.chapter === 'firefly' ? 'fireflies' : null, powers: s.chapter === 'powers', heavy: false, tall: 1, stones: s.chapter !== 'basics', tutorial: own.length > 0, alts: [] };
  return { ...t, kind: kindOf(t) };
});
const missingHand = CHAPTERS.flatMap((c) => [0, 1, 2].filter((k) => !handOf(c, k)).map((k) => c + ' ' + (k + 1)));

const kinds = new Map();
const addKind = (s) => {
  if (!kinds.has(s.kind)) kinds.set(s.kind, { kind: s.kind, tier: s.tier, opts: optsOf(s), base: (kinds.size + 1) * 1000003, slots: 0, need: 0, tried: 0, maxTries: 0, seed: 0, inFlight: 0, all: [], pool: [], ms: [], why: {} });
  const k = kinds.get(s.kind);
  k.slots++;
  k.need += s.wave ? PER_SLOT.wave : PER_SLOT.chapter;
  k.maxTries += TRIES_PER_SLOT;
};
slots.forEach((s, i) => {
  if (s.handLevel) {
    const h = s.handLevel;
    const lv = { cols: h.cols, rows: h.rows, seed: h.seed, ...(h.pegs ? { pegs: h.pegs } : {}), ...(h.goal ? { goal: h.goal } : {}), ...(h.powers ? { powers: true } : {}), tier: 1, par: h.par, shots: h.shots, points: h.points, stars: h.stars, solution: h.solution };
    s.fixed = { kind: s.kind, seed: h.seed, chapter: s.chapter, tier: 1, fp: fingerprint(lv), level: lv };
    s.final = lv;
    return;
  }
  const o = old[i];
  const sol = o && oldSol[o.id];
  if (o && sol && sol.kind === s.kind && o.chapter === s.chapter && o.tier === s.tier && !(redo && s.specials.includes(redo)) && replays(o, sol.solution)) {
    const lv = { ...o, solution: sol.solution };
    s.fixed = { kind: s.kind, seed: o.seed, chapter: s.chapter, tier: s.tier, fp: fingerprint(lv), motifs: sol.motifs, level: lv };
    s.final = lv;
    return;
  }
  addKind(s);
});
console.log(`${slots.length} slots, ${slots.filter((s) => s.handLevel).length} by hand, ${slots.filter((s) => s.fixed && !s.handLevel).length} kept, ${kinds.size} kinds to fill`);

const pool = createPool(arg('--cores') ? Math.max(1, +arg('--cores')) : undefined);

// ---- the cache: what a candidate or a finishing gave, by its kind and seed (it depends on nothing else) ----
const CORE = fileURLToPath(new URL('../../web/src/bubbles/core/', import.meta.url));
const version = createHash('sha256');
for (const f of readdirSync(CORE).filter((f) => f.endsWith('.js')).sort()) version.update(f).update(readFileSync(CORE + f));
version.update(readFileSync(fileURLToPath(new URL('./pool.mjs', import.meta.url)))); // what makes and finishes a level (the assembly only chooses)
const CACHE_DIR = fileURLToPath(new URL('./.cache/', import.meta.url));
const CACHE = CACHE_DIR + version.digest('hex').slice(0, 16) + '.jsonl';
const cache = new Map();
if (!process.argv.includes('--nocache')) {
  mkdirSync(CACHE_DIR, { recursive: true });
  if (existsSync(CACHE)) for (const line of readFileSync(CACHE, 'utf8').split('\n')) if (line) { const x = JSON.parse(line); cache.set(x.key, x.r); }
  console.log(`cache ${CACHE}: ${cache.size} results`);
}
const remember = (key, r) => { if (!process.argv.includes('--nocache')) { cache.set(key, r); appendFileSync(CACHE, JSON.stringify({ key, r }) + '\n'); } };
const t0 = Date.now();
const stats = new Map(); // tier -> { tried, accepted, ms }

/**
 * Tries candidates until every kind has `need` accepted ones (or its maxTries). Seeds go out in order and every one
 * sent is finished, so the pool (the first `need` accepted by seed) does not depend on the timing: repeatable.
 */
async function fill() {
  const open = () => [...kinds.values()].filter((k) => k.slots > 0 && k.all.length < k.need && k.tried < k.maxTries);
  /** A batch's results into its kind's pool and the numbers. */
  const take = (k, rs) => {
    for (const r of rs) {
      const st = stats.get(k.tier) ?? { tried: 0, accepted: 0, ms: [] };
      stats.set(k.tier, st);
      st.tried++; st.ms.push(r.ms); k.ms.push(r.ms);
      for (const w of r.why) k.why[w] = (k.why[w] ?? 0) + 1;
      if (!r.ok) continue;
      st.accepted++;
      const lv = r.level;
      k.all.push({ kind: k.kind, tier: k.tier, seed: r.seed, q: lv.q, fp: fingerprint(lv, r.s), motifs: lv.motifs, shapes: lv.shapes, ceil: lv.ceil, top1: r.s.top1, drop: r.s.dropShare, level: lv });
    }
  };
  let running = 0, done = 0;
  await new Promise((resolve) => {
    const launch = () => {
      while (running < pool.size * 2) {
        const k = open().sort((a, b) => (a.all.length + a.inFlight * 0.2) / a.need - (b.all.length + b.inFlight * 0.2) / b.need)[0];
        if (!k) break;
        const seeds = Array.from({ length: BATCH }, () => k.base + k.seed++);
        k.tried += BATCH;
        const hit = seeds.map((sd) => cache.get(`c|${k.kind}|${sd}`));
        if (hit.every(Boolean)) { take(k, hit); continue; } // from an earlier, stopped build
        k.inFlight++;
        running++;
        pool.run('candidates', k.tier, seeds, k.opts).then((rs) => {
          running--;
          k.inFlight--;
          for (const r of rs) remember(`c|${k.kind}|${r.seed}`, r);
          take(k, rs);
          if (++done % 200 === 0) {
            const o = open();
            console.log(`${Math.round((Date.now() - t0) / 1000)} s: ${o.length} kinds open, ${[...kinds.values()].reduce((a, x) => a + Math.min(x.all.length, x.need), 0)} of ${[...kinds.values()].reduce((a, x) => a + (x.slots ? x.need : 0), 0)} candidates`);
          }
          if (!open().length && !running) resolve();
          else launch();
        }, (e) => { console.error(e); process.exit(1); });
      }
      if (!running) resolve();
    };
    launch();
  });
  for (const k of kinds.values()) k.pool = [...k.all].sort((a, b) => a.seed - b.seed).slice(0, k.need);
}

/** Slots whose kind ran dry move to their next simpler variant; returns how many moved. */
function fallBack() {
  let moved = 0;
  for (const s of slots) {
    if (s.fixed) continue;
    const k = kinds.get(s.kind);
    if (k.all.length >= k.slots || k.tried < k.maxTries) continue;
    // this kind has fewer accepted candidates than slots: its last slots (by place) move on
    const mine = slots.filter((x) => !x.fixed && x.kind === s.kind);
    if (mine.indexOf(s) < k.all.length) continue;
    const alt = s.alts?.shift();
    if (!alt) { console.log(`slot ${slots.indexOf(s)} (${s.kind}): no simpler variant left`); continue; }
    console.log(`slot ${slots.indexOf(s)}: ${s.kind} ran dry (${k.all.length} of ${k.tried} accepted, ${JSON.stringify(k.why)}) -> ${kindOf(alt)}`);
    k.slots--; k.need -= s.wave ? PER_SLOT.wave : PER_SLOT.chapter;
    Object.assign(s, alt, { kind: kindOf(alt) });
    addKind(s);
    moved++;
  }
  return moved;
}

for (;;) {
  await fill();
  if (!fallBack()) break;
}
const tPool = Date.now() - t0;
console.log(`pool: ${[...kinds.values()].reduce((a, k) => a + k.pool.length, 0)} accepted in ${Math.round(tPool / 1000)} s`);

// ---- assemble, finish, replace what fails ----
const finals = new Map(), exclude = new Set();
let camp = [];
for (let round = 0; round < ROUNDS; round++) {
  const ta = Date.now();
  camp = assemble(slots, [...kinds.values()].flatMap((k) => k.pool), { exclude });
  console.log(`round ${round}: assembled in ${Math.round((Date.now() - ta) / 1000)} s`);
  const missing = slots.filter((s, i) => !camp[i]);
  if (missing.length) {
    console.log(`round ${round}: pool ran dry for ${missing.length} slots: more candidates`);
    for (const s of missing) { const k = kinds.get(s.kind); k.need = k.all.length + 2; k.maxTries = k.tried + TRIES_PER_SLOT; }
    for (;;) { await fill(); if (!fallBack()) break; }
    continue;
  }
  const todo = camp.map((c, i) => [c, slots[i]]).filter(([c, s]) => !s.fixed && !finals.has(keyOf(c)));
  if (!todo.length) break;
  const t1 = Date.now();
  let n = 0;
  const res = await Promise.all(todo.map(([c, s]) => {
    const key = `f|${keyOf(c)}|${s.tier}`;
    if (cache.has(key)) return cache.get(key);
    return pool.run('finalize', { ...c.level, tier: s.tier }, optsOf(s)).then((r) => {
      remember(key, r);
      if (++n % 200 === 0) console.log(`  finished ${n} of ${todo.length} in ${Math.round((Date.now() - t1) / 1000)} s`);
      return r;
    });
  }));
  todo.forEach(([c], i) => { finals.set(keyOf(c), res[i]); if (!res[i].ok) exclude.add(keyOf(c)); });
  const bad = res.filter((r) => !r.ok);
  console.log(`round ${round}: finished ${res.length} in ${Math.round((Date.now() - t1) / 1000)} s, dropped ${bad.length}`, JSON.stringify(bad.slice(0, 20).map((r) => r.why.join('+'))));
  if (!bad.length) break;
}
await pool.close();

const levels = [], solutions = {};
camp.forEach((c, i) => {
  const s = slots[i];
  let lv = s.final;
  if (!s.fixed) {
    const f = finals.get(keyOf(c));
    if (!f?.ok) throw new Error(`slot ${i} (${s.kind}): no level passed the final judge`);
    lv = f.level;
    s.check = f.check;
  }
  const id = s.fixed && !s.handLevel ? lv.id : idOf(lv.rows, lv.seed);
  levels.push({
    id, chapter: s.chapter, ...(s.wave ? { wave: s.wave } : {}), tier: s.tier, seed: lv.seed, cols: lv.cols, rows: lv.rows,
    ...(lv.pegs ? { pegs: lv.pegs } : {}), ...(lv.goal ? { goal: lv.goal } : {}), ...(lv.powers ? { powers: true } : {}),
    par: lv.par, shots: lv.shots, points: lv.points, stars: lv.stars,
  });
  solutions[id] = { kind: s.kind, solution: lv.solution, ...(lv.motifs?.length ? { motifs: lv.motifs } : {}) };
});
if (new Set(levels.map((l) => l.id)).size !== levels.length) throw new Error('two levels with one id');
if (limit) console.log(`--limit: nothing written`);
else {
  writeFileSync(OUT, '[\n' + levels.map((l) => '  ' + JSON.stringify(l)).join(',\n') + '\n]\n');
  mkdirSync(fileURLToPath(new URL('./levels/', import.meta.url)), { recursive: true });
  writeFileSync(SOLUTIONS, '{\n' + Object.entries(solutions).map(([id, x]) => `  ${JSON.stringify(id)}: ${JSON.stringify(x)}`).join(',\n') + '\n}\n');
}

// ---- the numbers of this build ----
console.log(`${levels.length} levels -> ${OUT} in ${Math.round((Date.now() - t0) / 1000)} s (pool ${Math.round(tPool / 1000)} s)`);
if (missingHand.length) console.log(`levels still to build by hand: ${missingHand.join(', ')}`);
console.log('tier | candidates | accepted | ms per candidate | levels | par | shots - par | casual win / 3* / 2* (32 games)');
for (let t = 1; t <= 5; t++) {
  const st = stats.get(t) ?? { tried: 0, accepted: 0, ms: [] };
  const mine = slots.filter((s) => s.tier === t && s.check);
  const L = levels.filter((l) => l.tier === t);
  console.log(`${t} | ${st.tried} | ${st.accepted} (${Math.round((100 * st.accepted) / Math.max(1, st.tried))} %) | ${Math.round(mean(st.ms))} | ${L.length} | ${mean(L.map((l) => l.par)).toFixed(1)}`
    + ` | ${mean(L.map((l) => l.shots - l.par)).toFixed(1)} | ${mean(mine.map((s) => s.check.win)).toFixed(2)} / ${mean(mine.map((s) => s.check.three)).toFixed(2)} / ${mean(mine.map((s) => s.check.two)).toFixed(2)}`);
}
const planned = campaignSlots(1);
const moved = slots.filter((s, i) => s.hand == null && s.kind !== kindOf(planned[i]));
console.log(`${moved.length} slots fell back to a simpler variant`);
