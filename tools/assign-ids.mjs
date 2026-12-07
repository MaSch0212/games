// Gives every hand-written level that has none its permanent "id" (a UUID), changing nothing else in the file.
// Run after adding levels to tools/levels/ or tools/levels/candidates/, and commit the result.
//   node tools/assign-ids.mjs
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

for (const [dir, pattern] of [['./levels/', /^\d\d-.*\.json$/], ['./levels/candidates/', /^batch-.*\.json$/]]) {
  for (const file of readdirSync(new URL(dir, import.meta.url)).filter((f) => pattern.test(f))) {
    const url = new URL(dir + file, import.meta.url);
    const text = readFileSync(url, 'utf8');
    let i = 0, added = 0;
    const entries = JSON.parse(text);
    // entries are the objects of the top-level array, in order; none of them nests another object
    const out = text.replace(/\{(\s*)/g, (match, space) => {
      const entry = entries[i++];
      if (!entry || entry.id) return match;
      added++;
      return `{${space}"id": "${randomUUID()}",${space || ' '}`;
    });
    if (i !== entries.length) throw new Error(`${file}: expected ${entries.length} objects, found ${i} "{"`);
    if (JSON.parse(out).some((e) => !e.id)) throw new Error(`${file}: an entry still has no id`);
    if (added) { writeFileSync(url, out); console.log(`${file}: ${added} id(s)`); }
  }
}
