// Grows the seeds of Endless' Masters into web/src/escape/core/seeds.js (core/seeded.js says what they are for).
//   node tools/escape/build-seeds.mjs [--workers 4] [--minutes 5]   keeps the seeds there are and fills up what is missing
//   node tools/escape/build-seeds.mjs --fresh                       starts over
// Runs at below-normal priority.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { drawFeatures, FEATURES } from '../../web/src/escape/core/features.js';
import { change, draftOf, generate, idle, toLevel } from '../../web/src/escape/core/generator.js';
import { layoutOf } from '../../web/src/escape/core/level.js';
import { makeRng } from '../../web/src/escape/core/random.js';
import { BAND, inBand, STATES, weigh } from '../../web/src/escape/core/seeded.js';

try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* run as is */ }
/** How many seeds have no extra, one certain extra alone, and extras as drawn. */
const PLAIN = 12, ALONE = 4, MIXED = 48;
const SEARCH_MS = 6000, GROW_MS = 40000, STALL_MS = 12000;

/** Grows a level of the band with exactly these extras, or null. */
function grow(features, seed) {
  const g = generate({ tier: 5, features, seed, timeMs: SEARCH_MS, maxStates: 30000 });
  if (!g || !features.every((f) => g.rating.features.includes(f))) return null;
  const rng = makeRng(seed ^ 0x9e3779b9), t0 = Date.now(), aim = BAND.from + 1 + rng() * 9;
  let D = draftOf(g.level), cur = weigh(g.level, 45000);
  let best = cur?.tough ?? 0, since = t0;
  while (cur && Date.now() - t0 < GROW_MS && Date.now() - since < STALL_MS) {
    if (cur.tough > best) { best = cur.tough; since = Date.now(); }
    if (cur.tough >= aim && cur.r.states < STATES && inBand(cur) && !idle(cur.level, cur.r, features, 60000).length) return { ...cur.level, par: cur.r.par, features: cur.rating.features };
    const next = change(D, rng), x = next && weigh(toLevel(next), 45000);
    if (!x || x.tough > BAND.to || !features.every((f) => x.rating.features.includes(f))) continue;
    if (x.tough >= cur.tough || rng() < Math.exp((x.tough - cur.tough) / 0.6)) { cur = x; D = next; }
  }
  return null;
}

if (!isMainThread) parentPort.on('message', ({ features, seed }) => parentPort.postMessage({ level: grow(features, seed) }));
else {
  const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? +args[i + 1] : d; };
  const OUT = new URL('../../web/src/escape/core/seeds.js', import.meta.url);
  const seeds = !args.includes('--fresh') && existsSync(OUT) ? [...(await import(OUT.href)).SEEDS] : [];
  const kindOf = (f) => (f.length === 1 ? f[0] : f.length ? 'mixed' : 'plain');
  const want = new Map([['plain', PLAIN], ...FEATURES.map((f) => [f, ALONE]), ['mixed', MIXED]]), have = new Map();
  for (const l of seeds) have.set(kindOf(l.features), (have.get(kindOf(l.features)) ?? 0) + 1);
  const end = Date.now() + opt('--minutes', 5) * 60000, rng = makeRng(Date.now() >>> 0);
  /** What is furthest from complete comes next. */
  const next = () => {
    const open = [...want].filter(([k, n]) => (have.get(k) ?? 0) < n);
    if (!open.length || Date.now() > end) return null;
    const total = open.reduce((n, [k, w]) => n + w - (have.get(k) ?? 0), 0);
    let r = rng() * total;
    const kind = open.find(([k, w]) => (r -= w - (have.get(k) ?? 0)) < 0)?.[0] ?? open[0][0];
    let features = kind === 'plain' ? [] : [kind];
    if (kind === 'mixed') do features = drawFeatures(rng, 5); while (features.length < 2);
    return { features, seed: Math.floor(rng() * 2 ** 31) };
  };
  const save = () => writeFileSync(fileURLToPath(OUT), `// Made by tools/escape/build-seeds.mjs: very hard boards that Endless makes its Masters from (seeded.js).\nexport const SEEDS = [\n${seeds.map((l) => JSON.stringify(l)).join(',\n')},\n];\n`);
  await Promise.all(Array.from({ length: Math.max(1, opt('--workers', 4)) }, () => new Promise((resolve) => {
    const w = new Worker(fileURLToPath(import.meta.url));
    const go = () => { const job = next(); if (job) w.postMessage(job); else { w.terminate(); resolve(); } };
    w.on('message', ({ level }) => {
      const kind = level && kindOf(level.features);
      if (level && (have.get(kind) ?? 0) < (want.get(kind) ?? 0) && !seeds.some((l) => layoutOf(l) === layoutOf(level))) { seeds.push(level); have.set(kind, (have.get(kind) ?? 0) + 1); save(); console.log(seeds.length, kind); }
      go();
    });
    w.on('error', (e) => { console.error(e); resolve(); });
    go();
  })));
  save();
  console.log(`${seeds.length} seeds; still missing: ${[...want].filter(([k, n]) => (have.get(k) ?? 0) < n).map(([k, n]) => `${k} ${n - (have.get(k) ?? 0)}`).join(', ') || 'none'}`);
}
