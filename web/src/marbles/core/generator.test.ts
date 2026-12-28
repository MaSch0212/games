import { expect, test } from 'vitest';
import { compile } from './board.js';
import { rate } from './classify.js';
import { checkLevel, fillBoard } from './check.js';
import { FEATURES } from './features.js';
import { dealTo, generate } from './generator.js';
import { makeEndless } from './endless.js';
import { makeLevel } from './level.js';
import { apply, isWon, replay, resultOf, start } from './play.js';
import { solve } from './solver.js';
import { findTip, tipLimit } from './tips.js';
import type { Layout } from './types';

test('the solver finds the emptiest belt, and says when there is no way', () => {
  const B = compile({ rows: ['12'], parts: [], covers: [], lanes: ['111222'], room: 6 });
  expect(solve(B)).toMatchObject({ status: 'solved', taps: [0, 1], peak: 0, exact: true });
  const shut = compile({ rows: ['12'], parts: [], covers: [], lanes: ['121212'], room: 2 });
  expect(solve(shut)).toMatchObject({ status: 'solved', peak: 2 });
  expect(solve({ ...shut, room: 1 }).status).toBe('stuck');
});

test.each(FEATURES.map((f, i) => [f, i] as const))('a level with %s has it, plays to its end in its par and is rated as it says', (f, i) => {
  const g = generate({ tier: 2, features: [f], seed: 11 + i, timeMs: 6000 })!;
  expect([g.rating.tier, g.rating.features]).toEqual([2, [f]]);
  const B = compile(g.level), S = replay(B, g.solution)!;
  expect([isWon(B, S), resultOf(S)]).toEqual([true, g.par]);
  expect(rate(B)).toEqual(g.rating);
});

test('every difficulty comes out, with and without extras', () => {
  for (const tier of [1, 2, 3, 4, 5]) expect(makeLevel({ tier, seed: 5, timeMs: 12000 })).toMatchObject({ tier, exact: true });
}, 60000);

test('Endless takes the size and the extras asked for', () => {
  const l = makeEndless({ tier: 2, pick: ['crate'], size: 'small', seed: 3 })!;
  expect(l.features).toEqual(['crate']);
  expect(l.rows.length).toBeLessThanOrEqual(5);
}, 20000);

const LEVEL: Layout = { rows: ['12'], parts: [], covers: [], lanes: ['121212'], room: 3 };
test('the check tells a level that can be won from one that cannot and a broken one', () => {
  expect(checkLevel(LEVEL)).toMatchObject({ status: 'ok', par: 6, label: 'Easy' });
  expect(checkLevel({ ...LEVEL, rows: ['123'], covers: ['b0011:>', 'b1011:<'], lanes: ['121212333'] })).toEqual({ status: 'unsolvable' });
  expect(checkLevel({ ...LEVEL, lanes: ['1'] })).toEqual({ status: 'invalid', errors: ['trays'] });
});

test('Generate keeps the board that was drawn; trays can be dealt to one', () => {
  const rows = ['.##.', '....', '....', '#..#'], g = fillBoard({ level: { ...LEVEL, rows }, tier: 1, pick: ['hidden'], seed: 2 })!;
  expect(g.rows.map((r) => r.replace(/[^#]/g, '.'))).toEqual(rows);
  expect(g.features).toEqual(['hidden']);
  const d = dealTo({ ...LEVEL, rows: ['1A', '34'], parts: ['A2ks'] }, { lanes: 3, veiled: true, coupled: 1 }) as { lanes: string[] };
  expect(checkLevel({ ...LEVEL, rows: ['1A', '34'], parts: ['A2ks'], lanes: d.lanes, room: 12 }).status).toBe('ok');
  expect(dealTo({ ...LEVEL, rows: ['123'], covers: ['b0011:>', 'b1011:<'] })).toEqual({ errors: ['closed'] });
});

test('a tip is the first tap of the best way; where none is left it says so', () => {
  const B = compile(LEVEL), tip = findTip(B, start(B));
  expect(tip.status).toBe('ok');
  expect(findTip(B, apply(B, start(B), tip.tap!)).status).toBe('ok');
  expect(findTip({ ...B, room: 1 }, start(B)).status).toBe('stuck');
  expect([3, 10, 25, 90].map(tipLimit)).toEqual([1, 2, 3, 4]);
});
