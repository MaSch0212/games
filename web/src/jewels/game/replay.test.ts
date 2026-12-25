import { expect, test } from 'vitest';
import { initialState, loadLevel, play } from '../core/engine.js';
import { LEVELS, type Move } from '../levels';
import { moveOf, moveText, replayed } from './replay';

const level = (f: (l: (typeof LEVELS)[number]) => unknown) => LEVELS.find(f)!;

test('a move as text and back', () => {
  for (const m of [{ kind: 'swap', a: 12, b: 13 }, { kind: 'turn', at: 5 }] as Move[]) expect(moveOf(moveText(m))).toEqual(m);
  for (const bad of ['', '1-', 't', '1-2-3', 5, null]) expect(moveOf(bad)).toBeNull();
});
test.each([['swapped', level((l) => !l.turn)], ['turned', level((l) => l.turn)]])('a level %s in part gives its board and its undo', (_, def) => {
  const L = loadLevel(def), first = def.solution[0]!, after = play(L, initialState(L), first)!.state;
  expect(replayed(L, [moveText(first)])).toEqual({ state: after, history: [initialState(L)] });
});
test('a level won with moves left goes on', () => {
  const def = LEVELS[0]!;
  expect(replayed(loadLevel(def), def.solution.map(moveText))?.state.won).toBe(true);
});
test('moves that do not fit, or that end the level, are no board', () => {
  const def = LEVELS[0]!, L = loadLevel({ ...def, moves: def.solution.length });
  for (const bad of [['0-63'], ['x'], 'text', null, def.solution.map(moveText)]) expect(replayed(L, bad)).toBeNull();
});
