import { expect, test } from 'vitest';
import { MAX_ROWS } from '../core/check.js';
import { RH } from '../core/engine.js';
import { FOOT, TOP } from '../game/renderer.js';
import { cellsOf, EMPTY, isEmpty, rowsOf, rowsShown, unitFor, viewFor } from './grid';

test('rows become cells and rows again, without the empty ones below', () => {
  const rows = ['11223311223', '1.2.3.1.2.', '...........', '....5.....'];
  expect(rowsOf(cellsOf(rows, 12), 12)).toEqual(rows);
  expect(rowsOf(cellsOf([...rows, '...........'], 12), 12)).toEqual(rows);
  expect(rowsOf(cellsOf(EMPTY, 12), 12)).toEqual(EMPTY);
  expect([isEmpty(EMPTY), isEmpty(rows)]).toEqual([true, false]);
});

test('the board fills the stage, and only a tall level goes beyond it', () => {
  for (const [w, h] of [[390, 634], [600, 446], [660, 760]]) {
    const unit = unitFor(w, h), height = (level: number) => (viewFor(rowsShown(level, h, unit), h, unit) * RH + TOP + FOOT) * unit;
    expect(height(3)).toBeCloseTo(h, 0);
    expect(height(40)).toBeGreaterThan(h);
  }
});

test('there is room to build on below a level, up to the most rows', () => {
  expect(rowsShown(40, 634, 32)).toBeGreaterThan(40);
  expect(rowsShown(MAX_ROWS, 634, 32)).toBe(MAX_ROWS);
});
