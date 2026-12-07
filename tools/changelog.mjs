// Puts the notes of a release above the earlier ones. The changeset command only produces the notes.
//   node tools/changelog.mjs <version> <notes file> [changelog]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [version, notesFile, file = fileURLToPath(new URL('../CHANGELOG.md', import.meta.url))] = process.argv.slice(2);
if (!/^\d+\.\d+\.\d+$/.test(version ?? '') || !notesFile) {
  console.error('usage: node tools/changelog.mjs <X.Y.Z> <notes file> [changelog]');
  process.exit(1);
}

const TITLE = '# Changelog\n';
const before = existsSync(file) ? readFileSync(file, 'utf8').replace(TITLE, '').trim() : '';
if (!before.split('\n').some((line) => line.startsWith(`## v${version} `))) {
  const notes = readFileSync(notesFile, 'utf8').trim();
  const entry = `## v${version} (${new Date().toISOString().slice(0, 10)})\n\n${notes}\n`;
  writeFileSync(file, `${TITLE}\n${entry}${before ? `\n${before}\n` : ''}`);
}
