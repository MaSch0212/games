import { expect, test } from 'vitest';
import { STRINGS } from '../strings';
import { tipClues } from './tip-clues';

// cells 0 and 1 empty, cell 2 honey (its count is a honey count)
const board = { honey: [0, 0, 1] };

test('a tip\'s clues are counted by kind: counts, honey counts, line clues, patches', () => {
  expect(tipClues(board, ['l5', 'l9', 'c0'])).toEqual([['count', 1], ['line', 2]]);
  expect(tipClues(board, ['c0', 'c1', 'c2', 'p0'])).toEqual([['count', 2], ['radius', 1], ['patch', 1]]);
  expect(tipClues(board, [])).toEqual([]);
});

test('every kind has its words for one and for many in each language', () => {
  for (const lang of Object.values(STRINGS) as Record<string, string>[]) {
    expect(lang['tip.from']).toContain('{list}');
    expect(lang['tip.kind.total']).toBeTruthy();
    // (and the note of a tip of several cells)
    expect(lang['tip.several.name']).toBeTruthy();
    expect(lang['tip.several.tip']).toBeTruthy();
    for (const k of ['count', 'radius', 'line', 'patch']) {
      expect(lang[`tip.kind.${k}.one`]).toBeTruthy();
      expect(lang[`tip.kind.${k}.many`]).toContain('{n}');
    }
  }
});
