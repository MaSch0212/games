import { expect, test } from 'vitest';
import { hold } from './drag';
import { createSession } from './session';

const level = { rows: ['######', '#....1', '######'], blocks: ['......', '.A.B..', '......'], kinds: ['A1', 'B1'], exits: [] };

test('undo tells the move that was made in the state it goes back to, and its way can be found there', () => {
  const s = createSession(level), out: [number, number, number] = [1, 10, 1];
  expect(s.undo()).toBeUndefined();
  expect(s.move(out)?.left).toBeTruthy();
  expect(s.undo()).toEqual(out);
  expect(hold(s.B, s.state(), 1)!.path(10)).toEqual([9, 10]);
  s.move(out);
  s.move([0, 9]);
  expect(s.undo(2)).toEqual(out);
  expect(s.moves()).toBe(0);
});
