import { generateLevel } from '../web/src/sokoban/core/endless-gen.js';
const [size = 'medium', difficulty = 'mixed', feats = '', n = '6'] = process.argv.slice(2);
const times = [];
for (let i = 0; i < +n; i++) {
  const t = Date.now();
  const r = generateLevel({ size, difficulty, feats: feats ? feats.split(',') : [] }, { seed: 100 + i, budgetMs: 7000 });
  times.push(Date.now() - t);
  console.log(`${times[i]}ms tries ${r?.tries} ${r?.label} (${r?.score}) exact=${r?.exact} par ${r?.par} ${r?.rows.length}x${Math.max(...r.rows.map((x) => x.length))}`);
}
console.log('avg', Math.round(times.reduce((a, b) => a + b, 0) / times.length), 'ms');
