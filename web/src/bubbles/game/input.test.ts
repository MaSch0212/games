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

/** A renderer that aims by x (90° at x = 0, one degree for every 10 px) and is never below the cannon. */
function setupAim() {
  const canvas = document.createElement('canvas');
  const renderer = {
    pointAt: (x: number) => ({ swap: false, below: false, deg: 90 - x / 10 }),
    setAimOff: () => {},
    setPointer: () => {},
  };
  let aim = 90;
  const shots: number[] = [];
  const h = { renderer: () => renderer as never, blocked: () => false, aim: () => aim, setAim: (d: number) => { aim = d; }, fire: () => shots.push(aim), swap: () => {} };
  const stop = attachInput(canvas, h);
  const ev = (type: string, x: number, t: number, pointerType = 'touch') => {
    const e = new PointerEvent(type, { clientX: x, clientY: 0, pointerType, button: 0 });
    Object.defineProperty(e, 'timeStamp', { value: t });
    canvas.dispatchEvent(e);
  };
  return { ev, stop, shots };
}

test('a finger that rested and slips a little as it lifts shoots where it rested', () => {
  const { ev, stop, shots } = setupAim();
  ev('pointerdown', 0, 0);
  ev('pointermove', 200, 100); // aims at 70°
  ev('pointermove', 203, 600); // resting there half a second, then rolling off the glass
  ev('pointermove', 206, 640);
  ev('pointerup', 206, 650);
  expect(shots).toEqual([70]);
  stop();
});

test('a finger dragged up to the moment it lifts shoots where it ended', () => {
  const { ev, stop, shots } = setupAim();
  ev('pointerdown', 0, 0);
  ev('pointermove', 100, 560);
  ev('pointermove', 200, 600);
  ev('pointerup', 200, 620);
  expect(shots).toEqual([70]);
  stop();
});

test('a slow, careful nudge before lifting is kept when it was more than a slip', () => {
  const { ev, stop, shots } = setupAim();
  ev('pointerdown', 0, 0);
  ev('pointermove', 200, 100);
  ev('pointermove', 215, 620); // 15 px: meant
  ev('pointerup', 215, 640);
  expect(shots).toEqual([68.5]);
  stop();
});

test('a mouse shoots where it points, slip or not', () => {
  const { ev, stop, shots } = setupAim();
  ev('pointermove', 200, 100, 'mouse');
  ev('pointerdown', 200, 500, 'mouse');
  ev('pointermove', 204, 620, 'mouse');
  ev('pointerup', 204, 640, 'mouse');
  expect(shots).toEqual([69.6]);
  stop();
});
