import { describe, expect, it, test } from 'vitest';
import { LEVELS } from '../levels';
import { compile } from '../core/board.js';
import { SCENES } from '../game/scenes';
import type { Layout } from '../core/types';
import { blank, cropped, draw, N, onBlock, onExit, sheetOf, windowOf, type FieldTool, type Stroke } from './tools';

const at = (x: number, y: number) => y * N + x;
function stroke(l: Layout, tool: FieldTool, color: number, cells: number[]): Layout {
  let s: Stroke = { tool, color };
  cells.forEach((c, i) => { const d = draw(l, s, c, i === 0); l = d.level; s = d.stroke; });
  return l;
}
const own = ({ rows, blocks, kinds, exits }: Layout) => ({ rows, blocks, kinds, exits });
// the blank field is 6 by 6 in the middle of the sheet: its floor begins at 5, 5
const O = 5;

describe('the sheet', () => {
  it('gives back every level as it was', () => {
    for (const l of [...LEVELS, ...Object.values(SCENES)]) expect(cropped(sheetOf(l))).toEqual(own(l));
  });
  it('a blank level has a field and nothing else', () => {
    expect(cropped(blank()).rows).toEqual(['########', ...Array(6).fill('#......#'), '########']);
    expect(compile(cropped(blank())).errors).toEqual(['noBlocks']);
  });
  it('what is shown has room round the level and stays on the sheet', () => {
    expect(windowOf(blank())).toEqual({ x: 3, y: 3, w: 10, h: 10 });
    const wide = stroke(blank(), 'floor', 1, Array.from({ length: 14 }, (_, i) => at(i + 1, O)));
    expect(windowOf(wide)).toMatchObject({ x: 0, w: N });
  });
});

describe('strokes', () => {
  it('a block is one drag, and the floor comes with it', () => {
    const l = stroke(blank(), 'block', 2, [at(O, O), at(O - 1, O), at(O - 2, O)]);
    expect(l.kinds).toEqual(['A2']);
    expect(cropped(l).rows[1]).toBe('#........#');
    expect(l.blocks.join('').split('A').length - 1).toBe(3);
  });
  it('a stroke that starts on a block colours it and makes it larger; it never takes the cells of another', () => {
    let l = stroke(blank(), 'block', 2, [at(O, O)]);
    l = stroke(l, 'block', 3, [at(O + 2, O)]);
    l = stroke(l, 'block', 4, [at(O, O), at(O + 1, O), at(O + 2, O), at(O + 3, O)]);
    expect(l.kinds).toEqual(['A4', 'B3']);
    expect(l.blocks[O]!.slice(O, O + 4)).toBe('AAB.');
  });
  it('a block has at most nine cells', () => {
    let l = blank(), s: Stroke = { tool: 'block', color: 1 }, full: string | undefined;
    for (let i = 0; i < 10; i++) { const d = draw(l, s, at(O + (i < 6 ? i : 11 - i), O + (i < 6 ? 0 : 1)), i === 0); l = d.level; s = d.stroke; full ??= d.full; }
    expect(full).toBe('cells');
  });
  it('exits go into the wall beside the floor only', () => {
    let l = stroke(blank(), 'exit', 1, [at(O - 1, O), at(O - 1, O + 1), at(O, O + 1)]);
    expect(cropped(l).rows.map((r) => r[0]).join('')).toBe('#11#####');
    l = stroke(l, 'exit', 1, [at(1, 1)]);
    expect(l.rows[1]![1]).toBe('#');
  });
  it('the eraser takes only what it began with', () => {
    let l = stroke(blank(), 'block', 1, [at(O, O), at(O + 1, O)]);
    l = stroke(l, 'mat', 2, [at(O + 3, O)]);
    expect(stroke(l, 'erase', 1, [at(O, O), at(O + 1, O), at(O + 2, O)])).toMatchObject({ kinds: [], rows: l.rows });
    const floor = stroke(l, 'erase', 1, [at(O + 3, O), at(O + 2, O), at(O + 1, O)]);
    expect(floor.rows[O]!.slice(O, O + 4)).toBe('..#.'); // a carpet turns into floor first, and the block stays
    expect(floor.kinds).toEqual(['A1']);
  });
});

