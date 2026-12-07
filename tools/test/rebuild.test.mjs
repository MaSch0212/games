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
const COMPARE = 'server/internal/catalog/data/compare-levels.json';
const corridor = (n) => ['#'.repeat(n + 5), `#@${' '.repeat(n)}$.#`, '#'.repeat(n + 5)];
const uuid = (n) => `${n}${n}${n}${n}${n}${n}${n}${n}-1111-4111-8111-111111111111`;
const options = ['--hard', '1', '--expert', '0', '--master', '0'];

try {
  for (const path of ['tools/build-levels.mjs', 'tools/build-compare.mjs', 'web/src/sokoban/core', 'package.json']) {
    cpSync(join(repo, path), join(dir, path), { recursive: true });
  }
  put('tools/levels/01-basics.json', [{ id: uuid(1), rows: corridor(1) }]);
  mkdirSync(join(dir, 'tools/levels/candidates'), { recursive: true });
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

  put(COMPARE, { sets: [{ key: 'main', columns: [], levels: [{ id: uuid(6), model: 'opus', rows: corridor(1) }] }] });
  const before = readFileSync(join(dir, COMPARE), 'utf8');
  assert.throws(() => build('build-compare.mjs'), /would disappear/, 'the lab builder refuses to drop shipped levels');
  assert.equal(readFileSync(join(dir, COMPARE), 'utf8'), before);
  console.log('rebuild keeps the shipped levels: ok');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
