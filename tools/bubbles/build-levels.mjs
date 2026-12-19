// Generates the Bubbles campaign into server/internal/catalog/data/bubbles.json (docs/bubbles-generator.md, "The design"). The
// chapters (core/features.js campaignSlots): the basics, one chapter per special feature (stones, blasts, row breakers,
// rainbows, pegs: a tutorial level, then Easy to Expert, the last two mixed with an earlier feature), the challenge
// (Hard to Master); big bombs in some levels of the second half.
//   node tools/bubbles/build-levels.mjs            keeps the levels already there whose solution still replays
//   node tools/bubbles/build-levels.mjs --fresh    starts over (changes every level and its id)
//   node tools/bubbles/build-levels.mjs --redo blast   makes the levels with that feature (chapter or mix) anew, keeps the rest
// How: a pool of accepted candidates per kind of slot (tier, feature, mix, bomb, tutorial; PER_SLOT per open slot),
// made in parallel (worker_threads, pool.mjs) with the light judge; the campaign assembled from it in play order for
// variety (assemble.mjs); every chosen level finished (wide beam for par, full judge, the special tests again) and
// the ones that fail replaced, up to ROUNDS rounds; then written in play order.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initialState, loadLevel, shoot, swapped } from '../../web/src/bubbles/core/engine.js';
import { campaignSlots } from '../../web/src/bubbles/core/features.js';
import { assemble, keyOf } from './assemble.mjs';
import { fingerprint } from './fingerprint.mjs';
import { createPool, TIGHT_BEAM } from './pool.mjs';

const OUT = fileURLToPath(new URL('../../server/internal/catalog/data/bubbles.json', import.meta.url));
/** Accepted candidates wanted per open slot of a kind. */
const PER_SLOT = 5;
/** Candidates tried per kind before it gives up (a kind that runs dry is reported). */
const MAX_TRIES = 2500;
/** Seeds per task sent to a worker. */
const BATCH = 2;
const ROUNDS = 6;

const idOf = (rows, seed) => {
  let h = 2166136261;
  for (const ch of rows.join('/') + seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return 'b' + (h >>> 0).toString(36);
};
const kindOf = (s) => [s.tier, s.feature ?? '-', s.mix ?? '-', s.bomb ? 'bomb' : '-', s.tutorial ? 'tut' : '-', s.stones === false ? 'nostone' : '-'].join('|');
const optsOf = (s) => ({ feature: s.feature ?? null, mix: s.mix ?? null, bomb: !!s.bomb, tutorial: !!s.tutorial, stones: s.stones !== false, heavy: s.heavy ?? false });
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);

/** Whether a stored level's solution still wins in par shots (the engine may have changed since). */
function replays(def) {
  const L = loadLevel(def);
  let st = initialState(L);
  for (const m of def.solution) {
    if (m.swap) st = swapped(st);
    const r = shoot(L, st, m.deg);
    if (!r) return false;
    st = r.state;
  }
  return st.left === 0 && st.shots === def.par;
}

const fresh = process.argv.includes('--fresh');
const redo = process.argv.includes('--redo') ? process.argv[process.argv.indexOf('--redo') + 1] : null;
const old = !fresh && existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : [];
const slots = campaignSlots(1).map((s) => ({ ...s, kind: kindOf(s) }));
const kinds = new Map();
slots.forEach((s, i) => {
  const o = old[i];
  if (o && o.chapter === s.chapter && o.tier === s.tier && o.stars && !(redo && s.kind.split('|').includes(redo)) && replays(o)) {
    s.fixed = { ...o, kind: s.kind, fp: fingerprint(o) };
    s.final = o;
    return;
  }
  if (!kinds.has(s.kind)) kinds.set(s.kind, { kind: s.kind, tier: s.tier, opts: optsOf(s), base: (kinds.size + 1) * 1000003, slots: 0, need: 0, tried: 0, seed: 0, inFlight: 0, all: [], pool: [], ms: [], why: {} });
  const k = kinds.get(s.kind);
  k.slots++;
  k.need += PER_SLOT;
});
console.log(`${slots.length} slots, ${slots.filter((s) => s.fixed).length} kept, ${kinds.size} kinds to fill`);

const pool = createPool();
const t0 = Date.now();
const stats = new Map(); // tier -> { tried, accepted, ms }

/**
 * Tries candidates until every kind has `need` accepted ones (or MAX_TRIES). Seeds go out in order and every one sent
 * is finished, so the pool (the first `need` accepted by seed) does not depend on the timing: a build is repeatable.
 */
