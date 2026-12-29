import { describe, expect, it, test } from 'vitest';
import { LEVELS } from '../levels';
import { checkLevel } from '../core/check.js';
import type { Layout } from '../core/types';
import { SCENES } from '../game/help-scenes';
import { blank, boxAt, boxCount, cropped, type Dealing, dealt, draw, faults, N, sheetOf, type Stroke, tap } from './tools';

const layout = (rows: string[], more: Partial<Layout> = {}): Layout => ({ rows, parts: [], covers: [], lanes: [], room: 6, ...more });
const own = ({ rows, parts, covers, lanes, room }: Layout) => ({ rows, parts, covers, lanes, room });
/** A cell of the blank board (4 by 4, at the lower edge and in the middle). */
const at = (x: number, y: number) => (N - 4 + y) * N + 2 + x;
function stroke(l: Layout, tool: Stroke['tool'], color: number, cells: number[], down = false): Layout {
  let s: Stroke = { tool, color };
  cells.forEach((c, i) => { const d = draw(l, s, c, i === 0, down); l = d.level; s = d.stroke; });
  return l;
}
const PLAIN: Dealing = { lanes: 3, mix: 'mid', trays: 'plain', seed: 1 };

test('every level comes back from the sheet as it was', () => {
  for (const l of [...LEVELS, ...Object.values(SCENES).map((s) => s.level)]) expect(cropped(sheetOf(l))).toEqual(own(l));
});

test('the blank board is empty, and says what is missing', () => {
  expect(cropped(blank()).rows).toEqual(['....', '....', '....', '....']);
  expect(faults(cropped(blank()))).toEqual(['none']);
});

describe('drawing', () => {
  it('boxes take the colour, and keep their extra when painted over', () => {
    let l = stroke(blank(), 'box', 3, [at(0, 3), at(1, 3)]);
    expect(cropped(l).rows[3]).toBe('33..');
    l = tap(l, 'hidden', 1, at(0, 3)) as Layout;
    l = stroke(l, 'box', 5, [at(0, 3)]);
    expect(boxAt(l, at(0, 3))).toMatchObject({ color: 5, hidden: true });
  });
  it('the eraser takes the cover first, then what stands there, then the square; one stroke takes one kind', () => {
    let l = stroke(stroke(blank(), 'box', 1, [at(0, 3)]), 'plate', 1, [at(0, 3), at(1, 3)]);
    expect(l.covers).toHaveLength(1);
    l = stroke(l, 'erase', 1, [at(0, 3), at(1, 3)]);
    expect([l.covers, cropped(l).rows[3]]).toEqual([[], '1...']);
    l = stroke(l, 'erase', 1, [at(0, 3), at(1, 3)]);
    expect(cropped(l).rows[3]).toBe('....');
    l = stroke(l, 'erase', 1, [at(0, 3)]);
    expect(cropped(l).rows[3]).toBe('#...');
  });
  it('a doubler gets as wide as the drag, in one row, and gives up single cells', () => {
    expect(cropped(stroke(blank(), 'tube', 1, [at(1, 3)])).rows[3]).toBe('.=..');
    expect(cropped(stroke(blank(), 'tube', 1, [at(0, 3), at(3, 3), at(2, 2)])).rows.slice(2)).toEqual(['....', '===.']);
    const l = stroke(blank(), 'tube', 1, [at(3, 3), at(0, 3)]);
    expect(cropped(l).rows[3]).toBe('====');
    expect(cropped(stroke(l, 'box', 1, [at(2, 3)])).rows[3]).toBe('==1=');
    expect(cropped(stroke(l, 'erase', 1, [at(3, 3)])).rows[3]).toBe('===.');
  });
  it('a cover grows with the drag; a tap on it raises its number, the right button lowers it', () => {
    let l = stroke(blank(), 'crate', 1, [at(0, 2), at(1, 2), at(1, 3)]);
    expect(cropped(l).covers).toEqual(['c0222:2']);
    l = stroke(l, 'crate', 1, [at(1, 3)]);
    expect(cropped(l).covers).toEqual(['c0222:3']);
    l = stroke(l, 'crate', 1, [at(1, 3)], true);
    expect(cropped(l).covers).toEqual(['c0222:2']);
  });
  it('a double floor brings its boxes, and a tap paints the one below', () => {
    let l = stroke(blank(), 'stack', 2, [at(0, 3), at(1, 3)]);
    expect([cropped(l).rows[3], cropped(l).covers, boxCount(l)]).toEqual(['22..', ['s0321:22'], 4]);
    l = stroke(l, 'stack', 4, [at(1, 3)]);
    expect(cropped(l).covers).toEqual(['s0321:24']);
    // without its box on top it goes as well
    expect(stroke(stroke(l, 'erase', 1, [at(0, 3)]), 'erase', 1, [at(0, 3)]).covers).toEqual([]);
  });
});

