import { expect, test } from 'vitest';
import { editorGenOf } from './editor-gen';

test('nothing stored, or nonsense: everything may come', () => {
  for (const x of [null, 3, 'x', {}, { range: 'a', off: 4 }]) expect(editorGenOf(x)).toMatchObject({ mode: 'mix', off: [], size: [0, 2], range: [0, 4] });
});

test('what was stored before: one difficulty and the chosen features', () => {
  expect(editorGenOf({ difficulty: 'hard', feats: ['ice'] })).toMatchObject({ mode: 'pick', pick: ['ice'], range: [2, 2] });
  expect(editorGenOf({ difficulty: 'mixed', feats: [] })).toMatchObject({ mode: 'mix', range: [0, 4] });
});

test('what is stored now comes back as it was', () => {
  const o = editorGenOf({ mode: 'mix', off: ['ice'], pick: [], size: [1, 3], range: [1, 3] });
  expect(o).toMatchObject({ mode: 'mix', off: ['ice'], size: [1, 3], range: [1, 3] });
  expect(editorGenOf(JSON.parse(JSON.stringify(o)))).toEqual(o);
});
