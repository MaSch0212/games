// Makes the Jewels campaign, server/internal/catalog/data/jewels.json, a level for each slot of core/campaign.js.
//   node tools/jewels/build-levels.mjs            keeps the levels whose slot is the same and whose solution still wins;
//                                                 their star lines and special jewels are worked out anew (rate)
//   node tools/jewels/build-levels.mjs --fresh    makes every level anew (new ids: results on the old ones are lost)
//   --cores N                                     so many workers (default: all cores but two)
// Each slot has seeds of its own, so the result does not depend on the number of workers.
import { readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { campaignSlots } from '../../web/src/jewels/core/campaign.js';
import { isWon, loadLevel } from '../../web/src/jewels/core/engine.js';
import { luck, PUZZLE_LUCK, rate, wonAtOnce } from '../../web/src/jewels/core/generator.js';
import { hash, make } from '../../web/src/jewels/core/make.js';
import { replay } from '../../web/src/jewels/core/solver.js';

const slots = campaignSlots();
/** Its solution wins, no single move does, and a puzzle takes thought. */
const wins = (l) => { const L = loadLevel(l), end = replay(L, l.solution); return !!end && isWon(L, end) && (l.goals.clear ? luck(l) <= PUZZLE_LUCK[l.tier - 1] : !wonAtOnce(L)); };
const looks = (l) => l.rows.join('/') + JSON.stringify(l.goals) + (l.rows.some((r) => r.includes('*')) ? l.seed : '');
const build = (i, seen) => make({ ...slots[i], seed: hash(`jewels-campaign-${i}`), tries: 400, taken: (l) => seen.has(looks(l)) });

if (!isMainThread) parentPort.on('message', ({ i, was }) => parentPort.postMessage({ i, level: was ? { ...was, ...rate(loadLevel(was), was.moves, was.tier) } : build(i, new Set()) }));
else {
  const OUT = fileURLToPath(new URL('../../server/internal/catalog/data/jewels.json', import.meta.url));
  let old = [];
  try { old = JSON.parse(readFileSync(OUT, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const at = process.argv.indexOf('--cores'), cores = at > 0 ? Number(process.argv[at + 1]) : Math.max(1, os.availableParallelism() - 2);
  const levels = slots.map((slot, i) => {
    const was = old[i];
    return !process.argv.includes('--fresh') && was && was.chapter === slot.chapter && was.tier === slot.tier && was.features.join() === slot.features.join() && wins(was) ? was : null;
  });
  const kept = levels.filter(Boolean).length, open = levels.flatMap((was, i) => (was?.goals.clear ? [] : [{ i, was }]));
  await Promise.all(Array.from({ length: Math.min(cores, open.length) }, () => new Promise((done, fail) => {
    const worker = new Worker(new URL(import.meta.url));
    const next = () => { const job = open.shift(); if (!job) void worker.terminate().then(done); else worker.postMessage(job); };
    worker.on('message', ({ i, level }) => { levels[i] = level; next(); });
    worker.on('error', fail);
    next();
  })));
  const seen = new Set();
  levels.forEach((l, i) => {
    let level = l;
    if (level && seen.has(looks(level))) level = build(i, seen); // two slots found the same one (puzzles)
    if (!level || !wins(level)) throw new Error(`no level for slot ${i + 1}: tier ${slots[i].tier}, ${slots[i].features.join('+') || 'plain'}`);
    seen.add(looks(level));
    levels[i] = level.id ? level : { id: 'j' + hash(looks(level)).toString(36), chapter: slots[i].chapter, ...level };
  });
  if (new Set(levels.map((l) => l.id)).size !== levels.length) throw new Error('two levels have the same id');
  writeFileSync(OUT, '[\n' + levels.map((l) => JSON.stringify(l)).join(',\n') + '\n]\n');
  console.log(`${levels.length} levels, ${kept} kept`);
}