describe('taps', () => {
  const two = stroke(blank(), 'box', 1, [at(0, 3), at(1, 3)]);
  it('go through what an extra can be and back to a plain box', () => {
    for (const [tool, times] of [['hidden', 2], ['geode', 2], ['arrow', 5], ['key', 4]] as const) {
      let l = two;
      for (let i = 0; i < times; i++) { l = tap(l, tool, 1, at(0, 3)) as Layout; if (i < times - 1) expect(l.parts, tool).toHaveLength(1); }
      expect(l, tool).toEqual(two);
    }
  });
  it('tie two boxes to each other, and untie both', () => {
    const l = tap(two, 'tied', 1, at(0, 3)) as Layout;
    expect(l.parts).toEqual(['A1=B', 'B1=A']);
    expect(tap(l, 'tied', 1, at(0, 3))).toEqual(two);
    expect(stroke(l, 'erase', 1, [at(1, 3)]).parts).toEqual([]);
    expect(tap(stroke(blank(), 'box', 1, [at(0, 0)]), 'tied', 1, at(0, 0))).toBeNull();
  });
  it('make a box big, to the right, down and one again; it goes whole', () => {
    let l = tap(two, 'big', 1, at(1, 3)) as Layout;
    expect(cropped(l).rows[3]).toBe('11-.');
    expect(cropped(stroke(l, 'box', 4, [at(2, 3)])).rows[3]).toBe('14-.');
    expect(cropped(stroke(l, 'erase', 1, [at(2, 3)])).rows[3]).toBe('1...');
    expect(tap(l, 'geode', 1, at(2, 3))).toBeNull();
    expect(faults(cropped(dealt(l, PLAIN)))).toEqual([]);
    l = tap(l, 'big', 1, at(2, 3)) as Layout; // (nothing is below the last row)
    expect(l).toEqual(two);
    const up = stroke(blank(), 'box', 1, [at(0, 0)]), right = tap(up, 'big', 1, at(0, 0)) as Layout, down = tap(right, 'big', 1, at(0, 0)) as Layout;
    expect([cropped(right).rows.slice(0, 2), cropped(down).rows.slice(0, 2)]).toEqual([['1-..', '....'], ['1...', '|...']]);
    expect(tap(down, 'big', 1, at(0, 0))).toEqual(up);
  });
  it('chameleons, and what a tap changes on a gate and a parcel', () => {
    const l = tap(tap(two, 'chameleon', 1, at(0, 3)) as Layout, 'chameleon', 1, at(1, 3)) as Layout;
    expect(l.parts).toEqual(['A1~', 'B1~']);
    let g = stroke(two, 'gate', 1, [at(0, 3)]);
    expect(cropped(g).covers).toEqual(['d0311:x']);
    g = stroke(g, 'gate', 1, [at(0, 3)]);
    expect(cropped(g).covers).toEqual(['d0311:o']);
    let k = stroke(two, 'parcel', 1, [at(0, 3)]);
    k = stroke(k, 'parcel', 1, [at(0, 3)]);
    expect(cropped(k).covers).toEqual(['k0311:13']);
    expect(cropped(stroke(k, 'parcel', 2, [at(0, 3)])).covers).toEqual(['k0311:23']);
  });
  it('mixed boxes, moons, balls of wool and rollers', () => {
    let l = tap(two, 'mixed', 4, at(0, 3)) as Layout;
    expect(l.parts).toEqual(['A1+54']);
    l = tap(l, 'mixed', 2, at(0, 3)) as Layout;
    expect([l.parts, faults(cropped(dealt(l, PLAIN)))]).toEqual([['A1+42'], []]);
    expect(stroke(l, 'box', 4, [at(0, 3)]).parts).toEqual(['A4+12']);
    expect(tap(l, 'mixed', 2, at(0, 3))).toEqual(two);
    expect((tap(two, 'mixed', 1, at(0, 3)) as Layout).parts[0]).toMatch(/^A1\+[2-9]{2}$/);
    const moons = tap(tap(two, 'moon', 1, at(0, 3)) as Layout, 'moon', 1, at(1, 3)) as Layout;
    expect([moons.parts, faults(cropped(dealt(moons, PLAIN)))]).toEqual([['A1o', 'B1o'], []]);
    const ball = tap(two, 'ball', 1, at(0, 3)) as Layout, trays = dealt(ball, PLAIN);
    expect([ball.parts, faults(cropped(trays)), /A/.test(trays.lanes.join())]).toEqual([['A1ka'], [], true]);
    let r = stroke(two, 'roller', 1, [at(0, 3), at(1, 3)]);
    expect(cropped(r).covers).toEqual(['r0321:<']);
    r = stroke(r, 'roller', 1, [at(1, 3)]);
    expect(cropped(r).covers).toEqual(['r0321:>']);
  });
  it('a cat walks where it is drawn, turns round with a tap, and there is only one', () => {
    let l = stroke(two, 'cat', 1, [at(0, 3), at(1, 3), at(1, 2)]);
    expect(cropped(l).covers).toEqual(['n0311:>^']);
    expect(faults(cropped(dealt(l, PLAIN)))).toEqual([]);
    l = stroke(l, 'cat', 1, [at(1, 3)]);
    expect(cropped(l).covers).toEqual(['n1211:v<']);
    expect(cropped(stroke(l, 'erase', 1, [at(0, 3)])).covers).toEqual([]);
    l = stroke(blank(), 'cat', 1, [at(3, 0)]); // from a single cell to one beside it
    expect(cropped(l).covers).toEqual(['n3011:v']);
    expect(cropped(stroke(l, 'cat', 1, [at(0, 0), at(2, 0), at(1, 0)])).covers).toEqual(['n0011:>']);
    // a dispenser put on its trail takes the cat away
    expect((tap(l, 'feeder', 1, at(3, 1)) as Layout).covers).toEqual([]);
  });
  it('fill a dispenser and turn it; an extra needs a box', () => {
    let l = tap(blank(), 'feeder', 2, at(1, 1)) as Layout;
    l = tap(l, 'feeder', 3, at(1, 1)) as Layout;
    expect(l.parts).toEqual(['AFv23']);
    expect((tap(l, 'arrow', 1, at(1, 1)) as Layout).parts).toEqual(['AF<23']);
    expect((tap(l, 'feeder', 1, at(1, 1), true) as Layout).parts).toEqual(['AFv2']);
    expect(tap(l, 'hidden', 1, at(1, 1))).toBeNull();
  });
});

