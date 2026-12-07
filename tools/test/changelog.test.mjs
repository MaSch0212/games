// node tools/test/changelog.test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../changelog.mjs', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'changelog-'));
try {
  const notes = join(dir, 'notes.md');
  const log = join(dir, 'CHANGELOG.md');
  const release = (version, text) => {
    writeFileSync(notes, `### Features\n\n- ${text}\n`);
    execFileSync(process.execPath, [script, version, notes, log]);
    return readFileSync(log, 'utf8');
  };

  const first = release('0.1.0', 'First');
  assert.match(first, /^# Changelog\n\n## v0\.1\.0 \(\d{4}-\d\d-\d\d\)\n\n### Features\n\n- First\n$/);
  const second = release('0.2.0', 'Second');
  assert.ok(second.startsWith('# Changelog\n\n## v0.2.0 '), second);
  assert.ok(second.indexOf('Second') < second.indexOf('## v0.1.0') && second.endsWith('- First\n'), second);
  assert.equal(release('0.1.0', 'Again'), second);
  console.log('changelog: ok');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
