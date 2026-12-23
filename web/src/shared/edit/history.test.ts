import { expect, test } from 'vitest';
import { createHistory } from './history';
import { editRoom } from './room';
import { rowWith, shownOf } from './tool-row';

test('a step of its own can be undone and redone, and a new one ends the redo', () => {
  const h = createHistory('a');
  h.commit('b'); h.commit('c');
  h.undo();
  expect([h.value(), h.canUndo(), h.canRedo()]).toEqual(['b', true, true]);
  h.redo(); h.undo(); h.undo();
  expect([h.value(), h.canUndo()]).toEqual(['a', false]);
  h.undo();
  expect(h.value()).toBe('a');
  h.commit('d');
  expect([h.value(), h.canRedo()]).toEqual(['d', false]);
});

test('a stroke is one step, and one that changed nothing is none', () => {
  const h = createHistory(['...']);
  h.draw(['#..']); h.draw(['##.']); h.draw(['###']);
  expect(h.value()).toEqual(['###']);
  h.end();
  h.undo();
  expect(h.value()).toEqual(['...']);
  h.redo();
  h.draw(['##.']); h.draw(['###']); h.end();
  h.undo();
  expect(h.value()).toEqual(['...']);
});

test('a stroke that was none leaves no trace, and keeps what can be redone', () => {
  const h = createHistory('a');
  h.commit('b'); h.undo();
  h.draw('x'); h.draw('y'); h.cancel();
  expect([h.value(), h.canUndo(), h.canRedo()]).toEqual(['a', false, true]);
  h.cancel();
  h.redo();
  expect(h.value()).toBe('b');
});

test('nothing is undone in the middle of a stroke, and a level that arrives then ends it first', () => {
  const h = createHistory('a');
  h.commit('b');
  h.draw('c');
  h.undo();
  expect(h.value()).toBe('c');
  h.commit('generated');
  h.undo();
  expect(h.value()).toBe('c');
  h.undo();
  expect(h.value()).toBe('b');
});

test('nothing changed is no step, and only so many are kept', () => {
  const h = createHistory({ rows: ['a'], seed: 0 }, { most: 3 });
  h.commit({ rows: ['a'], seed: 0 });
  expect(h.canUndo()).toBe(false);
  for (let seed = 1; seed <= 5; seed++) h.commit({ rows: ['a'], seed });
  for (let i = 0; i < 9; i++) h.undo();
  expect(h.value().seed).toBe(2);
});

test('the picked tool stands first when it was not at hand, and keeps its place when it was', () => {
  expect(rowWith(['a', 'b', 'c'], 'b', 3)).toEqual(['a', 'b', 'c']);
  expect(rowWith(['a', 'b', 'c'], 'x', 3)).toEqual(['x', 'a', 'b']);
  expect(shownOf(['a', 'b', 'c', 'd'], 'a', 3)).toEqual(['a', 'b', 'c']);
  expect(shownOf(['a', 'b', 'c', 'd'], 'd', 3)).toEqual(['d', 'a', 'b']); // a narrow phone: it is seen all the same
  expect(shownOf(['a', 'b', 'c', 'd'], '.', 2)).toEqual(['a', 'b']); // Erase is in no row
});

test('the room of the board is what the bar and the panel leave', () => {
  const box = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom });
  expect(editRoom([['top', box(0, 0, 1180, 70)], ['right', box(806, 84, 1162, 802)], ['bottom', box(0, 0, 0, 0)]], { width: 1180, height: 820 })).toEqual({ top: 70, right: 374, bottom: 0, left: 0 });
  expect(editRoom([['bottom', box(12, 690, 378, 736)], ['bottom', box(12, 746, 378, 804)]], { width: 390, height: 844 }).bottom).toBe(154);
});
