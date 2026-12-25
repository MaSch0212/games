import { expect, test } from 'vitest';
import { parseCell } from '../core/cells.js';
import { brush, nextLevel, TOOLS, type ToolId } from './tools';

const cell = (text: string, frost = 0) => ({ text, frost });
const put = (id: ToolId, text: string, o: { frost?: number; level?: number; fuse?: number; puzzle?: boolean } = {}) => brush(id, cell(text, o.frost), { level: 1, fuse: 12, puzzle: false, ...o });

test('every tool places a cell the rules know', () => {
  for (const id of TOOLS) for (const from of ['*.', 'c.', 'S2', '##', '__', 'P.']) expect(() => parseCell(put(id, from).text)).not.toThrow();
});

test('a jewel keeps what lies on it, and a mark keeps its jewel', () => {
  expect(put('b', 'ax').text).toBe('bx');
  expect(put('*', 'cL').text).toBe('*L');
  expect(put('ember', 'cx').text).toBe('ce');
  expect(put('chain', '*.').text).toBe('*x');
  expect(put('fuse', 'd.', { fuse: 3 }).text).toBe('dC');
  expect([put('lantern', 'cx').text, put('b', '*l').text]).toEqual(['cl', 'bl']);
  // nothing to keep on a stone or a gap
  expect([put('b', 'S2').text, put('aurora', '##').text]).toEqual(['b.', '*u']);
});

test('frost lies below what is there, but not on a gap; a gap takes it away', () => {
  expect(put('frost', 'S1', { level: 2 })).toEqual(cell('S1', 2));
  expect(put('frost', '##')).toEqual(cell('##'));
  expect(put('gap', 'a.', { frost: 2 })).toEqual(cell('##'));
  expect(put('b', 'a.', { frost: 1 })).toEqual(cell('b.', 1));
});

test('erasing leaves a jewel of any kind, in a puzzle nothing', () => {
  expect(put('erase', 'S3', { frost: 1 })).toEqual(cell('*.'));
  expect(put('erase', 'a.', { puzzle: true })).toEqual(cell('__'));
  // in a puzzle every jewel is one the player can see
  expect(put('chain', '__', { puzzle: true }).text).toBe('ax');
});

test('a stroke that begins on the same thing goes one step on: chains, hits and layers', () => {
  expect([nextLevel('chain', cell('a.')), nextLevel('chain', cell('ax')), nextLevel('chain', cell('ay'))]).toEqual([1, 2, 1]);
  expect(['*.', 'S1', 'S2', 'S3'].map((c) => nextLevel('stone', cell(c)))).toEqual([1, 2, 3, 1]);
  expect([nextLevel('treasure', cell('T1')), nextLevel('treasure', cell('S2')), put('treasure', 'a.', { level: 2 }).text]).toEqual([2, 1, 'T2']);
  expect([0, 1, 2].map((n) => nextLevel('frost', cell('a.', n)))).toEqual([1, 2, 1]);
  expect(nextLevel('ember', cell('ae'))).toBe(1);
  expect([put('chain', 'a.', { level: 2 }).text, put('stone', 'a.', { level: 3 }).text]).toEqual(['ay', 'S3']);
});
