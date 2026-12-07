// TEMPORARY: builds server/internal/catalog/data/compare-levels.json for compare.html from the AI-designed level sets in
// tools/out/ai-compare/<model>.json (see specs.md there). Every level is rated with the normal classifier.
// The candidate levels in tools/levels/candidates/batch-NN-x.json are added as one more set, one group per batch.
//   node tools/build-compare.mjs
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { rate } from '../web/src/sokoban/core/endless-gen.js';

const DIR = new URL('./out/ai-compare/', import.meta.url);
const MODELS = ['haiku', 'sonnet', 'opus'];
const SPECS = [
  ['small', 'plain', 'Medium'], ['small', 'plain', 'Hard'], ['medium', 'colours', 'Hard'], ['medium', 'ice', 'Medium'],
  ['medium', 'arrows + ice', 'Hard'], ['medium', 'teleporters', 'Hard'], ['medium', 'holes', 'Hard'],
  ['medium', 'doors + plates', 'Expert'], ['large', 'colours + holes', 'Expert'], ['large', 'doors + teleporters', 'Master'],
].map(([size, feats, want]) => ({ size, feats, want }));
const pad = (rows) => { const w = Math.max(...rows.map((r) => r.length)); return rows.map((r) => r.padEnd(w, '#')); };

// round 2: the same size/feature/difficulty table in specs2.md, one set made from scratch, one from generator output
const SPECS2 = [['small', 'plain', 'Hard'], ['medium', 'colours', 'Expert'], ['medium', 'ice + arrows', 'Hard'], ['medium', 'teleporters + holes', 'Hard'],
  ['medium', 'doors + colours', 'Expert'], ['large', 'holes + ice', 'Expert']].map(([size, feats, want]) => ({ size, feats, want }));
// round 3: ten levels made with the level-design skill (specs3.md)
const SPECS3 = [['small', 'plain', 'Hard'], ['small', 'colours', 'Hard'], ['medium', 'ice', 'Expert'], ['medium', 'arrows + colours', 'Hard'],
  ['medium', 'teleporters', 'Expert'], ['medium', 'holes + doors', 'Hard'], ['medium', 'doors + ice', 'Expert'], ['medium', 'holes + colours', 'Expert'],
  ['large', 'teleporters + arrows', 'Expert'], ['large', 'doors + holes', 'Master']].map(([size, feats, want]) => ({ size, feats, want }));
const SETS = [
  { key: 'main', specs: SPECS, columns: MODELS.map((m) => ({ id: m, label: m[0].toUpperCase() + m.slice(1), file: m + '.json' })), title: 'Round 1: Haiku, Sonnet and Opus' },
  { key: 'round2', specs: SPECS2, columns: [{ id: 'scratch', label: 'Opus, from scratch', file: 'approach-a.json' }, { id: 'generator', label: 'Opus, from generator', file: 'approach-b.json' }], title: 'Round 2: from scratch vs from generator output (Opus, with the level-design skill)' },
  { key: 'round3', specs: SPECS3, columns: [{ id: 'skill', label: 'Opus, with the updated skill', file: 'round3.json' }], title: 'Round 3: ten levels made with the updated skill (Opus)' },
];
const measure = (rows) => {
  const r = rate(rows, 1500000);
  return r ? { par: r.par, pushes: r.pushes, boxes: r.boxes, score: r.score, tier: r.tier, label: r.label, mech: r.used }
    : { broken: true, par: 0, score: 0, tier: 1, label: 'Easy', mech: [] };
};

// Ids are permanent: candidates bring theirs, the rounds (whose input is not committed) keep the one the previous
// output had for the same model and layout.
const target = new URL('../server/internal/catalog/data/compare-levels.json', import.meta.url);
const previous = new Map(existsSync(target)
  ? JSON.parse(readFileSync(target, 'utf8')).sets.flatMap((s) => s.levels.map((l) => [`${l.model}\n${l.rows.join('\n')}`, l.id])) : []);

function candidates() {
  const dir = new URL('./levels/candidates/', import.meta.url);
  const columns = [], levels = [];
  for (const file of readdirSync(dir).filter((f) => /^batch-\d+-\w+\.json$/.test(f)).sort()) {
    const batch = Number(file.split('-')[1]), id = `c${batch}`;
    if (!columns.some((c) => c.id === id)) columns.push({ id, label: `Batch ${batch}` });
    for (const e of JSON.parse(readFileSync(new URL(file, dir), 'utf8'))) {
      const n = levels.filter((l) => l.model === id).length + 1, rows = pad(e.rows);
      if (!e.id) throw new Error(`${file} "${e.name}": no "id" (run node tools/assign-ids.mjs)`);
      levels.push({ id: e.id, model: id, n, name: e.name, idea: e.description || '', rows, ...measure(rows),
        ...(e.rating != null && { rating: { score: e.rating, notes: e.ratingNote || '' } }) });
    }
  }
  return { key: 'candidates', title: 'Candidate levels', columns, levels };
}

const out = { sets: [candidates()] }; // newest first: the page and the "next" button follow this order
for (const set of SETS) {
const levels = [];
for (const col of set.columns) {
  const m = col.id;
  const f = new URL(col.file, DIR);
  if (!existsSync(f)) continue;
  JSON.parse(readFileSync(f, 'utf8')).forEach((e, i) => {
    const rows = pad(e.rows);
    levels.push({ id: previous.get(`${m}\n${rows.join('\n')}`) ?? randomUUID(), model: m, n: i + 1, idea: e.idea || '', want: e.want || set.specs[i]?.want, rows, ...measure(rows) });
  });
}
out.sets.push({ key: set.key, title: set.title, specs: set.specs, columns: set.columns.map(({ id, label }) => ({ id, label })), levels });
}
// the rounds' input is not committed: without it the levels shipped for them would silently go
const ids = new Set(out.sets.flatMap((s) => s.levels.map((l) => l.id)));
const lost = [...previous.values()].filter((id) => !ids.has(id));
if (lost.length && !process.argv.includes('--drop')) {
  throw new Error(`${lost.length} shipped levels would disappear (is tools/out/ai-compare/ missing?). Pass --drop if that is meant.`);
}
writeFileSync(target, JSON.stringify(out));
for (const s of out.sets) console.log(`${s.key}: wrote ${s.levels.length} levels`, s.levels.filter((l) => l.broken).length, 'broken');