async function fill() {
  const open = () => [...kinds.values()].filter((k) => k.all.length < k.need && k.tried < MAX_TRIES);
  let running = 0, done = 0;
  await new Promise((resolve) => {
    const launch = () => {
      while (running < pool.size * 2) {
        // the kind furthest from its need, counting what is on its way
        const k = open().sort((a, b) => (a.all.length + a.inFlight * 0.2) / a.need - (b.all.length + b.inFlight * 0.2) / b.need)[0];
        if (!k) break;
        const seeds = Array.from({ length: BATCH }, () => k.base + k.seed++);
        k.tried += BATCH;
        k.inFlight = (k.inFlight ?? 0) + 1;
        running++;
        pool.run('candidates', k.tier, seeds, k.opts).then((rs) => {
          running--;
          k.inFlight--;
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
          if (++done % 50 === 0) {
            const left = [...kinds.values()].filter((x) => x.all.length < x.need).map((x) => `${x.kind} ${x.all.length}/${x.need}`);
            console.log(`${Math.round((Date.now() - t0) / 1000)} s: ${left.length} kinds open ${left.slice(0, 6).join(', ')}`);
          }
          if (!open().length && !running) resolve();
          else launch();
        });
      }
      if (!running) resolve();
    };
    launch();
  });
  for (const k of kinds.values()) k.pool = k.all.sort((a, b) => a.seed - b.seed).slice(0, k.need);
  for (const k of kinds.values()) if (k.pool.length < k.slots) console.log(`kind ${k.kind}: only ${k.pool.length} accepted of ${k.tried} tried`, JSON.stringify(k.why));
}

await fill();
const tPool = Date.now() - t0;
console.log(`pool: ${[...kinds.values()].reduce((a, k) => a + k.pool.length, 0)} accepted in ${Math.round(tPool / 1000)} s`);

// ---- assemble, finish, replace what fails ----
const finals = new Map(), exclude = new Set();
let camp = [];
for (let round = 0; round < ROUNDS; round++) {
  camp = assemble(slots, [...kinds.values()].flatMap((k) => k.pool), { exclude });
  const missing = slots.filter((s, i) => !camp[i]);
  if (missing.length) {
    console.log(`round ${round}: pool ran dry for ${missing.map((s) => s.kind).join(', ')}: more candidates`);
    for (const s of missing) { const k = kinds.get(s.kind); k.need = k.all.length + PER_SLOT; k.tried = Math.min(k.tried, MAX_TRIES - 200); }
    await fill();
    continue;
  }
  const todo = camp.map((c, i) => [c, slots[i]]).filter(([c, s]) => !s.fixed && !finals.has(keyOf(c)));
  if (!todo.length) break;
  const t1 = Date.now();
  const res = await Promise.all(todo.map(([c, s]) => pool.run('finalize', { ...c.level, tier: s.tier }, optsOf(s))));
  todo.forEach(([c], i) => { finals.set(keyOf(c), res[i]); if (!res[i].ok) exclude.add(keyOf(c)); });
  const bad = res.filter((r) => !r.ok);
  console.log(`round ${round}: finished ${res.length} in ${Math.round((Date.now() - t1) / 1000)} s, dropped ${bad.length}`, JSON.stringify(bad.map((r) => r.why.join('+'))));
  if (!bad.length) break;
}
await pool.close();

const levels = [];
camp.forEach((c, i) => {
  const s = slots[i];
  if (s.fixed) { levels.push(s.final); return; }
  const f = finals.get(keyOf(c));
  if (!f?.ok) throw new Error(`slot ${i} (${s.kind}): no level passed the final judge`);
  const lv = f.level;
  levels.push({
    id: idOf(lv.rows, lv.seed), chapter: s.chapter, tier: s.tier, seed: lv.seed, cols: lv.cols, rows: lv.rows, ...(lv.pegs ? { pegs: lv.pegs } : {}), ...(lv.goal ? { goal: lv.goal } : {}), ...(lv.powers ? { powers: true } : {}),
    par: lv.par, shots: lv.shots, points: lv.points, stars: lv.stars, solution: lv.solution, beam: TIGHT_BEAM, q: lv.q, ceil: lv.ceil,
    shapes: lv.shapes, motifs: lv.motifs,
  });
  s.final = lv; s.check = f.check; s.parPool = f.parPool;
});
if (new Set(levels.map((l) => l.id)).size !== levels.length) throw new Error('two levels with one id');
writeFileSync(OUT, '[\n' + levels.map((l) => '  ' + JSON.stringify(l)).join(',\n') + '\n]\n');

// ---- the numbers of this build ----
console.log(`${levels.length} levels -> ${OUT} in ${Math.round((Date.now() - t0) / 1000)} s (pool ${Math.round(tPool / 1000)} s)`);
console.log('tier | candidates | accepted | ms per candidate | levels | par | shots - par | casual win / 3* / 2* (32 games)');
for (let t = 1; t <= 5; t++) {
  const st = stats.get(t) ?? { tried: 0, accepted: 0, ms: [] };
  const mine = slots.filter((s) => s.tier === t && s.check);
  const L = levels.filter((l) => l.tier === t);
  console.log(`${t} | ${st.tried} | ${st.accepted} (${Math.round((100 * st.accepted) / Math.max(1, st.tried))} %) | ${Math.round(mean(st.ms))} | ${L.length} | ${mean(L.map((l) => l.par)).toFixed(1)}`
    + ` | ${mean(L.map((l) => l.shots - l.par)).toFixed(1)} | ${mean(mine.map((s) => s.check.win)).toFixed(2)} / ${mean(mine.map((s) => s.check.three)).toFixed(2)} / ${mean(mine.map((s) => s.check.two)).toFixed(2)}`);
}
