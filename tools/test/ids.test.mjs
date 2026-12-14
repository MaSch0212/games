// Every shipped level has a permanent v4 UUID, and the ids of the committed sources are the ones shipped.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const read = (path) => JSON.parse(readFileSync(new URL('../../' + path, import.meta.url), 'utf8'));
const DATA = 'server/internal/catalog/data/';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const campaign = read(DATA + 'levels.json').levels;
const ids = campaign.map((l) => l.id);
for (const id of ids) assert.match(id, UUID);
assert.equal(new Set(ids).size, ids.length, 'ids are unique');

const sources = (dir, pattern) => readdirSync(new URL(`../../${dir}`, import.meta.url)).filter((f) => pattern.test(f)).flatMap((f) => read(dir + f));
const inOutput = (list, out, what) => {
  const have = new Set(out.map((l) => l.id));
  for (const e of list) assert.ok(have.has(e.id), `${what} id ${e.id} is not in the output`);
};
inOutput(sources('tools/levels/', /^(\d\d-.*|extra)\.json$/), campaign, 'campaign');
console.log(`ids ok: ${campaign.length} campaign`);