describe('the trays', () => {
  const l = stroke(stroke(blank(), 'box', 1, [at(0, 3), at(1, 3), at(2, 3)]), 'box', 2, [at(0, 2), at(1, 2)]);
  it('fit the boxes, in as many lanes as asked, and make a level that can be won', () => {
    const d = { ...dealt(l, PLAIN), room: 14 };
    expect(d.lanes).toHaveLength(3);
    expect(d.lanes.join('').length).toBe(15);
    expect(faults(cropped(d))).toEqual([]);
    expect(checkLevel(cropped(d)).status).toBe('ok');
  });
  it('stay while they fit, and are dealt anew when they do not or when asked', () => {
    const d = dealt(l, PLAIN);
    expect(dealt(d, { ...PLAIN, lanes: 5 })).toBe(d);
    expect(dealt(d, { ...PLAIN, lanes: 5 }, true).lanes).toHaveLength(5);
    expect(dealt(stroke(d, 'box', 4, [at(3, 3)]), PLAIN).lanes.join('').length).toBe(18);
  });
  it('where a box can never be opened there are none, and it says so', () => {
    const shut = dealt(sheetOf(layout(['1', '#', '.'])), PLAIN);
    expect([shut.lanes, faults(cropped(shut))]).toEqual([[], ['closed']]);
  });
});
