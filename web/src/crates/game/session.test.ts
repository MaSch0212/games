import { expect, test } from 'vitest';
import { createSession } from './session';

const corridor = { id: 't', rows: ['######', '#@ $.#', '######'], par: 2, tier: 1, label: 'Easy', score: 1, mech: [] };

test('move, undo, win', () => {
  const s = createSession(corridor);
  s.move('right');
  s.undo();
  expect([s.moves(), s.usedUndo(), s.canUndo()]).toEqual([0, true, false]);
  s.restart();
  s.move('right');
  s.move('right');
  expect([s.won(), s.moves(), s.usedUndo()]).toEqual([true, 2, false]);
  expect(s.move('left')).toBeNull();
});

test('undoWhile rolls back to the last acceptable state', () => {
  const s = createSession(corridor);
  const start = s.state();
  s.move('right');
  s.undoWhile((st) => st !== start);
  expect([s.state(), s.moves(), s.usedUndo()]).toEqual([start, 0, true]);
});
