// Hive's legacy campaign (server/internal/catalog/data/hive-legacy.json): the campaign as it was released before the
// difficulty was reworked, every level under the id it had, rated by today's classifier (core/legacy.js).
//   node tools/hive/build-legacy.mjs                 rates the levels of the file anew (after a change to the
//                                                    classifier, the star lines or the par); pnpm test says when
//   node tools/hive/build-legacy.mjs --from v1.9.0   takes the levels from the campaign of that release (how the
//                                                    file was made: v1.9.0 was the last release with that campaign)
// The levels themselves never change: an id is the hash of its comb, and the tool stops when one does not match.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { levelId, rerated } from '../../web/src/hive/core/legacy.js';

const args = process.argv.slice(2);
const from = args.includes('--from') ? args[args.indexOf('--from') + 1] : null;
const root = fileURLToPath(new URL('../../', import.meta.url));
const FILE = 'server/internal/catalog/data/hive-legacy.json';
const source = from
  ? execFileSync('git', ['show', `${from}:server/internal/catalog/data/hive.json`], { cwd: root, encoding: 'utf8', maxBuffer: 64 << 20 })
  : readFileSync(root + FILE, 'utf8');
const levels = JSON.parse(source);
const wrong = levels.filter((l) => levelId(l) !== l.id);
if (wrong.length) { console.error(`${wrong.length} levels are not the comb their id stands for: ${wrong.slice(0, 5).map((l) => l.id).join(' ')}`); process.exit(1); }
if (new Set(levels.map((l) => l.id)).size !== levels.length) { console.error('an id is there twice'); process.exit(1); }

// (the slot and the chapter belonged to the old campaign's plan: a legacy level is one of a list)
const out = levels.map(({ slot: _s, chapter: _c, ...l }) => rerated(l));
writeFileSync(root + FILE, JSON.stringify(out, null, 0).replace(/\},\{"id"/g, '},\n{"id"') + '\n');
const count = (f) => out.filter(f).length;
console.log(`wrote ${out.length} levels to ${FILE}: ${[1, 2, 3, 4, 5].map((t) => count((l) => l.tier === t)).join(' / ')} by tier, ` +
  `${count((l) => l.extreme)} extreme, ${count((l) => l.unfair)} unfair`);
