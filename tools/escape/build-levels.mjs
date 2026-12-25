// Generates the Escape campaign into server/internal/catalog/data/escape.json (core/campaign.js has the plan). Levels already
// there are kept by their slot's key, so a rerun only fills new or missing slots.
//   node tools/escape/build-levels.mjs [--workers 4]           fills the missing slots
//   node tools/escape/build-levels.mjs --redo <prefix>[,...]   makes the levels of those slots anew (a key ending in $: that one only)
//   node tools/escape/build-levels.mjs --fresh                 makes every level anew (new ids)
//   node tools/escape/build-levels.mjs --rerate                rates the kept levels anew and names those off their tier
// Runs at below-normal priority.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { compile } from '../../web/src/escape/core/board.js';
import { campaignSlots } from '../../web/src/escape/core/campaign.js';
import { rate } from '../../web/src/escape/core/classify.js';
import { generate, PLAN } from '../../web/src/escape/core/generator.js';
import { levelId, shape } from '../../web/src/escape/core/level.js';
import { BAND } from '../../web/src/escape/core/seeded.js';
import { solve } from '../../web/src/escape/core/solver.js';
import { SEEDS as BASES } from '../../web/src/escape/core/seeds.js';
import { graft, grow } from './grow.mjs';

try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* run as is */ }
const SEEDS = 10;
/** How often a Master is tried, and how hard (`tough`, classify.js knots) the first and the last of them are at least; every try asks a little less. */
const GROWN = 60, TOUGH = [BAND.from, 43], AIMS = [20.2, 23.5];

/** The level of a slot: the first seed that is of its tier with every extra at work, else the nearest. */
function make(slot, index, avoid) {
  let best = null;
  // a Master has several knots, as Endless' have
  const aim = TOUGH[0] + ((slot.aim - AIMS[0]) / (AIMS[1] - AIMS[0])) * (TOUGH[1] - TOUGH[0]);
  for (let k = 0; slot.tier === 5 && k < GROWN && !best; k++) {
    // from nothing at first, then every other time from a board that has several knots already
    const args = [slot.features, 7919 * (index + 1) + k * 104729, Math.max(BAND.from, aim - k)];
    const g = k > 5 && k % 2 ? graft(BASES, ...args) : grow(...args);
    if (g && !avoid.includes(levelId(g.level))) best = { ...g, exact: true };
  }
  for (let k = 0; k < SEEDS && !best?.exact; k++) {
    const g = generate({ tier: slot.tier, features: slot.features, aim: slot.aim, plan: slot.plan ?? PLAN[slot.tier], seed: 7919 * (index + 1) + k * 104729, timeMs: 5000 + 3000 * slot.tier, maxStates: 40000 });
    if (g && !avoid.includes(levelId(g.level)) && (!best || (g.exact && !best.exact) || (g.exact === best.exact && g.off < best.off))) best = g;
  }
  if (!best) return null;
  return { exact: best.exact, level: { id: levelId(best.level), slot: slot.key, chapter: slot.chapter, ...(slot.wave ? { wave: slot.wave } : {}), ...(slot.teach ? { teach: slot.teach } : {}), ...shape(best) } };
}

if (!isMainThread) {
  parentPort.on('message', ({ slot, index, avoid }) => {
    try { parentPort.postMessage({ index, ...make(slot, index, avoid) }); } catch (e) { parentPort.postMessage({ index, error: String(e?.stack ?? e) }); }
  });
} else {
  const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  const OUT = fileURLToPath(new URL('../../server/internal/catalog/data/escape.json', import.meta.url));
  const old = !args.includes('--fresh') && existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : [];
  const slots = campaignSlots(), redo = (opt('--redo', '') || '').split(',').filter(Boolean);
  const redone = (key) => redo.some((k) => (k.endsWith('$') ? key === k.slice(0, -1) : key.startsWith(k)));
  const kept = new Map(old.filter((l) => !redone(l.slot)).map((l) => [l.slot, l]));
  if (args.includes('--rerate')) {
    for (const [key, l] of kept) {
      const B = compile(l), r = solve(B, undefined, { maxStates: 3000000 }), g = rate(B, r), want = slots.find((s) => s.key === key)?.tier;
      if (r.status !== 'solved') throw new Error(`${key}: ${r.status}`);
      if (g.tier !== want) console.log(`${key}: tier ${g.tier}, asked ${want}`);
      kept.set(key, { ...l, par: r.par, tier: g.tier, features: g.features });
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
