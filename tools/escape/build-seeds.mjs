// Grows the seeds of Endless' Masters into web/src/escape/core/seeds.js (core/seeded.js says what they are for).
//   node tools/escape/build-seeds.mjs [--workers 4] [--minutes 5]   keeps the seeds there are and fills up what is missing
//   node tools/escape/build-seeds.mjs --fresh                       starts over
// Runs at below-normal priority.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { drawFeatures, FEATURES } from '../../web/src/escape/core/features.js';
import { layoutOf } from '../../web/src/escape/core/level.js';
import { makeRng } from '../../web/src/escape/core/random.js';
import { BAND } from '../../web/src/escape/core/seeded.js';
import { graft, grow } from './grow.mjs';

try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* run as is */ }
/** How many seeds have no extra, one certain extra alone, and extras as drawn. */
const PLAIN = 12, ALONE = 4, MIXED = 48;

if (!isMainThread) parentPort.on('message', ({ features, seed, bases }) => { const aim = BAND.from + 1 + makeRng(seed)() * 9, g = bases ? graft(bases, features, seed, aim) : grow(features, seed, aim); parentPort.postMessage({ level: g && { ...g.level, par: g.par, features: g.rating.features } }); });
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
    // a kind there is nothing of yet comes first
    const kind = (open.find(([k]) => !have.get(k)) ?? open.find(([k, w]) => (r -= w - (have.get(k) ?? 0)) < 0) ?? open[0])[0];
    let features = kind === 'plain' ? [] : [kind];
    if (kind === 'mixed') do features = drawFeatures(rng, 5); while (features.length < 2);
    // from nothing, or from a seed with less on it
    return { features, seed: Math.floor(rng() * 2 ** 31), bases: features.length && rng() < 0.6 ? seeds : null };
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
