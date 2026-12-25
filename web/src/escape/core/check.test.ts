import { expect, test } from 'vitest';
import { compile } from './board.js';
import { checkLevel, fillField } from './check.js';
import { makeEndless } from './endless.js';
import { apply, isWon, replay, start } from './play.js';
import type { Move } from './types';
import { findTip, tipLimit } from './tips.js';

const LEVEL = { rows: ['######', '#....1', '#....#', '######'], blocks: ['......', '.A.B..', '......', '......'], kinds: ['A1', 'B1'], exits: [] };

test('a level that can be won has its par, its tier and a solution that plays', () => {
  const r = checkLevel(LEVEL) as { status: string; par: number; label: string; solution: Move[] };
  expect([r.status, r.par, r.label]).toEqual(['ok', 2, 'Easy']);
  const B = compile(LEVEL);
  expect(isWon(B, replay(B, r.solution)!.at(-1)!)).toBe(true);
});

test('a level without a way out, a broken one, and one too big for the search are told apart', () => {
  expect(checkLevel({ ...LEVEL, rows: ['######', '#....#', '#....#', '######'] }).status).toBe('unsolvable');
  expect(checkLevel({ ...LEVEL, blocks: ['A.....', '...B..', '......', '......'] })).toMatchObject({ status: 'invalid' });
  const hard = makeEndless({ tier: 3, seed: 5, timeMs: 4000 })!;
  expect(checkLevel(hard, { maxStates: 1 }).status).toBe('unknown');
}, 20000);

test('Generate keeps the field that was drawn, and the extras asked for', () => {
  const rows = ['########', '#...####', '#.....##', '#......#', '#......#', '##.....#', '########'], none = rows.map((r) => '.'.repeat(r.length));
  const g = fillField({ level: { rows, blocks: none, kinds: [], exits: [] }, tier: 1, pick: ['ice'], seed: 2, timeMs: 6000 })!;
  const floor = (l: string[]) => l.map((r) => r.replace(/[^#.a-gt-z]/g, '#').replace(/[^#]/g, '.'));
  const trimmed = (l: string[]) => floor(l).filter((r) => r.includes('.')).map((r) => r.trim());
  expect(trimmed(g.rows).join('\n')).toBe(trimmed(rows).join('\n'));
  expect(g.features).toEqual(['ice']);
}, 20000);

test('a tip is the first move of a shortest way; where none is left it says so', () => {
  const B = compile(LEVEL), tip = findTip(B, start(B));
  expect(tip.status).toBe('ok');
  expect(findTip(B, apply(B, start(B), tip.move!)).status).toBe('ok');
  const shut = compile({ rows: ['######', '#t...1', '######'], blocks: ['......', '..AB..', '......'], kinds: ['A2', 'B0'], exits: [] });
  expect(findTip(shut, start(shut)).status).toBe('stuck');
  expect([1, 8, 16, 60].map(tipLimit)).toEqual([1, 2, 3, 4]);
});

test('Endless takes the size and the extras asked for', () => {
  const l = makeEndless({ tier: 2, pick: ['mat'], size: 'small', seed: 3, timeMs: 5000 })!;
  expect(l.features).toEqual(['mat']);
  expect(l.rows.length).toBeLessThanOrEqual(8);
}, 20000);
