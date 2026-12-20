// Generates the Hive campaign into server/internal/catalog/data/hive.json (core/campaign.js has the plan). Levels
// already there are kept by their slot's key, so a rerun only fills new or missing slots.
//   node tools/hive/build-levels.mjs [--tail 637] [--workers 2]  fills the missing slots (TAIL in campaign.js: the full campaign)
//   node tools/hive/build-levels.mjs --fresh                      makes every level anew (new ids)
//   node tools/hive/build-levels.mjs --redo <key prefix>[,...]    makes the levels of those slots anew (a key ending in $:
//                                                                 that slot only)
//   node tools/hive/build-levels.mjs --rerate                     rates kept levels anew (tier, stars, par) and makes
//                                                                 those anew that left their slot's tier or run over
//                                                                 PAR_MAX (campaign.js) in a slot that is not long
// Runs at below-normal priority on --workers threads (default 2: the owner uses the machine meanwhile).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { PAR_MAX, campaignSlots } from '../../web/src/hive/core/campaign.js';
import { rate, starLines } from '../../web/src/hive/core/classify.js';
import { generate, unused } from '../../web/src/hive/core/generator.js';
import { parSeconds } from '../../web/src/hive/core/par.js';
import { parse } from '../../web/src/hive/core/rules.js';
import { sizeFor } from '../../web/src/hive/core/sizes.js';
import { solve } from '../../web/src/hive/core/solver.js';

try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* run as is */ }

/** The best level of a slot on the hexagon board hw × hh: { g, off, seed, par } or null. */
function makeOn(slot, index, hw, hh) {
  let best = null;
  // four seeds, up to sixteen while none shows the chapter's feature (a small comb asked for many features) or fits
  // within PAR_MAX
  for (let k = 0; k < 16 && (k < 4 || best?.off >= 10); k++) {
    const seed = 7919 * (index + 1) + k * 104729;
    // (a tiling slot's size is a hexagon size: its tiling's board stands in for it)
    const g = generate({ ...sizeFor(slot.tiling, hw, hh), tier: slot.tier, features: slot.features, seed, teach: slot.teach, tiling: slot.tiling });
    if (!g) continue;
    const b = parse(g.level), solved = solve(b), missing = unused(b, new Set(slot.features), solved);
    // the generator's own judgement (open cells in patches, lessons, pacing, ...) after the tier and the chapter's feature
    // (a par over PAR_MAX outside a long slot counts like a missing feature: more seeds are tried)
    const par = parSeconds(b, solved);
    const off = Math.abs(g.rating.tier - slot.tier) * 100 + (missing.includes(slot.chapter) ? 10 : 0) + (!slot.long && par > PAR_MAX ? 20 : 0) + g.off;
    if (!best || off < best.off) best = { g, off, seed, par };
    if (off === 0) break;
  }
  return best;
}

/**
 * A slot's level: seeds tried in turn until one hits the tier and uses every feature asked (the closest kept otherwise:
 * its tier first, then the chapter's own feature, which a level of that chapter must show, then the generator's own
 * judgement of it, unused features included).
 */
function make(slot, index) {
  // a level whose par runs over PAR_MAX is made again on a smaller board (15 % less each time, at most four times),
  // unless its slot is a long one; the shortest is kept when none fits
  let best = null;
  for (let s = 0; s <= 4 && !(best && (slot.long || best.par <= PAR_MAX)); s++) {
    const f = 0.85 ** s, hw = Math.max(7, Math.round(slot.w * f)), hh = Math.max(5, Math.round(slot.h * f));
    const got = makeOn(slot, index, hw, hh);
    if (got && (!best || got.off < best.off || (got.off === best.off && got.par < best.par))) best = got;
  }
  if (!best) return null;
  const { level } = best.g;
  // a level without patches keeps the id it had before there were patches, a hexagon level the id from before tilings
  const rows = level.rows.join('/') + level.marks.join('/') + JSON.stringify(level.lines) + (level.patches ? level.patches.join('/') : '') +
    (level.tiling ? '|' + level.tiling + '|' + (level.blocks ?? []).join('/') : '');
  let h = 2166136261;
  for (const ch of rows) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return {
    id: 'h' + (h >>> 0).toString(36), slot: slot.key, chapter: slot.chapter, features: slot.features, ...(slot.teach ? { teach: slot.teach } : {}),
    ...level, par: parSeconds(parse(level)),
  };
}

