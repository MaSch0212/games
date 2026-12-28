import { expect, test } from 'vitest';
import { compile } from '../core/board.js';
import { apply, start } from '../core/play.js';
import { traysLeft } from './TraysDialog';

test('the trays to come: filled ones are gone, a mystery tray hides its colour until it is at the front', () => {
  const B = compile({ rows: ['12'], parts: [], covers: [], lanes: ['11?2', '1?2?2'], room: 4 }), S = start(B);
  const told = (s: typeof S) => traysLeft(B, s).map((lane) => lane.map((x) => (x.hidden ? '?' : x.tr.color)).join(''));
  expect(told(S)).toEqual(['11?', '1??']);
  expect(told(apply(B, S, 0))).toEqual(['2', '2?']);
});
