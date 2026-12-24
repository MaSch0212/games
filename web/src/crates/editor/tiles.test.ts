import { expect, test } from 'vitest';
import { draw, drawable, emptyRoom, GROUPS, MAX_H, MAX_W, paint, place, reach, squared, tileAbout, TILES, tileName, trimmed } from './tiles';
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

test('short rows are filled up with walls', () => {
  expect(squared(['###', '#']).every((r) => r.length === 3)).toBe(true);
});

const ROOM = ['#####', '#@$.#', '#####'];

test('drawing outside the room makes it larger, with its walls', () => {
  expect(draw(ROOM, 2, 1, ' ')).toEqual({ rows: ['#####', '#@ .#', '#####'], left: 0, top: 0 });
  expect(draw(ROOM, 4, 1, ' ')).toEqual({ rows: ['######', '#@$. #', '######'], left: 0, top: 0 }); // its wall
  expect(draw(ROOM, 6, 1, ' ')!.rows).toEqual(['########', '#@$.## #', '########']);
  expect(draw(ROOM, 2, 4, '$')!.rows).toEqual(['#####', '#@$.#', '#####', '#####', '##$##', '#####']);
});

test('at the left and the top it says how many columns and rows came first', () => {
  expect(draw(ROOM, 0, 1, ' ')).toEqual({ rows: ['######', '# @$.#', '######'], left: 1, top: 0 });
  expect(draw(ROOM, -1, -1, '~')).toEqual({ rows: ['#######', '#~#####', '#######', '###@$.#', '#######'], left: 2, top: 2 });
});

test('the room gets smaller when its edge becomes wall', () => {
  expect(draw(['######', '# @$.#', '######'], 1, 1, '#')).toEqual({ rows: ROOM, left: -1, top: 0 });
  expect(draw(['######', '#@$. #', '######'], 4, 1, '#')).toEqual({ rows: ROOM, left: 0, top: 0 });
});

test('nothing changes: the same rows, so no step to undo', () => {
  expect(draw(ROOM, 1, 1, '@')!.rows).toBe(ROOM);
  expect(draw(ROOM, 0, 0, '#')!.rows).toBe(ROOM);
  expect(draw(ROOM, 9, 9, '#')!.rows).toBe(ROOM);
});

test('the player who moves out of the room leaves its old cell', () => {
  const { rows } = draw(ROOM, 5, 1, '@')!;
  expect(rows.join('').match(/@/g)).toHaveLength(1);
  expect(rows[1]).toBe('# $.#@#');
});

test('a room of only walls is still a room', () => {
  const { rows } = draw(['###', '#@#', '###'], 1, 1, '#')!;
  expect(rows).toEqual(['###', '###', '###']);
  expect(reach(rows)).toBeNull();
});

test('a room has a largest size, and drawable tells where it ends', () => {
  const wide = ['#'.repeat(MAX_W), `#${' '.repeat(MAX_W - 2)}#`, '#'.repeat(MAX_W)];
  expect(draw(wide, MAX_W - 1, 1, ' ')).toBeNull();
  expect(draw(wide, -1, 1, ' ')).toBeNull();
  expect(draw(wide, 1, 3, ' ')!.rows).toHaveLength(5);
  expect(drawable(wide).x).toEqual([0, MAX_W - 1]);
  const { x, y } = drawable(ROOM);
  expect(draw(ROOM, x[1], 1, ' ')!.rows[0]).toHaveLength(MAX_W);
  expect(draw(ROOM, x[1] + 1, 1, ' ')).toBeNull();
  expect(draw(ROOM, x[0], 1, ' ')!.rows[0]).toHaveLength(MAX_W);
  expect(draw(ROOM, x[0] - 1, 1, ' ')).toBeNull();
  expect(draw(ROOM, 1, y[1], ' ')!.rows).toHaveLength(MAX_H);
  expect(draw(ROOM, 1, y[1] + 1, ' ')).toBeNull();
});

test('a laser stands in the wall and needs none behind it', () => {
  expect(draw(ROOM, 0, 1, 'R')).toEqual({ rows: ['#####', 'R@$.#', '#####'], left: 0, top: 0 });
});

test('a level from before, with floor at its edge, gets its walls with the first change', () => {
  expect(draw(['  @', ' $.'], 0, 0, '#')).toEqual({ rows: ['#####', '## @#', '# $.#', '#####'], left: 1, top: 1 });
  // as large as a room may be, but open at the edge: with walls it would be too large, so it stays open
  const open = Array.from({ length: 3 }, () => ' '.repeat(MAX_W));
  expect(draw(open, 3, 1, '$')!.rows[0]).toHaveLength(MAX_W);
});

test('a generated level comes without the walls that are too many', () => {
  expect(trimmed(['#######', '#######', '##@$.##', '#####'])).toEqual(ROOM);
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

test('every group is a word, and no tile is in two of them', () => {
  expect(new Set(GROUPS.map((g) => g.id)).size).toBe(GROUPS.length);
  expect(new Set(TILES).size).toBe(TILES.length);
});

test('every tile says in a line what it does', () => {
  for (const ch of TILES) expect([ch, tileAbout(ch)]).toEqual([ch, expect.stringMatching(/^[A-Z].{12,75}\.$/)]);
});