describe('extras', () => {
  it('a tap on a block changes it, and round again takes it away', () => {
    let l = stroke(blank(), 'block', 1, [at(O, O)]);
    const tap = (tool: Parameters<typeof onBlock>[1], color = 1, back = false) => { l = onBlock(l, tool, color, at(O, O), back)!; return l.kinds[0]; };
    expect([tap('ice'), tap('ice'), tap('ice', 1, true), tap('ice', 1, true)]).toEqual(['A1i1', 'A1i2', 'A1i1', 'A1']);
    expect([tap('arrow'), tap('arrow'), tap('arrow')]).toEqual(['A1h', 'A1v', 'A1']);
    expect([tap('layer', 3), tap('layer', 3), tap('layer', 1)]).toEqual(['A13', 'A1', 'A1']);
    expect([tap('key'), tap('lock'), tap('lock')]).toEqual(['A1k', 'A1l', 'A1']);
    expect([tap('fuse'), tap('fuse', 1, true)]).toEqual(['A1f1', 'A1']);
    expect(onBlock(l, 'ice', 1, at(O + 1, O))).toBeNull();
    expect([tap('ice'), tap('crate'), tap('crate'), tap('crate', 1, true), tap('crate', 1, true)]).toEqual(['A1i1', 'A0c1', 'A0c2', 'A0c1', 'A0']);
  });
  it('a crate has nothing else, and a colour or stone drawn on it makes it a block again', () => {
    const l = onBlock(stroke(blank(), 'stone', 1, [at(O, O)]), 'crate', 1, at(O, O))!;
    for (const tool of ['arrow', 'ice', 'key'] as const) expect(onBlock(l, tool, 1, at(O, O)), tool).toBeNull();
    expect([stroke(l, 'block', 3, [at(O, O)]).kinds, stroke(l, 'stone', 3, [at(O, O)]).kinds]).toEqual([['A3'], ['A0']]);
  });
  it('a stone has nothing but arrows', () => {
    const l = stroke(blank(), 'stone', 1, [at(O, O)]);
    expect(l.kinds).toEqual(['A0']);
    expect(onBlock(l, 'ice', 1, at(O, O))).toBeNull();
    expect(onBlock(l, 'arrow', 1, at(O, O))!.kinds).toEqual(['A0h']);
  });
  it('a tap on an exit changes all of it, and round again it is plain', () => {
    let l = stroke(blank(), 'exit', 4, [at(O, O - 1), at(O + 1, O - 1)]);
    const tap = (tool: Parameters<typeof onExit>[1], color = 1, back = false) => { l = onExit(l, tool, color, at(O + 1, O - 1), back) as Layout; return [cropped(l).rows[0]!.slice(1, 3), ...l.exits]; };
    expect(tap('shutter')).toEqual(['AA', 'A4o']);
    expect(tap('shutter')).toEqual(['AA', 'A4c']);
    expect(tap('shutter')).toEqual(['44']);
    expect(tap('change', 2)).toEqual(['AA', 'A42']);
    expect(tap('count')).toEqual(['AA', 'A4x1']);
    expect(tap('count', 1, true)).toEqual(['44']);
    expect([tap('frost'), tap('frost'), tap('latch'), tap('latch')]).toEqual([['AA', 'A4i1'], ['AA', 'A4i2'], ['AA', 'A4l'], ['44']]);
    expect(onExit(l, 'count', 1, at(O, O))).toBeNull();
  });
});

test('a field as wide as it gets keeps a cell for an exit on both sides', () => {
  for (const turn of [false, true]) {
    const rows = turn ? ['###', ...Array(14).fill('#.#'), '#1#'] : ['################', '#..............1', '################'];
    const l = sheetOf({ rows, blocks: rows.map((r) => '.'.repeat(r.length)), kinds: [], exits: [] });
    const floor = l.rows.flatMap((r, y) => [...r].flatMap((ch, x) => (ch === '.' ? [turn ? y : x] : [])));
    expect([Math.min(...floor), Math.max(...floor)]).toEqual([1, N - 2]);
  }
});

test('an exit or a block does not take its own colour a second time, and keeps what it has', () => {
  const rows = ['#####', '#...A', '#####'], l = sheetOf({ rows, blocks: ['.....', '.A...', '.....'], kinds: ['A12'], exits: ['A1c'] });
  const cell = (rs: string[], ch: string) => rs.join('').indexOf(ch);
  expect(onExit(l, 'change', 1, cell(l.rows, 'A'))).toBe(l);
  expect(onBlock(l, 'layer', 1, cell(l.blocks, 'A'))).toBe(l);
  expect((onExit(l, 'change', 3, cell(l.rows, 'A')) as Layout).exits).toEqual(['A13']);
});

test('a level with 26 special exits takes no more', () => {
  const l = sheetOf({ rows: ['#ABCDEFGHIJKLMN#', '#..............#', '#OPQRSTUVWXYZ1##'], blocks: Array(3).fill('.'.repeat(16)), kinds: [], exits: [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((e) => e + '2x1') });
  expect(onExit(l, 'count', 1, l.rows.join('').indexOf('1'))).toBe('full');
});
