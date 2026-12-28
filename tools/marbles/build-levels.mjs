// Generates the Marbles campaign into server/internal/catalog/data/marbles.json (core/campaign.js has the plan). Levels already
// there are kept by their slot's key, so a rerun only fills new or missing slots.
//   node tools/marbles/build-levels.mjs [--workers 4]           fills the missing slots
//   node tools/marbles/build-levels.mjs --redo <prefix>[,...]   makes the levels of those slots anew (a key ending in $: that one only)
//   node tools/marbles/build-levels.mjs --fresh                 makes every level anew (new ids)
//   node tools/marbles/build-levels.mjs --rerate                rates the kept levels anew and names those off their tier
// Runs at below-normal priority.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { compile } from '../../web/src/marbles/core/board.js';
import { campaignSlots } from '../../web/src/marbles/core/campaign.js';
import { rate } from '../../web/src/marbles/core/classify.js';
import { generate, PLAN } from '../../web/src/marbles/core/generator.js';
import { levelId, shape } from '../../web/src/marbles/core/level.js';
import { resultOf } from '../../web/src/marbles/core/play.js';
import { solve } from '../../web/src/marbles/core/solver.js';

try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* run as is */ }
/** Seeds tried per slot, and how wide the search for a level's par is (generator.js looks less far). */
const SEEDS = 12, BEAM = 4000;

/** The level of a slot: the first seed that is of its tier, else the nearest. */
function make(slot, index, avoid) {
  let best = null;
  for (let k = 0; k < SEEDS && !best?.exact; k++) {
    const g = generate({ tier: slot.tier, features: slot.features, aim: slot.aim, plan: slot.plan ?? PLAN[slot.tier], seed: 7919 * (index + 1) + k * 104729, timeMs: 5000 + 3000 * slot.tier, beam: 400 });
    if (g && !avoid.includes(levelId(g.level)) && (!best || (g.exact && !best.exact) || (g.exact === best.exact && g.off < best.off))) best = g;
  }
  if (!best) return null;
  const r = solve(compile(best.level), undefined, { beam: BEAM, ms: 60000, limit: Math.max(1, best.par / 3) });
  if (r.status === 'solved') best.par = resultOf(r);
  const level = shape(best);
  return { exact: best.exact, level: { id: levelId(level), slot: slot.key, chapter: slot.chapter, ...(slot.wave ? { wave: slot.wave } : {}), ...(slot.teach ? { teach: slot.teach } : {}), ...level } };
}

if (!isMainThread) {
  parentPort.on('message', ({ slot, index, avoid }) => {
    try { parentPort.postMessage({ index, ...make(slot, index, avoid) }); } catch (e) { parentPort.postMessage({ index, error: String(e?.stack ?? e) }); }
  });
} else {
  const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  const OUT = fileURLToPath(new URL('../../server/internal/catalog/data/marbles.json', import.meta.url));
  const old = !args.includes('--fresh') && existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : [];
  const slots = campaignSlots(), redo = (opt('--redo', '') || '').split(',').filter(Boolean);
  const redone = (key) => redo.some((k) => (k.endsWith('$') ? key === k.slice(0, -1) : key.startsWith(k)));
  const kept = new Map(old.filter((l) => !redone(l.slot)).map((l) => [l.slot, l]));
  if (args.includes('--rerate')) {
    for (const [key, l] of kept) {
      const B = compile(l), r = solve(B, undefined, { beam: BEAM }), g = rate(B), want = slots.find((s) => s.key === key)?.tier;
      if (r.status !== 'solved') throw new Error(`${key}: ${r.status}`);
      if (g.tier !== want) console.log(`${key}: tier ${g.tier}, asked ${want}`);
      kept.set(key, { ...l, par: resultOf(r), tier: g.tier, features: g.features });
    }
  }
  const out = slots.map((s) => kept.get(s.key) ?? null), ids = new Set(out.filter(Boolean).map((l) => l.id));
  const todo = slots.map((slot, index) => ({ slot, index })).filter(({ index }) => !out[index]).sort((a, b) => b.slot.tier - a.slot.tier);
  const total = todo.length, t0 = Date.now(), off = [];
  let done = 0;
  const save = () => writeFileSync(OUT, '[' + out.filter(Boolean).map((l) => JSON.stringify(l)).join(',\n') + ']\n');
  console.log(`${slots.length} slots, ${slots.length - total} kept, ${total} to make`);
  await Promise.all(Array.from({ length: Math.min(total, Math.max(1, +opt('--workers', 4))) }, () => new Promise((resolve) => {
    const w = new Worker(fileURLToPath(import.meta.url));
    const next = () => { const job = todo.shift(); if (!job) { w.terminate(); resolve(); } else w.postMessage({ ...job, avoid: [...ids] }); };
    w.on('message', (m) => {
      const s = slots[m.index];
      if (m.level && ids.has(m.level.id)) { todo.push({ slot: s, index: m.index }); return next(); } // another thread made the same board meanwhile
      if (m.error || !m.level) console.error(`${s.key}: ${m.error ?? 'no level'}`);
      else {
        out[m.index] = m.level;
        ids.add(m.level.id);
        if (!m.exact) off.push(s.key);
        if (++done % 10 === 0) { save(); console.log(`${done}/${total}, ${((Date.now() - t0) / 1000).toFixed(0)} s`); }
      }
      next();
    });
    next();
  })));
  save();
  console.log(`wrote ${out.filter(Boolean).length} levels; not as asked: ${off.join(' ') || 'none'}`);
}
