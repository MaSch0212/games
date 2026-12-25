import { expect, test } from 'vitest';
import { levelErrors } from './core/check.js';
import { de, en } from './editor-strings';
import { STRINGS } from './strings';

test('both languages have the same words, and they replace none of the game’s', () => {
  expect(Object.keys(de)).toEqual(Object.keys(en));
  expect(STRINGS.en).toMatchObject(en);
  expect(STRINGS.de).toMatchObject(de);
});
test('every reason a level is not complete has its words', () => {
  const why = [...String(levelErrors).matchAll(/(?:push\(|return \[)'(\w+)'/g)].map((m) => `err.${m[1]}`);
  expect(why).toHaveLength(11);
  for (const key of why) expect(en).toHaveProperty([key]);
});
