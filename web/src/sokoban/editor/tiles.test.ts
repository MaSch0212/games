import { expect, test } from 'vitest';
import { centered, emptyRoom, paint, place, resize, squared, TILES, tileName } from './tiles';
import { parseLevel } from '../core/engine.js';

test('the player and boxes share a cell only with a plain target', () => {
  expect(place('.', '@')).toBe('+');
  expect(place('*', '@')).toBe('+');
  expect(place('~', '@')).toBe('@');
  expect(place('.', '$')).toBe('*');
  expect(place('@', '.')).toBe('+');
  expect(place('$', '.')).toBe('*');
  expect(place('+', '#')).toBe('#');
});

test('there is only ever one player', () => {
  const rows = paint(['#####', '#@ .#', '#####'], 3, 1, '@');
  expect(rows).toEqual(['#####', '#  +#', '#####']);
  expect(paint(rows, 1, 1, '@')).toEqual(['#####', '#@ .#', '#####']);
  expect(paint(rows, 9, 9, '#')).toBe(rows);
});

test('resizing adds walls at the right and bottom, and takes cells away there', () => {
  expect(resize(['#@#'], 4, 2)).toEqual(['#@##', '####']);
  expect(resize(['#@.#', '####'], 2, 1)).toEqual(['#@']);
  expect(squared(['###', '#']).every((r) => r.length === 3)).toBe(true);
});

test('a new room is a valid layout apart from its missing targets', () => {
  expect(parseLevel(emptyRoom()).errors).toEqual(['no targets']);
});

test('every tile is a known tile of the engine and has a name', () => {
  for (const ch of TILES) {
    const L = parseLevel(['#####', `#@${ch === '@' ? ' ' : ch}.#`, '#####']);
    expect(L.errors.filter((e: string) => e.startsWith('unknown tile'))).toEqual([]);
    expect(tileName(ch)).not.toMatch(/^tile\.|\{x\}/);
  }
});

test('centered puts a smaller level in the middle of a room of walls', () => {
  expect(centered(['####', '#@.#', '#$ #', '####'], 8, 6)).toEqual([
    '########', '########', '###@.###', '###$ ###', '########', '########',
  ]);
  expect(centered(['###', '#@#'], 3, 2)).toEqual(['###', '#@#']);
});