if (!isMainThread) {
  parentPort.on('message', ({ slot, index }) => {
    try { parentPort.postMessage({ index, level: make(slot, index) }); } catch (e) { parentPort.postMessage({ index, error: String(e?.stack ?? e) }); }
  });
} else {
  const args = process.argv.slice(2);
  const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  const OUT = fileURLToPath(new URL('../../server/internal/catalog/data/hive.json', import.meta.url));
  const fresh = args.includes('--fresh');
  const redo = opt('--redo', null);
  const workers = Math.max(1, +opt('--workers', 2));
  const old = !fresh && existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : [];
  const tail = +opt('--tail', Math.max(0, old.filter((l) => l.chapter === 'tail').length));
  const slots = campaignSlots(tail);
  // --redo: key prefixes, comma-separated; one ending in $ is a whole key
  const redoes = redo ? redo.split(',').filter(Boolean) : [];
  const redone = (slot) => redoes.some((k) => (k.endsWith('$') ? slot === k.slice(0, -1) : slot.startsWith(k)));
  let kept = new Map(old.filter((l) => !redone(l.slot)).map((l) => [l.slot, l]));
  if (args.includes('--rerate')) {
    // after a change to the rating or the par: a kept level keeps its id while it stays in its slot's tier
    const tierOf = new Map(slots.map((s) => [s.key, s.tier])), longOf = new Map(slots.map((s) => [s.key, !!s.long]));
    let left = 0;
    kept = new Map([...kept].flatMap(([key, l]) => {
      const b = parse(l), solved = solve(b), tier = Math.max(1, rate(b, solved).tier);
      const par = parSeconds(b, solved);
      if (tier !== tierOf.get(key) || (par > PAR_MAX && !longOf.get(key))) { left++; return []; }
      return [[key, { ...l, tier, stars: starLines(b, tier, solved), par }]];
    }));
    console.log(`rerated: ${left} left their tier`);
  }
  // a kept level takes its slot's chapter and features as the plan has them now (a split feature renames them)
  // (patches only when it has some: levels built before patches came stay without)
  const out = slots.map((s) => { const l = kept.get(s.key); return l ? { ...l, chapter: s.chapter, features: s.features.filter((f) => f !== 'patch' || l.patches) } : null; });
  const todo = slots.map((s, i) => ({ slot: s, index: i })).filter(({ index }) => !out[index]);
  // the slowest first (big Masters), so the threads end together
  todo.sort((a, b) => b.slot.tier * b.slot.w * b.slot.h - a.slot.tier * a.slot.w * a.slot.h);
  console.log(`${slots.length} slots, ${slots.length - todo.length} kept, ${todo.length} to make on ${workers} threads`);
  const save = () => writeFileSync(OUT, JSON.stringify(out.filter(Boolean), null, 0).replace(/\},\{"id"/g, '},\n{"id"') + '\n');
  let done = 0;
  const total = todo.length;
  const t0 = Date.now();
  await new Promise((resolve) => {
    let running = 0;
    const pool = Array.from({ length: Math.min(workers, todo.length) }, () => new Worker(fileURLToPath(import.meta.url)));
    const next = (w) => {
      const job = todo.shift();
      if (!job) { w.terminate(); if (--running === 0) resolve(); return; }
      w.postMessage(job);
    };
    for (const w of pool) {
      running++;
      w.on('message', (m) => {
        done++;
        if (m.error) console.error(`slot ${slots[m.index].key}: ${m.error}`);
        else if (!m.level) console.error(`slot ${slots[m.index].key}: no level`);
        else {
          out[m.index] = m.level;
          const s = slots[m.index];
          console.log(`${done}/${total} ${s.key} tier ${m.level.tier} (asked ${s.tier}) ${s.w}x${s.h} par ${m.level.par} s, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
          if (done % 5 === 0) save();
        }
        next(w);
      });
      next(w);
    }
    if (!pool.length) resolve();
  });
  save();
  const off = out.filter(Boolean).filter((l, i) => l.tier !== slots[i]?.tier);
  console.log(`wrote ${out.filter(Boolean).length} levels to ${OUT}; ${off.length} off their tier: ${off.map((l) => l.slot).join(' ')}`);
}
