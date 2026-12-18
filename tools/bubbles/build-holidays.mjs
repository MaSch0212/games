// Generates the Bubbles holiday levels into web/src/bubbles/holidays.json: the same holidays, counts, difficulties
// and opening days as Sokoban's (web/src/sokoban/core/holidays.js: 24 for the big holidays, 4 on the one-day ones,
// Medium to Master; at Christmas level n opens on n December). Sokoban's are made by the server a month ahead; Bubbles
// has no generator on the server yet, so its sets are made here and shipped with the app.
//   node tools/bubbles/build-holidays.mjs                  the holidays that are on or start within a year, if missing
//   node tools/bubbles/build-holidays.mjs christmas:2026   one set (made anew)
// Each level: Endless's generator (core/endless-gen.js: a random mix of special bubbles) for its tier, seeded from its
// id, in worker threads. Sets already in the file are kept.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { generateLevel } from '../../web/src/bubbles/core/endless-gen.js';
import { HOLIDAY_DIFFICULTIES, holidayPlan, holidaysAround } from '../../web/src/sokoban/core/holidays.js';

const OUT = fileURLToPath(new URL('../../web/src/bubbles/holidays.json', import.meta.url));
const BUDGET_MS = 20000;

if (!isMainThread) {
  parentPort.on('message', ({ k, target, seed0 }) => {
    const level = generateLevel({ target, seed0, budgetMs: BUDGET_MS });
    parentPort.postMessage({ k, level });
  });
} else {
  const today = new Date().toISOString().slice(0, 10);
  const inAYear = `${+today.slice(0, 4) + 1}${today.slice(4)}`;
  const args = process.argv.slice(2).filter((a) => a.includes(':'));
  const old = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : [];
  const has = new Set(old.map((l) => `${l.holiday}:${l.year}`));
  const sets = args.length
    ? args.map((a) => { const [holiday, year] = a.split(':'); return { holiday, year: +year }; })
    : holidaysAround(today).filter((h) => h.to >= today && h.from <= inAYear && !has.has(`${h.holiday}:${h.year}`));
  const redo = new Set(sets.map((s) => `${s.holiday}:${s.year}`));
  const jobs = [];
  for (const { holiday, year } of sets) {
    for (let n = 1; ; n++) {
      let plan;
      try { plan = holidayPlan(holiday, year, n); } catch { break; }
      jobs.push({ plan, target: HOLIDAY_DIFFICULTIES.indexOf(plan.difficulty) + 2 });
    }
  }
  console.log(`${sets.map((s) => `${s.holiday} ${s.year}`).join(', ') || 'nothing to make'}: ${jobs.length} levels`);
  const out = [];
  const t0 = Date.now();
  let next = 0, done = 0;
  await new Promise((resolve) => {
    if (!jobs.length) return resolve();
    const n = Math.min(jobs.length, Math.max(1, availableParallelism() - 1));
    for (let w = 0; w < n; w++) {
      const worker = new Worker(fileURLToPath(import.meta.url));
      const feed = () => {
        if (next >= jobs.length) { void worker.terminate(); return; }
        const k = next++;
        worker.postMessage({ k, target: jobs[k].target, seed0: jobs[k].plan.seed });
      };
      worker.on('message', ({ k, level }) => {
        const { plan } = jobs[k];
        if (!level) throw new Error('no level for ' + plan.id);
        const { label, exact, tries, ...rest } = level;
        out[k] = { id: 'b' + plan.id, holiday: plan.holiday, year: plan.year, n: plan.n, from: plan.from, to: plan.to, day: plan.day, ...rest };
        if (++done % 8 === 0 || done === jobs.length) console.log(`${done}/${jobs.length} in ${Math.round((Date.now() - t0) / 1000)} s`);
        if (done === jobs.length) resolve();
        feed();
      });
      feed();
    }
  });
  const all = [...old.filter((l) => !redo.has(`${l.holiday}:${l.year}`)), ...out]
    .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : a.n - b.n));
  writeFileSync(OUT, '[\n' + all.map((l) => JSON.stringify(l)).join(',\n') + '\n]\n');
  console.log(`${all.length} levels -> ${OUT}`);
}
