import { expect, test, vi } from 'vitest';
import { attachInput } from './input';

/** A renderer that says below the cannon for y > 100 and aims at y. */
function setup() {
  const canvas = document.createElement('canvas');
  const off: boolean[] = [];
  const renderer = {
    pointAt: (_x: number, y: number) => ({ swap: false, below: y > 100, deg: y > 100 ? null : 45 }),
    setAimOff: (v: boolean) => off.push(v),
    setPointer: () => {},
  };
  let aim = 90;
  const h = { renderer: () => renderer as never, blocked: () => false, aim: () => aim, setAim: vi.fn((d: number) => { aim = d; }), fire: vi.fn(), swap: vi.fn() };
  const stop = attachInput(canvas, h);
  const ev = (type: string, y: number) => canvas.dispatchEvent(new PointerEvent(type, { clientX: 0, clientY: y, pointerType: 'touch', button: 0 }));
  return { h, off, ev, stop, aimNow: () => aim };
}

test('a finger let go below the cannon shoots nothing, points the cannon up and keeps the line hidden', () => {
  const { h, off, ev, stop, aimNow } = setup();
  ev('pointerdown', 50);
  expect(aimNow()).toBe(45);
  ev('pointermove', 150);
  expect(off.at(-1)).toBe(true);
  ev('pointerup', 150);
  expect(h.fire).not.toHaveBeenCalled();
  expect(aimNow()).toBe(90);
  expect(off.at(-1)).toBe(true); // still hidden after the finger is gone
  // the next touch aims again and shoots on release
  ev('pointerdown', 50);
  expect(off.at(-1)).toBe(false);
  ev('pointerup', 50);
  expect(h.fire).toHaveBeenCalledTimes(1);
  stop();
});
