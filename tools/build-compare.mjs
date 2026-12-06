// TEMPORARY: builds games/sokoban/compare-levels.json for compare.html from the AI-designed level sets in
// tools/out/ai-compare/<model>.json (see specs.md there). Every level is rated with the normal classifier.
//   node tools/build-compare.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { rate } from '../games/sokoban/endless-gen.js';

const DIR = new URL('./out/ai-compare/', import.meta.url);
const MODELS = ['haiku', 'sonnet', 'opus'];
const SPECS = [
  ['small', 'plain', 'Medium'], ['small', 'plain', 'Hard'], ['medium', 'colours', 'Hard'], ['medium', 'ice', 'Medium'],
  ['medium', 'arrows + ice', 'Hard'], ['medium', 'teleporters', 'Hard'], ['medium', 'holes', 'Hard'],
  ['medium', 'doors + plates', 'Expert'], ['large', 'colours + holes', 'Expert'], ['large', 'doors + teleporters', 'Master'],
].map(([size, feats, want]) => ({ size, feats, want }));
const pad = (rows) => { const w = Math.max(...rows.map((r) => r.length)); return rows.map((r) => r.padEnd(w, '#')); };

const out = { specs: SPECS, models: MODELS, levels: [] };
for (const m of MODELS) {
  const f = new URL(m + '.json', DIR);
  if (!existsSync(f)) continue;
  JSON.parse(readFileSync(f, 'utf8')).forEach((e, i) => {
    const rows = pad(e.rows);
    const r = rate(rows, 1500000);
    out.levels.push({ id: `${m}-${i + 1}`, model: m, n: i + 1, idea: e.idea || '', want: e.want || SPECS[i]?.want, rows,
      ...(r ? { par: r.par, pushes: r.pushes, boxes: r.boxes, score: r.score, tier: r.tier, label: r.label, mech: r.used } : { broken: true, par: 0, score: 0, tier: 1, label: 'Easy', mech: [] }) });
  });
}
writeFileSync(new URL('../games/sokoban/compare-levels.json', import.meta.url), JSON.stringify(out));
console.log(`wrote ${out.levels.length} levels`, out.levels.filter((l) => l.broken).length, 'broken');
