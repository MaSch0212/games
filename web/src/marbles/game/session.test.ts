import { expect, test } from 'vitest';
import { createSession } from './session';

const level = { rows: ['12', '12'], parts: [], covers: [], lanes: ['1111', '2222', '1122'], room: 2 };

test('a tap opens a free box only; undo, restart and what is kept', () => {
  const s = createSession(level);
  expect(s.undo()).toBe(0);
  expect(s.tap(0)).toBeNull(); // the upper left one: the box below is in its way
  expect(s.tap(2)?.opened).toHaveLength(1);
  expect(s.tap(3)).toBeTruthy();
  const kept = s.steps();
  expect([s.taps(), s.undo(2), s.taps(), s.usedUndo()]).toEqual([2, 2, 0, true]);
  expect(s.resume(kept)).toBe(true);
  expect([s.taps(), s.usedUndo()]).toEqual([2, false]);
  expect(s.resume({ taps: [0], undone: false })).toBe(false);
  s.restart();
  expect([s.taps(), s.canUndo(), s.belt()]).toEqual([0, false, 0]);
});

test('all boxes open is a win, a belt that runs over is not, whatever is left', () => {
  const s = createSession(level);
  for (const b of [2, 3, 0, 1]) s.tap(b);
  expect([s.won(), s.lost(), s.made()]).toEqual([true, false, s.state().peak * 3 || 1]);
  const over = createSession({ rows: ['21'], parts: [], covers: [], lanes: ['111222'], room: 2 });
  over.tap(0);
  expect([over.won(), over.lost(), over.tap(1)]).toEqual([false, true, null]);
});
