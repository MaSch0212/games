import { beforeEach, expect, test } from 'vitest';
import { LEVELS } from '../levels';
import { missing } from './filters';
import { createSave, save } from './save';

beforeEach(() => localStorage.clear());
const lv = { ...LEVELS[0]!, id: 'g1', craft: 3 };

test('the Gem Cutter badge: enough special jewels made, without undo, whatever the stars', () => {
  const s = createSave();
  expect(s.recordWin(lv, 1, 2, false)).toMatchObject({ stars: 1, optimal: false, beyond: false });
  expect(s.recordWin(lv, 1, 3, true)).toMatchObject({ optimal: false });
  expect(s.recordWin(lv, 1, 3, false)).toMatchObject({ optimal: true, beyond: false });
  expect(s.recordWin(lv, 1, 4, false)).toMatchObject({ hadOptimal: true, beyond: true });
});
test('a puzzle has none, and the filter does not miss it', () => {
  const puzzle = { ...lv, id: 'g2', craft: 0 };
  expect(createSave().recordWin(puzzle, 1e6, 0, false)).toMatchObject({ flawless: true, optimal: false, beyond: false });
  expect([missing('optimal', puzzle), missing('optimal', { ...lv, id: 'g3' }), save.optimal('g3')]).toEqual([false, true, false]);
});
