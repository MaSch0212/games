import { expect, test } from 'vitest';
import { between, cellAt, fitView, heldIn, onTheWay, zoomAt } from './view';

const AREA = { left: 0, top: 60, width: 390, height: 640 };
const RING = { x: true, y: true };

test('the room lies in the middle of the area with a free cell at each side', () => {
  const v = fitView({ x: 0, y: 0, w: 10, h: 8 }, AREA, RING);
  expect(v).toEqual({ tile: 32, x: 35, y: 252 });
  // the ground's cells keep their numbers when the room starts elsewhere
  const moved = fitView({ x: -2, y: 0, w: 10, h: 8 }, AREA, RING);
  expect(moved).toEqual({ ...v, x: v.x + 2 * 32 });
  expect(fitView({ x: 0, y: 0, w: 10, h: 8 }, AREA, { x: false, y: false }).tile).toBeGreaterThan(v.tile);
});

test('a place on the screen finds its cell, also left of the room', () => {
  const v = { tile: 32, x: 35, y: 257 };
  expect(cellAt(v, 35, 257)).toEqual({ x: 0, y: 0 });
  expect(cellAt(v, 34, 256)).toEqual({ x: -1, y: -1 });
});

test('zooming keeps the point under the fingers and does not get smaller than the whole room', () => {
  const v = { tile: 32, x: 35, y: 257 }, { view } = zoomAt(v, 131, 353, 2, 32);
  expect(view.tile).toBe(64);
  expect((131 - view.x) / 64).toBeCloseTo((131 - v.x) / 32);
  expect(zoomAt(v, 131, 353, 0.2, 32).view.tile).toBe(32);
  expect(zoomAt(v, 131, 353, 99, 32).view.tile).toBe(96);
});

test('small steps of the fingers add up', () => {
  let view = { tile: 32, x: 0, y: 0 }, wanted = 32;
  for (let i = 0; i < 10; i++) ({ view, wanted } = zoomAt(view, 0, 0, 1.01, 32, wanted));
  expect(view.tile).toBe(35);
});

test('the room cannot be moved off the screen', () => {
  const c = { x: 0, y: 0, w: 10, h: 8 };
  for (const x of [-9999, 9999]) {
    const v = heldIn({ tile: 64, x, y: 200 }, c, AREA);
    expect(v.x + 11 * 64).toBeGreaterThanOrEqual(390);
    expect(v.x - 64).toBeLessThanOrEqual(0);
  }
});

test('a fast finger leaves no gaps, not at a corner either', () => {
  const cells = between({ x: 0, y: 0 }, { x: 3, y: -2 });
  expect(cells.at(-1)).toEqual({ x: 3, y: -2 });
  let last = { x: 0, y: 0 };
  for (const c of cells) { expect(Math.abs(c.x - last.x) + Math.abs(c.y - last.y)).toBe(1); last = c; }
  expect(between({ x: 1, y: 1 }, { x: 1, y: 1 })).toEqual([]);
});

test('the way from one view to another ends exactly there', () => {
  const a = { tile: 32, x: 0, y: 0 }, b = { tile: 27, x: 11, y: 5 };
  expect(onTheWay(a, b, 0)).toEqual(a);
  expect(onTheWay(a, b, 1)).toBe(b);
});
