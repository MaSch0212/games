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

test('a level in play is kept as its moves and comes back with its undo history', () => {
  const s = createSession(corridor);
  s.move('right');
  s.undo();
  s.move('right');
  const back = createSession(corridor);
  const evs: unknown[] = [];
  expect(back.resume(s.steps(), (ev) => evs.push(ev))).toBe(true);
  expect(evs).toHaveLength(1);
  expect([back.moves(), back.canUndo(), back.usedUndo(), back.state()]).toEqual([1, true, true, s.state()]);
  back.undo();
  expect(back.state()).toEqual(back.L.start);
});

test('moves that do not fit the level, or solve it, are refused and leave it fresh', () => {
  for (const steps of ['u', 'rx', 'rr', 5]) {
    const s = createSession(corridor);
    expect(s.resume({ moves: steps as string, undone: false })).toBe(false);
    expect([s.moves(), s.canUndo(), s.usedUndo(), s.won()]).toEqual([0, false, false, false]);
  }
});
