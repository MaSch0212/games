import { expect, test } from 'vitest';
import { STRINGS } from '../strings';
import { TECHS } from '../core/tips.js';
import { tipClues, wrongLine } from './tip-clues';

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

test('a mistake is told in the words of its reason, each there in every language', () => {
  expect(wrongLine({ honey: false, tech: 'single' })).toBe('wrong.why.single.empty');
  expect(wrongLine({ honey: true, tech: 'single' })).toBe('wrong.why.single.honey');
  expect(wrongLine({ honey: true, tech: 'run' })).toBe('wrong.why.run');
  expect(wrongLine({ honey: false, tech: 'left' })).toBe('wrong.why.left.empty');
  // several clues, whatever the technique (a chain of clues too)
  for (const tech of ['inside', 'overlap', 'holds', 'three', 'count', 'deep']) expect(wrongLine({ honey: true, tech })).toBe('wrong.why.several.honey');
  expect(wrongLine({ honey: false, tech: null })).toBe('wrong.why.none');
  for (const lang of Object.values(STRINGS) as Record<string, string>[]) {
    for (const honey of [true, false]) for (const tech of [...TECHS, null]) expect(lang[wrongLine({ honey, tech })], `${tech}`).toBeTruthy();
    for (const k of ['wrong.honey', 'wrong.empty', 'wrong.hide']) expect(lang[k]).toBeTruthy();
    expect(lang['wrong.from']).toContain('{list}');
  }
});

