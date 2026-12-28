import { expect, test } from 'vitest';
import { compile } from '../core/board.js';
import type { Layout } from '../core/types';
import { LEVELS } from '../levels';
import { cropped, sheetOf } from './tools';
import { mended, moveTray, tapTray } from './trays';

const layout = (rows: string[], lanes: string[], more: Partial<Layout> = {}): Layout => ({ rows, parts: [], covers: [], lanes, room: 6, ...more });
const two = layout(['12'], ['112', '221']);
const lanes = (l: Layout | string) => (typeof l === 'string' ? l : l.lanes);

test('a tray goes where it is dropped, in its lane and in another one', () => {
  expect(lanes(moveTray(two, { lane: 0, i: 0 }, { lane: 0, i: 3 }))).toEqual(['121', '221']);
  expect(lanes(moveTray(two, { lane: 0, i: 2 }, { lane: 0, i: 0 }))).toEqual(['211', '221']);
  expect(lanes(moveTray(two, { lane: 0, i: 0 }, { lane: 1, i: 1 }))).toEqual(['12', '2121']);
  expect(moveTray(two, { lane: 0, i: 1 }, { lane: 0, i: 2 })).toBe(two);
  expect(moveTray(layout(['12'], ['1', '12122']), { lane: 0, i: 0 }, { lane: 1, i: 0 })).toBe('last');
});

test('a joined tray stays joined beside its partner, and is loose away from it', () => {
  const l = layout(['12'], ['1a1', '2a2', '12']);
  expect(lanes(moveTray(l, { lane: 0, i: 0 }, { lane: 0, i: 2 }))).toEqual(['11a', '2a2', '12']);
  expect(lanes(moveTray(l, { lane: 1, i: 0 }, { lane: 2, i: 0 }))).toEqual(['11', '2', '212']);
});

test('each kind is set with a tap', () => {
  const hidden = tapTray(two, 'trayHidden', { lane: 0, i: 1 }) as Layout;
  expect([hidden.lanes, lanes(tapTray(hidden, 'trayPlain', { lane: 0, i: 1 }))]).toEqual([['1?12', '221'], two.lanes]);
  // joined with the one beside it, then with the others near it, then with none
  let l = two; const seen: string[] = [];
  for (let i = 0; i < 4; i++) { l = tapTray(l, 'trayJoin', { lane: 0, i: 1 }) as Layout; seen.push(l.lanes.join(' ')); }
  expect(seen).toEqual(['11a2 22a1', '11a2 221a', '11a2 2a21', '112 221']);
  // the lock belongs to the silver key: it moves
  expect(tapTray(two, 'trayLock', { lane: 0, i: 0 })).toBe('noKey');
  const keyed = layout(['A2'], ['11!2', '221'], { parts: ['A1ks'] });
  expect(lanes(tapTray(keyed, 'trayLock', { lane: 1, i: 2 }))).toEqual(['112', '22!1']);
  expect(tapTray(keyed, 'trayHidden', { lane: 0, i: 2 })).toBe('locked');
});

test('ice, wool and two colours are set with a tap, too, and wool stays with its ball', () => {
  const ice = tapTray(two, 'trayIce', { lane: 0, i: 1 }) as Layout;
  expect([ice.lanes, lanes(tapTray(ice, 'trayIce', { lane: 0, i: 1 }))]).toEqual([['1*12', '221'], two.lanes]);
  const duo = tapTray(two, 'trayDuo', { lane: 0, i: 0 }) as Layout;
  expect([duo.lanes, compile(duo).errors, lanes(tapTray(duo, 'trayDuo', { lane: 0, i: 0 }))]).toEqual([['1/21', '221'], undefined, ['121', '221']]);
  expect(tapTray(two, 'trayDuo', { lane: 0, i: 2 })).toBe('noDuo');
  expect(tapTray(two, 'trayWool', { lane: 0, i: 0 })).toBe('noBall');
  const ball = layout(['A2'], ['11B2', '221'], { parts: ['A1kb'] });
  expect(tapTray(ball, 'trayPlain', { lane: 0, i: 2 })).toBe('lastWool');
  const more = tapTray(ball, 'trayWool', { lane: 0, i: 1 }) as Layout;
  expect([more.lanes, lanes(tapTray(more, 'trayWool', { lane: 0, i: 2 }))]).toEqual([['1B1B2', '221'], ['1B12', '221']]);
  // without its ball the wool is gone, with another one it lies somewhere
  expect(mended(sheetOf({ ...ball, parts: [], rows: ['12'] })).lanes).toEqual(['112', '221']);
  expect(compile(cropped(mended(sheetOf({ ...ball, parts: ['A1kc'] })))).errors).toBeUndefined();
  // a tray for two loses the half nobody fills any more
  expect(compile(cropped(mended(sheetOf({ ...duo, rows: ['13'] })))).errors).toBeUndefined();
});

test('after a change of the boxes the order stays, and the trays fit again', () => {
  const own = sheetOf(two), more = sheetOf({ ...two, rows: ['123'] }), other = sheetOf({ ...two, rows: ['13'] });
  expect(mended(own)).toBe(own);
  expect(mended(more).lanes).toEqual(['11233', '2213']);
  expect(mended(other).lanes).toEqual(['113', '133']);
  // a colour of a campaign level's boxes painted over: always trays that fit
  for (const l of LEVELS.filter((_, i) => i % 29 === 0)) {
    const s = mended(sheetOf({ ...l, rows: l.rows.map((r) => r.replace(/2/g, '1')) }));
    expect(compile(cropped(s)).errors, l.id).toBeUndefined();
  }
});
