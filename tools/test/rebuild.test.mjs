// The generator's output (tools/out/) is not committed: rebuilding the levels without it must not lose shipped ones.
// Runs the real builders on a small copy of the repository.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'rebuild-'));
const put = (path, data) => { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), JSON.stringify(data)); };
const get = (path) => JSON.parse(readFileSync(join(dir, path), 'utf8'));
const build = (script, ...args) => execFileSync(process.execPath, [join(dir, 'tools', script), ...args], { stdio: 'pipe' });
const LEVELS = 'server/internal/catalog/data/levels.json';
const corridor = (n) => ['#'.repeat(n + 5), `#@${' '.repeat(n)}$.#`, '#'.repeat(n + 5)];
const uuid = (n) => `${n}${n}${n}${n}${n}${n}${n}${n}-1111-4111-8111-111111111111`;
const options = ['--hard', '1', '--expert', '0', '--master', '0'];

try {
  for (const path of ['tools/build-levels.mjs', 'tools/similar.mjs', 'web/src/sokoban/core', 'package.json']) {
    cpSync(join(repo, path), join(dir, path), { recursive: true });
  }
  put('tools/levels/01-basics.json', [{ id: uuid(1), rows: corridor(1) }]);
  const shipped = (n, chapter) => ({ id: uuid(n), rows: corridor(n), chapter });
  // shipped order is play order: it must stay as it is, not be sorted or shuffled again
  put(LEVELS, { version: 4, levels: [shipped(1, 'Basics'), shipped(4, 'Hard'), shipped(2, 'Master'), shipped(3, 'Expert')] });

  build('build-levels.mjs', ...options);
  const ids = () => get(LEVELS).levels.map((l) => l.id);
  assert.deepEqual(ids(), [uuid(1), uuid(4), uuid(2), uuid(3)], 'without the pool every shipped level stays, in order');

  // a hand-built level added later goes with the hand-built ones; the generated ones keep their order
  put('tools/levels/01-basics.json', [{ id: uuid(1), rows: corridor(1) }, { id: uuid(5), rows: corridor(5) }]);
  build('build-levels.mjs', ...options);
  assert.deepEqual(ids(), [uuid(1), uuid(5), uuid(4), uuid(2), uuid(3)]);


  // the extra levels are spread over the finale, both in their order; the generated ones still come after them
  put('tools/levels/21-finale.json', [{ id: uuid(6), rows: corridor(6) }, { id: uuid(7), rows: corridor(7) }]);
  put('tools/levels/extra.json', [8, 9, 'a'].map((n, i) => ({ id: uuid(n), rows: corridor(8 + i) })));
  build('build-levels.mjs', ...options);
  assert.deepEqual(ids(), [uuid(1), uuid(5), uuid(8), uuid(6), uuid(9), uuid(7), uuid('a'), uuid(4), uuid(2), uuid(3)]);
  assert.deepEqual(get(LEVELS).levels.slice(2, 7).map((l) => l.chapter), ['Extra', 'Finale', 'Extra', 'Finale', 'Extra']);

  // a new generated level that is a hand-built one mirrored is left out
  put('tools/out/gen-1.json', [{ rows: corridor(1).map((r) => [...r].reverse().join('')) }]);
  assert.match(String(build('build-levels.mjs', ...options)), /1 generated level\(s\) left out: too similar/);
  console.log('rebuild keeps the shipped levels: ok');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
