import { expect, test } from 'vitest';
import { changed, featuresFrom, optionsOf, sizeIn, type EndlessOptions } from './options';

const ALL = ['ice', 'door', 'laser'];
const start: EndlessOptions = { mode: 'mix', off: [], pick: [], size: [0, 2], tilings: ['hex', 'oct'] };

test('nothing stored is the start, as a copy', () => {
  const o = optionsOf(undefined, ALL, start);
  expect(o).toEqual(start);
  o.off.push('ice');
  o.size![1] = 3;
  o.tilings!.pop();
  expect(start).toEqual({ mode: 'mix', off: [], pick: [], size: [0, 2], tilings: ['hex', 'oct'] });
});

test('good values are kept, lists in the order of the game', () => {
  const o = { mode: 'pick', off: ['door'], pick: ['laser', 'ice'], size: [3, 3], tilings: ['oct'] };
  expect(optionsOf(o, ALL, start)).toEqual({ ...o, pick: ['ice', 'laser'] });
});

test.each([null, 7, 'x', [], { mode: 'all', off: 'ice', pick: 3, size: 'big', tilings: {} }])('%j falls back to the start', (x) => {
  expect(optionsOf(x, ALL, start)).toEqual(start);
});

test.each([[[2, 1]], [[-1, 2]], [[0, 4]], [[0.5, 2]], [[1]], [[null, null]], [['0', '1']]])('the size %j falls back to the start', (size) => {
  expect(optionsOf({ size }, ALL, start).size).toEqual([0, 2]);
});

test('one broken value leaves the others; unknown features and tilings are dropped, and a tiling stays on', () => {
  expect(optionsOf({ mode: 'pick', off: ['gone', 'ice'], pick: null, size: [9, 9], tilings: [] }, ALL, start))
    .toEqual({ mode: 'pick', off: ['ice'], pick: [], size: [0, 2], tilings: ['hex', 'oct'] });
  expect(optionsOf({ tilings: ['gone', 'oct'] }, ALL, start).tilings).toEqual(['oct']);
});

test('a game without sizes or tilings gets none', () => {
  expect(optionsOf({ size: [0, 1], tilings: ['hex'] }, ALL, { mode: 'mix', off: [], pick: [] })).toEqual({ mode: 'mix', off: [], pick: [] });
});

test('changed: what New level goes by, not a pick that waits', () => {
  expect(changed(optionsOf(null, ALL, start), start)).toBe(false);
  expect(changed({ ...start, pick: ['ice'] }, start)).toBe(false);
  expect(changed({ ...start, off: ['ice'] }, start)).toBe(true);
  expect(changed({ ...start, mode: 'pick' }, start)).toBe(true);
  expect(changed({ ...start, size: [0, 3] }, start)).toBe(true);
  expect(changed({ ...start, tilings: ['hex'] }, start)).toBe(true);
});

test('the generators hear of a mix only when something is off', () => {
  expect(featuresFrom({ ...start, pick: ['ice'] }, ALL)).toEqual({});
  expect(featuresFrom({ ...start, off: ['door'] }, ALL)).toEqual({ allow: ['ice', 'laser'] });
  expect(featuresFrom({ ...start, off: ALL }, ALL)).toEqual({ allow: [] });
  expect(featuresFrom({ ...start, mode: 'pick', off: ['door'] }, ALL)).toEqual({ pick: [] });
  expect(featuresFrom({ ...start, mode: 'pick', pick: ['ice'] }, ALL)).toEqual({ pick: ['ice'] });
});

test('a size: the usual ones within the range, else the nearest', () => {
  expect([0, 0.99].map((r) => sizeIn([0, 3], [1, 2], () => r))).toEqual([1, 2]);
  expect([0, 0.99].map((r) => sizeIn([2, 3], [1, 2], () => r))).toEqual([2, 2]);
  expect(sizeIn([0, 0], [1, 2])).toBe(0);
  expect(sizeIn([0, 1], [2, 3])).toBe(1);
  expect(sizeIn([2, 3], [0])).toBe(2);
});
