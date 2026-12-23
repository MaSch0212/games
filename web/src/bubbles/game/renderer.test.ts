import { afterEach, expect, test, vi } from 'vitest';
import { deco, outfit } from '../../crates/game/paint.js';
import { previewHoliday, setHolidaysOn } from '../../shared/holiday';
import { setLeftHanded } from '../../shared/prefs';
import { initialState, loadLevel } from '../core/engine.js';
import { createRenderer } from './renderer.js';

const L = loadLevel({ rows: ['11223311223', '1122331122'], seed: 7, shots: 12 } as never);
type Size = { unit: number; width: number; height: number; x: number; y: number };

function board(w: number, h: number, opts: object = {}) {
  const canvas = document.createElement('canvas'), stage = document.createElement('div');
  Object.defineProperty(stage, 'clientWidth', { value: w });
  Object.defineProperty(stage, 'clientHeight', { value: h });
  const onSize = vi.fn();
  const r = createRenderer(canvas, stage, L, { silent: true, play: true, onSize, ...opts });
  r.load(initialState(L));
  const size = () => onSize.mock.calls.at(-1)![0] as Size;
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, size().width, size().height);
  return { r, size };
}

afterEach(() => { setLeftHanded(false); document.documentElement.removeAttribute('data-play'); });

test('on a phone the bubbles reach from edge to edge: the side walls lie outside the screen', () => {
  const { size, r } = board(390, 700, { edges: () => false });
  expect(size().unit * L.W).toBeGreaterThan(385);
  expect(size().unit * L.W).toBeLessThanOrEqual(390);
  expect(size().width).toBeGreaterThan(390);
  r.destroy();
});

test('where the height is short the whole board fits, never cut off below', () => {
  const { size, r } = board(390, 420, { edges: () => false });
  expect(size().height).toBeLessThanOrEqual(420);
  r.destroy();
});

test('elsewhere the walls are shown and the board fits', () => {
  const { size, r } = board(900, 700);
  expect(size().width).toBeLessThanOrEqual(900);
  expect(size().height).toBeLessThanOrEqual(700);
  r.destroy();
});

test('the editor sets how large a bubble is, whatever the stage holds', () => {
  const { size, r } = board(390, 300, { play: false, unit: 32 });
  expect(size().unit).toBe(32);
  expect(size().height).toBeGreaterThan(300);
  r.destroy();
});

test('the reserve is on the side of the hand', () => {
  const { size, r } = board(900, 700);
  const at = (side: number) => r.pointAt(size().x + side * 3.85 * size().unit, size().y + 0.47 * size().unit).swap;
  expect([at(1), at(-1)]).toEqual([true, false]);
  setLeftHanded(true);
  expect([at(1), at(-1)]).toEqual([false, true]);
  r.destroy();
});

test('a point on the cannon is told apart', () => {
  const { size, r } = board(900, 700);
  expect(r.pointAt(size().x, size().y).cannon).toBe(true);
  expect(r.pointAt(size().x, size().y - 4 * size().unit).cannon).toBe(false);
  r.destroy();
});

test('dressed anew, the board follows the holiday switch', () => {
  previewHoliday('christmas');
  try {
    const { r } = board(900, 700);
    expect([deco(), outfit()]).toEqual(['christmas', 'santa']);
    setHolidaysOn(false);
    r.dress();
    expect([deco(), outfit()]).toEqual([null, null]);
    r.destroy();
  } finally { setHolidaysOn(true); previewHoliday(null); }
});
